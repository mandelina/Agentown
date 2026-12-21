package main

import (
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestOpenLocalThread(t *testing.T) {
	const id = "019521ab-117c-7db5-8511-8c2fae12db53"
	ids := map[string]bool{id: true, "not-a-session": true}
	for _, tc := range []struct {
		method, id string
		status     int
	}{
		{"POST", id, 204}, {"GET", id, 400}, {"POST", "not-a-session", 400}, {"POST", "019521ab-117c-7db5-8511-8c2fae12db54", 400}} {
		r := httptest.NewRequest(tc.method, "/open-thread", strings.NewReader(`{"ID":"`+tc.id+`"}`))
		w := httptest.NewRecorder()
		var urls []string
		openThread(w, r, ids, func(url string) error { urls = append(urls, url); return nil })
		if w.Code != tc.status || tc.status == 204 && (len(urls) != 1 || urls[0] != "codex://threads/"+id) || tc.status != 204 && len(urls) > 0 {
			t.Fatal(w.Code, urls)
		}
	}
	w := httptest.NewRecorder()
	openThread(w, httptest.NewRequest("POST", "/open-thread", strings.NewReader(`{"ID":"`+id+`"}`)), ids, func(string) error { return errors.New("unavailable") })
	if w.Code != 503 {
		t.Fatal(w.Code)
	}
}
func TestSessionTitles(t *testing.T) {
	dir := t.TempDir()
	rows := []Session{{ID: "one"}, {ID: "two"}, {ID: "three", Title: "기존 제목"}}
	data := `{"id":"one","thread_name":"이전 제목"}
{"id":"another","thread_name":"다른 프로젝트"}
{"id":"two","thread_name":"API_KEY=EXAMPLE_SECRET"}
{"id":"one","thread_name":"  검색 화면   수정  "}
{"id":"one",`
	if err := os.WriteFile(filepath.Join(dir, "session_index.jsonl"), []byte(data), 0600); err != nil {
		t.Fatal(err)
	}
	loadTitles(dir, rows)
	if rows[0].Title != "검색 화면 수정" || strings.Contains(rows[1].Title, "EXAMPLE_SECRET") || rows[2].Title != "기존 제목" {
		t.Fatal(rows)
	}
}

func TestConversationApp(t *testing.T) {
	file := filepath.Join(t.TempDir(), "app")
	if conversationApp(file, false) != "gpt" || conversationApp(file, true) != "orca" {
		t.Fatal("defaults")
	}
	for _, target := range []string{"gpt", "orca", "unknown"} {
		r := httptest.NewRequest("POST", "/", strings.NewReader(`"`+target+`"`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		saveConversationApp(w, r, file)
		if target == "unknown" {
			if w.Code != 400 || conversationApp(file, false) != "orca" {
				t.Fatal("invalid setting accepted")
			}
		} else if w.Code != 204 || conversationApp(file, false) != target || conversationApp(file, true) != target {
			t.Fatal(target)
		}
	}
}

func TestOrcaFocusScope(t *testing.T) {
	for _, id := range []string{"orca-known", "orca-other"} {
		r := httptest.NewRequest("POST", "/", strings.NewReader(`{"ID":"`+id+`"}`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		called := false
		openOrcaThread(w, r, []Session{{ID: "orca-known", OrcaOnly: true}}, func(s Session) error { called = true; return nil })
		if id == "orca-known" && (!called || w.Code != 204) || id != "orca-known" && (called || w.Code != 400) {
			t.Fatal(id)
		}
	}
}

func TestOrcaConfirmationHeader(t *testing.T) {
	const id = "019521ab-117c-7db5-8511-8c2fae12db53"
	for _, outcome := range []error{nil, errClosedTab, errUnlinked, errors.New("no selection")} {
		r := httptest.NewRequest("POST", "/", strings.NewReader(`{"ID":"`+id+`"}`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		openOrcaThread(w, r, []Session{{ID: id}}, func(Session) error { return outcome })
		if (w.Header().Get("X-Baby-Opened") == "orca") != (outcome == nil) {
			t.Fatalf("incorrect confirmation for %v", outcome)
		}
	}
}
