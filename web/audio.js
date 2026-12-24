'use strict'

window.AtelierAudio = (() => {
  let ctx = null
  let musicEnabled = true
  let sfxEnabled = true
  let bgmTimer = null
  let step = 0
  let paused = false

  // Warm Mediterranean nylon guitar / marimba arpeggio (Hz)
  const arp = [
    220.0, 277.18, 329.63, 440.0, 329.63, 277.18,
    196.0, 246.94, 293.66, 392.0, 293.66, 246.94,
    174.61, 220.0, 261.63, 349.23, 261.63, 220.0,
    164.81, 207.65, 246.94, 329.63, 246.94, 207.65,
  ]

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }

  function tone(freq, dur, type = 'triangle', vol = 0.07, delay = 0) {
    const c = ensure()
    if (!c) return
    const now = c.currentTime + delay
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.exponentialRampToValueAtTime(vol, now + 0.015)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(g)
    g.connect(c.destination)
    osc.start(now)
    osc.stop(now + dur + 0.04)
  }

  function startBgm() {
    if (bgmTimer || !musicEnabled || paused) return
    bgmTimer = setInterval(() => {
      if (!musicEnabled || paused || document.hidden) return
      const c = ensure()
      if (!c || c.state !== 'running') return
      const f = arp[step % arp.length]
      tone(f, 0.85, 'triangle', 0.028, 0)
      step++
    }, 520)
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer)
      bgmTimer = null
    }
  }

  return {
    unlock() {
      ensure()
      if (musicEnabled && !paused) startBgm()
    },
    setMusic(on) {
      musicEnabled = !!on
      if (musicEnabled && !paused) startBgm()
      else stopBgm()
    },
    setSfx(on) {
      sfxEnabled = !!on
    },
    setPaused(p) {
      paused = !!p
      if (paused) stopBgm()
      else if (musicEnabled) startBgm()
    },
    click() {
      if (!sfxEnabled) return
      tone(420, 0.06, 'sine', 0.06)
    },
    pickup() {
      if (!sfxEnabled) return
      tone(340, 0.08, 'triangle', 0.06)
      tone(460, 0.08, 'sine', 0.04, 0.03)
    },
    snap(combo = 1) {
      if (!sfxEnabled) return
      // Tactile wooden click + warm harmonic chime
      const lift = Math.min(combo - 1, 6) * 35
      tone(240, 0.06, 'square', 0.04, 0)
      tone(523.25 + lift, 0.22, 'triangle', 0.1, 0.02)
      tone(659.25 + lift, 0.28, 'sine', 0.08, 0.08)
    },
    miss() {
      if (!sfxEnabled) return
      tone(190, 0.14, 'triangle', 0.05)
    },
    hint() {
      if (!sfxEnabled) return
      tone(587.33, 0.22, 'sine', 0.08, 0)
      tone(783.99, 0.3, 'triangle', 0.07, 0.09)
    },
    win() {
      if (!sfxEnabled) return
      const notes = [440, 554.37, 659.25, 880]
      notes.forEach((n, i) => tone(n, 0.55, 'triangle', 0.1, i * 0.11))
    },
    lose() {
      if (!sfxEnabled) return
      const notes = [349.23, 329.63, 293.66, 220]
      notes.forEach((n, i) => tone(n, 0.4, 'sine', 0.08, i * 0.12))
    },
  }
})()
