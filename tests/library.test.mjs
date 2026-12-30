import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { ROOTS, PUBLIC_ORIGIN, createLibrary, loadPage, projectPage } from '../server/notion-public.mjs'
import { hrefFor, parsePath, originalFor, displayDate, filterPages, outlineOf, excerpt } from '../src/library/reader.js'
import handler from '../api/library.js'

const id = n => n.toString(16).padStart(32, '0')
const guid = n => id(n).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
const make = (n, type, title, extra = {}) => ({
  id: guid(n), type, alive: true, space_id: guid(999), properties: { title: [[title]] }, ...extra
})
const map = (...blocks) => new Map(blocks.map(b => [b.id.replaceAll('-', ''), b]))
const records = (...blocks) => Object.fromEntries(blocks.map(b =>
  [b.id, { value: { role: 'reader', value: b } }]))
const chunk = (block, stack = []) => ({ recordMap: { block }, cursor: { stack } })
const page = (n, title, children = []) => make(n, 'page', title, { content: children.map(guid) })
const ref = (id, title, caption = '') => ({ id, title, caption })

test('projection follows page content in order, drops unrelated records and keeps annotation dates', () => {
  const root = page(1, '文集', [2, 3, 4, 5])
  const link = make(2, 'text', '', { properties: { title: [['‣', [['p', guid(6)]]], [' — 23/24-遗忘']] } })
  const projection = projectPage(id(1), map(
    root, link, page(6, '随笔'), make(3, 'text', '正文'), page(4, '课程'),
    make(5, 'text', '', { properties: { title: [['‣', [['p', guid(90)]]]] } }),
    page(7, '不在可见目录内'), make(8, 'text', '一条评论')
  ))
  assert.deepEqual(projection.pages, [ref(id(6), '随笔', '23/24-遗忘'), ref(id(4), '课程')])
  assert.deepEqual(projection.body.map(b => b.type), ['page', 'text', 'page', 'text'])
  assert.equal(projection.body.at(-1).runs[0].text, '未公开的页面')
  assert.doesNotMatch(JSON.stringify(projection), /不在可见目录内|一条评论|space_id|parent_id/)
})

test('rich text preserves safe runs and math, only public images are exposed', () => {
  const projected = projectPage(id(1), map(
    page(1, '公开', [2, 3, 4, 5]),
    make(2, 'text', '', { properties: { title: [
      ['<a>', [['b'], ['h', 'blue_background'], ['a', 'javascript:alert(1)']]],
      ['‣', [['e', 'x^2']]], ['原文', [['a', 'https://example.org/test']]]
    ] } }),
    make(3, 'image', '', { properties: { source: [['attachment:' + guid(91) + ':笔记 1.png']], caption: [['插图']] } }),
    make(4, 'image', '', { properties: { source: [['https://img.notionusercontent.com/item?secret=unused']] } }),
    make(5, 'bookmark', '', { properties: { source: [['https://private:unused@example.org']] } })
  ))
  const [text, image, hidden, bookmark] = projected.body
  assert.equal(text.runs[0].text, '<a>')
  assert.equal(text.runs[0].bold, true)
  assert.equal(text.runs[0].highlight, 'blue')
  assert.deepEqual(text.runs[1], { text: 'x^2', math: true })
  assert.equal(text.runs[2].href, 'https://example.org/test')
  assert.ok(image.src.startsWith(PUBLIC_ORIGIN + '/image/attachment%3A'))
  assert.equal(new URL(image.src).searchParams.get('id'), guid(3))
  assert.equal(image.caption[0].text, '插图')
  assert.equal(hidden.src, '')
  assert.equal(bookmark.href, '')
  assert.equal(projected.unsupported, 1)
  assert.doesNotMatch(JSON.stringify(projected), /unused|javascript:/)
})

test('the public adapter reads every cursor, ignores restricted or deleted blocks, and fails on loops', async () => {
  const seen = []
  const result = await loadPage(id(1), async (endpoint, input) => {
    assert.equal(endpoint, 'loadPageChunk')
    seen.push(input.chunkNumber)
    if (input.chunkNumber === 0) return chunk({
      ...records(page(1, '课程', [2, 3, 4, 5, 6]), make(2, 'text', '第一页')),
      [guid(4)]: { value: { role: 'none', value: page(4, '不可读') } },
      [guid(5)]: { role: 'reader', value: { ...page(5, '被删除'), alive: false } },
      [guid(6)]: { role: 'none', value: page(6, '只有站内用户可见') }
    }, [{ index: 100 }])
    assert.deepEqual(input.cursor.stack, [{ index: 100 }])
    return chunk({ [guid(3)]: { role: 'reader', value: make(3, 'text', '第二页') } })
  })
  assert.deepEqual(seen, [0, 1])
  assert.deepEqual(result.body.map(b => b.runs[0].text), ['第一页', '第二页'])
  assert.deepEqual(result.pages, [])
  assert.equal(result.unsupported, 3)
  await assert.rejects(loadPage(id(1), async () => chunk(records(page(1, '课程')), [1])), { status: 502 })
  await assert.rejects(loadPage(id(1), async () => chunk({})), { status: 404 })
})

test('published toggle answers are fetched as a batch and must match the requesting parent and space', async () => {
  const input = chunk(records(page(1, '课堂', [2, 3]), make(2, 'toggle', '思考题', { content: [guid(4), guid(5)] }),
    page(3, '其他页面', [6]), make(6, 'toggle', '另一道题', { content: [guid(7)] })))
  const result = await loadPage(id(1), async (endpoint, body) => {
    if (endpoint === 'loadPageChunk') return input
    assert.equal(endpoint, 'syncRecordValuesMain')
    assert.deepEqual(body.requests.map(x => x.pointer.id), [guid(4), guid(5)])
    const answer = make(4, 'text', '解答', { parent_id: guid(2), parent_table: 'block' })
    return chunk(records(answer, { ...answer, id: guid(5), parent_id: guid(6) }, page(8, '其他')))
  })
  assert.equal(result.body[0].children[0].runs[0].text, '解答')
  assert.equal(result.body[0].children.length, 1)
  assert.equal(result.unsupported, 1)
  const fallback = await loadPage(id(1), async endpoint => {
    if (endpoint === 'loadPageChunk') return input
    throw new Error('temporary')
  })
  assert.equal(fallback.unsupported, 2)
  assert.equal(fallback.body[0].runs[0].text, '思考题')
})

test('database results are limited to the visible collection, ignoring blank rows and unrelated pages', async () => {
  const db = make(1, 'collection_view_page', '系统设计', { collection_id: guid(50), view_ids: [guid(51)] })
  const input = chunk(records(db))
  const row = (n, title, parent = 50) => ({ ...page(n, title), parent_id: guid(parent) })
  const response = {
    result: { reducerResults: { collection_group_results: { blockIds: [guid(3), guid(2), guid(4), guid(5)] } } },
    recordMap: { block: records(row(2, '第二课'), row(3, '第一课'), row(4, ''), row(5, '别的库', 70), row(6, '隐藏行')) }
  }
  const post = async (endpoint, body) => {
    if (endpoint === 'loadPageChunk') return input
    assert.equal(endpoint, 'queryCollection')
    assert.equal(body.collectionView.id, guid(51))
    return response
  }
  assert.deepEqual((await loadPage(id(1), post)).pages.map(p => p.title), ['第一课', '第二课'])
  response.result.reducerResults.collection_group_results.hasMore = true
  await assert.rejects(loadPage(id(1), post), { status: 502 })
})

test('only paths linked under the chosen root resolve, even if a foreign page is cached', async () => {
  const called = []
  const pages = new Map([
    [ROOTS.notes, { ...ref(ROOTS.notes, '学习'), pages: [ref(id(2), '课程')] }],
    [ROOTS.thoughts, { ...ref(ROOTS.thoughts, '文集'), pages: [ref(id(6), '随笔')] }],
    [id(2), { ...ref(id(2), '课程'), pages: [ref(id(3), '课文', '第一课')] }],
    [id(3), { ...ref(id(3), '课文'), pages: [ref(ROOTS.notes, '学习')] }]
  ])
  const read = createLibrary({ fetchPage: async key => { called.push(key); return pages.get(key) } })
  await assert.rejects(read('__proto__'), { status: 400 })
  await assert.rejects(read('notes', '../private'), { status: 400 })
  await assert.rejects(read('notes', Array(8).fill(id(3)).join('/')), { status: 400 })
  assert.equal(called.length, 0)
  const lesson = await read('notes', id(2) + '/' + id(3))
  assert.deepEqual(lesson.ancestors.map(p => p.title), ['学习', '课程'])
  assert.equal(lesson.caption, '第一课')
  await assert.rejects(read('thoughts', id(2)), { status: 404 })
  await assert.rejects(read('notes', id(3)), { status: 404 })
  await assert.rejects(read('notes', id(2) + '/' + id(3) + '/' + ROOTS.notes), { status: 404 })
  assert.deepEqual(called, [ROOTS.notes, id(2), id(3), ROOTS.thoughts])
})

test('concurrent reads share a request, a changed directory is reflected at expiry, failures can retry', async () => {
  let now = 100
  let calls = 0
  const read = createLibrary({
    ttl: 200, clock: () => now,
    fetchPage: async key => {
      calls++
      if (calls === 1) throw new Error('offline')
      const linked = key === ROOTS.notes && now < 300
      return { id: key, title: String(now), pages: linked ? [ref(id(4), '之前的文章')] : [] }
    }
  })
  await assert.rejects(read('notes'), /offline/)
  await Promise.all([read('notes'), read('notes'), read('notes')])
  assert.equal(calls, 2)
  now = 150
  assert.equal((await read('notes', id(4))).title, '150')
  now = 299
  assert.equal((await read('notes')).synced, 100)
  now = 300
  await assert.rejects(read('notes', id(4)), { status: 404 })
  assert.equal((await read('notes')).title, '300')
})

test('the endpoint refuses unrecognized parameters, cross-site reads and writes before calling Notion', async () => {
  for (const [method, query, headers, status] of [
    ['POST', 'section=notes', {}, 405], ['GET', 'section=notes', { 'sec-fetch-site': 'cross-site' }, 403],
    ['GET', 'section=notes&url=other', {}, 400], ['GET', 'section=notes&section=thoughts', {}, 400],
    ['GET', 'section=notes&path=1234', {}, 400], ['GET', 'section=constructor', {}, 400]
  ]) {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v }, end(json) { this.json = JSON.parse(json) } }
    await handler({ url: '/api/library?' + query, method, headers }, res)
    assert.equal(res.statusCode, status)
    assert.equal(res.headers['Cache-Control'], 'no-store')
    assert.ok(res.json.error)
  }
})

test('local article links, incomplete dates, search, excerpts and headings keep author content intact', () => {
  const href = hrefFor('thoughts', [id(1), id(2)])
  assert.deepEqual(parsePath(new URL(href, 'https://example.org').search), [id(1), id(2)])
  assert.equal(parsePath('?p=' + id(1) + '&p=' + id(2)), null)
  assert.equal(parsePath('?p=../'), null)
  assert.equal(hrefFor('notes', ['bad']), '')
  assert.equal(originalFor('notes', id(4)), PUBLIC_ORIGIN + '/' + id(4))
  assert.equal(displayDate('25-4-27'), '2025.04.27')
  assert.equal(displayDate('23/24-遗忘'), '23/24-遗忘')
  assert.equal(filterPages([ref(id(1), 'CS224N')], 'cs 224n').length, 1)
  const content = [{ type: 'header', id: id(3), runs: [{ text: '例题' }] }, { type: 'text', runs: [{ text: '正文' }] }]
  assert.deepEqual(outlineOf(content), [{ label: '例题', id: id(3), level: 2 }])
  assert.equal(excerpt(content), '正文')
})

test('built pages use the reader bundle and the home page only contains one pair of library links', () => {
  const extras = JSON.parse(readFileSync('src/data/extras.json', 'utf8'))
  const shelf = extras.shelves.find(item => item.id === 'notion')
  assert.equal(shelf.books.length, 2)
  for (const section of Object.keys(ROOTS)) {
    const url = hrefFor(section)
    assert.equal(shelf.books.filter(i => i.url === url).length, 1)
    assert.equal(JSON.stringify(extras).split('"' + url + '"').length, 2)
    const html = readFileSync('dist/' + section + '/index.html', 'utf8')
    assert.ok(html.includes('data-section="' + section + '"'))
    assert.ok(html.includes('<script type="module"'))
    assert.doesNotMatch(html, /<iframe|bili-snapshot/)
  }
  assert.doesNotMatch(readFileSync('src/components/AboutSection.vue', 'utf8'), /ReadingShelf|skill-panel|能力面板/)
})
