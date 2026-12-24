'use strict'

;(function () {
  const $ = (s) => document.querySelector(s)
  const paths = {
    palette: 'M12 2a10 10 0 1 0 0 20h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4a6 6 0 0 0 6-6A10 10 0 0 0 12 2Z',
    bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
    book: 'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    star: 'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
    cup: 'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 2v6m-5 1h10',
    gear: 'M10 2h4l.6 2.6 2 .9 2.3-1.3 2.8 4-2 1.8v3.6l2 1.9-2.8 4-2.6-1.2-1.9.8L14 22h-4l-.6-2.9-2-.8-2.4 1.2-2.7-4 2-2V10l-2-1.8 2.7-4 2.4 1.3 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    image: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z M4 16l5-5 4 4 3-3 5 5',
    time: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0 M12 7v5l3 2',
    piece: 'M4 8h5a2.5 2.5 0 1 1 5 0h5v5a2.5 2.5 0 1 1 0 5v3H4v-5a2.5 2.5 0 1 0 0-5V8Z',
    moves: 'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
    reset: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
    eye: 'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
    pause: 'M7 5h3v14H7z M15 5h3v14h-3z',
    play: 'M7 4l13 8-13 8V4Z',
    chevLeft: 'M15 18l-6-6 6-6',
    chevRight: 'M9 18l6-6-6-6',
    close: 'M6 6l12 12M18 6 6 18',
  }

  function icon(name) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      (paths[name] || '') +
      '"/></svg>'
    )
  }

  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  })

  const STORAGE_KEY = 'atelier_piece_v1'
  let store = {
    prefs: {
      music: true,
      sfx: true,
      ghost: true,
      reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      autoPause: true,
      modeId: 'normal',
      timed: false,
      artIndex: 0,
    },
    records: [],
    cleared: {},
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
          store.prefs = { ...store.prefs, ...(parsed.prefs || {}) }
          store.records = Array.isArray(parsed.records) ? parsed.records : []
          store.cleared = parsed.cleared && typeof parsed.cleared === 'object' ? parsed.cleared : {}
        }
      }
    } catch {}
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
    } catch {}
    if (location.protocol.startsWith('http')) {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(store),
      }).catch(() => {})
    }
  }

  async function hydrateFromHost() {
    if (!location.protocol.startsWith('http')) return
    try {
      const res = await fetch('/api/state')
      if (!res.ok) return
      const remote = await res.json()
      if (remote && typeof remote === 'object' && remote.prefs) {
        store.prefs = { ...store.prefs, ...remote.prefs }
        if (Array.isArray(remote.records) && remote.records.length >= store.records.length) {
          store.records = remote.records
        }
        store.cleared = { ...store.cleared, ...(remote.cleared || {}) }
        applyPrefs()
        renderArtDots()
      }
    } catch {}
  }

  loadLocal()

  const PAINTINGS = window.AtelierPaintings.PAINTINGS
  const renderPaintingToCanvas = window.AtelierPaintings.renderPaintingToCanvas
  const cfg = window.__ATELIER_CONFIG__ || window.AtelierEngine.DEFAULT_CONFIG
  const engine = window.AtelierEngine.createEngine(cfg, PAINTINGS)
  const audio = window.AtelierAudio

  const boardCanvas = $('#boardCanvas')
  const dragLayer = $('#dragLayer')
  const fxCanvas = $('#fx')
  const pieceTray = $('#pieceTray')
  const popup = $('#popup')
  const modalContent = $('#content')

  const masterCanvas = document.createElement('canvas')
  masterCanvas.width = 960
  masterCanvas.height = 720

  let state = null
  let pieceSprites = new Map() // id -> {canvas, pad}
  let edgeOnly = false
  let selectedPieceId = null
  let dragging = null // {id, clientX, clientY, moved}
  let particles = []
  let snapFlashes = [] // {piece, until}
  let toastTimer = null
  let rewardTimer = null
  let endHandled = false

  // Draw true Bezier interlocking jigsaw silhouette
  function traceJigsawPath(ctx, x, y, w, h, edges) {
    const tabX = w * 0.22
    const tabY = h * 0.22

    ctx.beginPath()
    ctx.moveTo(x, y)

    // Top edge (left -> right)
    if (edges.top === 0) {
      ctx.lineTo(x + w, y)
    } else {
      const dir = -edges.top * tabY // outward tab goes up (-y)
      ctx.lineTo(x + w * 0.36, y)
      ctx.bezierCurveTo(x + w * 0.34, y + dir * 0.25, x + w * 0.30, y + dir, x + w * 0.5, y + dir)
      ctx.bezierCurveTo(x + w * 0.70, y + dir, x + w * 0.66, y + dir * 0.25, x + w * 0.64, y)
      ctx.lineTo(x + w, y)
    }

    // Right edge (top -> bottom)
    if (edges.right === 0) {
      ctx.lineTo(x + w, y + h)
    } else {
      const dir = edges.right * tabX // outward tab goes right (+x)
      ctx.lineTo(x + w, y + h * 0.36)
      ctx.bezierCurveTo(x + w + dir * 0.25, y + h * 0.34, x + w + dir, y + h * 0.30, x + w + dir, y + h * 0.5)
      ctx.bezierCurveTo(x + w + dir, y + h * 0.70, x + w + dir * 0.25, y + h * 0.66, x + w, y + h * 0.64)
      ctx.lineTo(x + w, y + h)
    }

    // Bottom edge (right -> left)
    if (edges.bottom === 0) {
      ctx.lineTo(x, y + h)
    } else {
      const dir = edges.bottom * tabY // outward tab goes down (+y)
      ctx.lineTo(x + w * 0.64, y + h)
      ctx.bezierCurveTo(x + w * 0.66, y + h + dir * 0.25, x + w * 0.70, y + h + dir, x + w * 0.5, y + h + dir)
      ctx.bezierCurveTo(x + w * 0.30, y + h + dir, x + w * 0.34, y + h + dir * 0.25, x + w * 0.36, y + h)
      ctx.lineTo(x, y + h)
    }

    // Left edge (bottom -> top)
    if (edges.left === 0) {
      ctx.lineTo(x, y)
    } else {
      const dir = -edges.left * tabX // outward tab goes left (-x)
      ctx.lineTo(x, y + h * 0.64)
      ctx.bezierCurveTo(x + dir * 0.25, y + h * 0.66, x + dir, y + h * 0.70, x + dir, y + h * 0.5)
      ctx.bezierCurveTo(x + dir, y + h * 0.30, x + dir * 0.25, y + h * 0.34, x, y + h * 0.36)
      ctx.lineTo(x, y)
    }

    ctx.closePath()
  }

  function buildPieceSprites() {
    pieceSprites.clear()
    const pad = Math.ceil(Math.max(state.pieceW, state.pieceH) * 0.3)
    for (const p of state.pieces) {
      const c = document.createElement('canvas')
      c.width = Math.ceil(p.w + pad * 2)
      c.height = Math.ceil(p.h + pad * 2)
      const ctx = c.getContext('2d')
      ctx.save()
      traceJigsawPath(ctx, pad, pad, p.w, p.h, p)
      ctx.clip()
      ctx.drawImage(masterCanvas, p.x - pad, p.y - pad, p.w + pad * 2, p.h + pad * 2, 0, 0, c.width, c.height)
      ctx.restore()

      // Tactile bevel stroke
      ctx.save()
      traceJigsawPath(ctx, pad, pad, p.w, p.h, p)
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.55)'
      ctx.lineWidth = 2.5
      ctx.stroke()
      ctx.strokeStyle = 'rgba(36, 27, 21, 0.35)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.restore()

      pieceSprites.set(p.id, { canvas: c, pad })
    }
  }

  function fmtTime(ms) {
    const s = Math.max(0, Math.floor(ms / 1000))
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')
  }

  function toast(msg) {
    clearTimeout(toastTimer)
    const el = $('#message')
    el.textContent = msg
    el.style.display = 'block'
    toastTimer = setTimeout(() => (el.style.display = 'none'), 2400)
  }

  function showReward(msg) {
    clearTimeout(rewardTimer)
    const el = $('#reward')
    el.textContent = msg
    el.style.display = 'block'
    rewardTimer = setTimeout(() => (el.style.display = 'none'), 1700)
  }

  function applyPrefs() {
    document.body.classList.toggle('reduced', !!store.prefs.reduced)
    audio.setMusic(store.prefs.music)
    audio.setSfx(store.prefs.sfx)
    $('#ghostBtn').setAttribute('aria-pressed', String(!!store.prefs.ghost))
  }

  function buildModeTabs() {
    const el = $('#modes')
    el.replaceChildren()
    for (const m of cfg.modes) {
      const b = document.createElement('button')
      b.textContent = m.label
      b.title = `${m.cols} × ${m.rows} (${m.cols * m.rows}조각)`
      b.dataset.mode = m.id
      b.onclick = () => {
        audio.unlock()
        audio.click()
        store.prefs.modeId = m.id
        saveStore()
        setupGame()
      }
      el.append(b)
    }
  }

  function renderArtDots() {
    const wrap = $('#artDots')
    wrap.replaceChildren()
    PAINTINGS.forEach((art, idx) => {
      const dot = document.createElement('span')
      if (state && state.artIndex === idx) dot.classList.add('active')
      else if (store.cleared[art.id]) dot.classList.add('cleared')
      dot.title = art.title
      dot.onclick = () => {
        audio.unlock()
        audio.click()
        store.prefs.artIndex = idx
        saveStore()
        setupGame()
      }
      wrap.append(dot)
    })
  }

  function renderTray() {
    pieceTray.replaceChildren()
    if (!state) return
    const unplaced = state.trayOrder
      .map((id) => state.pieces[id])
      .filter((p) => !p.placed && (!edgeOnly || p.isEdge))

    $('#trayCount').textContent = String(state.totalPieces - state.placedCount)

    for (const p of unplaced) {
      const card = document.createElement('div')
      card.className = 'tray-piece'
      if (selectedPieceId === p.id) card.classList.add('selected')
      if (state.hintPieceId === p.id && Date.now() < state.hintUntil) card.classList.add('hinted')
      card.dataset.id = String(p.id)

      const sprite = pieceSprites.get(p.id)
      if (sprite) {
        const thumb = document.createElement('canvas')
        thumb.width = sprite.canvas.width
        thumb.height = sprite.canvas.height
        thumb.getContext('2d').drawImage(sprite.canvas, 0, 0)
        card.append(thumb)
      }

      card.addEventListener('pointerdown', (ev) => {
        if (!state.started || state.paused || state.won || state.lost) return
        audio.unlock()
        audio.pickup()
        selectedPieceId = p.id
        dragging = {
          id: p.id,
          startX: ev.clientX,
          startY: ev.clientY,
          clientX: ev.clientX,
          clientY: ev.clientY,
          moved: false,
        }
        renderTray()
      })

      pieceTray.append(card)
    }
  }

  function setupGame() {
    endHandled = false
    selectedPieceId = null
    dragging = null
    snapFlashes = []
    state = engine.newGame({
      artIndex: store.prefs.artIndex,
      modeId: store.prefs.modeId,
      timed: store.prefs.timed,
      now: Date.now(),
    })

    const art = PAINTINGS[state.artIndex]
    renderPaintingToCanvas(masterCanvas, art)
    buildPieceSprites()

    $('#artNumber').textContent = `CANVAS ${String(state.artIndex + 1).padStart(2, '0')} / ${String(PAINTINGS.length).padStart(2, '0')}`
    $('#artTitle').textContent = art.title
    $('#artDesc').textContent = art.desc
    $('#overlayArtTitle').textContent = art.title
    $('#overlayMeta').textContent =
      `${state.modeLabel} · ${state.cols} × ${state.rows} (${state.totalPieces}조각) · 힌트 ${state.hintsLeft}회` +
      (state.timed ? ` · ${Math.round(state.limitMs / 1000)}초` : '')

    $('#classic').setAttribute('aria-pressed', String(!state.timed))
    $('#rush').setAttribute('aria-pressed', String(state.timed))
    document.querySelectorAll('#modes button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.mode === state.modeId))
    })

    $('#startOverlay').classList.remove('hidden')
    $('#pauseOverlay').classList.add('hidden')
    $('#guide').textContent = '난이도를 고르고 퍼즐 시작을 눌러 주세요.'
    renderArtDots()
    renderTray()
    syncHUD()
    drawBoard()
  }

  function startGame() {
    audio.unlock()
    audio.click()
    state = engine.start(Date.now())
    $('#startOverlay').classList.add('hidden')
    $('#pauseOverlay').classList.add('hidden')
    $('#guide').textContent = '트레이의 조각을 보드로 드래그하거나, 선택한 뒤 알맞은 칸을 클릭하세요.'
    audio.setPaused(false)
    syncHUD()
  }

  function syncHUD() {
    if (!state) return
    $('#score').textContent = String(state.score)
    $('#chain').textContent = `콤보 ×${state.combo}`
    $('#placedCount').textContent = `${state.placedCount} / ${state.totalPieces}`
    $('#movesCount').textContent = String(state.moves)
    $('#hintsLeft').textContent = String(state.hintsLeft)
    $('#hintBtn').disabled = !state.started || state.paused || state.won || state.lost || state.hintsLeft <= 0
    $('#pauseBtn').disabled = !state.started || state.won || state.lost

    const displayMs = state.timed ? Math.ceil(state.remainingMs / 1000) * 1000 : state.elapsedMs
    $('#clock').textContent = fmtTime(displayMs)

    const urgent = state.timed && state.started && !state.paused && !state.won && !state.lost && state.remainingMs <= 20000
    document.body.classList.toggle('urgent', urgent)

    const pct = state.timed
      ? (state.remainingMs / Math.max(1, state.limitMs)) * 100
      : (state.placedCount / Math.max(1, state.totalPieces)) * 100
    $('#fill').style.width = `${Math.max(0, Math.min(100, pct))}%`
  }

  function spawnParticles(clientX, clientY, color = '#d89b3c', count = 20) {
    if (store.prefs.reduced) return
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4
      const spd = 2 + Math.random() * 4.5
      particles.push({
        x: clientX,
        y: clientY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.5,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 1,
      })
    }
  }

  function attemptPlace(pieceId, clientX, clientY) {
    const rect = boardCanvas.getBoundingClientRect()
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return false
    }
    const bx = ((clientX - rect.left) / rect.width) * 960
    const by = ((clientY - rect.top) / rect.height) * 720
    const res = engine.tryPlace(pieceId, bx, by, Date.now())
    state = res.state
    if (res.ignored) return false

    if (res.placed) {
      audio.snap(state.combo)
      selectedPieceId = null
      snapFlashes.push({ piece: res.piece, until: performance.now() + 550 })
      const sx = rect.left + (res.piece.cx / 960) * rect.width
      const sy = rect.top + (res.piece.cy / 720) * rect.height
      spawnParticles(sx, sy, '#d89b3c', 22)
      const bonusText = res.bonusSec ? ` · +${res.bonusSec}초` : ''
      showReward(`+${res.points}점! 콤보 ×${state.combo}${bonusText}`)
      $('#guide').textContent = `완벽하게 맞았습니다! (${state.placedCount}/${state.totalPieces})`
      renderTray()
      syncHUD()
      if (res.won) handleGameEnd(true)
      return true
    } else {
      audio.miss()
      toast('조금 다른 위치예요. 주변 색감과 테두리 모양을 확인해 보세요.')
      syncHUD()
      return false
    }
  }

  function handleGameEnd(won) {
    if (endHandled) return
    endHandled = true
    if (won) {
      audio.win()
      const art = PAINTINGS[state.artIndex]
      const prev = store.cleared[art.id] || { stars: 0, bestScore: 0 }
      store.cleared[art.id] = {
        stars: Math.max(prev.stars, state.stars),
        bestScore: Math.max(prev.bestScore, state.score),
      }
      store.records = window.AtelierEngine.rankRecords(store.records, {
        artTitle: art.title,
        modeId: state.modeId,
        modeLabel: state.modeLabel,
        timed: state.timed,
        score: state.score,
        elapsedMs: state.elapsedMs,
        moves: state.moves,
        date: new Date().toISOString().slice(0, 10),
      })
      saveStore()
      renderArtDots()
      openResultModal(true)
    } else {
      audio.lose()
      openResultModal(false)
    }
  }

  function drawBoard() {
    const ctx = boardCanvas.getContext('2d')
    ctx.clearRect(0, 0, 960, 720)
    if (!state) return

    // Warm linen board base
    ctx.fillStyle = '#efe5d4'
    ctx.fillRect(0, 0, 960, 720)

    // Ghost reference preview (or full painting before game starts / when won)
    if (!state.started || state.won) {
      ctx.save()
      ctx.globalAlpha = state.won ? 1 : 0.88
      ctx.drawImage(masterCanvas, 0, 0)
      ctx.restore()
    } else if (store.prefs.ghost) {
      ctx.save()
      ctx.globalAlpha = 0.22
      ctx.drawImage(masterCanvas, 0, 0)
      ctx.restore()
    }

    // Subtle interlocking slot outlines for unplaced pieces
    if (state.started && !state.won) {
      ctx.save()
      ctx.strokeStyle = 'rgba(29, 81, 133, 0.16)'
      ctx.lineWidth = 1.5
      for (const p of state.pieces) {
        if (p.placed) continue
        traceJigsawPath(ctx, p.x, p.y, p.w, p.h, p)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Draw placed interlocking pieces
    for (const p of state.pieces) {
      if (!p.placed) continue
      const sprite = pieceSprites.get(p.id)
      if (!sprite) continue
      ctx.drawImage(sprite.canvas, p.x - sprite.pad, p.y - sprite.pad)
    }

    // Snap flash glow
    const now = performance.now()
    snapFlashes = snapFlashes.filter((f) => f.until > now)
    for (const f of snapFlashes) {
      const a = (f.until - now) / 550
      ctx.save()
      traceJigsawPath(ctx, f.piece.x, f.piece.y, f.piece.w, f.piece.h, f.piece)
      ctx.strokeStyle = `rgba(216, 155, 60, ${a})`
      ctx.lineWidth = 7
      ctx.stroke()
      ctx.restore()
    }

    // Active Hint target highlight
    if (state.started && !state.paused && state.hintPieceId !== null && Date.now() < state.hintUntil) {
      const hp = state.pieces[state.hintPieceId]
      if (hp && !hp.placed) {
        const pulse = 0.45 + 0.55 * Math.sin(now / 150)
        ctx.save()
        traceJigsawPath(ctx, hp.x, hp.y, hp.w, hp.h, hp)
        ctx.fillStyle = `rgba(216, 155, 60, ${0.18 + pulse * 0.16})`
        ctx.fill()
        ctx.strokeStyle = `rgba(201, 90, 56, ${0.65 + pulse * 0.35})`
        ctx.lineWidth = 5
        ctx.stroke()
        ctx.restore()
      }
    }
  }

  function drawDragLayer() {
    const ctx = dragLayer.getContext('2d')
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    if (!dragging || !dragging.moved) return
    const sprite = pieceSprites.get(dragging.id)
    if (!sprite) return

    const rect = boardCanvas.getBoundingClientRect()
    const scale = rect.width / 960
    const drawW = sprite.canvas.width * scale
    const drawH = sprite.canvas.height * scale

    ctx.save()
    ctx.shadowColor = 'rgba(24, 18, 12, 0.38)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 12
    ctx.drawImage(sprite.canvas, dragging.clientX - drawW / 2, dragging.clientY - drawH / 2, drawW, drawH)
    ctx.restore()
  }

  // Global pointer drag handlers
  window.addEventListener('pointermove', (ev) => {
    if (!dragging) return
    dragging.clientX = ev.clientX
    dragging.clientY = ev.clientY
    if (!dragging.moved && Math.hypot(ev.clientX - dragging.startX, ev.clientY - dragging.startY) > 6) {
      dragging.moved = true
    }
  })

  window.addEventListener('pointerup', (ev) => {
    if (!dragging) return
    const active = dragging
    dragging = null
    if (active.moved) {
      attemptPlace(active.id, ev.clientX, ev.clientY)
    }
  })

  // Click-to-place comfort when a piece is selected in the tray
  boardCanvas.addEventListener('click', (ev) => {
    if (!state || !state.started || state.paused || state.won || state.lost) return
    if (selectedPieceId === null) {
      toast('먼저 아래 트레이에서 조각을 선택하거나 드래그하세요.')
      return
    }
    attemptPlace(selectedPieceId, ev.clientX, ev.clientY)
  })

  // Modals
  function openModal(title, bodyHtml, onReady) {
    modalContent.innerHTML = `<div class="modal-head"><h2>${title}</h2><button class="close-btn" id="closeModalBtn" aria-label="닫기">${icon('close')}</button></div>${bodyHtml}`
    $('#closeModalBtn').onclick = () => popup.close()
    if (onReady) onReady()
    if (!popup.open) popup.showModal()
  }

  function openResultModal(won) {
    const art = PAINTINGS[state.artIndex]
    const starStr = won ? '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars) : '☆☆☆'
    const title = won ? '지중해 작품이 완성되었습니다!' : '시간이 종료되었습니다'
    openModal(
      title,
      `<div class="result-summary">
        <div class="result-stars">${starStr}</div>
        <p style="margin:0;color:var(--muted)">${art.title} · ${state.modeLabel} (${state.cols}×${state.rows})</p>
        <div class="result-grid">
          <div class="result-box"><span>최종 점수</span><b>${state.score}</b></div>
          <div class="result-box"><span>소요 시간</span><b>${fmtTime(state.elapsedMs)}</b></div>
          <div class="result-box"><span>시도 횟수</span><b>${state.moves}</b></div>
        </div>
        <div class="overlay-actions">
          <button id="resNext" class="primary-cta">${won ? '다음 작품으로' : '다시 도전'}</button>
          <button id="resReplay" class="ghost-btn">이 작품 다시하기</button>
        </div>
      </div>`,
      () => {
        $('#resNext').onclick = () => {
          popup.close()
          if (won) {
            store.prefs.artIndex = (state.artIndex + 1) % PAINTINGS.length
            saveStore()
          }
          setupGame()
          startGame()
        }
        $('#resReplay').onclick = () => {
          popup.close()
          setupGame()
          startGame()
        }
      },
    )
  }

  function openGallery() {
    audio.click()
    const count = Object.keys(store.cleared).length
    const items = PAINTINGS.map((art, idx) => {
      const rec = store.cleared[art.id]
      const stars = rec ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '미완성'
      return `<div class="gallery-item ${rec ? '' : 'locked'}" data-idx="${idx}">
        <canvas width="960" height="720" id="artgal_${idx}"></canvas>
        <div class="gallery-meta"><strong>${idx + 1}. ${art.title}</strong><span>${stars}${rec ? ' · ' + rec.bestScore + '점' : ''}</span></div>
      </div>`
    }).join('')
    openModal(`아틀리에 화랑 (${count} / ${PAINTINGS.length})`, `<div class="gallery-grid">${items}</div>`, () => {
      PAINTINGS.forEach((art, idx) => {
        const c = $(`#artgal_${idx}`)
        if (c) renderPaintingToCanvas(c, art)
      })
      modalContent.querySelectorAll('.gallery-item').forEach((el) => {
        el.onclick = () => {
          store.prefs.artIndex = Number(el.dataset.idx)
          saveStore()
          popup.close()
          setupGame()
        }
      })
    })
  }

  function openRecords() {
    audio.click()
    const rows = store.records.length
      ? store.records
          .slice(0, 15)
          .map(
            (r, i) =>
              `<tr><td>${i + 1}</td><td>${r.artTitle}</td><td>${r.modeLabel} · ${r.timed ? '시간' : '클래식'}</td><td><strong>${r.score}</strong></td><td>${fmtTime(r.elapsedMs)}</td><td>${r.moves}회</td></tr>`,
          )
          .join('')
      : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:26px">아직 기록이 없습니다. 첫 작품을 완성해 보세요!</td></tr>`
    openModal(
      '최고 기록',
      `<table class="records-table"><thead><tr><th>#</th><th>작품</th><th>모드</th><th>점수</th><th>시간</th><th>시도</th></tr></thead><tbody>${rows}</tbody></table>`,
    )
  }

  function openSettings() {
    audio.click()
    openModal(
      '환경 설정',
      `<div>
        <div class="setting-row"><label><strong>배경 음악</strong><small>지중해 어쿠스틱 앰비언트 배경음</small></label><input type="checkbox" id="optMusic" ${store.prefs.music ? 'checked' : ''}></div>
        <div class="setting-row"><label><strong>효과음</strong><small>조각 집기, 스냅, 힌트 효과음</small></label><input type="checkbox" id="optSfx" ${store.prefs.sfx ? 'checked' : ''}></div>
        <div class="setting-row"><label><strong>밑그림 보기</strong><small>보드 위에 은은한 참고 그림 표시</small></label><input type="checkbox" id="optGhost" ${store.prefs.ghost ? 'checked' : ''}></div>
        <div class="setting-row"><label><strong>자동 일시정지</strong><small>창을 벗어나면 자동으로 일시정지</small></label><input type="checkbox" id="optAutoPause" ${store.prefs.autoPause ? 'checked' : ''}></div>
        <div class="setting-row"><label><strong>모션 줄이기</strong><small>파티클 효과 최소화</small></label><input type="checkbox" id="optReduced" ${store.prefs.reduced ? 'checked' : ''}></div>
      </div>`,
      () => {
        $('#optMusic').onchange = (e) => {
          store.prefs.music = e.target.checked
          applyPrefs()
          saveStore()
        }
        $('#optSfx').onchange = (e) => {
          store.prefs.sfx = e.target.checked
          applyPrefs()
          saveStore()
        }
        $('#optGhost').onchange = (e) => {
          store.prefs.ghost = e.target.checked
          applyPrefs()
          saveStore()
        }
        $('#optAutoPause').onchange = (e) => {
          store.prefs.autoPause = e.target.checked
          saveStore()
        }
        $('#optReduced').onchange = (e) => {
          store.prefs.reduced = e.target.checked
          applyPrefs()
          saveStore()
        }
      },
    )
  }

  // Controls
  $('#startBtn').onclick = startGame
  $('#resumeBtn').onclick = () => {
    audio.click()
    state = engine.togglePause(false, Date.now())
    $('#pauseOverlay').classList.add('hidden')
    audio.setPaused(false)
    syncHUD()
  }
  $('#restartFromPause').onclick = () => {
    audio.click()
    setupGame()
    startGame()
  }
  $('#resetBtn').onclick = () => {
    audio.unlock()
    audio.click()
    setupGame()
    startGame()
  }
  $('#hintBtn').onclick = () => {
    audio.unlock()
    const res = engine.useHint(Date.now())
    state = res.state
    if (res.ok) {
      audio.hint()
      selectedPieceId = res.piece.id
      edgeOnly = false
      $('#edgeFilterBtn').setAttribute('aria-pressed', 'false')
      renderTray()
      toast('강조된 조각을 보드의 빛나는 위치에 맞춰 보세요!')
      syncHUD()
    }
  }
  $('#pauseBtn').onclick = () => {
    if (!state || !state.started || state.won || state.lost) return
    audio.click()
    state = engine.togglePause(undefined, Date.now())
    $('#pauseOverlay').classList.toggle('hidden', !state.paused)
    audio.setPaused(state.paused)
    syncHUD()
  }
  $('#classic').onclick = () => {
    audio.unlock()
    audio.click()
    store.prefs.timed = false
    saveStore()
    setupGame()
  }
  $('#rush').onclick = () => {
    audio.unlock()
    audio.click()
    store.prefs.timed = true
    saveStore()
    setupGame()
  }
  $('#prevArt').onclick = () => {
    audio.unlock()
    audio.click()
    store.prefs.artIndex = (store.prefs.artIndex - 1 + PAINTINGS.length) % PAINTINGS.length
    saveStore()
    setupGame()
  }
  $('#nextArt').onclick = () => {
    audio.unlock()
    audio.click()
    store.prefs.artIndex = (store.prefs.artIndex + 1) % PAINTINGS.length
    saveStore()
    setupGame()
  }
  $('#ghostBtn').onclick = () => {
    audio.click()
    store.prefs.ghost = !store.prefs.ghost
    applyPrefs()
    saveStore()
  }
  $('#edgeFilterBtn').onclick = () => {
    audio.click()
    edgeOnly = !edgeOnly
    $('#edgeFilterBtn').setAttribute('aria-pressed', String(edgeOnly))
    renderTray()
  }
  $('#shuffleTrayBtn').onclick = () => {
    if (!state) return
    audio.click()
    state = engine.shuffleTray(Date.now())
    renderTray()
  }
  $('#galleryBtn').onclick = openGallery
  $('#recordsBtn').onclick = openRecords
  $('#settingsBtn').onclick = openSettings

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (popup.open) popup.close()
      else $('#pauseBtn').click()
    } else if (!popup.open && (e.key === 'h' || e.key === 'H')) {
      $('#hintBtn').click()
    } else if (!popup.open && (e.key === 'g' || e.key === 'G')) {
      $('#ghostBtn').click()
    } else if (!popup.open && (e.key === 'e' || e.key === 'E')) {
      $('#edgeFilterBtn').click()
    }
  })

  window.addEventListener('blur', () => {
    if (store.prefs.autoPause && state && state.started && !state.paused && !state.won && !state.lost) {
      state = engine.togglePause(true, Date.now())
      $('#pauseOverlay').classList.remove('hidden')
      audio.setPaused(true)
      syncHUD()
    }
  })

  function resizeLayers() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    for (const c of [dragLayer, fxCanvas]) {
      c.width = Math.floor(window.innerWidth * dpr)
      c.height = Math.floor(window.innerHeight * dpr)
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0)
    }
  }
  window.addEventListener('resize', resizeLayers)
  resizeLayers()

  function loop() {
    if (state && state.started && !state.paused && !state.won && !state.lost) {
      state = engine.tick(Date.now())
      syncHUD()
      if (state.lost) handleGameEnd(false)
    }
    drawBoard()
    drawDragLayer()

    const fctx = fxCanvas.getContext('2d')
    fctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
    particles = particles.filter((p) => p.life > 0.02)
    for (const p of particles) {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.16
      p.life *= 0.94
      fctx.globalAlpha = p.life
      fctx.fillStyle = p.color
      fctx.beginPath()
      fctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      fctx.fill()
    }
    fctx.globalAlpha = 1

    requestAnimationFrame(loop)
  }

  buildModeTabs()
  applyPrefs()
  setupGame()
  hydrateFromHost()
  requestAnimationFrame(loop)
})()
