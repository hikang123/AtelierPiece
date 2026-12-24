import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { PAINTINGS } = require('../web/paintings.js')
const { generatePieces, createEngine, rankRecords, DEFAULT_CONFIG } = require('../web/engine.js')

test('all 8 Mediterranean paintings are defined with unique ids', () => {
  assert.equal(PAINTINGS.length, 8)
  const ids = new Set(PAINTINGS.map((p) => p.id))
  assert.equal(ids.size, 8)
})

test('jigsaw piece edges are strictly complementary between every neighbor', () => {
  for (const m of DEFAULT_CONFIG.modes) {
    const { pieces } = generatePieces(m.cols, m.rows, 4242)
    assert.equal(pieces.length, m.cols * m.rows)
    const at = (r, c) => pieces[r * m.cols + c]

    for (let r = 0; r < m.rows; r++) {
      for (let c = 0; c < m.cols; c++) {
        const p = at(r, c)
        if (r === 0) assert.equal(p.top, 0)
        else assert.equal(p.top + at(r - 1, c).bottom, 0)

        if (r === m.rows - 1) assert.equal(p.bottom, 0)
        if (c === 0) assert.equal(p.left, 0)
        else assert.equal(p.left + at(r, c - 1).right, 0)

        if (c === m.cols - 1) assert.equal(p.right, 0)
      }
    }
  }
})

test('classic jigsaw lifecycle: start, wrong drop, magnetic snap, hint, full completion', () => {
  const engine = createEngine(DEFAULT_CONFIG, PAINTINGS)
  let t = 1000
  let s = engine.newGame({ artIndex: 0, modeId: 'easy', timed: false, now: t, seed: 99 })
  assert.equal(s.totalPieces, 12)
  assert.equal(s.started, false)

  // Drop before start ignored
  assert.equal(engine.tryPlace(0, s.pieces[0].cx, s.pieces[0].cy, t).ignored, true)

  s = engine.start(t)
  assert.equal(s.started, true)

  // Wrong location does not place
  t += 500
  const miss = engine.tryPlace(0, 900, 700, t)
  assert.equal(miss.placed, false)
  assert.equal(miss.state.moves, 1)

  // Hint highlights an unplaced piece
  const hint = engine.useHint(t)
  assert.equal(hint.ok, true)
  assert.equal(hint.state.hintsLeft, 2)

  // Place all 12 pieces near their centers (slightly offset within snap radius)
  for (let i = 0; i < 12; i++) {
    t += 800
    const p = s.pieces[i]
    const res = engine.tryPlace(p.id, p.cx + 12, p.cy - 10, t)
    assert.equal(res.placed, true)
    if (i === 11) {
      assert.equal(res.won, true)
      assert.equal(res.state.placedCount, 12)
      assert.ok(res.state.score > 1000)
    }
  }
})

test('time attack awards combo bonus seconds and expires cleanly', () => {
  const engine = createEngine(DEFAULT_CONFIG, PAINTINGS)
  let t = 2000
  let s = engine.newGame({ artIndex: 2, modeId: 'easy', timed: true, now: t, seed: 7 })
  const baseLimit = s.limitMs
  engine.start(t)

  engine.tryPlace(0, s.pieces[0].cx, s.pieces[0].cy, t + 500)
  const second = engine.tryPlace(1, s.pieces[1].cx, s.pieces[1].cy, t + 1000)
  assert.equal(second.bonusSec, 4)
  assert.equal(second.state.limitMs, baseLimit + 4000)

  const expired = engine.tick(t + second.state.limitMs + 2000)
  assert.equal(expired.lost, true)
  assert.equal(expired.remainingMs, 0)
})

test('rankRecords keeps top 10 per mode/variant sorted by score', () => {
  let list = []
  for (let i = 0; i < 14; i++) {
    list = rankRecords(list, {
      artTitle: '산토리니의 푸른 돔',
      modeId: 'normal',
      modeLabel: '보통',
      timed: false,
      score: 800 + i * 40,
      elapsedMs: 45000,
      moves: 21,
      date: '2026-12-24',
    })
  }
  assert.equal(list.length, 10)
  assert.equal(list[0].score, 1320)
})
