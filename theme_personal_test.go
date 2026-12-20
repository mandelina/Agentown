//go:build personal

package main

import (
	"bytes"
	"strconv"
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
	state := func(want string) {
		t.Helper()
		got := themeRequest(t, set, "theme", "GET", "").Body.String()
		if got != strconv.Quote(want)+"\n" {
			t.Fatalf("unexpected state %q", got)
		}
	}
	check(true)
	state("unprotected")
	post(`{"action":"lock"}`, 204)
	check(false)
	state("markers")
	post(`{"action":"show"}`, 204)
	check(true)
	post(`{"action":"setup","password":""}`, 400)
	// Synthetic data only in t.TempDir, never the user's settings directory.
	post(`{"action":"setup","password":"unit-test-only"}`, 204)
	check(true)
	post(`{"action":"lock"}`, 204)
	check(false)
	state("locked")
	post(`{"action":"show"}`, 403)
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
