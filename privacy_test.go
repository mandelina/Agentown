package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMaskDisplay(t *testing.T) {
	for _, input := range []string{"Authorization: Bearer EXAMPLE_SECRET", "OPENAI_API_KEY=EXAMPLE_SECRET", `"password": "EXAMPLE_SECRET"`, "sk-EXAMPLE_SECRET_123456", "github_pat_EXAMPLE_SECRET_12345678"} {
		if got := maskSecrets(input); strings.Contains(got, "EXAMPLE_SECRET") || !strings.Contains(got, "[가림]") {
			t.Fatal("unmasked value")
		}
	}
	if maskSecrets("작업 완료 · 파일 3개") != "작업 완료 · 파일 3개" {
		t.Fatal("normal text changed")
	}
}
func TestPairPrivacy(t *testing.T) {
	a := fixture(t)
	one, _, err := findPair(a.home, route{"one", "two", "local"})
	if err != nil {
		t.Fatal(err)
	}
	for _, m := range []Message{
		{From: "one", To: "two", Text: "OK1 password=EXAMPLE_SECRET", Workspace: one.Workspace},
		{From: "two", To: "one", Text: "OK2", Workspace: one.Workspace},
		{From: "one", To: "three", Text: "PRIVATE", Workspace: one.Workspace},
		{From: "one", To: "two", Text: "PRIVATE", Workspace: "wrong"},
	} {
		if err := storeMessage(m); err != nil {
			t.Fatal(err)
		}
	}
	ids := map[string]bool{"one": true, "two": true, "three": true}
	for _, pair := range [][2]string{{"one", "two"}, {"one", "other"}, {"", ""}, {"one", "one"}} {
		r := httptest.NewRequest("GET", "/messages", nil)
		r.Header.Set("X-Baby-From", pair[0])
		r.Header.Set("X-Baby-To", pair[1])
		w := httptest.NewRecorder()
		serveMail(w, r, a.home, one.Workspace, ids)
		if pair[1] != "two" {
			if w.Code != 400 {
				t.Fatal("unscoped read")
			}
			continue
		}
		var rows []Message
		if json.Unmarshal(w.Body.Bytes(), &rows) != nil || len(rows) != 2 || strings.Contains(w.Body.String(), "PRIVATE") || strings.Contains(w.Body.String(), "EXAMPLE_SECRET") {
			t.Fatal("pair disclosure")
		}
	}
}
func TestAmbiguousSessionHidden(t *testing.T) {
	a := fixture(t)
	os.WriteFile(filepath.Join(a.home, "sessions", "duplicate.jsonl"), []byte(`{"type":"session_meta","payload":{"id":"one","cwd":"/another-project"}}`), 0600)
	for _, s := range scan(a.home) {
		if s.ID == "one" {
			t.Fatal("ambiguous mailbox")
		}
	}
}
