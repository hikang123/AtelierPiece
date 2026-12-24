package main

import (
	"path/filepath"
	"sync"
	"testing"
)

func TestManagerHintsShufflePrefsAndConcurrency(t *testing.T) {
	profilePath := filepath.Join(t.TempDir(), "native-profile.json")
	mgr := NewManager(testConfig(), profilePath)

	prefs := map[string]any{"music": true, "sfx": false, "ghost": false, "modeId": "hard"}
	res, code := mgr.Handle("sess-0001", "prefs", "", 0, false, 0, 0, 0, 0, prefs, 100)
	if code != 200 {
		t.Fatalf("prefs status %d", code)
	}
	if res.(NativeProfile).Prefs["ghost"] != false {
		t.Fatal("expected ghost=false")
	}
	reloaded := NewManager(testConfig(), profilePath)
	if reloaded.profile.Prefs["modeId"] != "hard" {
		t.Fatal("prefs did not reload")
	}

	if _, c := mgr.Handle("missing-session", "start", "", 0, false, 0, 0, 0, 0, nil, 100); c != 400 {
		t.Fatalf("expected 400, got %d", c)
	}

	mgr.Handle("sess-hint", "new", "normal", 1, false, 0, 0, 0, 55, nil, 100)
	mgr.Handle("sess-hint", "start", "", 0, false, 0, 0, 0, 0, nil, 1000)
	hintSnap, _ := mgr.Handle("sess-hint", "hint", "", 0, false, 0, 0, 0, 0, nil, 1500)
	hm := hintSnap.(map[string]any)
	if hm["hintOk"] != true || hm["hintsLeft"] != 1 {
		t.Fatalf("expected hintOk=true and hintsLeft=1, got %+v", hm)
	}
	shufSnap, _ := mgr.Handle("sess-hint", "shuffle", "", 0, false, 0, 0, 0, 777, nil, 2000)
	if len(shufSnap.(map[string]any)["trayOrder"].([]int)) != 20 {
		t.Fatal("unexpected tray length after shuffle")
	}

	var wg sync.WaitGroup
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			sid := "concurrent-" + string(rune('a'+idx))
			stAny, _ := mgr.Handle(sid, "new", "easy", idx, false, 0, 0, 0, uint32(100+idx), nil, 100)
			pieces := stAny.(map[string]any)["pieces"].([]PieceSpec)
			mgr.Handle(sid, "start", "", 0, false, 0, 0, 0, 0, nil, 200)
			for _, p := range pieces {
				mgr.Handle(sid, "place", "", 0, false, p.ID, p.CX, p.CY, 0, nil, 300)
			}
		}(i)
	}
	wg.Wait()
	if len(mgr.profile.Cleared) < 8 {
		t.Fatalf("expected 8 cleared paintings, got %d", len(mgr.profile.Cleared))
	}
}
