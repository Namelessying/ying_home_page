<template>
  <header class="topbar-wrap">
    <div ref="shellRef" class="topbar-shell">
      <div class="topbar glass" :class="{ 'is-scrolled': isScrolled }">
        <div class="brand-cluster">
          <a class="brand" href="#top" aria-label="回到首屏顶部">
            <img
              class="brand-avatar"
              :src="profile.avatar"
              :alt="`${profile.name}头像`"
              @click.prevent="$emit('avatar-click', true)"
            />
            <span class="brand-name">{{ profile.name }}</span>
          </a>
          <span class="topbar-clock" aria-label="当前时间">
            <span class="clock-live-dot" aria-hidden="true"></span>
            <span>{{ clock.text }}</span>
          </span>
        </div>

        <nav ref="navPillsRef" class="nav-pills" aria-label="主导航">
          <span
            ref="navSliderRef"
            class="nav-slider"
            :style="sliderStyle"
            aria-hidden="true"
          ></span>
          <a
            v-for="item in NAV_ITEMS"
            :key="item.id"
            class="nav-link"
            :class="{ 'is-active': activeSpy === item.id }"
            :href="`#${item.id}`"
            :data-spy="item.id"
          >{{ item.label }}</a>
        </nav>

        <div class="topbar-actions">
          <button
            id="musicBtn"
            class="icon-btn magnetic"
            :class="{ 'is-playing': isPlaying, 'is-prompt-target': showCallout }"
            type="button"
            aria-label="轻音乐八音盒"
            :aria-expanded="String(activePanel === 'music')"
            aria-controls="musicPopover"
            title="轻音乐八音盒"
            @click.stop="onMusicBtnClick"
          >
            <img class="btn-disc-svg music-box-img" src="/img/icons/music-box.png" alt="" aria-hidden="true" />
            <span class="btn-eq" aria-hidden="true"><span></span><span></span><span></span></span>
          </button>

          <button
            id="settingsBtn"
            class="icon-btn magnetic desktop-only-btn"
            type="button"
            aria-label="画面与字体微调"
            :aria-expanded="String(activePanel === 'settings')"
            aria-controls="settingsPopover"
            title="画面与字体微调"
            @click.stop="togglePanel('settings')"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
              <line x1="4" y1="8.5" x2="20" y2="8.5" stroke-opacity="0.72" />
              <line x1="4" y1="15.5" x2="20" y2="15.5" stroke-opacity="0.72" />
              <circle class="tune-knob-1" cx="9" cy="8.5" r="2.7" fill="#ffffff" stroke="currentColor" />
              <circle class="tune-knob-2" cx="15" cy="15.5" r="2.7" fill="#ffffff" stroke="currentColor" />
            </svg>
          </button>

          <button
            id="clearBtn"
            class="icon-btn magnetic desktop-only-btn"
            type="button"
            aria-label="一键清屏纯赏背景"
            title="一键清屏纯赏背景"
            @click="onClearScreen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3" />
              <circle cx="12" cy="12" r="2.6" fill="currentColor" fill-opacity="0.18" />
            </svg>
          </button>

          <button
            id="mobileMenuBtn"
            class="icon-btn mobile-menu-btn"
            type="button"
            :aria-label="activePanel === 'drawer' ? '关闭导航菜单' : '打开导航菜单'"
            :aria-expanded="String(activePanel === 'drawer')"
            aria-controls="mobileDrawer"
            @click.stop="togglePanel('drawer')"
          >
            <span class="studio-burger" aria-hidden="true"><span></span><span></span></span>
          </button>
        </div>

        <div class="scroll-progress" aria-hidden="true">
          <div class="scroll-progress-bar" :style="{ transform: `scaleX(${scrollProgress})` }"></div>
        </div>
      </div>

      <!-- First-Visit Music Callout Bubble -->
      <aside
        id="musicCallout"
        class="music-callout glass-strong"
        :class="{ 'is-show': showCallout }"
        role="dialog"
        aria-label="轻音乐提示"
      >
        <div class="callout-top">
          <div class="callout-eq" aria-hidden="true"><span></span><span></span><span></span></div>
          <div>
            <h2 class="callout-title">{{ resumeTitle ? '接着听上次的歌？' : '要不要放点轻音乐？' }}</h2>
            <p class="callout-sub">{{ resumeTitle ? '《' + resumeTitle + '》已记住进度' : '精选3首轻音乐，下次打开接着听' }}</p>
          </div>
        </div>
        <div class="callout-actions">
          <button id="calloutAcceptBtn" class="callout-btn primary" type="button" @click.stop="acceptCallout">{{ resumeTitle ? '继续播放' : '轻启八音盒' }}</button>
          <button id="calloutDismissBtn" class="callout-btn ghost" type="button" @click.stop="declineCallout">暂时不用</button>
        </div>
      </aside>

      <!-- Music Popover -->
      <MusicPopover
        ref="musicRef"
        :open="activePanel === 'music'"
        @close="closePanels"
        @open-self="activePanel = 'music'"
        @resume-required="offerResume"
        @playing-change="$emit('playing-change', $event)"
      />

      <!-- Unified Visual & Font Settings Popover -->
      <section
        id="settingsPopover"
        class="popover settings-popover glass-strong"
        :class="{ 'is-open': activePanel === 'settings' }"
        role="dialog"
        aria-label="画面与字体微调"
      >
        <div class="popover-head">
          <h2 class="popover-title">画面与字体微调</h2>
          <button class="popover-close" type="button" aria-label="关闭设置浮窗" @click="closePanels">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div class="setting-group">
          <div class="setting-label-row" id="appearanceLabel">外观</div>
          <div class="appearance-options" role="group" aria-labelledby="appearanceLabel">
            <button v-for="option in appearances" :key="option.id" type="button"
              :aria-pressed="prefs.appearance === option.id" @click="prefs.appearance = option.id">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path :d="option.icon" />
              </svg>
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-label-row">
            <label for="brightnessSlider">背景亮度</label>
            <span class="setting-val">{{ (prefs.brightness / 100).toFixed(2) }}</span>
          </div>
          <input id="brightnessSlider" v-model.number="prefs.brightness" class="range-slider" type="range" min="55" max="105" />
        </div>

        <div class="setting-group">
          <div class="setting-label-row">
            <label for="blurSlider">玻璃模糊度</label>
            <span class="setting-val">{{ prefs.glassBlur }}px</span>
          </div>
          <input id="blurSlider" v-model.number="prefs.glassBlur" class="range-slider" type="range" min="8" max="28" />
        </div>

        <div class="setting-group">
          <div class="setting-label-row">
            <span>英文与数字字体</span>
            <span id="fontVal" class="setting-val">{{ activeFontName }}</span>
          </div>
          <div v-if="activePanel === 'settings'" id="fontGrid" class="font-grid">
            <button
              v-for="f in fontPresets"
              :key="f.id"
              class="font-opt"
              :class="{ 'is-active': prefs.fontPreset === f.id }"
              type="button"
              :data-font-id="f.id"
              :aria-pressed="String(prefs.fontPreset === f.id)"
              @click="selectFont(f.id)"
            >
              <span class="font-opt-sample" :style="{ fontFamily: f.display }">{{ f.sample }}</span>
              <span class="font-opt-sub">{{ f.name }} · {{ f.sub }}</span>
            </button>
          </div>
        </div>

        <div class="setting-group">
          <div class="setting-label-row">
            <span>星屑电台纯享舞台</span>
            <span class="setting-val">FM 74.08</span>
          </div>
          <div class="dream-setting-row">
            <button class="dream-setting-btn is-main" type="button" @click="onOpenDream('pure')">进入纯享舞台</button>
            <button class="dream-setting-btn" type="button" @click="onOpenDream('loading')">预览开屏</button>
          </div>
        </div>

        <div class="setting-group">
          <label class="setting-switch">
            <span>下滑浏览时背景柔和景深</span>
            <input v-model="prefs.dofEnabled" type="checkbox" @change="$emit('dof-change')" />
          </label>
          <button id="resetSettingsBtn" class="setting-reset" type="button" @click="onReset">
            恢复默认设置（亮度0.75 · Plus Jakarta Sans）
          </button>
        </div>
      </section>

      <!-- Mobile Drawer -->
      <nav
        id="mobileDrawer"
        class="mobile-drawer glass-strong"
        :class="{ 'is-open': activePanel === 'drawer' }"
        aria-label="移动端导航菜单"
      >
        <a
          v-for="item in NAV_ITEMS"
          :key="'m-' + item.id"
          class="drawer-link"
          :class="{ 'is-active': activeSpy === item.id }"
          :href="`#${item.id}`"
          @click="closePanels"
        >{{ item.label }}</a>
        <div class="drawer-divider"></div>
        <div class="drawer-actions">
          <button class="drawer-action-btn" type="button" @click.stop="activePanel = 'settings'">画面与字体</button>
          <button class="drawer-action-btn" type="button" @click="onOpenDream('pure')">星屑电台纯享</button>
          <button class="drawer-action-btn" type="button" @click="onClearScreen">一键清屏</button>
        </div>
      </nav>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import profile from '../data/profile.json'
import MusicPopover from './MusicPopover.vue'
import { usePreferences } from '../composables/usePreferences'

const props = defineProps({
  clock: { type: Object, required: true },
  activeSpy: { type: String, default: 'top' },
  isScrolled: { type: Boolean, default: false },
  scrollProgress: { type: Number, default: 0 },
  scrollY: { type: Number, default: 0 },
  isPlaying: { type: Boolean, default: false }
})

const emit = defineEmits(['clear-screen', 'avatar-click', 'playing-change', 'dof-change', 'font-change', 'open-dream'])

const appearances = [
  { id: 'light', label: '白天', icon: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5' },
  { id: 'dark', label: '黑夜', icon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z' },
  { id: 'system', label: '跟随系统', icon: 'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 18v3m-4 0h8' }
]

const NAV_ITEMS = [
  { id: 'top', label: '首页' },
  { id: 'about', label: '关于我' },
  { id: 'sites', label: '网站列表' },
  { id: 'mmd', label: 'MMD作品' },
  { id: 'extras', label: '彩蛋与工具' }
]

const { prefs, fontPresets, resetVisuals } = usePreferences()
const shellRef = ref(null)
const navPillsRef = ref(null)
const musicRef = ref(null)
const activePanel = ref('')
const calloutVisible = ref(false)
const resumeTitle = ref('')
const sliderStyle = ref({ width: '0px', transform: 'translateX(0px)' })

const showCallout = computed(() => calloutVisible.value && !activePanel.value && props.scrollY <= 240)

const activeFontName = computed(() => {
  const f = fontPresets.find((item) => item.id === prefs.fontPreset)
  return f ? f.name : 'Plus Jakarta Sans'
})

function syncSlider() {
  const container = navPillsRef.value
  if (!container || container.offsetWidth === 0) return
  const target = container.querySelector(`.nav-link[data-spy="${props.activeSpy}"]`)
  if (!target) return
  sliderStyle.value = {
    width: `${target.offsetWidth}px`,
    transform: `translateX(${target.offsetLeft}px)`
  }
}

function closePanels() {
  activePanel.value = ''
}

function togglePanel(name) {
  calloutVisible.value = false
  activePanel.value = activePanel.value === name ? '' : name
}

function dismissCalloutForever() {
  calloutVisible.value = false
  resumeTitle.value = ''
  prefs.musicPromptDismissed = true
}

function offerResume(title) {
  resumeTitle.value = title
  calloutVisible.value = true
}

function declineCallout() {
  if (resumeTitle.value) musicRef.value?.dismissResume()
  dismissCalloutForever()
}

function onMusicBtnClick() {
  dismissCalloutForever()
  activePanel.value = activePanel.value === 'music' ? '' : 'music'
}

function acceptCallout() {
  dismissCalloutForever()
  musicRef.value?.startPlayback()
}

function focusClearTrigger() {
  const trigger = navPillsRef.value?.offsetWidth ? 'clearBtn' : 'mobileMenuBtn'
  document.getElementById(trigger)?.focus({ preventScroll: true })
}

function onClearScreen() {
  closePanels()
  emit('clear-screen')
}

function onOpenDream(mode = 'pure') {
  closePanels()
  emit('open-dream', mode)
}

function toggleMusic() {
  dismissCalloutForever()
  musicRef.value?.togglePlay()
}

function selectFont(id) {
  prefs.fontPreset = id
  nextTick(() => {
    syncSlider()
    emit('font-change')
  })
}

function onReset() {
  resetVisuals()
  nextTick(() => {
    syncSlider()
    emit('dof-change')
    emit('font-change')
  })
}

function onDocumentClick(e) {
  if (shellRef.value && !shellRef.value.contains(e.target)) {
    closePanels()
  }
}

watch(() => props.activeSpy, () => nextTick(syncSlider))

function onResize() {
  if (activePanel.value === 'drawer' && navPillsRef.value?.offsetWidth) closePanels()
  syncSlider()
}

let calloutTimer = null
onMounted(() => {
  requestAnimationFrame(syncSlider)
  window.addEventListener('resize', onResize)
  document.addEventListener('click', onDocumentClick)
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(syncSlider)
  }
  if (!prefs.musicPromptDismissed) {
    calloutTimer = window.setTimeout(() => {
      if (!prefs.musicPromptDismissed && activePanel.value !== 'music') {
        calloutVisible.value = true
      }
    }, 600)
  }
})

onBeforeUnmount(() => {
  if (calloutTimer) window.clearTimeout(calloutTimer)
  window.removeEventListener('resize', onResize)
  document.removeEventListener('click', onDocumentClick)
})

defineExpose({ closePanels, toggleMusic, focusClearTrigger })
</script>
