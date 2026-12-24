'use strict'

;(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory()
  } else {
    root.AtelierPaintings = factory()
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
  }

  // 1. Santorini Blue Domes
  function drawSantorini(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 420)
    sky.addColorStop(0, '#1e69b5')
    sky.addColorStop(0.55, '#59a6e8')
    sky.addColorStop(1, '#cbe7fb')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 960, 720)

    // Sun & soft clouds
    ctx.fillStyle = '#fff5cc'
    ctx.beginPath()
    ctx.arc(790, 120, 56, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.75)'
    for (const [cx, cy, r] of [[180, 120, 48], [225, 112, 58], [275, 125, 42], [530, 95, 40], [575, 92, 48]]) {
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Aegean Sea
    const sea = ctx.createLinearGradient(0, 390, 0, 720)
    sea.addColorStop(0, '#16589e')
    sea.addColorStop(0.5, '#0e417a')
    sea.addColorStop(1, '#092d57')
    ctx.fillStyle = sea
    ctx.fillRect(0, 390, 960, 330)

    // Sailboat on horizon
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(745, 455)
    ctx.lineTo(745, 375)
    ctx.lineTo(792, 448)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#c95a38'
    ctx.beginPath()
    ctx.moveTo(718, 458)
    ctx.lineTo(798, 458)
    ctx.lineTo(784, 474)
    ctx.lineTo(732, 474)
    ctx.closePath()
    ctx.fill()

    // Volcanic caldera cliff
    ctx.fillStyle = '#5e453b'
    ctx.beginPath()
    ctx.moveTo(0, 420)
    ctx.lineTo(540, 480)
    ctx.lineTo(660, 720)
    ctx.lineTo(0, 720)
    ctx.closePath()
    ctx.fill()

    // Whitewashed Cycladic buildings
    const blocks = [
      [30, 310, 190, 260, '#f7f3eb'],
      [185, 250, 230, 320, '#ffffff'],
      [375, 335, 210, 265, '#f2ece2'],
      [85, 465, 290, 255, '#fbf8f2'],
      [350, 515, 265, 205, '#efe8dc'],
    ]
    for (const [x, y, w, h, col] of blocks) {
      ctx.fillStyle = col
      roundRect(ctx, x, y, w, h, 10)
      ctx.fill()
      ctx.strokeStyle = 'rgba(29, 81, 133, 0.14)'
      ctx.lineWidth = 3
      ctx.stroke()
    }

    // Iconic Cobalt Domes
    for (const [dx, dy, dr] of [[298, 252, 92], [125, 312, 66], [478, 336, 74]]) {
      const dg = ctx.createRadialGradient(dx - dr * 0.25, dy - dr * 0.4, 8, dx, dy, dr)
      dg.addColorStop(0, '#3a8ee0')
      dg.addColorStop(1, '#124680')
      ctx.fillStyle = dg
      ctx.beginPath()
      ctx.arc(dx, dy, dr, Math.PI, 0)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(dx - 4, dy - dr - 24, 8, 26)
      ctx.fillRect(dx - 14, dy - dr - 16, 28, 7)
    }

    // Blue windows & doors
    ctx.fillStyle = '#1b5da3'
    for (const [wx, wy, ww, wh] of [[242, 310, 38, 56], [312, 310, 38, 56], [150, 520, 44, 68], [440, 405, 40, 58], [450, 565, 52, 76]]) {
      roundRect(ctx, wx, wy, ww, wh, 18)
      ctx.fill()
    }

    // Vibrant Magenta Bougainvillea foreground
    const petals = [
      [56, 560, 42], [108, 595, 48], [62, 635, 44], [148, 650, 38],
      [845, 565, 52], [905, 525, 46], [895, 615, 54], [810, 645, 44],
    ]
    for (const [bx, by, br] of petals) {
      ctx.fillStyle = '#2d7a47'
      ctx.beginPath()
      ctx.arc(bx + 12, by + 10, br * 0.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#d9327a'
      ctx.beginPath()
      ctx.arc(bx, by, br * 0.78, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f25ca0'
      ctx.beginPath()
      ctx.arc(bx - 8, by - 8, br * 0.42, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 2. Amalfi Lemon Grove
  function drawAmalfi(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 720)
    bg.addColorStop(0, '#3e8fd4')
    bg.addColorStop(0.45, '#9ed4f5')
    bg.addColorStop(0.46, '#1a68a8')
    bg.addColorStop(1, '#124c80')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 960, 720)

    // Distant coastal cliffs & pastel town
    ctx.fillStyle = '#738c6e'
    ctx.beginPath()
    ctx.moveTo(0, 330)
    ctx.quadraticCurveTo(220, 175, 450, 330)
    ctx.lineTo(0, 330)
    ctx.fill()
    const houses = [[130, 265, 48, 42, '#f5c38a'], [182, 245, 54, 62, '#f29b82'], [240, 270, 52, 40, '#fff2d6'], [298, 258, 44, 52, '#e8a87c']]
    for (const [hx, hy, hw, hh, col] of houses) {
      ctx.fillStyle = col
      ctx.fillRect(hx, hy, hw, hh)
      ctx.fillStyle = '#b54a32'
      ctx.fillRect(hx - 3, hy - 8, hw + 6, 9)
    }

    // Warm Terracotta stone terrace & balustrade
    ctx.fillStyle = '#e8c499'
    ctx.fillRect(0, 520, 960, 200)
    ctx.fillStyle = '#d19e6c'
    ctx.fillRect(0, 505, 960, 22)
    ctx.fillStyle = '#f5e1c3'
    for (let x = 40; x < 960; x += 68) {
      roundRect(ctx, x, 527, 26, 115, 8)
      ctx.fill()
    }

    // Lush overhead lemon pergola branches
    ctx.strokeStyle = '#4a3222'
    ctx.lineWidth = 18
    ctx.beginPath()
    ctx.moveTo(0, 95)
    ctx.quadraticCurveTo(480, 130, 960, 80)
    ctx.stroke()

    const leaves = [
      [110, 120], [190, 145], [290, 115], [390, 155], [490, 125], [590, 150], [700, 118], [810, 145], [885, 110],
      [95, 220], [160, 275], [840, 225], [895, 285],
    ]
    for (const [lx, ly] of leaves) {
      ctx.fillStyle = '#256e3e'
      ctx.beginPath()
      ctx.ellipse(lx - 24, ly, 46, 22, -0.35, 0, Math.PI * 2)
      ctx.ellipse(lx + 24, ly + 8, 46, 22, 0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#3c9956'
      ctx.beginPath()
      ctx.ellipse(lx, ly - 10, 42, 20, 0.1, 0, Math.PI * 2)
      ctx.fill()
    }

    // Bright Amalfi Lemons
    const lemons = [[145, 168, 34], [285, 182, 38], [445, 198, 36], [625, 178, 40], [795, 192, 36], [118, 285, 32], [865, 275, 34]]
    for (const [x, y, r] of lemons) {
      const lg = ctx.createRadialGradient(x - 10, y - 10, 4, x, y, r)
      lg.addColorStop(0, '#fff799')
      lg.addColorStop(0.65, '#f5d22d')
      lg.addColorStop(1, '#cf9d15')
      ctx.fillStyle = lg
      ctx.beginPath()
      ctx.ellipse(x, y, r * 0.84, r * 1.05, 0.15, 0, Math.PI * 2)
      ctx.fill()
    }

    // Ceramic pitcher & basket of lemons on terrace
    ctx.fillStyle = '#1f5c9e'
    ctx.beginPath()
    ctx.ellipse(735, 595, 58, 72, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff5e0'
    ctx.fillRect(682, 582, 106, 24)
    ctx.fillStyle = '#f5d22d'
    ctx.beginPath()
    ctx.arc(735, 594, 10, 0, Math.PI * 2)
    ctx.fill()

    // Wicker bowl left
    ctx.fillStyle = '#b57b45'
    ctx.beginPath()
    ctx.arc(245, 610, 88, 0, Math.PI)
    ctx.closePath()
    ctx.fill()
    for (const [x, y] of [[210, 595], [248, 585], [285, 596], [230, 565], [268, 566]]) {
      ctx.fillStyle = '#f5d22d'
      ctx.beginPath()
      ctx.ellipse(x, y, 26, 20, -0.2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 3. Venice Canal Sunset
  function drawVenice(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 430)
    sky.addColorStop(0, '#3a346e')
    sky.addColorStop(0.45, '#b85358')
    sky.addColorStop(0.85, '#f29e52')
    sky.addColorStop(1, '#ffe08a')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 960, 720)

    // Setting sun
    ctx.fillStyle = '#fff1b8'
    ctx.beginPath()
    ctx.arc(480, 340, 78, 0, Math.PI * 2)
    ctx.fill()

    // Canal water with warm sunset reflection
    const water = ctx.createLinearGradient(0, 430, 0, 720)
    water.addColorStop(0, '#d97a4a')
    water.addColorStop(0.5, '#5b4c7a')
    water.addColorStop(1, '#23284a')
    ctx.fillStyle = water
    ctx.fillRect(0, 430, 960, 290)

    // Shimmering sun reflection
    ctx.fillStyle = 'rgba(255, 232, 150, 0.55)'
    for (let y = 448; y < 700; y += 22) {
      const w = 150 - (y - 448) * 0.28
      roundRect(ctx, 480 - w / 2, y, w, 9, 4)
      ctx.fill()
    }

    // Left & Right Venetian palazzos
    const palazzos = [
      [0, 120, 180, 350, '#d46a4c'],
      [175, 170, 145, 300, '#e8a85a'],
      [645, 165, 150, 305, '#c95c50'],
      [790, 110, 170, 360, '#dfa056'],
    ]
    for (const [x, y, w, h, col] of palazzos) {
      ctx.fillStyle = col
      ctx.fillRect(x, y, w, h)
      ctx.fillStyle = '#fff0c2'
      for (let wy = y + 40; wy < y + h - 60; wy += 68) {
        for (let wx = x + 24; wx < x + w - 34; wx += 52) {
          roundRect(ctx, wx, wy, 28, 42, 14)
          ctx.fill()
        }
      }
    }

    // Arched Stone Bridge (Rialto-inspired)
    ctx.fillStyle = '#e8d8c0'
    ctx.beginPath()
    ctx.moveTo(270, 450)
    ctx.quadraticCurveTo(480, 325, 690, 450)
    ctx.lineTo(690, 405)
    ctx.quadraticCurveTo(480, 280, 270, 405)
    ctx.closePath()
    ctx.fill()

    // Gondola in foreground
    ctx.fillStyle = '#1a1824'
    ctx.beginPath()
    ctx.moveTo(220, 585)
    ctx.quadraticCurveTo(470, 668, 745, 570)
    ctx.lineTo(725, 610)
    ctx.quadraticCurveTo(470, 695, 245, 620)
    ctx.closePath()
    ctx.fill()
    // Striped mooring poles
    for (const [px, py] of [[120, 470], [835, 465]]) {
      ctx.fillStyle = '#c93c3c'
      ctx.fillRect(px, py, 20, 175)
      ctx.fillStyle = '#fff5e4'
      for (let sy = py + 15; sy < py + 160; sy += 34) {
        ctx.fillRect(px, sy, 20, 14)
      }
    }
  }

  // 4. Provence Lavender Hills
  function drawProvence(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 340)
    sky.addColorStop(0, '#4f78c4')
    sky.addColorStop(0.65, '#f2b885')
    sky.addColorStop(1, '#ffe3a3')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 960, 720)

    // Distant hills
    ctx.fillStyle = '#757fb0'
    ctx.beginPath()
    ctx.moveTo(0, 320)
    ctx.quadraticCurveTo(280, 210, 560, 300)
    ctx.quadraticCurveTo(790, 215, 960, 290)
    ctx.lineTo(960, 720)
    ctx.lineTo(0, 720)
    ctx.fill()

    // Golden meadow hill
    ctx.fillStyle = '#b0a652'
    ctx.beginPath()
    ctx.moveTo(0, 350)
    ctx.quadraticCurveTo(480, 275, 960, 360)
    ctx.lineTo(960, 720)
    ctx.lineTo(0, 720)
    ctx.fill()

    // Stone Provence Farmhouse on crest
    ctx.fillStyle = '#ebd7b5'
    ctx.fillRect(615, 245, 165, 92)
    ctx.fillStyle = '#bd5b3c'
    ctx.beginPath()
    ctx.moveTo(600, 248)
    ctx.lineTo(698, 200)
    ctx.lineTo(795, 248)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#5c4033'
    ctx.fillRect(682, 286, 30, 51)
    ctx.fillStyle = '#6da6c9'
    ctx.fillRect(638, 274, 24, 28)
    ctx.fillRect(732, 274, 24, 28)

    // Cypress trees
    for (const [cx, cy, ch] of [[575, 335, 130], [540, 340, 105], [818, 342, 120]]) {
      ctx.fillStyle = '#254f34'
      ctx.beginPath()
      ctx.ellipse(cx, cy - ch * 0.45, 18, ch * 0.52, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Sweeping Perspective Lavender Rows
    const rowCols = ['#5c3ca8', '#7952c9', '#946be0', '#6844b8', '#865fd4']
    for (let i = -5; i <= 5; i++) {
      ctx.fillStyle = rowCols[Math.abs(i) % rowCols.length]
      ctx.beginPath()
      ctx.moveTo(460 + i * 28, 345)
      ctx.lineTo(460 + (i + 0.72) * 28, 345)
      ctx.lineTo(480 + (i + 0.85) * 145, 720)
      ctx.lineTo(480 + i * 145, 720)
      ctx.closePath()
      ctx.fill()
    }
  }

  // 5. Porto Azulejo Plaza
  function drawPorto(ctx) {
    // Rich blue & white ceramic tile wall backdrop
    ctx.fillStyle = '#f5f2eb'
    ctx.fillRect(0, 0, 960, 720)

    // Azulejo geometric mosaic grid top half
    const tileS = 80
    for (let y = 0; y < 480; y += tileS) {
      for (let x = 0; x < 960; x += tileS) {
        ctx.strokeStyle = 'rgba(25, 78, 145, 0.25)'
        ctx.lineWidth = 2
        ctx.strokeRect(x, y, tileS, tileS)
        ctx.fillStyle = (x / tileS + y / tileS) % 2 === 0 ? '#1b559c' : '#2d72bf'
        ctx.beginPath()
        ctx.moveTo(x + 40, y + 10)
        ctx.lineTo(x + 70, y + 40)
        ctx.lineTo(x + 40, y + 70)
        ctx.lineTo(x + 10, y + 40)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#f5f2eb'
        ctx.beginPath()
        ctx.arc(x + 40, y + 40, 12, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Cobblestone plaza floor
    ctx.fillStyle = '#d9cbb8'
    ctx.fillRect(0, 480, 960, 240)

    // Classic Yellow Porto Tram!
    ctx.fillStyle = '#f0b829'
    roundRect(ctx, 115, 290, 420, 245, 22)
    ctx.fill()
    ctx.fillStyle = '#fff7e0'
    roundRect(ctx, 130, 305, 390, 118, 14)
    ctx.fill()
    ctx.fillStyle = '#244b75'
    for (let wx = 152; wx <= 430; wx += 88) {
      roundRect(ctx, wx, 322, 68, 86, 8)
      ctx.fill()
    }
    ctx.fillStyle = '#b5432d'
    ctx.fillRect(115, 428, 420, 20)
    // Tram wheels & pantograph
    ctx.fillStyle = '#2b2420'
    ctx.beginPath()
    ctx.arc(215, 540, 28, 0, Math.PI * 2)
    ctx.arc(435, 540, 28, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#3a322d'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(290, 290)
    ctx.lineTo(325, 225)
    ctx.lineTo(360, 290)
    ctx.stroke()

    // Ornate Azulejo Fountain right
    ctx.fillStyle = '#1b559c'
    roundRect(ctx, 640, 455, 240, 92, 16)
    ctx.fill()
    ctx.fillStyle = '#8ad4f5'
    ctx.beginPath()
    ctx.ellipse(760, 460, 108, 22, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8dec8'
    ctx.fillRect(740, 335, 40, 125)
    ctx.beginPath()
    ctx.arc(760, 340, 56, 0, Math.PI)
    ctx.fill()
    // Water arcs
    ctx.strokeStyle = '#c8f0ff'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(760, 320)
    ctx.quadraticCurveTo(695, 290, 685, 450)
    ctx.moveTo(760, 320)
    ctx.quadraticCurveTo(825, 290, 835, 450)
    ctx.stroke()
  }

  // 6. Mediterranean Lighthouse
  function drawLighthouse(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 450)
    sky.addColorStop(0, '#173861')
    sky.addColorStop(0.55, '#3b73a8')
    sky.addColorStop(1, '#f7c588')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 960, 720)

    // Lighthouse beam
    const beam = ctx.createLinearGradient(650, 175, 60, 260)
    beam.addColorStop(0, 'rgba(255, 245, 178, 0.72)')
    beam.addColorStop(1, 'rgba(255, 245, 178, 0)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(650, 175)
    ctx.lineTo(0, 85)
    ctx.lineTo(0, 315)
    ctx.closePath()
    ctx.fill()

    // Sea
    const sea = ctx.createLinearGradient(0, 430, 0, 720)
    sea.addColorStop(0, '#1a5a8c')
    sea.addColorStop(1, '#0c2c4d')
    ctx.fillStyle = sea
    ctx.fillRect(0, 430, 960, 290)

    // Rocky headland right
    ctx.fillStyle = '#5c493e'
    ctx.beginPath()
    ctx.moveTo(470, 720)
    ctx.lineTo(540, 465)
    ctx.lineTo(960, 435)
    ctx.lineTo(960, 720)
    ctx.closePath()
    ctx.fill()

    // Red & White Striped Lighthouse
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(605, 470)
    ctx.lineTo(626, 200)
    ctx.lineTo(684, 200)
    ctx.lineTo(705, 470)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#d14338'
    ctx.fillRect(619, 250, 72, 46)
    ctx.fillRect(612, 345, 86, 50)
    // Lantern dome
    ctx.fillStyle = '#ffe98c'
    ctx.fillRect(628, 152, 54, 48)
    ctx.fillStyle = '#c9382e'
    ctx.beginPath()
    ctx.arc(655, 154, 32, Math.PI, 0)
    ctx.fill()

    // Keeper's cottage
    ctx.fillStyle = '#f5ebd8'
    ctx.fillRect(720, 375, 155, 95)
    ctx.fillStyle = '#c44d38'
    ctx.beginPath()
    ctx.moveTo(706, 378)
    ctx.lineTo(798, 325)
    ctx.lineTo(890, 378)
    ctx.closePath()
    ctx.fill()

    // Fishing boats in harbor left
    for (const [bx, by, col] of [[225, 565, '#e87842'], [365, 610, '#f0c442']]) {
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.moveTo(bx - 75, by)
      ctx.lineTo(bx + 75, by)
      ctx.lineTo(bx + 54, by + 32)
      ctx.lineTo(bx - 54, by + 32)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#fff9ec'
      ctx.fillRect(bx - 22, by - 30, 44, 30)
    }
  }

  // 7. Olive Terrace Cafe
  function drawOliveCafe(ctx) {
    // Sea & sunny sky backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, 460)
    bg.addColorStop(0, '#4d9de0')
    bg.addColorStop(0.58, '#b5e0fa')
    bg.addColorStop(0.59, '#1c639e')
    bg.addColorStop(1, '#12497a')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 960, 720)

    // Striped Mediterranean Awning Top
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1d548c' : '#fff8ec'
      ctx.fillRect(i * 80, 0, 80, 118)
      ctx.beginPath()
      ctx.arc(i * 80 + 40, 118, 40, 0, Math.PI)
      ctx.fill()
    }

    // Warm Limestone Terrace Floor
    ctx.fillStyle = '#e8d8be'
    ctx.fillRect(0, 455, 960, 265)

    // Potted Olive Tree Left
    ctx.fillStyle = '#c4643c'
    roundRect(ctx, 88, 485, 130, 128, 12)
    ctx.fill()
    ctx.strokeStyle = '#6b4d38'
    ctx.lineWidth = 22
    ctx.beginPath()
    ctx.moveTo(153, 485)
    ctx.quadraticCurveTo(135, 375, 165, 290)
    ctx.stroke()
    for (const [cx, cy, r] of [[115, 275, 68], [185, 250, 76], [235, 305, 58], [140, 325, 56]]) {
      ctx.fillStyle = '#6e8c58'
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#8da872'
      ctx.beginPath()
      ctx.arc(cx - 12, cy - 12, r * 0.55, 0, Math.PI * 2)
      ctx.fill()
    }

    // Bistro Table Center-Right
    ctx.fillStyle = '#332924'
    ctx.fillRect(548, 510, 24, 175)
    ctx.fillStyle = '#fffaf0'
    ctx.beginPath()
    ctx.ellipse(560, 508, 195, 62, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c9a368'
    ctx.lineWidth = 6
    ctx.stroke()

    // Espresso cup, croissant, orange juice
    ctx.fillStyle = '#1d548c'
    roundRect(ctx, 455, 452, 54, 46, 12)
    ctx.fill()
    ctx.fillStyle = '#f5a638'
    roundRect(ctx, 620, 425, 46, 74, 8)
    ctx.fill()
    // Croissant
    ctx.fillStyle = '#d98838'
    ctx.beginPath()
    ctx.ellipse(558, 488, 44, 20, -0.1, 0, Math.PI * 2)
    ctx.fill()
  }

  // 8. Tuscany Sunflower Field
  function drawTuscany(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 320)
    sky.addColorStop(0, '#3a78bd')
    sky.addColorStop(0.7, '#9ccbf0')
    sky.addColorStop(1, '#fce7b2')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 960, 720)

    // Rolling Tuscan Hills
    ctx.fillStyle = '#7b994c'
    ctx.beginPath()
    ctx.moveTo(0, 340)
    ctx.quadraticCurveTo(260, 215, 540, 315)
    ctx.quadraticCurveTo(790, 210, 960, 295)
    ctx.lineTo(960, 720)
    ctx.lineTo(0, 720)
    ctx.fill()

    ctx.fillStyle = '#5c7d36'
    ctx.beginPath()
    ctx.moveTo(0, 430)
    ctx.quadraticCurveTo(460, 325, 960, 420)
    ctx.lineTo(960, 720)
    ctx.lineTo(0, 720)
    ctx.fill()

    // Winding Cypress Road
    ctx.fillStyle = '#e3cca4'
    ctx.beginPath()
    ctx.moveTo(500, 290)
    ctx.quadraticCurveTo(410, 420, 560, 520)
    ctx.quadraticCurveTo(640, 580, 520, 720)
    ctx.lineTo(630, 720)
    ctx.quadraticCurveTo(730, 580, 620, 505)
    ctx.quadraticCurveTo(470, 415, 530, 290)
    ctx.closePath()
    ctx.fill()

    // Villa on hill
    ctx.fillStyle = '#f2d9b1'
    ctx.fillRect(465, 220, 125, 72)
    ctx.fillStyle = '#c45638'
    ctx.beginPath()
    ctx.moveTo(452, 224)
    ctx.lineTo(528, 182)
    ctx.lineTo(604, 224)
    ctx.closePath()
    ctx.fill()

    // Cypress trees lining road
    for (const [cx, cy, ch] of [[440, 315, 95], [405, 365, 110], [608, 330, 95], [652, 395, 118]]) {
      ctx.fillStyle = '#1f4a2c'
      ctx.beginPath()
      ctx.ellipse(cx, cy - ch * 0.45, 16, ch * 0.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Foreground Golden Sunflowers
    function sunflower(x, y, r) {
      ctx.save()
      ctx.translate(x, y)
      ctx.strokeStyle = '#366929'
      ctx.lineWidth = r * 0.16
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, 180)
      ctx.stroke()
      for (let i = 0; i < 12; i++) {
        ctx.save()
        ctx.rotate((i * Math.PI * 2) / 12)
        ctx.fillStyle = i % 2 === 0 ? '#f7c825' : '#eba91a'
        ctx.beginPath()
        ctx.ellipse(r * 0.72, 0, r * 0.48, r * 0.22, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.fillStyle = '#4f2c16'
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const flowers = [
      [115, 535, 58], [245, 585, 66], [375, 545, 54],
      [745, 550, 62], [875, 595, 70], [180, 650, 56], [810, 665, 54],
    ]
    for (const [fx, fy, fr] of flowers) {
      sunflower(fx, fy, fr)
    }
  }

  const PAINTINGS = [
    {
      id: 'santorini',
      title: '산토리니의 푸른 돔',
      desc: '에게해의 햇살이 내려앉은 하얀 마을과 코발트빛 지붕을 조각으로 완성해 보세요.',
      render: drawSantorini,
    },
    {
      id: 'amalfi',
      title: '아말피 레몬 과수원',
      desc: '지중해 바다가 내려다보이는 테라스 위 탐스러운 레몬 풍경을 맞춰 보세요.',
      render: drawAmalfi,
    },
    {
      id: 'venice',
      title: '베네치아 운하의 노을',
      desc: '황금빛 석양이 물결 위에 번지는 베네치아의 돌다리와 곤돌라를 조립해 보세요.',
      render: drawVenice,
    },
    {
      id: 'provence',
      title: '프로방스 라벤더 언덕',
      desc: '끝없이 펼쳐진 보랏빛 라벤더 밭과 남프랑스 석조 농가를 완성해 보세요.',
      render: drawProvence,
    },
    {
      id: 'porto',
      title: '포르투 아줄레주 광장',
      desc: '푸른 도자기 타일 벽과 노란 트램이 어우러진 포르투갈 광장 풍경입니다.',
      render: drawPorto,
    },
    {
      id: 'lighthouse',
      title: '지중해 등대와 항구',
      desc: '붉은 줄무늬 등대와 잔잔한 항구의 어선들을 한 조각씩 맞춰 보세요.',
      render: drawLighthouse,
    },
    {
      id: 'olive-cafe',
      title: '올리브 테라스 카페',
      desc: '줄무늬 차양 아래 에스프레소와 올리브 나무가 있는 여유로운 해변 카페입니다.',
      render: drawOliveCafe,
    },
    {
      id: 'tuscany',
      title: '토스카나 해바라기 들판',
      desc: '사이프러스 나무 길과 황금빛 해바라기가 가득한 이탈리아 언덕 풍경입니다.',
      render: drawTuscany,
    },
  ]

  function renderPaintingToCanvas(canvas, painting) {
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, 960, 720)
    painting.render(ctx)
    // Subtle fine-art canvas linen glaze
    const vig = ctx.createRadialGradient(480, 360, 300, 480, 360, 620)
    vig.addColorStop(0, 'rgba(255,255,255,0)')
    vig.addColorStop(1, 'rgba(38, 26, 16, 0.16)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, 960, 720)
  }

  return { PAINTINGS, renderPaintingToCanvas }
})
