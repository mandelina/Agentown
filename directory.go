package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type alertRef struct {
	Workspace, ID                 string
	Kind                          int
	Title, Task, Question, Unread string
	Preview                       string       `json:",omitempty"`
	Guest                         *loungeGuest `json:",omitempty"`
	Request                       string
	Floor                         int
	Updated                       int64
	OrcaOnly                      bool
	Provider, Profile             string
	Orca                          bool
}
type loungeGuest struct {
	Name        string
	Color       int
	CustomColor bool `json:",omitempty"`
	Big         bool
}
type projectCount struct{ Total, Working int }
type directory struct {
	Names     map[string]string
	Dormant   map[string]string
	Counts    map[string]projectCount
	Slots     []string
	Alerts    []alertRef
	Approvals []alertRef
	Working   []alertRef
	Saved     bool
	Version   string
}

func unread(receipts string, s Session) bool {
	if s.Muted || s.completion == "" {
		return false
	}
	// A Codex notification (including an explicit "mark unread") takes
	// precedence over local-only receipts written by earlier versions.
	if s.readRevision != "" {
		return true
	}
	b, err := os.ReadFile(receiptPath(receipts, s.ID))
	return err != nil || string(b) != s.completion
}

type displayPreference struct {
	Task, Name   string
	Floor, Color *int
}

func (p displayPreference) pinnedColor() *int {
	// A color-only preference was an automatic marker in earlier versions.
	if p.Color != nil && *p.Color >= 0 && *p.Color < 8 && (p.Floor != nil || p.Name != "" || p.Task != "") {
		return p.Color
	}
	return nil
}

type displayPrefs struct {
	Custom map[string]displayPreference
	Growth int
}

func readDisplayPrefs(store, workspace string) displayPrefs {
	var prefs displayPrefs
	if b, err := os.ReadFile(filepath.Join(store, workspace, "prefs.json")); err == nil && len(b) <= 512<<10 {
		_ = json.Unmarshal(b, &prefs)
	}
	return prefs
}

// A workspace outside the recent scan still owns its room.
// Slots contain only workspace hashes. Never compact the remaining rooms.
func buildingDirectory(store string, sessions []Session) directory {
	d := directory{Names: map[string]string{}, Counts: map[string]projectCount{}, Alerts: []alertRef{}, Saved: true}
	settings := map[string]displayPrefs{}
	for _, s := range sessions {
		d.Names[s.Workspace] = s.Project
		count := d.Counts[s.Workspace]
		count.Total++
		if s.Status == 0 {
			count.Working++
		}
		d.Counts[s.Workspace] = count
		if s.Muted && s.Status != 0 {
			continue
		}
		ref := alertRef{Workspace: s.Workspace, ID: s.ID, Title: s.Title, Updated: s.Updated, OrcaOnly: s.OrcaOnly}
		ref.Provider, ref.Profile, ref.Orca = s.Provider, s.Profile, s.Orca
		if s.Status == 0 {
			ref.Kind = 0
		} else if s.Status == 4 || s.Status == 5 {
			ref.Request = s.request
			ref.Kind = s.Status
			if s.Status == 5 {
				ref.Question = s.question
			}
		} else if unread(filepath.Join(store, s.Workspace, "receipts"), s) {
			ref.Kind = 7
			ref.Unread = s.letterToken()
			ref.Preview = s.preview
		} else {
			continue
		}
		prefs, ok := settings[s.Workspace]
		if !ok {
			prefs = readDisplayPrefs(store, s.Workspace)
			settings[s.Workspace] = prefs
		}
		c := prefs.Custom[s.ID]
		ref.Task = cleanTitle(s.ID, c.Task)
		if c.Floor != nil {
			ref.Floor = *c.Floor
		}
		if ref.Kind == 7 {
			color := (count.Total - 1) % 8
			validColor := c.Color != nil && *c.Color >= 0 && *c.Color < 8
			if validColor {
				color = *c.Color
			}
			hours := prefs.Growth
			if hours <= 0 || hours > 168 {
				hours = 24
			}
			ref.Guest = &loungeGuest{
				Name: cleanTitle(s.ID, c.Name), Color: color, CustomColor: c.pinnedColor() != nil,
				Big: s.Created > 0 && time.Now().Unix()-s.Created >= int64(hours)*3600,
			}
		}
		if ref.Kind == 0 {
			d.Working = append(d.Working, ref)
		} else if ref.Kind == 4 {
			d.Approvals = append(d.Approvals, ref)
		} else {
			d.Alerts = append(d.Alerts, ref)
		}
	}
	file := filepath.Join(store, "rooms.json")
	b, err := os.ReadFile(file)
	if !errors.Is(err, os.ErrNotExist) && (err != nil || json.Unmarshal(b, &d.Slots) != nil) {
		d.Saved = false
		d.Slots = nil
	}
	seen := map[string]bool{}
	for _, id := range d.Slots {
		if id == "" {
			continue
		}
		if seen[id] || !roomID(id) {
			d.Saved = false
			d.Slots = nil
			seen = map[string]bool{}
			break
		}
		seen[id] = true
	}
	var added []string
	for id := range d.Names {
		if !seen[id] {
			added = append(added, id)
		}
	}
	sort.Slice(added, func(i, j int) bool {
		a, b := added[i], added[j]
		if d.Names[a] == d.Names[b] {
			return a < b
		}
		return d.Names[a] < d.Names[b]
	})
	for _, id := range added {
		i := 0
		for i < len(d.Slots) && d.Slots[i] != "" {
			i++
		}
		if i == len(d.Slots) {
			d.Slots = append(d.Slots, id)
		} else {
			d.Slots[i] = id
		}
	}
	if len(added) > 0 && d.Saved {
		d.Saved = writeRoomData(file, d.Slots) == nil
	}
	d.Version = slotVersion(d.Slots)
	// Retain only the display label, never a session, title, or absolute path.
	labelsFile := filepath.Join(store, "room-labels.json")
	labels := map[string]string{}
	raw, readErr := os.ReadFile(labelsFile)
	canSave := errors.Is(readErr, os.ErrNotExist) || (readErr == nil && json.Unmarshal(raw, &labels) == nil)
	next := map[string]string{}
	d.Dormant = map[string]string{}
	for _, id := range d.Slots {
		if id == "" {
			continue
		}
		name, active := d.Names[id]
		if !active {
			name = labels[id]
			if name == "" {
				name = "이름 없는 방"
			}
			d.Dormant[id] = name
		}
		next[id] = name
	}
	if canSave && d.Saved && (len(next) > 0 || len(labels) > 0) {
		encoded, _ := json.Marshal(next)
		if strings.TrimSpace(string(raw)) != string(encoded) {
			d.Saved = writeRoomData(labelsFile, next) == nil
		}
	}
	return d
}

func roomID(id string) bool {
	return len(id) == 24 && strings.Trim(id, "0123456789abcdef") == ""
}

func slotVersion(slots []string) string {
	b, _ := json.Marshal(slots)
	return fmt.Sprintf("%x", sha256.Sum256(b))
}

func changeRoom(w http.ResponseWriter, r *http.Request, store, workspace string, items []Session, retire bool) {
	var req struct {
		Slot              *int
		Version, Expected string
	}
	if !roomID(workspace) || r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" ||
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&req) != nil || req.Slot == nil {
		w.WriteHeader(400)
		return
	}
	file := filepath.Join(store, "rooms.json")
	b, err := os.ReadFile(file)
	var slots []string
	if err != nil || json.Unmarshal(b, &slots) != nil || slotVersion(slots) != req.Version ||
		*req.Slot < 0 || *req.Slot >= len(slots) {
		w.WriteHeader(409)
		return
	}
	active := map[string]bool{}
	for _, s := range items {
		active[s.Workspace] = true
	}
	to, from := *req.Slot, -1
	for i, id := range slots {
		if id == workspace {
			from = i
		}
	}
	if from < 0 || slots[to] != req.Expected || (retire && (active[workspace] || to != from)) ||
		(!retire && (!active[workspace] || (slots[to] != "" && !active[slots[to]]))) {
		w.WriteHeader(409)
		return
	}
	if retire {
		slots[from] = ""
		for len(slots) > 0 && slots[len(slots)-1] == "" {
			slots = slots[:len(slots)-1]
		}
	} else {
		slots[from], slots[to] = slots[to], workspace
	}
	if writeRoomData(file, slots) != nil {
		w.WriteHeader(500)
		return
	}
	w.WriteHeader(204)
}

func writeRoomData(file string, data any) error {
	dir := filepath.Dir(file)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".rooms-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	err = json.NewEncoder(f).Encode(data)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), file)
}
