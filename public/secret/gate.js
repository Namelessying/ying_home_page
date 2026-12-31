// The old invitation is a playful passphrase, not a login. Nothing is stored.
;(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const panel = byId('password-panel')
  const input = byId('password')
  const light = byId('light-area')
  const cursor = byId('firefly-cursor')
  const shade = byId('dark-overlay')
  const warning = byId('error-message')
  const phrase = document.querySelector('.panel-subtitle')
  const room = document.querySelector('.main-container')
  const back = document.querySelector('.back-link')
  const secret = phrase.textContent.match(/“([^”]+)”/)[1]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const submit = byId('submit-btn')
  let linger
  let shake
  let focusDelay

  // Keep the original opaque, full-viewport canvas at rest. Only pointer
  // input cuts a temporary pool of light through it to the local artwork.
  const veil = document.createElement('canvas')
  veil.style.cssText = 'position:absolute;inset:0;z-index:3;pointer-events:none'
  veil.setAttribute('aria-hidden','true')
  room.append(veil)
  const ctx = veil.getContext('2d')
  function darken() {
    clearTimeout(linger)
    ctx.fillStyle = '#000'
    ctx.fillRect(0,0,veil.width,veil.height)
    shade.style.backgroundColor = ''
  }
  function resize() {
    veil.width = innerWidth
    veil.height = innerHeight
    darken()
  }
  function reveal(x, y, pressed = false) {
    if (!panel.inert) return
    darken()
    const radius = Math.min(pressed ? 245 : 154, room.clientWidth * .36)
    const glow = ctx.createRadialGradient(x,y,0,x,y,radius)
    glow.addColorStop(0,'#000')
    glow.addColorStop(.38,'#000b')
    glow.addColorStop(1,'#0000')
    shade.style.backgroundColor = 'transparent'
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = glow
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
    ctx.globalCompositeOperation = 'source-over'
    linger = setTimeout(darken, pressed ? 1600 : 900)
  }
  resize()
  window.addEventListener('resize',resize)
  room.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0 && e.target !== light) reveal(e.clientX, e.clientY, true)
  })
  document.addEventListener('pointermove', e => {
    if (!e.isPrimary || !panel.inert) return
    cursor.style.left = e.clientX - 10 + 'px'
    cursor.style.top = e.clientY - 10 + 'px'
    if (e.target === room || e.target === room.querySelector('img')) {
      reveal(e.clientX, e.clientY, e.buttons === 1)
    } else darken()
  })
  room.addEventListener('pointerleave', darken)

  function open() {
    darken()
    panel.inert = false
    panel.classList.add('show')
    room.inert = back.inert = true
    // Touch keyboards need a synchronous gesture. Desktop preserves the
    // original focus timing at the end of the sheet's entrance.
    if (reduced.matches || matchMedia('(pointer: coarse)').matches) {
      input.focus({ preventScroll: true })
    } else {
      focusDelay = setTimeout(() => {
        if (!panel.inert && !panel.contains(document.activeElement)) input.focus()
      }, 500)
    }
  }
  function close() {
    clearTimeout(focusDelay)
    panel.classList.remove('show')
    input.value = ''
    warning.style.display = 'none'
    shake?.cancel()
    room.inert = back.inert = false
    panel.inert = true
    light.focus({ preventScroll: true })
  }
  function enter() {
    if (input.value === secret) {
      input.value = ''
      location.href = '../secret/easteregg.html'
      return
    }
    input.value = ''
    warning.style.display = 'block'
    input.focus({ preventScroll: true })
    if (reduced.matches || !panel.animate) return
    shake?.cancel()
    shake = panel.animate([0, -5, 5, -4, 4, 0].map(y => ({
      transform: 'translate(-50%,' + y + 'px)'
    })), { duration: 350 })
  }

  light.onclick = open
  byId('close-panel').onclick = close
  submit.onclick = enter
  phrase.onclick = () => {
    input.value = secret
    warning.style.display = 'none'
    input.focus({ preventScroll: true })
  }
  input.oninput = () => { warning.style.display = 'none' }
  document.addEventListener('click', e => {
    if (!panel.inert && !panel.contains(e.target) && e.target !== light) close()
  })
  document.addEventListener('keydown', e => {
    if (e.isComposing) return
    if (e.key === 'Escape' && !panel.inert) return close()
    if (e.key === 'Enter' && e.target === input) {
      e.preventDefault()
      if (!e.repeat) enter()
    } else if (['Enter', ' '].includes(e.key) && e.target.matches('[role="button"]')) {
      e.preventDefault()
      if (!e.repeat) e.target.click()
    }
  })
  window.addEventListener('pagehide', () => {
    input.value = ''
    darken()
  })
})()
