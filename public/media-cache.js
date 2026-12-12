// Only versioned, same-origin home audio/video. Never intercept HTML or third-party requests.
const STORE = 'ying-media-v1'
const LIMIT = 16 * 1024 * 1024
const VERSIONED = /^\/media\/[\w-]+\.[0-9a-f]{16}\.(mp3|webm)$/

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.search ||
      !VERSIONED.test(url.pathname) || !['audio', 'video'].includes(req.destination) ||
      req.headers.has('if-range') || ['reload', 'no-store', 'no-cache'].includes(req.cache)) return
  const range = req.headers.get('range')
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/i.test(range)) return

  // Keep cache writes alive only until the client finishes or cancels the original stream.
  let finish
  event.waitUntil(new Promise(resolve => { finish = resolve }))
  event.respondWith(serve(req, range, finish).catch(error => {
    finish()
    throw error
  }))
})

async function serve(req, range, finish) {
  let cache
  try {
    cache = await caches.open(STORE)
    const hit = await cache.match(req.url)
    if (hit) {
      const response = range ? await sliceResponse(hit, range) : hit
      finish()
      return response
    }
  } catch {
    // Private browsing or quota restrictions must never prevent playback.
    cache = null
  }
  const response = await fetch(req)
  const size = Number(response.headers.get('content-length'))
  const entire = response.status === 200 || (response.status === 206 &&
    response.headers.get('content-range') === 'bytes 0-' + (size - 1) + '/' + size)
  if (!cache || !entire || !response.body || !(size > 0 && size <= LIMIT) ||
      !/^(audio\/mpeg|video\/webm)/i.test(response.headers.get('content-type')) ||
      response.headers.has('content-encoding') || response.type === 'opaque') {
    finish()
    return response
  }
  // Do not clone/tee a Range response: a metadata-only preload may stop after a few bytes.
  // Read on demand, forwarding immediately. Only complete files enter Cache Storage.
  const reader = response.body.getReader()
  const chunks = []
  let received = 0
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        if (done) {
          controller.close()
          if (received === size) finish(save(cache, req.url, response.headers, chunks).catch(() => {}))
          else finish()
          return
        }
        received += value.byteLength
        if (received <= size) chunks.push(value.slice())
        controller.enqueue(value)
      } catch (error) {
        finish()
        controller.error(error)
      }
    },
    cancel(reason) {
      finish()
      return reader.cancel(reason)
    }
  })
  return new Response(stream, { status: response.status, headers: response.headers })
}

async function save(cache, url, original, chunks) {
  const headers = new Headers(original)
  headers.delete('content-range')
  await cache.put(url, new Response(new Blob(chunks), { headers }))
  // Retain only the latest complete version for each file.
  const stem = path => path.replace(/\.[0-9a-f]{16}\./, '.')
  for (const key of await cache.keys()) {
    if (key.url !== url && stem(key.url) === stem(url)) await cache.delete(key)
  }
}

async function sliceResponse(response, range) {
  const blob = await response.blob()
  const [from, to] = range.slice(6).split('-')
  const start = from ? Number(from) : Math.max(0, blob.size - Number(to))
  const end = from && to ? Math.min(Number(to), blob.size - 1) : blob.size - 1
  if (start > end || start >= blob.size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } })
  }
  const headers = new Headers(response.headers)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Length', String(end - start + 1))
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + blob.size)
  return new Response(blob.slice(start, end + 1), { status: 206, headers })
}
