#!/usr/bin/env node
// The public space includes both the owner's uploads and credited collaborations.
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const MAX_ITEMS = 6
const API = 'https://api.bilibili.com'
const headers = { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.bilibili.com/' }

async function request(url) {
  const res = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return res
}

async function readData(path) {
  const payload = await (await request(API + path)).json()
  if (payload.code !== 0 || !payload.data) throw new Error('Bilibili code ' + payload.code)
  return payload.data
}

export function selectUploads(archives, exclude) {
  const unique = new Map()
  for (const v of archives || []) {
    if (!/^BV[A-Za-z0-9]{10}$/.test(v?.bvid) || exclude.has(v.bvid) || !v.title?.trim() ||
        !Number.isSafeInteger(v.pubdate) || v.pubdate <= 0 || !v.pic || unique.has(v.bvid)) continue
    unique.set(v.bvid, v)
  }
  const selected = [...unique.values()].sort((a, b) => b.pubdate - a.pubdate).slice(0, MAX_ITEMS)
  if (selected.length !== MAX_ITEMS) throw new Error('Incomplete upload list')
  return selected
}

export async function latest(uid, exclude, previous, get = readData) {
  if (!/^\d+$/.test(uid)) throw new Error('Invalid UID')
  const feeds = [
    '/x/space/arc/list?mid=' + uid,
    '/x/series/recArchivesByKeywords?mid=' + uid + '&keywords=&ps=30&pn=1&orderby=senddate'
  ]
  for (const feed of feeds) {
    try {
      const { archives } = await get(feed)
      const videos = selectUploads(archives, exclude)
      if (previous && !exclude.has(previous.bvid) && videos[0].pubdate < previous.created) {
        throw new Error('Older than published snapshot')
      }
      console.log('Selected uploads from', feed.split('?')[0])
      return videos
    } catch (error) {
      console.warn(feed.split('?')[0], error.message)
    }
  }
  throw new Error('No complete, current Bilibili feed available')
}

export function coverInfo(pic, bvid) {
  const url = new URL(pic)
  if (!['https:', 'http:'].includes(url.protocol) || !/^(?:i\d+\.hdslb\.com|archive\.biliimg\.com)$/.test(url.hostname) ||
      url.username || url.password || url.port || !/^\/bfs\/archive\/[a-f0-9]+\.(?:jpe?g|png|webp)$/i.test(url.pathname)) {
    throw new Error('Unexpected cover URL for ' + bvid)
  }
  const ext = url.pathname.split('.').pop().toLowerCase()
  const hash = createHash('sha256').update(url.pathname).digest('hex').slice(0, 12)
  return { src: 'https://' + url.hostname + url.pathname, name: bvid + '.' + hash + '.' + ext }
}

function isCover(bytes, name) {
  if (bytes.length < 512 || bytes.length > 12 * 1024 * 1024) return false
  if (name.endsWith('.webp')) return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (name.endsWith('.png')) return bytes.toString('hex', 0, 8) === '89504e470d0a1a0a'
  return bytes.toString('hex', 0, 3) === 'ffd8ff' && bytes.toString('hex', -2 + bytes.length) === 'ffd9'
}

export async function sync({ root = process.cwd(), get = readData, download = request } = {}) {
  const config = JSON.parse(await readFile(join(root, 'src/data/mmd.json'), 'utf8'))
  const uid = String(config.bilibiliUid)
  const exclude = new Set(config.masterpieces.map(v => v.bvid))
  const dir = join(root, 'public/data')
  const file = join(dir, 'bilibili-latest.json')
  const old = JSON.parse(await readFile(file, 'utf8'))
  const previous = old.uid === uid ? old.items : []
  const videos = await latest(uid, exclude, previous[0], get)
  const items = []
  const covers = []
  for (const v of videos) {
    const { bvid, title, pubdate: created } = v
    const { src, name } = coverInfo(v.pic, bvid)
    const path = join(dir, 'covers', name)
    const cached = previous.find(item => item.bvid === bvid)
    let desc = v.desc || cached?.desc
    if (!cached || cached.title !== title || !desc) {
      try {
        const info = await get('/x/web-interface/view?bvid=' + bvid)
        if (info.bvid !== bvid || !(String(info.owner?.mid) === uid || info.staff?.some(s => String(s.mid) === uid))) {
          throw new Error('Unverified upload ' + bvid)
        }
        desc = info.desc
      } catch (error) {
        if (String(v.author?.mid) !== uid && !cached) throw error
        console.warn('Description unavailable for', bvid, error.message)
      }
    }
    const saved = await readFile(path).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
    if (!saved || !isCover(saved, name)) {
      const bytes = Buffer.from(await (await download(src)).arrayBuffer())
      if (!isCover(bytes, name)) throw new Error('Invalid cover for ' + bvid)
      covers.push({ path, bytes })
    }
    items.push({ bvid, title, desc: Array.from(String(desc || '').replace(/\s+/g, ' ').trim()).slice(0, 80).join(''),
      created, cover: '/data/covers/' + name, url: 'https://www.bilibili.com/video/' + bvid + '/' })
  }
  // Validate the entire batch before publishing any files. Keep old URLs usable for cached pages.
  await mkdir(join(dir, 'covers'), { recursive: true })
  for (const { path, bytes } of covers) await writeFile(path, bytes)
  if (JSON.stringify(previous) !== JSON.stringify(items)) {
    await writeFile(file + '.tmp', JSON.stringify({ uid, updatedAt: new Date().toISOString(), items }, null, 2) + '\n')
    await rename(file + '.tmp', file)
    console.log('Updated latest uploads:', items.map(i => i.bvid).join(', '))
  } else {
    console.log('Snapshot unchanged. Latest:', items[0].bvid)
  }
  console.log('Original covers fetched:', covers.length)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  sync().catch(error => {
    console.error('Bilibili sync failed, previous snapshot preserved:', error.message)
    process.exitCode = 1
  })
}
