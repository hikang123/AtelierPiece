//go:build windows

package main

import (
	_ "embed"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

//go:embed bundle.html
var bundledHTML []byte

//go:embed config.json
var bundledConfig []byte

func startLocalServer(appDir string) (string, error) {
	var cfg WinConfig
	_ = json.Unmarshal(bundledConfig, &cfg)
	mgr := NewManager(cfg, filepath.Join(appDir, "native-profile.json"))

	mux := http.NewServeMux()
	mux.HandleFunc("/api", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if r.Method != http.MethodPost {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		var req struct {
			Session  string         `json:"session"`
			Action   string         `json:"action"`
			Mode     string         `json:"mode"`
			ArtIndex int            `json:"artIndex"`
			Timed    bool           `json:"timed"`
			PieceID  int            `json:"pieceId"`
			X        float64        `json:"x"`
			Y        float64        `json:"y"`
			Seed     uint32         `json:"seed"`
			Prefs    map[string]any `json:"prefs"`
		}
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req) != nil || len(req.Session) < 8 {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		now := time.Now().UnixNano() / 1e6
		resp, status := mgr.Handle(req.Session, req.Action, req.Mode, req.ArtIndex, req.Timed, req.PieceID, req.X, req.Y, req.Seed, req.Prefs, now)
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(resp)
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(bundledHTML)
	})

	port := cfg.Port
	if port == 0 {
		port = 18742
	}
	ln, err := net.Listen("tcp4", "127.0.0.1:"+itoa(port))
	if err != nil {
		ln, err = net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			return "", err
		}
	}
	url := "http://" + ln.Addr().String() + "/"
	srv := &http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: mux}
	go srv.Serve(ln)
	return url, nil
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	buf := [12]byte{}
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	return string(buf[i:])
}

func appDataDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base, _ = os.UserConfigDir()
	}
	dir := filepath.Join(base, "AtelierPiece")
	_ = os.MkdirAll(dir, 0755)
	return dir
}
