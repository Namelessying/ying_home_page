<template>
  <section
    id="musicPopover"
    class="popover glass-strong"
    :class="{ 'is-open': open }"
    role="dialog"
    aria-label="轻音乐播放器"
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
        <div class="track-artist">{{ currentTrack.artist }} · {{ isPlaying ? '正在播放' : '已暂停' }}</div>
      </div>
      <div class="player-controls">
        <button class="ctrl-btn" type="button" aria-label="上一首" @click="playTrack(trackIndex - 1)">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M6 6h2v12H6V6zm3.5 6 8.5 6V6l-8.5 6z" /></svg>
        </button>
        <button
          class="ctrl-btn primary"
          type="button"
          :aria-label="isPlaying ? '暂停音乐' : '播放音乐'"
          @click="togglePlay"
        >
          <svg v-if="!isPlaying" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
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
        @input="syncVolume"
      />
      <span class="setting-val">{{ prefs.volume }}%</span>
    </div>

    <div class="track-list" role="listbox" aria-label="曲目列表">
      <button
        v-for="(track, idx) in playlist"
        :key="track.url + idx"
        class="track-row"
        :class="{ 'is-current': idx === trackIndex }"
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
    <p class="music-status-note">{{ statusNote }}</p>
    <audio ref="audioRef" preload="none" @ended="playTrack(trackIndex + 1)"></audio>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import musicData from '../data/music.json'
import { usePreferences } from '../composables/usePreferences'

defineProps({
  open: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'playing-change', 'open-self'])

const { prefs } = usePreferences()
const audioRef = ref(null)
const playlist = ref([...musicData.localTracks])
const trackIndex = ref(Math.min(prefs.trackIndex || 0, musicData.localTracks.length - 1))
const isPlaying = ref(false)
const statusNote = ref('')

const currentTrack = computed(() => playlist.value[trackIndex.value] || musicData.localTracks[0])

function setPlaying(val) {
  isPlaying.value = val
  emit('playing-change', val)
}

function syncVolume() {
  if (audioRef.value) {
    audioRef.value.volume = Math.min(1, Math.max(0, Number(prefs.volume) / 100))
  }
}

function playTrack(idx, openOnError = false) {
  const audio = audioRef.value
  if (!audio) return
  trackIndex.value = (idx + playlist.value.length) % playlist.value.length
  prefs.trackIndex = trackIndex.value
  const cur = currentTrack.value
  statusNote.value = ''
  audio.src = cur.url
  syncVolume()
  audio
    .play()
    .then(() => {
      setPlaying(true)
    })
    .catch(() => {
      setPlaying(false)
      statusNote.value =
        cur.source === '本地'
          ? '提示：将3首MP3放入public/music/即可播放，也可先勾选下方网易云歌单试听。'
          : '当前曲目暂时无法播放，可尝试切换其他曲目。'
      if (openOnError) emit('open-self')
    })
}

function togglePlay() {
  const audio = audioRef.value
  if (!audio) return
  if (isPlaying.value) {
    audio.pause()
    setPlaying(false)
  } else if (audio.src && !audio.error) {
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => playTrack(trackIndex.value))
  } else {
    playTrack(trackIndex.value)
  }
}

async function loadNeteasePlaylist() {
  statusNote.value = '正在加载网易云歌单…'
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), musicData.netease.timeoutMs)
  try {
    const res = await fetch(musicData.netease.apiUrl, { signal: controller.signal })
    window.clearTimeout(timer)
    if (!res.ok) throw new Error('HTTP error')
    const list = await res.json()
    if (!Array.isArray(list) || !list.length) throw new Error('Empty list')
    const mapped = list
      .map((item) => ({
        title: item.name || item.title || '未命名曲目',
        artist: item.artist || item.author || '网易云音乐',
        url: item.url,
        source: '网易云'
      }))
      .filter((item) => item.url)
    playlist.value = [...musicData.localTracks, ...mapped]
    statusNote.value = `已追加${mapped.length}首网易云歌单曲目。`
  } catch {
    window.clearTimeout(timer)
    statusNote.value = '网易云歌单暂时加载失败'
  }
}

function onNeteaseToggle() {
  if (prefs.neteaseEnabled) {
    loadNeteasePlaylist()
  } else {
    const wasOnNetease = trackIndex.value >= musicData.localTracks.length
    playlist.value = [...musicData.localTracks]
    statusNote.value = ''
    if (wasOnNetease) {
      trackIndex.value = 0
      prefs.trackIndex = 0
      if (isPlaying.value) {
        playTrack(0)
      } else if (audioRef.value) {
        audioRef.value.removeAttribute('src')
      }
    }
  }
}

onMounted(() => {
  syncVolume()
  if (prefs.neteaseEnabled) {
    loadNeteasePlaylist()
  }
})

defineExpose({
  startPlayback: () => playTrack(trackIndex.value, true)
})
</script>
