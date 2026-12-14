package main

import (
	"crypto/rand"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

var mailDir string

type Message struct {
	Workspace      string `json:",omitempty"`
	From, To, Text string
	Time           int64
	Manual         bool
	Auto           bool `json:",omitempty"`
}

func messages(id string) []Message {
	return history(id, 0, 200)
}

// Keep the UI window bounded, but never apply its limit to work intake.
// Message files are immutable and ordered by creation time.
func history(id string, after int64, limit int) []Message {
	return filteredHistory(id, after, limit, nil)
}
func filteredHistory(id string, after int64, limit int, accept func(Message) bool) []Message {
	list, _ := os.ReadDir(mailDir)
	out := []Message{}
	for i := len(list) - 1; i >= 0 && (limit == 0 || len(out) < limit); i-- {
		if !list[i].Type().IsRegular() || !strings.HasSuffix(list[i].Name(), ".json") {
			continue
		}
		var m Message
		b, e := os.ReadFile(filepath.Join(mailDir, list[i].Name()))
		if e != nil || json.Unmarshal(b, &m) != nil {
			continue
		}
		if after > 0 && m.Time <= after {
			break
		}
		if (id == "" || m.To == id || m.From == id) && (accept == nil || accept(m)) {
			out = append(out, m)
		}
	}
	for i, j := 0, len(out)-1; i < j; i, j = i+1, j-1 {
		out[i], out[j] = out[j], out[i]
	}
	return out
}
func send(home, from, to, body string, manual bool) error {
	sender, _, err := findPair(home, route{From: from, To: to})
	if err != nil || strings.TrimSpace(body) == "" || len([]rune(body)) > 2000 {
		return fmt.Errorf("check session IDs and message length (1-2000)")
	}
	return storeMessage(Message{Workspace: sender.Workspace, From: from, To: to, Text: body, Manual: manual})
}
func storeMessage(m Message) error {
	now := time.Now()
	m.Time = now.UnixMilli()
	b, _ := json.Marshal(m)
	if err := os.MkdirAll(mailDir, 0700); err != nil {
		return err
	}
	var key [8]byte
	if _, err := rand.Read(key[:]); err != nil {
		return err
	}
	path := filepath.Join(mailDir, fmt.Sprintf("%d-%x", now.UnixNano(), key))
	if err := os.WriteFile(path+".tmp", b, 0600); err != nil {
		return err
	}
	return os.Rename(path+".tmp", path+".json")
}
func cli(home string, args []string) error {
	id := os.Getenv("CODEX_THREAD_ID")
	if args[0] == "list" {
		return json.NewEncoder(os.Stdout).Encode(safeRows(scan(home), ""))
	}
	if id == "" {
		return fmt.Errorf("CODEX_THREAD_ID is required in this shell")
	}
	if args[0] == "read" {
		return json.NewEncoder(os.Stdout).Encode(messages(id))
	}
	if args[0] == "send" && len(args) >= 3 {
		return send(home, id, args[1], strings.Join(args[2:], " "), false)
	}
	return fmt.Errorf("use list, read or send SESSION_ID MESSAGE")
}

// Scope the response before applying the history limit. Never give the browser
// other threads in the same workspace, even for a successful send.
func serveMail(w http.ResponseWriter, r *http.Request, home, workspace string, ids map[string]bool) {
	from, to := r.Header.Get("X-Baby-From"), r.Header.Get("X-Baby-To")
	if from == to || !ids[from] || !ids[to] {
		http.Error(w, "select two sessions", 400)
		return
	}
	if r.Method == "POST" {
		var m Message
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16000)).Decode(&m) != nil || m.From != from || m.To != to || send(home, from, to, m.Text, true) != nil {
			http.Error(w, "invalid message", 400)
			return
		}
	}
	rows := filteredHistory(from, 0, 200, func(m Message) bool {
		return (m.Workspace == "" || m.Workspace == workspace) && ((m.From == from && m.To == to) || (m.From == to && m.To == from))
	})
	for i := range rows {
		rows[i].Text = maskSecrets(rows[i].Text)
	}
	json.NewEncoder(w).Encode(rows)
}
