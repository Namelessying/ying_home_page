<template>
  <section id="sites" class="section" aria-labelledby="sites-heading">
    <div class="section-head-bar reveal">
      <div class="section-badge glass-strong">
        <span class="section-num">01</span>
        <h2 id="sites-heading" class="section-title">网站列表</h2>
        <span class="section-sep" aria-hidden="true"></span>
        <span class="section-sub">namelessying.xin实用AI工具与原创互动叙事</span>
      </div>

      <div ref="filterGroupRef" class="filter-group glass-strong" role="group" aria-label="按分类筛选子站">
        <span class="filter-slider" :style="sliderStyle" aria-hidden="true"></span>
        <button
          v-for="tab in FILTERS"
          :key="tab.id"
          class="filter-btn"
          type="button"
          :data-filter="tab.id"
          :aria-pressed="String(activeFilter === tab.id)"
          @click="setFilter(tab.id)"
        >{{ tab.label }}</button>
      </div>
    </div>

    <div id="sitesAiGrid" class="sites-ai-grid" :hidden="activeFilter === 'arg'">
      <a
        v-for="(site, idx) in sitesData.aiSites"
        :key="site.id"
        class="site-card interactive-card has-swap reveal"
        :class="{ 'is-in': forceVisible }"
        :style="{ '--reveal-delay': `${idx * 75}ms` }"
        :href="site.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        <div
          class="visual-stage"
          :style="site.accent ? { '--stage-accent': site.accent, '--stage-border': site.border, '--stage-dot': site.dot } : undefined"
        >
          <div class="stage-top-meta">
            <span class="stage-live-chip"><i></i>{{ site.kicker }}</span>
            <span>{{ site.meta }}</span>
          </div>

          <div v-if="site.id === 'aidaily'" class="vis-daily">
            <div class="vis-ticker-row"><span class="vis-ticker-tag">MODEL</span><span>今日全球前沿AI动态已更新</span></div>
            <div class="vis-ticker-row"><span class="vis-ticker-tag">PULSE</span><span>开源生态与研究速览</span></div>
          </div>

          <div v-else-if="site.id === 'timeline'" class="vis-timeline">
            <div class="vis-timeline-rail"><div class="vis-timeline-pulse"></div></div>
            <span class="vis-node">22</span>
            <span class="vis-node">23</span>
            <span class="vis-node">24</span>
            <span class="vis-node">25</span>
            <span class="vis-node is-now">26</span>
          </div>

          <div v-else-if="site.id === 'clarity'" class="vis-split">
            <div class="vis-split-left">1× RAW</div>
            <div class="vis-split-right">4× ULTRA HD</div>
            <div class="vis-split-bar"></div>
          </div>

          <div v-else-if="site.id === 'quote'" class="vis-merge">
            <div class="vis-sheets">
              <span class="vis-sheet-chip">XLSX</span>
              <span class="vis-sheet-chip">CSV</span>
            </div>
            <div class="vis-merge-flow"></div>
            <span class="vis-merge-out">UNIFIED TABLE</span>
          </div>

          <div v-else-if="site.id === 'christmas'" class="vis-christmas" aria-hidden="true">
            <div class="vis-xmas-reticle">
              <svg class="vis-xmas-hat" viewBox="0 0 64 52" fill="none">
                <path d="M12 36C14 19 26 7 38 7C47 7 53 15 55 26C48 20 42 20 39 24C43 27 45 31 46 36H12Z" fill="#d92644" stroke="#7f1d1d" stroke-width="2" stroke-linejoin="round" />
                <path d="M20 26C24 16 32 11 39 11" stroke="rgba(255,255,255,0.45)" stroke-width="2.4" stroke-linecap="round" />
                <circle cx="55" cy="28" r="5.5" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.6" />
                <rect x="8" y="34" width="42" height="12" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.8" />
              </svg>
              <span class="vis-xmas-deg">360°</span>
            </div>
            <div class="vis-xmas-tags">
              <span class="vis-xmas-pill">真人 / 动漫 / 萌宠</span>
              <div class="vis-xmas-subrow">
                <span class="vis-xmas-chip">0°↔180°</span>
                <span class="vis-xmas-chip is-red">3款帽型</span>
              </div>
            </div>
          </div>
        </div>

        <div class="site-body">
          <h3 class="site-title">{{ site.name }}</h3>
          <p class="site-desc">{{ site.desc }}</p>
          <div class="site-foot">
            <span class="site-host">{{ site.host }}</span>
            <span class="site-cta-wrap">
              <span>打开应用</span>
              <span class="swap-arrow" aria-hidden="true"><span>↗</span><span>↗</span></span>
            </span>
          </div>
        </div>
      </a>
    </div>

    <div id="sitesArgGrid" class="sites-arg-grid" :hidden="activeFilter === 'ai'">
      <a
        class="noir-arg-card interactive-card has-swap reveal"
        :class="{ 'is-in': forceVisible }"
        style="--reveal-delay: 120ms"
        :href="arg.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span class="noir-scanlines" aria-hidden="true"></span>
        <div class="noir-top-bar">
          <span class="noir-bar-left">
            <span class="noir-dots" aria-hidden="true"><span></span><span></span><span></span></span>
            <span>{{ arg.caseTitle }}</span>
          </span>
          <span class="noir-rec-pill"><i></i>{{ arg.recLabel }}</span>
        </div>
        <div class="noir-body">
          <div class="noir-info">
            <span class="noir-kicker">{{ arg.kicker }}</span>
            <h3 class="noir-title">{{ arg.name }}</h3>
            <p class="noir-desc">{{ arg.desc }}</p>
            <div class="noir-foot">
              <span class="noir-host">{{ arg.host }}</span>
              <span class="noir-cta">
                <span>{{ arg.cta }}</span>
                <span class="swap-arrow" aria-hidden="true"><span>↗</span><span>↗</span></span>
              </span>
            </div>
          </div>
          <div class="noir-terminal" aria-hidden="true">
            <span class="noir-sweep"></span>
            <div class="noir-file-row">
              <span class="noir-file-name">/Mail/drafts/last_night.eml<span class="blink-cursor"></span></span>
              <span class="noir-tag is-alert">1封未发</span>
            </div>
            <div class="noir-file-row">
              <span class="noir-file-name">/Desktop/notes_0314.txt</span>
              <span class="noir-tag is-lock">已加密</span>
            </div>
            <div class="noir-file-row">
              <span class="noir-file-name">/Hidden/<span class="redacted">████████</span>.namelessying.xin</span>
              <span class="noir-tag is-clue">待解开</span>
            </div>
          </div>
        </div>
      </a>
    </div>
  </section>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import sitesData from '../data/sites.json'

const FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'ai', label: 'AI工具' },
  { id: 'arg', label: '互动解谜' }
]

const arg = sitesData.argMystery
const filterGroupRef = ref(null)
const activeFilter = ref('all')
const forceVisible = ref(false)
const sliderStyle = ref({ width: '0px', transform: 'translateX(0px)' })

function syncSlider() {
  const container = filterGroupRef.value
  if (!container || container.offsetWidth === 0) return
  const target = container.querySelector(`.filter-btn[data-filter="${activeFilter.value}"]`)
  if (!target) return
  sliderStyle.value = {
    width: `${target.offsetWidth}px`,
    transform: `translateX(${target.offsetLeft}px)`
  }
}

function setFilter(id) {
  activeFilter.value = id
  forceVisible.value = true
  nextTick(syncSlider)
}

onMounted(() => {
  requestAnimationFrame(syncSlider)
  window.addEventListener('resize', syncSlider)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncSlider)
})

defineExpose({ syncSlider })
</script>
