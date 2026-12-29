<template>
  <Teleport to="body">
    <div
      v-if="mounted"
      class="dream-stage"
      :data-style="activeStyle"
      :class="[
        isDarkResolved ? 'is-dark' : 'is-light',
        { 'is-pure': mode === 'pure', 'is-exiting': exiting, 'is-gone': gone, 'is-ui-idle': uiIdle && mode === 'pure' }
      ]"
      role="dialog"
      aria-modal="true"
      :aria-label="mode === 'pure' ? '白夜动态无进度条纯享舞台' : '页面加载中'"
      @pointermove="bumpUi"
      @pointerdown="bumpUi"
    >
      <div class="dream-iris-bloom" aria-hidden="true"></div>
      <div class="dream-soft-glow" :style="{ background: currentGlow }" aria-hidden="true"></div>
      <div class="dream-vignette" aria-hidden="true"></div>
      <canvas ref="bgCanvasRef" class="dream-canvas is-bg" aria-hidden="true"></canvas>

      <div ref="heroWrapRef" class="dream-hero-wrap">
        <div class="dream-hero-aura" aria-hidden="true"></div>
        <div class="dream-hero-float">
          <div ref="featherMaskRef" class="dream-feather-mask">
            <video
              ref="videoRef"
              src="/dream/byakuya-pingpong.mp4"
              poster="/dream/poster.webp"
              autoplay
              muted
              loop
              playsinline
            ></video>
          </div>
        </div>
      </div>

      <canvas ref="fgCanvasRef" class="dream-canvas is-fg" aria-hidden="true"></canvas>
      <div class="dream-scanlines" aria-hidden="true"></div>

      <!-- 仅深夜电台样式(B)显示极克制频点微标（不含个人名字） -->
      <div class="dream-radio-tag" aria-hidden="true">
        <span class="dream-radio-dot"></span>
        <span ref="radioTxtRef">FM 74.08 MHz</span>
      </div>

      <!-- 仅加载模式展示极细进度条；纯享模式完全无进度条 -->
      <div v-if="mode === 'loading'" class="dream-hud">
        <div class="dream-hud-track">
          <div class="dream-hud-fill" :style="{ width: `${clampedProgress}%` }"></div>
        </div>
        <div class="dream-hud-row">
          <span class="dream-hud-hint">{{ resolvedHint }}</span>
          <span class="dream-hud-pct">{{ String(Math.round(clampedProgress)).padStart(2, '0') }}%</span>
        </div>
      </div>

      <!-- 纯享模式右上角极轻浮动控制胶囊（静止3.2秒自动淡隐） -->
      <div v-if="mode === 'pure'" class="dream-pure-dock">
        <button class="dream-dock-btn" type="button" @click="cycleStyle">
          {{ activeStyleMeta.name }} ↻
        </button>
        <button class="dream-dock-btn" type="button" @click="cycleThemeOverride">
          {{ themeBtnLabel }}
        </button>
        <button
          class="dream-dock-btn"
          :class="{ 'is-active': isPlayingMusic }"
          type="button"
          @click="$emit('toggle-music')"
        >
          {{ isPlayingMusic ? '八音盒播放中' : '轻启八音盒' }}
        </button>
        <button class="dream-dock-btn is-primary" type="button" @click="requestClose">
          返回主页
        </button>
      </div>

      <button
        v-else-if="allowSkip"
        class="dream-skip-btn"
        type="button"
        @click="requestClose"
      >跳过</button>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { createDreamStageEngine, DREAM_STYLES, pickRandomDreamStyle } from '../utils/dreamStageEngine'

const GLOWS = {
  A: {
    dark: 'radial-gradient(circle at 26% 30%, rgba(80,192,208,0.22), transparent 52%), radial-gradient(circle at 76% 68%, rgba(226,134,186,0.18), transparent 54%)',
    light: 'radial-gradient(circle at 24% 28%, rgba(168,236,238,0.44), transparent 54%), radial-gradient(circle at 76% 70%, rgba(255,198,224,0.46), transparent 56%)'
  },
  B: {
    dark: 'radial-gradient(circle at 50% 48%, rgba(56,148,166,0.22), transparent 58%), radial-gradient(circle at 80% 24%, rgba(196,102,150,0.14), transparent 52%)',
    light: 'radial-gradient(circle at 50% 48%, rgba(255,214,228,0.42), transparent 60%), radial-gradient(circle at 22% 76%, rgba(186,234,234,0.36), transparent 54%)'
  },
  C: {
    dark: 'radial-gradient(circle at 30% 62%, rgba(92,164,214,0.24), transparent 56%), radial-gradient(circle at 72% 34%, rgba(232,166,204,0.18), transparent 54%)',
    light: 'radial-gradient(circle at 28% 58%, rgba(182,226,255,0.46), transparent 56%), radial-gradient(circle at 74% 34%, rgba(255,204,226,0.44), transparent 56%)'
  },
  D: {
    dark: 'radial-gradient(circle at 50% 46%, rgba(110,196,210,0.18), transparent 56%), radial-gradient(circle at 72% 72%, rgba(242,164,206,0.16), transparent 54%)',
    light: 'radial-gradient(circle at 34% 32%, rgba(255,228,184,0.44), transparent 56%), radial-gradient(circle at 72% 68%, rgba(255,194,222,0.44), transparent 56%)'
  }
}

const props = defineProps({
  open: { type: Boolean, default: false },
  mode: { type: String, default: 'pure' },
  progress: { type: Number, default: 0 },
  statusText: { type: String, default: '' },
  isPlayingMusic: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'toggle-music'])

const mounted = ref(false)
const exiting = ref(false)
const gone = ref(false)
const allowSkip = ref(false)
const uiIdle = ref(false)
const activeStyle = ref('A')
const siteTheme = ref(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
const localThemeOverride = ref('auto')

const bgCanvasRef = ref(null)
const fgCanvasRef = ref(null)
const heroWrapRef = ref(null)
const featherMaskRef = ref(null)
const radioTxtRef = ref(null)
const videoRef = ref(null)

let engine = null
let themeObserver = null
let idleTimer = null
let skipTimer = null
let exitTimer = null

const isDarkResolved = computed(() => {
  if (localThemeOverride.value === 'dark') return true
  if (localThemeOverride.value === 'light') return false
  return siteTheme.value === 'dark'
})

const activeStyleMeta = computed(() => DREAM_STYLES.find((s) => s.id === activeStyle.value) || DREAM_STYLES[0])
const currentGlow = computed(() => GLOWS[activeStyle.value][isDarkResolved.value ? 'dark' : 'light'])
const clampedProgress = computed(() => Math.max(0, Math.min(100, props.progress)))

const resolvedHint = computed(() => {
  if (props.statusText) return props.statusText
  return isDarkResolved.value ? activeStyleMeta.value.hintDark : activeStyleMeta.value.hintLight
})

const themeBtnLabel = computed(() => {
  if (localThemeOverride.value === 'auto') return isDarkResolved.value ? '星夜 · 随外观' : '白昼 · 随外观'
  return localThemeOverride.value === 'dark' ? '星夜' : '白昼'
})

function cycleStyle() {
  const idx = DREAM_STYLES.findIndex((s) => s.id === activeStyle.value)
  const next = DREAM_STYLES[(idx + 1) % DREAM_STYLES.length].id
  activeStyle.value = next
  featherMaskRef.value?.classList.remove('is-drift')
  try { sessionStorage.setItem('ying_dream_last_style', next) } catch {}
}

function cycleThemeOverride() {
  if (localThemeOverride.value === 'auto') {
    localThemeOverride.value = siteTheme.value === 'dark' ? 'light' : 'dark'
  } else if (localThemeOverride.value !== siteTheme.value) {
    localThemeOverride.value = siteTheme.value
  } else {
    localThemeOverride.value = 'auto'
  }
}

function bumpUi() {
  if (props.mode !== 'pure') return
  uiIdle.value = false
  if (idleTimer) window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => { uiIdle.value = true }, 3200)
}

function teardownEngine() {
  if (engine) { engine.destroy(); engine = null }
  if (idleTimer) { window.clearTimeout(idleTimer); idleTimer = null }
  if (skipTimer) { window.clearTimeout(skipTimer); skipTimer = null }
}

async function mountEngine() {
  mounted.value = true
  exiting.value = false
  gone.value = false
  allowSkip.value = false
  localThemeOverride.value = 'auto'
  activeStyle.value = pickRandomDreamStyle()
  siteTheme.value = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'

  await nextTick()
  if (!bgCanvasRef.value || !fgCanvasRef.value) return
  teardownEngine()
  engine = createDreamStageEngine({
    bgCanvas: bgCanvasRef.value,
    fgCanvas: fgCanvasRef.value,
    heroWrap: heroWrapRef.value,
    featherMask: featherMaskRef.value,
    radioTxtEl: radioTxtRef.value,
    getDark: () => isDarkResolved.value,
    getStyle: () => activeStyle.value
  })
  syncStagePlayback()
  if (props.mode === 'pure') bumpUi()
  else skipTimer = window.setTimeout(() => { allowSkip.value = true }, 700)
}

function syncStagePlayback() {
  if (!engine || !props.open) return
  if (document.hidden) {
    engine.stop()
    videoRef.value?.pause()
    return
  }
  engine.start()
  videoRef.value?.play().catch(() => {})
}

function finishExit() {
  if (!mounted.value || exiting.value) return
  exiting.value = true
  if (exitTimer) window.clearTimeout(exitTimer)
  exitTimer = window.setTimeout(() => {
    gone.value = true
    exitTimer = window.setTimeout(() => {
      teardownEngine()
      mounted.value = false
      exiting.value = false
      gone.value = false
    }, 520)
  }, 260)
}

function requestClose() { emit('close') }

watch(
  () => props.open,
  (val) => {
    if (val) {
      if (exitTimer) { window.clearTimeout(exitTimer); exitTimer = null }
      mountEngine()
    } else if (mounted.value) {
      finishExit()
    }
  },
  { immediate: true }
)

onMounted(() => {
  document.addEventListener('visibilitychange', syncStagePlayback)
  themeObserver = new MutationObserver(() => {
    siteTheme.value = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', syncStagePlayback)
  if (exitTimer) window.clearTimeout(exitTimer)
  themeObserver?.disconnect()
  teardownEngine()
})
</script>

<style scoped>
.dream-stage {
  --dream-bg: #fff7fa;
  --dream-vignette: radial-gradient(circle at 50% 50%, transparent 46%, rgba(232, 174, 204, 0.22) 100%);
  --dream-scanline: rgba(120, 68, 98, 0.025);
  --dream-track: rgba(226, 146, 178, 0.22);
  --dream-fill: linear-gradient(90deg, #f9a8d4 0%, #f47299 55%, #5eead4 100%);
  --dream-pct: #c44a7a;
  --dream-hint: rgba(118, 82, 108, 0.8);
  --dream-radio-ink: rgba(128, 82, 112, 0.66);
  --dream-pill-bg: rgba(255, 255, 255, 0.56);
  --dream-pill-border: rgba(240, 160, 190, 0.32);
  --dream-btn-bg: rgba(255, 255, 255, 0.88);
  --dream-btn-ink: #2b2238;

  position: fixed;
  inset: 0;
  z-index: 220;
  background: var(--dream-bg);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: opacity 0.52s ease, background 0.45s ease;
}

.dream-stage.is-dark {
  --dream-bg: #09121a;
  --dream-vignette: radial-gradient(circle at 50% 50%, transparent 40%, rgba(3, 7, 13, 0.74) 100%);
  --dream-scanline: rgba(210, 244, 250, 0.032);
  --dream-track: rgba(196, 238, 240, 0.14);
  --dream-fill: linear-gradient(90deg, #7ee7e0 0%, #fbcfe8 55%, #fef08a 100%);
  --dream-pct: #b6f0ec;
  --dream-hint: rgba(192, 222, 230, 0.78);
  --dream-radio-ink: rgba(188, 228, 236, 0.6);
  --dream-pill-bg: rgba(8, 18, 28, 0.52);
  --dream-pill-border: rgba(167, 243, 236, 0.22);
  --dream-btn-bg: rgba(22, 38, 52, 0.84);
  --dream-btn-ink: #e8f7f8;
}

.dream-stage.is-exiting { pointer-events: none; }
.dream-stage.is-exiting .dream-iris-bloom { opacity: 1; transform: translate(-50%, -50%) scale(24); }
.dream-stage.is-gone { opacity: 0; }

.dream-iris-bloom {
  position: absolute;
  left: 50%;
  top: 48%;
  z-index: 38;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(0.01);
  background: radial-gradient(circle, #ffffff 0%, #fff4d6 34%, #ffd8ea 68%, rgba(255, 255, 255, 0) 100%);
  opacity: 0;
  pointer-events: none;
  transition: transform 0.76s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;
}

.dream-soft-glow {
  position: absolute;
  inset: -15%;
  z-index: 1;
  pointer-events: none;
  filter: blur(72px);
  transition: background 0.6s ease;
}

.dream-vignette { position: absolute; inset: 0; z-index: 2; pointer-events: none; background: var(--dream-vignette); }
.dream-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.dream-canvas.is-bg { z-index: 5; }
.dream-canvas.is-fg { z-index: 18; }

.dream-hero-wrap {
  position: relative;
  z-index: 12;
  width: min(560px, 90vw);
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform;
}
.dream-hero-aura {
  position: absolute;
  inset: -12%;
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(255, 224, 240, 0.24) 0%, rgba(167, 243, 236, 0.14) 44%, transparent 72%);
  filter: blur(26px);
  animation: dAura 6s ease-in-out infinite;
}
.dream-stage.is-dark .dream-hero-aura {
  background: radial-gradient(ellipse at 50% 50%, rgba(126, 231, 224, 0.18) 0%, rgba(249, 168, 212, 0.14) 44%, transparent 72%);
}
@keyframes dAura { 0%, 100% { transform: scale(0.96); opacity: 0.72; } 50% { transform: scale(1.05); opacity: 1; } }

.dream-hero-float { position: relative; width: 100%; height: 100%; animation: dFloat 6s ease-in-out infinite; }
@keyframes dFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }

.dream-feather-mask {
  position: relative;
  width: 100%;
  height: 100%;
  -webkit-mask-image: radial-gradient(ellipse 44% 44% at 50% 50%, #000 46%, rgba(0, 0, 0, 0.7) 68%, rgba(0, 0, 0, 0.16) 85%, transparent 96%);
  mask-image: radial-gradient(ellipse 44% 44% at 50% 50%, #000 46%, rgba(0, 0, 0, 0.7) 68%, rgba(0, 0, 0, 0.16) 85%, transparent 96%);
  transition: filter 0.14s ease, transform 0.14s ease;
}
.dream-feather-mask.is-drift {
  filter: drop-shadow(-3px 0 4px rgba(103, 232, 249, 0.45)) drop-shadow(3px 0 4px rgba(244, 114, 182, 0.42));
  transform: translateX(1.2px);
}
.dream-feather-mask video { width: 100%; height: 100%; object-fit: cover; display: block; }

.dream-scanlines {
  position: absolute;
  inset: 0;
  z-index: 22;
  pointer-events: none;
  opacity: 0;
  background: repeating-linear-gradient(0deg, transparent 0px, transparent 2px, var(--dream-scanline) 2px, var(--dream-scanline) 3px);
  transition: opacity 0.4s ease;
}
.dream-stage[data-style="B"] .dream-scanlines { opacity: 0.9; }

.dream-radio-tag {
  position: absolute;
  top: 20px;
  left: 22px;
  z-index: 25;
  pointer-events: none;
  font-family: ui-monospace, "SF Mono", Menlo, monospace;
  font-size: 10.5px;
  letter-spacing: 0.16em;
  color: var(--dream-radio-ink);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  opacity: 0;
  transition: opacity 0.35s ease;
  user-select: none;
}
.dream-stage[data-style="B"] .dream-radio-tag { opacity: 1; }
.dream-radio-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #f47299;
  box-shadow: 0 0 8px rgba(244, 114, 153, 0.8);
  animation: dBlink 2.2s ease-in-out infinite;
}
.dream-stage.is-dark .dream-radio-dot { background: #7ee7e0; box-shadow: 0 0 8px rgba(126, 231, 224, 0.85); }
@keyframes dBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

.dream-hud {
  position: relative;
  z-index: 28;
  margin-top: 10px;
  width: min(310px, 76vw);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.dream-hud-track { position: relative; width: 100%; height: 3px; border-radius: 999px; background: var(--dream-track); }
.dream-hud-fill { height: 100%; border-radius: 999px; background: var(--dream-fill); transition: width 0.24s cubic-bezier(0.22, 1, 0.36, 1); }
.dream-hud-row { width: 100%; display: flex; align-items: center; justify-content: space-between; font-size: 11px; letter-spacing: 0.1em; }
.dream-hud-hint { font-family: "Hiragino Mincho ProN", "Songti SC", Georgia, serif; color: var(--dream-hint); }
.dream-hud-pct { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-weight: 700; color: var(--dream-pct); font-variant-numeric: tabular-nums; }

.dream-pure-dock {
  position: absolute;
  top: 16px;
  right: 18px;
  z-index: 34;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--dream-pill-bg);
  border: 1px solid var(--dream-pill-border);
  backdrop-filter: blur(14px);
  transition: opacity 0.45s ease;
}
.dream-stage.is-ui-idle .dream-pure-dock { opacity: 0.14; }
.dream-pure-dock:hover { opacity: 1 !important; }

.dream-dock-btn {
  height: 29px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--dream-pill-border);
  background: var(--dream-btn-bg);
  color: var(--dream-btn-ink);
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease;
}
.dream-dock-btn:hover { transform: translateY(-1px); }
.dream-dock-btn.is-active {
  background: rgba(57, 197, 187, 0.22);
  border-color: rgba(57, 197, 187, 0.65);
  color: var(--dream-pct);
}
.dream-dock-btn.is-primary {
  background: linear-gradient(135deg, #ec5a8e, #39c5bb);
  border-color: transparent;
  color: #ffffff;
}

.dream-skip-btn {
  position: absolute;
  top: 18px;
  right: 20px;
  z-index: 34;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--dream-pill-border);
  background: var(--dream-pill-bg);
  color: var(--dream-radio-ink);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(10px);
}

@media (max-width: 640px) {
  .dream-hero-wrap { width: min(370px, 94vw); }
  .dream-radio-tag { top: 14px; left: 14px; font-size: 9.5px; }
  .dream-pure-dock {
    top: auto;
    bottom: 24px;
    left: 12px;
    right: 12px;
    justify-content: center;
    border-radius: 18px;
  }
}
</style>
