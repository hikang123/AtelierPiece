import json
from pathlib import Path
import unittest
from game.engine import PAINTINGS, Round, generate_pieces

CONFIG = json.loads((Path(__file__).resolve().parents[1] / "config.json").read_text(encoding="utf-8"))


class AtelierEngineTests(unittest.TestCase):
    def test_paintings_and_complementary_edges(self):
        self.assertEqual(len(PAINTINGS), 8)
        self.assertEqual(len({p["id"] for p in PAINTINGS}), 8)
        for m in CONFIG["modes"]:
            pieces, _, _, _ = generate_pieces(m["cols"], m["rows"], 4242)
            self.assertEqual(len(pieces), m["cols"] * m["rows"])
            for r in range(m["rows"]):
                for c in range(m["cols"]):
                    p = pieces[r * m["cols"] + c]
                    if r == 0:
                        self.assertEqual(p["top"], 0)
                    else:
                        self.assertEqual(p["top"] + pieces[(r - 1) * m["cols"] + c]["bottom"], 0)
                    if r == m["rows"] - 1:
                        self.assertEqual(p["bottom"], 0)
                    if c == 0:
                        self.assertEqual(p["left"], 0)
                    else:
                        self.assertEqual(p["left"] + pieces[r * m["cols"] + (c - 1)]["right"], 0)
                    if c == m["cols"] - 1:
                        self.assertEqual(p["right"], 0)

    def test_classic_snap_pause_and_completion(self):
        r = Round(CONFIG, art_index=0, mode_id="easy", timed=False, seed=99)
        r.act("place", 100, 0, r.pieces[0]["cx"], r.pieces[0]["cy"])
        self.assertEqual(r.moves, 0)

        r.act("start", 1000)
        r.act("place", 1500, 0, 900, 700)
        self.assertEqual((r.moves, r.placed_count), (1, 0))

        r.act("pause", 2000)
        self.assertEqual(r.snapshot(8000)["elapsedMs"], 1000)
        r.act("resume", 8000)
        self.assertEqual(r.snapshot(9000)["elapsedMs"], 2000)

        r.act("hint", 9500)
        self.assertEqual(r.hints_left, 2)
        for p in r.pieces:
            r.act("place", 10000, p["id"], p["cx"] + 10, p["cy"] - 8)
        snap = r.snapshot(10000)
        self.assertTrue(snap["won"])
        self.assertGreater(snap["score"], 1000)

    def test_time_attack_bonus_and_timeout(self):
        r = Round(CONFIG, art_index=2, mode_id="easy", timed=True, seed=7)
        base_limit = r.limit_ms
        r.act("start", 1000)
        r.act("place", 1500, 0, r.pieces[0]["cx"], r.pieces[0]["cy"])
        r.act("place", 2000, 1, r.pieces[1]["cx"], r.pieces[1]["cy"])
        self.assertEqual(r.limit_ms, base_limit + 4000)
        snap = r.snapshot(2000 + r.limit_ms + 1000)
        self.assertTrue(snap["lost"])
        self.assertEqual(snap["remainingMs"], 0)
