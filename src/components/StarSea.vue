<template>
  <section class="star-sea reveal" ref="stage" aria-labelledby="sea-title">
    <img class="sea-backdrop" loading="lazy" decoding="async" src="/img/night/whale.webp" alt="星光闪烁的深蓝鲸鱼从灯塔和海面上空游过" />
    <canvas ref="sky" tabindex="0" role="button" :aria-label="drawing ? '点亮星座中的一颗星' : '放一场流星雨'"
      :class="{ drawing }" @pointerdown="dragged = false" @click="tap" @pointermove="move" @pointerleave="leave"
      @keydown.enter.prevent="keyboard" @keydown.space.prevent="keyboard" />
    <div class="sea-heading">
      <svg width="84" height="22" viewBox="0 0 84 22" fill="none" aria-hidden="true">
        <path d="m3 15 19-9 18 8 19-10 21 6" stroke="#cfedff" stroke-width=".8" opacity=".7"/>
        <g fill="#f5fbff"><circle cx="3" cy="15" r="1.6"/><circle cx="40" cy="14" r="2"/><circle cx="80" cy="10" r="1.5"/>
          <path d="m22 0 1.5 4.6L28 6l-4.5 1.5L22 12l-1.5-4.5L16 6l4.5-1.4ZM59 0l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>
        </g>
      </svg>
      <h2 id="sea-title">萤火与鲸</h2>
      <p aria-live="polite">{{ drawing ? '轻点或划过，画星座' : '轻点夜空，落一场流星雨' }}</p>
    </div>
    <div class="sea-controls">
      <button v-if="drawing" type="button" @click="clear" aria-label="清空星座" title="清空星座">
        <svg viewBox="0 0 24 24"><path d="M4 6h16m-11 0V3h6v3m3 0-1 14H7L6 6m4 5v5m4-5v5"/></svg>
      </button>
      <button type="button" class="join" :aria-pressed="drawing" @click="drawing = !drawing" title="连星模式">
        <svg viewBox="0 0 24 24"><path d="m6 14 5-8 7 5-5 7-7-4"/><g fill="currentColor">
          <circle cx="6" cy="14" r="1.7"/><circle cx="11" cy="6" r="1.5"/><circle cx="18" cy="11" r="1.7"/><circle cx="13" cy="18" r="1.3"/>
        </g></svg>{{ drawing ? '完成' : '连星' }}
      </button>
      <button type="button" :aria-label="paused ? '播放夜景' : '暂停夜景'" :title="paused ? '播放夜景' : '暂停夜景'" @click="paused = !paused">
        <svg viewBox="0 0 24 24"><path v-if="paused" d="m7 4 12 8-12 8Z" fill="currentColor"/><path v-else d="M8 5v14m8-14v14" stroke-width="3.5"/></svg>
      </button>
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({ suspended: Boolean })
const stage = ref(null)
const sky = ref(null)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
const drawing = ref(false)
const paused = ref(reduced.matches)
let visible = false
let sea, observer, resize, loading
let keyIndex = 0
const dragged = ref(false)
function sync() {
  sea?.state(visible && !document.hidden && !props.suspended, paused.value)
}
function applyMotion() { paused.value = reduced.matches }
function clear() { sea?.clear() }
function leave() { sea?.leave() }
function move(e) {
  if (!sea) return
  const draw = drawing.value && (e.buttons === 1 || e.pointerType === 'touch')
  if (draw) {
    if (sea.point(e.offsetX, e.offsetY, true)) dragged.value = true
  } else if (e.pointerType !== 'touch') sea.trail(e.offsetX, e.offsetY)
}
function tap(e) {
  if (!e.detail) return keyboard()
  if (dragged.value) return
  if (drawing.value) sea?.point(e.offsetX, e.offsetY)
  else sea?.shower(e.offsetX, e.offsetY)
}
function keyboard() {
  const coords = [[.57,.38],[.68,.53],[.76,.29],[.85,.38],[.93,.19],[.77,.18],[.64,.25]]
  const [x, y] = coords[keyIndex++ % coords.length]
  const dims = [sky.value.clientWidth * x, sky.value.clientHeight * y]
  if (drawing.value) sea?.point(...dims)
  else sea?.shower(...dims)
}
async function ensureSea() {
  if (sea || loading) return
  loading = true
  try {
    const { createSea } = await import('../star-sea')
    if (!sky.value) return
    sea = createSea(sky.value)
    resize = new ResizeObserver(() => sea.resize())
    resize.observe(sky.value)
    sync()
  } finally { loading = false }
}
watch([paused, () => props.suspended], sync)
onMounted(() => {
  observer = new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting
    if (visible) ensureSea()
    sync()
  })
  observer.observe(stage.value)
  reduced.addEventListener('change', applyMotion)
  document.addEventListener('visibilitychange', sync)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  resize?.disconnect()
  reduced.removeEventListener('change', applyMotion)
  document.removeEventListener('visibilitychange', sync)
  sea?.state(false, true)
})
</script>

<style>
.star-sea {
  height: clamp(216px, 27vw, 314px); position: relative; isolation: isolate; overflow: hidden;
  margin-top: 20px; border-radius: var(--radius-lg); background: #071939; box-shadow: var(--card-shadow); color: white;
}
.star-sea::after { content: ""; position: absolute; pointer-events: none; inset: 0; border: 1px solid #ffffff47; border-radius: inherit; }
.star-sea .sea-backdrop, .star-sea canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.star-sea .sea-backdrop { object-fit: cover; object-position: 58% 53%; z-index: -1; }
.star-sea canvas { cursor: crosshair; touch-action: pan-y; }
.star-sea .drawing { touch-action: none; }
.star-sea canvas:focus-visible { outline: 3px solid white; outline-offset: -5px; border-radius: inherit; }
.sea-heading { position: absolute; left: 5.2%; top: 46%; transform: translateY(-50%); pointer-events: none; text-shadow: 0 2px 12px #031c4d; }
.sea-heading h2 { font: 600 clamp(28px,3.25vw,42px)/1.46 "Songti SC", "STSong", serif; letter-spacing: .15em; margin: 3px 0 10px; color: white; }
.sea-heading p { font-size: 13px; color: #e1f3ff; margin: 0; letter-spacing: .1em; }
.sea-controls { display: flex; gap: 9px; position: absolute; right: 20px; bottom: 18px; }
.sea-controls button {
  border-radius: 32px; height: 38px; min-width: 38px; display: inline-flex; justify-content: center; align-items: center;
  font-size: 13px; font-weight: 600; gap: 5px; color: white; background: #0b244c8a; cursor: pointer;
  border: 1px solid #daefff7a; backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
}
.sea-controls .join { padding: 0 14px; }
.sea-controls button:is(:hover,[aria-pressed="true"]) { color: #152446; background: #f5faffef; }
.sea-controls button:focus-visible { outline: 2px solid white; outline-offset: 3px; }
.sea-controls svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
@media (max-width: 760px) {
  .star-sea { margin-top: 14px; height: clamp(194px, 56vw, 300px); container-type: inline-size; }
  .star-sea .sea-backdrop {
    height: min(49cqw, 100%); object-position: 85% 50%;
    mask-image: linear-gradient(black 84%, transparent);
  }
  .sea-heading { inset: auto 0 0; padding: 32px 18px 19px; transform: none; background: linear-gradient(transparent, #031637d9); }
  .sea-heading h2 { font-size: 24px; margin: 0 0 4px; }
  .sea-heading p { font-size: 11px; letter-spacing: .03em; }
  .sea-heading svg { display: none; }
  .sea-controls { right: 14px; bottom: 20px; gap: 5px; }
  .sea-controls .join { padding: 0 10px; }
}
@media (max-width: 410px) {
  .sea-controls { bottom: 16px; right: 12px; }
  .sea-controls button { height: 34px; min-width: 34px; }
  .sea-heading { padding: 20px 12px 11px 15px; }
  .sea-heading h2 { font-size: 21px; }
}
</style>
