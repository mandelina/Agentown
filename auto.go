package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

var handoff = regexp.MustCompile(`(?s)^\[인계 #([a-zA-Z0-9_-]{1,16})\]\s+(.+)$`)

type route struct{ From, To, Mode string }
type automation struct {
	route
	Started, Until int64
	Used           int
	Status         string
	Running        bool
	home           string
	result         string
	current        string
	workspace      string
}

func findPair(home string, p route) (Session, Session, error) {
	var from, to Session
	for _, v := range scan(home) {
		if v.ID == p.From {
			from = v
		}
		if v.ID == p.To {
			to = v
		}
	}
	if from.ID == "" || to.ID == "" || from.ID == to.ID || from.Workspace != to.Workspace || to.Dir == "" {
		return from, to, errors.New("같은 작업 폴더의 서로 다른 두 세션을 선택하세요.")
	}
	return from, to, nil
}

func (a *automation) enable(p route, now time.Time) error {
	if a.Mode != "" || a.Running {
		return errors.New("기존 자동 협업을 먼저 중지하세요.")
	}
	source, _, err := findPair(a.home, p)
	if err != nil {
		return err
	}
	if p.Mode != "local" {
		return errors.New("로컬 비교만 지원합니다.")
	}
	a.workspace = source.Workspace
	a.route = p
	a.Started = now.UnixMilli()
	a.Until = now.Add(30 * time.Minute).UnixMilli()
	a.Used = 0
	a.Status = "새 인계 대기 중"
	return nil
}

func (a *automation) stop(reason string) {
	if a.Mode == "" {
		return
	}
	a.Mode = ""
	a.Status = reason
}
func (a *automation) serve(w http.ResponseWriter, r *http.Request, ids map[string]bool) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method == "POST" {
		var p route
		if r.Header.Get("Content-Type") != "application/json" || json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&p) != nil {
			http.Error(w, "잘못된 설정", 400)
			return
		}
		if p.Mode == "off" {
			a.stop("사용자가 중지함")
		} else if !ids[p.From] || !ids[p.To] {
			http.Error(w, "프로젝트를 확인하세요.", 403)
			return
		} else if err := a.enable(p, time.Now()); err != nil {
			http.Error(w, err.Error(), 400)
			return
		}
	}
	if !ids[a.From] || !ids[a.To] {
		json.NewEncoder(w).Encode(automation{})
		return
	}
	json.NewEncoder(w).Encode(a)
}

func (a *automation) reply(kind, body string) error {
	if len([]rune(body)) > 1800 {
		body = string([]rune(body)[:1800]) + "…"
	}
	return storeMessage(Message{Workspace: a.workspace, From: a.To, To: a.From, Auto: true, Text: fmt.Sprintf("[%s #%s] %s", kind, a.current, body)})
}

// Serialised with the HTTP handlers. No commands are executed.
func (a *automation) tick(now time.Time) {
	if a.Running {
		if now.UnixMilli() >= a.Until {
			a.stop("시간 만료")
		}
		text := a.result
		a.result = ""
		a.Running = false
		if a.Mode == "" {
			text = "중지됨 · 결과 폐기"
		}
		if err := a.reply("결과", text); err != nil {
			a.Status = "회신 저장 실패"
			a.Mode = ""
			return
		}
		if a.Mode != "" {
			a.Status = "#" + a.current + " 처리 종료"
			if a.Used >= 3 {
				a.stop("3건 한도 도달")
			}
		}
		return
	}
	if a.Mode == "" {
		return
	}
	if now.UnixMilli() >= a.Until {
		a.stop("시간 만료")
		return
	}
	for _, m := range history(a.To, a.Started, 0) {
		if m.Workspace != a.workspace || m.Auto || m.From != a.From || m.To != a.To || m.Time <= a.Started || m.Time > now.UnixMilli() {
			continue
		}
		match := handoff.FindStringSubmatch(m.Text)
		if match == nil || strings.TrimSpace(match[2]) == "" {
			continue
		}
		key := sha256.Sum256([]byte(m.From + "\x00" + m.To + "\x00" + match[1]))
		dir := filepath.Join(filepath.Dir(mailDir), "handled")
		file := filepath.Join(dir, fmt.Sprintf("%x", key))
		if _, err := os.Stat(file); err == nil {
			continue
		}
		from, to, err := findPair(a.home, a.route)
		if err != nil {
			a.stop(err.Error())
			return
		}
		if from.Workspace != a.workspace {
			a.stop("프로젝트 변경")
			return
		}
		if os.MkdirAll(dir, 0700) != nil {
			a.stop("처리 기록 폴더 오류")
			return
		}
		f, err := os.OpenFile(file, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if os.IsExist(err) {
			continue
		}
		if err != nil {
			a.stop("중복 방지 기록 실패")
			return
		}
		f.Close()
		a.current = match[1]
		if a.reply("확인", "사무실이 인계를 접수했습니다.") != nil {
			a.stop("확인 저장 실패")
			return
		}
		a.Used++
		a.Running = true
		a.Status = "#" + a.current + " 처리 중"
		a.result = compareFiles(from, to)
		return
	}
}
func compareFiles(from, to Session) string {
	seen := map[string]bool{}
	same := []string{}
	for _, f := range from.Files {
		seen[f] = true
	}
	for _, f := range to.Files {
		if seen[f] {
			same = append(same, filepath.Base(f))
		}
	}
	result := fmt.Sprintf("편집 기록 비교 · 발신 %d개 / 수신 %d개", len(from.Files), len(to.Files))
	if len(same) > 0 {
		return result + " · 겹침 " + strings.Join(same, ", ")
	}
	if len(from.Files) == 0 || len(to.Files) == 0 {
		return result + " · 기록 부족으로 판정 보류"
	}
	return result + " · 기록 범위 내 겹침 없음"
}
