package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

func readCLI() string {
	if exe := os.Getenv("CODEX_APP_RUNTIME_CLI_PATH"); localPath(exe) && strings.EqualFold(filepath.Base(exe), "codex.exe") {
		if fi, err := os.Stat(exe); err == nil && fi.Mode().IsRegular() {
			return exe
		}
	}
	if exe, err := exec.LookPath("codex.exe"); err == nil && localPath(exe) {
		return exe
	}
	if runtime.GOOS != "windows" || !localPath(os.Getenv("LOCALAPPDATA")) {
		return ""
	}
	// Desktop installs keep versioned runtimes outside PATH.
	root := filepath.Join(os.Getenv("LOCALAPPDATA"), "OpenAI", "Codex", "bin")
	entries, _ := os.ReadDir(root)
	var newest time.Time
	var selected string
	for _, entry := range entries {
		if !entry.IsDir() || len(entry.Name()) != 16 || strings.Trim(entry.Name(), "0123456789abcdef") != "" {
			continue
		}
		file := filepath.Join(root, entry.Name(), "codex.exe")
		if fi, err := os.Lstat(file); err == nil && fi.Mode().IsRegular() && fi.ModTime().After(newest) {
			newest, selected = fi.ModTime(), file
		}
	}
	return selected
}

// Use a private stdio server. Never reuse a live thread, submit a turn, or
// write the Codex database directly. Only the displayed revision may be read.
func updateCodexRead(parent context.Context, home, id, revision string) int {
	const failed = http.StatusServiceUnavailable
	if !localPath(home) || !threadID.MatchString(id) || revision == "" {
		return failed
	}
	exe := readCLI()
	if exe == "" {
		return failed
	}
	ctx, cancel := context.WithTimeout(parent, 7*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, exe, "app-server", "--stdio", "-c", "sqlite_home="+strconv.Quote(filepath.ToSlash(home)))
	cmd.Dir = home
	cmd.Env = append(os.Environ(), "CODEX_HOME="+home)
	hideOrca(cmd)
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return failed
	}
	defer stdin.Close()
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return failed
	}
	defer stdout.Close()
	if cmd.Start() != nil {
		return failed
	}
	defer func() {
		stdin.Close()
		timer := time.AfterFunc(400*time.Millisecond, cancel)
		defer timer.Stop()
		cmd.Wait()
	}()
	return sendReadRequest(stdin, stdout, home, id, revision)
}

func sendReadRequest(in io.Writer, out io.Reader, home, id, revision string) int {
	const failed = http.StatusServiceUnavailable
	enc := json.NewEncoder(in)
	dec := json.NewDecoder(io.LimitReader(out, 2<<20))
	type reply struct {
		ID     int
		Result json.RawMessage
		Error  *struct{ Data struct{ Reason string } }
	}
	wait := func(id int) (reply, error) {
		for {
			var msg reply
			if err := dec.Decode(&msg); err != nil {
				return msg, err
			}
			if msg.ID == id {
				return msg, nil
			}
		}
	}
	if enc.Encode(map[string]any{"id": 1, "method": "initialize", "params": map[string]any{
		"clientInfo":   map[string]string{"name": "babyoffice", "version": "1.0.0"},
		"capabilities": map[string]bool{"experimentalApi": true},
	}}) != nil {
		return failed
	}
	init, err := wait(1)
	var server struct{ CodexHome string }
	if err != nil || init.Error != nil || json.Unmarshal(init.Result, &server) != nil ||
		workspaceKey(strings.TrimPrefix(server.CodexHome, `\\?\`)) != workspaceKey(strings.TrimPrefix(home, `\\?\`)) {
		return failed
	}
	if enc.Encode(map[string]any{"method": "initialized", "params": map[string]any{}}) != nil {
		return failed
	}
	if enc.Encode(map[string]any{"id": 2, "method": "thread/readState/update", "params": map[string]any{
		"threadId": id, "expectedRevision": revision, "operation": map[string]string{"type": "read"},
	}}) != nil {
		return failed
	}
	msg, err := wait(2)
	if err != nil {
		return failed
	}
	if msg.Error != nil {
		if msg.Error.Data.Reason == "readStateConflict" {
			return http.StatusConflict
		}
		return failed
	}
	var result struct {
		ReadState struct {
			FirstUnread json.RawMessage
			Revision    string
		}
	}
	if json.Unmarshal(msg.Result, &result) != nil || result.ReadState.Revision == "" || string(result.ReadState.FirstUnread) != "null" {
		return failed
	}
	return http.StatusNoContent
}
