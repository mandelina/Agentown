//go:build personal

package main

import (
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestCharacterPersistence(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "characters-v1.json")
	store := &characterStore{file: file}
	var rows []Session
	for i := 0; i < 100; i++ {
		rows = append(rows, Session{Workspace: "same", ID: fmt.Sprintf("session-%d", i), Title: []string{"one", "테스트", "review"}[i%3]})
	}
	if !store.office(dir, rows, rows) {
		t.Fatal("save")
	}
	assigned := map[string]int{}
	for floor := 0; floor < 3; floor++ {
		seen := map[int]bool{}
		for i := floor; i < len(rows); i += 3 {
			if len(seen) == 6 {
				clear(seen)
			}
			col := *rows[i].Character
			if seen[col] {
				t.Fatal("duplicate on page", i)
			}
			seen[col] = true
			assigned[rows[i].ID] = col
		}
	}
	before, err := os.Stat(file)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := os.ReadFile(file)
	if err != nil || strings.Contains(string(raw), "session-") || strings.Contains(string(raw), "same") {
		t.Fatal("unexpected data")
	}
	// Removing sessions from view must not free their identities.
	store = &characterStore{file: file}
	if !store.office(dir, rows[:1], rows[:1]) {
		t.Fatal("read")
	}
	slices.Reverse(rows)
	if !store.office(dir, rows, rows) {
		t.Fatal("return")
	}
	for _, s := range rows {
		if *s.Character != assigned[s.ID] {
			t.Fatal("rerolled", s.ID)
		}
	}
	after, err := os.Stat(file)
	if err != nil || !os.SameFile(before, after) {
		t.Fatal("unchanged roster was rewritten")
	}
}

func TestCharacterProjectsAndLetters(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "characters-v1.json")
	var active []Session
	var counts colorCounts
	for i := 0; i < 16; i++ {
		active = append(active, Session{Workspace: fmt.Sprintf("room%d", i), ID: "same"})
		store := &characterStore{file: file}
		if !store.office(dir, active[i:], active) {
			t.Fatal("save")
		}
		counts[*active[i].Character]++
	}
	for _, n := range counts {
		if n != 2 {
			t.Fatal("project distribution", counts)
		}
	}
	store := &characterStore{file: file}
	guest := &loungeGuest{}
	if !store.lounge([]alertRef{{Workspace: "room0", ID: "same", Guest: guest}}, active) || guest.Color != *active[0].Character {
		t.Fatal("letter changed character")
	}
	pinned := &loungeGuest{Color: 0, CustomColor: true}
	if !store.lounge([]alertRef{{Workspace: "room0", ID: "same", Guest: pinned}}, active) {
		t.Fatal("save pin")
	}
	store = &characterStore{file: file}
	if !store.office(dir, active[:1], active) || *active[0].Character != 0 {
		t.Fatal("lost explicit zero")
	}
}

func TestDamagedCharacterFile(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "characters-v1.json")
	for _, bad := range []string{"{", "null", `{"invalid":9}`} {
		if err := os.WriteFile(file, []byte(bad), 0600); err != nil {
			t.Fatal(err)
		}
		c := &characterStore{file: file}
		rows := []Session{{Workspace: "room", ID: "s"}}
		if c.office(dir, rows, rows) {
			t.Fatal("missing save warning")
		}
		data, err := os.ReadFile(file)
		if err != nil || string(data) != bad {
			t.Fatal("damaged file overwritten")
		}
	}
}
