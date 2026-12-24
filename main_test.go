//go:build !windows

package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestPythonPipeline(t *testing.T) {
	s := Server{
		path: filepath.Join(t.TempDir(), "records.json"),
		profile: Profile{
			Prefs:   map[string]any{},
			Records: []Record{},
			Cleared: map[string]ClearedEntry{},
		},
	}
	b, _ := files.ReadFile("config.json")
	if json.Unmarshal(b, &s.cfg) != nil || !s.cfg.valid() {
		t.Fatal("config")
	}
	src, _ := files.ReadFile("game/engine.py")
	cmd := python(string(src))
	cmd.Stderr = os.Stderr
	input, _ := cmd.StdinPipe()
	output, _ := cmd.StdoutPipe()
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { input.Close(); cmd.Wait() }()
	s.input = json.NewEncoder(input)
	s.output = bufio.NewScanner(output)
	s.output.Buffer(make([]byte, 64*1024), 1024*1024)
	s.input.Encode(s.cfg)

	type piece struct {
		ID int     `json:"id"`
		CX float64 `json:"cx"`
		CY float64 `json:"cy"`
	}
	type state struct {
		Pieces      []piece `json:"pieces"`
		Won         bool    `json:"won"`
		Finished    bool    `json:"finished"`
		PlacedCount int     `json:"placedCount"`
	}

	for idx, m := range s.cfg.Modes {
		req := func(payload map[string]any) state {
			payload["session"] = "integration"
			data, _ := json.Marshal(payload)
			r := httptest.NewRequest("POST", "/api", bytes.NewReader(data))
			r.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			s.api(w, r)
			var res state
			if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &res) != nil {
				t.Fatalf("%v %v %s", payload["action"], w.Code, w.Body)
			}
			return res
		}
		st := req(map[string]any{"action": "new", "mode": m.ID, "artIndex": idx, "seed": 42})
		if len(st.Pieces) != m.Cols*m.Rows {
			t.Fatalf("expected %d pieces, got %d", m.Cols*m.Rows, len(st.Pieces))
		}
		req(map[string]any{"action": "start"})
		var last state
		for _, p := range st.Pieces {
			last = req(map[string]any{"action": "place", "pieceId": p.ID, "x": p.CX, "y": p.CY})
		}
		if !last.Won || !last.Finished || last.PlacedCount != m.Cols*m.Rows {
			t.Fatalf("mode %s did not finish cleanly", m.ID)
		}
		if req(map[string]any{"action": "sync"}).Finished {
			t.Fatal("duplicate finish")
		}
	}

	var saved Profile
	raw, err := os.ReadFile(s.path)
	if err != nil || json.Unmarshal(raw, &saved) != nil || len(saved.Records) != len(s.cfg.Modes) {
		t.Fatalf("records mismatch: %v", err)
	}
}

func TestTopTen(t *testing.T) {
	s := Server{
		path: filepath.Join(t.TempDir(), "scores.json"),
		profile: Profile{
			Prefs:   map[string]any{},
			Records: []Record{},
			Cleared: map[string]ClearedEntry{},
		},
	}
	for i := 1; i <= 15; i++ {
		if err := s.saveWin(Record{ModeID: "normal", Score: 800 + i*40, ElapsedMs: 45000, Moves: 20}, "santorini", 3); err != nil {
			t.Fatal(err)
		}
	}
	if len(s.profile.Records) != 10 || s.profile.Records[0].Score != 1400 {
		t.Fatalf("unexpected ranking: %+v", s.profile.Records)
	}
}
