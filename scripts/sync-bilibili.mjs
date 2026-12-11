#!/usr/bin/env node
/**
 * Fetch latest MMD uploads from Bilibili UID 432231153 using official WBI signing.
 * Writes public/data/bilibili-latest.json and downloads local WebP covers to public/data/covers/.
 * On failure, preserves existing snapshot untouched so builds never break.
 */
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const ROOT = process.cwd()
const MMD_CONFIG_PATH = path.join(ROOT, 'src/data/mmd.json')
const OUT_JSON = path.join(ROOT, 'public/data/bilibili-latest.json')
const COVERS_DIR = path.join(ROOT, 'public/data/covers')

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Referer: 'https://space.bilibili.com/432231153/video',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'zh-CN,zh;q=0.9'
}

const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35,
  27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13,
  37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4,
  22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34, 44, 52
]

function getMixinKey(orig) {
  return MIXIN_KEY_ENC_TAB.map((n) => orig[n])
    .join('')
    .slice(0, 32)
}

function encWbi(params, imgKey, subKey) {
  const mixinKey = getMixinKey(imgKey + subKey)
  const currTime = Math.round(Date.now() / 1000)
  const queryParams = { ...params, wts: currTime }
  const chrFilter = /[!'()*]/g
  const query = Object.keys(queryParams)
    .sort()
    .map((key) => {
      const value = String(queryParams[key]).replace(chrFilter, '')
      return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`
    })
    .join('&')
  const wRid = crypto.createHash('md5').update(query + mixinKey).digest('hex')
  return `${query}&w_rid=${wRid}`
}

async function fetchJson(url, extraHeaders = {}) {
  const res = await fetch(url, { headers: { ...HEADERS, ...extraHeaders } })
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${url}`)
  return res.json()
}

async function getBuvidCookie() {
  try {
    const res = await fetch('https://api.bilibili.com/x/frontend/finger/spi', { headers: HEADERS })
    const json = await res.json()
    const b3 = json?.data?.b_3
    const b4 = json?.data?.b_4
    if (b3 && b4) return `buvid3=${b3}; buvid4=${b4}`
  } catch {
    // Fallback without cookie
  }
  return ''
}

async function main() {
  const mmdConfig = JSON.parse(await fs.readFile(MMD_CONFIG_PATH, 'utf8'))
  const uid = mmdConfig.bilibiliUid || '432231153'
  const excludeBvids = new Set((mmdConfig.masterpieces || []).map((m) => m.bvid))

  const cookie = await getBuvidCookie()
  const nav = await fetchJson('https://api.bilibili.com/x/web-interface/nav', cookie ? { Cookie: cookie } : {})
  const imgUrl = nav?.data?.wbi_img?.img_url || ''
  const subUrl = nav?.data?.wbi_img?.sub_url || ''
  const imgKey = imgUrl.slice(imgUrl.lastIndexOf('/') + 1, imgUrl.lastIndexOf('.'))
  const subKey = subUrl.slice(subUrl.lastIndexOf('/') + 1, subUrl.lastIndexOf('.'))
  if (!imgKey || !subKey) {
    throw new Error('Failed to extract Bilibili WBI keys')
  }

  const signedQuery = encWbi(
    { mid: uid, ps: 30, pn: 1, order: 'pubdate', tid: 0, keyword: '' },
    imgKey,
    subKey
  )
  const listRes = await fetchJson(
    `https://api.bilibili.com/x/space/wbi/arc/search?${signedQuery}`,
    cookie ? { Cookie: cookie } : {}
  )
  if (listRes.code !== 0) {
    throw new Error(`Bilibili API code=${listRes.code}: ${listRes.message}`)
  }

  const vlist = listRes?.data?.list?.vlist || []
  const mmdVideos = vlist
    .filter((v) => v && v.bvid && !excludeBvids.has(v.bvid))
    .filter((v) => /mmd|初音|miku|rin|镜音|巡音|vocaloid|熊子/i.test(`${v.title} ${v.description || ''}`))
    .slice(0, 6)

  if (!mmdVideos.length) {
    console.log('No new MMD uploads matched; keeping existing snapshot intact.')
    return
  }

  await fs.mkdir(COVERS_DIR, { recursive: true })
  const items = []
  for (const v of mmdVideos) {
    const pic = String(v.pic || '').replace(/^http:\/\//, 'https://')
    const coverRel = `/data/covers/${v.bvid}.webp`
    const coverAbs = path.join(COVERS_DIR, `${v.bvid}.webp`)
    if (pic) {
      try {
        const res = await fetch(`${pic}@640w_360h_1c.webp`, { headers: HEADERS })
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer())
          await fs.writeFile(coverAbs, buf)
        }
      } catch (err) {
        console.warn(`Cover download warning for ${v.bvid}:`, err.message)
      }
    }
    const cleanDesc = String(v.description || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80)
    items.push({
      bvid: v.bvid,
      title: v.title,
      desc: cleanDesc,
      created: v.created || 0,
      cover: coverRel,
      url: `https://www.bilibili.com/video/${v.bvid}/`
    })
  }

  // Only update file if actual video list changed (ignore timestamp churn)
  let prevItemsJson = ''
  try {
    const prev = JSON.parse(await fs.readFile(OUT_JSON, 'utf8'))
    prevItemsJson = JSON.stringify(prev.items || [])
  } catch {
    // First run
  }
  if (prevItemsJson === JSON.stringify(items)) {
    console.log('Bilibili snapshot unchanged (0 diffs).')
    return
  }

  await fs.mkdir(path.dirname(OUT_JSON), { recursive: true })
  await fs.writeFile(
    OUT_JSON,
    JSON.stringify({ uid, updatedAt: new Date().toISOString(), items }, null, 2) + '\n',
    'utf8'
  )
  console.log(`Synced ${items.length} latest Bilibili MMD uploads.`)
}

main().catch((err) => {
  console.error('Bilibili sync skipped (existing snapshot preserved):', err.message)
  process.exitCode = 0
})
