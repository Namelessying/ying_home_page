export const sources = {
  notes: 'https://fancy-twine-71b.notion.site/namelessyingknowledge',
  thoughts: 'https://fancy-twine-71b.notion.site/yingdream'
}
const validId = /^[0-9a-f]{32}$/

export function parsePath(search) {
  const paths = new URLSearchParams(search).getAll('p')
  if (!paths.length) return []
  const ids = paths[0].split('/')
  return paths.length === 1 && ids.length <= 7 && ids.every(id => validId.test(id)) ? ids : null
}

export function hrefFor(section, ids = []) {
  if (!Object.hasOwn(sources, section) || ids.length > 7 || !ids.every(id => validId.test(id))) return ''
  return '/' + section + '/' + (ids.length ? '?p=' + ids.join('/') : '')
}

export function originalFor(section, id) {
  return validId.test(id) ? 'https://fancy-twine-71b.notion.site/' + id : sources[section]
}

export function displayDate(value = '') {
  const match = /^(\d{2}|\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(value)
  if (!match) return value
  const [, year, month, day] = match
  return [year.length === 2 ? '20' + year : year, month.padStart(2, '0'), day.padStart(2, '0')].join('.')
}

export const textOf = runs => runs?.map(r => r.text).join('') || ''
export const levelOf = type => ({ header: 2, sub_header: 3, sub_sub_header: 4 })[type]
export function outlineOf(body = []) {
  return body.filter(b => levelOf(b.type) && textOf(b.runs).trim()).map(b => ({
    id: b.id, label: textOf(b.runs), level: levelOf(b.type)
  }))
}

export function filterPages(pages, query) {
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s/g, '')
  const key = normalize(query)
  return pages.filter(p => normalize([p.title, p.caption, displayDate(p.caption)].join(' ')).includes(key))
}

export function excerpt(body = []) {
  const lines = body.filter(b => ['text', 'quote'].includes(b.type)).map(b => textOf(b.runs).trim()).filter(Boolean)
  const line = lines.find(s => s.length >= 12) || lines[0] || ''
  return line.length > 80 ? line.slice(0, 79) + '…' : line
}

export async function fetchPage(section, ids, signal) {
  const params = new URLSearchParams({ section })
  if (ids.length) params.set('path', ids.join('/'))
  const res = await fetch('/api/library?' + params, { signal, credentials: 'omit' })
  const data = await res.json()
  if (!res.ok || !Array.isArray(data.body) || !Array.isArray(data.pages)) {
    throw new Error(data.error || '暂时无法读取这页内容。')
  }
  return data
}
