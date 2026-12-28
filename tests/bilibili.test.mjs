import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { latest, selectUploads, sync, coverInfo } from '../scripts/sync-bilibili.mjs'

const archives = Array.from({ length: 8 }, (_, i) => ({
  bvid: 'BV' + String(i).padStart(10, '0'), pubdate: 100 + i, title: '作品 ' + i,
  pic: 'http://i1.hdslb.com/bfs/archive/abcd' + i + '.jpg', author: { mid: 42 }
}))

test('latest six include collaborations and plain titles, sorted and deduplicated without featured works', () => {
  const list = selectUploads([archives[3], ...archives], new Set([archives[6].bvid]))
  assert.deepEqual(list.map(v => v.pubdate), [107, 105, 104, 103, 102, 101])
  assert.throws(() => selectUploads(archives.slice(0, 4), new Set()), /Incomplete/)
})

test('rejects incomplete or stale feeds, falling back on failure', async () => {
  for (const first of [null, { archives: [] }, { archives: archives.slice(0, 6) }]) {
    const list = await latest('42', new Set(), { created: 107 }, async path => {
      if (path.startsWith('/x/space/')) return { archives }
      if (!first) throw new Error('412')
      return first
    })
    assert.equal(list[0].pubdate, 107)
  }
  await assert.rejects(latest('42', new Set(), null, async () => ({})), /No complete/)
})

test('cover names follow image changes, disallow third-party hosts and preserve original sizes', () => {
  const { src, name } = coverInfo(archives[0].pic, archives[0].bvid)
  assert.equal(src, archives[0].pic.replace('http:', 'https:'))
  assert.notEqual(name, coverInfo(archives[1].pic, archives[0].bvid).name)
  assert.throws(() => coverInfo('https://i0.hdslb.com.example/bfs/archive/abcdef.jpg', archives[0].bvid))
})

test('bad cover preserves the last snapshot and no-change runs do not write or refetch images', async t => {
  const root = await mkdtemp(join(tmpdir(), 'bili-test-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, 'src/data'), { recursive: true })
  await mkdir(join(root, 'public/data'), { recursive: true })
  const file = join(root, 'public/data/bilibili-latest.json')
  const initial = '{"uid":"42","items":[]}'
  await writeFile(file, initial)
  await writeFile(join(root, 'src/data/mmd.json'), '{"bilibiliUid":"42","masterpieces":[]}')
  const get = async path => path.includes('view?')
    ? { bvid: path.split('=')[1], staff: [{ mid: 42 }], desc: 'test' } : { archives }
  const bytes = Buffer.concat([Buffer.from('ffd8ff','hex'), Buffer.alloc(520), Buffer.from('ffd9','hex')])
  const download = async () => new Response(bytes)
  await assert.rejects(sync({ root, get, download: async url => url.endsWith('2.jpg') ? new Response('html') : download() }), /Invalid cover/)
  assert.equal(await readFile(file, 'utf8'), initial)
  assert.deepEqual(await readdir(join(root, 'public/data')), ['bilibili-latest.json'])
  // Character 80 is a space. Switching to the description-less feed
  // must not alternate between a trailing space and a trimmed snapshot.
  const long = '萤'.repeat(79) + ' 更多文字'
  const primary = async () => ({ archives: archives.map(v => ({ ...v, desc: long })) })
  await sync({ root, get: primary, download })
  const content = await readFile(file, 'utf8')
  assert.equal(JSON.parse(content).items.length, 6)
  await sync({ root, get, download: () => assert.fail('unexpected download') })
  assert.equal(await readFile(file, 'utf8'), content)
  await sync({ root, get: primary, download: () => assert.fail('unexpected download') })
  assert.equal(await readFile(file, 'utf8'), content)
})
