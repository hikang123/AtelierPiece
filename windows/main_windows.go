//go:build windows

package main

import (
	"os/exec"
	"path/filepath"

	"github.com/jchv/go-webview2"
)

func main() {
	appDir := appDataDir()
	url, err := startLocalServer(appDir)
	if err != nil {
		return
	}

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		Debug:     false,
		AutoFocus: true,
		DataPath:  filepath.Join(appDir, "WebView2"),
		WindowOptions: webview2.WindowOptions{
			Title:  "Atelier Piece · 지중해 아틀리에",
			Width:  1340,
			Height: 900,
			Center: true,
		},
	})
	if w == nil {
		_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		select {}
	}
	defer w.Destroy()
	applyWindowTheme(w.Window(), "Atelier Piece · 지중해 아틀리에", false, 0x00e7f2f8, 0x00151b24)
	w.SetSize(1340, 900, webview2.HintNone)
	w.Navigate(url)
	w.Run()
}
