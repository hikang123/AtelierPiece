//go:build windows

package main

import (
	_ "embed"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"time"

	"github.com/jchv/go-webview2"
)

//go:embed bundle.html
var bundledHTML []byte

func main() {
	baseDir := os.Getenv("LOCALAPPDATA")
	if baseDir == "" {
		baseDir, _ = os.UserConfigDir()
	}
	appDir := filepath.Join(baseDir, "AtelierPiece")
	_ = os.MkdirAll(appDir, 0755)
	savePath := filepath.Join(appDir, "save.json")

	var mu sync.Mutex
	mux := http.NewServeMux()
	mux.HandleFunc("/api/state", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		mu.Lock()
		defer mu.Unlock()
		if r.Method == http.MethodGet {
			b, err := os.ReadFile(savePath)
			if err != nil {
				_, _ = w.Write([]byte("{}"))
				return
			}
			_, _ = w.Write(b)
			return
		}
		if r.Method == http.MethodPost {
			body, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
			if err != nil || !json.Valid(body) {
				w.WriteHeader(http.StatusBadRequest)
				return
			}
			_ = os.WriteFile(savePath+".tmp", body, 0600)
			_ = os.Rename(savePath+".tmp", savePath)
			_, _ = w.Write([]byte(`{"ok":true}`))
			return
		}
		w.WriteHeader(http.StatusMethodNotAllowed)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bundledHTML)
	})

	ln, err := net.Listen("tcp4", "127.0.0.1:18742")
	if err != nil {
		ln, err = net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			return
		}
	}
	url := "http://" + ln.Addr().String() + "/"
	srv := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: mux}
	go srv.Serve(ln)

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
	w.SetSize(1340, 900, webview2.HintNone)
	w.Navigate(url)
	w.Run()
}
