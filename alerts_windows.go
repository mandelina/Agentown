package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
)

func orcaDatabase(name string) string {
	root := os.Getenv("ORCA_USER_DATA_PATH")
	if root == "" {
		root = filepath.Join(os.Getenv("APPDATA"), "orca")
	}
	if !localPath(root) {
		return ""
	}
	file := filepath.Join(root, name)
	if info, err := os.Lstat(file); err != nil || !info.Mode().IsRegular() {
		return ""
	}
	return file
}

// A worker can still have a visible chat tab. Use the assignee, never the
// dispatch creator (which is normally the main conversation).
func orcaMainIDs() (map[string]bool, bool) {
	domain := orcaDatabase("agent-session-domain.db")
	orch := orcaDatabase("orchestration.db")
	if domain == "" || orch == "" {
		return nil, false
	}
	tabs, ok := queryMetadata(domain, `
 SELECT 0,json_array(t.session_id,lower(json_extract(record_json,'$.provider')),
   json_extract(record_json,'$.providerHandleChain[#-1].handle.threadId'),
   json_extract(record_json,'$.location.executionHostId'))
 FROM agent_session_tabs t LEFT JOIN agent_session_records r USING(session_id)
 WHERE t.tab_id='structured-agent-session-'||t.session_id`, 4096)
	if !ok {
		return nil, false
	}
	workers, ok := queryReceipts(orch, `
 SELECT 0,assignee_orca_session_id FROM dispatch_contexts WHERE assignee_orca_session_id IS NOT NULL
 UNION SELECT 0,substr(pane_key,26,36) FROM worker_terminal_resources
 WHERE pane_key GLOB 'structured-agent-session-*:*'`)
	if !ok {
		return nil, false
	}
	return mainTabIDs(tabs, workers)
}

func mainTabIDs(tabs, workers []receiptRow) (map[string]bool, bool) {
	excluded := map[string]bool{}
	for _, row := range workers {
		if row.value == "" {
			return nil, false
		}
		excluded[strings.ToLower(row.value)] = true
	}
	ids := map[string]bool{}
	seen := map[string]bool{}
	for _, row := range tabs {
		var data [4]string
		if json.Unmarshal([]byte(row.value), &data) != nil {
			return nil, false
		}
		id, provider, thread := data[0], data[1], data[2]
		if strings.TrimSpace(id) == "" || strings.TrimSpace(provider) == "" || strings.TrimSpace(data[3]) == "" {
			return nil, false
		}
		if data[3] != "local" {
			continue
		}
		main := !excluded[strings.ToLower(id)]
		if main {
			ids["orca-"+identityKey(provider, "orca-local", id)] = true
		}
		if provider == "codex" && threadID.MatchString(thread) {
			ids[thread] = main && !seen[thread]
			seen[thread] = true
		}
	}
	return ids, true
}
