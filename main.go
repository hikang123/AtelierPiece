//go:build !windows

package main

import (
	"bufio"
	"bytes"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

//go:embed web/* game/engine.py config.json
var files embed.FS

type Mode struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	Cols    int    `json:"cols"`
	Rows    int    `json:"rows"`
	Hints   int    `json:"hints"`
	Seconds int    `json:"seconds"`
}

type Config struct {
	Port    int    `json:"port"`
	Open    bool   `json:"openBrowser"`
	Default string `json:"defaultMode"`
	Modes   []Mode `json:"modes"`
}

func (c Config) valid() bool {
	if len(c.Modes) == 0 || len(c.Modes) > 4 {
		return false
	}
	seen := map[string]bool{}
	for _, m := range c.Modes {
		if seen[m.ID] || m.ID == "" || m.Label == "" || m.Cols < 2 || m.Cols > 8 || m.Rows < 2 || m.Rows > 8 || m.Hints < 0 || m.Hints > 99 || m.Seconds < 10 || m.Seconds > 900 {
			return false
		}
		seen[m.ID] = true
	}
	return seen[c.Default] && c.Port >= 0 && c.Port < 65536
}

type Record struct {
	ArtTitle  string `json:"artTitle"`
	ModeID    string `json:"modeId"`
	ModeLabel string `json:"modeLabel"`
	Timed     bool   `json:"timed"`
	Score     int    `json:"score"`
	ElapsedMs int    `json:"elapsedMs"`
	Moves     int    `json:"moves"`
	Date      string `json:"date"`
}

type ClearedEntry struct {
	Stars     int `json:"stars"`
	BestScore int `json:"bestScore"`
}

type Profile struct {
	Prefs   map[string]any          `json:"prefs"`
	Records []Record                `json:"records"`
	Cleared map[string]ClearedEntry `json:"cleared"`
}

type Server struct {
	mu      sync.Mutex
	cfg     Config
	input   *json.Encoder
	output  *bufio.Scanner
	profile Profile
	path    string
}

func (s *Server) saveProfile() error {
	b, err := json.MarshalIndent(s.profile, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(s.path+".tmp", b, 0600); err != nil {
		return err
	}
	return os.Rename(s.path+".tmp", s.path)
}

func (s *Server) saveWin(rec Record, artID string, stars int) error {
	temp := append([]Record{rec}, s.profile.Records...)
	sort.SliceStable(temp, func(i, j int) bool {
		a, b := temp[i], temp[j]
		if a.Score != b.Score {
			return a.Score > b.Score
		}
		return a.ElapsedMs < b.ElapsedMs
	})
	type group struct {
		Mode  string
		Timed bool
	}
	counts := map[group]int{}
	next := []Record{}
	for _, v := range temp {
		k := group{v.ModeID, v.Timed}
		if counts[k] < 10 {
			next = append(next, v)
			counts[k]++
		}
	}
	s.profile.Records = next
	if s.profile.Cleared == nil {
		s.profile.Cleared = map[string]ClearedEntry{}
	}
	prev := s.profile.Cleared[artID]
	if stars > prev.Stars {
		prev.Stars = stars
	}
	if rec.Score > prev.BestScore {
		prev.BestScore = rec.Score
	}
	s.profile.Cleared[artID] = prev
	return s.saveProfile()
}

func (s *Server) api(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if r.Method != "POST" || r.Header.Get("Content-Type") != "application/json" {
		w.WriteHeader(400)
		return
	}
	var req struct {
		Session  string         `json:"session"`
		Action   string         `json:"action"`
		Mode     string         `json:"mode"`
		ArtIndex int            `json:"artIndex"`
		Timed    bool           `json:"timed"`
		PieceID  *int           `json:"pieceId"`
		X        *float64       `json:"x"`
		Y        *float64       `json:"y"`
		Seed     *int64         `json:"seed"`
		Prefs    map[string]any `json:"prefs"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req) != nil || len(req.Session) < 8 || len(req.Session) > 80 {
		w.WriteHeader(400)
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	enc := json.NewEncoder(w)
	switch req.Action {
	case "config":
		enc.Encode(s.cfg)
		return
	case "profile":
		enc.Encode(s.profile)
		return
	case "prefs":
		if req.Prefs != nil {
			s.profile.Prefs = req.Prefs
			if err := s.saveProfile(); err != nil {
				log.Print(err)
			}
		}
		enc.Encode(s.profile)
		return
	}
	if s.input.Encode(req) != nil || !s.output.Scan() {
		w.WriteHeader(503)
		return
	}
	raw := s.output.Bytes()
	var state map[string]any
	if json.Unmarshal(raw, &state) != nil || state["error"] != nil {
		w.WriteHeader(400)
		return
	}
	if state["finished"] == true {
		var rec Record
		json.Unmarshal(raw, &rec)
		rec.Date = time.Now().Format("2006-01-02")
		artID, _ := state["artId"].(string)
		starsF, _ := state["stars"].(float64)
		if err := s.saveWin(rec, artID, int(starsF)); err != nil {
			log.Print(err)
			state["saveError"] = true
		}
	}
	enc.Encode(state)
}

func python(source string) *exec.Cmd {
	args := []string{"-I", "-X", "utf8", "-u", "-c", source}
	if p := os.Getenv("ATELIER_PYTHON"); p != "" {
		return exec.Command(p, args...)
	}
	if runtime.GOOS == "windows" {
		if _, err := exec.LookPath("py"); err == nil {
			return exec.Command("py", append([]string{"-3"}, args...)...)
		}
		return exec.Command("python", args...)
	}
	return exec.Command("python3", args...)
}

func main() {
	exe, _ := os.Executable()
	root := filepath.Dir(exe)
	if _, err := os.Stat("go.mod"); err == nil {
		if _, err := os.Stat("game/engine.py"); err == nil {
			root, _ = os.Getwd()
		}
	}
	raw, err := os.ReadFile(filepath.Join(root, "config.json"))
	if os.IsNotExist(err) {
		raw, _ = files.ReadFile("config.json")
	} else if err != nil {
		log.Fatal(err)
	}
	s := &Server{
		profile: Profile{
			Prefs:   map[string]any{},
			Records: []Record{},
			Cleared: map[string]ClearedEntry{},
		},
	}
	if json.Unmarshal(bytes.TrimPrefix(raw, []byte{239, 187, 191}), &s.cfg) != nil || !s.cfg.valid() {
		log.Fatal("Check config.json")
	}
	data := filepath.Join(root, "data")
	if err := os.MkdirAll(data, 0755); err != nil {
		log.Fatal(err)
	}
	s.path = filepath.Join(data, "records.json")
	if b, e := os.ReadFile(s.path); e == nil {
		if json.Unmarshal(b, &s.profile) != nil {
			log.Fatal("Invalid data/records.json")
		}
	} else if !os.IsNotExist(e) {
		log.Fatal(e)
	}

	listener, err := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", s.cfg.Port))
	if err != nil {
		listener, err = net.Listen("tcp4", "127.0.0.1:0")
		if err != nil {
			log.Print(err)
			os.Exit(72)
		}
	}
	addr := listener.Addr().String()
	source, _ := files.ReadFile("game/engine.py")
	cmd := python(string(source))
	in, _ := cmd.StdinPipe()
	out, _ := cmd.StdoutPipe()
	cmd.Stderr = os.Stderr
	if err := cmd.Start(); err != nil {
		log.Fatal("Python 3 required: ", err)
	}
	defer func() { in.Close(); cmd.Wait() }()
	s.input = json.NewEncoder(in)
	s.output = bufio.NewScanner(out)
	s.output.Buffer(make([]byte, 64*1024), 1024*1024)
	s.input.Encode(s.cfg)
	s.input.Encode(map[string]any{"action": "new", "mode": s.cfg.Default, "artIndex": 0, "session": "startup"})
	if !s.output.Scan() || strings.Contains(s.output.Text(), "\"error\"") {
		log.Fatal("Python engine startup failed")
	}

	web, _ := fs.Sub(files, "web")
	mux := http.NewServeMux()
	mux.HandleFunc("/api", s.api)
	mux.Handle("/", http.FileServer(http.FS(web)))
	url := "http://" + addr
	fmt.Println("Atelier Piece •", url, "• Ctrl+C to stop")
	if s.cfg.Open && os.Getenv("ATELIER_NO_BROWSER") == "" {
		var launch *exec.Cmd
		switch runtime.GOOS {
		case "darwin":
			launch = exec.Command("open", url)
		case "windows":
			launch = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
		default:
			launch = exec.Command("xdg-open", url)
		}
		go launch.Run()
	}
	server := http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || r.Header.Get("Origin") != "" && r.Header.Get("Origin") != url {
			w.WriteHeader(403)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		mux.ServeHTTP(w, r)
	})}
	log.Print(server.Serve(listener))
}
