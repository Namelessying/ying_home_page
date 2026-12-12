<template>
  <!-- The responsive still is in index.html so it paints before Vue mounts. -->
  <Teleport to="#wallpaper">
    <video
      v-if="useVideo"
      ref="videoRef"
      class="bg-media bg-video"
      :class="{ 'is-ready': videoReady }"
      muted loop playsinline preload="none"
      src="/img/wallpaper/dynamic/鸦江老师miku01/miku01.webm"
      @playing="onPlaying"
      @error="onVideoError"
      @waiting="watchBuffer"
      @progress="onVideoProgress"
    ></video>
  </Teleport>

  <div
    v-if="!reducedMotion"
    ref="motesRef"
    class="motes-layer"
    aria-hidden="true"
  >
    <span
      v-for="(m, idx) in motes"
      :key="'m-' + idx"
      :class="m.type"
      :style="{
        left: `${m.left}%`,
        top: `${m.top}%`,
        width: `${m.size}px`,
        height: `${m.size}px`,
        '--dur': `${m.dur}s`,
        '--delay': `${m.delay}s`,
        '--dx': m.dx
      }"
    ></span>
    <span
      v-for="(n, idx) in notes"
      :key="'n-' + idx"
      class="mote-note"
      :style="{
        left: `${n.left}%`,
        top: `${n.top}%`,
        '--dur': `${n.dur}s`,
        '--delay': `${n.delay}s`,
        '--dx': n.dx
      }"
    >{{ n.ch }}</span>
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { connection, allowWallpaper } from '../composables/mediaNetwork'

const useVideo = ref(false)
const videoRef = ref(null)
const motesRef = ref(null)
const videoReady = ref(false)
const reducedMotion = ref(false)

const motes = [
  { type: 'mote', left: 8, top: 84, size: 7, dur: 14, delay: 0, dx: '26px' },
  { type: 'mote is-cyan', left: 22, top: 92, size: 10, dur: 18, delay: -4, dx: '-20px' },
  { type: 'mote is-petal', left: 16, top: 10, size: 10, dur: 15, delay: -2, dx: '44px' },
  { type: 'mote is-petal', left: 74, top: 8, size: 9, dur: 17, delay: -7, dx: '-38px' },
  { type: 'mote is-cyan', left: 62, top: 88, size: 8, dur: 15, delay: -10, dx: '22px' },
  { type: 'mote', left: 86, top: 90, size: 9, dur: 16, delay: -6, dx: '-24px' }
]

const notes = [
  { ch: '♪', left: 14, top: 86, dur: 16, delay: -3, dx: '28px' },
  { ch: '♫', left: 82, top: 84, dur: 19, delay: -9, dx: '-30px' },
  { ch: '♪', left: 48, top: 92, dur: 17, delay: -12, dx: '20px' }
]

const SPARK_CHARS = ['✦', '♪', '✧', '⋆']
const SPARK_COLORS = ['#39c5bb', '#0284c7', '#f59e0b', '#db2777']

const compactTouchMQ = window.matchMedia('(max-width: 639px) and (pointer: coarse)')
const motionMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
const net = connection()
let retryTimer
let retried = false
let buffering = false

function watchBuffer() {
  const video = videoRef.value
  if (!video || retried || document.hidden) return
  buffering = true
  window.clearTimeout(retryTimer)
  retryTimer = window.setTimeout(() => {
    if (video !== videoRef.value || document.hidden || !buffering || video.readyState >= 3) return
    retryVideo(video)
  }, 12000)
}

function onVideoProgress() {
  if (buffering) watchBuffer()
}

function retryVideo(video) {
  if (retried || !useVideo.value || document.hidden) return
  retried = true
  buffering = false
  videoReady.value = false
  const time = video.currentTime
  const direct = new URL(video.src)
  direct.searchParams.set('direct', '1')
  video.src = direct.href
  if (time > 0) video.currentTime = time
  syncBgPlayback()
}

function onPlaying(event) {
  if (event.target !== videoRef.value || !useVideo.value || document.hidden) return
  videoReady.value = true
  buffering = false
  window.clearTimeout(retryTimer)
}

function onVideoError(event) {
  const video = event.target
  if (video !== videoRef.value) return
  videoReady.value = false
  window.clearTimeout(retryTimer)
  buffering = false
  // Keep the poster visible. Allow a single automatic retry for network, decode or source errors.
  if (retried || ![2, 3, 4].includes(video.error?.code)) return
  retryTimer = window.setTimeout(() => {
    if (video === videoRef.value && video.error) retryVideo(video)
  }, 1800)
}

async function syncBgPlayback() {
  reducedMotion.value = motionMQ.matches
  if (!allowWallpaper(net, compactTouchMQ.matches, reducedMotion.value)) {
    window.clearTimeout(retryTimer)
    const video = videoRef.value
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
    useVideo.value = videoReady.value = false
    retried = buffering = false
    return
  }
  if (document.hidden) {
    window.clearTimeout(retryTimer)
    buffering = false
    videoRef.value?.pause()
    return
  }
  useVideo.value = true
  await nextTick()
  const video = videoRef.value
  if (!video || !useVideo.value || document.hidden) return
  if (!video.paused && !video.error && !video.ended && videoReady.value) return
  if (video.error) video.load()
  video.muted = true
  if (video.readyState < 3 && !buffering) watchBuffer()
  try {
    await video.play()
    if (video === videoRef.value && !video.paused) videoReady.value = true
  } catch (error) {
    if (video === videoRef.value && error.name !== 'AbortError') {
      videoReady.value = false
      if (error.name === 'NotAllowedError') {
        buffering = false
        window.clearTimeout(retryTimer)
      }
    }
  }
}

function onMouseMove(e) {
  if (!motesRef.value) return
  const px = (e.clientX / window.innerWidth - 0.5) * -18
  const py = (e.clientY / window.innerHeight - 0.5) * -14
  motesRef.value.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`
}

function onClickSpark(e) {
  if (reducedMotion.value || e.target.closest('input, label, .popover, .mascot-hide-btn, .mascot-restore-tab, .lightbox-dialog')) return
  if (window.getSelection && window.getSelection().toString()) return
  for (let i = 0; i < 4; i++) {
    const sp = document.createElement('span')
    sp.className = 'click-spark'
    sp.textContent = SPARK_CHARS[i % SPARK_CHARS.length]
    const angle = (Math.PI * 2 * i) / 4 + (Math.random() * 0.45 - 0.22)
    const dist = 22 + Math.random() * 18
    sp.style.left = `${e.clientX}px`
    sp.style.top = `${e.clientY}px`
    sp.style.fontSize = `${10 + Math.random() * 4}px`
    sp.style.color = SPARK_COLORS[i % SPARK_COLORS.length]
    sp.style.setProperty('--tx', `${(Math.cos(angle) * dist).toFixed(1)}px`)
    sp.style.setProperty('--ty', `${(Math.sin(angle) * dist - 12).toFixed(1)}px`)
    sp.style.setProperty('--rot', `${Math.round(Math.random() * 80 - 40)}deg`)
    document.body.appendChild(sp)
    window.setTimeout(() => sp.remove(), 760)
  }
}

// A browser may initially refuse autoplay or suspend a background tab.
// Retry in a real user gesture, leaving an active stream alone.
function resumeOnInteraction() {
  const video = videoRef.value
  if (!document.hidden && video?.paused && !video.error) syncBgPlayback()
}

function onPageShow(event) {
  if (event.persisted) syncBgPlayback()
}

onMounted(() => {
  document.addEventListener('click', resumeOnInteraction, true)
  document.addEventListener('keydown', resumeOnInteraction, true)
  window.addEventListener('pageshow', onPageShow)
  syncBgPlayback()
  compactTouchMQ.addEventListener('change', syncBgPlayback)
  motionMQ.addEventListener('change', syncBgPlayback)
  net?.addEventListener?.('change', syncBgPlayback)
  window.addEventListener('online', syncBgPlayback)
  document.addEventListener('visibilitychange', syncBgPlayback)
  if (!reducedMotion.value) {
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('click', onClickSpark)
  }
})

onBeforeUnmount(() => {
  window.clearTimeout(retryTimer)
  document.removeEventListener('click', resumeOnInteraction, true)
  document.removeEventListener('keydown', resumeOnInteraction, true)
  window.removeEventListener('pageshow', onPageShow)
  compactTouchMQ.removeEventListener('change', syncBgPlayback)
  motionMQ.removeEventListener('change', syncBgPlayback)
  net?.removeEventListener?.('change', syncBgPlayback)
  window.removeEventListener('online', syncBgPlayback)
  document.removeEventListener('visibilitychange', syncBgPlayback)
  window.removeEventListener('mousemove', onMouseMove)
  document.removeEventListener('click', onClickSpark)
})
</script>
