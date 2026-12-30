import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { createRenderer, nextTick, reactive, ref } from 'vue'
import { useMusicPlayer } from '../src/composables/useMusicPlayer.js'
import { onlyOneRoute, songSources } from '../src/composables/musicSources.js'
import { allowWallpaper } from '../src/composables/mediaNetwork.js'

const read = path => readFileSync(path, 'utf8')
const data = JSON.parse(read('src/data/music.json'))
const tick = () => new Promise(resolve => setImmediate(resolve))

test('production media are byte-identical, versioned and shared by preload and picture', () => {
  const files = readdirSync('dist/media')
  const originals = new Set(readdirSync('public', { recursive: true })
    .filter(path => /\.(mp3|mp4|webm|woff2|webp|png|jpe?g)$/i.test(path))
    .map(path => createHash('sha256').update(readFileSync('public/' + path)).digest('hex')))
  for (const file of files) {
    const hash = createHash('sha256').update(readFileSync('dist/media/' + file)).digest('hex')
    assert.ok(originals.has(hash), file)
    assert.equal(file.split('.').at(-2), hash.slice(0, 16))
  }
  const main = read('dist/index.html')
  assert.ok(main.includes('<style data-home>'))
  assert.doesNotMatch(main, /<link rel="stylesheet"/)
  assert.ok(main.indexOf('rel="preload"') < main.indexOf('<style'))
  const entry = main.match(/<script type="module"[^>]* src="(\/assets\/index-[\w-]+\.js)"/)?.[1]
  assert.ok(entry, 'production HTML loads the homepage entry')
  const js = read('dist' + entry)
  for (const file of ['poster', 'image']) {
    const url = '/media/' + files.find(name => name.startsWith(file + '.'))
    assert.ok(main.includes('href="' + url + '"'))
    for (const prefix of ['', 'friends/', 'messageboard/', 'notes/', 'thoughts/']) {
      const html = read('dist/' + prefix + 'index.html')
      assert.ok(html.includes((file === 'poster' ? 'src' : 'srcset') + '="' + url + '"'))
      assert.doesNotMatch(html, /\/img\/wallpaper|\/fonts\/local-fonts.css/)
    }
  }
  const av = files.filter(file => /\.(mp3|webm)$/.test(file))
  assert.equal(av.length, data.localTracks.length + 1)
  for (const file of av) assert.ok(js.includes('/media/' + file))
  assert.doesNotMatch(js, /\/img\/wallpaper|\/music\/[^"]+\.mp3/)
  assert.equal(new Set([...main.matchAll(/Plus Jakarta Sans.*?url\("(.+?)"\)/g)].map(m => m[1])).size, 1)
})

test('desktop playback ignores network estimates but respects explicit preferences', () => {
  assert.equal(allowWallpaper(undefined, false, false), true)
  for (const effectiveType of ['slow-2g', '2g', '3g', '4g']) {
    const net = { effectiveType, downlink: 1 }
    assert.equal(allowWallpaper(net, false, false), true)
    assert.equal(allowWallpaper({ ...net, saveData: true }, false, false), false)
    assert.equal(allowWallpaper(net, true, false), false)
    assert.equal(allowWallpaper(net, false, true), false)
  }
})

function player(t, saved = {}, playback = null, resolver) {
  const sounds = []
  const prefs = reactive({ trackIndex: 0, volume: 65, neteaseEnabled: false, ...saved })
  const open = ref(false)
  const hooks = {}
  const events = []
  const listeners = {
    addEventListener(key, fn) { hooks[key] = fn },
    removeEventListener(key) { delete hooks[key] }
  }
  const ctx = { window: { setTimeout, clearTimeout, ...listeners,
    requestIdleCallback(fn) { ctx.warm = fn }, cancelIdleCallback() {} },
    document: { readyState: 'complete', hidden: false, ...listeners },
    localStorage: {
      getItem() { return JSON.stringify(playback) },
      setItem(key, value) { playback = JSON.parse(value) }
    },
    Audio: class {
      constructor() { this.currentTime = this.readyState = 0; this.paused = true; sounds.push(this) }
      metadata(duration = 207) { this.readyState = 1; this.duration = duration; this.onloadedmetadata() }
      getAttribute() { return this.src }
      removeAttribute() { this.src = '' }
      play() { this.paused = false; return new Promise((ok, fail) => Object.assign(this, { ok, fail })) }
      pause() { this.paused = true }
      load() {}
    },
    fetch: (_, { signal }) => new Promise(resolve => {
      ctx.signal = signal
      ctx.respond = items => resolve({ ok: true, json: async () => items })
    })
  }
  const net = { saveData: false }
  const original = new Map()
  for (const [target, key, value] of [...Object.keys(ctx).map(k => [globalThis, k, ctx[k]]), [navigator, 'connection', net]]) {
    original.set(key, [target, Object.getOwnPropertyDescriptor(target, key)])
    Object.defineProperty(target, key, { configurable: true, value })
  }
  let p
  const app = createRenderer({ createComment: () => ({}), insert() {}, remove() {}, parentNode() {}, nextSibling() {} })
    .createApp({ setup() { p = useMusicPlayer(data, prefs, open, (...args) => events.push(args), resolver); return () => null } })
  app.mount({})
  t.after(() => {
    app.unmount()
    for (const [key, [target, desc]] of original) {
      if (desc) Object.defineProperty(target, key, desc)
      else delete target[key]
    }
  })
  return { ...p, sounds, prefs, open, ctx, net, hooks, events, saved: () => playback }
}

test('save-data, idle preload, resume, selected track reuse, rapid switches', async t => {
  const p = player(t)
  p.net.saveData = true
  p.ctx.warm()
  assert.equal(p.sounds.length, 0)
  p.net.saveData = false
  p.open.value = true
  await nextTick()
  assert.equal(p.sounds[0].preload, 'metadata')
  p.togglePlay()
  p.sounds[0].ok()
  await tick()
  assert.equal(p.state.value, 'playing')
  p.playTrack(0)
  p.togglePlay()
  p.togglePlay()
  assert.equal(p.sounds.length, 1)
  p.playTrack(1)
  p.sounds[0].fail(new Error('interrupted'))
  p.sounds[1].ok()
  await tick()
  assert.equal(p.problem.value, '')
  assert.equal(p.currentTrack.value.title, 'Memories')
  assert.equal(p.state.value, 'playing')
})

const remote = [1, 2].map(id => ({ name: 'cloud' + id, url: 'https://example.org/api?id=' + id }))

test('3g waits for the listener to open the player and still honours save-data', async t => {
  const p = player(t)
  p.net.effectiveType = '3g'
  p.ctx.warm()
  assert.equal(p.sounds.length, 0)
  p.net.saveData = true
  p.open.value = true
  await nextTick()
  assert.equal(p.sounds.length, 0)
  p.open.value = false
  await nextTick()
  p.net.saveData = false
  p.open.value = true
  await nextTick()
  assert.equal(p.sounds[0].preload, 'metadata')
})

test('stalled local startup retries once and late timeouts cannot restart paused audio', async t => {
  const p = player(t)
  const timers = []
  p.ctx.window.setTimeout = (fn, delay) => { timers.push({ fn, delay }) }
  p.playTrack(0)
  assert.equal(timers[0].delay, 8000)
  timers[0].fn()
  const retry = p.sounds[1]
  assert.equal(retry.src, data.localTracks[0].url + '?direct=1')
  assert.equal(timers[1].delay, 15000)
  retry.ok()
  await tick()
  retry.onwaiting()
  const late = timers.at(-1)
  p.togglePlay()
  late.fn()
  assert.equal(p.sounds.length, 2)
  assert.equal(p.state.value, 'paused')
  assert.equal(p.saved().autoplay, false)
})

test('first visit is quiet, a single acceptance plays, saves and advances with no further clicks', async t => {
  const p = player(t)
  assert.equal(p.sounds.length, 0)
  p.ctx.warm()
  const first = p.sounds[0]
  assert.equal(first.paused, true)
  first.metadata()
  p.playTrack(0, { openOnError: true })
  assert.equal(first.paused, false)
  first.ok()
  await tick()
  assert.equal(p.duration.value, 207)
  first.currentTime = 3.25
  first.ontimeupdate()
  assert.deepEqual(p.saved(), { key: data.localTracks[0].url, time: 3.25, autoplay: true })
  first.currentTime = 4.1
  p.ctx.document.hidden = true
  p.hooks.visibilitychange()
  assert.equal(p.saved().time, 4.1)
  first.currentTime = 4.6
  p.hooks.pagehide()
  assert.equal(p.saved().time, 4.6)
  first.onended()
  assert.equal(p.currentTrack.value.title, 'Memories')
  assert.equal(p.position.value, 0)
  assert.equal(p.sounds[1].paused, false)
  p.sounds[1].ok()
  await tick()
  assert.equal(p.saved().key, data.localTracks[1].url)
})

test('returning while playing restores after metadata, persists seeks and respects an explicit pause', async t => {
  const p = player(t, {}, { key: data.localTracks[1].url, time: 63.7, autoplay: true })
  const audio = p.sounds[0]
  assert.equal(audio.src, data.localTracks[1].url)
  assert.equal(audio.paused, false)
  p.hooks.pagehide()
  assert.equal(p.saved().time, 63.7)
  audio.metadata(172.8)
  assert.equal(audio.currentTime, 63.7)
  audio.ok()
  await tick()
  p.seek(99.5)
  assert.equal(audio.currentTime, 99.5)
  assert.equal(p.saved().time, 99.5)
  audio.currentTime = 100.5
  p.togglePlay()
  p.hooks.pagehide()
  assert.deepEqual(p.saved(), { key: audio.src, time: 100.5, autoplay: false })
  p.seek(55)
  assert.equal(audio.paused, true)
  assert.equal(p.saved().autoplay, false)
  assert.equal(p.saved().time, 55)
})

test('paused visit remembers the position without resuming or seeking stale tracks', async t => {
  const p = player(t, {}, { key: data.localTracks[2].url, time: 44, autoplay: false })
  assert.equal(p.position.value, 44)
  assert.equal(p.sounds.length, 0)
  p.ctx.warm()
  p.sounds[0].metadata(154)
  assert.equal(p.sounds[0].paused, true)
  assert.equal(p.sounds[0].currentTime, 44)
  const stale = p.sounds[0].ontimeupdate
  p.playTrack(1)
  stale()
  assert.equal(p.position.value, 0)
  assert.equal(p.duration.value, 0)
  p.sounds[1].metadata(172)
  assert.equal(p.sounds[1].currentTime, 0)
})

test('autoplay denial offers one-click resume and keeps the saved time', async t => {
  const p = player(t, {}, { key: data.localTracks[0].url, time: 61, autoplay: true })
  const audio = p.sounds[0]
  audio.fail({ name: 'NotAllowedError' })
  await tick()
  assert.equal(p.state.value, 'blocked')
  assert.deepEqual(p.events.at(-1), ['resume-required', '羽根'])
  assert.equal(p.saved().time, 61)
  p.playTrack(0, { openOnError: true })
  audio.metadata()
  audio.ok()
  await tick()
  assert.equal(audio.currentTime, 61)
  assert.equal(p.state.value, 'playing')
})

test('retry a broken local stream once at its last position and ignore late errors', async t => {
  const p = player(t)
  p.playTrack(2)
  const audio = p.sounds[0]
  audio.metadata(154)
  audio.ok()
  await tick()
  audio.currentTime = 33.5
  audio.ontimeupdate()
  audio.error = { code: 2 }
  const stale = audio.onerror
  audio.onerror()
  const retry = p.sounds[1]
  assert.equal(retry.src, data.localTracks[2].url + '?direct=1')
  retry.metadata(154)
  assert.equal(retry.currentTime, 33.5)
  stale()
  retry.error = { code: 2 }
  retry.onerror()
  assert.equal(p.sounds.length, 2)
  assert.equal(p.state.value, 'error')
})

test('resume a cloud track by ID after the asynchronous list arrives, never the local placeholder', async t => {
  const p = player(t, { neteaseEnabled: true }, { key: 'netease:2', time: 22, autoplay: true })
  p.ctx.warm()
  assert.equal(p.sounds.length, 0)
  p.ctx.respond(remote)
  await tick()
  assert.equal(p.sounds[0].src, remote[1].url)
  p.sounds[0].metadata(100)
  assert.equal(p.sounds[0].currentTime, 22)
  assert.equal(p.sounds[0].paused, false)
})

test('late response after opt-out cannot restore cloud tracks', async t => {
  const p = player(t)
  p.prefs.neteaseEnabled = true
  const pending = p.onNeteaseToggle()
  p.prefs.neteaseEnabled = false
  p.onNeteaseToggle()
  assert.equal(p.ctx.signal.aborted, true)
  p.ctx.respond(remote)
  await pending
  assert.equal(p.playlist.value.length, 3)
  assert.equal(p.listNote.value, '')
})

test('restore cloud choice by ID after reordering, recover from bad external audio', async t => {
  const p = player(t, { neteaseEnabled: true, trackIndex: 4, neteaseTrackId: '1' })
  p.ctx.respond(remote)
  await tick()
  assert.equal(p.currentTrack.value.title, 'cloud1')
  p.togglePlay()
  p.sounds[0].fail(new Error('404'))
  await tick()
  assert.match(p.problem.value, /外部音源/)
  p.playTrack(0)
  p.sounds[1].ok()
  await tick()
  assert.equal(p.state.value, 'playing')
  assert.equal(p.problem.value, '')
  assert.equal(p.prefs.neteaseTrackId, '')
})

test('a manual choice wins while loading a remembered playlist', async t => {
  const p = player(t, { neteaseEnabled: true, trackIndex: 4 })
  p.playTrack(1)
  p.ctx.respond(remote)
  await tick()
  assert.equal(p.trackIndex.value, 1)
})

function worker() {
  const handlers = {}
  const memory = new Map()
  const cache = {
    match: async url => memory.get(url)?.clone(),
    put: async (url, response) => memory.set(url, response),
    keys: async () => [...memory.keys()].map(url => ({ url })),
    delete: async key => memory.delete(key.url)
  }
  const self = { location: { origin: 'https://fixture.test' }, addEventListener: (n, f) => { handlers[n] = f } }
  const ctx = { self, URL, Response, Blob, Headers, ReadableStream, AbortController, caches: { open: async () => cache } }
  runInNewContext(read('public/media-cache.js'), ctx)
  return {
    memory, ctx,
    get(range, path = '/media/test.abcdefabcdef1234.mp3') {
      const result = {}
      handlers.fetch({
        request: { method: 'GET', destination: 'audio', url: new URL(path, self.location.origin).href,
          headers: new Headers(range ? { Range: range } : {}) },
        waitUntil(p) { result.wait = p },
        respondWith(p) { result.response = p }
      })
      return result
    }
  }
}

test('stream one complete 206, then serve normal, open-ended, suffix and invalid ranges offline', async () => {
  const sw = worker()
  sw.ctx.fetch = () => new Response('abcdef', { status: 206, headers: {
    'Content-Range': 'bytes 0-5/6', 'Content-Length': '6', 'Content-Type': 'audio/mpeg' } })
  const first = sw.get('bytes=0-')
  assert.equal(await (await first.response).text(), 'abcdef')
  await first.wait
  assert.equal(sw.memory.size, 1)
  sw.ctx.fetch = () => assert.fail('unexpected network request')
  for (const [range, code, expected, header] of [
    [null, 200, 'abcdef', null], ['bytes=1-3', 206, 'bcd', 'bytes 1-3/6'],
    ['bytes=-2', 206, 'ef', 'bytes 4-5/6'], ['bytes=3-', 206, 'def', 'bytes 3-5/6'],
    ['bytes=9-', 416, '', 'bytes */6']
  ]) {
    const response = await sw.get(range).response
    assert.equal(response.status, code)
    assert.equal(response.headers.get('content-range'), header)
    assert.equal(await response.text(), expected)
  }
  assert.equal(sw.get('bytes=0-1,3-4').response, undefined)
  assert.equal(sw.get(null, '/').response, undefined)
  assert.equal(sw.get(null, 'https://other.test/media/test.abcdefabcdef1234.mp3').response, undefined)
})

test('partial responses, abandoned streams and truncated files are never persisted', async () => {
  const sw = worker()
  for (const [value, size, range] of [['abc', '3', 'bytes 0-2/6'], ['abc', '6', 'bytes 0-5/6']]) {
    sw.ctx.fetch = () => new Response(value, { status: 206, headers: {
      'Content-Range': range, 'Content-Length': size, 'Content-Type': 'audio/mpeg' } })
    const load = sw.get('bytes=0-')
    const response = await load.response
    if (Number(size) > value.length) await assert.rejects(response.text(), /Incomplete media stream/)
    else assert.equal(await response.text(), value)
    await load.wait
    assert.equal(sw.memory.size, 0)
  }
  sw.ctx.fetch = () => new Response('abcdef', { headers: { 'Content-Length': '6', 'Content-Type': 'audio/mpeg' } })
  const abandoned = sw.get(null)
  await (await abandoned.response).body.cancel()
  await abandoned.wait
  assert.equal(sw.memory.size, 0)
})

test('open-ended start uses one ordinary GET, delivers 206 and preserves native seek requests', async () => {
  const sw = worker()
  const calls = []
  sw.ctx.fetch = async (input, options) => {
    calls.push({ input, options })
    return new Response('abcdef', { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '6' } })
  }
  const initial = sw.get('bytes=0-')
  const res = await initial.response
  assert.equal(res.status, 206)
  assert.equal(res.headers.get('Content-Range'), 'bytes 0-5/6')
  assert.equal(await res.text(), 'abcdef')
  await initial.wait
  assert.equal(calls.length, 1)
  assert.equal(typeof calls[0].input, 'string')
  assert.equal(calls[0].options.mode, 'same-origin')
  assert.equal(calls[0].options.headers, undefined)
  sw.memory.clear()
  sw.ctx.fetch = async input => {
    assert.equal(input.headers.get('range'), 'bytes=3-')
    return new Response('def', { status: 206, headers: {
      'Content-Length': '3', 'Content-Range': 'bytes 3-5/6', 'Content-Type': 'audio/mpeg'
    } })
  }
  const seek = sw.get('bytes=3-')
  assert.equal(await (await seek.response).text(), 'def')
  await seek.wait
  assert.equal(sw.memory.size, 0)
})

test('resume a broken download from the exact missing byte, never join different versions', async () => {
  for (const changed of [false, true]) {
    const sw = worker()
    let requests = 0
    sw.ctx.fetch = async (url, options) => {
      requests++
      if (requests === 1) {
        return new Response(new ReadableStream({
          start(controller) { controller.enqueue(new TextEncoder().encode('abc')) },
          pull(controller) { controller.error(new Error('disconnected')) }
        }), { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '6', etag: '"v1"' } })
      }
      assert.equal(options.headers.Range, 'bytes=3-')
      assert.equal(options.headers['If-Range'], '"v1"')
      return new Response('def', { status: 206, headers: {
        'Content-Type': 'audio/mpeg', 'Content-Length': '3', 'Content-Range': 'bytes 3-5/6',
        etag: changed ? '"v2"' : '"v1"'
      } })
    }
    const load = sw.get('bytes=0-')
    const res = await load.response
    if (changed) await assert.rejects(res.text(), /Invalid media continuation/)
    else assert.equal(await res.text(), 'abcdef')
    await load.wait
    assert.equal(requests, 2)
    assert.equal(sw.memory.size, changed ? 0 : 1)
  }
})

function segment(body, range, length, etag = '"v1"') {
  return new Response(body, { status: 206, headers: {
    'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes ' + range,
    'Content-Length': String(length), ...(etag ? { etag } : {})
  } })
}

test('a truncated seek resumes at the absolute offset and stops at the requested end', async () => {
  for (const [range, span, first, missing, tail, expected] of [
    ['bytes=3-', '3-5/6', 'd', '4-5', 'ef', 'def'],
    ['bytes=1-3', '1-3/6', 'bc', '3-3', 'd', 'bcd'],
    ['bytes=-4', '2-5/6', 'cd', '4-5', 'ef', 'cdef']
  ]) {
    const sw = worker()
    let calls = 0
    sw.ctx.fetch = async (input, options) => {
      if (++calls === 1) {
        assert.equal(input.headers.get('range'), range)
        return segment(first, span, expected.length)
      }
      assert.equal(options.headers.Range, 'bytes=' + missing)
      assert.equal(options.headers['If-Range'], '"v1"')
      return segment(tail, missing + '/6', tail.length)
    }
    const load = sw.get(range)
    const res = await load.response
    assert.equal(res.headers.get('content-range'), 'bytes ' + span)
    assert.equal(await res.text(), expected)
    await load.wait
    assert.equal(calls, 2)
    assert.equal(sw.memory.size, 0)
  }
})

test('a seek cannot resume without a strong validator or join a mismatched or truncated tail', async () => {
  for (const etag of [null, 'W/"v1"', '"unterminated']) {
    const sw = worker()
    let calls = 0
    sw.ctx.fetch = () => { calls++; return segment('b', '1-3/6', 3, etag) }
    const load = sw.get('bytes=1-3')
    await assert.rejects((await load.response).text(), /Incomplete media stream/)
    await load.wait
    assert.equal(calls, 1)
    assert.equal(sw.memory.size, 0)
  }
  for (const badTail of [
    segment('cd', '2-3/6', 2, '"v2"'), segment('cd', '2-3/7', 2),
    segment('cdef', '2-5/6', 4), segment('c', '2-3/6', 2)
  ]) {
    const sw = worker()
    let calls = 0
    sw.ctx.fetch = () => ++calls === 1 ? segment('b', '1-3/6', 3) : badTail
    const load = sw.get('bytes=1-3')
    await assert.rejects((await load.response).text(), /Invalid media continuation|Incomplete media stream/)
    await load.wait
    assert.equal(calls, 2)
    assert.equal(sw.memory.size, 0)
  }
})

test('cancelling a seek also aborts its pending continuation', async () => {
  const sw = worker()
  const started = Promise.withResolvers()
  sw.ctx.fetch = (input, options) => {
    if (!options) return segment('b', '1-3/6', 3)
    started.resolve(options.signal)
    return new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason))
    })
  }
  const load = sw.get('bytes=1-3')
  const reader = (await load.response).body.getReader()
  assert.equal(new TextDecoder().decode((await reader.read()).value), 'b')
  const signal = await started.promise
  await reader.cancel()
  await load.wait
  assert.equal(signal.aborted, true)
  assert.equal(sw.memory.size, 0)
})

test('concurrent saves of two versions cannot evict each other or an unrelated file', async () => {
  const sw = worker()
  sw.ctx.fetch = () => segment('abcdef', '0-5/6', 6)
  await Promise.all(['test.1111111111111111', 'test.2222222222222222', 'other.1111111111111111'].map(async name => {
    const load = sw.get('bytes=0-', '/media/' + name + '.mp3')
    assert.equal(await (await load.response).text(), 'abcdef')
    await load.wait
  }))
  assert.equal(sw.memory.size, 2)
  assert.ok(sw.memory.has('https://fixture.test/media/other.1111111111111111.mp3'))
})

test('a failed cache write preserves the old version and does not block later writes', async () => {
  const sw = worker()
  sw.ctx.fetch = () => segment('abcdef', '0-5/6', 6)
  const cache = await sw.ctx.caches.open()
  const put = cache.put
  const oldPath = '/media/test.1111111111111111.mp3'
  const newPath = '/media/test.2222222222222222.mp3'
  async function play(path) {
    const load = sw.get('bytes=0-', path)
    assert.equal(await (await load.response).text(), 'abcdef')
    await load.wait
  }
  await play(oldPath)
  cache.put = async () => { throw new Error('Quota exceeded') }
  await play(newPath)
  assert.deepEqual([...sw.memory.keys()], ['https://fixture.test' + oldPath])
  cache.put = put
  await play(newPath)
  assert.deepEqual([...sw.memory.keys()], ['https://fixture.test' + newPath])
})

test('entry and shared font hints reuse the exact production URLs before inline CSS', () => {
  const html = read('dist/index.html')
  const entry = html.match(/<script type="module" crossorigin src="([^"]+)"/)[1]
  const font = html.match(/JetBrains Mono.*?url\("([^"]+)"\)/)[1]
  const head = html.split('<style>')[0]
  assert.ok(head.includes('rel="modulepreload" crossorigin fetchpriority="high" href="' + entry + '"'))
  assert.ok(head.includes('as="font" type="font/woff2" crossorigin fetchpriority="low" href="' + font + '"'))
})

for (const cancel of [true, false]) {
  test('offline interruption ' + (cancel ? 'respects pause' : 'resumes once from the latest position'), async t => {
    const p = player(t)
    p.playTrack(0)
    const audio = p.sounds[0]
    audio.metadata()
    audio.ok()
    await tick()
    audio.currentTime = 46
    audio.ontimeupdate()
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
    try {
      audio.error = { code: 2 }
      audio.onerror()
      assert.equal(p.sounds.length, 1)
      assert.equal(p.state.value, 'loading')
      if (cancel) p.togglePlay()
    } finally {
      delete navigator.onLine
    }
    p.hooks.online()
    p.hooks.online()
    assert.equal(p.sounds.length, cancel ? 1 : 2)
    if (cancel) assert.equal(p.saved().autoplay, false)
    else {
      p.sounds[1].metadata()
      assert.equal(p.sounds[1].currentTime, 46)
    }
  })
}

test('cloud 404 falls back to the public ID once without forwarding signed URLs', async t => {
  const p = player(t, { neteaseEnabled: true })
  p.ctx.respond([{ name: 'song', url: 'https://example.org/api?id=2680390637&auth=example' }])
  await tick()
  p.playTrack(3)
  const original = p.sounds[0]
  original.error = { code: 4 }
  original.onerror()
  original.fail({ name: 'NotSupportedError' })
  await tick()
  assert.equal(p.sounds.length, 2)
  for (const { base } of data.netease.providers) {
    assert.equal(p.sounds.at(-1).src, base + '?server=netease&type=url&id=2680390637')
    failSource(p)
  }
  const backup = p.sounds.at(-1)
  assert.equal(backup.src, 'https://music.163.com/song/media/outer/url?id=2680390637.mp3')
  backup.error = { code: 4 }
  backup.onerror()
  assert.equal(p.state.value, 'error')
  assert.equal(p.sounds.length, 2 + data.netease.providers.length)
  assert.equal(p.saved().key, 'netease:2680390637')
})

test('cloud interruption preserves position and ignores stale events after switching', async t => {
  const p = player(t, { neteaseEnabled: true })
  p.ctx.respond(remote)
  await tick()
  p.playTrack(3)
  const first = p.sounds[0]
  first.metadata(332)
  first.onplaying()
  first.currentTime = 178
  first.ontimeupdate()
  const stale = first.onended
  first.error = { code: 2 }
  first.onerror()
  const backup = p.sounds[1]
  backup.metadata(332)
  assert.equal(backup.currentTime, 178)
  backup.onplaying()
  backup.currentTime = 251
  backup.onended()
  const reopened = p.sounds[2]
  reopened.metadata(332)
  assert.equal(reopened.currentTime, 251)
  assert.equal(p.trackIndex.value, 3)
  reopened.onplaying()
  const late = reopened.onerror
  p.playTrack(4)
  reopened.error = { code: 2 }
  late()
  stale()
  assert.equal(p.trackIndex.value, 4)
  assert.equal(p.sounds.length, 4)
})

test('cloud buffers extend the deadline and offline pause cancels recovery', async t => {
  const p = player(t, { neteaseEnabled: true })
  p.ctx.respond(remote)
  await tick()
  const timers = []
  p.ctx.window.setTimeout = (fn, ms) => timers.push(ms)
  p.playTrack(3)
  const song = p.sounds[0]
  song.onprogress()
  assert.deepEqual(timers, [12000, 12000])
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false })
  try {
    song.error = { code: 2 }
    song.onerror()
    p.togglePlay()
  } finally {
    delete navigator.onLine
  }
  p.hooks.online()
  assert.equal(p.sounds.length, 1)
  assert.equal(p.state.value, 'paused')
})

function failSource(p) {
  const song = p.sounds.at(-1)
  song.error = { code: 4 }
  song.onerror()
}

function exhaustRoutes(p) {
  for (let i = 0; i < data.netease.providers.length + 2; i++) failSource(p)
}

test('local resolver is lazy, retains playback position and is excluded from production', async t => {
  const requests = []
  const p = player(t, { neteaseEnabled: true }, null, async id => {
    requests.push(id)
    return 'https://m701.music.126.net/song.mp3'
  })
  p.ctx.respond(remote)
  await tick()
  p.playTrack(3)
  p.sounds[0].metadata()
  p.sounds[0].onplaying()
  p.sounds[0].currentTime = 70
  p.sounds[0].ontimeupdate()
  failSource(p)
  assert.deepEqual(requests, [])
  for (const _ of data.netease.providers) failSource(p)
  failSource(p)
  await tick()
  assert.deepEqual(requests, ['1'])
  assert.equal(p.sounds.at(-1).src, 'https://m701.music.126.net/song.mp3')
  p.sounds.at(-1).metadata()
  assert.equal(p.sounds.at(-1).currentTime, 70)
  failSource(p)
  assert.equal(p.state.value, 'error')
  for (const name of readdirSync('dist/assets').filter(name => name.endsWith('.js'))) {
    assert.doesNotMatch(read('dist/assets/' + name), /xfabe\.com/)
  }
})

for (const action of ['switch', 'pause', 'opt out']) {
  test('pending resolution cannot override ' + action, async t => {
    let finish, signal
    const p = player(t, { neteaseEnabled: true }, null, (_, requestSignal) => {
      signal = requestSignal
      return new Promise(resolve => { finish = resolve })
    })
    p.ctx.respond(remote)
    await tick()
    p.playTrack(3)
    exhaustRoutes(p)
    if (action === 'switch') p.playTrack(4)
    if (action === 'pause') p.togglePlay()
    if (action === 'opt out') {
      p.prefs.neteaseEnabled = false
      p.onNeteaseToggle()
    }
    assert.ok(signal.aborted)
    const count = p.sounds.length
    finish('https://m701.music.126.net/stale.mp3')
    await tick()
    assert.equal(p.sounds.length, count)
  })
}

test('natural playback skips at most three unplayable cloud songs', async t => {
  const p = player(t, { neteaseEnabled: true })
  p.ctx.respond([...remote, ...remote, ...remote])
  await tick()
  p.playTrack(2)
  p.sounds[0].onended()
  for (let i = 3; i <= 6; i++) {
    assert.equal(p.trackIndex.value, i)
    exhaustRoutes(p)
  }
  assert.equal(p.state.value, 'error')
  assert.equal(p.trackIndex.value, 6)
})

test('a song that started is never skipped even if it breaks before its first timeupdate', async t => {
  const p = player(t, { neteaseEnabled: true })
  p.ctx.respond(remote)
  await tick()
  p.playTrack(2)
  p.sounds[0].onended()
  p.sounds[1].onplaying()
  exhaustRoutes(p)
  assert.equal(p.trackIndex.value, 3)
  assert.equal(p.state.value, 'error')
})

test('a 30s preview does not reset the saved position or start another song', async t => {
  const p = player(t, { neteaseEnabled: true }, { key: 'netease:1', time: 85, autoplay: true })
  p.ctx.respond(remote)
  await tick()
  p.sounds[0].metadata(30.04)
  p.sounds[1].metadata(240)
  assert.equal(p.sounds[1].currentTime, 85)
  assert.equal(p.trackIndex.value, 3)
})

test('catalog retries on malformed data and avoids duplicate playback providers', async t => {
  const p = player(t, { neteaseEnabled: true })
  const initial = p.ctx.respond
  initial({ error: 'unavailable' })
  await tick()
  assert.notEqual(p.ctx.respond, initial)
  const url = data.netease.providers[0].base + '?type=url&id=123'
  p.ctx.respond([{ name: 'test', url }])
  await tick()
  const urls = songSources(p.playlist.value[3], data.netease.providers)
  assert.equal(new Set(urls.map(u => new URL(u).hostname)).size, 4)
  assert.equal(urls.length, 4)
})

test('warn only with one verified route after two separate songs per failed host', async () => {
  const samples = ['11', '22'].map(id => songSources({
    id, source: '网易云', url: 'https://primary.example/?id=' + id
  }, data.netease.providers))
  const request = new AbortController()
  const calls = []
  const none = async url => { calls.push(url); return false }
  assert.equal(await onlyOneRoute(samples, 'primary.example', request.signal,
    async url => url.includes('primary.example') || none(url)), true)
  assert.equal(calls.length, 8)
  // A playing track alone cannot validate a mobile browser's preload support.
  assert.equal(await onlyOneRoute(samples, 'primary.example', request.signal, none), false)
  assert.equal(await onlyOneRoute(samples, 'primary.example', request.signal,
    async url => url.includes('injahow.cn') ? null : url.includes('primary.example')), false)
  assert.equal(await onlyOneRoute(samples, '', request.signal, none), false)
  assert.equal(await onlyOneRoute(samples, 'primary.example', request.signal,
    async url => url.includes('id=22')), false)
  assert.equal(await onlyOneRoute(samples, '', request.signal,
    async url => url.includes('injahow.cn')), true)
  request.abort()
  assert.equal(await onlyOneRoute(samples, 'primary.example', request.signal, none), false)
})

test('mobile metadata checks distinguish denied preloads, network errors and hard failures', async t => {
  const previous = globalThis.Audio
  t.after(() => { if (previous) globalThis.Audio = previous; else delete globalThis.Audio })
  let code = 2
  globalThis.Audio = class {
    removeAttribute() {}
    load() {}
    set src(url) {
      queueMicrotask(() => {
        if (url.includes('primary.example')) {
          this.duration = 180
          this.onloadedmetadata()
        } else {
          this.error = { code }
          this.onerror()
        }
      })
    }
  }
  const samples = [1, 2].map(id => ['primary', 'backup'].map(host => 'https://' + host + '.example/' + id))
  const signal = new AbortController().signal
  assert.equal(await onlyOneRoute(samples, 'primary.example', signal), false)
  code = 4
  assert.equal(await onlyOneRoute(samples, 'primary.example', signal), true)
})

test('desktop wallpaper recovers from autoplay denial and tab suspension without restarting active video', async () => {
  const document = Object.assign(new EventTarget(), { hidden: false })
  const window = Object.assign(new EventTarget(), {
    matchMedia: () => Object.assign(new EventTarget(), { matches: false }),
    clearTimeout, setTimeout
  })
  let attempts = 0
  const video = {
    readyState: 4, paused: true,
    pause() { this.paused = true },
    async play() {
      if (++attempts === 1) throw new DOMException('blocked', 'NotAllowedError')
      this.paused = false
    }
  }
  const script = read('src/components/BackgroundStage.vue').split('<script setup>')[1]
    .split('</script>')[0].replace(/^import .*$/gm, '')
  const ctx = {
    window, document, ref: value => ({ value }), nextTick, allowWallpaper,
    defineProps: () => ({}), watch: () => {},
    connection: () => ({ effectiveType: '3g', downlink: 1 }),
    onMounted: fn => { ctx.mount = fn }, onBeforeUnmount: fn => { ctx.unmount = fn }
  }
  runInNewContext(script + '\nvideoRef.value = video', Object.assign(ctx, { video }))
  ctx.mount()
  await tick()
  assert.equal(attempts, 1)
  assert.equal(video.paused, true)
  document.dispatchEvent(new Event('keydown'))
  await tick()
  assert.equal(video.paused, false)
  document.dispatchEvent(new Event('keydown'))
  await tick()
  assert.equal(attempts, 2)
  document.hidden = true
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(video.paused, true)
  document.hidden = false
  document.dispatchEvent(new Event('visibilitychange'))
  await tick()
  assert.equal(video.paused, false)
  assert.equal(attempts, 3)
  ctx.unmount()
})
