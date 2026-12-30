import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { embedUploads } from '../scripts/versioned-media.mjs'

const read = path => readFileSync(path, 'utf8')
const feed = JSON.parse(read('public/data/bilibili-latest.json'))
const config = JSON.parse(read('src/data/mmd.json'))
const script = read('src/components/MmdSection.vue')
const logic = script.slice(script.indexOf('let pendingFeed'), script.indexOf('defineExpose('))
const markup = /<script type="application\/json" id="bili-snapshot">(.*?)<\/script>/
const tick = () => new Promise(resolve => setImmediate(resolve))

test('the production homepage includes the exact release feed without inserting executable HTML', () => {
  assert.deepEqual(JSON.parse(read('dist/index.html').match(markup)[1]), feed)
  const sample = { title: '</script><p>$&</p><!--' }
  const html = embedUploads('<body></body>', sample)
  assert.ok(!html.includes('<p>'))
  assert.deepEqual(JSON.parse(html.match(markup)[1]), sample)
  for (const v of feed.items) assert.ok(readFileSync('dist' + v.cover).length > 512)
})

function gallery(fetch, initial = feed, defer = false) {
  const timers = new Map()
  const window = Object.assign(new EventTarget(), {
    setTimeout(fn, ms) { timers.set(fn, ms); return fn },
    clearTimeout(fn) { timers.delete(fn) }
  })
  const document = Object.assign(new EventTarget(), {
    hidden: false, getElementById: () => ({ textContent: JSON.stringify(initial) })
  })
  const ctx = {
    document, window, fetch, AbortController, mmdData: config,
    masterpieceBvids: new Set(config.masterpieces.map(v => v.bvid)),
    latestList: { value: [] }, nearby: { value: false }, observer: null,
    closeTimer: null, lbVisible: { value: false },
    onMounted: fn => { ctx.start = fn }, onBeforeUnmount: fn => { ctx.stop = fn }
  }
  if (defer) {
    window.location = { hash: '#bookshelf' }
    window.IntersectionObserver = ctx.IntersectionObserver = class {
      constructor(fn) { ctx.enter = () => fn([{ isIntersecting: true }]) }
      observe() {}
      disconnect() {}
    }
    ctx.section = { value: {} }
  }
  runInNewContext(logic, ctx)
  ctx.start()
  return Object.assign(ctx, { timers, async fire(ms) {
    const timer = [...timers].find(([, delay]) => delay === ms)
    assert.ok(timer, 'missing timer ' + ms)
    timers.delete(timer[0])
    timer[0]()
    await tick()
  } })
}

test('503 and invalid data leave all six cards visible, retries adopt a newer release', async () => {
  const newer = structuredClone(feed)
  newer.updatedAt = new Date(Date.parse(feed.updatedAt) + 10000).toISOString()
  newer.items[0].title = '新标题'
  newer.items[0].url = 'https://example.org/'
  const replies = [{ ok: false }, Response.json({ ...feed, items: [feed.items[0]] }), Response.json(newer)]
  const g = gallery(async () => replies.shift())
  assert.equal(g.latestList.value.length, 6)
  await tick()
  await g.fire(3000)
  assert.equal(g.latestList.value.length, 6)
  await g.fire(15000)
  assert.equal(g.latestList.value[0].title, '新标题')
  assert.equal(g.latestList.value[0].url, feed.items[0].url)
  assert.deepEqual([...g.timers.values()], [300000])
  assert.equal(g.acceptSnapshot(feed), false)
  g.stop()
  assert.equal(g.timers.size, 0)
})

test('reject duplicate, wrong account, older, unsorted, misplaced or incomplete uploads as a batch', async () => {
  const g = gallery(async () => Response.json(feed))
  await tick()
  const original = g.latestList.value
  for (const change of [
    d => { d.uid = '0' },
    d => { d.items[0].title = '' },
    d => { d.items[0].created-- },
    d => { d.items[5] = d.items[4] },
    d => { d.items[0].cover = 'https://other.example/cover.jpg' },
    d => { d.items[1].cover = d.items[0].cover },
    d => d.items.reverse(),
    d => d.items.pop()
  ]) {
    const bad = structuredClone(feed)
    bad.updatedAt = new Date(Date.parse(feed.updatedAt) + 10000).toISOString()
    change(bad)
    assert.equal(g.acceptSnapshot(bad), false)
    assert.equal(g.latestList.value, original)
  }
  g.stop()
})

test('timed-out refresh is retried, concurrent events coalesce, unmount cancels all work', async () => {
  let calls = 0
  const g = gallery((url, { signal }) => new Promise((_, reject) => {
    calls++
    signal.addEventListener('abort', () => reject(signal.reason))
  }))
  g.window.dispatchEvent(new Event('online'))
  assert.equal(calls, 1)
  await g.fire(15000)
  await g.fire(3000)
  assert.equal(calls, 2)
  assert.equal(g.latestList.value.length, 6)
  g.stop()
  await tick()
  g.window.dispatchEvent(new Event('online'))
  assert.equal(calls, 2)
  assert.equal(g.timers.size, 0)
})

test('deep links get the feed layout before any gallery or cover request', async () => {
  let requests = 0
  const g = gallery(async () => {
    requests++
    return { ok: true, json: async () => feed }
  }, feed, true)
  assert.equal(g.latestList.value.length, 6)
  assert.equal(g.nearby.value, false)
  assert.equal(requests, 0)
  assert.ok(script.includes('<img v-if="nearby" class="sync-thumb"'))
  g.enter()
  await tick()
  assert.equal(g.nearby.value, true)
  assert.equal(requests, 1)
  g.stop()
})
