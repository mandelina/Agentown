package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode/utf8"
)

func TestReplyPreview(t *testing.T) {
	for _, text := range []string{"**API_KEY**: EXAMPLE_SECRET", "**password** = EXAMPLE_SECRET", "`API_KEY`: `EXAMPLE_SECRET`"} {
		raw, _ := json.Marshal(text)
		if got := shortPreview(answerText(raw)); strings.Contains(got, "EXAMPLE_SECRET") || !strings.Contains(got, "[가림]") {
			t.Fatalf("credential in formatted text was not masked: %q", got)
		}
	}
	const final = `{"type":"event_msg","payload":{"type":"agent_message","phase":"final_answer","message":"첫 줄\n\n둘째 줄\nPRIVATE_THIRD"}}`
	const complete = `{"type":"event_msg","payload":{"type":"task_complete"}}`
	for _, tc := range []struct {
		name   string
		events []string
		want   string
	}{
		{"fallback", []string{final, complete}, "첫 줄\n둘째 줄…"},
		{"prefer completion", []string{final, `{"type":"event_msg","payload":{"type":"turn_complete","last_agent_message":"**완료** API_KEY=SECRET"}}`}, "완료 API_KEY=[가림]"},
		{"new turn", []string{final, complete, `{"type":"event_msg","payload":{"type":"user_message","message":"PRIVATE_USER"}}`, complete}, ""},
		{"tool", []string{`{"type":"response_item","payload":{"type":"message","message":"PRIVATE_TOOL"}}`, complete}, ""},
		{"progress", []string{`{"type":"event_msg","payload":{"type":"agent_message","phase":"commentary","message":"PRIVATE_PROGRESS"}}`, complete}, ""},
		{"turn mismatch", []string{`{"type":"event_msg","payload":{"type":"agent_message","turn_id":"old","message":"PRIVATE_OLD"}}`, `{"type":"event_msg","payload":{"type":"task_complete","turn_id":"new"}}`}, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			root := t.TempDir()
			file := filepath.Join(root, "log.jsonl")
			data := `{"type":"session_meta","payload":{"id":"sample","cwd":"/test"}}` + "\n" + strings.Join(tc.events, "\n")
			if err := os.WriteFile(file, []byte(data), 0600); err != nil {
				t.Fatal(err)
			}
			info, err := os.Stat(file)
			if err != nil {
				t.Fatal(err)
			}
			s := parse(file, info)
			if s.preview != tc.want || s.completion == "" {
				t.Fatalf("unexpected preview %q", s.preview)
			}
			alerts := buildingDirectory(root, []Session{s}).Alerts
			if len(alerts) != 1 || alerts[0].Preview != tc.want {
				t.Fatal("wrong letter preview")
			}
			if s.Preview != "" {
				t.Fatal("preview exposed before checking receipt")
			}
			receipts := filepath.Join(root, s.Workspace, "receipts")
			if err := os.MkdirAll(receipts, 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(receiptPath(receipts, s.ID), []byte(s.completion), 0600); err != nil {
				t.Fatal(err)
			}
			if len(buildingDirectory(root, []Session{s}).Alerts) != 0 {
				t.Fatal("read letter exposed")
			}
		})
	}
	raw, _ := json.Marshal(strings.Repeat("가", 105) + " sk-" + strings.Repeat("X", 80))
	if got := shortPreview(answerText(raw)); strings.Contains(got, "XXX") || utf8.RuneCountInString(got) > 120 {
		t.Fatal("unmasked or overlong preview")
	}
}
