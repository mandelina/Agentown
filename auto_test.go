package main

import (
	"fmt"
	"os"
	"path/filepath"

	"strings"
	"testing"
	"time"
)

func fixture(t *testing.T) *automation {
	home := t.TempDir()
	mailDir = filepath.Join(home, "messages")
	d := filepath.Join(home, "sessions")
	os.Mkdir(d, 0700)
	for i, name := range []string{"one", "two", "other", "three"} {
		cwd := "/demo"
		if i == 2 {
			cwd = "/other"
		}
		data := fmt.Sprintf(`{"type":"session_meta","payload":{"id":"%s","cwd":"%s"}}
{"type":"response_item","payload":{"type":"custom_tool_call","name":"apply_patch","input":"*** Update File: search.ts"}}
{"type":"event_msg","payload":{"type":"turn_complete"}}`, name, cwd)
		path := filepath.Join(d, name+".jsonl")
		if err := os.WriteFile(path, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
		old := time.Now().Add(-time.Minute)
		os.Chtimes(path, old, old)
	}
	return &automation{home: home}
}
func finishJob(t *testing.T, a *automation) {
	for i := 0; i < 250 && a.Running; i++ {
		time.Sleep(time.Millisecond)
		a.tick(time.Now())
	}
	if a.Running {
		t.Fatal("stalled")
	}
}
func TestGuardAndReplies(t *testing.T) {
	a := fixture(t)
	now := time.Now()
	if a.enable(route{"one", "other", "local"}, now) == nil {
		t.Fatal("different workspaces")
	}
	if err := a.enable(route{"one", "two", "local"}, now.Add(-time.Second)); err != nil {
		t.Fatal(err)
	}
	for _, s := range []string{"대화", "[결과 #42] [인계 #9] test", "[확인 #44] test", "[인계 #42] check", "[인계 #42] repeat"} {
		if err := send(a.home, "one", "two", s, false); err != nil {
			t.Fatal(err)
		}
	}
	send(a.home, "three", "two", "[인계 #33] test", false)
	send(a.home, "two", "one", "[인계 #34] test", false)
	storeMessage(Message{From: "one", To: "two", Text: "[인계 #888] feedback", Auto: true})
	a.tick(time.Now())
	finishJob(t, a)
	a.tick(time.Now())
	out := messages("one")
	if a.Used != 1 || a.Running || !strings.Contains(out[len(out)-1].Text, "겹침 search.ts") || !strings.HasPrefix(out[len(out)-2].Text, "[확인 #42]") {
		t.Fatal(a, out)
	}
	for _, s := range []string{"43", "44", "45"} {
		send(a.home, "one", "two", "[인계 #"+s+"] test", true)
		a.tick(time.Now())
		finishJob(t, a)
	}
	if a.Mode != "" || a.Used != 3 {
		t.Fatal(a)
	}
}
func TestCancellation(t *testing.T) {
	a := fixture(t)
	a.enable(route{"one", "two", "local"}, time.Now().Add(-time.Second))
	send(a.home, "one", "two", "[인계 #Q1] hello", true)
	a.tick(time.Now())
	a.stop("stop")
	finishJob(t, a)
	out := messages("two")
	if len(out) != 3 || !strings.Contains(out[2].Text, "중지됨") {
		t.Fatal(out)
	}
}
func TestStaleAndExpiry(t *testing.T) {
	a := fixture(t)
	send(a.home, "one", "two", "[인계 #OLD] old", true)
	now := time.Now()
	a.enable(route{"one", "two", "local"}, now)
	a.tick(now)
	if a.Used != 0 {
		t.Fatal(a)
	}
	a.tick(now.Add(31 * time.Minute))
	if a.Mode != "" {
		t.Fatal(a)
	}
}
func TestLocalOnly(t *testing.T) {
	a := fixture(t)
	for _, mode := range []string{"codex", "remote", ""} {
		if a.enable(route{"one", "two", mode}, time.Now()) == nil {
			t.Fatal(mode)
		}
	}
}
