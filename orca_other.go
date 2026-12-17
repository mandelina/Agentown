//go:build !windows

package main

import (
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
func hideOrca(cmd *exec.Cmd) {}
