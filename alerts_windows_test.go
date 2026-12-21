package main

import (
	"os"
	"testing"
)

func TestMainTabIDs(t *testing.T) {
	const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	const b = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	tabs := []receiptRow{{0, `["main","codex","` + a + `","local"]`}, {0, `["worker","codex","` + b + `","local"]`}, {0, `["other","gemini",null,"local"]`}}
	workers := []receiptRow{{0, "worker"}}
	ids, ok := mainTabIDs(tabs, workers)
	if !ok || !ids[a] || ids[b] || ids["orca-"+identityKey("codex", "orca-local", "worker")] || !ids["orca-"+identityKey("gemini", "orca-local", "other")] {
		t.Fatal("incorrect tab ownership")
	}
	ids, ok = mainTabIDs(append(tabs, receiptRow{0, `["second","codex","` + a + `","local"]`}), workers)
	if !ok || ids[a] {
		t.Fatal("ambiguous thread")
	}
	for _, invalid := range []string{"", `["orphan",null,null,null]`, `["no-host","codex",null,null]`, `["no-provider",null,null,"local"]`} {
		if _, ok = mainTabIDs([]receiptRow{{0, invalid}}, nil); ok {
			t.Fatal("invalid snapshot accepted")
		}
	}
	if ids, ok = mainTabIDs([]receiptRow{{0, `["remote","codex","` + a + `","remote"]`}}, nil); !ok || len(ids) != 0 {
		t.Fatal("remote-only snapshot is valid and empty")
	}
}

func TestMutedNotifications(t *testing.T) {
	rows := []Session{{ID: "main", Status: 1, completion: "new"}, {ID: "closed", Status: 1, completion: "old", Muted: true}, {ID: "worker", Status: 5, Muted: true}, {ID: "approval", Status: 4, Muted: true}}
	for i := range rows {
		rows[i].Workspace = "aaaaaaaaaaaaaaaaaaaaaaaa"
	}
	d := buildingDirectory(t.TempDir(), rows)
	if len(d.Alerts) != 1 || d.Alerts[0].ID != "main" || len(d.Approvals) != 0 || d.Counts[rows[0].Workspace].Total != 4 {
		t.Fatal("unexpected alert or history loss")
	}
}

func TestLocalMainAlertCounts(t *testing.T) {
	if os.Getenv("BABY_TEST_ALERT_COUNTS") != "yes" {
		t.Skip()
	}
	ids, ok := orcaMainIDs()
	if !ok || !ids[os.Getenv("CODEX_THREAD_ID")] {
		t.Fatal("current main chat missing")
	}
	home := os.Getenv("CODEX_HOME")
	rows := scan(home)
	new(codexReceipts).syncCodexReadState(home, rows)
	before, after, open := 0, 0, 0
	for _, s := range rows {
		if ids[s.ID] {
			open++
		}
		if s.readRevision != "" {
			before++
			if ids[s.ID] {
				after++
			}
		}
	}
	t.Logf("scanned=%d open main=%d unread with provider revision before=%d after=%d", len(rows), open, before, after)
}
