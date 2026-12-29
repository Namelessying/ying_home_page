/* 4款克制高审美动态舞台渲染引擎（A极简碎璃 / B深夜电台 / C雨窗碎光 / D静谧星轨） */
export const DREAM_STYLES = [
  { id: 'A', name: '极简碎璃', hintDark: '砕けた光を集めています…', hintLight: '光とガラスの欠片を集めています…' },
  { id: 'B', name: '深夜电台', hintDark: '深夜の電波を受信中…', hintLight: '午後の周波数を合わせています…' },
  { id: 'C', name: '雨窗碎光', hintDark: '雨音と灯りが滲んでいます…', hintLight: '窓辺の光を待っています…' },
  { id: 'D', name: '静谧星轨', hintDark: '星屑の軌道を辿っています…', hintLight: '花びらと星屑を集めています…' }
]

const LAST_STYLE_KEY = 'ying_dream_last_style'

export function pickRandomDreamStyle(excludeId = '') {
  let prev = excludeId
  if (!prev) {
    try { prev = sessionStorage.getItem(LAST_STYLE_KEY) || '' } catch {}
  }
  const pool = DREAM_STYLES.map((s) => s.id).filter((id) => id !== prev)
  const picked = pool[Math.floor(Math.random() * pool.length)] || 'A'
  try { sessionStorage.setItem(LAST_STYLE_KEY, picked) } catch {}
  return picked
}

export function createDreamStageEngine(opts) {
  const {
    bgCanvas,
    fgCanvas,
    heroWrap,
    featherMask,
    radioTxtEl,
    getDark = () => true,
    getStyle = () => 'A'
  } = opts

  const bctx = bgCanvas.getContext('2d')
  const fctx = fgCanvas.getContext('2d')
  const sprites = [
    '/dream/konpeito-pink.webp', '/dream/konpeito-mint.webp', '/dream/konpeito-lemon.webp',
    '/dream/petal-1.webp', '/dream/petal-2.webp'
  ].map((file) => {
    const im = new Image()
    im.decoding = 'async'
    im.src = file
    return im
  })

  let W = window.innerWidth
  let H = window.innerHeight
  let DPR = Math.min(window.devicePixelRatio || 1, 2)
  let rafId = 0
  let running = false
  let destroyed = false
  let mx = 0
  let my = 0
  let cmx = 0
  let cmy = 0
  let radioDrift = 0
  let driftTimer = null
  let driftClearTimer = null
  let meteorTimer = null
  let quietMeteor = null

  function resize() {
    W = window.innerWidth
    H = window.innerHeight
    DPR = Math.min(window.devicePixelRatio || 1, 2)
    for (const c of [bgCanvas, fgCanvas]) {
      c.width = Math.round(W * DPR)
      c.height = Math.round(H * DPR)
    }
  }
  resize()

  function onPointerMove(e) {
    mx = (e.clientX / Math.max(1, W) - 0.5) * 2
    my = (e.clientY / Math.max(1, H) - 0.5) * 2
  }

  /* 中央大长方形安全区渐隐函数：进入前80px平滑淡出，穿出另一侧后再显形 */
  function safeRectAlpha(x, y) {
    const boxW = Math.min(560, W * 0.9)
    const boxH = boxW * (9 / 16)
    const dx = Math.max(0, Math.abs(x - W * 0.5) - boxW * 0.48)
    const dy = Math.max(0, Math.abs(y - H * 0.48) - boxH * 0.52)
    const dist = Math.hypot(dx, dy)
    if (dist <= 0) return 0
    if (dist >= 80) return 1
    const u = dist / 80
    return u * u * (3 - 2 * u)
  }

  function drawStar(ctx, x, y, r, col, a) {
    ctx.save()
    ctx.globalAlpha = a
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(x, y - r * 2.4)
    ctx.quadraticCurveTo(x, y, x + r * 2.4, y)
    ctx.quadraticCurveTo(x, y, x, y + r * 2.4)
    ctx.quadraticCurveTo(x, y, x - r * 2.4, y)
    ctx.quadraticCurveTo(x, y, x, y - r * 2.4)
    ctx.fill()
    ctx.restore()
  }

  // A·极简碎璃：12片稀疏虹彩棱镜玻璃 + 28粒微尘
  const cleanShards = Array.from({ length: 12 }, (_, i) => {
    const sides = i % 3 === 0 ? 4 : 3
    const r = i < 4 ? 26 + Math.random() * 18 : 12 + Math.random() * 14
    const pts = Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
      const rr = r * (0.58 + Math.random() * 0.62)
      return [Math.cos(a) * rr, Math.sin(a) * rr]
    })
    const sideX = i % 2 === 0 ? W * (0.06 + Math.random() * 0.24) : W * (0.7 + Math.random() * 0.24)
    return {
      pts,
      x: i < 8 ? sideX : Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(0.12 + Math.random() * 0.22),
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 0.008,
      tilt: Math.random() * 6.28,
      vtilt: 0.01 + Math.random() * 0.014,
      depth: i < 4 ? 1.4 : 0.6,
      kind: i % 2
    }
  })

  const dustMotes = Array.from({ length: 28 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.9 + Math.random() * 1.6,
    phase: Math.random() * 6.28,
    spd: 0.0015 + Math.random() * 0.002,
    vy: -(0.00005 + Math.random() * 0.00012)
  }))

  // C·雨窗碎光：14团大柔焦散景 + 16道两侧玻璃水痕 + 5片轻樱
  const softBokeh = Array.from({ length: 14 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    r: 34 + Math.random() * 88,
    vx: (Math.random() - 0.5) * 0.00009,
    vy: -(0.00004 + Math.random() * 0.0001),
    phase: Math.random() * 6.28,
    kind: i % 3
  }))

  const rainDrops = Array.from({ length: 16 }, (_, i) => ({
    x: i % 2 === 0 ? 0.04 + Math.random() * 0.24 : 0.72 + Math.random() * 0.24,
    y: Math.random(),
    len: 24 + Math.random() * 48,
    vy: 0.00055 + Math.random() * 0.00075,
    r: 1.5 + Math.random() * 2.2,
    alpha: 0.25 + Math.random() * 0.35
  }))

  const rainPetals = Array.from({ length: 5 }, (_, i) => ({
    spIdx: 3 + (i % 2),
    x: Math.random() * W,
    y: Math.random() * H,
    size: 16 + Math.random() * 12,
    vx: 0.24 + Math.random() * 0.2,
    vy: 0.22 + Math.random() * 0.24,
    rot: Math.random() * 6.28,
    vrot: (Math.random() - 0.5) * 0.012,
    flip: Math.random() * 6.28,
    vflip: 0.014
  }))

  // D·静谧星轨：9颗稀疏金平糖与花瓣
  const quietFloaters = Array.from({ length: 9 }, (_, i) => ({
    spIdx: i % 5,
    isPetal: i % 5 >= 3,
    x: i % 2 === 0 ? W * (0.06 + Math.random() * 0.26) : W * (0.68 + Math.random() * 0.26),
    y: Math.random() * H,
    size: 15 + Math.random() * 14,
    vx: (Math.random() - 0.5) * 0.2,
    vy: i % 5 >= 3 ? 0.2 + Math.random() * 0.25 : -(0.16 + Math.random() * 0.22),
    rot: Math.random() * 6.28,
    vrot: (Math.random() - 0.5) * 0.012,
    flip: Math.random() * 6.28,
    vflip: 0.014,
    phase: Math.random() * 6.28
  }))

  function triggerDrift() {
    if (!running || destroyed || getStyle() !== 'B') return
    radioDrift = 1
    featherMask?.classList.add('is-drift')
    if (radioTxtEl) radioTxtEl.textContent = `FM ${(73.85 + Math.random() * 0.6).toFixed(2)} MHz · DRIFT`
    if (driftClearTimer) window.clearTimeout(driftClearTimer)
    driftClearTimer = window.setTimeout(() => {
      featherMask?.classList.remove('is-drift')
      if (radioTxtEl) radioTxtEl.textContent = 'FM 74.08 MHz'
    }, 170)
  }

  function frame(t) {
    if (!running || destroyed) return
    const dark = getDark()
    const style = getStyle()

    cmx += (mx - cmx) * 0.06
    cmy += (my - cmy) * 0.06
    const ox = cmx * 12
    const oy = cmy * 9
    if (heroWrap) {
      heroWrap.style.transform = `translate3d(${(ox * 0.45).toFixed(1)}px, ${(oy * 0.45).toFixed(1)}px, 0)`
    }
    if (radioDrift > 0) radioDrift = Math.max(0, radioDrift - 0.045)

    bctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    bctx.clearRect(0, 0, W, H)
    fctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    fctx.clearRect(0, 0, W, H)

    if (style === 'A') {
      for (const d of dustMotes) {
        d.y += d.vy
        if (d.y < -0.05) d.y = 1.05
        const sx = d.x * W + ox * 0.15
        const sy = d.y * H + oy * 0.15
        const safe = safeRectAlpha(sx, sy)
        if (safe <= 0.02) continue
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * d.spd + d.phase))
        bctx.fillStyle = dark ? `rgba(220,248,252,${tw * safe * 0.55})` : `rgba(232,126,168,${tw * safe * 0.36})`
        bctx.beginPath()
        bctx.arc(sx, sy, d.r, 0, Math.PI * 2)
        bctx.fill()
      }

      const sh = 0.5 + 0.5 * Math.sin(t * 0.0018)
      bctx.save()
      bctx.strokeStyle = dark ? `rgba(210,248,252,${0.14 * sh})` : `rgba(236,130,172,${0.18 * sh})`
      bctx.lineWidth = 0.9
      bctx.beginPath()
      bctx.moveTo(0, H * 0.16)
      bctx.lineTo(W * 0.11, H * 0.08)
      bctx.lineTo(W * 0.17, 0)
      bctx.moveTo(W, H * 0.84)
      bctx.lineTo(W * 0.89, H * 0.92)
      bctx.lineTo(W * 0.83, H)
      bctx.stroke()
      bctx.restore()

      for (const s of cleanShards) {
        s.x += s.vx
        s.y += s.vy
        s.rot += s.vrot
        s.tilt += s.vtilt
        if (s.y < -60) s.y = H + 50
        const px = s.x + ox * s.depth
        const py = s.y + oy * s.depth
        const safe = safeRectAlpha(px, py)
        if (safe <= 0.02) continue
        const ctx = s.depth > 1 ? fctx : bctx
        const glint = Math.pow(Math.max(0, Math.cos(s.tilt)), 3.6)
        const sy = 0.42 + 0.58 * Math.abs(Math.sin(s.tilt))
        ctx.save()
        ctx.globalAlpha = safe * (s.depth > 1 ? 0.88 : 0.62)
        ctx.translate(px, py)
        ctx.rotate(s.rot)
        ctx.scale(1, sy)
        const trace = (dx, dy) => {
          ctx.beginPath()
          s.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0] + dx, pt[1] + dy) : ctx.lineTo(pt[0] + dx, pt[1] + dy)))
          ctx.closePath()
        }
        trace(1.3, -0.7)
        ctx.strokeStyle = dark ? 'rgba(126,231,224,0.44)' : 'rgba(57,197,187,0.36)'
        ctx.lineWidth = 0.8
        ctx.stroke()
        trace(-1.3, 0.7)
        ctx.strokeStyle = dark ? 'rgba(249,168,212,0.40)' : 'rgba(244,114,153,0.34)'
        ctx.lineWidth = 0.8
        ctx.stroke()

        const g = ctx.createLinearGradient(-22, -22, 22, 22)
        if (dark) {
          g.addColorStop(0, 'rgba(198,248,250,0.14)')
          g.addColorStop(0.55, 'rgba(249,190,224,0.16)')
          g.addColorStop(1, glint > 0.3 ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.10)')
        } else {
          g.addColorStop(0, 'rgba(255,255,255,0.76)')
          g.addColorStop(0.55, s.kind ? 'rgba(176,242,238,0.34)' : 'rgba(255,204,226,0.36)')
          g.addColorStop(1, 'rgba(255,255,255,0.88)')
        }
        trace(0, 0)
        ctx.fillStyle = g
        ctx.fill()

        ctx.beginPath()
        ctx.moveTo(s.pts[0][0], s.pts[0][1])
        ctx.lineTo(s.pts[1][0], s.pts[1][1])
        ctx.lineTo(0, 0)
        ctx.closePath()
        ctx.fillStyle = dark
          ? `rgba(255,255,255,${(0.08 + glint * 0.25).toFixed(2)})`
          : `rgba(255,255,255,${(0.32 + glint * 0.35).toFixed(2)})`
        ctx.fill()

        trace(0, 0)
        ctx.strokeStyle = dark ? 'rgba(240,252,255,0.58)' : 'rgba(232,126,168,0.44)'
        ctx.lineWidth = 0.95 + glint * 0.7
        ctx.stroke()

        if (glint > 0.42) drawStar(ctx, s.pts[0][0], s.pts[0][1], 2.0 + glint * 1.8, '#ffffff', glint)
        ctx.restore()
      }
    } else if (style === 'B') {
      const y0 = H * 0.48 + oy * 0.35
      const boost = 1 + radioDrift * 1.6
      const wvs = [
        { amp: 20, freq: 0.0085, spd: 0.0032, col: dark ? 'rgba(126,231,224,0.48)' : 'rgba(57,197,187,0.44)', w: 1.5 },
        { amp: 12, freq: 0.015, spd: -0.0022, col: dark ? 'rgba(249,168,212,0.28)' : 'rgba(244,114,153,0.28)', w: 1.0 }
      ]
      for (const wv of wvs) {
        let px = -10
        let py = y0
        bctx.save()
        bctx.strokeStyle = wv.col
        bctx.lineWidth = wv.w
        bctx.lineCap = 'round'
        for (let x = 0; x <= W + 10; x += 10) {
          const env = 0.4 + 0.6 * Math.sin(x * 0.0035 + t * 0.001)
          const y = y0 + Math.sin(x * wv.freq + t * wv.spd) * wv.amp * env * boost
          const a = safeRectAlpha((px + x) * 0.5, (py + y) * 0.5)
          if (a > 0.02) {
            bctx.globalAlpha = a
            bctx.beginPath()
            bctx.moveTo(px, py)
            bctx.lineTo(x, y)
            bctx.stroke()
          }
          px = x
          py = y
        }
        bctx.restore()
      }
      const count = Math.round(14 + radioDrift * 28)
      fctx.save()
      for (let i = 0; i < count; i++) {
        const x = Math.random() * W
        const y = Math.random() * H
        const safe = safeRectAlpha(x, y)
        if (safe <= 0.15) continue
        fctx.globalAlpha = safe * (0.06 + radioDrift * 0.22) * Math.random()
        fctx.fillStyle = dark ? '#d8f6f8' : '#b8688c'
        fctx.fillRect(x, y, 1 + Math.random() * (radioDrift > 0.2 ? 22 : 2.5), 1)
      }
      fctx.restore()
    } else if (style === 'C') {
      const pal = dark
        ? ['rgba(126,214,236,0.16)', 'rgba(249,174,214,0.14)', 'rgba(255,244,200,0.10)']
        : ['rgba(166,226,252,0.28)', 'rgba(255,188,216,0.28)', 'rgba(255,255,255,0.58)']
      for (const b of softBokeh) {
        b.x += b.vx
        b.y += b.vy
        if (b.y < -0.18) { b.y = 1.18; b.x = Math.random() }
        const bx = b.x * W + ox * 0.3
        const by = b.y * H + oy * 0.3
        const safe = 0.2 + 0.8 * safeRectAlpha(bx, by)
        const rad = b.r * (0.9 + 0.1 * Math.sin(t * 0.0014 + b.phase))
        const g = bctx.createRadialGradient(bx, by, rad * 0.08, bx, by, rad)
        g.addColorStop(0, pal[b.kind])
        g.addColorStop(0.68, pal[b.kind])
        g.addColorStop(1, 'rgba(255,255,255,0)')
        bctx.save()
        bctx.globalAlpha = safe
        bctx.fillStyle = g
        bctx.beginPath()
        bctx.arc(bx, by, rad, 0, Math.PI * 2)
        bctx.fill()
        bctx.restore()
      }

      for (const d of rainDrops) {
        d.y += d.vy
        if (d.y > 1.12) d.y = -0.1
        const dx = d.x * W + ox * 0.9
        const dy = d.y * H + oy * 0.9
        const safe = safeRectAlpha(dx, dy)
        if (safe <= 0.05) continue
        const g = fctx.createLinearGradient(dx, dy - d.len, dx, dy)
        g.addColorStop(0, 'rgba(255,255,255,0)')
        g.addColorStop(1, dark ? `rgba(206,244,252,${d.alpha * safe})` : `rgba(244,148,188,${d.alpha * safe * 0.85})`)
        fctx.strokeStyle = g
        fctx.lineWidth = 1.1
        fctx.lineCap = 'round'
        fctx.beginPath()
        fctx.moveTo(dx, dy - d.len)
        fctx.lineTo(dx, dy)
        fctx.stroke()
        fctx.fillStyle = dark ? `rgba(232,250,255,${d.alpha * safe * 1.2})` : `rgba(255,255,255,${d.alpha * safe * 1.4})`
        fctx.beginPath()
        fctx.arc(dx, dy, d.r, 0, Math.PI * 2)
        fctx.fill()
      }

      for (const p of rainPetals) {
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vrot
        p.flip += p.vflip
        if (p.y > H + 24) { p.y = -20; p.x = Math.random() * W }
        if (p.x > W + 24) p.x = -20
        const im = sprites[p.spIdx]
        if (!im || !im.complete || !im.naturalWidth) continue
        const safe = safeRectAlpha(p.x, p.y)
        if (safe <= 0.02) continue
        fctx.save()
        fctx.globalAlpha = 0.55 * safe
        fctx.translate(p.x, p.y)
        fctx.rotate(p.rot)
        fctx.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(p.flip)))
        fctx.drawImage(im, -p.size / 2, -p.size / 2, p.size, p.size)
        fctx.restore()
      }
    } else if (style === 'D') {
      const cx = W * 0.5 + ox * 0.25
      const cy = H * 0.48 + oy * 0.25
      const R = Math.min(W, H) * 0.42
      bctx.save()
      bctx.translate(cx, cy)
      bctx.strokeStyle = dark ? 'rgba(196,242,244,0.18)' : 'rgba(232,146,182,0.24)'
      bctx.lineWidth = 1.0
      bctx.beginPath()
      bctx.arc(0, 0, R, 0, Math.PI * 2)
      bctx.stroke()
      bctx.strokeStyle = dark ? 'rgba(249,168,212,0.14)' : 'rgba(94,206,200,0.20)'
      bctx.setLineDash([3, 10])
      bctx.beginPath()
      bctx.arc(0, 0, R * 1.12, 0, Math.PI * 2)
      bctx.stroke()
      bctx.setLineDash([])
      const a1 = t * 0.00022
      const a2 = -t * 0.00016 + 2.4
      drawStar(bctx, Math.cos(a1) * R, Math.sin(a1) * R, 3.2, dark ? '#fef08a' : '#f47299', 0.85)
      drawStar(bctx, Math.cos(a2) * R * 1.12, Math.sin(a2) * R * 1.12, 2.6, dark ? '#7ee7e0' : '#39c5bb', 0.78)
      bctx.restore()

      if (quietMeteor) {
        quietMeteor.x += quietMeteor.vx
        quietMeteor.y += quietMeteor.vy
        quietMeteor.life -= 0.015
        const safe = safeRectAlpha(quietMeteor.x, quietMeteor.y)
        if (quietMeteor.life > 0 && safe > 0.02) {
          const tx = quietMeteor.x - quietMeteor.vx * 11
          const ty = quietMeteor.y - quietMeteor.vy * 11
          const g = bctx.createLinearGradient(quietMeteor.x, quietMeteor.y, tx, ty)
          g.addColorStop(0, dark ? `rgba(255,250,224,${quietMeteor.life * safe * 0.85})` : `rgba(244,114,153,${quietMeteor.life * safe * 0.65})`)
          g.addColorStop(1, 'rgba(255,255,255,0)')
          bctx.strokeStyle = g
          bctx.lineWidth = 1.8
          bctx.lineCap = 'round'
          bctx.beginPath()
          bctx.moveTo(quietMeteor.x, quietMeteor.y)
          bctx.lineTo(tx, ty)
          bctx.stroke()
        }
        if (quietMeteor.life <= 0) quietMeteor = null
      }

      for (const p of quietFloaters) {
        p.x += p.vx + Math.sin(t * 0.001 + p.phase) * 0.22
        p.y += p.vy
        p.rot += p.vrot
        p.flip += p.vflip
        if (p.y < -30) p.y = H + 20
        if (p.y > H + 30) p.y = -20
        const im = sprites[p.spIdx]
        if (!im || !im.complete || !im.naturalWidth) continue
        const px = p.x + ox * 0.8
        const py = p.y + oy * 0.8
        const safe = safeRectAlpha(px, py)
        if (safe <= 0.02) continue
        fctx.save()
        fctx.globalAlpha = 0.78 * safe
        fctx.translate(px, py)
        fctx.rotate(p.rot)
        fctx.scale(1, p.isPetal ? 0.5 + 0.5 * Math.abs(Math.cos(p.flip)) : 1)
        fctx.drawImage(im, -p.size / 2, -p.size / 2, p.size, p.size)
        fctx.restore()
      }
    }

    rafId = requestAnimationFrame(frame)
  }

  function start() {
    if (running || destroyed) return
    running = true
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    driftTimer = window.setInterval(triggerDrift, 4600)
    meteorTimer = window.setInterval(() => {
      if (getStyle() === 'D' && !quietMeteor) {
        quietMeteor = {
          x: W * (0.22 + Math.random() * 0.65),
          y: H * (0.06 + Math.random() * 0.2),
          vx: -8.5,
          vy: 3.4,
          len: 110,
          life: 1
        }
      }
    }, 3600)
    rafId = requestAnimationFrame(frame)
  }

  function stop() {
    if (!running) return
    running = false
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', onPointerMove)
    if (driftTimer) { window.clearInterval(driftTimer); driftTimer = null }
    if (driftClearTimer) { window.clearTimeout(driftClearTimer); driftClearTimer = null }
    if (meteorTimer) { window.clearInterval(meteorTimer); meteorTimer = null }
    featherMask?.classList.remove('is-drift')
  }

  function destroy() {
    stop()
    destroyed = true
  }

  return { start, stop, destroy }
}
