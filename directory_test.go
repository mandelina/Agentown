package main

import (
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRoomSlots(t *testing.T) {
	dir := t.TempDir()
	project := func(n int) Session {
		return Session{Workspace: fmt.Sprintf("%024x", n), Project: fmt.Sprintf("P%d", n)}
	}
	var rows []Session
	for i := 1; i <= 8; i++ {
		rows = append(rows, project(i))
	}
	first := buildingDirectory(dir, rows)
	if !first.Saved || len(first.Slots) != 8 {
		t.Fatal(first)
	}
	rows[7].Project = "AAA"
	rows = append(rows, project(0))
	next := buildingDirectory(dir, rows)
	for i, id := range first.Slots {
		if next.Slots[i] != id {
			t.Fatal("project moved", i)
		}
	}
	rows = rows[1:]
	if buildingDirectory(dir, rows).Dormant[first.Slots[0]] != "P1" {
		t.Fatal("expected reserved first room")
	}
	rows = append(rows, project(10))
	next = buildingDirectory(dir, rows)
	if next.Slots[0] != first.Slots[0] || next.Slots[7] != first.Slots[7] {
		t.Fatal(next)
	}
	if buildingDirectory(dir, append(rows, project(1))).Slots[0] != first.Slots[0] {
		t.Fatal("returning project lost position")
	}
	change := func(id string, retire bool, items []Session) int {
		r := httptest.NewRequest("POST", "/move-room", strings.NewReader(fmt.Sprintf(`{"Version":"%s","Slot":0,"Expected":"%s"}`, next.Version, first.Slots[0])))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		changeRoom(w, r, dir, id, items, retire)
		return w.Code
	}
	if change(project(10).Workspace, false, rows) != 409 || change(first.Slots[0], true, append(rows, project(1))) != 409 {
		t.Fatal("dormant slot overwritten or active room retired")
	}
	if change(first.Slots[0], true, rows) != 204 || change(first.Slots[0], true, rows) != 409 {
		t.Fatal("retirement and stale version check")
	}
	rows = append(rows, project(11))
	next = buildingDirectory(dir, rows)
	if next.Slots[0] != project(11).Workspace || next.Slots[9] != project(10).Workspace {
		t.Fatal("vacancy was not reused", next)
	}
}

func TestBuildingAlerts(t *testing.T) {
	dir := t.TempDir()
	rows := []Session{{ID: "q", Workspace: "a", Status: 5}, {ID: "approval", Workspace: "b", Status: 4}, {ID: "letter", Workspace: "b", Status: 1, completion: "turn1"}}
	if len(buildingDirectory(dir, rows).Alerts) != 2 {
		t.Fatal("alert count")
	}
	receipts := filepath.Join(dir, "b", "receipts")
	if err := os.MkdirAll(receipts, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(receiptPath(receipts, "letter"), []byte("turn1"), 0600); err != nil {
		t.Fatal(err)
	}
	d := buildingDirectory(dir, rows)
	if len(d.Alerts) != 1 || d.Alerts[0].ID != "q" {
		t.Fatal(d)
	}
	rows[2].completion = "turn2"
	if len(buildingDirectory(dir, rows).Alerts) != 2 {
		t.Fatal("new completion missing")
	}
}
