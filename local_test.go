package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestLoopbackBoundary(t *testing.T) {
	const host = "127.0.0.1:50000"
	const base = "/local-test/"
	request := func() *http.Request {
		r := httptest.NewRequest("POST", base+"prefs", nil)
		r.Host = host
		r.Header.Set("Origin", "http://"+host)
		r.Header.Set("Content-Type", "application/json")
		return r
	}
	if !allowedRequest(request(), host, base) {
		t.Fatal("local origin")
	}
	for _, mutate := range []func(*http.Request){
		func(r *http.Request) { r.Host = "example.invalid" },
		func(r *http.Request) { r.Header.Set("Origin", "null") },
		func(r *http.Request) { r.Header.Del("Origin") },
		func(r *http.Request) { r.Header.Set("Origin", "https://example.invalid") },
		func(r *http.Request) { r.Header.Set("Sec-Fetch-Site", "cross-site") },
		func(r *http.Request) { r.Header.Set("Content-Type", "text/plain") },
		func(r *http.Request) { r.URL.Path = "/prefs" },
		func(r *http.Request) { r.Method = "DELETE" },
	} {
		r := request()
		mutate(r)
		if allowedRequest(r, host, base) {
			t.Error("unexpected acceptance")
		}
	}
}
func TestMetadataOnly(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, "sessions")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	records := `{"type":"session_meta","payload":{"id":"test1","cwd":"/private/hidden/project"}}
{"type":"event_msg","payload":{"type":"user_message","message":"SECRET_USER"}}
{"type":"response_item","payload":{"type":"custom_tool_call","name":"apply_patch","input":"*** Update File: hiddenpath/ok.ts\n+SECRET_CODE"}}
{"type":"response_item","payload":{"type":"function_call","name":"exec_command","arguments":"{\\"cmd\\":\\"npm test SECRET_TOKEN\\"}"}}
{"type":"event_msg","payload":{"type":"task_complete","last_agent_message":"SECRET_ANSWER"}}`
	os.WriteFile(filepath.Join(dir, "one.jsonl"), []byte(records), 0600)
	os.WriteFile(filepath.Join(home, "session_index.jsonl"), []byte(`{"id":"test1","thread_name":"SECRET_TITLE"}`), 0600)
	os.Symlink(filepath.Join(dir, "one.jsonl"), filepath.Join(dir, "link.jsonl"))
	rows := safeRows(scan(home), "")
	if len(rows) != 1 || rows[0].Status != 1 || len(rows[0].Files) != 1 {
		t.Fatal(rows)
	}
	data, _ := json.Marshal(rows)
	for _, key := range []string{"SECRET", "private", "hidden", "npm test"} {
		if strings.Contains(string(data), key) {
			t.Fatal(key)
		}
	}
	if len(safeRows(rows, "other")) > 0 {
		t.Fatal("scope")
	}
}
func TestProjectBoundaries(t *testing.T) {
	a := fixture(t)
	if a.enable(route{"one", "other", "local"}, time.Now()) == nil {
		t.Fatal("project mismatch")
	}
	if len(safeRows(scan(a.home), scan(a.home)[0].Workspace)) == 4 {
		t.Fatal("project leak")
	}
	if localPath("//example.invalid/share") || localPath("relative") {
		t.Fatal("remote or relative path")
	}
}
