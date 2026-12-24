'use strict'

function localGame(config, paintings) {
  const KEY = 'atelier_piece_v1'
  const BOARD_W = 960
  const BOARD_H = 720
  let store = {
    prefs: {
      music: true,
      sfx: true,
      ghost: true,
      reduced: false,
      autoPause: true,
      modeId: config.defaultMode || 'normal',
      timed: false,
      artIndex: 0,
    },
    records: [],
    cleared: {},
  }
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const p = JSON.parse(raw)
      if (p && typeof p === 'object') {
        store.prefs = { ...store.prefs, ...(p.prefs || {}) }
        store.records = Array.isArray(p.records) ? p.records : []
        store.cleared = p.cleared && typeof p.cleared === 'object' ? p.cleared : {}
      }
    }
  } catch {}

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(store))
    } catch {}
  }

  function rank(rec, artId, stars) {
    const list = [rec, ...store.records].sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score
      return a.elapsedMs - b.elapsedMs
    })
    const counts = {}
    store.records = list.filter((x) => {
      const k = `${x.modeId}:${x.timed ? 'rush' : 'classic'}`
      counts[k] = (counts[k] || 0) + 1
      return counts[k] <= 10
    })
    const prev = store.cleared[artId] || { stars: 0, bestScore: 0 }
    store.cleared[artId] = {
      stars: Math.max(prev.stars, stars),
      bestScore: Math.max(prev.bestScore, rec.score),
    }
    persist()
  }

  function mulberry32(seed) {
    let a = seed >>> 0
    return function () {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function generatePieces(cols, rows, seed) {
    const rnd = mulberry32(seed)
    const pieceW = BOARD_W / cols
    const pieceH = BOARD_H / rows
    const hE = Array.from({ length: rows + 1 }, () => Array(cols).fill(0))
    const vE = Array.from({ length: rows }, () => Array(cols + 1).fill(0))
    for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) hE[r][c] = rnd() < 0.5 ? 1 : -1
    for (let r = 0; r < rows; r++) for (let c = 1; c < cols; c++) vE[r][c] = rnd() < 0.5 ? 1 : -1
    const pieces = []
    let id = 0
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pieces.push({
          id: id++,
          row: r,
          col: c,
          x: c * pieceW,
          y: r * pieceH,
          cx: (c + 0.5) * pieceW,
          cy: (r + 0.5) * pieceH,
          w: pieceW,
          h: pieceH,
          top: r === 0 ? 0 : -hE[r][c],
          bottom: r === rows - 1 ? 0 : hE[r + 1][c],
          left: c === 0 ? 0 : -vE[r][c],
          right: c === cols - 1 ? 0 : vE[r][c + 1],
          isEdge: r === 0 || r === rows - 1 || c === 0 || c === cols - 1,
          placed: false,
        })
      }
    }
    const trayOrder = pieces.map((p) => p.id)
    for (let i = trayOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[trayOrder[i], trayOrder[j]] = [trayOrder[j], trayOrder[i]]
    }
    return { pieces, trayOrder, pieceW, pieceH }
  }

  let r = null
  let savedWin = false

  function elapsed(now) {
    if (!r || !r.started || r.startMs === null) return 0
    const stop = r.endMs !== null ? r.endMs : r.pausedMs !== null ? r.pausedMs : now
    return Math.max(0, stop - r.startMs)
  }

  function advance(now) {
    if (!r || !r.started || r.pausedMs !== null || r.won || r.lost) return
    if (r.timed && elapsed(now) >= r.limitMs) {
      r.lost = true
      r.endMs = now
    }
  }

  function stars() {
    if (!r || !r.won) return 0
    const ratio = r.moves > 0 ? r.pieces.length / r.moves : 1
    return ratio >= 0.85 && r.hintsUsed === 0 ? 3 : ratio >= 0.65 ? 2 : 1
  }

  function snap(now, extra = {}) {
    advance(now)
    let el = elapsed(now)
    if (r.timed) el = Math.min(el, r.limitMs)
    const rem = r.timed ? Math.max(0, r.limitMs - el) : 0
    return {
      artIndex: r.artIndex,
      artId: r.art.id,
      artTitle: r.art.title,
      modeId: r.mode.id,
      modeLabel: r.mode.label,
      cols: r.mode.cols,
      rows: r.mode.rows,
      pieceW: r.pieceW,
      pieceH: r.pieceH,
      timed: r.timed,
      started: r.started,
      paused: r.pausedMs !== null,
      won: r.won,
      lost: r.lost,
      pieces: r.pieces.map((p) => ({ ...p })),
      trayOrder: [...r.trayOrder],
      placedCount: r.placedCount,
      totalPieces: r.pieces.length,
      moves: r.moves,
      hintsLeft: r.hintsLeft,
      hintsUsed: r.hintsUsed,
      score: r.score,
      combo: r.combo,
      bestCombo: r.bestCombo,
      elapsedMs: el,
      limitMs: r.limitMs,
      remainingMs: rem,
      stars: stars(),
      hintPieceId: r.hintPieceId,
      hintUntil: r.hintUntil,
      hintActive: r.hintPieceId !== null && now < r.hintUntil,
      finished: false,
      ...extra,
    }
  }

  return function offline(action, extra = {}) {
    const now = typeof extra.now === 'number' ? extra.now : Math.round(performance.now())
    if (action === 'config') return config
    if (action === 'profile') return store
    if (action === 'prefs') {
      if (extra.prefs) {
        store.prefs = { ...store.prefs, ...extra.prefs }
        persist()
      }
      return store
    }
    if (action === 'new') {
      const mode = config.modes.find((m) => m.id === (extra.mode || config.defaultMode)) || config.modes[0]
      const idx = ((extra.artIndex || 0) % paintings.length + paintings.length) % paintings.length
      const art = paintings[idx]
      const seed = typeof extra.seed === 'number' ? extra.seed : (now & 0xffffff) ^ ((idx + 1) * 7919)
      const { pieces, trayOrder, pieceW, pieceH } = generatePieces(mode.cols, mode.rows, seed)
      r = {
        mode,
        artIndex: idx,
        art,
        pieces,
        trayOrder,
        pieceW,
        pieceH,
        timed: !!extra.timed,
        limitMs: mode.seconds * 1000,
        hintsLeft: mode.hints,
        hintsUsed: 0,
        placedCount: 0,
        moves: 0,
        combo: 0,
        bestCombo: 0,
        score: 0,
        started: false,
        won: false,
        lost: false,
        startMs: null,
        endMs: null,
        pausedMs: null,
        hintPieceId: null,
        hintUntil: 0,
      }
      savedWin = false
      return snap(now)
    }
    if (!r) return { error: 'no session' }
    advance(now)
    const ev = {}
    if (action !== 'sync' && !r.won && !r.lost) {
      if (action === 'start') {
        if (!r.started) {
          r.started = true
          r.startMs = now
        }
      } else if (action === 'shuffle') {
        const rnd = mulberry32(typeof extra.seed === 'number' ? extra.seed : now)
        const arr = r.trayOrder.filter((id) => !r.pieces[id].placed)
        for (let i = arr.length - 1; i > 0; i--) {
          const j = Math.floor(rnd() * (i + 1))
          ;[arr[i], arr[j]] = [arr[j], arr[i]]
        }
        r.trayOrder = arr
      } else if (!r.started) {
        ev.ignored = true
      } else if (action === 'resume' && r.pausedMs !== null) {
        const d = now - r.pausedMs
        if (r.startMs !== null) r.startMs += d
        if (r.hintUntil) r.hintUntil += d
        r.pausedMs = null
      } else if (r.pausedMs !== null) {
        if (action === 'place') ev.ignored = true
      } else if (action === 'pause') {
        r.pausedMs = now
      } else if (action === 'hint') {
        const nextId = r.trayOrder.find((id) => !r.pieces[id].placed)
        if (r.hintsLeft > 0 && nextId !== undefined) {
          r.hintsLeft--
          r.hintsUsed++
          r.combo = 0
          r.hintPieceId = nextId
          r.hintUntil = now + 5000
          ev.hintOk = true
          ev.piece = { ...r.pieces[nextId] }
        } else ev.hintOk = false
      } else if (action === 'place') {
        const p = r.pieces[extra.pieceId]
        if (!p || p.placed) {
          ev.ignored = true
        } else {
          r.moves++
          const dist = Math.hypot(Number(extra.x) - p.cx, Number(extra.y) - p.cy)
          if (dist <= Math.min(r.pieceW, r.pieceH) * 0.48) {
            p.placed = true
            r.placedCount++
            r.trayOrder = r.trayOrder.filter((id) => id !== p.id)
            r.combo++
            r.bestCombo = Math.max(r.bestCombo, r.combo)
            const pts = Math.min(300, 100 + (r.combo - 1) * 35)
            r.score += pts
            let bonusSec = 0
            if (r.timed && r.combo >= 2) { bonusSec = 4; r.limitMs += 4000 }
            if (r.hintPieceId === p.id) { r.hintPieceId = null; r.hintUntil = 0 }
            if (r.placedCount >= r.pieces.length) {
              r.won = true
              r.endMs = now
              r.score += Math.round((r.pieces.length / r.moves) * 300)
              if (r.timed) r.score += Math.max(0, Math.floor((r.limitMs - elapsed(now)) / 1000)) * 5
            }
            Object.assign(ev, { placed: true, piece: { ...p }, points: pts, bonusSec })
          } else {
            r.combo = 0
            ev.placed = false
          }
        }
      }
    }
    const out = snap(now, ev)
    if (out.won && !savedWin) {
      savedWin = true
      out.finished = true
      rank(
        {
          artTitle: r.art.title,
          modeId: r.mode.id,
          modeLabel: r.mode.label,
          timed: r.timed,
          score: out.score,
          elapsedMs: out.elapsedMs,
          moves: out.moves,
          date: new Date().toISOString().slice(0, 10),
        },
        r.art.id,
        out.stars,
      )
    }
    return out
  }
}
