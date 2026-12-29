import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { nextTick } from 'vue'
import { allowWallpaper } from '../src/composables/mediaNetwork.js'

const script = readFileSync('src/components/BackgroundStage.vue', 'utf8')
  .split('<script setup>')[1].split('</script>')[0].replace(/^import .*$/gm, '')
const tick = () => new Promise(resolve => setImmediate(resolve))

async function setup(t) {
  let now = 1000
  const props = { suspended: false }
  let sync
  const timers = new Map()
  const document = Object.assign(new EventTarget(), { hidden: false })
  const net = new EventTarget()
  const window = Object.assign(new EventTarget(), {
    navigator: { onLine: true },
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    setTimeout(fn, ms) { timers.set(fn, now + ms); return fn },
    clearTimeout(fn) { timers.delete(fn) }
  })
  const video = {
    url: 'https://example.org/film.webm', requests: 0, plays: 0,
    readyState: 4, paused: true, currentTime: 5.25,
    get src() { return this.url },
    set src(url) { this.url = url; this.load() },
    pause() { this.paused = true },
    load() {
      this.requests++
      this.currentTime = 0
      this.paused = true
      this.error = null
      this.readyState = 0
    },
    play() { this.plays++; this.paused = false }
  }
  const ctx = {
    video, window, document, URL, Date: { now: () => now }, nextTick, allowWallpaper,
    defineProps: () => props, watch: (get, fn) => { sync = fn },
    ref: value => ({ value }), connection: () => net,
    onMounted: fn => { ctx.mount = fn }, onBeforeUnmount: fn => { ctx.unmount = fn }
  }
  runInNewContext(script + '\nvideoRef.value = video', ctx)
  ctx.mount()
  t.after(ctx.unmount)
  await tick()
  return {
    video, window, document, net, timers,
    suspend(value) { props.suspended = value; return sync() },
    key() { document.dispatchEvent(new Event('keydown')) },
    online() { window.dispatchEvent(new Event('online')) },
    fail(code = 2) {
      video.error = { code }
      video.readyState = 0
      video.paused = true
      ctx.onVideoError({ target: video })
    },
    async advance(ms) {
      now += ms
      for (const [fn, at] of timers) {
        if (at > now) continue
        timers.delete(fn)
        fn()
      }
      await tick()
    }
  }
}

test('the full-screen stage pauses the wallpaper until exit, even across clicks and reconnection', async t => {
  const p = await setup(t)
  await p.suspend(true)
  p.key()
  p.online()
  await tick()
  assert.equal(p.video.paused, true)
  assert.equal(p.video.plays, 1)
  await p.suspend(false)
  assert.equal(p.video.plays, 2)
  assert.equal(p.video.requests, 0)
  assert.equal(p.video.currentTime, 5.25)
})

test('a second network failure can recover on a throttled gesture without losing position', async t => {
  const p = await setup(t)
  p.fail()
  p.key()
  assert.equal(p.video.requests, 0)
  await p.advance(1800)
  assert.equal(p.video.requests, 1)
  assert.equal(p.video.currentTime, 5.25)
  assert.match(p.video.src, /\?direct=1$/)
  p.video.currentTime = 0
  p.fail()
  p.net.dispatchEvent(new Event('change'))
  await p.advance(30000)
  assert.equal(p.video.requests, 1)
  p.key()
  await tick()
  assert.equal(p.video.requests, 2)
  assert.equal(p.video.currentTime, 5.25)
  assert.equal(p.video.paused, false)
  p.fail()
  p.key()
  await p.advance(14999)
  p.key()
  assert.equal(p.video.requests, 2)
  await p.advance(1)
  p.key()
  await tick()
  assert.equal(p.video.requests, 3)
})

test('online restores a failed wallpaper once, defers hidden work and leaves active streams alone', async t => {
  const p = await setup(t)
  p.online()
  await tick()
  assert.equal(p.video.plays, 1)
  p.fail()
  await p.advance(1800)
  p.fail()
  p.window.navigator.onLine = false
  p.key()
  p.document.hidden = true
  p.window.navigator.onLine = true
  p.online()
  await tick()
  assert.equal(p.video.requests, 1)
  p.document.hidden = false
  p.document.dispatchEvent(new Event('visibilitychange'))
  await tick()
  assert.equal(p.video.requests, 2)
  assert.equal(p.video.currentTime, 5.25)
  assert.equal(p.video.paused, false)
  p.fail()
  await p.advance(1800)
  assert.equal(p.video.requests, 3)
  p.fail()
  await p.advance(30000)
  assert.equal(p.video.requests, 3)
})

test('unsupported video never enters a reload loop on key, network or tab events', async t => {
  const p = await setup(t)
  p.fail(4)
  await p.advance(1800)
  p.fail(4)
  p.key()
  p.online()
  p.document.dispatchEvent(new Event('visibilitychange'))
  await p.advance(30000)
  assert.equal(p.video.requests, 1)
  assert.equal(p.timers.size, 0)
})

test('off-screen preview waits for proximity and reuses its video after returning', async t => {
  const source = readFileSync('src/components/ExtrasSection.vue', 'utf8').split('<script setup>')[1]
    .split('</script>')[0].replace(/^import .*$/gm, '')
  let notify, sync
  const props = { suspended: false }
  const video = {
    plays: 0, paused: true, pause() { this.paused = true },
    async play() { this.paused = false; this.plays++ }
  }
  class Observer {
    constructor(fn) { notify = fn }
    observe(el) { assert.equal(el, video) }
    disconnect() {}
  }
  const document = Object.assign(new EventTarget(), { hidden: false })
  const ctx = {
    document, video, window: { IntersectionObserver: Observer }, IntersectionObserver: Observer,
    defineEmits() {}, defineProps: () => props, watch: (get, cb) => { sync = cb },
    ref: value => ({ value }), nextTick, onMounted: fn => { ctx.mount = fn }, onBeforeUnmount: fn => { ctx.stop = fn }
  }
  runInNewContext(source + '\npreview.value = video; this.loaded = loaded', ctx)
  ctx.mount()
  t.after(ctx.stop)
  notify([{ isIntersecting: false }])
  assert.equal(ctx.loaded.value, false)
  notify([{ isIntersecting: true }])
  await tick()
  assert.equal(video.plays, 1)
  props.suspended = true
  await sync()
  assert.equal(video.paused, true)
  props.suspended = false
  document.hidden = true
  await sync()
  assert.equal(video.plays, 1)
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(video.plays, 2)
  notify([{ isIntersecting: false }])
  assert.equal(video.paused, true)
  assert.equal(ctx.loaded.value, true)
})

test('the stage can cycle through both overrides and back to automatic from either theme', () => {
  const code = readFileSync('src/components/DreamStageOverlay.vue', 'utf8')
  const cycle = code.slice(code.indexOf('function cycleThemeOverride'), code.indexOf('function bumpUi'))
  for (const mode of ['dark', 'light']) {
    const ctx = { localThemeOverride: { value: 'auto' }, siteTheme: { value: mode } }
    runInNewContext(cycle, ctx)
    for (const expected of [mode === 'dark' ? 'light' : 'dark', mode, 'auto']) {
      ctx.cycleThemeOverride()
      assert.equal(ctx.localThemeOverride.value, expected)
    }
  }
})
