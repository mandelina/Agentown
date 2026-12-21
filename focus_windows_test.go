package main

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"
	"time"
)

func TestActiveTabGuards(t *testing.T) {
	const snapshot = `{"ok":true,"result":{"worktrees":[
	 {"worktreeId":"target","hostId":"local","isActive":true,"agents":[
	  {"orcaSessionId":"abc","paneKey":"structured-agent-session-abc:one","conversationName":"검토"}]},
	 {"worktreeId":"other","hostId":"local","agents":[
	  {"orcaSessionId":"def","paneKey":"structured-agent-session-def:two","conversationName":"Review"}]}
	]}}`
	var state tabSnapshot
	if err := json.Unmarshal([]byte(snapshot), &state); err != nil {
		t.Fatal(err)
	}
	target := chatTarget{"abc", "target", "검토"}
	if !state.permits(target) {
		t.Fatal("valid target rejected")
	}
	w := state.Result.Worktrees
	w[0].IsActive, w[1].IsActive = false, true
	if state.permits(target) {
		t.Fatal("stale worktree")
	}
	w[0].IsActive, w[1].IsActive = true, false
	w[1].Agents[0].ConversationName = "검토"
	if state.permits(target) {
		t.Fatal("duplicate title in another workspace")
	}
	w[1].Agents[0].ConversationName = "Review"
	w[0].Agents[0].OrcaSessionID = "def"
	if state.permits(target) {
		t.Fatal("replaced chat")
	}
	w[0].Agents[0].OrcaSessionID = "abc"
	state.Result.Truncated = true
	if state.permits(target) {
		t.Fatal("partial list")
	}
}

func TestClosedTabReplacedAfterSelection(t *testing.T) {
	const live = `{"ok":true,"result":{"worktrees":[
	 {"worktreeId":"office","hostId":"local","isActive":true,"agents":[
	  {"orcaSessionId":"B","paneKey":"structured-agent-session-B:pane","conversationName":"동일한 제목"}]}
	]}}`
	var state tabSnapshot
	if err := json.Unmarshal([]byte(live), &state); err != nil {
		t.Fatal(err)
	}
	original := chatTarget{"A", "office", "동일한 제목"}
	retained := func(string) string { return "A" }
	for _, s := range []Session{{ID: "provider-thread"}, {OrcaOnly: true, ID: "orca-only"}} {
		if verifyOpenTab(s, original, retained, state.permits) == nil {
			t.Fatalf("closed session reported as open (OrcaOnly=%t)", s.OrcaOnly)
		}
	}
	agent := &state.Result.Worktrees[0].Agents[0]
	agent.OrcaSessionID, agent.PaneKey = "A", "structured-agent-session-A:pane"
	for _, s := range []Session{{ID: "provider-thread"}, {OrcaOnly: true, ID: "orca-only"}} {
		if err := verifyOpenTab(s, original, retained, state.permits); err != nil {
			t.Fatal(err)
		}
	}
}

func TestCurrentOrcaMapping(t *testing.T) {
	if os.Getenv("BABY_TEST_MAPPING") != "yes" {
		t.Skip()
	}
	id := orcaChatID(os.Getenv("CODEX_THREAD_ID"))
	if id == "" || id != os.Getenv("ORCA_AGENT_SESSION_ID") {
		t.Fatal("missing mapping")
	}
	only := Session{ID: "orca-" + identityKey("codex", "orca-local", id), OrcaOnly: true}
	if lookupTarget(only).id != id {
		t.Fatal("Orca-only identity mismatch")
	}
	if err := focusOrca(context.Background(), only); err != nil {
		t.Fatal(err)
	}
	if err := focusOrca(context.Background(), Session{ID: os.Getenv("CODEX_THREAD_ID")}); err != nil {
		t.Fatal(err)
	}
}

func TestOrcaTabIdentity(t *testing.T) {
	a := orcaAgent{Kind: "chat", HostID: "local", Agent: "codex", OrcaSessionID: "one", Title: "Example"}
	if orcaTabTitle(Session{}, "one", []orcaAgent{a}) != a.Title || orcaTabTitle(Session{}, "two", []orcaAgent{a}) != "" {
		t.Fatal("identity")
	}
	b := a
	b.OrcaSessionID = "two"
	if orcaTabTitle(Session{}, "one", []orcaAgent{a, b}) != "" {
		t.Fatal("ambiguous")
	}
	b.WorktreeID = "separate"
	if orcaTabTitle(Session{}, "one", []orcaAgent{a, b}) != a.Title {
		t.Fatal("separate workspace")
	}
	b.WorktreeID = a.WorktreeID
	b.Title = "Example - B"
	for _, id := range []string{"one", "two"} {
		if orcaTabTitle(Session{}, id, []orcaAgent{a, b}) != "" {
			t.Fatal("ambiguous activity suffix", id)
		}
	}
}

func TestSwitchOrcaTabs(t *testing.T) {
	other := os.Getenv("BABY_TEST_OTHER_THREAD")
	if os.Getenv("BABY_TEST_MAPPING") != "yes" || other == "" {
		t.Skip()
	}
	ids := []string{other}
	if sibling := os.Getenv("BABY_TEST_SIBLING_THREAD"); sibling != "" {
		ids = append(ids, sibling, other)
	}
	for i, id := range append(ids, os.Getenv("CODEX_THREAD_ID")) {
		start := time.Now()
		if err := focusOrca(context.Background(), Session{ID: id}); err != nil {
			t.Errorf("switch %d failed: %v", i, err)
		}
		t.Logf("switch %d: %v", i, time.Since(start))
	}
}

func TestTargetSnapshotAfterClear(t *testing.T) {
	const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
	const old = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
	const next = "cccccccc-cccc-cccc-cccc-cccccccccccc"
	ws := strings.Repeat("w", 150)
	for _, title := range []string{strings.Repeat("a", 128), strings.Repeat("a", 129), strings.Repeat("\uac00", 43)} {
		snapshot := func(latest string) string {
			return `WITH agent_session_records(session_id,record_json) AS (VALUES ('` + id + `','{"provider":"codex","location":{"executionHostId":"local","workspaceId":"` + ws + `"},"conversationName":"` + title + `","providerHandleChain":[{"handle":{"threadId":"` + old + `"}},{"handle":{"threadId":"` + latest + `"}}]}')),
 agent_session_tabs(session_id,tab_id) AS (VALUES ('` + id + `','structured-agent-session-` + id + `')), `
		}
		want := chatTarget{id, ws, title}
		if got := readTarget(":memory:", Session{ID: old}, snapshot(old)); got != want {
			t.Fatalf("before clear, %d bytes: %+v", len(title), got)
		}
		if got := readTarget(":memory:", Session{ID: old}, snapshot(next)); got != (chatTarget{}) {
			t.Fatal("stale handle accepted")
		}
		if got := readTarget(":memory:", Session{ID: next}, snapshot(next)); got != want {
			t.Fatal("new handle rejected")
		}
		only := Session{OrcaOnly: true, ID: "orca-" + identityKey("codex", "orca-local", id)}
		if got := readTarget(":memory:", only, snapshot(next)); got != want {
			t.Fatal("opaque id rejected")
		}
	}
}
