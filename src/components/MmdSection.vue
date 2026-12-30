<template>
  <section id="mmd" ref="section" class="section" aria-labelledby="mmd-heading">
    <div class="section-head-bar reveal">
      <div class="section-badge glass-strong">
        <span class="section-num is-pink">02</span>
        <h2 id="mmd-heading" class="section-title">MMD展映</h2>
        <span class="section-sep" aria-hidden="true"></span>
        <span class="section-sub">3部镇站代表作、B站自动同步与创作入口</span>
      </div>
    </div>

    <div class="mmd-cinema">
      <div class="mmd-left-col">
        <button
          class="mmd-card is-featured interactive-card reveal"
          style="--reveal-delay: 0ms"
          type="button"
          :aria-label="`查看大图：${featured.title} ${featured.bvid}`"
          @click="openLightbox(0, $event.currentTarget)"
        >
          <div class="mmd-media">
            <img v-if="nearby" :src="featured.img" :alt="featured.title" decoding="async" />
            <span class="mmd-idx-tag" :style="{ '--idx-ink': featured.badgeInk }">{{ featured.badge }}</span>
            <span class="mmd-zoom-tag">点击赏原色高清大图</span>
          </div>
          <div class="mmd-body">
            <div class="mmd-title-row">
              <h3 class="mmd-title">{{ featured.title }}</h3>
              <span class="mmd-bvid">{{ featured.bvid }}</span>
            </div>
            <p class="mmd-caption">{{ featured.caption }}</p>
          </div>
        </button>

        <div class="creator-portal-card interactive-card reveal" style="--reveal-delay: 110ms">
          <div class="portal-head">
            <span>创作与约稿直达</span>
            <span class="portal-kicker">BILIBILI · STUDIO</span>
          </div>
          <div class="portal-list">
            <a
              v-for="item in mmdData.creatorLinks"
              :key="item.id"
              class="portal-row has-swap"
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="portal-anim-badge" aria-hidden="true">
                <svg v-if="item.id === 'space'" class="spin-slow" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
                  <circle cx="12" cy="12" r="8.5" stroke-dasharray="4 3" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.24" />
                </svg>
                <svg v-else-if="item.id === 'tutorial'" class="float-tiny" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
                  <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5 12 3" fill="currentColor" fill-opacity="0.14" />
                  <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
                </svg>
                <svg v-else class="star-twinkle" viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
                  <path d="M12 2.5 14.5 9.5 21.5 12l-7 2.5L12 21.5 9.5 14.5 2.5 12l7-2.5L12 2.5Z" />
                </svg>
              </span>
              <div class="portal-text">
                <span class="portal-title">{{ item.title }}</span>
                <span class="portal-sub">{{ item.sub }}</span>
              </div>
              <span class="swap-arrow" aria-hidden="true"><span>↗</span><span>↗</span></span>
            </a>
          </div>
        </div>
      </div>

      <div class="mmd-stack">
        <button
          v-for="(item, idx) in sideMasterpieces"
          :key="item.bvid"
          class="mmd-card interactive-card reveal"
          :style="{ '--reveal-delay': `${(idx + 1) * 90}ms` }"
          type="button"
          :aria-label="`查看大图：${item.title} ${item.bvid}`"
          @click="openLightbox(idx + 1, $event.currentTarget)"
        >
          <div class="mmd-media">
            <img v-if="nearby" :src="item.img" :alt="item.title" decoding="async" />
            <span class="mmd-idx-tag" :style="{ '--idx-ink': item.badgeInk }">{{ item.badge }}</span>
            <span class="mmd-zoom-tag">查看高清大图</span>
          </div>
          <div class="mmd-body">
            <div class="mmd-title-row">
              <h3 class="mmd-title">{{ item.title }}</h3>
              <span class="mmd-bvid">{{ item.bvid }}</span>
            </div>
            <p class="mmd-caption">{{ item.caption }}</p>
          </div>
        </button>
      </div>
    </div>

    <!-- Start with the published snapshot and refresh without clearing cards. -->
    <template v-if="latestList.length">
      <div class="sub-badge-row reveal is-in">
        <div class="sub-badge glass-strong">
          <span class="sync-wave" aria-hidden="true"><i></i><i></i><i></i></span>
          <span>B站最新投稿</span>
          <span class="sub-badge-note">计划每2小时检查更新 · UID {{ mmdData.bilibiliUid }}</span>
        </div>
      </div>
      <div class="sync-grid">
        <a
          v-for="(item, idx) in latestList"
          :key="item.bvid"
          class="sync-card interactive-card reveal is-in"
          :style="{ '--reveal-delay': `${idx * 75}ms` }"
          :href="item.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img v-if="nearby" class="sync-thumb" :src="item.cover" :alt="item.title" loading="lazy" />
          <span v-else class="sync-thumb" aria-hidden="true"></span>
          <div class="sync-info">
            <h3 class="sync-title">{{ item.title }}</h3>
            <p class="sync-desc">{{ item.desc || '点击前往B站观看完整视频' }}</p>
            <span class="sync-meta">{{ item.bvid }} ↗</span>
          </div>
        </a>
      </div>
    </template>

    <!-- Pure White-Bottom HD Lightbox -->
    <Teleport to="body">
      <div
        v-show="lbVisible"
        id="lightbox"
        class="lightbox"
        :class="{ 'is-open': lbOpen }"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lbTitle"
        @click.self="closeLightbox"
        @keydown.tab="cycleFocus"
      >
        <div class="lightbox-dialog">
          <div class="lightbox-media">
            <img v-if="lbVisible" :src="activeWork.img" :alt="activeWork.title" />
            <button class="lb-nav-btn lb-prev" type="button" aria-label="上一部作品" @click="stepLightbox(-1)">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <button class="lb-nav-btn lb-next" type="button" aria-label="下一部作品" @click="stepLightbox(1)">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
            <button ref="lbCloseRef" class="lb-close-btn" type="button" aria-label="关闭灯箱" @click="closeLightbox">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
          <div class="lightbox-foot">
            <div class="lightbox-info">
              <div class="lightbox-title-row">
                <h3 id="lbTitle" class="lightbox-title">{{ activeWork.title }}</h3>
                <span class="mmd-bvid">{{ activeWork.bvid }}</span>
              </div>
              <p class="lightbox-desc">{{ activeWork.caption }}</p>
            </div>
            <a class="lightbox-cta" :href="activeWork.url" target="_blank" rel="noopener noreferrer">
              <span>去B站观看</span>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M7 7h10v10" /></svg>
            </a>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import mmdData from '../data/mmd.json'

const featured = mmdData.masterpieces[0]
const sideMasterpieces = mmdData.masterpieces.slice(1)
const masterpieceBvids = new Set(mmdData.masterpieces.map((m) => m.bvid))

const latestList = ref([])
const section = ref(null)
const nearby = ref(false)
let observer
const lbIndex = ref(0)
const lbVisible = ref(false)
const lbOpen = ref(false)
const lbCloseRef = ref(null)
let triggerEl = null
let closeTimer = null

const activeWork = computed(() => mmdData.masterpieces[lbIndex.value] || featured)

function cycleFocus(event) {
  const controls = event.currentTarget.querySelectorAll('button, a[href]')
  const first = controls[0]
  const last = controls[controls.length - 1]
  if (event.target === (event.shiftKey ? first : last)) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next.focus()
  }
}

function openLightbox(idx, el) {
  if (closeTimer) { window.clearTimeout(closeTimer); closeTimer = null }
  lbIndex.value = idx
  triggerEl = el || null
  lbVisible.value = true
  document.body.classList.add('is-locked')
  // The lightbox is teleported to body, outside the background app.
  document.getElementById('app').inert = true
  nextTick(() => {
    requestAnimationFrame(() => {
      if (!lbVisible.value || closeTimer) return
      lbOpen.value = true
      nextTick(() => lbCloseRef.value?.focus({ preventScroll: true }))
    })
  })
}

function unlockBackground() {
  document.body.classList.remove('is-locked')
  document.getElementById('app').inert = false
}

function closeLightbox() {
  if (!lbVisible.value || closeTimer) return
  lbOpen.value = false
  closeTimer = window.setTimeout(() => {
    closeTimer = null
    lbVisible.value = false
    unlockBackground()
    triggerEl?.focus({ preventScroll: true })
  }, 200)
}

function stepLightbox(delta) {
  const len = mmdData.masterpieces.length
  lbIndex.value = (lbIndex.value + delta + len) % len
}

let pendingFeed
let refreshTimer
let lastLoaded = -Infinity
let revision = 0
let failures = 0
const refreshDelay = 300000

function acceptSnapshot(data) {
  const timestamp = Date.parse(data?.updatedAt)
  if (data?.uid !== mmdData.bilibiliUid || !Number.isFinite(timestamp) || timestamp < revision ||
      !Array.isArray(data.items) || data.items.length !== 6) return false

  const seen = new Set(masterpieceBvids)
  const items = []
  for (const item of data.items) {
    const { bvid, title, created, cover, desc } = item || {}
    const match = typeof cover === 'string' && /^\/data\/covers\/(BV[\da-zA-Z]{10})\.[a-f0-9]{12}\.(?:jpe?g|webp|png)$/.exec(cover)
    if (!match || match[1] !== bvid || seen.has(bvid) ||
        !Number.isSafeInteger(created) || created <= 0 || (items.length && created > items[items.length - 1].created) ||
        typeof title !== 'string' || !title.trim() || typeof desc !== 'string') return false
    seen.add(bvid)
    items.push({ bvid, title, created, cover, desc, url: 'https://www.bilibili.com/video/' + bvid + '/' })
  }
  if (latestList.value.length && items[0].created < latestList.value[0].created) return false
  if (timestamp !== revision || !latestList.value.length) latestList.value = items
  revision = timestamp
  return true
}

async function refreshGallery() {
  if (!nearby.value || pendingFeed || document.hidden || Date.now() - lastLoaded < refreshDelay) return
  window.clearTimeout(refreshTimer)
  const request = new AbortController()
  pendingFeed = request
  const timer = window.setTimeout(() => request.abort(), 15000)
  try {
    const res = await fetch('/data/bilibili-latest.json', { cache: 'no-cache', signal: request.signal })
    const payload = res.ok && await res.json()
    if (request.signal.aborted || !acceptSnapshot(payload)) throw new Error('Unavailable snapshot')
    failures = 0
    lastLoaded = Date.now()
  } catch {
    // Keep the last complete snapshot. Back off after two quick retries.
    failures++
  } finally {
    window.clearTimeout(timer)
    pendingFeed = null
    if (nearby.value) {
      const delay = failures === 1 ? 3000 : failures === 2 ? 15000 : refreshDelay
      refreshTimer = window.setTimeout(refreshGallery, delay)
    }
  }
}

// Reserve the six cards before the browser resolves #extras or #bookshelf.
// Only their embedded metadata is used here. Cover requests still wait for nearby.
const initial = document.getElementById('bili-snapshot')?.textContent
if (initial) {
  try { acceptSnapshot(JSON.parse(initial)) } catch { /* fall back to the live request */ }
}

function loadGallery() {
  if (nearby.value) return
  nearby.value = true
  observer?.disconnect()
  refreshGallery()
  window.addEventListener('online', refreshGallery)
  document.addEventListener('visibilitychange', refreshGallery)
}

onMounted(() => {
  // Native lazy loading can request off-screen images several viewports in advance.
  if (!('IntersectionObserver' in window) || window.location.hash === '#mmd') return loadGallery()
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) loadGallery()
  }, { rootMargin: '600px 0px' })
  observer.observe(section.value)
})
onBeforeUnmount(() => {
  nearby.value = false
  window.removeEventListener('online', refreshGallery)
  document.removeEventListener('visibilitychange', refreshGallery)
  window.clearTimeout(refreshTimer)
  pendingFeed?.abort()
  observer?.disconnect()
  if (closeTimer) window.clearTimeout(closeTimer)
  if (lbVisible.value) unlockBackground()
})

defineExpose({
  isLightboxOpen: () => lbVisible.value,
  closeLightbox,
  stepLightbox
})
</script>
