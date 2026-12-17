package main

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestWorkingBeforeScanLimit(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "sessions")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	add := func(id, kind string, age, mtime time.Duration) {
		t.Helper()
		file := filepath.Join(dir, id+".jsonl")
		data := fmt.Sprintf(`{"type":"session_meta","payload":{"id":%q,"cwd":"/Demo"}}
{"type":"event_msg","timestamp":%q,"payload":{"type":%q}}`, id, now.Add(-age).Format(time.RFC3339Nano), kind)
		if err := os.WriteFile(file, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Chtimes(file, now.Add(-mtime), now.Add(-mtime)); err != nil {
			t.Fatal(err)
		}
	}
	for i := 0; i < 100; i++ {
		add(fmt.Sprint(i), "task_complete", time.Minute, time.Minute)
	}
	add("active", "task_started", time.Second, 2*time.Hour)
	for range 2 {
		rows := scan(root)
		d := buildingDirectory(root, rows)
		if len(rows) != 100 || len(d.Working) != 1 || d.Working[0].ID != "active" || d.Counts[d.Working[0].Workspace].Working != 1 {
			t.Fatalf("working list: %+v", d.Working)
		}
	}
	add("active", "task_complete", 0, 2*time.Hour)
	if len(buildingDirectory(root, scan(root)).Working) != 0 {
		t.Fatal("completed session still working")
	}
}
