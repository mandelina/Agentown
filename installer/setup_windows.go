//go:build windows && installer

// The build script embeds the matching Windows application in a temporary copy
// of this package. This program never starts the application.
package main

import (
	_ "embed"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"syscall"
	"unsafe"
)

//go:embed Agentown.exe
var application []byte

//go:embed register.ps1
var registration string

var edition, version string

func dialog(text string, flags uintptr) uintptr {
	title, _ := syscall.UTF16PtrFromString("Agentown " + edition)
	message, _ := syscall.UTF16PtrFromString(text)
	show := syscall.NewLazyDLL(filepath.Join(os.Getenv("SystemRoot"), "System32", "user32.dll")).NewProc("MessageBoxW")
	result, _, _ := show.Call(0, uintptr(unsafe.Pointer(message)), uintptr(unsafe.Pointer(title)), flags)
	runtime.KeepAlive(message)
	runtime.KeepAlive(title)
	return result
}

func main() {
	if err := install(); err != nil {
		dialog("설치할 수 없습니다. 실행 중인 Agentown을 종료한 후 다시 시도하세요.\n\n"+err.Error(), 0x10)
		os.Exit(1)
	}
}

func install() error {
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) || !filepath.IsAbs(os.Getenv("SystemRoot")) {
		return fmt.Errorf("Windows 사용자 폴더를 확인하세요.")
	}
	dir := filepath.Join(local, "Programs", "Agentown-"+edition)
	target := filepath.Join(dir, "Agentown.exe")
	prompt := "이 사용자 계정에 Agentown " + edition + "을 설치할까요?\n\n" + dir +
		"\n\n기존 버전이 있으면 업데이트합니다. 시작 메뉴에 바로가기를 추가하며 설치 후 앱을 실행하지 않습니다."
	if dialog(prompt, 0x124) != 6 { // yes/no, default to no
		return nil
	}
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer root.Close()
	f, err := os.CreateTemp(dir, "Agentown-*.tmp")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, writeErr := f.Write(application)
	closeErr := f.Close()
	if writeErr != nil {
		return writeErr
	}
	if closeErr != nil {
		return closeErr
	}
	// Keep the old executable until the new shortcut is registered.
	backup := filepath.Base(f.Name()) + ".old"
	_, err = root.Lstat("Agentown.exe")
	update := err == nil
	if update {
		if err := root.Rename("Agentown.exe", backup); err != nil {
			return err
		}
	} else if !os.IsNotExist(err) {
		return err
	}
	if err := root.Rename(filepath.Base(f.Name()), "Agentown.exe"); err != nil {
		if update {
			root.Rename(backup, "Agentown.exe")
		}
		return err
	}
	ps := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
	cmd := exec.Command(ps, "-NoProfile", "-NonInteractive", "-Command", registration)
	cmd.Env = append(os.Environ(), "AGENTOWN_EDITION="+edition, "AGENTOWN_VERSION="+version, "AGENTOWN_TARGET="+target)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if err := cmd.Run(); err != nil {
		root.Remove("Agentown.exe")
		if update {
			root.Rename(backup, "Agentown.exe")
		}
		return fmt.Errorf("시작 메뉴 등록에 실패했습니다. Windows PowerShell 사용 권한을 확인하세요. %w", err)
	}
	if update {
		root.Remove(backup)
	}
	dialog("설치를 마쳤습니다. 시작 메뉴에서 Agentown "+edition+"을 열어 주세요.", 0x40)
	return nil
}
