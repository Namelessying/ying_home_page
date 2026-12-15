<template>
  <div id="mascotDock" class="mascot-dock" :inert="inactive || prefs.mascotHidden" :class="{ 'is-hidden': prefs.mascotHidden }">
    <div id="mascotBubble" class="mascot-bubble glass-strong" :class="{ 'is-show': bubbleShow }" role="status" aria-live="polite">
      {{ bubbleText }}
    </div>
    <div class="mascot-wrap">
      <button
        id="mascotBtn"
        class="mascot-btn"
        :class="{ 'is-happy': isHappy, 'is-singing': isPlaying }"
        type="button"
        aria-label="点击和初音小看板互动"
        title="点我互动♪"
        @click.stop="onPoke"
      >
        <span class="mascot-note" aria-hidden="true">♪</span>
        <img v-if="!prefs.mascotHidden" class="mascot-img" :src="profile.mascotImg" alt="初音小看板" decoding="async" fetchpriority="low" />
      </button>
      <button
        id="mascotHideBtn"
        class="mascot-hide-btn"
        type="button"
        aria-label="收起看板娘"
        title="收起看板娘"
        @click.stop="hideMascot"
      >×</button>
    </div>
  </div>

  <button
    id="mascotRestoreTab"
    :disabled="inactive || !prefs.mascotHidden"
    class="mascot-restore-tab"
    :class="{ 'is-visible': prefs.mascotHidden }"
    type="button"
    aria-label="恢复右下角小看板"
    title="点击恢复小看板"
    @click.stop="restoreMascot"
  >
    <span class="restore-dot" aria-hidden="true"></span>
  </button>
</template>

<script setup>
import { ref, nextTick, onBeforeUnmount } from 'vue'
import profile from '../data/profile.json'
import { usePreferences } from '../composables/usePreferences'

defineProps({
  inactive: Boolean,
  isPlaying: { type: Boolean, default: false }
})

const { prefs } = usePreferences()
const bubbleText = ref('')
const bubbleShow = ref(false)
const isHappy = ref(false)
let lineIdx = 0
let bubbleTimer = null
let jumpTimer = null

function triggerJump() {
  isHappy.value = false
  if (jumpTimer) window.clearTimeout(jumpTimer)
  requestAnimationFrame(() => {
    isHappy.value = true
    jumpTimer = window.setTimeout(() => {
      isHappy.value = false
    }, 580)
  })
}

function say(text) {
  bubbleText.value = text
  bubbleShow.value = true
  if (bubbleTimer) window.clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => {
    bubbleShow.value = false
  }, 4200)
}

function onPoke() {
  triggerJump()
  say(profile.mascotLines[lineIdx])
  lineIdx = (lineIdx + 1) % profile.mascotLines.length
}

function hideMascot() {
  prefs.mascotHidden = true
  nextTick(() => document.getElementById('mascotRestoreTab')?.focus({ preventScroll: true }))
  bubbleShow.value = false
}

function restoreMascot() {
  prefs.mascotHidden = false
  nextTick(() => document.getElementById('mascotBtn')?.focus({ preventScroll: true }))
  triggerJump()
  say('我又回来啦♪')
}

onBeforeUnmount(() => {
  if (bubbleTimer) window.clearTimeout(bubbleTimer)
  if (jumpTimer) window.clearTimeout(jumpTimer)
})

defineExpose({ say })
</script>
