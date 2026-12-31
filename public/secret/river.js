// The untouched artwork remains a regular, centered object-fit: contain image.
// This surface is transparent unless the visitor actively plays with the lights.
;(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const room = document.querySelector('.main-container')
  const stage = byId('scene')
  const canvas = stage.querySelector('canvas')
  const modal = byId('modal')
  const girl = byId('girl-area')
  const note = byId('note')
  const initialNote = note.textContent
  const back = document.querySelector('.back-link')
  const closeButton = byId('close-btn')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const drawing = window.RiverLights(canvas)
  let gesture = null
  let frame = 0
  let clearTimer
  let open = false
  let view
  let taps = 0

  function clear() {
    cancelAnimationFrame(frame)
    clearTimeout(clearTimer)
    frame = 0
    gesture = null
    drawing.clear()
    canvas.hidden = true
  }
  function layout() {
    clear()
    const { width, height } = room.getBoundingClientRect()
    const w = Math.min(width, height * 16 / 9)
    const h = w * 9 / 16
    stage.style.width = w + 'px'
    stage.style.height = h + 'px'
    view = stage.getBoundingClientRect()
  }

  function animate(ms) {
    frame = 0
    if (drawing.paint(ms / 1000)) frame = requestAnimationFrame(animate)
    else canvas.hidden = true
  }
  function play() {
    canvas.hidden = false
    if (reduced.matches) {
      drawing.paint(performance.now() / 1000, true)
      clearTimeout(clearTimer)
      clearTimer = setTimeout(clear, 1550)
    } else if (!frame) {
      frame = requestAnimationFrame(animate)
    }
  }
  function point(e) {
    return {
      x: (e.clientX - view.left) / view.width * canvas.width,
      y: (e.clientY - view.top) / view.height * canvas.height
    }
  }
  function lightUp(target, position) {
    if (open) return
    const now = performance.now() / 1000
    if (['pearl','spire','sign'].includes(target)) {
      drawing.landmark(target, now)
    } else if (position.y > canvas.height * .711) {
      drawing.ripples(position,now)
    } else {
      drawing.launch(position,now,++taps)
    }
    play()
  }

  // Track a stroke separately from a tap so a touch drag never also fires a
  // rocket. The girl and the original invitation have their own native button.
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || e.target === girl || open) return
    const origin = point(e)
    gesture = { id: e.pointerId, target: e.target.id, origin, last: origin, moved: false }
    stage.setPointerCapture(e.pointerId)
  })
  stage.addEventListener('pointermove', e => {
    if (!gesture || gesture.id !== e.pointerId) return
    const pos = point(e)
    if (!gesture.moved && Math.hypot(pos.x - gesture.origin.x, pos.y - gesture.origin.y) * view.width / canvas.width < 6) return
    gesture.moved = true
    drawing.trail(gesture.last, pos, performance.now() / 1000)
    gesture.last = pos
    play()
  })
  stage.addEventListener('pointerup', e => {
    if (!gesture || gesture.id !== e.pointerId) return
    const active = gesture
    gesture = null
    if (!active.moved) lightUp(active.target, active.origin)
  })
  stage.addEventListener('lostpointercapture', () => { gesture = null })
  stage.addEventListener('pointercancel', () => { gesture = null })
  stage.addEventListener('click', e => {
    if (e.detail === 0 && e.target !== girl) {
      lightUp(e.target.id, { x: [120,480,292][taps % 3], y: 90 })
    }
  })

  function revealInvitation() {
    clear()
    open = true
    room.inert = back.inert = true
    modal.style.display = 'flex'
    note.textContent = initialNote
    closeButton.focus({ preventScroll: true })
  }
  function closeInvitation() {
    open = false
    modal.style.display = 'none'
    room.inert = back.inert = false
    girl.focus({ preventScroll: true })
  }
  girl.onclick = revealInvitation
  closeButton.onclick = closeInvitation
  modal.onclick = e => { if (e.target === modal) closeInvitation() }
  byId('group').onclick = async () => {
    const group = byId('group')
    try {
      await navigator.clipboard.writeText(group.textContent)
      note.textContent = '群号已复制'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(group)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      note.textContent = '群号已选中，可手动复制'
    }
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') return open ? closeInvitation() : clear()
    if (!['Enter',' '].includes(e.key)) return
    if (e.repeat) return e.preventDefault()
    if (e.target.matches('[role="button"]')) {
      e.preventDefault()
      e.target.click()
    }
  })
  window.addEventListener('resize', layout)
  window.addEventListener('pagehide', clear)
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear() })
  reduced.addEventListener('change', clear)
  layout()
})()
