// Synthetic, local-only CLI for qa/orca.cjs. Refuse all other commands.
package main

import (
	"encoding/json"
	"os"
	"strings"
	"time"
)

func main() {
	var result any
	switch strings.Join(os.Args[1:], " ") {
	case "agent list --environment local --json":
		agent := func(id, provider, state string) any {
			return map[string]any{
				"orcaSessionId": id, "agent": provider, "hostId": "local", "worktreeId": "sample",
				"state": state, "title": "Orca sample", "lastAssistantMessage": "PRIVATE_REPLY", "updatedAt": time.Now().UnixMilli(),
			}
		}
		result = map[string]any{"agents": []any{
			agent("orca-1", "codex", "done"), agent("orca-2", "gemini", "waiting"), agent("orca-2", "gemini", "waiting"),
		}}
	case "worktree ps --limit 500 --environment local --json":
		result = map[string]any{"worktrees": []any{map[string]any{
			"worktreeId": "sample", "hostId": "local", "path": os.Getenv("CODEX_HOME"), "preview": "PRIVATE_PREVIEW",
		}}}
	default:
		os.Exit(2)
	}
	json.NewEncoder(os.Stdout).Encode(map[string]any{"ok": true, "result": result})
}
