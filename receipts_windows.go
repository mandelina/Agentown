package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"unsafe"
)

// Read only the metadata for this scan. The receipt revision must come from
// the same snapshot as the notification that was displayed.
func (state *codexReceipts) syncCodexReadState(home string, rows []Session) {
	var ids []string
	for i, s := range rows {
		if s.completion != "" && threadID.MatchString(s.ID) && threadID.MatchString(s.turnID) {
			ids = append(ids, fmt.Sprintf("(%d,'%s','%s')", i, s.ID, s.turnID))
		}
	}
	if len(ids) == 0 {
		return
	}
	file := filepath.Join(home, "state_5.sqlite")
	info, err := os.Lstat(file)
	if os.IsNotExist(err) && state.snapshot == nil {
		return
	}
	var result []receiptRow
	var ok bool
	if err == nil && info.Mode().IsRegular() {
		// Only validated UUIDs and integer indices are interpolated. No chat text.
		query := "WITH recent(idx,id,turn) AS (VALUES " + strings.Join(ids, ",") + `)
    SELECT recent.idx, CASE
     WHEN t.archived=1 THEN 'hidden'
     WHEN r.thread_id IS NULL THEN
      CASE WHEN t.originator IN ('Codex Desktop','codex_work_desktop','orca_desktop') THEN 'hidden' ELSE 'local' END
     WHEN r.first_unread_turn IS NULL OR r.last_published_turn IS NOT recent.turn THEN 'hidden'
     ELSE r.revision END
    FROM recent JOIN threads t ON t.id=recent.id
    LEFT JOIN thread_read_receipts r ON r.thread_id=t.id`
		result, ok = queryReceipts(file, query)
	}
	if ok {
		state.snapshot = make(map[string]string, len(result))
		for _, v := range result {
			if v.index >= 0 && v.index < len(rows) {
				state.snapshot[rows[v.index].completion] = v.value
			}
		}
	}
	for i := range rows {
		s := &rows[i]
		if s.completion == "" || !threadID.MatchString(s.turnID) {
			continue
		}
		switch value := state.snapshot[s.completion]; value {
		case "hidden":
			s.completion = ""
		case "local", "":
		default:
			s.readRevision = value
		}
		// A failed snapshot must never downgrade a Codex action to a local one.
		s.readUnavailable = !ok
	}
}

type receiptRow struct {
	index int
	value string
}

// SQLite owns these NUL-terminated strings for the duration of the callback.
func sqliteString(p *byte, limit int) string {
	if p == nil {
		return ""
	}
	for i := 0; i <= limit; i++ {
		if *(*byte)(unsafe.Add(unsafe.Pointer(p), i)) == 0 {
			return string(unsafe.Slice(p, i))
		}
	}
	return ""
}

type sqliteResult struct {
	rows  []receiptRow
	limit int
}

var collectReceipt = syscall.NewCallbackCDecl(func(out *sqliteResult, count uintptr, values **byte, _ **byte) uintptr {
	if count != 2 || values == nil {
		return 1
	}
	cols := unsafe.Slice(values, 2)
	i, err := strconv.Atoi(sqliteString(cols[0], 128))
	if err != nil {
		return 1
	}
	out.rows = append(out.rows, receiptRow{i, sqliteString(cols[1], out.limit)})
	return 0
})
var windowsSQLite = func() *syscall.LazyDLL {
	root := os.Getenv("SystemRoot")
	if !localPath(root) {
		return nil
	}
	return syscall.NewLazyDLL(filepath.Join(root, "System32", "winsqlite3.dll"))
}()

func queryReceipts(file, query string) ([]receiptRow, bool) {
	return queryMetadata(file, query, 128)
}

func queryMetadata(file, query string, limit int) ([]receiptRow, bool) {
	dll := windowsSQLite
	if dll == nil {
		return nil, false
	}
	open, closeDB, execSQL := dll.NewProc("sqlite3_open_v2"), dll.NewProc("sqlite3_close"), dll.NewProc("sqlite3_exec")
	for _, p := range []*syscall.LazyProc{open, closeDB, execSQL} {
		if p.Find() != nil {
			return nil, false
		}
	}
	name, err := syscall.BytePtrFromString(file)
	if err != nil {
		return nil, false
	}
	var db uintptr
	const readOnly = 1
	rc, _, _ := open.Call(uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(&db)), readOnly, 0)
	runtime.KeepAlive(name)
	if db != 0 {
		defer closeDB.Call(db)
	}
	if rc != 0 || db == 0 {
		return nil, false
	}
	if timeout := dll.NewProc("sqlite3_busy_timeout"); timeout.Find() == nil {
		timeout.Call(db, 150)
	}
	sql, err := syscall.BytePtrFromString(query)
	if err != nil {
		return nil, false
	}
	result := sqliteResult{limit: limit}
	var pin runtime.Pinner
	pin.Pin(&result)
	defer pin.Unpin()
	rc, _, _ = execSQL.Call(db, uintptr(unsafe.Pointer(sql)), collectReceipt, uintptr(unsafe.Pointer(&result)), 0)
	runtime.KeepAlive(sql)
	return result.rows, rc == 0
}
