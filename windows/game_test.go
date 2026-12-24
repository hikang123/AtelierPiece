package main

import (
	"path/filepath"
	"testing"
)

func testConfig() WinConfig {
	return WinConfig{
		Port:    18742,
		Default: "normal",
		Modes: []WinMode{
			{ID: "easy", Label: "쉬움", Cols: 4, Rows: 3, Hints: 3, Seconds: 120},
			{ID: "normal", Label: "보통", Cols: 5, Rows: 4, Hints: 2, Seconds: 180},
			{ID: "hard", Label: "어려움", Cols: 6, Rows: 5, Hints: 1, Seconds: 260},
		},
	}
}

func TestComplementaryJigsawEdges(t *testing.T) {
	for _, m := range testConfig().Modes {
		pieces, _, _, _ := GeneratePieces(m.Cols, m.Rows, 4242)
		if len(pieces) != m.Cols*m.Rows {
			t.Fatalf("expected %d pieces, got %d", m.Cols*m.Rows, len(pieces))
		}
		for r := 0; r < m.Rows; r++ {
			for c := 0; c < m.Cols; c++ {
				p := pieces[r*m.Cols+c]
				if r == 0 && p.Top != 0 {
					t.Fatal("top border not flat")
				}
				if r > 0 && p.Top+pieces[(r-1)*m.Cols+c].Bottom != 0 {
					t.Fatal("vertical edge mismatch")
				}
				if c == 0 && p.Left != 0 {
					t.Fatal("left border not flat")
				}
				if c > 0 && p.Left+pieces[r*m.Cols+(c-1)].Right != 0 {
					t.Fatal("horizontal edge mismatch")
				}
			}
		}
	}
}

func TestManagerLifecycleAndRanking(t *testing.T) {
	mgr := NewManager(testConfig(), filepath.Join(t.TempDir(), "profile.json"))
	stAny, _ := mgr.Handle("s1", "new", "easy", 0, false, 0, 0, 0, 99, nil, 100)
	st := stAny.(map[string]any)
	pieces := st["pieces"].([]PieceSpec)

	mgr.Handle("s1", "start", "", 0, false, 0, 0, 0, 0, nil, 1000)
	mgr.Handle("s1", "pause", "", 0, false, 0, 0, 0, 0, nil, 2000)
	mgr.Handle("s1", "resume", "", 0, false, 0, 0, 0, 0, nil, 7000)

	var last map[string]any
	for i, p := range pieces {
		res, code := mgr.Handle("s1", "place", "", 0, false, p.ID, p.CX+10, p.CY-8, 0, nil, int64(8000+i*500))
		if code != 200 {
			t.Fatalf("unexpected code %d", code)
		}
		last = res.(map[string]any)
	}
	if last["won"] != true || last["finished"] != true {
		t.Fatalf("expected win, got %+v", last)
	}
	if len(mgr.profile.Records) != 1 || mgr.profile.Cleared["santorini"].Stars != 3 {
		t.Fatalf("profile not saved: %+v", mgr.profile)
	}
}

func TestTimeAttackBonusAndExpiry(t *testing.T) {
	r := NewRound(testConfig(), 2, "easy", true, 7)
	base := r.limitMs
	r.Act("start", 1000, 0, 0, 0, 0)
	r.Act("place", 1500, 0, r.pieces[0].CX, r.pieces[0].CY, 0)
	r.Act("place", 2000, 1, r.pieces[1].CX, r.pieces[1].CY, 0)
	if r.limitMs != base+4000 {
		t.Fatalf("expected +4s bonus, got %d", r.limitMs)
	}
	snap := r.Act("sync", 2000+r.limitMs+500, 0, 0, 0, 0)
	if snap["lost"] != true {
		t.Fatalf("expected timeout loss")
	}
}
