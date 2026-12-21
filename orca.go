package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Decode only routing and display metadata. Orca also returns transcript previews,
// prompts and tool inputs; these must not be retained or sent to the browser.
type orcaAgent struct {
	OrcaSessionID, Agent, State, WorktreeID, HostID, Title, Kind string
	UpdatedAt                                                    int64
}
type orcaWorkspace struct{ WorktreeID, HostID, Path string }
type orcaEnvelope struct {
	OK     bool
	Result struct {
		Agents    []orcaAgent
		Worktrees []orcaWorkspace
		Truncated bool
	}
}

type orcaReport struct {
	AlertsUnavailable                          bool
	Enabled, Online, Partial                   bool
	Updated                                    int64
	Agents, Linked, Added, Unresolved, Waiting int
	Rooms                                      map[string]orcaCounts
}
type orcaCounts struct{ Working, Waiting, Done, Unknown int }
type orcaBridge struct {
	mu               sync.Mutex
	enabled, running bool
	generation       int
	next             time.Time
	flag             string
	rows             []Session
	report           orcaReport
	fetch            func() ([]Session, orcaReport, error)
}

func newOrca(store string) *orcaBridge {
	flag := filepath.Join(store, "orca-readonly.enabled")
	_, err := os.Stat(flag)
	return &orcaBridge{flag: flag, enabled: err == nil, fetch: readOrca}
}
func (b *orcaBridge) enable(on bool) error {
	b.mu.Lock()
	defer b.mu.Unlock()
	if on {
		if err := os.MkdirAll(filepath.Dir(b.flag), 0700); err != nil {
			return err
		}
		if err := os.WriteFile(b.flag, []byte("1"), 0600); err != nil {
			return err
		}
	} else if err := os.Remove(b.flag); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	b.enabled = on
	b.generation++
	b.report = orcaReport{}
	b.rows = nil
	b.next = time.Time{}
	return nil
}
func (b *orcaBridge) configure(w http.ResponseWriter, r *http.Request) {
	var request struct{ Enabled *bool }
	if r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" ||
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 128)).Decode(&request) != nil || request.Enabled == nil {
		w.WriteHeader(400)
		return
	}
	if b.enable(*request.Enabled) != nil {
		w.WriteHeader(500)
		return
	}
	w.WriteHeader(204)
}

// Never hold the local session scanner or HTTP handler lock while running Orca.
func (b *orcaBridge) snapshot(local []Session) ([]Session, orcaReport) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if !b.enabled {
		return local, orcaReport{}
	}
	if !b.running && time.Now().After(b.next) {
		b.running = true
		go func(generation int) {
			rows, summary, err := b.fetch()
			b.mu.Lock()
			defer b.mu.Unlock()
			b.running = false
			if generation != b.generation {
				return
			}
			b.next = time.Now().Add(15 * time.Second)
			if err != nil {
				rows = nil
				summary = orcaReport{}
			}
			summary.Updated = time.Now().Unix()
			summary.Online = err == nil
			b.rows, b.report = rows, summary
		}(b.generation)
	}
	report := b.report
	report.Enabled = true
	return combineOrca(local, b.rows, report)
}

type boundedOutput struct{ data bytes.Buffer }

func (o *boundedOutput) Write(p []byte) (int, error) {
	if o.data.Len()+len(p) > 16<<20 {
		return 0, errors.New("Orca response too large")
	}
	return o.data.Write(p)
}
func readOrca() ([]Session, orcaReport, error) {
	var report orcaReport
	exe := installedOrca()
	if exe == "" {
		return nil, report, errors.New("Orca unavailable")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	query := func(args ...string) (orcaEnvelope, error) {
		var env orcaEnvelope
		cmd := exec.CommandContext(ctx, exe, append(args, "--environment", "local", "--json")...)
		cmd.Dir = filepath.Dir(exe)
		hideOrca(cmd)
		cmd.WaitDelay = time.Second
		var output boundedOutput
		cmd.Stdout = &output
		if err := cmd.Run(); err != nil {
			return env, err
		}
		if json.Unmarshal(output.data.Bytes(), &env) != nil || !env.OK {
			return env, errors.New("Orca offline")
		}
		report.Partial = report.Partial || env.Result.Truncated
		return env, nil
	}
	agents, err := query("agent", "list")
	if err != nil {
		return nil, report, err
	}
	spaces, err := query("worktree", "ps", "--limit", "500")
	if err != nil {
		return nil, report, err
	}
	if agents.Result.Agents == nil || spaces.Result.Worktrees == nil {
		return nil, report, errors.New("invalid Orca response")
	}
	return orcaRows(agents.Result.Agents, spaces.Result.Worktrees, time.Now(), report)
}

// Account IDs never leave the parser. Provider and identity namespace are
// distinct, so two GPT accounts and a Gemini account need no shared login.
func identityKey(provider, namespace, id string) string {
	if id == "" {
		return ""
	}
	return fmt.Sprintf("%x", sha256.Sum256([]byte(provider+"\x00"+namespace+"\x00"+id)))[:16]
}
func workspaceIdentity(dir string) (string, string) {
	cwd := strings.ReplaceAll(strings.TrimPrefix(dir, `\\?\`), `\`, "/")
	return filepath.Base(cwd), fmt.Sprintf("%x", sha256.Sum256([]byte(workspaceKey(cwd))))[:24]
}
func orcaRows(agents []orcaAgent, spaces []orcaWorkspace, now time.Time, report orcaReport) ([]Session, orcaReport, error) {
	paths := map[string]string{}
	for _, w := range spaces {
		if w.HostID == "local" && w.WorktreeID != "" && localPath(w.Path) {
			paths[w.WorktreeID] = w.Path
		}
	}
	seen := map[string]bool{}
	var rows []Session
	for _, a := range agents {
		if a.HostID != "local" {
			continue
		}
		if a.State == "done" && a.UpdatedAt < now.Add(-7*24*time.Hour).UnixMilli() {
			continue
		}
		if a.OrcaSessionID == "" || a.Agent == "" || paths[a.WorktreeID] == "" {
			report.Partial = true
			continue
		}
		provider := strings.ToLower(a.Agent)
		if !validID.MatchString(provider) {
			report.Partial = true
			continue
		}
		key := "orca-" + identityKey(provider, "orca-local", a.OrcaSessionID)
		if seen[key] {
			continue
		}
		seen[key] = true
		project, workspace := workspaceIdentity(paths[a.WorktreeID])
		s := Session{ID: key, Project: project, Workspace: workspace, Dir: paths[a.WorktreeID],
			Provider: provider, Orca: true, OrcaOnly: true, Updated: a.UpdatedAt / 1000,
			Title: cleanTitle(a.OrcaSessionID, a.Title)}
		switch a.State {
		case "working":
			s.Status, s.Activity = 0, "Orca · 작업 중"
		case "waiting", "blocked":
			s.Status, s.Activity = 5, "Orca · 사용자 확인 대기"
		case "done":
			s.Status, s.Activity = 1, "Orca · 작업 종료"
		default:
			s.Status, s.Activity = 3, "Orca · 상태 미상"
		}
		rows = append(rows, s)
	}
	report.Agents = len(rows)
	return rows, report, nil
}

func relatedDirs(a, b string) bool {
	if a == "" || b == "" {
		return false
	}
	key := func(dir string) string {
		return strings.TrimRight(filepath.ToSlash(workspaceKey(strings.TrimPrefix(dir, `\\?\`))), "/") + "/"
	}
	one, two := key(a), key(b)
	return strings.HasPrefix(one, two) || strings.HasPrefix(two, one)
}

func combineOrca(local, external []Session, report orcaReport) ([]Session, orcaReport) {
	report.Rooms = make(map[string]orcaCounts)
	codexRooms := map[string]string{}
	ids := map[string]bool{}
	labels := map[string]string{}
	for _, s := range local {
		ids[s.ID] = true
		codexRooms[s.Workspace] = s.Dir
		labels[s.Workspace] = s.Project
		if s.Orca {
			report.Linked++
		}
	}
	// Orca's own session UUID is NOT a Codex thread ID. An ambiguous Codex
	// agent stays in the status summary; never guess by name, text or timing.
	for _, s := range external {
		if ids[s.ID] {
			continue
		}
		room := s.Workspace
		ambiguous := false
		if s.Provider == "codex" {
			if _, exists := codexRooms[room]; exists {
				ambiguous = true
			} else {
				for id, dir := range codexRooms {
					if relatedDirs(s.Dir, dir) {
						// Never assign a parent workspace's activity to an arbitrary child.
						if ambiguous {
							room = ""
							break
						}
						ambiguous = true
						room = id
					}
				}
			}
		}
		count := report.Rooms[room]
		switch s.Status {
		case 0:
			count.Working++
		case 5:
			count.Waiting++
		case 1:
			count.Done++
		default:
			count.Unknown++
		}
		report.Rooms[room] = count
		if ambiguous {
			report.Unresolved++
			if s.Status == 5 {
				report.Waiting++
			}
			continue
		}
		if label, ok := labels[s.Workspace]; ok {
			s.Project = label
		} else {
			for key, name := range labels {
				if key != s.Workspace && name == s.Project {
					s.Project += " · Orca " + s.Workspace[:6]
					break
				}
			}
			labels[s.Workspace] = s.Project
		}
		ids[s.ID] = true
		report.Added++
		local = append(local, s)
	}
	return local, report
}
