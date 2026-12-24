const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

const html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'AtelierPiece.html'), 'utf8')
const m = html.match(/const offline = localGame\((\{.*?\}), (\[.*?\])\);/s)
assert.ok(m, 'offline bundle script not found')

const store = {}
const sandbox = {
  performance: { now: () => 1000 },
  localStorage: {
    getItem: (k) => store[k] || null,
    setItem: (k, v) => { store[k] = String(v) },
  },
}
const offline = vm.runInNewContext(
  html.match(/function localGame\([\s\S]*?\n\}\n/)[0] + `\nlocalGame(${m[1]}, ${m[2]});`,
  sandbox,
)

const cfg = offline('config')
assert.equal(cfg.modes.length, 3)

let st = offline('new', { artIndex: 0, mode: 'easy', timed: false, seed: 99, now: 100 })
assert.equal(st.totalPieces, 12)
assert.equal(offline('place', { pieceId: 0, x: st.pieces[0].cx, y: st.pieces[0].cy, now: 200 }).ignored, true)

st = offline('start', { now: 1000 })
assert.equal(st.started, true)

const miss = offline('place', { pieceId: 0, x: 900, y: 700, now: 1500 })
assert.equal(miss.placed, false)

for (let i = 0; i < st.pieces.length; i++) {
  const p = st.pieces[i]
  const res = offline('place', { pieceId: p.id, x: p.cx + 10, y: p.cy - 8, now: 2000 + i * 500 })
  assert.equal(res.placed, true)
  if (i === st.pieces.length - 1) {
    assert.equal(res.won, true)
    assert.equal(res.finished, true)
  }
}

const prof = offline('profile')
assert.equal(prof.records.length, 1)
assert.equal(prof.cleared.santorini.stars, 3)
console.log('AtelierPiece offline.cjs passed!')
