// All motion is drawn over the static illustration. Positions are kept in fractions
// of the available sky so the constellation survives a change in viewport size.
const tau = Math.PI * 2
const clip = value => Math.min(1, Math.max(0, value))
const pick = (min, max) => min + Math.random() * (max - min)

export function addPoint(points, x, y, width, height, drag = false) {
  const previous = points.at(-1)
  if (previous && Math.hypot(previous.x * width - x, previous.y * height - y) < (drag ? 25 : 4)) return false
  points.push({ x: clip(x / width), y: clip(y / height) })
  if (points.length > 90) points.shift()
  return true
}

// Small cached light blooms avoid creating a new radial gradient for each firefly.
function light(rgb) {
  const stamp = document.createElement('canvas')
  stamp.width = stamp.height = 64
  const ctx = stamp.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff')
  g.addColorStop(.07, '#fffff5')
  g.addColorStop(.13, 'rgba(' + rgb + ',.94)')
  g.addColorStop(.23, 'rgba(' + rgb + ',.36)')
  g.addColorStop(.55, 'rgba(' + rgb + ',.08)')
  g.addColorStop(1, 'rgba(' + rgb + ',0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return stamp
}

export function createSea(canvas) {
  const ctx = canvas.getContext('2d')
  const sprites = ['255,202,70', '83,209,255', '255,162,225'].map(light)
  const stars = Array.from({ length: 100 }, () => ({
    x: Math.random(), y: Math.random() * .73, phase: pick(0, tau), hz: pick(.5, 2.3), r: pick(1.2, 7)
  }))
  const flies = Array.from({ length: 22 }, () => ({
    x: Math.random(), y: pick(.66, 1.1), phase: pick(0, tau), hz: pick(.5, 1.8), r: pick(5, 16)
  }))
  const points = []
  const meteors = []
  const motes = []
  let w = 0, h = 0, lastX, lastY
  let time = 0, last = 0, nextStar = 2, frame = 0
  let visible = false, paused = false

  function glow(x, y, radius, alpha, sprite = 1) {
    if (radius <= 0 || alpha <= 0) return
    ctx.globalAlpha = clip(alpha)
    ctx.drawImage(sprites[sprite], x - radius, y - radius, radius * 2, radius * 2)
  }
  function twinkle(x, y, size, alpha) {
    glow(x, y, size * 2, alpha)
    ctx.globalAlpha = clip(alpha)
    ctx.fillStyle = '#e9fdff'
    ctx.beginPath()
    ctx.moveTo(x - size, y)
    ctx.lineTo(x - .8, y - .8)
    ctx.lineTo(x, y - 1.3 * size)
    ctx.lineTo(x + .8, y - .8)
    ctx.lineTo(x + size, y)
    ctx.lineTo(x + .8, y + .8)
    ctx.lineTo(x, y + 1.3 * size)
    ctx.lineTo(x - .8, y + .8)
    ctx.closePath()
    ctx.fill()
  }
  function ambient() {
    const count = Math.min(stars.length, Math.round(w / 9))
    for (let i = 0; i < count; i++) {
      const s = stars[i]
      const a = .55 + .42 * Math.sin(time * s.hz + s.phase)
      if (i % 7 === 0) twinkle(s.x * w, s.y * h, s.r * .9, a)
      else glow(s.x * w, s.y * h, s.r, a)
    }
    for (const s of flies.slice(0, Math.min(flies.length, Math.round(w / 32)))) {
      const t = time * s.hz
      const x = s.x * w + 22 * Math.sin(t * .4 + s.phase) + 9 * Math.cos(t * .75)
      const y = s.y * h + 20 * Math.sin(t * .5) + 15 * Math.cos(t * .93 + s.phase)
      glow(x, y, s.r, .53 + .45 * Math.sin(t * 1.5 + s.phase), 0)
    }
    // Short glints on the waves. A glint widens towards the viewer.
    for (let i = 0; i < 22; i++) {
      const s = stars[i]
      const x = (s.x * .7 + .13) * w + Math.sin(time + s.phase) * 6
      const y = (.83 + s.y * .21) * h
      ctx.globalAlpha = .4 * (1 + Math.sin(s.phase * 8 + time * s.hz))
      ctx.fillStyle = '#a1dcff'
      ctx.fillRect(x, y, s.r * 1.5, .8)
    }
  }
  function constellation() {
    if (!points.length) return
    ctx.globalAlpha = .82
    ctx.lineWidth = 1.1
    ctx.strokeStyle = '#cae9ff'
    ctx.beginPath()
    for (const p of points) ctx.lineTo(p.x * w, p.y * h)
    ctx.stroke()
    for (const [i, p] of points.entries()) {
      twinkle(p.x * w, p.y * h, i === points.length - 1 ? 9 : 5.5, 1)
    }
  }
  function fragment(x, y, angle, speed, life, sprite) {
    motes.push({ x, y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle), life, sprite, start: time, r: pick(5, 14) })
    if (motes.length > 190) motes.shift()
  }
  function comet(x, y, start, duration, size, color) {
    const angle = pick(.3, .66)
    const distance = Math.min(w * .6, h * 1.5)
    meteors.push({ x, y, start, duration, dx: -distance * Math.cos(angle), dy: distance * Math.sin(angle), size, color })
    if (meteors.length > 22) meteors.shift()
  }
  function paintComets() {
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]
      const t = (time - m.start) / m.duration
      if (t < 0) continue
      if (t >= 1) {
        meteors.splice(i, 1)
        if (m.size >= 1.2) {
          for (let j = 0; j < 18; j++) fragment(m.x, m.y, pick(0, tau), pick(22, 116), pick(.45, 1.1), j % 3)
        }
        continue
      }
      const x = m.x - (1 - t) * m.dx
      const y = m.y - (1 - t) * m.dy
      const trail = Math.min(t, .42)
      const endX = x - m.dx * trail
      const endY = y - m.dy * trail
      const alpha = Math.min(1, t * 6, (1 - t) * 5)
      const streak = ctx.createLinearGradient(x, y, endX, endY)
      streak.addColorStop(0, '#fff')
      streak.addColorStop(.25, m.color === 2 ? '#ffc0e6d9' : '#83ecffdc')
      streak.addColorStop(1, '#659bff00')
      ctx.strokeStyle = streak
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(endX, endY)
      ctx.lineWidth = m.size * 4
      ctx.globalAlpha = alpha * .17
      ctx.stroke()
      ctx.lineWidth = m.size
      ctx.globalAlpha = alpha
      ctx.stroke()
      glow(x, y, m.size * 13, alpha, m.color)
      if (m.size > 1.2) twinkle(x, y, 7, alpha)
    }
    for (let i = motes.length - 1; i >= 0; i--) {
      const p = motes[i]
      const t = time - p.start
      if (t >= p.life) { motes.splice(i, 1); continue }
      const fade = 1 - t / p.life
      const x = p.x + p.vx * t
      const y = p.y + p.vy * t + 23 * t * t
      glow(x, y, p.r * (.33 + fade), fade, p.sprite)
    }
  }
  function paint() {
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    ambient()
    paintComets()
    constellation()
    ctx.globalAlpha = 1
  }
  function tick(now) {
    if (now - last >= 32) {
      time += Math.min((now - last) / 1000, .07)
      last = now
      if (time >= nextStar) {
        comet(w * pick(.15, .85), h * pick(.35, .74), time, 1.1, 1, 1)
        nextStar = time + pick(4, 9)
      }
      paint()
    }
    if (visible && !paused) frame = requestAnimationFrame(tick)
  }
  function resize() {
    const scale = Math.min(devicePixelRatio || 1, 2)
    w = canvas.clientWidth || 1
    h = canvas.clientHeight || 1
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    paint()
  }
  function state(inView, stop) {
    visible = inView
    paused = stop
    cancelAnimationFrame(frame)
    if (!visible) return
    last = performance.now()
    paint()
    if (!paused) frame = requestAnimationFrame(tick)
  }
  function shower(x, y) {
    if (paused) {
      paint()
      for (let i = 0; i < 7; i++) twinkle(x + 33 * Math.cos(i), y + 22 * Math.sin(i), 6, .9)
      twinkle(x, y, 14, 1)
      return
    }
    for (let i = 0; i < 15; i++) fragment(x, y, pick(0, tau), pick(26, 100), pick(.4, 1), i % 3)
    comet(x, y, time, .72, 1.65, 1)
    for (let i = 1; i <= 7; i++) {
      comet(pick(.04, .92) * w, pick(.32, .9) * h, time + i * .16, pick(.53, 1.05), pick(.6, 1.45), i % 2 + 1)
    }
  }
  function trail(x, y) {
    if (paused || !visible) return
    const distance = lastX == null ? 1 : Math.hypot(x - lastX, y - lastY)
    const steps = Math.min(9, Math.max(1, Math.ceil(distance / 6)))
    for (let i = 1; i <= steps; i++) {
      const a = (lastX ?? x) + (x - (lastX ?? x)) * i / steps
      const b = (lastY ?? y) + (y - (lastY ?? y)) * i / steps
      fragment(a, b, pick(-2.4, -.7), pick(5, 60), pick(.4, 1.25), i % 3 ? 0 : 1)
    }
    lastX = x
    lastY = y
  }
  function point(x, y, dragging = false) {
    const added = addPoint(points, x, y, w, h, dragging)
    if (added) paint()
    return added
  }
  resize()
  return {
    state, resize, shower, trail, point,
    leave() { lastX = lastY = null },
    clear() { points.length = 0; paint() }
  }
}
