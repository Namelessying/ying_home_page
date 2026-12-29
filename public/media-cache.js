// Only versioned, same-origin home audio/video. Never intercept HTML or third-party requests.
const STORE = 'ying-media-v1'
const LIMIT = 16 * 1024 * 1024
const VERSIONED = /^\/media\/[\w-]+\.[0-9a-f]{16}\.(mp3|webm)$/
let cacheWrites = Promise.resolve()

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

function bounds(range, size) {
  const [from, to] = range.slice(6).split('-')
  const start = from ? Number(from) : Math.max(0, size - Number(to))
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1
  return { start, end }
}

// Content-Length measures this response. Content-Range gives its position in the file.
function mediaSpan(response, range, size) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > LIMIT) return
  if (response.status === 200 && !response.headers.has('content-range')) {
    return { start: 0, end: size - 1, total: size }
  }
  if (response.status !== 206 || !range) return
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range'))
  if (!match) return
  const [start, end, total] = match.slice(1).map(Number)
  if (!Number.isSafeInteger(total) || end >= total || end - start + 1 !== size) return
  const requested = bounds(range, total)
  if (start !== requested.start || end > requested.end) return
  return { start, end, total }
}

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
  if (!cache) {
    finish()
    return fetch(req)
  }
  const response = await openMedia(req, range)
  const size = Number(response.headers.get('content-length'))
  const span = mediaSpan(response, range, size)
  if (!span || !response.body ||
      !/^(audio\/mpeg|video\/webm)/i.test(response.headers.get('content-type')) ||
      response.headers.has('content-encoding') || response.type === 'opaque') {
    finish()
    return response
  }
  // Do not clone/tee a Range response: a metadata-only preload may stop after a few bytes.
  // Read on demand, forwarding immediately. Only complete files enter Cache Storage.
  let reader = response.body.getReader()
  const entire = size === span.total
  const chunks = entire ? [] : null
  const etag = response.headers.get('etag')
  let received = 0
  let recovery
  let cancelled = false

  // A broken cross-region transfer may end cleanly or reject read(). Resume just
  // the missing bytes once, and only if the server proves it is the same file.
  async function readNext() {
    const canResume = () => !cancelled && !req.signal?.aborted && !recovery &&
      received > 0 && received < size && /^"[\x21\x23-\x7e\x80-\xff]*"$/.test(etag)
    try {
      const part = await reader.read()
      if (!part.done || !canResume()) return part
    } catch (error) {
      if (!canResume()) throw error
    }
    recovery = new AbortController()
    const offset = span.start + received
    const tail = await fetch(req.url, {
      mode: 'same-origin', redirect: 'error', credentials: req.credentials, signal: recovery.signal,
      headers: { Range: 'bytes=' + offset + '-' + (entire ? '' : span.end), 'If-Range': etag }
    })
    if (cancelled || tail.status !== 206 || !tail.body || tail.headers.get('etag') !== etag ||
        tail.headers.has('content-encoding') ||
        tail.headers.get('content-range') !== 'bytes ' + offset + '-' + span.end + '/' + span.total ||
        Number(tail.headers.get('content-length')) !== size - received) {
      recovery.abort()
      throw new Error('Invalid media continuation')
    }
    reader = tail.body.getReader()
    return reader.read()
  }

  const stream = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await readNext()
        if (cancelled) return
        if (done) {
          if (received !== size) throw new Error('Incomplete media stream')
          controller.close()
          // Serialize put + eviction across tabs, without delaying playback.
          if (chunks) {
            cacheWrites = cacheWrites.then(() => save(cache, req.url, response.headers, chunks)).catch(() => {})
          }
          finish(chunks ? cacheWrites : undefined)
          return
        }
        received += value.byteLength
        if (received > size) throw new Error('Invalid media size')
        chunks?.push(value.slice())
        controller.enqueue(value)
      } catch (error) {
        finish()
        if (!cancelled) controller.error(error)
      }
    },
    cancel(reason) {
      cancelled = true
      recovery?.abort()
      finish()
      return reader.cancel(reason)
    }
  })
  return new Response(stream, { status: response.status, headers: response.headers })
}

async function openMedia(req, range) {
  // Preserve every seek. For an initial open-ended request the full file has
  // the same bytes, and can come straight from a CDN's ordinary GET cache.
  if (range !== 'bytes=0-') return fetch(req)
  let full
  try {
    full = await fetch(req.url, {
      mode: 'same-origin', redirect: 'error', credentials: req.credentials, signal: req.signal
    })
  } catch (error) {
    if (req.signal?.aborted) throw error
    return fetch(req)
  }
  if (full.status === 206) return full
  const size = Number(full.headers.get('content-length'))
  if (full.status !== 200 || !full.body || !Number.isSafeInteger(size) || size <= 0 ||
      full.headers.has('content-encoding') || !/^(audio\/mpeg|video\/webm)/i.test(full.headers.get('content-type'))) {
    full.body?.cancel().catch(() => {})
    return fetch(req)
  }
  const headers = new Headers(full.headers)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Range', 'bytes 0-' + (size - 1) + '/' + size)
  return new Response(full.body, { status: 206, headers })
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
  const { start, end } = bounds(range, blob.size)
  if (start > end || start >= blob.size) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } })
  }
  const headers = new Headers(response.headers)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Length', String(end - start + 1))
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + blob.size)
  return new Response(blob.slice(start, end + 1), { status: 206, headers })
}
