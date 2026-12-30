<template>
  <BackgroundStage :suspended="dreamOpen && dreamMode === 'pure'" />

  <!-- Clear-Screen Restore Capsule -->
  <button
    id="restoreBtn"
    :disabled="!clearMode"
    class="restore-pill glass-strong"
    type="button"
    aria-label="还原界面"
    @click="setClearMode(false)"
  >
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
      <circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.22" />
    </svg>
    <span>还原界面</span>
  </button>

  <!-- Easter Egg Toast -->
  <div id="eggToast" :inert="clearMode || !toastShow" class="egg-toast glass-strong" :class="{ 'is-show': toastShow }" role="status" aria-live="polite">
    <span>你发现了一个秘密</span>
    <a href="/secret/">前往/secret/ →</a>
  </div>

  <!-- Interactive Chibi Miku Companion + Right-Edge Restore Capsule -->
  <MascotCompanion ref="mascotRef" :inactive="clearMode" :is-playing="isMusicPlaying" />

  <!-- Fragile Glass x Starlight Radio Loading & Pure Stage -->
  <DreamStageOverlay
    :open="dreamOpen"
    :mode="dreamMode"
    :progress="dreamProgress"
    :is-playing-music="isMusicPlaying"
    @close="closeDreamStage"
    @toggle-music="onToggleMusicFromDream"
  />

  <!-- Foreground Page UI -->
  <div class="page-ui" :inert="clearMode">
    <TopNavBar
      ref="topbarRef"
      :clock="clock"
      :active-spy="activeSpy"
      :is-scrolled="isScrolled"
      :scroll-progress="scrollProgress"
      :scroll-y="scrollY"
      :is-playing="isMusicPlaying"
      @clear-screen="setClearMode(true)"
      @avatar-click="onAvatarClick"
      @playing-change="isMusicPlaying = $event"
      @dof-change="updateScrollState"
      @font-change="onFontChange"
      @open-dream="openDreamStage"
    />

    <!-- Pure Cinema Hero -->
    <section id="top" class="hero" aria-label="纯赏首屏">
      <div class="pv-watermark" :class="{ 'is-faded': scrollY > 120 }" aria-hidden="true">
        <span class="pv-num">{{ profile.heroWatermark.num }}</span>
        <div class="pv-meta">
          <span class="pv-jp">{{ profile.heroWatermark.jp }}</span>
          <span class="pv-sub">{{ profile.heroWatermark.sub }}</span>
        </div>
      </div>

      <a class="scroll-cue glass magnetic" href="#about" aria-label="向下滚动进入关于我与全部作品">
        <span class="scroll-cue-dot" aria-hidden="true"></span>
        <span>向下探索<span class="scroll-cue-detail"> · 关于我与全部作品</span></span>
        <span class="scroll-chevrons" aria-hidden="true">
          <svg viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 2 7 7 12 2" /></svg>
          <svg viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="2 2 7 7 12 2" /></svg>
        </span>
      </a>
    </section>

    <!-- Main Flow -->
    <main class="main-flow">
      <AboutSection
        ref="aboutRef"
        :suspended="dreamOpen || clearMode"
        :clock="clock"
        :secret-revealed="secretRevealed"
        :avatar-spinning="avatarSpinning"
        @avatar-click="onAvatarClick"
      />
      <SitesSection ref="sitesRef" />
      <MmdSection ref="mmdRef" />
      <ExtrasSection :suspended="dreamOpen || clearMode" @open-dream="openDreamStage" />
    </main>

    <SiteFooter @trigger-egg="revealSecret(true)" />
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import profile from './data/profile.json'
import { useClock } from './composables/useClock'
import { usePreferences } from './composables/usePreferences'
import BackgroundStage from './components/BackgroundStage.vue'
import TopNavBar from './components/TopNavBar.vue'
import AboutSection from './components/AboutSection.vue'
import SitesSection from './components/SitesSection.vue'
import MmdSection from './components/MmdSection.vue'
import ExtrasSection from './components/ExtrasSection.vue'
import MascotCompanion from './components/MascotCompanion.vue'
import DreamStageOverlay from './components/DreamStageOverlay.vue'
import SiteFooter from './components/SiteFooter.vue'

const { clock } = useClock()
const { prefs } = usePreferences()

const topbarRef = ref(null)
const aboutRef = ref(null)
const sitesRef = ref(null)
const mmdRef = ref(null)
const mascotRef = ref(null)

const activeSpy = ref('top')
const isScrolled = ref(false)
const scrollProgress = ref(0)
const scrollY = ref(0)
const isMusicPlaying = ref(false)
const secretRevealed = ref(false)
const avatarSpinning = ref(false)
const toastShow = ref(false)
const dreamOpen = ref(new URLSearchParams(window.location.search).get('dream') === '1')
const dreamMode = ref('pure')
const dreamProgress = ref(0)

const SPY_TARGETS = ['top', 'about', 'sites', 'mmd', 'extras']
let reducedMotion = false
const clearMode = ref(false)
let clickTimes = []
let keyBuffer = ''
let toastTimer = null
let spinTimer = null
let dreamProgressTimer = null
let dreamFinishTimer = null
let posterWait = null
let observer = null
const cleanupPointerListeners = []

function clearDreamTimers() {
  posterWait?.abort()
  posterWait = null
  if (dreamProgressTimer) { window.clearInterval(dreamProgressTimer); dreamProgressTimer = null }
  if (dreamFinishTimer) { window.clearTimeout(dreamFinishTimer); dreamFinishTimer = null }
}

function closeDreamStage() {
  clearDreamTimers()
  dreamOpen.value = false
}

function onToggleMusicFromDream() {
  topbarRef.value?.toggleMusic()
}

function openDreamStage(mode = 'pure') {
  clearDreamTimers()
  dreamMode.value = mode === 'loading' ? 'loading' : 'pure'
  dreamOpen.value = true
  if (dreamMode.value === 'loading') {
    dreamProgress.value = 12
    dreamProgressTimer = window.setInterval(() => {
      if (dreamProgress.value < 92) {
        dreamProgress.value = Math.min(92, dreamProgress.value + 4 + Math.random() * 5)
      }
    }, 110)
    dreamFinishTimer = window.setTimeout(() => {
      clearDreamTimers()
      dreamProgress.value = 100
      dreamFinishTimer = window.setTimeout(() => {
        dreamOpen.value = false
      }, 280)
    }, 2400)
  }
}

function maybeStartColdPreloader() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('dream') === '1') {
    openDreamStage('pure')
    return
  }
  if (params.get('loading') === '1') {
    openDreamStage('loading')
    return
  }
  if (reducedMotion) return
  const still = document.querySelector('#wallpaper img')
  // A settled poster needs no overlay, even while unrelated resources load.
  if (!still || still.complete) return

  clearDreamTimers()
  dreamMode.value = 'loading'
  dreamProgress.value = 18
  dreamOpen.value = true
  const openedAt = performance.now()
  const pending = new AbortController()
  posterWait = pending

  dreamProgressTimer = window.setInterval(() => {
    if (dreamProgress.value < 90) {
      dreamProgress.value = Math.min(90, dreamProgress.value + (90 - dreamProgress.value) * 0.16)
    }
  }, 90)

  const finishColdLoad = () => {
    if (pending.signal.aborted) return
    clearDreamTimers()
    const elapsed = performance.now() - openedAt
    const wait = Math.max(0, 720 - elapsed)
    dreamFinishTimer = window.setTimeout(() => {
      dreamProgress.value = 100
      dreamFinishTimer = window.setTimeout(() => {
        dreamOpen.value = false
      }, 240)
    }, wait)
  }

  still.addEventListener('load', finishColdLoad, { signal: pending.signal })
  still.addEventListener('error', finishColdLoad, { signal: pending.signal })
  dreamFinishTimer = window.setTimeout(finishColdLoad, 4200)
}

function setClearMode(val) {
  clearMode.value = val
  document.body.classList.toggle('is-clear', val)
  nextTick(() => {
    if (val) document.getElementById('restoreBtn')?.focus({ preventScroll: true })
    else topbarRef.value?.focusClearTrigger()
  })
}

function updateScrollState() {
  const y = window.scrollY
  scrollY.value = y
  isScrolled.value = y > 24
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
  scrollProgress.value = Math.min(1, Math.max(0, y / maxScroll))

  if (prefs.dofEnabled && !reducedMotion) {
    const ratio = Math.min(1, Math.max(0, (y - window.innerHeight * 0.35) / (window.innerHeight * 0.45)))
    document.documentElement.style.setProperty('--scroll-dof', `${(ratio * 3.2).toFixed(2)}px`)
  } else {
    document.documentElement.style.setProperty('--scroll-dof', '0px')
  }

  const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 40
  if (nearBottom) {
    activeSpy.value = 'extras'
    return
  }
  const probe = y + 200
  let current = 'top'
  for (const id of SPY_TARGETS) {
    const sec = document.getElementById(id)
    if (sec && sec.offsetTop <= probe) current = id
  }
  activeSpy.value = current
}

function revealSecret(showToast) {
  avatarSpinning.value = false
  if (spinTimer) window.clearTimeout(spinTimer)
  requestAnimationFrame(() => {
    avatarSpinning.value = true
    spinTimer = window.setTimeout(() => {
      avatarSpinning.value = false
    }, 750)
  })
  secretRevealed.value = true
  mascotRef.value?.say('哇！居然被你发现秘密入口啦✨')
  if (showToast) {
    toastShow.value = true
    if (toastTimer) window.clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => {
      toastShow.value = false
    }, 5000)
  }
}

function onAvatarClick(isTopbar) {
  const now = Date.now()
  clickTimes = clickTimes.filter((t) => now - t <= 2000)
  clickTimes.push(now)
  if (clickTimes.length >= 5) {
    clickTimes = []
    revealSecret(isTopbar)
  }
}

function onFontChange() {
  aboutRef.value?.lockQuoteHeight()
  sitesRef.value?.syncSlider()
}

function onKeyDown(e) {
  if (e.key === 'Escape') {
    if (dreamOpen.value) {
      closeDreamStage()
    } else if (mmdRef.value?.isLightboxOpen()) {
      mmdRef.value.closeLightbox()
    } else if (clearMode.value) {
      setClearMode(false)
    } else {
      topbarRef.value?.closePanels()
    }
    return
  }
  if (mmdRef.value?.isLightboxOpen()) {
    if (e.key === 'ArrowLeft') mmdRef.value.stepLightbox(-1)
    if (e.key === 'ArrowRight') mmdRef.value.stepLightbox(1)
    return
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
  if (e.key.length === 1) {
    keyBuffer = (keyBuffer + e.key.toLowerCase()).slice(-4)
    if (keyBuffer === 'miku') {
      keyBuffer = ''
      revealSecret(true)
    }
  }
}

function setupInteractiveHover() {
  if (reducedMotion || !window.matchMedia('(hover: hover)').matches) return
  const FLAT_WIDE_SELECTOR =
    '.about-banner, .noir-arg-card, .creator-portal-card, .shelf-card, .tile-card.is-wide, .dream-portal-card'

  let activeCard = null
  let activeMag = null

  const onMove = (e) => {
    const card = e.target.closest('.interactive-card')
    if (activeCard && activeCard !== card) {
      activeCard.style.transform = ''
      activeCard = null
    }
    if (card) {
      activeCard = card
      const rect = card.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      card.style.setProperty('--mx', `${x}px`)
      card.style.setProperty('--my', `${y}px`)
      if (card.matches(FLAT_WIDE_SELECTOR)) {
        card.style.transform = 'translateY(-2px)'
      } else {
        const rx = (y / rect.height - 0.5) * -2.4
        const ry = (x / rect.width - 0.5) * 2.4
        card.style.transform = `perspective(960px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`
      }
    }

    const mag = e.target.closest('.magnetic')
    if (activeMag && activeMag !== mag) {
      activeMag.style.transform = ''
      activeMag = null
    }
    if (mag) {
      activeMag = mag
      const r = mag.getBoundingClientRect()
      const dx = ((e.clientX - r.left) / r.width - 0.5) * 6
      const dy = ((e.clientY - r.top) / r.height - 0.5) * 6
      mag.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
    }
  }

  const onLeaveWindow = () => {
    if (activeCard) {
      activeCard.style.transform = ''
      activeCard = null
    }
    if (activeMag) {
      activeMag.style.transform = ''
      activeMag = null
    }
  }

  document.addEventListener('mousemove', onMove, { passive: true })
  document.addEventListener('mouseleave', onLeaveWindow)
  cleanupPointerListeners.push(() => {
    document.removeEventListener('mousemove', onMove)
    document.removeEventListener('mouseleave', onLeaveWindow)
  })
}

onMounted(() => {
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.addEventListener('scroll', updateScrollState, { passive: true })
  document.addEventListener('keydown', onKeyDown)
  updateScrollState()

  if (!reducedMotion && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    )
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el))
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'))
  }

  setupInteractiveHover()
  maybeStartColdPreloader()
})

onBeforeUnmount(() => {
  clearDreamTimers()
  window.removeEventListener('scroll', updateScrollState)
  document.removeEventListener('keydown', onKeyDown)
  if (observer) observer.disconnect()
  if (toastTimer) window.clearTimeout(toastTimer)
  if (spinTimer) window.clearTimeout(spinTimer)
  cleanupPointerListeners.forEach((fn) => fn())
})
</script>
