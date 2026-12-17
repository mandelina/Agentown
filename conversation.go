package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

type chatLine struct{ Role, Text, At string }
type transcript struct {
	Lines   []chatLine
	Limited bool
}

// Display-only masking. Source logs and stored messages stay unchanged.
var tokenPattern = regexp.MustCompile(`(?i)\b(sk-[a-z0-9_-]{16,}|gh[pousr]_[a-z0-9_]{20,}|github_pat_[a-z0-9_]{20,})`)
var authPattern = regexp.MustCompile(`(?i)(\bbearer[ \t]+|\b(?:[a-z0-9_]*api[_-]?key|[a-z0-9_]*access[_-]?token|password|passwd)["']?[ \t]*[:=][ \t]*["']?)[^[:space:]"',;]+`)

func maskSecrets(text string) string {
	text = authPattern.ReplaceAllString(text, "${1}[가림]")
	return tokenPattern.ReplaceAllString(text, "[가림]")
}

const tailBytes int64 = 4 << 20

// Mask before shortening so a cut cannot expose half a token.
func answerText(raw json.RawMessage) string {
	var text string
	if len(raw) == 0 || json.Unmarshal(raw, &text) != nil {
		return ""
	}
	// Markdown can separate a credential label from its delimiter.
	text = strings.ReplaceAll(strings.ReplaceAll(text, "**", ""), "`", "")
	return strings.TrimSpace(maskSecrets(text))
}

func shortPreview(text string) string {
	var lines []string
	for line := range strings.SplitSeq(text, "\n") {
		line = strings.TrimSpace(strings.TrimLeft(strings.TrimSpace(line), "#"))
		if line == "" {
			continue
		}
		if len(lines) == 2 {
			lines[1] += "…"
			break
		}
		lines = append(lines, line)
	}
	preview := []rune(strings.Join(lines, "\n"))
	if len(preview) > 120 {
		return string(preview[:119]) + "…"
	}
	return string(preview)
}

func serveReply(w http.ResponseWriter, r *http.Request, receipts string, items []Session) {
	var req struct{ ID, Unread string }
	if r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" ||
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&req) != nil || req.Unread == "" {
		w.WriteHeader(400)
		return
	}
	for _, s := range items {
		if s.ID == req.ID && !s.OrcaOnly && !s.readUnavailable && s.reply != "" &&
			s.letterToken() == req.Unread && unread(receipts, s) {
			json.NewEncoder(w).Encode(struct{ Text string }{s.reply})
			return
		}
	}
	w.WriteHeader(409)
}

// Use only Codex's display events. Raw model inputs can contain unrelated
// instructions, injected context or tool output and can duplicate these events.
func recentChat(home string, s Session) (transcript, error) {
	result := transcript{Lines: []chatLine{}}
	rel, err := filepath.Rel(home, s.logPath)
	if err != nil || !filepath.IsLocal(rel) {
		return result, errors.New("invalid location")
	}
	f, err := os.OpenInRoot(home, rel)
	if err != nil {
		return result, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || !info.Mode().IsRegular() {
		return result, errors.New("invalid file")
	}
	first, _ := bufio.NewReader(io.LimitReader(f, tailBytes)).ReadBytes('\n')
	var meta Record
	if json.Unmarshal(first, &meta) != nil || meta.Type != "session_meta" || meta.Payload.ID != s.ID || meta.Payload.Cwd != s.Dir || bytes.Contains(meta.Payload.Source, []byte("subagent")) {
		return result, errors.New("session mismatch")
	}
	start := max(int64(0), info.Size()-tailBytes)
	if start > 0 {
		result.Limited = true
		start--
	}
	reader := bufio.NewReader(io.NewSectionReader(f, start, info.Size()-start))
	if result.Limited {
		reader.ReadBytes('\n')
	}
	for {
		line, e := reader.ReadBytes('\n')
		var record struct {
			Type, Timestamp string
			Payload         struct{ Type, Message string }
		}
		if json.Unmarshal(line, &record) == nil && record.Type == "event_msg" {
			role := ""
			switch record.Payload.Type {
			case "user_message":
				role = "user"
			case "agent_message":
				role = "assistant"
			}
			text := strings.TrimSpace(record.Payload.Message)
			if role != "" && text != "" {
				text = maskSecrets(text)
				if len(text) > 6000 {
					r := []rune(text)
					if len(r) > 6000 {
						text = string(r[:6000]) + "…"
						result.Limited = true
					}
				}
				at := record.Timestamp
				if len(at) > 64 {
					at = ""
				}
				if len(result.Lines) >= 40 {
					result.Lines = result.Lines[1:]
					result.Limited = true
				}
				result.Lines = append(result.Lines, chatLine{role, text, at})
			}
		}
		if e == io.EOF {
			break
		}
		if e != nil {
			return transcript{}, e
		}
	}
	return result, nil
}
func serveChat(w http.ResponseWriter, r *http.Request, home, workspace string, rows []Session) {
	var req struct{ ID string }
	if r.Method != "POST" || json.NewDecoder(http.MaxBytesReader(w, r.Body, 512)).Decode(&req) != nil || !validID.MatchString(req.ID) {
		http.Error(w, "invalid request", 400)
		return
	}
	var selected *Session
	for i := range rows {
		if rows[i].ID == req.ID && rows[i].Workspace == workspace {
			if selected != nil {
				http.Error(w, "ambiguous session", 409)
				return
			}
			selected = &rows[i]
		}
	}
	if selected == nil {
		http.NotFound(w, r)
		return
	}
	result, err := recentChat(home, *selected)
	if err != nil {
		http.Error(w, "session unavailable", 409)
		return
	}
	json.NewEncoder(w).Encode(result)
}
