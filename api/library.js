import { createLibrary, LibraryError } from '../server/notion-public.mjs'

const read = createLibrary()
const clients = new Map()

function limited(req, now) {
  const ip = (process.env.VERCEL && req.headers['x-real-ip']) || req.socket?.remoteAddress || 'local'
  if (!clients.has(ip) || clients.get(ip).until <= now) {
    if (clients.size >= 2048) clients.delete(clients.keys().next().value)
    clients.set(ip, { until: now + 60_000, requests: 0 })
  }
  return ++clients.get(ip).requests > 90
}

export default async function library(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  function send(status, body) {
    res.statusCode = status
    res.end(JSON.stringify(body))
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return send(405, { error: '仅支持 GET 请求。' })
  }
  if (req.headers['sec-fetch-site'] === 'cross-site') return send(403, { error: '请从本站阅读。' })
  try {
    const params = new URL(req.url, 'http://localhost').searchParams
    const keys = [...params.keys()]
    if (req.url.length > 390 || keys.some(key => !['section', 'path'].includes(key)) || keys.length !== new Set(keys).size) {
      throw new LibraryError(400, '链接格式不正确。')
    }
    if (limited(req, Date.now())) return send(429, { error: '请求频繁，请稍后再试。' })
    const page = await read(params.get('section'), params.get('path') || '')
    // The origin cache lives for four minutes. Add at most one minute at the edge.
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate')
    send(200, page)
  } catch (error) {
    if (error instanceof LibraryError) return send(error.status, { error: error.message })
    if (error?.name === 'TimeoutError') return send(504, { error: '读取超时，请稍后再试。' })
    return send(502, { error: '暂时连不上 Notion，请稍后再试。' })
  }
}
