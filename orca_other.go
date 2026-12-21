//go:build !windows

package main

import (
	"context"
	"os/exec"
	"runtime"
)

func installedOrca() string {
	path := "/usr/bin/orca-ide"
	if runtime.GOOS == "darwin" {
		path = "/Applications/Orca.app/Contents/Resources/bin/orca"
	}
	return path
}
func hideOrca(cmd *exec.Cmd)               {}
func warmOrca()                            {}
func orcaMainIDs() (map[string]bool, bool) { return nil, false }

func focusOrca(context.Context, Session) error { return exec.ErrNotFound }
