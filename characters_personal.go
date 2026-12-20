//go:build personal

package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"math/rand/v2"
	"os"
	"regexp"
)

// Access is serialized by the local API. Keep assignments even when a session
// ages out of the current scan, or its letter has already been read.
type characterStore struct {
	file            string
	colors          map[string]int
	dirty, readOnly bool
}

func characterKey(workspace, id string) string {
	key := sha256.Sum256([]byte(workspace + "\x00" + id))
	return hex.EncodeToString(key[:])
}

func (c *characterStore) load() {
	if c.colors != nil {
		return
	}
	c.colors = make(map[string]int)
	raw, err := os.ReadFile(c.file)
	if os.IsNotExist(err) {
		return
	}
	// Never replace unreadable or damaged data with a fresh set.
	var saved map[string]*int
	if err != nil || json.Unmarshal(raw, &saved) != nil || saved == nil {
		c.readOnly = true
		return
	}
	for key, color := range saved {
		if _, err := hex.DecodeString(key); err != nil || len(key) != 64 || color == nil || *color < 0 || *color >= 8 {
			c.readOnly = true
			continue
		}
		c.colors[key] = *color
	}
}

type colorCounts [8]int

// Prefer variety on a page, then in the room, then across active projects.
func pickColor(page, room, total colorCounts) int {
	best := 0
	for _, i := range rand.Perm(len(total)) {
		if page[i] < page[best] ||
			page[i] == page[best] && (room[i] < room[best] ||
				room[i] == room[best] && total[i] <= total[best]) {
			best = i
		}
	}
	return best
}

type characterSeat struct {
	key         string
	floor, page int
	pinned      *int
	color       *int
}

// Match the office routing in web/atlas.js. This is only used to balance
// brand new assignments. Moving or renaming an existing session never rerolls it.
var reviewFloor = regexp.MustCompile(`(?i)리뷰|검토|\b(reviews?|reviewing)\b`)
var testFloor = regexp.MustCompile(`(?i)테스트|시험|\b(tests?|testing|pytest|vitest|jest|qa)\b`)

func (c *characterStore) office(store string, items, active []Session) bool {
	if len(items) == 0 {
		return true
	}
	prefs := readDisplayPrefs(store, items[0].Workspace)
	seats := make([]characterSeat, len(items))
	for i, s := range items {
		pref := prefs.Custom[s.ID]
		floor := 1
		if pref.Floor != nil && *pref.Floor >= 1 && *pref.Floor <= 3 {
			floor = *pref.Floor
		} else if title := pref.Task + " " + s.Title; reviewFloor.MatchString(title) {
			floor = 3
		} else if testFloor.MatchString(title) {
			floor = 2
		}
		seats[i] = characterSeat{key: characterKey(s.Workspace, s.ID), floor: floor, pinned: pref.pinnedColor()}
		items[i].Character = new(int)
		seats[i].color = items[i].Character
	}
	return c.assign(seats, active)
}

func (c *characterStore) lounge(alerts []alertRef, active []Session) bool {
	var seats []characterSeat
	for _, a := range alerts {
		if a.Guest == nil || a.OrcaOnly {
			continue
		}
		seat := characterSeat{key: characterKey(a.Workspace, a.ID), floor: 4, color: &a.Guest.Color}
		if a.Guest.CustomColor {
			seat.pinned = &a.Guest.Color
		}
		seats = append(seats, seat)
	}
	return c.assign(seats, active)
}

func (c *characterStore) assign(seats []characterSeat, active []Session) bool {
	c.load()
	var rooms [5]colorCounts
	var pages [5][]colorCounts
	var members [5]int
	var pending []characterSeat
	for _, seat := range seats {
		f := seat.floor
		seat.page = members[f] / 6
		if f == 4 { // The lounge displays all letters at once.
			seat.page = 0
		}
		members[f]++
		if seat.page == len(pages[f]) {
			pages[f] = append(pages[f], colorCounts{})
		}
		color, exists := c.colors[seat.key]
		if seat.pinned != nil {
			if !exists || color != *seat.pinned {
				c.colors[seat.key] = *seat.pinned
				c.dirty = true
			}
			color = *seat.pinned
		} else if !exists {
			pending = append(pending, seat)
			continue
		}
		*seat.color = color
		rooms[f][color]++
		pages[f][seat.page][color]++
	}
	if len(pending) != 0 {
		var total colorCounts
		for _, s := range active {
			if color, ok := c.colors[characterKey(s.Workspace, s.ID)]; ok {
				total[color]++
			}
		}
		for _, seat := range pending {
			room, page := &rooms[seat.floor], &pages[seat.floor][seat.page]
			color := pickColor(*page, *room, total)
			c.colors[seat.key] = color
			*seat.color = color
			room[color]++
			page[color]++
			total[color]++
		}
		c.dirty = true
	}
	if c.dirty && !c.readOnly && writeRoomData(c.file, c.colors) == nil {
		c.dirty = false
	}
	return !c.readOnly && !c.dirty
}
