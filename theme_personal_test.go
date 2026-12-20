//go:build personal

package main

import (
	"bytes"
	"testing"
)

func TestPersonalLock(t *testing.T) {
	dir := t.TempDir()
	set := newThemes(dir)
	check := func(open bool) {
		t.Helper()
		script := themeRequest(t, set, "appearance.js", "GET", "").Body.Bytes()
		if bytes.Equal(script, personalPack) != open {
			t.Fatal("wrong appearance")
		}
	}
	post := func(body string, code int) {
		t.Helper()
		if w := themeRequest(t, set, "theme", "POST", body); w.Code != code {
			t.Fatalf("got %d, want %d", w.Code, code)
		}
	}
	check(false)
	post(`{"action":"setup","password":""}`, 400)
	// Synthetic data only in t.TempDir, never the user's settings directory.
	post(`{"action":"setup","password":"unit-test-only"}`, 204)
	check(true)
	post(`{"action":"lock"}`, 204)
	check(false)
	post(`{"action":"setup","password":"unit-test-only"}`, 409)
	post(`{"action":"unlock","password":"invalid-fixture"}`, 403)
	check(false)
	post(`{"action":"unlock","password":"invalid-fixture"}`, 429)
	set = newThemes(dir)
	post(`{"action":"unlock","password":"unit-test-only"}`, 204)
	check(true)
	set = newThemes(dir)
	check(false)
}
