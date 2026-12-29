<template>
  <section id="extras" class="section" aria-labelledby="extras-heading">
    <div class="section-head-bar reveal">
      <div class="section-badge glass-strong">
        <span class="section-num is-amber">03</span>
        <h2 id="extras-heading" class="section-title">彩蛋与工具</h2>
        <span class="section-sep" aria-hidden="true"></span>
        <span class="section-sub">主站小页、Notion档案与macOS开源小工具</span>
      </div>
    </div>

    <div class="extras-desk">
      <div class="subpages-bento">
        <a
          v-for="(p, idx) in extrasData.subpages"
          :key="p.id"
          class="tile-card interactive-card has-swap reveal"
          :class="{ 'is-wide': p.wide }"
          :style="{ '--reveal-delay': `${idx * 65}ms` }"
          :href="p.url"
        >
          <span class="tile-accent-bar" aria-hidden="true"></span>

          <template v-if="p.wide">
            <div style="display:flex;align-items:center;gap:16px;min-width:0;flex:1;position:relative;z-index:1">
              <span class="match-emblem" aria-hidden="true">
                <span class="match-spark"></span>
                <span class="match-dot"></span>
                <span class="match-dot"></span>
              </span>
              <div style="min-width:0;flex:1">
                <div class="tile-title-row">
                  <h3 class="tile-title">{{ p.title }}</h3>
                  <span v-if="p.isNew" class="new-chip">新增</span>
                </div>
                <p class="tile-desc">{{ p.desc }}</p>
              </div>
            </div>
            <span class="site-cta-wrap" style="position:relative;z-index:1">
              <span>进入</span>
              <span class="swap-arrow is-right" aria-hidden="true"><span>→</span><span>→</span></span>
            </span>
          </template>

          <template v-else>
            <div class="tile-top-row">
              <span class="tile-kicker" :style="{ '--tile-ink': p.ink }">{{ p.kicker }}</span>
              <span class="swap-arrow is-right" aria-hidden="true"><span>→</span><span>→</span></span>
            </div>

            <div class="tile-mini-art" aria-hidden="true">
              <div v-if="p.id === 'messageboard'" class="art-chat">
                <div class="art-bubble">路过留爪，背景超好看！</div>
                <div class="art-bubble is-reply"><span class="typing-dots"><i></i><i></i><i></i></span></div>
              </div>

              <div v-else-if="p.id === 'annual_report'" class="art-annual" style="width:100%">
                <svg viewBox="0 0 180 56" fill="none">
                  <path class="art-dash-flow" d="M12 42 Q52 10 92 30 T168 16" stroke="#4f46e5" stroke-width="1.8" stroke-linecap="round" />
                  <circle cx="12" cy="42" r="3.5" fill="#94a3b8" />
                  <circle cx="92" cy="30" r="4" fill="#39c5bb" />
                  <path class="art-star-pulse" d="M168 9 170 14 175 16 170 18 168 23 166 18 161 16 166 14Z" fill="#d97706" />
                  <text x="10" y="54" fill="#64748b" font-family="monospace" font-size="9" font-weight="700">01.01</text>
                  <text x="142" y="54" fill="#4f46e5" font-family="monospace" font-size="9" font-weight="700">12.31</text>
                </svg>
              </div>

              <div v-else-if="p.id === 'smallpig'" class="art-pig">
                <div class="pig-seal" style="border-color:#db2777;color:#db2777">
                  <span class="pig-seal-ring" style="border-color:rgba(219,39,119,0.45)"></span>
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8">
                    <ellipse cx="12" cy="13" rx="7" ry="5.5" fill="currentColor" fill-opacity="0.14" />
                    <path d="M6.5 9 5 5.5 9 7.5M17.5 9 19 5.5 15 7.5" stroke-linejoin="round" />
                    <ellipse cx="12" cy="14" rx="2.8" ry="1.8" fill="#ffffff" />
                    <circle cx="11" cy="14" r="0.6" fill="currentColor" />
                    <circle cx="13" cy="14" r="0.6" fill="currentColor" />
                  </svg>
                </div>
                <div class="pig-scan-text">
                  <span>AI SCAN · 99%</span>
                  <span class="pig-scan-bar"><i style="background:linear-gradient(90deg,#db2777,#f472b6)"></i></span>
                </div>
              </div>

              <div v-else-if="p.id === 'sponsor'" class="art-sponsor">
                <svg viewBox="0 0 64 50" width="64" height="50" fill="none">
                  <path class="steam-line" d="M22 14 Q20 9 23 5" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" />
                  <path class="steam-line" d="M31 13 Q29 8 32 4" stroke="#1f8a8a" stroke-width="1.8" stroke-linecap="round" />
                  <rect x="14" y="19" width="26" height="21" rx="6" fill="#ffffff" stroke="#1f8a8a" stroke-width="1.8" />
                  <path d="M40 23h4a4 4 0 0 1 0 8h-4" stroke="#1f8a8a" stroke-width="1.8" />
                  <path class="heart-beat" d="M27 33.5 C27 33.5 22 30.2 22 27.3 C22 25.8 23.2 24.8 24.5 24.8 C25.5 24.8 26.4 25.4 27 26.3 C27.6 25.4 28.5 24.8 29.5 24.8 C30.8 24.8 32 25.8 32 27.3 C32 30.2 27 33.5 27 33.5Z" fill="#ef5da8" />
                </svg>
                <span style="font-family:var(--font-display);font-size:11px;font-weight:700;color:#d97706">THANK YOU ♪</span>
              </div>
            </div>

            <div style="position:relative;z-index:1">
              <h3 class="tile-title">{{ p.title }}</h3>
              <p class="tile-desc">{{ p.desc }}</p>
              <span class="tile-route">{{ p.route }}</span>
            </div>
          </template>
        </a>
      </div>

      <div class="right-shelves">
        <div
          v-for="(shelf, idx) in extrasData.shelves"
          :key="shelf.id"
          class="shelf-card interactive-card reveal"
          :style="{ '--reveal-delay': `${idx * 95}ms` }"
        >
          <div class="shelf-head">
            <h3 class="shelf-title">{{ shelf.title }}</h3>
            <span
              class="shelf-badge"
              :style="shelf.badgeInk ? { '--shelf-ink': shelf.badgeInk, '--shelf-bg': shelf.badgeBg } : undefined"
            >{{ shelf.badge }}</span>
          </div>

          <div class="shelf-visual-strip" aria-hidden="true">
            <template v-if="shelf.id === 'notion'">
              <div class="notion-pages">
                <span class="mini-page is-friends-page">FRIENDS</span>
                <span class="mini-page">NOTES</span>
                <span class="mini-page">DREAMS</span>
              </div>
              <span style="font-family:var(--font-display);font-size:10.5px;font-weight:700;color:#4f46e5">PUBLIC SYNC</span>
            </template>

            <template v-else>
              <div class="mini-dock" title="悬停试试DockZoom缩放动效">
                <span class="dock-slot"><span class="dock-squircle">DZ</span></span>
                <span class="dock-slot"><span class="dock-squircle">IL</span></span>
                <span class="dock-slot"><span class="dock-squircle">SQ</span></span>
                <span class="dock-slot"><span class="dock-squircle">01</span></span>
                <span class="dock-slot"><span class="dock-squircle">⌘</span></span>
              </div>
              <span class="ime-chip"><i></i>中 / EN LOCK</span>
            </template>
          </div>

          <div class="shelf-list">
            <a
              v-for="item in shelf.items"
              :key="item.title"
              class="shelf-link has-swap"
              :class="{ 'is-friends': item.highlight === 'friends' }"
              :href="item.url"
              :target="item.internal ? undefined : '_blank'"
              :rel="item.internal ? undefined : 'noopener noreferrer'"
            >
              <div class="shelf-main">
                <div class="shelf-name-row">
                  <span class="shelf-name">{{ item.title }}</span>
                  <span v-if="item.highlight === 'friends'" class="friends-chip">友链 · 07</span>
                </div>
                <div class="shelf-sub">{{ item.sub }}</div>
              </div>
              <span class="swap-arrow" :class="{ 'is-right': item.internal }" aria-hidden="true">
                <span>{{ item.internal ? '→' : '↗' }}</span>
                <span>{{ item.internal ? '→' : '↗' }}</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>

    <!-- 专属无进度条破碎玻璃×电台纯享舞台入口 -->
    <article class="dream-portal-card interactive-card reveal" style="--reveal-delay: 140ms">
      <div class="dream-portal-preview" aria-hidden="true" @click="$emit('open-dream', 'pure')">
        <div class="dream-mini-aurora"></div>
        <svg class="dream-mini-waves" viewBox="0 0 260 120" fill="none">
          <path d="M0 54 Q32 42 64 54 T128 54 T192 54 T260 54" stroke="#7ee7e0" stroke-opacity="0.52" stroke-width="1.4" />
          <path d="M0 68 Q34 80 68 68 T136 68 T204 68 T260 68" stroke="#f9a8d4" stroke-opacity="0.48" stroke-width="1.4" />
          <polygon points="22,22 36,14 29,34" fill="rgba(255,255,255,0.22)" stroke="#7ee7e0" stroke-width="0.9" />
          <polygon points="224,26 242,18 238,40 220,36" fill="rgba(249,168,212,0.2)" stroke="#f9a8d4" stroke-width="0.9" />
          <polygon points="34,96 48,88 42,108" fill="rgba(254,240,138,0.18)" stroke="#fef08a" stroke-width="0.8" />
          <polygon points="218,92 234,84 228,104" fill="rgba(167,243,236,0.18)" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.8" />
        </svg>
        <div class="dream-mini-feather">
          <video
            ref="preview"
            :src="loaded ? '/dream/byakuya-pingpong.mp4' : undefined"
            :poster="loaded ? '/dream/poster.webp' : undefined"
            preload="none"
            muted
            loop
            playsinline
          ></video>
        </div>
        <span class="dream-mini-fm"><i></i>FM 74.08 MHz</span>
      </div>

      <div class="dream-portal-body">
        <div class="dream-portal-tags">
          <span class="dream-portal-badge is-main">纯享舞台</span>
          <span class="dream-portal-badge">4种随机氛围</span>
          <span class="dream-portal-badge">昼夜切换</span>
        </div>
        <h3 class="dream-portal-title">星屑白夜</h3>
        <p class="dream-portal-desc">极简碎璃、深夜电台、雨窗碎光、静谧星轨。随时切换场景，也可以打开八音盒。</p>
      </div>

      <div class="dream-portal-actions">
        <button id="openDreamPureBtn" class="dream-launch-btn is-primary has-swap" type="button" @click="$emit('open-dream', 'pure')">
          <span>进入纯享舞台</span>
          <span class="swap-arrow is-right" aria-hidden="true"><span>→</span><span>→</span></span>
        </button>
        <button id="openDreamLoadingBtn" class="dream-launch-btn" type="button" @click="$emit('open-dream', 'loading')">
          预览开屏
        </button>
      </div>
    </article>
  </section>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import extrasData from '../data/extras.json'
defineEmits(['open-dream'])
const props = defineProps({ suspended: Boolean })
const preview = ref(null)
const loaded = ref(false)
let nearby = false
let observer

async function syncPreview() {
  const video = preview.value
  if (!video) return
  if (!nearby || props.suspended || document.hidden) {
    if (!video.paused) video.pause()
    return
  }
  if (!loaded.value) {
    loaded.value = true
    await nextTick()
  }
  if (video !== preview.value || !nearby || props.suspended || document.hidden || !video.paused) return
  video.muted = true
  video.play().catch(() => {}) // The poster remains visible if autoplay is denied.
}

watch(() => props.suspended, syncPreview)
onMounted(() => {
  document.addEventListener('visibilitychange', syncPreview)
  if (!('IntersectionObserver' in window)) {
    nearby = true
    syncPreview()
    return
  }
  observer = new IntersectionObserver(entries => {
    nearby = entries[entries.length - 1].isIntersecting
    syncPreview()
  }, { rootMargin: '320px 0px' })
  observer.observe(preview.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  document.removeEventListener('visibilitychange', syncPreview)
})
</script>
