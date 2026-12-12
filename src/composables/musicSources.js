import { ref } from 'vue'

// Keep signed playlist URLs on their original host. Only numeric IDs go to backups.
export function songSources(track, providers = []) {
  if (track.source !== '网易云' || !/^\d{1,16}$/.test(track.id)) return [track.url]
  const byHost = new Map([[new URL(track.url).hostname, track.url]])
  for (const { base } of providers) {
    const host = new URL(base).hostname
    if (!byHost.has(host)) byHost.set(host, base + '?server=netease&type=url&id=' + track.id)
  }
  byHost.set('music.163.com', 'https://music.163.com/song/media/outer/url?id=' + track.id + '.mp3')
  return [...byHost.values()]
}

export async function fetchPlaylist(config, signal) {
  const urls = [config.apiUrl, ...(config.providers || []).filter(p => p.playlist)
    .map(p => p.base + '?server=netease&type=playlist&id=' + config.playlistId)]
  for (const url of urls) {
    if (signal.aborted) break
    const request = new AbortController()
    const abort = () => request.abort()
    signal.addEventListener('abort', abort, { once: true })
    const timer = window.setTimeout(abort, config.timeoutMs)
    try {
      const res = await fetch(url, { signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      if (!res.ok) continue
      const items = await res.json()
      if (!Array.isArray(items) || request.signal.aborted) continue
      const tracks = items.flatMap(item => {
        if (typeof item?.url !== 'string' || !item.url.startsWith('https://')) return []
        let parsed
        try { parsed = new URL(item.url) } catch { return [] }
        if (parsed.username || parsed.password) return []
        const id = String(item.id || parsed.searchParams.get('id') || '')
        if (!/^\d{1,16}$/.test(id)) return []
        return [{ title: item.name || item.title || '未命名曲目',
          artist: item.artist || item.author || '网易云音乐', url: item.url, id, source: '网易云' }]
      })
      if (tracks.length) return tracks
    } catch { /* Try another catalog unless the listener opted out. */ }
    finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', abort)
    }
  }
  throw new Error('No playlist available')
}

// Metadata only. No play(), no persistent downloads and no credentials in storage.
function probe(url, signal) {
  return new Promise(resolve => {
    const media = new Audio()
    const done = ok => {
      clearTimeout(timer)
      signal.removeEventListener('abort', failed)
      media.onloadedmetadata = media.onerror = null
      media.removeAttribute('src')
      media.load()
      resolve(ok)
    }
    // Timeout, interrupted requests and unavailable durations are inconclusive.
    const failed = () => done(null)
    const timer = setTimeout(failed, 8000)
    signal.addEventListener('abort', failed, { once: true })
    media.preload = 'metadata'
    media.onloadedmetadata = () => done(Number.isFinite(media.duration) && media.duration > 0
      ? media.duration > 35 : null)
    media.onerror = () => done([3, 4].includes(media.error?.code) ? false : null)
    media.src = url
  })
}

// Test two unrelated, normally available songs before counting a route as down.
// Stop as soon as a second working route rules out the warning.
export async function onlyOneRoute(samples, working, signal, check = probe) {
  let live = 0
  const routes = new Map()
  for (const urls of samples) {
    for (const url of urls) {
      const key = new URL(url).hostname
      if (!routes.has(key)) routes.set(key, new Set())
      routes.get(key).add(url)
    }
  }
  if (routes.size < 2 || (working && !routes.has(working))) return false
  // Verify background loading also works on the actual playing host. Mobile
  // browsers may allow user-initiated playback but block every preload.
  if (working) {
    const control = routes.get(working)
    routes.delete(working)
    routes.set(working, control)
  }
  for (const [host, urls] of routes) {
    if (urls.size < 2) return false
    for (const url of urls) {
      if (signal.aborted) return false
      const result = await check(url, signal)
      if (result == null || signal.aborted) return false
      if (result) {
        if (working && host !== working) return false
        live++
        break
      }
    }
    if (live > 1) return false
  }
  return !signal.aborted && live === 1
}

export function useRouteWarning(config) {
  const warning = ref(false)
  let pending, timer, dismissed = false, last = 0
  function reset() {
    clearTimeout(timer)
    pending?.abort()
    pending = null
    warning.value = false
    last = 0
  }
  function dismiss() {
    dismissed = true
    reset()
  }
  function schedule(playlist, workingUrl) {
    if (!config.providers?.length || dismissed || pending || navigator.onLine === false ||
        navigator.connection?.saveData || document.hidden || Date.now() - last < 300000) return
    const songs = playlist.filter(t => t.source === '网易云')
    const sorted = ['2680390637', '1868838401'].map(id => songs.find(t => t.id === id))
    const samples = [...new Map([...sorted.filter(Boolean), ...songs].map(t => [t.id, t])).values()].slice(0, 2)
    if (samples.length < 2 || typeof document.createElement !== 'function') return
    const request = new AbortController()
    const interrupt = () => {
      if (document.hidden || navigator.onLine === false) request.abort()
    }
    pending = request
    timer = setTimeout(async () => {
      try {
        interrupt()
        if (request.signal.aborted) return
        document.addEventListener('visibilitychange', interrupt)
        window.addEventListener('offline', interrupt)
        const one = await onlyOneRoute(samples.map(t => songSources(t, config.providers)),
          workingUrl && new URL(workingUrl).hostname, request.signal)
        if (pending === request && !request.signal.aborted && !document.hidden && navigator.onLine !== false) {
          warning.value = one
          last = Date.now()
        }
      } finally {
        document.removeEventListener('visibilitychange', interrupt)
        window.removeEventListener('offline', interrupt)
        if (pending === request) pending = null
      }
    }, 1800)
  }
  return { warning, schedule, reset, dismiss }
}
