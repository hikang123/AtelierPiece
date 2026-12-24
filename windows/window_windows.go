//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

var (
	dwmapi               = syscall.NewLazyDLL("dwmapi.dll")
	procDwmSetWindowAttr = dwmapi.NewProc("DwmSetWindowAttribute")
	user32               = syscall.NewLazyDLL("user32.dll")
	procSetWindowTextW   = user32.NewProc("SetWindowTextW")
)

const (
	dwmwaUseImmersiveDarkMode = 20
	dwmwaCaptionColor         = 35
	dwmwaTextColor            = 36
)

// applyWindowTheme sets Windows 10/11 title bar appearance matching macOS.
func applyWindowTheme(hwnd unsafe.Pointer, title string, dark bool, captionBGR, textBGR uint32) {
	if hwnd == nil {
		return
	}
	if p, err := syscall.UTF16PtrFromString(title); err == nil {
		_, _, _ = procSetWindowTextW.Call(uintptr(hwnd), uintptr(unsafe.Pointer(p)))
	}
	var darkVal uint32
	if dark {
		darkVal = 1
	}
	_, _, _ = procDwmSetWindowAttr.Call(uintptr(hwnd), dwmwaUseImmersiveDarkMode, uintptr(unsafe.Pointer(&darkVal)), unsafe.Sizeof(darkVal))
	_, _, _ = procDwmSetWindowAttr.Call(uintptr(hwnd), dwmwaCaptionColor, uintptr(unsafe.Pointer(&captionBGR)), unsafe.Sizeof(captionBGR))
	_, _, _ = procDwmSetWindowAttr.Call(uintptr(hwnd), dwmwaTextColor, uintptr(unsafe.Pointer(&textBGR)), unsafe.Sizeof(textBGR))
}
