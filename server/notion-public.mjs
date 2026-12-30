// Anonymous, read-only adapter for the two published Notion Sites collections.
// Only walk links rendered by a listed page. Never serialize upstream records.
export const PUBLIC_ORIGIN = 'https://fancy-twine-71b.notion.site'
export const ROOTS = Object.freeze({
  notes: '1b99d263f9ae81d3b7aff049a6391d5d',
  thoughts: '1b99d263f9ae811db755eac8d3e71173'
})
const uuid = /^[0-9a-f]{32}$/
const compact = value => typeof value === 'string' ? value.replaceAll('-', '').toLowerCase() : ''
const guid = id => id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
const clean = value => typeof value === 'string' ? value.replace(/\0/g, '') : ''
const plain = runs => Array.isArray(runs) ? runs.map(run => clean(run[0])).join('').trim() : ''
const pageTypes = new Set(['page', 'collection_view_page', 'collection_view'])
const allowed = new Set(['text', 'quote', 'header', 'sub_header', 'sub_sub_header', 'callout',
  'toggle', 'to_do', 'numbered_list', 'bulleted_list', 'divider', 'code', 'image', 'equation',
  'table', 'table_row', 'column_list', 'column', 'bookmark', 'page', 'collection_view_page', 'collection_view'])

export class LibraryError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
const missing = () => new LibraryError(404, '这一页没有公开，或已从目录移走。')
const incomplete = () => new LibraryError(502, '没有读到完整的 Notion 页面，请稍后重试。')

function record(wrapper) {
  // The current Site response wraps values twice. Also accept the single wrapper.
  const inner = wrapper?.value
  if (!inner || wrapper.role === 'none' || inner.role === 'none') return
  const value = Object.hasOwn(inner, 'value') ? inner.value : inner
  if (!value || value.alive === false || value.in_trash || value.deleted_time) return
  return value
}
function addRecords(map, raw) {
  for (const [key, wrapper] of Object.entries(raw || {})) {
    const value = record(wrapper)
    if (!value || !uuid.test(compact(key)) || compact(value.id) !== compact(key)) continue
    map.set(compact(key), value)
  }
}
function urlForLink(href) {
  try {
    const url = new URL(href)
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}
function picture(block) {
  const src = plain(block.properties?.source)
  // Public attachment URLs are resolved at viewing time. Signed URLs expire.
  if (/^attachment:[a-f0-9-]{36}:[^/\\\r\n]+$/i.test(src)) {
    return PUBLIC_ORIGIN + '/image/' + encodeURIComponent(src) + '?table=block&id=' + guid(compact(block.id)) + '&cache=v2&width=1600'
  }
  // Don't publish signed object-storage URLs or send readers to arbitrary tracking pixels.
  try {
    const u = new URL(src)
    if (u.protocol === 'https:' && !u.search && !u.username && !u.password &&
        /(^|\.)(notion-static\.com|notionusercontent\.com|unsplash\.com)$/.test(u.hostname)) return u.href
  } catch { /* show the original document link */ }
  return ''
}
function titleOf(block) {
  return plain(block.properties?.title).replaceAll('‣', '').slice(0, 320).trim()
}
function textRuns(raw, link) {
  if (!Array.isArray(raw)) return []
  const runs = []
  for (const [value, marks] of raw) {
    let text = clean(value)
    const run = {}
    for (const [type, arg] of Array.isArray(marks) ? marks : []) {
      if (type === 'p') {
        const ref = link(compact(arg))
        if (ref) { run.page = ref.id; text = ref.title }
        else text = '未公开的页面'
      } else if (type === 'e') { run.math = true; text = clean(arg) }
      else if (type === 'a') run.href = urlForLink(arg)
      else if (type === 'b') run.bold = true
      else if (type === 'i') run.italic = true
      else if (type === 's') run.strike = true
      else if (type === '_') run.underline = true
      else if (type === 'c') run.code = true
      else if (type === 'h' && /^(gray|brown|orange|yellow|teal|green|blue|purple|pink|red)(_background)?$/.test(arg)) {
        if (arg.endsWith('_background')) run.highlight = arg.split('_')[0]
        else run.color = arg
      }
    }
    if (text) runs.push({ text, ...run })
  }
  return runs
}

// Keep the author's own dates (including approximate years) separate from edit timestamps.
function annotation(raw) {
  return plain(raw).replaceAll('‣', '').replace(/^\s*[-–—]\s*/, '').trim().slice(0, 100)
}

export function projectPage(pageId, blocks, views = new Map()) {
  const root = blocks.get(pageId)
  if (!root || !pageTypes.has(root.type)) throw missing()
  const pages = new Map()
  const visited = new Set([pageId])
  let unsupported = 0
  const addPage = (id, caption = '') => {
    if (id === pageId || !uuid.test(id)) return null
    if (pages.has(id)) return pages.get(id)
    const candidate = blocks.get(id)
    if (!candidate || !pageTypes.has(candidate.type) || candidate.alive === false) return null
    const title = titleOf(candidate)
    if (!title && !candidate.content?.length) return null
    const page = { id, title: title || '未命名', caption }
    pages.set(id, page)
    return page
  }
  function walk(ids, depth = 0) {
    if (depth > 30) throw incomplete()
    const result = []
    for (const sourceId of ids || []) {
      const id = compact(sourceId)
      if (visited.has(id)) continue
      visited.add(id)
      const b = blocks.get(id)
      if (!b) { unsupported++; continue }
      const type = b.type
      const props = b.properties || {}
      const format = b.format || {}
      if (pageTypes.has(type)) {
        const ref = addPage(id)
        if (ref) result.push({ id, type: 'page', page: ref.id, title: ref.title })
        else unsupported++
        continue
      }
      const link = other => addPage(other, annotation(props.title))
      const runs = textRuns(props.title, link)
      const children = walk(b.content, depth + 1)
      const node = { id, type: allowed.has(type) ? type : 'text', runs }
      if (children.length) node.children = children
      if (type === 'text' && !children.length) {
        const refs = runs.filter(r => r.page)
        // A standalone mention is a navigation entry, an inline mention is prose.
        if (refs.length === 1 && (!annotation(props.title) || /^(?:[0-9]{2,4}[-/]|第.{1,6}节课)/.test(annotation(props.title)))) {
          result.push({ type: 'page', id, page: refs[0].page, title: refs[0].text, caption: annotation(props.title) })
          continue
        }
      }
      if (type === 'image') {
        node.src = picture(b)
        node.caption = textRuns(props.caption, link)
        node.width = Number.isFinite(format.block_width) ? Math.max(80, Math.round(format.block_width)) : 0
        node.aspect = typeof format.block_aspect_ratio === 'number' && format.block_aspect_ratio > 0 ? format.block_aspect_ratio : null
        if (!node.src) unsupported++
      } else if (type === 'table') {
        const columns = format.table_block_column_order || []
        node.head = !!format.table_block_column_header
        node.rowHead = !!format.table_block_row_header
        node.rows = (b.content || []).map(row => columns.map(col => textRuns(blocks.get(compact(row))?.properties?.[col], link)))
        delete node.children
      } else if (type === 'callout') {
        node.icon = /^\p{Extended_Pictographic}/u.test(format.page_icon || '') ? format.page_icon.slice(0, 10) : ''
      } else if (type === 'code') {
        node.language = plain(props.language).slice(0, 48)
      } else if (type === 'to_do') node.checked = plain(props.checked) === 'Yes'
      else if (type === 'bookmark') {
        node.href = urlForLink(plain(props.link) || plain(props.source))
        if (!runs.length && node.href) runs.push({ text: node.href })
      } else if (!allowed.has(type)) unsupported++
      result.push(node)
    }
    return result
  }
  let body
  if (root.type === 'collection_view_page' || root.type === 'collection_view') {
    if (!views.has(pageId)) throw incomplete()
    body = views.get(pageId).map(id => addPage(id)).filter(Boolean).map(p => ({ type: 'page', id: p.id, page: p.id, title: p.title }))
  } else body = walk(root.content)
  const isBlank = node => node.type === 'text' && !node.runs.some(r => r.text.trim()) && !node.children
  while (body.length && isBlank(body[0])) body.shift()
  while (body.length && isBlank(body.at(-1))) body.pop()
  const edited = Number.isSafeInteger(root.last_edited_time) && root.last_edited_time > 0 ? root.last_edited_time : null
  return { id: pageId, title: titleOf(root) || '未命名', edited, pages: [...pages.values()], body, unsupported }
}

async function publicPost(endpoint, body, signal) {
  const res = await fetch(PUBLIC_ORIGIN + '/api/v3/' + endpoint, {
    method: 'POST', redirect: 'error', signal,
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Namelessying/1.0 (+https://www.namelessying.xin/)' },
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    await res.body?.cancel()
    if ([401, 403, 404].includes(res.status)) throw missing()
    if (res.status === 429) throw new LibraryError(429, 'Notion 正忙，请稍后再试。')
    throw incomplete()
  }
  let size = 0
  const parts = []
  for await (const chunk of res.body) {
    size += chunk.byteLength
    if (size > 6_000_000) throw incomplete()
    parts.push(chunk)
  }
  return JSON.parse(Buffer.concat(parts).toString('utf-8'))
}

// Published toggles lazy-load their children separately. Only request IDs explicitly
// named inside toggles reachable from this page and verify each returned parent.
async function loadAnswers(root, blocks, post, signal) {
  if (!root.space_id || !root.content?.length) return
  const requested = new Map()
  const seen = new Set()
  const queue = [root]
  while (queue.length) {
    const b = queue.pop()
    if (seen.has(b.id)) continue
    seen.add(b.id)
    for (const id of b.content || []) {
      const child = blocks.get(compact(id))
      if (child && !pageTypes.has(child.type)) queue.push(child)
      else if (!child && b.type === 'toggle' && uuid.test(compact(id))) requested.set(compact(id), compact(b.id))
    }
  }
  const ids = [...requested.keys()]
  for (let start = 0; start < Math.min(400, ids.length); start += 80) {
    const requests = ids.slice(start, start + 80).map(id => ({
      pointer: { table: 'block', id: guid(id), spaceId: root.space_id }, version: -1
    }))
    try {
      // The initial space request may return only routing instructions. Ask for
      // the published blocks directly, without following arbitrary fan-out URLs.
      const data = await post('syncRecordValuesMain', {
        requests, spacePointer: { table: 'space', id: root.space_id }
      }, signal)
      const answers = new Map()
      addRecords(answers, data.recordMap?.block)
      for (const [id, value] of answers) {
        if (requested.has(id) && requested.get(id) === compact(value.parent_id) &&
          value.space_id === root.space_id && value.parent_table === 'block') blocks.set(id, value)
      }
    } catch {
      // projectPage counts any missing blocks, and the reader links to the original.
      break
    }
  }
}

async function loadPage(id, post = publicPost) {
  const blocks = new Map()
  const views = new Map()
  const signal = AbortSignal.timeout(20_000)
  let cursor = { stack: [] }
  const seen = new Set()
  for (let n = 0; n < 32; n++) {
    const data = await post('loadPageChunk', { pageId: guid(id), limit: 100, cursor, chunkNumber: n, verticalColumns: false }, signal)
    if (!data.recordMap || !Array.isArray(data.cursor?.stack)) throw incomplete()
    addRecords(blocks, data.recordMap.block)
    if (!blocks.has(id)) throw missing()
    cursor = data.cursor
    if (!cursor.stack.length) break
    const mark = JSON.stringify(cursor)
    if (n === 31 || seen.has(mark)) throw incomplete()
    seen.add(mark)
  }
  const root = blocks.get(id)
  if (['collection_view_page', 'collection_view'].includes(root.type)) {
    const collection = root.collection_id
    const view = root.view_ids?.[0]
    if (!collection || !view) throw incomplete()
    const data = await post('queryCollection', {
      collection: { id: collection, spaceId: root.space_id }, collectionView: { id: view, spaceId: root.space_id },
      loader: { type: 'reducer', reducers: { collection_group_results: { type: 'results', limit: 100 } },
        searchQuery: '', userTimeZone: 'Asia/Shanghai' }
    }, signal)
    const rows = data.result?.reducerResults?.collection_group_results
    if (!Array.isArray(rows?.blockIds) || rows.hasMore) throw incomplete()
    addRecords(blocks, data.recordMap?.block)
    views.set(id, rows.blockIds.map(compact).filter(k => compact(blocks.get(k)?.parent_id) === compact(collection)))
  } else if (root.type === 'page') await loadAnswers(root, blocks, post, signal)
  return projectPage(id, blocks, views)
}

// Access is proved from the two roots on each path. No arbitrary-ID or URL lookup.
export function createLibrary({ fetchPage = loadPage, clock = Date.now, ttl = 240_000 } = {}) {
  const cache = new Map()
  const pending = new Map()
  async function get(id) {
    const recent = cache.get(id)
    if (recent?.until > clock()) return recent
    if (!pending.has(id)) {
      const fetchOne = (async () => {
        const page = await fetchPage(id)
        const now = clock()
        const item = { page, synced: now, until: now + ttl }
        if (cache.size >= 120) cache.delete(cache.keys().next().value)
        cache.set(id, item)
        return item
      })().finally(() => pending.delete(id))
      pending.set(id, fetchOne)
    }
    return pending.get(id)
  }
  return async (section, path = '') => {
    const ids = path ? path.split('/') : []
    if (!Object.hasOwn(ROOTS, section) || ids.length > 7 || ids.some(id => !uuid.test(id))) {
      throw new LibraryError(400, '链接格式不正确。')
    }
    let data = await get(ROOTS[section])
    const ancestors = []
    let siblings = []
    let caption = ''
    for (const id of ids) {
      if (ancestors.some(p => p.id === id)) throw missing()
      const parent = data.page
      const ref = parent.pages.find(p => p.id === id)
      if (!ref) throw missing()
      ancestors.push({ id: parent.id, title: parent.title })
      siblings = parent.pages
      caption = ref.caption
      data = await get(id)
    }
    const { page, synced } = data
    return { ...page, caption, ancestors, siblings, synced }
  }
}
export { loadPage }
