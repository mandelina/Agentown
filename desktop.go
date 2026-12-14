package main

import (
	"bufio"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"regexp"
	"strings"
)

var threadID = regexp.MustCompile(`(?i)^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$`)

func cleanTitle(id, title string) string {
	title = strings.Join(strings.Fields(maskSecrets(title)), " ")
	if strings.EqualFold(title, id) || threadID.MatchString(title) {
		return ""
	}
	if chars := []rune(title); len(chars) > 180 {
		return string(chars[:180]) + "…"
	}
	return title
}

// Keep titles scoped to the on-screen project. A renamed thread's last
// index entry wins. Do not use private prompt text as a title fallback.
func loadTitles(home string, rows []Session) {
	wanted := map[string]int{}
	for i, s := range rows {
		wanted[s.ID] = i
	}
	f, err := os.OpenInRoot(home, "session_index.jsonl")
	if err != nil {
		return
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		return
	}
	start := max(int64(0), info.Size()-(8<<20))
	reader := bufio.NewReader(io.NewSectionReader(f, start, info.Size()-start))
	if start != 0 {
		reader.ReadBytes('\n')
	}
	for {
		line, e := reader.ReadBytes('\n')
		var v struct {
			ID, Title string
			Name      string `json:"thread_name"`
		}
		if len(line) < 65536 && json.Unmarshal(line, &v) == nil {
			if i, ok := wanted[v.ID]; ok {
				if v.Name == "" {
					v.Name = v.Title
				}
				rows[i].Title = cleanTitle(v.ID, v.Name)
			}
		}
		if e != nil {
			break
		}
	}
}

// Only the fixed local-chat protocol and a discovered ID can reach the OS.
func openThread(w http.ResponseWriter, r *http.Request, ids map[string]bool, launch func(string) error) {
	var body struct{ ID string }
	if r.Method != "POST" || json.NewDecoder(http.MaxBytesReader(w, r.Body, 512)).Decode(&body) != nil || !threadID.MatchString(body.ID) || !ids[body.ID] {
		http.Error(w, "invalid session", 400)
		return
	}
	if err := launch("codex://threads/" + body.ID); err != nil {
		http.Error(w, "Codex 앱 연결을 확인하세요.", 503)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
