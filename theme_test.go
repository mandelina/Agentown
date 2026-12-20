package main

import (
	"bytes"
	"net/http/httptest"
	"testing"
)

func themeRequest(t *testing.T, set themeSet, endpoint, method, body string) *httptest.ResponseRecorder {
	t.Helper()
	w := httptest.NewRecorder()
	if !set.serve(w, httptest.NewRequest(method, "/"+endpoint, bytes.NewBufferString(body)), endpoint) {
		t.Fatal("not handled", endpoint)
	}
	return w
}

func TestStandardAppearance(t *testing.T) {
	set := themeSet{}
	file, err := web.ReadFile("web/markers.js")
	if err != nil || !bytes.Equal(themeRequest(t, set, "appearance.js", "GET", "").Body.Bytes(), file) {
		t.Fatal("unexpected default script")
	}
	if w := themeRequest(t, set, "theme", "POST", `{"action":"unlock"}`); w.Code != 404 {
		t.Fatal(w.Code)
	}
	if _, err := web.ReadFile("web/personal.js"); err == nil {
		t.Fatal("local pack exposed as a static file")
	}
}
