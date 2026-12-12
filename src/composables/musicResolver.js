// The provider labels this endpoint for study only. Exclude it from public builds.
export function localStudyResolver() {
  if (import.meta.env?.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    return resolveSong
  }
}

export async function resolveSong(id, signal) {
  if (!/^\d{1,16}$/.test(id)) return ''
  const response = await fetch('https://node.api.xfabe.com/api/wangyi/music?type=json&id=' + id, {
    signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error'
  })
  if (!response.ok) return ''
  const { code, data } = await response.json()
  if (code !== 200 || String(data?.id) !== id || typeof data.url !== 'string') return ''
  const url = new URL(data.url)
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !url.hostname.endsWith('.music.126.net')) return ''
  return url.href
}
