package main

import (
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestChatScope(t *testing.T) {
	a := fixture(t)
	rows := scan(a.home)
	var s Session
	for _, v := range rows {
		if v.ID == "one" {
			s = v
		}
	}
	f, err := os.OpenFile(s.logPath, os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Fprint(f, `
{"type":"event_msg","payload":{"type":"user_message","message":"question"}}
{"type":"response_item","payload":{"type":"message","message":"internal"}}
{"type":"event_msg","payload":{"type":"exec_command_end","message":"internal"}}
{"type":"event_msg","payload":{"type":"agent_message","message":"answer"}}`)
	f.Close()
	for _, tc := range []struct {
		id     string
		status int
	}{{"one", 200}, {"other", 404}, {"unknown", 404}, {"../one", 400}} {
		r := httptest.NewRequest("POST", "/conversation", strings.NewReader(fmt.Sprintf(`{"ID":%q}`, tc.id)))
		w := httptest.NewRecorder()
		serveChat(w, r, a.home, s.Workspace, rows)
		b := w.Body.String()
		if w.Code != tc.status || strings.Contains(b, "internal") || ((strings.Contains(b, "question") && strings.Contains(b, "answer")) != (tc.status == 200)) {
			t.Fatal(tc, w.Code, b)
		}
	}
	s.ID = "mismatch"
	if _, err := recentChat(a.home, s); err == nil {
		t.Fatal("invalid session accepted")
	}
}
func TestChatLimits(t *testing.T) {
	a := fixture(t)
	s := scan(a.home)[0]
	f, err := os.OpenFile(filepath.Clean(s.logPath), os.O_APPEND|os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	fmt.Fprintln(f)
	fmt.Fprintln(f, strings.Repeat("a", int(tailBytes)))
	for i := 0; i < 42; i++ {
		fmt.Fprintf(f, "{\"type\":\"event_msg\",\"payload\":{\"type\":\"user_message\",\"message\":\"%d%s\"}}\n", i, strings.Repeat("한", 6100))
	}
	f.Close()
	out, err := recentChat(a.home, s)
	if err != nil || !out.Limited || len(out.Lines) != 40 || len([]rune(out.Lines[0].Text)) != 6001 || !strings.HasPrefix(out.Lines[0].Text, "2") {
		t.Fatal(err, len(out.Lines))
	}
}
