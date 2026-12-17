package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

func installedOrca() string {
	root := os.Getenv("LOCALAPPDATA")
	if !localPath(root) {
		return ""
	}
	return filepath.Join(root, "Programs", "orca", "resources", "bin", "orca.exe")
}
func hideOrca(cmd *exec.Cmd) {
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
}
