package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"testing"
)

func TestReadProtocol(t *testing.T) {
	home := t.TempDir()
	init, _ := json.Marshal(map[string]any{"id": 1, "result": map[string]string{"codexHome": home}})
	for _, tc := range []struct {
		name, response string
		status         int
	}{
		{"read", `{"id":2,"result":{"readState":{"firstUnread":null,"revision":"new"}}}`, 204},
		{"not confirmed", `{"id":2,"result":{"readState":{"revision":"new"}}}`, 503},
		{"still unread", `{"id":2,"result":{"readState":{"firstUnread":{"type":"threadStart"},"revision":"new"}}}`, 503},
		{"conflict", `{"id":2,"error":{"data":{"reason":"readStateConflict"}}}`, 409},
		{"unavailable", `{"id":2,"error":{"code":-32601}}`, 503},
		{"disconnected", "", 503},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var sent bytes.Buffer
			result := sendReadRequest(&sent, strings.NewReader(string(init)+"\n"+`{"method":"event"}`+"\n"+tc.response), home, "thread", "shown")
			if result != tc.status || strings.Count(sent.String(), "thread/readState/update") != 1 || !strings.Contains(sent.String(), `"expectedRevision":"shown"`) {
				t.Fatal(result, sent.String())
			}
		})
	}
	var sent bytes.Buffer
	if sendReadRequest(&sent, bytes.NewReader(init), t.TempDir(), "thread", "shown") != http.StatusServiceUnavailable || strings.Contains(sent.String(), "thread/readState/update") {
		t.Fatal("wrong Codex home")
	}
}

func TestReceiptRevision(t *testing.T) {
	dir := t.TempDir()
	s := Session{ID: "one", completion: "done"}
	if err := os.WriteFile(receiptPath(dir, s.ID), []byte(s.completion), 0600); err != nil {
		t.Fatal(err)
	}
	if unread(dir, s) {
		t.Fatal("local receipt ignored")
	}
	s.readRevision = "old"
	if !unread(dir, s) {
		t.Fatal("Codex notification hidden by legacy local receipt")
	}
	token := s.letterToken()
	s.readRevision = "new"
	if token == s.letterToken() {
		t.Fatal("old action still valid")
	}
}
