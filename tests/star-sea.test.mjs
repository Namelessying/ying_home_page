import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addPoint, createSea } from '../src/star-sea.js'

test('constellation uses relative positions, filters jitter, and bounds brush work', () => {
  const points = []
  assert.equal(addPoint(points, 100, 50, 400, 100), true)
  assert.deepEqual(points[0], { x: .25, y: .5 })
  assert.equal(addPoint(points, 101, 52, 400, 100), false)
  assert.equal(addPoint(points, 121, 50, 400, 100, true), false)
  assert.equal(addPoint(points, 135, 50, 400, 100, true), true)
  for (let i = 1; i <= 200; i++) addPoint(points, (i * 29) % 400, i, 400, 100)
  assert.equal(points.length, 90)
  assert.equal(points.at(-1).y, 1)
})

test('star canvas never schedules a frame off-screen or paused, and starts only one loop when resumed', t => {
  const frames = new Map()
  let serial = 0
  const context = new Proxy({ createRadialGradient: () => ({ addColorStop() {} }) }, {
    get(target, key) { return target[key] || (() => {}) }
  })
  const canvas = { clientWidth: 400, clientHeight: 100, getContext: () => context }
  const mocks = {
    document: { createElement: () => ({ getContext: () => context }) },
    devicePixelRatio: 3,
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial },
    cancelAnimationFrame(id) { frames.delete(id) }
  }
  for (const [key, mock] of Object.entries(mocks)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value: mock })
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key])
  }
  const sea = createSea(canvas)
  assert.equal(canvas.width, 800)
  assert.equal(frames.size, 0)
  sea.state(true, true)
  sea.shower(200, 100)
  assert.equal(frames.size, 0)
  sea.state(true, false)
  sea.state(true, false)
  assert.equal(frames.size, 1)
  sea.state(false, false)
  assert.equal(frames.size, 0)
  sea.state(true, false)
  sea.state(true, true)
  assert.equal(frames.size, 0)
  assert.equal(sea.point(110, 50), true)
  assert.equal(sea.point(110, 50), false)
  sea.clear()
  assert.equal(sea.point(110, 50), true)
})
