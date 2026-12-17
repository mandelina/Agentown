package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestOrcaLocalSmoke(t *testing.T) {
	if os.Getenv("BABYOFFICE_TEST_ORCA") != "1" {
		t.Skip("requires local Orca")
	}
	rows, report, err := readOrca()
	if err != nil {
		t.Fatal(err)
	}
	home := os.Getenv("CODEX_HOME")
	if home == "" {
		home = filepath.Join(os.Getenv("USERPROFILE"), ".codex")
	}
	local := scan(home)
	all, report := combineOrca(local, rows, report)
	t.Logf("local=%d total=%d summary=%+v", len(local), len(all), report)
}

func TestOrcaDedup(t *testing.T) {
	dir := t.TempDir()
	now := time.Now()
	_, key := workspaceIdentity(dir)
	local := []Session{{ID: "original", Workspace: key, Orca: true, Provider: "codex", Profile: "one", Status: 1, completion: "receipt"}}
	a := orcaAgent{OrcaSessionID: "orca-123", Agent: "codex", State: "waiting", HostID: "local", WorktreeID: "w", Title: "same title", UpdatedAt: now.UnixMilli()}
	other := a
	other.Agent = "gemini"
	remote := a
	remote.HostID = "remote"
	stale := a
	stale.OrcaSessionID = "old"
	stale.State = "done"
	stale.UpdatedAt = now.Add(-8 * 24 * time.Hour).UnixMilli()
	rows, summary, err := orcaRows([]orcaAgent{a, a, other, remote, stale}, []orcaWorkspace{{"w", "local", dir}}, now, orcaReport{})
	if err != nil || len(rows) != 2 {
		t.Fatal("provider or host filtering failed")
	}
	all, report := combineOrca(local, rows, summary)
	if len(all) != 2 || report.Unresolved != 1 || report.Linked != 1 || report.Added != 1 || report.Waiting != 1 {
		t.Fatalf("%+v", report)
	}
	if all[0].completion != "receipt" || all[0].ID != "original" || all[0].Status != 1 || all[0].Profile != "one" {
		t.Fatal("overwrote local record")
	}
	if !all[1].OrcaOnly || all[1].Status != 5 || all[1].Provider != "gemini" || all[1].Workspace != key || all[1].completion != "" {
		t.Fatal("unsafe import")
	}
	b, _ := json.Marshal(all)
	if strings.Contains(string(b), dir) || strings.Contains(string(b), "orca-123") {
		t.Fatal("leaked internal metadata")
	}
}
func TestProfileSeparation(t *testing.T) {
	var profiles []string
	for _, id := range []string{"account-secret-one", "account-secret-two"} {
		path := filepath.Join(t.TempDir(), "meta.jsonl")
		rec := "{\"type\":\"session_meta\",\"payload\":{\"id\":\"thread\",\"originator\":\"orca_desktop\",\"creator_account_id\":\"" + id + "\"}}\n"
		if err := os.WriteFile(path, []byte(rec), 0600); err != nil {
			t.Fatal(err)
		}
		info, _ := os.Stat(path)
		s := parse(path, info)
		b, _ := json.Marshal(s)
		if !s.Orca || s.OrcaOnly || s.Profile == "" || strings.Contains(string(b), id) {
			t.Fatal("account metadata")
		}
		profiles = append(profiles, s.Profile)
	}
	if profiles[0] == profiles[1] || profiles[0] == identityKey("gemini", "creator", "account-secret-one") {
		t.Fatal("profile collision")
	}
}
func TestOrcaDisconnect(t *testing.T) {
	b := newOrca(t.TempDir())
	var wg sync.WaitGroup
	ch := make(chan struct{})
	b.fetch = func() ([]Session, orcaReport, error) {
		defer wg.Done()
		<-ch
		return []Session{{ID: "imported"}}, orcaReport{}, nil
	}
	local := []Session{{ID: "local"}}
	if all, r := b.snapshot(local); r.Enabled || len(all) != 1 {
		t.Fatal("must be opt-in")
	}
	if err := b.enable(true); err != nil {
		t.Fatal(err)
	}
	wg.Add(1)
	b.snapshot(local)
	if err := b.enable(false); err != nil {
		t.Fatal(err)
	}
	close(ch)
	wg.Wait()
	if all, r := b.snapshot(local); r.Enabled || len(all) != 1 {
		t.Fatal("disabled import resurrected")
	}
}

func TestOrcaNestedCodex(t *testing.T) {
	root := t.TempDir()
	child := filepath.Join(root, "frontend")
	sibling := filepath.Join(root, "frontend-more")
	for _, tc := range []struct {
		local, orca string
		want        int
	}{{child, root, 1}, {root, child, 1}, {child, sibling, 2}} {
		_, a := workspaceIdentity(tc.local)
		_, b := workspaceIdentity(tc.orca)
		local := []Session{{ID: "local", Workspace: a, Dir: tc.local, Provider: "codex"}}
		remote := []Session{{ID: "orca-id", Workspace: b, Dir: tc.orca, Provider: "codex", OrcaOnly: true}}
		all, _ := combineOrca(local, remote, orcaReport{})
		if len(all) != tc.want {
			t.Fatalf("got %d, want %d", len(all), tc.want)
		}
	}
}
