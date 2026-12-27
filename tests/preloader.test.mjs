import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Exercise the setup functions with a controlled poster and clock.
const app = readFileSync('src/App.vue', 'utf8')
const preloader = app.slice(app.indexOf('let dreamProgressTimer'), app.indexOf('function setClearMode'))

function setup(complete = false, search = '') {
  const poster = Object.assign(new EventTarget(), { complete, naturalWidth: complete ? 1600 : 0 })
  const timers = new Map()
  let next = 0
  function add(fn, delay) { timers.set(++next, { fn, delay }); return next }
  const clear = id => timers.delete(id)
  const ctx = {
    AbortController, URLSearchParams, reducedMotion: false, performance: { now: () => 0 },
    window: { location: { search }, setInterval: add, setTimeout: add, clearInterval: clear, clearTimeout: clear },
    document: { readyState: 'interactive', querySelector: () => poster },
    dreamOpen: { value: false }, dreamMode: { value: 'pure' }, dreamProgress: { value: 0 }
  }
  runInNewContext(preloader + '\nmaybeStartColdPreloader()', ctx)
  function fire(ms) {
    const entry = [...timers].find(([, task]) => task.delay === ms)
    assert.ok(entry, 'expected timer at ' + ms)
    timers.delete(entry[0])
    entry[1].fn()
  }
  return { ...ctx, poster, timers, fire }
}

test('a cached poster skips the overlay without waiting for window load, except for explicit preview', () => {
  const cached = setup(true)
  assert.equal(cached.dreamOpen.value, false)
  assert.equal(cached.timers.size, 0)
  assert.equal(setup(true, '?loading=1').dreamOpen.value, true)
})

test('skipping the loader cancels both the poster and fallback before opening the pure stage', () => {
  const p = setup()
  assert.equal(p.dreamOpen.value, true)
  const fallback = [...p.timers.values()].find(task => task.delay === 4200)
  p.closeDreamStage()
  p.openDreamStage('pure')
  p.poster.dispatchEvent(new Event('load'))
  fallback.fn()
  assert.equal(p.timers.size, 0)
  assert.equal(p.dreamOpen.value, true)
  assert.equal(p.dreamMode.value, 'pure')
})

test('load, error and timeout each finish the cold overlay exactly once', () => {
  for (const outcome of ['load', 'error', 'timeout']) {
    const p = setup()
    if (outcome === 'timeout') p.fire(4200)
    else p.poster.dispatchEvent(new Event(outcome))
    p.fire(720)
    assert.equal(p.dreamProgress.value, 100)
    p.fire(240)
    assert.equal(p.dreamOpen.value, false)
    assert.equal(p.timers.size, 0)
  }
})
