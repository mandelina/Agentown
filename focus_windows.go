package main

import (
	"bufio"
	"context"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

var errNoTab = errors.New("Orca tab unavailable")
var errNeedsSwitch = errors.New("Orca tab is not selected")
var errHiddenWorkspace = errors.New("Orca workspace not in sidebar")
var errRefresh = errors.New("Orca sidebar changed")

type chatTarget struct{ id, workspace, title string }

func orcaChatID(id string) string { return lookupTarget(Session{ID: id}).id }

// The active tab must still own the latest provider handle after /clear.
// Only use the local shortcut for an open, unambiguous, named chat.
func lookupTarget(s Session) chatTarget {
	if !s.OrcaOnly && !threadID.MatchString(s.ID) {
		return chatTarget{}
	}
	root := os.Getenv("ORCA_USER_DATA_PATH")
	if root == "" {
		root = filepath.Join(os.Getenv("APPDATA"), "orca")
	}
	if !localPath(root) {
		return chatTarget{}
	}
	file := filepath.Join(root, "agent-session-domain.db")
	if info, err := os.Lstat(file); err != nil || !info.Mode().IsRegular() {
		return chatTarget{}
	}
	return readTarget(file, s, "WITH ")
}

// Keep the latest provider handle, tab ownership and title checks in one
// SQLite statement. A /clear between two independent reads could mix sessions.
func readTarget(file string, s Session, prefix string) chatTarget {
	filter := "EXISTS (SELECT 1 FROM agent_session_tabs t WHERE t.session_id=r.session_id)"
	if !s.OrcaOnly {
		if !threadID.MatchString(s.ID) {
			return chatTarget{}
		}
		filter = `json_extract(record_json,'$.provider')='codex'
 AND json_extract(record_json,'$.providerHandleChain[#-1].handle.threadId')='` + s.ID + `'`
	}
	query := prefix + ` candidates AS (
 SELECT session_id id, lower(json_extract(record_json,'$.provider')) provider
 FROM agent_session_records r WHERE json_extract(record_json,'$.location.executionHostId')='local' AND ` + filter + `
 ), active AS (
 SELECT r.session_id id,t.tab_id tab,json_extract(record_json,'$.location.workspaceId') ws,
 trim(json_extract(record_json,'$.conversationName')) title
 FROM agent_session_records r JOIN agent_session_tabs t USING(session_id)
 )
 SELECT 0,json_array(c.id,c.provider,a.ws,a.title)
 FROM candidates c LEFT JOIN active a ON a.id=c.id
 AND a.tab='structured-agent-session-'||c.id
 AND NOT EXISTS (SELECT 1 FROM active b WHERE b.id<>a.id AND (
     b.title=a.title COLLATE NOCASE OR (b.ws=a.ws AND
      (coalesce(b.title,'')='' OR instr(lower(b.title),lower(a.title)||' - ')=1
       OR instr(lower(a.title),lower(b.title)||' - ')=1))))`
	rows, ok := queryMetadata(file, query, 64*1024)
	if !ok {
		return chatTarget{}
	}
	var target chatTarget
	for _, row := range rows {
		var fields [4]string
		if json.Unmarshal([]byte(row.value), &fields) != nil {
			return chatTarget{}
		}
		id, provider, ws, title := fields[0], fields[1], fields[2], fields[3]
		if s.OrcaOnly && "orca-"+identityKey(provider, "orca-local", id) != s.ID {
			continue
		}
		if target.id != "" || !threadID.MatchString(id) {
			return chatTarget{}
		}
		target.id = id
		if ws != "" && strings.TrimSpace(title) != "" && len(title) <= 1024 && !strings.ContainsAny(title, "\r\n\x00") {
			target.workspace, target.title = ws, title
		}
	}
	return target
}

func matchesOrcaChat(s Session, id string, a orcaAgent) bool {
	if a.HostID != "local" || a.Kind != "chat" {
		return false
	}
	if s.OrcaOnly {
		return "orca-"+identityKey(strings.ToLower(a.Agent), "orca-local", a.OrcaSessionID) == s.ID
	}
	return id != "" && a.OrcaSessionID == id && a.Agent == "codex"
}

func orcaTabTitle(s Session, id string, agents []orcaAgent) string {
	var workspace string
	var title string
	for _, a := range agents {
		if matchesOrcaChat(s, id, a) {
			if title != "" {
				return ""
			}
			title = a.Title
			workspace = a.WorktreeID
		}
	}
	if strings.TrimSpace(title) == "" || len(title) > 1024 || strings.ContainsAny(title, "\r\n\x00") {
		return ""
	}
	count := 0
	for _, a := range agents {
		if a.WorktreeID != workspace {
			continue
		}
		// The sidebar appends activity with " - ". Either prefix direction
		// can make a different chat look identical, even if one row is collapsed.
		other := strings.ToLower(strings.Join(strings.Fields(a.Title), " "))
		target := strings.ToLower(strings.Join(strings.Fields(title), " "))
		if strings.HasPrefix(other, target+" - ") || strings.HasPrefix(target, other+" - ") {
			return ""
		}
		if other == target {
			count++
		}
	}
	if count != 1 {
		return ""
	}
	return title
}

var focusMu sync.Mutex

func focusOrca(parent context.Context, s Session) error {
	focusMu.Lock()
	defer focusMu.Unlock()
	if parent.Err() != nil {
		return parent.Err()
	}
	exe := installedOrca()
	if exe == "" {
		return errNoTab
	}
	ctx, cancel := context.WithTimeout(parent, 10*time.Second)
	defer cancel()
	go warmOrca()
	target := lookupTarget(s)
	workspace, title := target.workspace, target.title
	if workspace == "" {
		id := target.id
		if !s.OrcaOnly && id == "" {
			return errUnlinked
		}

		cmd := exec.CommandContext(ctx, exe, "agent", "list", "--environment", "local", "--json")
		cmd.Dir = filepath.Dir(exe)
		hideOrca(cmd)
		var out boundedOutput
		cmd.Stdout = &out
		var env orcaEnvelope
		if cmd.Run() != nil || json.Unmarshal(out.data.Bytes(), &env) != nil || !env.OK || env.Result.Truncated {
			return errNoTab
		}
		for _, a := range env.Result.Agents {
			if matchesOrcaChat(s, id, a) {
				workspace = a.WorktreeID
				target.id = a.OrcaSessionID
				break
			}
		}
		if workspace == "" {
			return errClosedTab
		}
		title = orcaTabTitle(s, id, env.Result.Agents)
		if title == "" {
			return errNoTab
		}
	}
	target.workspace, target.title = workspace, title
	err := selectChat(ctx, target, false)
	if errors.Is(err, errRefresh) && ctx.Err() == nil && lookupTarget(s) == target {
		// Resolve the sidebar element again only for the same open chat.
		err = selectChat(ctx, target, false)
	}
	if errors.Is(err, errHiddenWorkspace) && strings.Contains(workspace, "::") && !strings.Contains(workspace, "::workspace:") {
		activate := exec.CommandContext(ctx, exe, "worktree", "activate", "--worktree", "id:"+workspace, "--environment", "local", "--json")
		activate.Dir = filepath.Dir(exe)
		hideOrca(activate)
		if activate.Run() != nil {
			return errNoTab
		}
		err = selectChat(ctx, target, false)
	}

	// Most workspace activations already select the correct chat. A second
	// operation is only allowed after checking a fresh active workspace snapshot.
	if errors.Is(err, errNeedsSwitch) {
		if !stillOpen(ctx, exe, s, target) {
			return errNoTab
		}
		err = selectChat(ctx, target, true)
	}
	if err != nil {
		return err
	}
	if !stillOpen(ctx, exe, s, target) {
		return errNoTab
	}
	return nil
}

func stillOpen(ctx context.Context, exe string, s Session, target chatTarget) bool {
	// The UI helper checks the selected workspace, row and foreground window.
	// Read the open-tab table again, never trusting a previously cached record.
	live := lookupTarget(s)
	if live.id != "" && live.id != target.id {
		return false
	}
	if live.workspace != "" {
		return live == target
	}
	return verifyOpenTab(s, target, orcaChatID, func(t chatTarget) bool { return confirmActive(ctx, exe, t) }) == nil
}

// A provider record survives tab closure. Even when the sidebar already
// appeared selected, require a fresh live pane with the original session ID.
func verifyOpenTab(s Session, target chatTarget, lookup func(string) string, active func(chatTarget) bool) error {
	if !s.OrcaOnly && lookup(s.ID) != target.id {
		return errNoTab
	}
	if !active(target) {
		return errNoTab
	}
	return nil
}

type tabSnapshot struct {
	OK     bool
	Result struct {
		Truncated bool
		Worktrees []struct {
			WorktreeID, HostID string
			IsActive           bool
			Agents             []struct {
				OrcaSessionID, PaneKey, ConversationName, DisplayName string
			}
		}
	}
}

func (snapshot tabSnapshot) permits(target chatTarget) bool {
	if !snapshot.OK || snapshot.Result.Truncated || target.id == "" || target.workspace == "" || target.title == "" {
		return false
	}
	active, matches := 0, 0
	for _, w := range snapshot.Result.Worktrees {
		if w.IsActive {
			active++
		}
		for _, a := range w.Agents {
			if !strings.EqualFold(a.ConversationName, target.title) && !strings.EqualFold(a.DisplayName, target.title) {
				continue
			}
			// The tab strip is window-wide. Never invoke a button whose title
			// could also belong to another workspace or a different session.
			if !w.IsActive || w.HostID != "local" || w.WorktreeID != target.workspace || a.OrcaSessionID != target.id ||
				!strings.HasPrefix(a.PaneKey, "structured-agent-session-"+target.id+":") {
				return false
			}
			matches++
		}
	}
	return active == 1 && matches == 1
}

func confirmActive(ctx context.Context, exe string, target chatTarget) bool {
	cmd := exec.CommandContext(ctx, exe, "worktree", "ps", "--limit", "500", "--environment", "local", "--json")
	cmd.Dir = filepath.Dir(exe)
	hideOrca(cmd)
	var out boundedOutput
	cmd.Stdout = &out
	var snapshot tabSnapshot
	return cmd.Run() == nil && json.Unmarshal(out.data.Bytes(), &snapshot) == nil && snapshot.permits(target)
}

//go:embed focus.ps1
var selectOrcaTab string

// One local UI Automation client. Only data crosses stdin, never script text.
// The helper terminates at EOF when the server exits.
type tabHelper struct {
	cmd    *exec.Cmd
	input  io.WriteCloser
	output *bufio.Reader
}

var helperMu sync.Mutex
var helper *tabHelper

func warmOrca() {
	helperMu.Lock()
	defer helperMu.Unlock()
	startHelper()
}

func startHelper() {
	if helper != nil {
		return
	}
	root := os.Getenv("SystemRoot")
	if !localPath(root) {
		return
	}
	cmd := exec.Command(filepath.Join(root, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"), "-NoProfile", "-NonInteractive", "-Command", selectOrcaTab)
	cmd.Dir = filepath.Dir(installedOrca())
	hideOrca(cmd)
	input, err := cmd.StdinPipe()
	if err != nil {
		return
	}
	output, err := cmd.StdoutPipe()
	if err != nil {
		input.Close()
		return
	}
	if cmd.Start() != nil {
		input.Close()
		output.Close()
		return
	}
	helper = &tabHelper{cmd, input, bufio.NewReader(output)}
}

func selectChat(ctx context.Context, target chatTarget, allowSwitch bool) error {
	helperMu.Lock()
	defer helperMu.Unlock()
	if ctx.Err() != nil {
		return ctx.Err()
	}
	startHelper()
	h := helper
	if h == nil {
		return errNoTab
	}
	data, _ := json.Marshal([]any{target.workspace, target.title, allowSwitch})
	done := make(chan string, 1)
	go func() {
		if _, err := io.WriteString(h.input, base64.StdEncoding.EncodeToString(data)+"\n"); err != nil {
			done <- ""
			return
		}
		line, _ := h.output.ReadString('\n')
		done <- strings.TrimSpace(line)
	}()
	select {
	case line := <-done:
		if line == "ok" {
			return nil
		}
		if line == "switch" {
			return errNeedsSwitch
		}
		if line == "hidden" {
			return errHiddenWorkspace
		}
		if line == "refresh" && !allowSwitch {
			return errRefresh
		}
		if line == "miss" {
			return errNoTab
		}
	case <-ctx.Done():
	}
	h.input.Close()
	h.cmd.Process.Kill()
	h.cmd.Wait()
	helper = nil
	return errNoTab
}
