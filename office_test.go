package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestAgeAndMail(t *testing.T) {
	home := t.TempDir()
	mailDir = filepath.Join(home, "mail")
	dir := filepath.Join(home, "sessions")
	os.Mkdir(dir, 0700)
	for i := 0; i < 2; i++ {
		data := fmt.Sprintf(`{"type":"session_meta","timestamp":"2026-01-02T11:11:11Z","payload":{"id":"%d","timestamp":"2025-08-09T00:00:00Z","cwd":"C:\\demo"}}
{"type":"event_msg","payload":{"type":"turn_complete"}}`, i)
		if err := os.WriteFile(filepath.Join(dir, fmt.Sprintf("%d.jsonl", i)), []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	items := scan(home)
	if len(items) != 2 || items[0].Created != time.Date(2025, 8, 9, 0, 0, 0, 0, time.UTC).Unix() || items[0].Status != 1 {
		t.Fatal(items)
	}
	if send(home, "0", "1", "hello", false) != nil || send(home, "1", "0", "ok", true) != nil || len(messages("0")) != 2 || len(messages("2")) != 0 || send(home, "0", "0", "fail", false) == nil {
		t.Fatal("mail")
	}
}

func TestWorkspacesAndRequests(t *testing.T) {
	home := t.TempDir()
	dir := filepath.Join(home, "sessions")
	os.Mkdir(dir, 0700)
	for i, folder := range []string{"C:/first/V2", "C:/second/V2", "C:/first/V2"} {
		data := fmt.Sprintf(`{"type":"session_meta","payload":{"id":"%d","cwd":"%s"}}
{"type":"response_item","payload":{"type":"custom_tool_call","name":"apply_patch","input":"*** Begin Patch\n*** Update File: src/Search.ts\n*** End Patch"}}
{"type":"event_msg","payload":{"type":"exec_approval_request"}}`, i, folder)
		if err := os.WriteFile(filepath.Join(dir, fmt.Sprintf("%d.jsonl", i)), []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	result := map[string]Session{}
	for _, s := range scan(home) {
		result[s.ID] = s
	}
	a, b, c := result["0"], result["1"], result["2"]
	if a.Project == b.Project || a.Project != c.Project || a.Status != 4 || len(a.Files) != 1 || a.Files[0] != "c:/first/v2/src/search.ts" {
		t.Fatal(result)
	}
}

func TestActivityLabels(t *testing.T) {
	for raw, want := range map[string]string{
		`{"cmd":"npm run build --secret=no"}`: "빌드 요청",
		`{"cmd":"go test ./..."}`:             "테스트 실행 요청",
		`{"command":"git diff secret-file"}`:  "변경 사항 확인 요청",
		`{"cmd":"echo pytest password"}`:      "명령 실행 요청",
		`{"cmd":"rg private"}`:                "파일 탐색 요청",
		`{"cmd":"pnpm lint"}`:                 "코드 검사 요청",
	} {
		if got := commandActivity(raw); got != want {
			t.Errorf("got %q want %q", got, want)
		}
	}
}
