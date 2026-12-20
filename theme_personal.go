//go:build personal

package main

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	_ "embed"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"
)

// Only personal builds embed the character pack. Keep it outside web/.
//
//go:embed personal.js
var personalPack []byte

type themeLock struct {
	path  string
	open  bool
	retry time.Time
}

func newThemes(store string) themeSet {
	l := &themeLock{path: filepath.Join(store, "theme-lock-v1")}
	return themeSet{settings: l.settings, active: l.active}
}

func (l *themeLock) active() []byte {
	if l.open {
		return personalPack
	}
	return nil
}

func deriveThemeKey(password string, salt []byte) ([]byte, error) {
	return pbkdf2.Key(sha256.New, password, salt, 600000, 32)
}

func (l *themeLock) setup(password string) error {
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return err
	}
	key, err := deriveThemeKey(password, salt)
	if err != nil {
		return err
	}
	if err = os.MkdirAll(filepath.Dir(l.path), 0700); err != nil {
		return err
	}
	f, err := os.OpenFile(l.path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	_, err = f.Write(append(salt, key...))
	return errors.Join(err, f.Close())
}

func (l *themeLock) settings(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		state := "locked"
		if l.open {
			state = "open"
		} else if _, err := os.Stat(l.path); errors.Is(err, os.ErrNotExist) {
			state = "setup"
		}
		json.NewEncoder(w).Encode(state)
		return
	}
	var req struct{ Action, Password string }
	if r.Method != http.MethodPost || json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048)).Decode(&req) != nil {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	if req.Action == "lock" {
		l.open = false
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if time.Now().Before(l.retry) {
		w.WriteHeader(http.StatusTooManyRequests)
		return
	}
	if utf8.RuneCountInString(strings.TrimSpace(req.Password)) < 12 || len(req.Password) > 512 {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	switch req.Action {
	case "setup":
		if l.setup(req.Password) != nil {
			w.WriteHeader(http.StatusConflict)
			return
		}
	case "unlock":
		data, err := os.ReadFile(l.path)
		if err != nil || len(data) != 48 {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		key, err := deriveThemeKey(req.Password, data[:16])
		if err != nil || subtle.ConstantTimeCompare(key, data[16:]) != 1 {
			l.retry = time.Now().Add(2 * time.Second)
			w.WriteHeader(http.StatusForbidden)
			return
		}
	default:
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	l.open = true
	w.WriteHeader(http.StatusNoContent)
}
