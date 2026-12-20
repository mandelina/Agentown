package main

import (
	"encoding/json"
	"net/http"
)

// Only the explicitly tagged local build supplies an alternate pack.
type characterAssignments interface {
	office(store string, items, active []Session) bool
	lounge(alerts []alertRef, active []Session) bool
}

type themeSet struct {
	characters characterAssignments
	settings   func(http.ResponseWriter, *http.Request)
	active     func() []byte
}

// Called under the same serialization and origin checks as the other local APIs.
func (t themeSet) serve(w http.ResponseWriter, r *http.Request, endpoint string) bool {
	switch endpoint {
	case "appearance.js":
		w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		if t.active != nil {
			if pack := t.active(); len(pack) > 0 {
				w.Write(pack)
				return true
			}
		}
		markers, _ := web.ReadFile("web/markers.js")
		w.Write(markers)
	case "theme":
		w.Header().Set("Content-Type", "application/json")
		if t.settings != nil {
			t.settings(w, r)
		} else if r.Method == http.MethodGet {
			json.NewEncoder(w).Encode("standard")
		} else {
			w.WriteHeader(http.StatusNotFound)
		}
	default:
		return false
	}
	return true
}
