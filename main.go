//go:build !windows

package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"
)

//go:embed web/* config.json
var files embed.FS

func main() {
	dataDir := "data"
	_ = os.MkdirAll(dataDir, 0755)
	savePath := filepath.Join(dataDir, "save.json")
	var mu sync.Mutex

	webFS, err := fs.Sub(files, "web")
	if err != nil {
		log.Fatal(err)
	}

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
	mux.Handle("/", http.FileServer(http.FS(webFS)))

	ln, err := net.Listen("tcp4", "127.0.0.1:18742")
	if err != nil {
		ln, err = net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			log.Fatal(err)
		}
	}
	url := "http://" + ln.Addr().String()
	fmt.Println("Atelier Piece •", url, "• Ctrl+C to stop")
	if os.Getenv("ATELIER_NO_BROWSER") == "" {
		switch runtime.GOOS {
		case "darwin":
			go exec.Command("open", url).Run()
		default:
			go exec.Command("xdg-open", url).Run()
		}
	}
	srv := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: mux}
	log.Fatal(srv.Serve(ln))
}
