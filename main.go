package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed web/index.html web/app.js web/art.js web/atlas.js web/board.js web/lounge.js web/markers.js web/orca.js web/roam.js web/style.css web/three.js web/world.js web/LICENSE
var web embed.FS

type Session struct {
	Character                    *int   `json:",omitempty"`
	Provider                     string `json:",omitempty"`
	Profile                      string `json:",omitempty"`
	Orca                         bool   `json:",omitempty"`
	OrcaOnly                     bool   `json:",omitempty"`
	Muted                        bool   `json:",omitempty"`
	logPath, completion          string
	readRevision                 string
	readUnavailable              bool
	question, request, turnID    string
	preview, reply               string
	Preview                      string `json:",omitempty"`
	ID, Project, Title, Activity string
	Status                       int
	Unread                       string `json:",omitempty"`
	Updated, Created             int64
	Workspace                    string
	Dir                          string `json:"-"`
	Files                        []string
}
type Record struct {
	Type, Timestamp string
	Payload         struct {
		Type, ID, Cwd, Name, Timestamp string
		ThreadName                     string `json:"thread_name"`
		CallID                         string `json:"call_id"`
		TurnID                         string `json:"turn_id"`
		Originator                     string
		Account                        string `json:"creator_account_id"`
		Questions                      []struct{ Question string }
		Title                          string
		Phase                          string
		Message                        json.RawMessage
		LastAgentMessage               json.RawMessage `json:"last_agent_message"`
		Source                         json.RawMessage
		Changes                        map[string]json.RawMessage
		Input, Arguments               string
		Success                        *bool
	}
}

// Only return an allowlisted label. Never expose command text or its arguments.
func commandActivity(raw string) string {
	var input struct {
		Cmd     string
		Command string
	}
	if json.Unmarshal([]byte(raw), &input) == nil {
		cmd := input.Cmd
		if cmd == "" {
			cmd = input.Command
		}
		fields := strings.Fields(cmd)
		if len(fields) > 0 {
			first := strings.TrimSuffix(path.Base(strings.ReplaceAll(fields[0], `\`, "/")), ".exe")
			second := ""
			if len(fields) > 1 {
				second = fields[1]
			}
			switch first {
			case "pytest", "vitest", "jest":
				return "테스트 실행 요청"
			case "python", "python3":
				if second == "-m" && len(fields) > 2 && (fields[2] == "pytest" || fields[2] == "unittest") {
					return "테스트 실행 요청"
				}
			case "rg", "grep", "find", "ls", "cat", "head", "tail":
				return "파일 탐색 요청"
			case "git":
				if second == "diff" || second == "status" {
					return "변경 사항 확인 요청"
				}
			case "go", "cargo", "npm", "pnpm", "yarn", "bun", "dotnet":
				if second == "run" && len(fields) > 2 {
					second = fields[2]
				}
				switch second {
				case "test":
					return "테스트 실행 요청"
				case "build":
					return "빌드 요청"
				case "lint", "vet", "check", "typecheck":
					return "코드 검사 요청"
				}
			}
		}
	}
	return "명령 실행 요청"
}

func normalize(cwd, f string) string {
	f = strings.ReplaceAll(strings.TrimSpace(f), `\`, "/")
	if f == "" {
		return ""
	}
	if !strings.HasPrefix(f, "/") && !strings.Contains(f, ":/") {
		f = path.Join(cwd, f)
	}
	return strings.ToLower(path.Clean(f))
}
func parse(path string, info fs.FileInfo) Session {
	var s Session
	f, e := os.Open(path)
	if e != nil {
		return s
	}
	defer f.Close()
	line, _ := bufio.NewReader(io.LimitReader(f, 4<<20)).ReadBytes('\n')
	var meta Record
	if json.Unmarshal(line, &meta) != nil || meta.Type != "session_meta" || bytes.Contains(meta.Payload.Source, []byte("subagent")) {
		return s
	}
	s.ID = meta.Payload.ID
	s.Provider = "codex"
	s.Profile = identityKey("codex", "creator", meta.Payload.Account)
	s.Orca = meta.Payload.Originator == "orca_desktop"
	s.Title = cleanTitle(s.ID, meta.Payload.ThreadName)
	if s.Title == "" {
		s.Title = cleanTitle(s.ID, meta.Payload.Title)
	}
	for _, str := range []string{meta.Payload.Timestamp, meta.Timestamp} {
		if t, err := time.Parse(time.RFC3339Nano, str); err == nil {
			s.Created = t.Unix()
			break
		}
	}
	s.Project, s.Workspace = workspaceIdentity(meta.Payload.Cwd)
	cwd := strings.ReplaceAll(strings.TrimPrefix(meta.Payload.Cwd, `\\?\`), `\`, "/")
	s.Dir = meta.Payload.Cwd
	remember := func(f string) {
		f = normalize(cwd, f)
		if len(s.Files) >= 60 || f == "" {
			return
		}
		for _, old := range s.Files {
			if old == f {
				return
			}
		}
		s.Files = append(s.Files, f)
	}
	s.Updated = info.ModTime().Unix()
	s.Status = 3
	s.Activity = "최근 기록"
	offset := max(int64(0), info.Size()-(1<<20))
	f.Seek(offset, 0)
	reader := bufio.NewReader(f)
	if offset > 0 {
		skip, _ := reader.ReadBytes('\n')
		offset += int64(len(skip))
	}
	var questionID string
	var answer json.RawMessage
	var answerTurn string
	for {
		line, e := reader.ReadBytes('\n')
		start := offset
		offset += int64(len(line))
		var rec Record
		if json.Unmarshal(line, &rec) == nil {
			p := rec.Payload
			// Windows may retain the writer's opening mtime until the log closes.
			if t, err := time.Parse(time.RFC3339Nano, rec.Timestamp); err == nil && t.Unix() > s.Updated && !t.After(time.Now()) {
				s.Updated = t.Unix()
			}
			if s.Status == 3 && rec.Type == "response_item" && (p.Type == "reasoning" || p.Type == "function_call_output" || p.Type == "custom_tool_call_output") {
				s.Status, s.Activity = 0, "요청 처리 중"
			}
			if rec.Type == "event_msg" {
				switch p.Type {
				case "thread_name_updated":
					s.Title = cleanTitle(s.ID, p.ThreadName)
				case "exec_approval_request", "apply_patch_approval_request", "request_permissions":
					s.request = fmt.Sprintf("%d-%x", start, sha256.Sum256(bytes.TrimSpace(line)))
					s.Status = 4
					s.Activity = "승인 요청 기록"
				case "request_user_input":
					s.request = fmt.Sprintf("%d-%x", start, sha256.Sum256(bytes.TrimSpace(line)))
					if p.CallID != "" || s.Status != 5 {
						if s.Status != 5 || questionID != p.CallID {
							s.question = ""
						}
						questionID = p.CallID
					}
					if len(p.Questions) > 0 {
						s.question = cleanTitle(s.ID, p.Questions[0].Question)
					}
					s.Status = 5
					s.Activity = "입력 요청 기록"
				case "turn_started", "task_started", "user_message":
					answer = nil
					s.Files = nil
					s.Status = 0
					s.Activity = "요청 처리 중"
				case "agent_message":
					answer = nil
					if p.Phase == "" || p.Phase == "final_answer" {
						answer, answerTurn = p.Message, p.TurnID
					}
					s.Status = 0
					s.Activity = "응답 작성 중"
				case "exec_command_end", "patch_apply_end":
					if p.Type == "patch_apply_end" && (p.Success == nil || *p.Success) {
						for f := range p.Changes {
							remember(f)
						}
					}
					s.Status = 0
					s.Activity = "결과 확인 중"
				case "turn_complete", "task_complete":
					s.reply = answerText(p.LastAgentMessage)
					if s.reply == "" && (answerTurn == "" || p.TurnID == "" || p.TurnID == answerTurn) {
						s.reply = answerText(answer)
					}
					s.preview = shortPreview(s.reply)
					answer = nil
					// Bind a receipt to this event, independent of later metadata writes.
					s.turnID = p.TurnID
					s.completion = fmt.Sprintf("%x", sha256.Sum256(fmt.Appendf(nil, "%s:%d:%s", s.ID, start, bytes.TrimSpace(line))))
					s.Status = 1
					s.Activity = "검증 결과 미확인"
				case "turn_aborted", "task_aborted":
					answer = nil
					s.Status = 2
					s.Activity = "작업 중단"
				}
			}
			if rec.Type == "response_item" && s.Status == 5 && questionID != "" && p.CallID == questionID &&
				(p.Type == "function_call_output" || p.Type == "custom_tool_call_output") {
				s.Status = 0
				s.Activity = "입력 요청 종료"
			}
			if rec.Type == "response_item" && (p.Type == "function_call" || p.Type == "custom_tool_call") {
				answer = nil
				s.Status = 0
				s.Activity = "도구 사용 중"
				switch p.Name {
				case "request_user_input":
					questionID = p.CallID
					s.question = ""
					s.request = fmt.Sprintf("%d-%x", start, sha256.Sum256(bytes.TrimSpace(line)))
					var args struct{ Questions []struct{ Question string } }
					if json.Unmarshal([]byte(p.Arguments), &args) == nil && len(args.Questions) > 0 {
						s.question = cleanTitle(s.ID, args.Questions[0].Question)
					}
					s.Status = 5
					s.Activity = "사용자 입력 요청"
				case "apply_patch":
					for _, l := range strings.Split(p.Input, "\n") {
						for _, prefix := range []string{"*** Update File: ", "*** Add File: ", "*** Delete File: ", "*** Move to: "} {
							if strings.HasPrefix(l, prefix) {
								remember(strings.TrimPrefix(l, prefix))
							}
						}
					}
					s.Activity = "파일 수정 중"
				case "exec_command", "shell_command", "shell":
					s.Activity = commandActivity(p.Arguments)
				case "update_plan":
					s.Activity = "계획 정리 중"
				}
			}
		}
		if e != nil {
			break
		}
	}
	if s.Status != 1 {
		s.completion = ""
		s.reply, s.preview = "", ""
	}
	return s
}

func receiptPath(dir, id string) string {
	return filepath.Join(dir, fmt.Sprintf("%x.read", sha256.Sum256([]byte(id))))
}

func (s Session) letterToken() string {
	if s.readRevision == "" || s.completion == "" {
		return s.completion
	}
	return fmt.Sprintf("%x", sha256.Sum256([]byte(s.completion+"\x00"+s.readRevision)))
}

func (state *codexReceipts) markRead(w http.ResponseWriter, r *http.Request, home, dir string, items []Session, mu *sync.Mutex) {
	var req struct{ ID, Unread string }
	if r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" ||
		json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&req) != nil || req.Unread == "" {
		w.WriteHeader(400)
		return
	}
	for _, s := range items {
		if s.ID == req.ID && !s.OrcaOnly && !s.Muted && s.letterToken() == req.Unread {
			if s.readUnavailable {
				w.WriteHeader(http.StatusServiceUnavailable)
				return
			}
			if s.readRevision != "" {
				// A second tab switch must not wait for the Codex subprocess.
				// The provider compares the captured revision atomically.
				status := func() int {
					mu.Unlock()
					defer mu.Lock()
					return updateCodexRead(r.Context(), home, s.ID, s.readRevision)
				}()
				if status == http.StatusNoContent {
					// A subsequent poll may encounter a busy SQLite file. Do not
					// bring this exact letter back while using our last snapshot.
					if state.snapshot[s.completion] == s.readRevision {
						state.snapshot[s.completion] = "hidden"
					}
					w.Header().Set("X-Baby-Read", "codex")
				}
				w.WriteHeader(status)
				return
			}
			w.Header().Set("X-Baby-Read", "local")
			if os.MkdirAll(dir, 0700) != nil || os.WriteFile(receiptPath(dir, s.ID), []byte(req.Unread), 0600) != nil {
				w.WriteHeader(500)
				return
			}
			w.WriteHeader(204)
			return
		}
	}
	w.WriteHeader(409)
}

var validID = regexp.MustCompile(`^[a-zA-Z0-9_-]{1,128}$`)
var cache = map[string]Session{}
var recentTimes = map[string]time.Time{}

// Rank open logs before applying the scan limit. Only inspect the tail of
// changed files, and keep the original mtime if the last write is incomplete.
func logTime(path string, info fs.FileInfo) time.Time {
	latest := info.ModTime()
	f, err := os.Open(path)
	if err != nil {
		return latest
	}
	defer f.Close()
	size := min(info.Size(), 64<<10)
	buf := make([]byte, size)
	n, _ := f.ReadAt(buf, info.Size()-size)
	buf = bytes.TrimSpace(buf[:n])
	now := time.Now()
	for len(buf) > 0 {
		start := bytes.LastIndexByte(buf, '\n') + 1
		var event struct{ Timestamp time.Time }
		if json.Unmarshal(buf[start:], &event) == nil && !event.Timestamp.IsZero() && !event.Timestamp.After(now) {
			if event.Timestamp.After(latest) {
				return event.Timestamp
			}
			break
		}
		buf = bytes.TrimSpace(buf[:start])
	}
	return latest
}

func scan(home string) []Session {
	type File struct {
		path, key string
		info      fs.FileInfo
		updated   time.Time
	}
	files := []File{}
	filepath.WalkDir(filepath.Join(home, "sessions"), func(path string, d fs.DirEntry, e error) error {
		if e == nil && d.Type().IsRegular() && strings.HasSuffix(path, ".jsonl") {
			if info, e := d.Info(); e == nil && time.Since(info.ModTime()) < 7*24*time.Hour {
				key := fmt.Sprintf("%s\x00%d:%d", path, info.ModTime().UnixNano(), info.Size())
				files = append(files, File{path, key, info, info.ModTime()})
			}
		}
		return nil
	})
	times := make(map[string]time.Time)
	if len(files) > 100 {
		for i, f := range files {
			t, ok := recentTimes[f.key]
			if !ok {
				t = logTime(f.path, f.info)
			}
			files[i].updated, times[f.key] = t, t
		}
	}
	recentTimes = times
	sort.Slice(files, func(i, j int) bool { return files[i].updated.After(files[j].updated) })
	result := []Session{}
	next := map[string]Session{}
	for _, f := range files[:min(100, len(files))] {
		key := f.key
		s, ok := cache[key]
		if !ok {
			s = parse(f.path, f.info)
		}
		s.logPath = f.path
		next[key] = s
		if !validID.MatchString(s.ID) || s.ID == "__proto__" || s.ID == "constructor" || s.ID == "prototype" {
			continue
		}

		if s.Status == 0 && time.Since(time.Unix(s.Updated, 0)) > 10*time.Minute {
			s.Status = 3
			s.Activity = "10분 이상 새 기록 없음"
		}
		sort.Strings(s.Files)
		result = append(result, s)
	}
	// An ambiguous ID cannot safely identify a mailbox or a deep link.
	counts := map[string]int{}
	for _, s := range result {
		counts[s.ID]++
	}
	unique := result[:0]
	for _, s := range result {
		if counts[s.ID] == 1 {
			unique = append(unique, s)
		}
	}
	result = unique
	folders := map[string]string{}
	for _, s := range result {
		if prev, ok := folders[s.Project]; ok && prev != s.Workspace {
			folders[s.Project] = "multiple"
		} else {
			folders[s.Project] = s.Workspace
		}
	}
	numbers := map[string]int{}
	seq := map[string]int{}
	for i, s := range result {
		if folders[s.Project] == "multiple" {
			if numbers[s.Workspace] == 0 {
				seq[s.Project]++
				numbers[s.Workspace] = seq[s.Project]
			}
			result[i].Project += fmt.Sprintf(" · 폴더 %d", numbers[s.Workspace])
		}
	}
	cache = next
	return result
}
func workspaceKey(dir string) string {
	dir = filepath.Clean(dir)
	if runtime.GOOS == "windows" {
		return strings.ToLower(dir)
	}
	return dir
}
func safeRows(items []Session, workspace string) []Session {
	out := []Session{}
	for _, s := range items {
		if workspace != "" && s.Workspace != workspace {
			continue
		}
		files := []string{}
		for _, f := range s.Files {
			hash := sha256.Sum256([]byte(f))
			files = append(files, fmt.Sprintf("%x/%s", hash[:12], path.Base(f)))
		}
		s.Files = files
		s.Dir = ""
		out = append(out, s)
	}
	return out
}
func allowedRequest(r *http.Request, host, base string) bool {
	if r.Host != host || !strings.HasPrefix(r.URL.Path, base) || r.URL.IsAbs() {
		return false
	}
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "none" && site != "same-origin" {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin != "" && origin != "http://"+host {
		return false
	}
	switch r.Method {
	case "GET", "HEAD":
		return true
	case "POST":
		return origin == "http://"+host && r.Header.Get("Content-Type") == "application/json"
	}
	return false
}
func localPath(p string) bool {
	return filepath.IsAbs(p) && !strings.HasPrefix(filepath.ToSlash(p), "//")
}

// The server serializes access and serves a single Codex home. Completion
// tokens include the session ID and exact log event, never just the title.
type codexReceipts struct{ snapshot map[string]string }

func main() {
	home := os.Getenv("CODEX_HOME")
	if home == "" {
		user, _ := os.UserHomeDir()
		home = filepath.Join(user, ".codex")
	}
	config, err := os.UserConfigDir()
	if runtime.GOOS == "windows" {
		config = os.Getenv("LOCALAPPDATA")
	}
	if err != nil || !localPath(config) || !localPath(home) {
		fmt.Fprintln(os.Stderr, "로컬 경로를 확인하세요.")
		return
	}
	keyHome := sha256.Sum256([]byte(workspaceKey(home)))
	store := filepath.Join(config, "BabyOfficeLocal", fmt.Sprintf("%x", keyHome[:12]))
	mailDir = filepath.Join(store, "messages")
	bridge := newOrca(store)
	targetFile := filepath.Join(store, "conversation-app")
	startRoom := filepath.Join(store, "lounge-start")
	if len(os.Args) == 2 && os.Args[1] == "--lounge" {
		if os.MkdirAll(store, 0700) != nil || os.WriteFile(startRoom, []byte("1"), 0600) != nil {
			fmt.Fprintln(os.Stderr, "시작 층 저장 실패")
		}
	} else if len(os.Args) == 2 && os.Args[1] == "--orca-readonly" {
		if bridge.enable(true) != nil {
			fmt.Fprintln(os.Stderr, "Orca 설정 저장 실패")
			return
		}
	} else if len(os.Args) > 1 && !(runtime.GOOS == "darwin" && strings.HasPrefix(os.Args[1], "-psn_")) {
		if err := cli(home, os.Args[1:]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	if conversationApp(targetFile, bridge.enabled) == "orca" {
		go warmOrca()
	}
	ln, e := net.Listen("tcp4", "127.0.0.1:0")
	if e != nil {
		panic(e)
	}
	key := make([]byte, 24)
	if _, e := rand.Read(key); e != nil {
		panic(e)
	}
	base := "/" + hex.EncodeToString(key) + "/"
	url := "http://" + ln.Addr().String() + base
	root, _ := fs.Sub(web, "web")
	static := http.StripPrefix(base, http.FileServer(http.FS(root)))
	var mu sync.Mutex
	var readState codexReceipts
	last := time.Now()
	auto := &automation{home: home}
	go func() {
		for now := range time.Tick(2 * time.Second) {
			mu.Lock()
			if now.Sub(last) > 75*time.Second {

				auto.stop("화면 연결 만료")
				if auto.Running {
					auto.tick(now)
				}
			} else {
				auto.tick(now)
			}
			mu.Unlock()
		}
	}()
	themes := newThemes(store)
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !allowedRequest(r, ln.Addr().String(), base) {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		w.Header().Set("Cross-Origin-Opener-Policy", "same-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), display-capture=()")
		mu.Lock()
		defer mu.Unlock()
		last = time.Now()
		endpoint := strings.TrimPrefix(r.URL.Path, base)
		if themes.serve(w, r, endpoint) {
			return
		}
		switch endpoint {
		case "conversation-app":
			if runtime.GOOS != "windows" {
				w.WriteHeader(404)
				return
			}
			saveConversationApp(w, r, targetFile)
			if conversationApp(targetFile, false) == "orca" {
				go warmOrca()
			}
			return
		case "lounge-start":
			if r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" {
				w.WriteHeader(400)
				return
			}
			var pin *bool
			if json.NewDecoder(http.MaxBytesReader(w, r.Body, 32)).Decode(&pin) != nil || pin == nil {
				w.WriteHeader(400)
				return
			}
			if *pin {
				if os.MkdirAll(store, 0700) != nil || os.WriteFile(startRoom, []byte("1"), 0600) != nil {
					w.WriteHeader(500)
					return
				}
			} else if err := os.Remove(startRoom); err != nil && !os.IsNotExist(err) {
				w.WriteHeader(500)
				return
			}
			w.WriteHeader(204)
			return
		case "open-thread", "conversation", "projects", "directory", "sessions", "messages", "automation", "prefs", "mark-read", "reply-preview", "move-room", "retire-room", "orca":
		default:
			static.ServeHTTP(w, r)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		if endpoint == "orca" {
			bridge.configure(w, r)
			return
		}
		localRows := scan(home)
		if endpoint == "sessions" || endpoint == "directory" || endpoint == "mark-read" || endpoint == "reply-preview" {
			readState.syncCodexReadState(home, localRows)
		}
		scanned, report := bridge.snapshot(localRows)
		target := conversationApp(targetFile, report.Enabled)
		if runtime.GOOS == "windows" && target == "orca" &&
			(endpoint == "directory" || endpoint == "sessions" || endpoint == "mark-read" || endpoint == "reply-preview") {
			ids, ok := orcaMainIDs()
			if !ok && (endpoint == "mark-read" || endpoint == "reply-preview") {
				w.WriteHeader(http.StatusServiceUnavailable)
				return
			}
			report.AlertsUnavailable = !ok
			// Unresolved CLI counts cannot establish ownership of a main tab.
			report.Waiting = 0
			for i := range scanned {
				scanned[i].Muted = !ids[scanned[i].ID]
			}
		}
		personal := themes.characters != nil && len(themes.active()) != 0
		if endpoint == "directory" {
			loadTitles(home, scanned)
			_, pinErr := os.Stat(startRoom)
			d := buildingDirectory(store, scanned)
			if personal && !themes.characters.lounge(d.Alerts, scanned) {
				w.Header().Set("X-Character-Save", "failed")
			}
			json.NewEncoder(w).Encode(struct {
				directory
				Orca            orcaReport
				ConversationApp string
				CanFocusOrca    bool
				LoungeStart     bool
			}{d, report, target, runtime.GOOS == "windows", pinErr == nil})
			return
		}
		if endpoint == "projects" {
			projects := map[string]string{}
			for _, s := range scanned {
				projects[s.Workspace] = s.Project
			}
			json.NewEncoder(w).Encode(projects)
			return
		}
		workspace := r.Header.Get("X-Baby-Project")
		if len(workspace) != 24 {
			http.Error(w, "프로젝트를 선택하세요.", 403)
			return
		}
		if endpoint == "retire-room" || endpoint == "move-room" {
			changeRoom(w, r, store, workspace, scanned, endpoint == "retire-room")
			return
		}
		if endpoint == "conversation" {
			serveChat(w, r, home, workspace, localRows)
			return
		}
		items := safeRows(scanned, workspace)
		if len(items) == 0 {
			http.Error(w, "프로젝트를 다시 선택하세요.", 403)
			return
		}
		ids := map[string]bool{}
		for _, v := range items {
			if !v.OrcaOnly {
				ids[v.ID] = true
			}
		}
		settings := filepath.Join(store, workspace, "prefs.json")
		receipts := filepath.Join(store, workspace, "receipts")
		switch endpoint {
		case "mark-read":
			readState.markRead(w, r, home, receipts, items, &mu)
		case "reply-preview":
			serveReply(w, r, receipts, items)
		case "automation":
			if auto.Mode != "" && (!ids[auto.From] || !ids[auto.To]) {
				auto.stop("프로젝트 변경")
			}
			auto.serve(w, r, ids)
		case "messages":
			serveMail(w, r, home, workspace, ids)
		case "open-thread":
			if runtime.GOOS == "windows" && target == "orca" {
				// The snapshot is request-local. Let other requests proceed during UI automation.
				mu.Unlock()
				defer mu.Lock()
				openOrcaThread(w, r, items, func(s Session) error { return focusOrca(r.Context(), s) })
			} else {
				openThread(w, r, ids, launchThread)
			}
		case "sessions":
			for i, s := range items {
				if unread(receipts, s) {
					items[i].Unread = s.letterToken()
					items[i].Preview = s.preview
				}
			}
			loadTitles(home, items)
			if personal && !themes.characters.office(store, items, scanned) {
				w.Header().Set("X-Character-Save", "failed")
			}
			json.NewEncoder(w).Encode(items)
		case "prefs":
			w.Header().Set("Content-Type", "application/json")
			if r.Method == "POST" {
				b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 512<<10))
				if e != nil || !json.Valid(b) || r.Header.Get("Content-Type") != "application/json" {
					w.WriteHeader(400)
					return
				}
				os.MkdirAll(filepath.Dir(settings), 0700)
				if os.WriteFile(settings, b, 0600) != nil {
					w.WriteHeader(500)
					return
				}
			}
			b, _ := os.ReadFile(settings)
			if !json.Valid(b) {
				b = []byte("{}")
			}
			w.Write(b)
		default:
			static.ServeHTTP(w, r)
		}
	})
	if runtime.GOOS == "linux" {
		fmt.Println(url)
	}
	if runtime.GOOS == "darwin" {
		// Listener is bound before LaunchServices opens the user's default browser.
		go func() {
			if err := exec.Command("/usr/bin/open", url).Run(); err != nil {
				fmt.Fprintln(os.Stderr, "브라우저 열기 실패", err)
			}
		}()
	} else if runtime.GOOS == "windows" {
		opened := false
		for _, dir := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
			path := filepath.Join(os.Getenv(dir), "Microsoft", "Edge", "Application", "msedge.exe")
			if localPath(path) && exec.Command(path, "--disable-background-networking", "--disable-sync", "--app="+url, "--window-size=1350,870").Start() == nil {
				opened = true
				break
			}
		}
		if !opened {
			if root := os.Getenv("SystemRoot"); localPath(root) {
				exec.Command(filepath.Join(root, "System32", "rundll32.exe"), "url.dll,FileProtocolHandler", url).Start()
			}
		}
	}
	go func() {
		for range time.Tick(time.Minute) {
			mu.Lock()
			expired := time.Since(last) > 4*time.Minute
			mu.Unlock()
			if expired {
				ln.Close()
				return
			}
		}
	}()
	server := http.Server{Handler: handler, ReadTimeout: 10 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	server.Serve(ln)
}
