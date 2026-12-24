package main

import (
	"encoding/json"
	"math"
	"os"
	"path/filepath"
	"sort"
	"sync"
	"time"
)

const (
	BoardW = 960.0
	BoardH = 720.0
)

type WinMode struct {
	ID      string `json:"id"`
	Label   string `json:"label"`
	Cols    int    `json:"cols"`
	Rows    int    `json:"rows"`
	Hints   int    `json:"hints"`
	Seconds int    `json:"seconds"`
}

type WinConfig struct {
	Port    int       `json:"port"`
	Open    bool      `json:"openBrowser"`
	Default string    `json:"defaultMode"`
	Modes   []WinMode `json:"modes"`
}

type ArtSpec struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

var Paintings = []ArtSpec{
	{ID: "santorini", Title: "산토리니의 푸른 돔"},
	{ID: "amalfi", Title: "아말피 레몬 과수원"},
	{ID: "venice", Title: "베네치아 운하의 노을"},
	{ID: "provence", Title: "프로방스 라벤더 언덕"},
	{ID: "porto", Title: "포르투 아줄레주 광장"},
	{ID: "lighthouse", Title: "지중해 등대와 항구"},
	{ID: "olive-cafe", Title: "올리브 테라스 카페"},
	{ID: "tuscany", Title: "토스카나 해바라기 들판"},
}

type PieceSpec struct {
	ID     int     `json:"id"`
	Row    int     `json:"row"`
	Col    int     `json:"col"`
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	CX     float64 `json:"cx"`
	CY     float64 `json:"cy"`
	W      float64 `json:"w"`
	H      float64 `json:"h"`
	Top    int     `json:"top"`
	Bottom int     `json:"bottom"`
	Left   int     `json:"left"`
	Right  int     `json:"right"`
	IsEdge bool    `json:"isEdge"`
	Placed bool    `json:"placed"`
}

type WinRecord struct {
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

type NativeProfile struct {
	Prefs   map[string]any          `json:"prefs"`
	Records []WinRecord             `json:"records"`
	Cleared map[string]ClearedEntry `json:"cleared"`
}

func mulberry32(seed uint32) func() float64 {
	a := seed
	return func() float64 {
		a += 0x6d2b79f5
		t := (a ^ (a >> 15)) * (1 | a)
		t = (t + ((t ^ (t >> 7)) * (61 | t))) ^ t
		return float64(t^(t>>14)) / 4294967296.0
	}
}

func GeneratePieces(cols, rows int, seed uint32) ([]PieceSpec, []int, float64, float64) {
	rnd := mulberry32(seed)
	pw := BoardW / float64(cols)
	ph := BoardH / float64(rows)

	hEdges := make([][]int, rows+1)
	for r := range hEdges {
		hEdges[r] = make([]int, cols)
	}
	vEdges := make([][]int, rows)
	for r := range vEdges {
		vEdges[r] = make([]int, cols+1)
	}
	for r := 1; r < rows; r++ {
		for c := 0; c < cols; c++ {
			if rnd() < 0.5 {
				hEdges[r][c] = 1
			} else {
				hEdges[r][c] = -1
			}
		}
	}
	for r := 0; r < rows; r++ {
		for c := 1; c < cols; c++ {
			if rnd() < 0.5 {
				vEdges[r][c] = 1
			} else {
				vEdges[r][c] = -1
			}
		}
	}

	pieces := make([]PieceSpec, 0, cols*rows)
	id := 0
	for r := 0; r < rows; r++ {
		for c := 0; c < cols; c++ {
			top, bot, left, right := 0, 0, 0, 0
			if r > 0 {
				top = -hEdges[r][c]
			}
			if r < rows-1 {
				bot = hEdges[r+1][c]
			}
			if c > 0 {
				left = -vEdges[r][c]
			}
			if c < cols-1 {
				right = vEdges[r][c+1]
			}
			pieces = append(pieces, PieceSpec{
				ID:     id,
				Row:    r,
				Col:    c,
				X:      float64(c) * pw,
				Y:      float64(r) * ph,
				CX:     (float64(c) + 0.5) * pw,
				CY:     (float64(r) + 0.5) * ph,
				W:      pw,
				H:      ph,
				Top:    top,
				Bottom: bot,
				Left:   left,
				Right:  right,
				IsEdge: r == 0 || r == rows-1 || c == 0 || c == cols-1,
			})
			id++
		}
	}

	tray := make([]int, len(pieces))
	for i := range pieces {
		tray[i] = pieces[i].ID
	}
	for i := len(tray) - 1; i > 0; i-- {
		j := int(rnd() * float64(i+1))
		tray[i], tray[j] = tray[j], tray[i]
	}
	return pieces, tray, pw, ph
}

type Round struct {
	cfg         WinConfig
	mode        WinMode
	artIndex    int
	art         ArtSpec
	pieces      []PieceSpec
	trayOrder   []int
	pieceW      float64
	pieceH      float64
	timed       bool
	limitMs     int64
	hintsLeft   int
	hintsUsed   int
	placedCount int
	moves       int
	combo       int
	bestCombo   int
	score       int
	started     bool
	won         bool
	lost        bool
	hasStart    bool
	startMs     int64
	hasEnd      bool
	endMs       int64
	hasPaused   bool
	pausedMs    int64
	hintPieceID *int
	hintUntil   int64
}

func NewRound(cfg WinConfig, artIdx int, modeID string, timed bool, seed uint32) *Round {
	if modeID == "" {
		modeID = cfg.Default
	}
	mode := cfg.Modes[0]
	for _, m := range cfg.Modes {
		if m.ID == modeID {
			mode = m
			break
		}
	}
	n := len(Paintings)
	idx := ((artIdx % n) + n) % n
	art := Paintings[idx]
	if seed == 0 {
		seed = uint32(time.Now().UnixNano()) ^ uint32((idx+1)*7919)
	}
	pieces, tray, pw, ph := GeneratePieces(mode.Cols, mode.Rows, seed)
	return &Round{
		cfg:       cfg,
		mode:      mode,
		artIndex:  idx,
		art:       art,
		pieces:    pieces,
		trayOrder: tray,
		pieceW:    pw,
		pieceH:    ph,
		timed:     timed,
		limitMs:   int64(mode.Seconds) * 1000,
		hintsLeft: mode.Hints,
	}
}

func (r *Round) rawElapsed(now int64) int64 {
	if !r.started || !r.hasStart {
		return 0
	}
	stop := now
	if r.hasEnd {
		stop = r.endMs
	} else if r.hasPaused {
		stop = r.pausedMs
	}
	if stop < r.startMs {
		return 0
	}
	return stop - r.startMs
}

func (r *Round) Advance(now int64) {
	if !r.started || r.hasPaused || r.won || r.lost {
		return
	}
	if r.timed && r.rawElapsed(now) >= r.limitMs {
		r.lost = true
		r.hasEnd = true
		r.endMs = now
	}
}

func (r *Round) Stars() int {
	if !r.won {
		return 0
	}
	ratio := 1.0
	if r.moves > 0 {
		ratio = float64(len(r.pieces)) / float64(r.moves)
	}
	if ratio >= 0.85 && r.hintsUsed == 0 {
		return 3
	}
	if ratio >= 0.65 {
		return 2
	}
	return 1
}

func (r *Round) Act(action string, now int64, pieceID int, x, y float64, seed uint32) map[string]any {
	r.Advance(now)
	ev := map[string]any{}
	if action == "sync" || r.won || r.lost {
		return r.Snapshot(now, ev)
	}
	switch action {
	case "start":
		if !r.started {
			r.started = true
			r.hasStart = true
			r.startMs = now
		}
	case "shuffle":
		if seed == 0 {
			seed = uint32(now)
		}
		rnd := mulberry32(seed)
		arr := make([]int, 0, len(r.trayOrder))
		for _, id := range r.trayOrder {
			if !r.pieces[id].Placed {
				arr = append(arr, id)
			}
		}
		for i := len(arr) - 1; i > 0; i-- {
			j := int(rnd() * float64(i+1))
			arr[i], arr[j] = arr[j], arr[i]
		}
		r.trayOrder = arr
	case "pause":
		if r.started && !r.hasPaused {
			r.hasPaused = true
			r.pausedMs = now
		}
	case "resume":
		if r.hasPaused {
			delta := now - r.pausedMs
			if r.hasStart {
				r.startMs += delta
			}
			if r.hintUntil > 0 {
				r.hintUntil += delta
			}
			r.hasPaused = false
		}
	case "hint":
		if !r.started || r.hasPaused || r.hintsLeft <= 0 {
			ev["hintOk"] = false
			break
		}
		nextID := -1
		for _, id := range r.trayOrder {
			if !r.pieces[id].Placed {
				nextID = id
				break
			}
		}
		if nextID < 0 {
			ev["hintOk"] = false
			break
		}
		r.hintsLeft--
		r.hintsUsed++
		r.combo = 0
		r.hintPieceID = &nextID
		r.hintUntil = now + 5000
		ev["hintOk"] = true
		ev["piece"] = r.pieces[nextID]
	case "place":
		if !r.started || r.hasPaused || pieceID < 0 || pieceID >= len(r.pieces) || r.pieces[pieceID].Placed {
			ev["ignored"] = true
			break
		}
		p := &r.pieces[pieceID]
		r.moves++
		dist := math.Hypot(x-p.CX, y-p.CY)
		snapR := math.Min(r.pieceW, r.pieceH) * 0.48
		if dist <= snapR {
			p.Placed = true
			r.placedCount++
			nextTray := make([]int, 0, len(r.trayOrder))
			for _, id := range r.trayOrder {
				if id != pieceID {
					nextTray = append(nextTray, id)
				}
			}
			r.trayOrder = nextTray
			r.combo++
			if r.combo > r.bestCombo {
				r.bestCombo = r.combo
			}
			pts := 100 + (r.combo-1)*35
			if pts > 300 {
				pts = 300
			}
			r.score += pts
			bonusSec := 0
			if r.timed && r.combo >= 2 {
				bonusSec = 4
				r.limitMs += 4000
			}
			if r.hintPieceID != nil && *r.hintPieceID == pieceID {
				r.hintPieceID = nil
				r.hintUntil = 0
			}
			if r.placedCount >= len(r.pieces) {
				r.won = true
				r.hasEnd = true
				r.endMs = now
				eff := float64(len(r.pieces)) / float64(r.moves)
				r.score += int(math.Round(eff * 300))
				if r.timed {
					remSec := (r.limitMs - r.rawElapsed(now)) / 1000
					if remSec > 0 {
						r.score += int(remSec) * 5
					}
				}
			}
			ev["placed"] = true
			ev["piece"] = *p
			ev["points"] = pts
			ev["bonusSec"] = bonusSec
		} else {
			r.combo = 0
			ev["placed"] = false
		}
	}
	return r.Snapshot(now, ev)
}

func (r *Round) Snapshot(now int64, extra map[string]any) map[string]any {
	r.Advance(now)
	elapsed := r.rawElapsed(now)
	if r.timed && elapsed > r.limitMs {
		elapsed = r.limitMs
	}
	remaining := int64(0)
	if r.timed {
		remaining = r.limitMs - elapsed
		if remaining < 0 {
			remaining = 0
		}
	}
	piecesCopy := make([]PieceSpec, len(r.pieces))
	copy(piecesCopy, r.pieces)
	trayCopy := make([]int, len(r.trayOrder))
	copy(trayCopy, r.trayOrder)
	out := map[string]any{
		"artIndex":    r.artIndex,
		"artId":       r.art.ID,
		"artTitle":    r.art.Title,
		"modeId":      r.mode.ID,
		"modeLabel":   r.mode.Label,
		"cols":        r.mode.Cols,
		"rows":        r.mode.Rows,
		"pieceW":      r.pieceW,
		"pieceH":      r.pieceH,
		"timed":       r.timed,
		"started":     r.started,
		"paused":      r.hasPaused,
		"won":         r.won,
		"lost":        r.lost,
		"pieces":      piecesCopy,
		"trayOrder":   trayCopy,
		"placedCount": r.placedCount,
		"totalPieces": len(r.pieces),
		"moves":       r.moves,
		"hintsLeft":   r.hintsLeft,
		"hintsUsed":   r.hintsUsed,
		"score":       r.score,
		"combo":       r.combo,
		"bestCombo":   r.bestCombo,
		"elapsedMs":   elapsed,
		"limitMs":     r.limitMs,
		"remainingMs": remaining,
		"stars":       r.Stars(),
		"hintPieceId": r.hintPieceID,
		"hintUntil":   r.hintUntil,
		"hintActive":  r.hintPieceID != nil && now < r.hintUntil,
	}
	for k, v := range extra {
		out[k] = v
	}
	return out
}

type Manager struct {
	mu       sync.Mutex
	cfg      WinConfig
	sessions map[string]*Round
	recorded map[string]bool
	profile  NativeProfile
	path     string
}

func NewManager(cfg WinConfig, profilePath string) *Manager {
	m := &Manager{
		cfg:      cfg,
		sessions: map[string]*Round{},
		recorded: map[string]bool{},
		path:     profilePath,
		profile: NativeProfile{
			Prefs:   map[string]any{},
			Records: []WinRecord{},
			Cleared: map[string]ClearedEntry{},
		},
	}
	if b, err := os.ReadFile(profilePath); err == nil {
		_ = json.Unmarshal(b, &m.profile)
	}
	if m.profile.Prefs == nil {
		m.profile.Prefs = map[string]any{}
	}
	if m.profile.Cleared == nil {
		m.profile.Cleared = map[string]ClearedEntry{}
	}
	return m
}

func (m *Manager) save() {
	if m.path == "" {
		return
	}
	_ = os.MkdirAll(filepath.Dir(m.path), 0755)
	if b, err := json.MarshalIndent(m.profile, "", "  "); err == nil {
		_ = os.WriteFile(m.path+".tmp", b, 0600)
		_ = os.Rename(m.path+".tmp", m.path)
	}
}

func (m *Manager) Handle(session, action, mode string, artIndex int, timed bool, pieceID int, x, y float64, seed uint32, prefs map[string]any, now int64) (any, int) {
	m.mu.Lock()
	defer m.mu.Unlock()

	switch action {
	case "config":
		return m.cfg, 200
	case "profile":
		return m.profile, 200
	case "prefs":
		if prefs != nil {
			m.profile.Prefs = prefs
			m.save()
		}
		return m.profile, 200
	case "new":
		m.sessions[session] = NewRound(m.cfg, artIndex, mode, timed, seed)
		delete(m.recorded, session)
		snap := m.sessions[session].Snapshot(now, nil)
		snap["finished"] = false
		return snap, 200
	}

	r, ok := m.sessions[session]
	if !ok {
		return map[string]string{"error": "unknown session"}, 400
	}
	snap := r.Act(action, now, pieceID, x, y, seed)
	if r.won && !m.recorded[session] {
		m.recorded[session] = true
		snap["finished"] = true
		rec := WinRecord{
			ArtTitle:  r.art.Title,
			ModeID:    r.mode.ID,
			ModeLabel: r.mode.Label,
			Timed:     r.timed,
			Score:     r.score,
			ElapsedMs: int(r.rawElapsed(now)),
			Moves:     r.moves,
			Date:      time.Now().Format("2006-01-02"),
		}
		m.recordWin(rec, r.art.ID, r.Stars())
	} else {
		snap["finished"] = false
	}
	return snap, 200
}

func (m *Manager) recordWin(rec WinRecord, artID string, stars int) {
	temp := append([]WinRecord{rec}, m.profile.Records...)
	sort.SliceStable(temp, func(i, j int) bool {
		a, b := temp[i], temp[j]
		if a.Score != b.Score {
			return a.Score > b.Score
		}
		return a.ElapsedMs < b.ElapsedMs
	})
	type grp struct {
		Mode  string
		Timed bool
	}
	counts := map[grp]int{}
	next := []WinRecord{}
	for _, r := range temp {
		k := grp{r.ModeID, r.Timed}
		if counts[k] < 10 {
			next = append(next, r)
			counts[k]++
		}
	}
	m.profile.Records = next
	prev := m.profile.Cleared[artID]
	if stars > prev.Stars {
		prev.Stars = stars
	}
	if rec.Score > prev.BestScore {
		prev.BestScore = rec.Score
	}
	m.profile.Cleared[artID] = prev
	m.save()
}
