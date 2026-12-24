'use strict'

;(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory()
  } else {
    root.AtelierEngine = factory()
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const BOARD_W = 960
  const BOARD_H = 720
  const DEFAULT_CONFIG = {
    defaultMode: 'normal',
    modes: [
      { id: 'easy', label: '쉬움', cols: 4, rows: 3, hints: 3, seconds: 120 },
      { id: 'normal', label: '보통', cols: 5, rows: 4, hints: 2, seconds: 180 },
      { id: 'hard', label: '어려움', cols: 6, rows: 5, hints: 1, seconds: 260 },
    ],
  }

  function mulberry32(seed) {
    let a = seed >>> 0
    return function () {
      a |= 0
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }

  function generatePieces(cols, rows, seed = 1337) {
    const rnd = mulberry32(seed)
    const pieceW = BOARD_W / cols
    const pieceH = BOARD_H / rows
    const hEdges = Array.from({ length: rows + 1 }, () => Array(cols).fill(0))
    const vEdges = Array.from({ length: rows }, () => Array(cols + 1).fill(0))

    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        hEdges[r][c] = rnd() < 0.5 ? 1 : -1
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 1; c < cols; c++) {
        vEdges[r][c] = rnd() < 0.5 ? 1 : -1
      }
    }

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
          // Edge convention: +1 = outward tab, -1 = inward blank, 0 = flat border
          top: r === 0 ? 0 : -hEdges[r][c],
          bottom: r === rows - 1 ? 0 : hEdges[r + 1][c],
          left: c === 0 ? 0 : -vEdges[r][c],
          right: c === cols - 1 ? 0 : vEdges[r][c + 1],
          isEdge: r === 0 || r === rows - 1 || c === 0 || c === cols - 1,
          placed: false,
        })
      }
    }

    // Shuffle tray order
    const trayOrder = pieces.map((p) => p.id)
    for (let i = trayOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[trayOrder[i], trayOrder[j]] = [trayOrder[j], trayOrder[i]]
    }
    return { pieces, trayOrder, pieceW, pieceH }
  }

  function createEngine(config = DEFAULT_CONFIG, paintings = []) {
    const cfg = config && config.modes ? config : DEFAULT_CONFIG
    let state = null

    function getMode(id) {
      return cfg.modes.find((m) => m.id === id) || cfg.modes[0]
    }

    function newGame({ artIndex = 0, modeId = cfg.defaultMode, timed = false, now = Date.now(), seed } = {}) {
      const safeIndex = paintings.length ? ((artIndex % paintings.length) + paintings.length) % paintings.length : 0
      const art = paintings[safeIndex] || { id: 'art-0' }
      const mode = getMode(modeId)
      const actualSeed = typeof seed === 'number' ? seed : (now & 0xffffff) ^ ((safeIndex + 1) * 7919)
      const { pieces, trayOrder, pieceW, pieceH } = generatePieces(mode.cols, mode.rows, actualSeed)

      state = {
        artIndex: safeIndex,
        artId: art.id,
        modeId: mode.id,
        modeLabel: mode.label,
        cols: mode.cols,
        rows: mode.rows,
        pieceW,
        pieceH,
        timed: !!timed,
        started: false,
        paused: false,
        won: false,
        lost: false,
        pieces,
        trayOrder,
        placedCount: 0,
        totalPieces: pieces.length,
        moves: 0,
        hintsLeft: mode.hints,
        hintsUsed: 0,
        score: 0,
        combo: 0,
        bestCombo: 0,
        elapsedMs: 0,
        limitMs: mode.seconds * 1000,
        lastTickAt: now,
        hintPieceId: null,
        hintUntil: 0,
      }
      return snapshot(now)
    }

    function advanceClock(now) {
      if (!state || !state.started || state.paused || state.won || state.lost) {
        if (state) state.lastTickAt = now
        return
      }
      const dt = Math.max(0, now - state.lastTickAt)
      state.elapsedMs += dt
      state.lastTickAt = now
      if (state.timed && state.elapsedMs >= state.limitMs) {
        state.elapsedMs = state.limitMs
        state.lost = true
      }
    }

    function start(now = Date.now()) {
      if (!state) return null
      if (!state.started && !state.won && !state.lost) {
        state.started = true
        state.paused = false
        state.lastTickAt = now
      }
      return snapshot(now)
    }

    function togglePause(force, now = Date.now()) {
      if (!state || !state.started || state.won || state.lost) return snapshot(now)
      advanceClock(now)
      state.paused = typeof force === 'boolean' ? force : !state.paused
      state.lastTickAt = now
      return snapshot(now)
    }

    function shuffleTray(seed = Date.now()) {
      if (!state) return null
      const rnd = mulberry32(seed)
      const arr = state.trayOrder.filter((id) => !state.pieces[id].placed)
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1))
        ;[arr[i], arr[j]] = [arr[j], arr[i]]
      }
      state.trayOrder = arr
      return snapshot(Date.now())
    }

    function tryPlace(pieceId, boardX, boardY, now = Date.now()) {
      if (!state || !state.started || state.paused || state.won || state.lost) {
        return { placed: false, ignored: true, state: snapshot(now) }
      }
      advanceClock(now)
      if (state.lost) return { placed: false, ignored: true, state: snapshot(now) }

      const piece = state.pieces[pieceId]
      if (!piece || piece.placed) {
        return { placed: false, ignored: true, state: snapshot(now) }
      }

      state.moves += 1
      const dist = Math.hypot(boardX - piece.cx, boardY - piece.cy)
      const snapRadius = Math.min(state.pieceW, state.pieceH) * 0.48

      if (dist <= snapRadius) {
        piece.placed = true
        state.placedCount += 1
        state.trayOrder = state.trayOrder.filter((id) => id !== pieceId)
        state.combo += 1
        if (state.combo > state.bestCombo) state.bestCombo = state.combo
        const points = Math.min(300, 100 + (state.combo - 1) * 35)
        state.score += points

        let bonusSec = 0
        if (state.timed && state.combo >= 2) {
          bonusSec = 4
          state.limitMs += bonusSec * 1000
        }
        if (state.hintPieceId === pieceId) {
          state.hintPieceId = null
          state.hintUntil = 0
        }

        if (state.placedCount >= state.totalPieces) {
          state.won = true
          const efficiency = state.moves > 0 ? state.totalPieces / state.moves : 1
          state.score += Math.round(efficiency * 300)
          if (state.timed) {
            const remSec = Math.max(0, Math.floor((state.limitMs - state.elapsedMs) / 1000))
            state.score += remSec * 5
          }
        }
        return {
          placed: true,
          piece: { ...piece },
          points,
          bonusSec,
          won: state.won,
          state: snapshot(now),
        }
      } else {
        state.combo = 0
        return { placed: false, state: snapshot(now) }
      }
    }

    function useHint(now = Date.now()) {
      if (!state || !state.started || state.paused || state.won || state.lost) {
        return { ok: false, state: snapshot(now) }
      }
      advanceClock(now)
      if (state.lost || state.hintsLeft <= 0) return { ok: false, state: snapshot(now) }
      const nextId = state.trayOrder.find((id) => !state.pieces[id].placed)
      if (nextId === undefined) return { ok: false, state: snapshot(now) }
      state.hintsLeft -= 1
      state.hintsUsed += 1
      state.combo = 0
      state.hintPieceId = nextId
      state.hintUntil = now + 5000
      return { ok: true, piece: { ...state.pieces[nextId] }, state: snapshot(now) }
    }

    function tick(now = Date.now()) {
      advanceClock(now)
      return snapshot(now)
    }

    function stars() {
      if (!state || !state.won) return 0
      const ratio = state.moves > 0 ? state.totalPieces / state.moves : 1
      if (ratio >= 0.85 && state.hintsUsed === 0) return 3
      if (ratio >= 0.65) return 2
      return 1
    }

    function snapshot(now = Date.now()) {
      if (!state) return null
      const remainingMs = state.timed ? Math.max(0, state.limitMs - state.elapsedMs) : 0
      return {
        ...state,
        pieces: state.pieces.map((p) => ({ ...p })),
        trayOrder: [...state.trayOrder],
        remainingMs,
        stars: stars(),
        hintActive: state.hintPieceId !== null && now < state.hintUntil,
      }
    }

    return {
      config: cfg,
      newGame,
      start,
      togglePause,
      shuffleTray,
      tryPlace,
      useHint,
      tick,
      snapshot,
    }
  }

  function rankRecords(records, nextRecord) {
    const list = nextRecord ? [nextRecord, ...records] : [...records]
    list.sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score
      return a.elapsedMs - b.elapsedMs
    })
    const counts = {}
    const out = []
    for (const r of list) {
      const key = `${r.modeId}:${r.timed ? 'rush' : 'classic'}`
      counts[key] = (counts[key] || 0) + 1
      if (counts[key] <= 10) out.push(r)
    }
    return out
  }

  return { BOARD_W, BOARD_H, DEFAULT_CONFIG, generatePieces, createEngine, rankRecords }
})
