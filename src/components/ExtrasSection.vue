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
  </section>
</template>

<script setup>
import extrasData from '../data/extras.json'
</script>
