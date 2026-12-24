"""Atelier Piece authoritative jigsaw puzzle rules. All times are monotonic milliseconds."""
import json
import math
import sys
import time

BOARD_W = 960
BOARD_H = 720

PAINTINGS = [
    {"id": "santorini", "title": "산토리니의 푸른 돔"},
    {"id": "amalfi", "title": "아말피 레몬 과수원"},
    {"id": "venice", "title": "베네치아 운하의 노을"},
    {"id": "provence", "title": "프로방스 라벤더 언덕"},
    {"id": "porto", "title": "포르투 아줄레주 광장"},
    {"id": "lighthouse", "title": "지중해 등대와 항구"},
    {"id": "olive-cafe", "title": "올리브 테라스 카페"},
    {"id": "tuscany", "title": "토스카나 해바라기 들판"},
]


def mulberry32(seed):
    a = seed & 0xFFFFFFFF

    def rng():
        nonlocal a
        a = (a + 0x6D2B79F5) & 0xFFFFFFFF
        t = ((a ^ (a >> 15)) * (1 | a)) & 0xFFFFFFFF
        t = (t + (((t ^ (t >> 7)) * (61 | t)) & 0xFFFFFFFF)) ^ t
        t &= 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0

    return rng


def generate_pieces(cols, rows, seed=1337):
    rnd = mulberry32(seed)
    piece_w = BOARD_W / cols
    piece_h = BOARD_H / rows
    h_edges = [[0] * cols for _ in range(rows + 1)]
    v_edges = [[0] * (cols + 1) for _ in range(rows)]

    for r in range(1, rows):
        for c in range(cols):
            h_edges[r][c] = 1 if rnd() < 0.5 else -1
    for r in range(rows):
        for c in range(1, cols):
            v_edges[r][c] = 1 if rnd() < 0.5 else -1

    pieces = []
    pid = 0
    for r in range(rows):
        for c in range(cols):
            pieces.append({
                "id": pid,
                "row": r,
                "col": c,
                "x": c * piece_w,
                "y": r * piece_h,
                "cx": (c + 0.5) * piece_w,
                "cy": (r + 0.5) * piece_h,
                "w": piece_w,
                "h": piece_h,
                "top": 0 if r == 0 else -h_edges[r][c],
                "bottom": 0 if r == rows - 1 else h_edges[r + 1][c],
                "left": 0 if c == 0 else -v_edges[r][c],
                "right": 0 if c == cols - 1 else v_edges[r][c + 1],
                "isEdge": r == 0 or r == rows - 1 or c == 0 or c == cols - 1,
                "placed": False,
            })
            pid += 1

    tray_order = [p["id"] for p in pieces]
    for i in range(len(tray_order) - 1, 0, -1):
        j = int(rnd() * (i + 1))
        tray_order[i], tray_order[j] = tray_order[j], tray_order[i]
    return pieces, tray_order, piece_w, piece_h


class Round:
    def __init__(self, config, art_index=0, mode_id=None, timed=False, seed=None):
        self.config = config
        mode_id = mode_id or config["defaultMode"]
        self.mode = next(m for m in config["modes"] if m["id"] == mode_id)
        idx = int(art_index) % len(PAINTINGS)
        self.art_index = idx
        self.art = PAINTINGS[idx]
        actual_seed = int(seed) if seed is not None else ((time.monotonic_ns() // 1_000_000) & 0xFFFFFF) ^ ((idx + 1) * 7919)
        self.pieces, self.tray_order, self.piece_w, self.piece_h = generate_pieces(
            self.mode["cols"], self.mode["rows"], actual_seed
        )
        self.timed = bool(timed)
        self.limit_ms = self.mode.get("seconds", 180) * 1000
        self.hints_left = self.mode["hints"]
        self.hints_used = 0
        self.placed_count = 0
        self.moves = 0
        self.combo = 0
        self.best_combo = 0
        self.score = 0
        self.started = False
        self.won = False
        self.lost = False
        self.start_ms = None
        self.end_ms = None
        self.paused_ms = None
        self.hint_piece_id = None
        self.hint_until = 0
        self.last_event = {}

    def _raw_elapsed(self, now):
        if not self.started or self.start_ms is None:
            return 0
        stop = self.end_ms if self.end_ms is not None else self.paused_ms
        return max(0, (now if stop is None else stop) - self.start_ms)

    def advance(self, now):
        if not self.started or self.paused_ms is not None or self.won or self.lost:
            return
        if self.timed and self._raw_elapsed(now) >= self.limit_ms:
            self.lost = True
            self.end_ms = now

    def act(self, action, now, piece_id=None, x=None, y=None, seed=None):
        self.last_event = {}
        self.advance(now)
        if action == "sync" or self.won or self.lost:
            return
        if action == "start":
            if not self.started:
                self.started = True
                self.start_ms = now
            return
        if action == "shuffle":
            rnd = mulberry32(int(seed if seed is not None else now))
            arr = [pid for pid in self.tray_order if not self.pieces[pid]["placed"]]
            for i in range(len(arr) - 1, 0, -1):
                j = int(rnd() * (i + 1))
                arr[i], arr[j] = arr[j], arr[i]
            self.tray_order = arr
            return
        if not self.started:
            self.last_event = {"ignored": True}
            return
        if action == "resume":
            if self.paused_ms is not None:
                delta = now - self.paused_ms
                if self.start_ms is not None:
                    self.start_ms += delta
                if self.hint_until:
                    self.hint_until += delta
                self.paused_ms = None
            return
        if self.paused_ms is not None:
            self.last_event = {"ignored": True}
            return
        if action == "pause":
            self.paused_ms = now
            return
        if action == "hint":
            if self.hints_left <= 0:
                self.last_event = {"hintOk": False}
                return
            next_id = next((pid for pid in self.tray_order if not self.pieces[pid]["placed"]), None)
            if next_id is None:
                self.last_event = {"hintOk": False}
                return
            self.hints_left -= 1
            self.hints_used += 1
            self.combo = 0
            self.hint_piece_id = next_id
            self.hint_until = now + 5000
            self.last_event = {"hintOk": True, "piece": dict(self.pieces[next_id])}
            return
        if action == "place":
            if piece_id is None or isinstance(piece_id, bool) or x is None or y is None:
                raise ValueError("invalid place parameters")
            pid = int(piece_id)
            if not (0 <= pid < len(self.pieces)):
                raise ValueError("invalid pieceId")
            piece = self.pieces[pid]
            if piece["placed"]:
                self.last_event = {"ignored": True}
                return
            self.moves += 1
            dist = math.hypot(float(x) - piece["cx"], float(y) - piece["cy"])
            snap_r = min(self.piece_w, self.piece_h) * 0.48
            if dist <= snap_r:
                piece["placed"] = True
                self.placed_count += 1
                self.tray_order = [i for i in self.tray_order if i != pid]
                self.combo += 1
                self.best_combo = max(self.best_combo, self.combo)
                pts = min(300, 100 + (self.combo - 1) * 35)
                self.score += pts
                bonus_sec = 0
                if self.timed and self.combo >= 2:
                    bonus_sec = 4
                    self.limit_ms += 4000
                if self.hint_piece_id == pid:
                    self.hint_piece_id = None
                    self.hint_until = 0
                if self.placed_count >= len(self.pieces):
                    self.won = True
                    self.end_ms = now
                    eff = len(self.pieces) / self.moves if self.moves else 1.0
                    self.score += round(eff * 300)
                    if self.timed:
                        rem_sec = max(0, (self.limit_ms - self._raw_elapsed(now)) // 1000)
                        self.score += int(rem_sec * 5)
                self.last_event = {
                    "placed": True,
                    "piece": dict(piece),
                    "points": pts,
                    "bonusSec": bonus_sec,
                }
            else:
                self.combo = 0
                self.last_event = {"placed": False}

    def stars(self):
        if not self.won:
            return 0
        ratio = len(self.pieces) / self.moves if self.moves else 1.0
        if ratio >= 0.85 and self.hints_used == 0:
            return 3
        if ratio >= 0.65:
            return 2
        return 1

    def snapshot(self, now):
        self.advance(now)
        elapsed = self._raw_elapsed(now)
        if self.timed:
            elapsed = min(elapsed, self.limit_ms)
        remaining = max(0, self.limit_ms - elapsed) if self.timed else 0
        return {
            "artIndex": self.art_index,
            "artId": self.art["id"],
            "artTitle": self.art["title"],
            "modeId": self.mode["id"],
            "modeLabel": self.mode["label"],
            "cols": self.mode["cols"],
            "rows": self.mode["rows"],
            "pieceW": self.piece_w,
            "pieceH": self.piece_h,
            "timed": self.timed,
            "started": self.started,
            "paused": self.paused_ms is not None,
            "won": self.won,
            "lost": self.lost,
            "pieces": [dict(p) for p in self.pieces],
            "trayOrder": list(self.tray_order),
            "placedCount": self.placed_count,
            "totalPieces": len(self.pieces),
            "moves": self.moves,
            "hintsLeft": self.hints_left,
            "hintsUsed": self.hints_used,
            "score": self.score,
            "combo": self.combo,
            "bestCombo": self.best_combo,
            "elapsedMs": elapsed,
            "limitMs": self.limit_ms,
            "remainingMs": remaining,
            "stars": self.stars(),
            "hintPieceId": self.hint_piece_id,
            "hintUntil": self.hint_until,
            "hintActive": self.hint_piece_id is not None and now < self.hint_until,
            **self.last_event,
        }


def serve():
    config = json.loads(sys.stdin.readline())
    sessions = {}
    recorded = set()
    for line in sys.stdin:
        try:
            req = json.loads(line)
            sid = req["session"]
            action = req["action"]
            now = time.monotonic_ns() // 1_000_000
            if action == "new":
                if sid not in sessions and len(sessions) >= 64:
                    oldest = next(iter(sessions))
                    sessions.pop(oldest)
                    recorded.discard(oldest)
                sessions[sid] = Round(
                    config,
                    req.get("artIndex", 0),
                    req.get("mode") or config["defaultMode"],
                    bool(req.get("timed", False)),
                    req.get("seed"),
                )
                recorded.discard(sid)
            elif sid not in sessions:
                raise KeyError("unknown session")
            else:
                sessions[sid].act(
                    action,
                    now,
                    req.get("pieceId"),
                    req.get("x"),
                    req.get("y"),
                    req.get("seed"),
                )
            state = sessions[sid].snapshot(now)
            if state["won"] and sid not in recorded:
                recorded.add(sid)
                state["finished"] = True
            else:
                state["finished"] = False
            print(json.dumps(state), flush=True)
        except Exception as err:
            print(json.dumps({"error": str(err)}), flush=True)


if __name__ == "__main__":
    serve()
