<template>
  <section
    id="musicPopover"
    class="popover glass-strong"
    :class="{ 'is-open': open }"
    role="dialog"
    aria-label="轻音乐播放器"
    @click.stop
  >
    <div class="popover-head">
      <h2 class="popover-title">轻音乐播放器</h2>
      <button
        class="popover-close"
        type="button"
        aria-label="关闭音乐浮窗"
        @click="$emit('close')"
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <div class="now-playing">
      <div class="track-meta">
        <div class="track-name">{{ currentTrack.title }}</div>
        <div class="track-artist">{{ currentTrack.artist }} · {{ labels[state] }}</div>
      </div>
      <div class="player-controls">
        <button class="ctrl-btn" type="button" aria-label="上一首" @click="playTrack(trackIndex - 1)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M6 6h2v12H6V6zm3.5 6 8.5 6V6l-8.5 6z" /></svg>
        </button>
        <button
          class="ctrl-btn primary"
          type="button"
          :aria-label="active ? '暂停音乐' : state === 'blocked' ? '继续播放' : '播放音乐'"
          @click="togglePlay"
        >
          <svg v-if="!active" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14Z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" />
            <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" />
          </svg>
        </button>
        <button class="ctrl-btn" type="button" aria-label="下一首" @click="playTrack(trackIndex + 1)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M16 6h2v12h-2V6zM6 18l8.5-6L6 6v12z" /></svg>
        </button>
      </div>
      <div class="track-timeline">
        <span>{{ formatTime(displayTime) }}</span>
        <input
          class="track-seek"
          type="range"
          min="0"
          :max="duration || 1"
          step="0.1"
          :value="displayTime"
          :disabled="!duration"
          :style="{ '--played': (duration ? Math.min(100, displayTime / duration * 100) : 0) + '%' }"
          aria-label="播放进度"
          :aria-valuetext="formatTime(displayTime) + ' / ' + formatTime(duration)"
          @input="preview = $event.target.valueAsNumber"
          @change="commitSeek"
          @pointercancel="preview = null"
          @blur="preview = null"
        />
        <span>{{ duration ? formatTime(duration) : '--:--' }}</span>
      </div>
    </div>

    <div class="volume-row">
      <span>音量</span>
      <input
        v-model.number="prefs.volume"
        class="range-slider"
        type="range"
        min="0"
        max="100"
        aria-label="音量调节"
      />
      <span class="setting-val">{{ prefs.volume }}%</span>
    </div>

    <div class="track-list" role="group" aria-label="曲目列表">
      <button
        v-for="(track, idx) in playlist"
        :key="track.url + idx"
        class="track-row"
        :class="{ 'is-current': idx === trackIndex }"
        :aria-current="idx === trackIndex ? 'true' : undefined"
        type="button"
        @click="playTrack(idx)"
      >
        <span class="track-row-title">{{ track.title }} — {{ track.artist }}</span>
        <span class="track-source-tag">{{ track.source }}</span>
      </button>
    </div>

    <label class="netease-toggle">
      <input
        v-model="prefs.neteaseEnabled"
        type="checkbox"
        @change="onNeteaseToggle"
      />
      <span>同时加载我的网易云歌单（{{ musicData.netease.playlistId }}）</span>
    </label>
    <p class="music-status-note" role="status">{{ problem || listNote }}</p>
    <div v-if="problem && currentTrack.source === '网易云'" class="music-fallback">
      <button type="button" @click="playTrack(0)">播放本地音乐</button>
      <a v-if="/^\d+$/.test(currentTrack.id)" :href="'https://music.163.com/#/song?id=' + currentTrack.id"
         target="_blank" rel="noopener noreferrer">去网易云打开</a>
    </div>
  </section>
  <Teleport to="body">
    <aside v-if="routeWarning" role="status" class="music-route-notice glass-strong" @click.stop>
      <p class="callout-title">网易云音乐只剩一条线路可用了</p>
      <p class="callout-sub">如果方便，请去留言板告诉我，我会尽快修复。</p>
      <div class="callout-actions">
        <a href="/messageboard/" target="_blank" rel="noopener noreferrer" class="callout-btn primary"
           @click="dismissRouteWarning">去留言板</a>
        <button type="button" class="callout-btn ghost" @click="dismissRouteWarning">知道了</button>
      </div>
    </aside>
  </Teleport>
</template>

<script setup>
import { computed, ref, toRef, watch } from 'vue'
import musicData from '../data/music.json'
import { usePreferences } from '../composables/usePreferences'
import { useMusicPlayer } from '../composables/useMusicPlayer.js'

const props = defineProps({ open: { type: Boolean, default: false } })
const emit = defineEmits(['close', 'playing-change', 'open-self', 'resume-required'])
const { prefs } = usePreferences()
const labels = { paused: '已暂停', blocked: '待续播', loading: '缓冲中…', playing: '正在播放', error: '播放失败' }
const { routeWarning, dismissRouteWarning, playlist, trackIndex, currentTrack, state, active, problem, listNote, playTrack, togglePlay, onNeteaseToggle,
  position, duration, seek, dismissResume } =
  useMusicPlayer(musicData, prefs, toRef(props, 'open'), emit)

const preview = ref(null)
const displayTime = computed(() => preview.value ?? position.value)
watch(trackIndex, () => { preview.value = null })

function formatTime(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

function commitSeek(event) {
  seek(event.target.valueAsNumber)
  preview.value = null
}

defineExpose({ startPlayback: () => playTrack(trackIndex.value, { openOnError: true }), togglePlay, dismissResume })
</script>

<style scoped>
.music-route-notice {
  position: fixed;
  bottom: max(20px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  width: min(350px, calc(100vw - 32px));
  padding: 18px;
  border-radius: 20px;
  z-index: 110;
}
.music-route-notice a { display: grid; place-items: center; text-decoration: none; }
</style>
