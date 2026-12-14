package main

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"unsafe"
)

func launchThread(uri string) error {
	root := os.Getenv("SystemRoot")
	if !localPath(root) {
		return errors.New("Windows system folder unavailable")
	}
	open := syscall.NewLazyDLL(filepath.Join(root, "System32", "shell32.dll")).NewProc("ShellExecuteW")
	if err := open.Find(); err != nil {
		return err
	}
	target, err := syscall.UTF16PtrFromString(uri)
	if err != nil {
		return err
	}
	ret, _, _ := open.Call(0, 0, uintptr(unsafe.Pointer(target)), 0, 0, 1)
	runtime.KeepAlive(target)
	if ret <= 32 {
		return errors.New("Codex protocol unavailable")
	}
	return nil
}
