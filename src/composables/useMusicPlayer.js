import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { conserveData } from './mediaNetwork.js'

export function useMusicPlayer(data, prefs, open, emit) {
  const local = data.localTracks
  const playlist = ref([...local])
  const savedIndex = Number.isInteger(prefs.trackIndex) && prefs.trackIndex >= 0 ? prefs.trackIndex : 0
  const trackIndex = ref(savedIndex < local.length ? savedIndex : 0)
  const currentTrack = computed(() => playlist.value[trackIndex.value])
  const state = ref('paused')
  const active = computed(() => ['loading', 'playing'].includes(state.value))
  const problem = ref('')
  const listNote = ref('')
  let audio, prepared, controller, idle, nextTimer, deadline
  let generation = 0
  let restore = prefs.neteaseEnabled && savedIndex >= local.length

  function syncVolume() {
    const level = Number(prefs.volume)
    if (audio && Number.isFinite(level)) audio.volume = Math.max(0, Math.min(1, level / 100))
  }

  function release(player) {
    if (!player) return
    player.onplaying = player.onwaiting = player.onpause = player.onended = player.onerror = null
    player.pause()
    player.removeAttribute('src')
    player.load()
  }

  // Promote the same element on play. Never assign src again to resume a buffered track.
  function prepare(track, preload) {
    const player = new Audio()
    player.preload = preload
    player.src = track.url
    return player
  }

  function warmCurrent() {
    if (audio || restore || document.hidden || conserveData() || currentTrack.value.source !== '本地') return
    audio = prepare(currentTrack.value, 'metadata')
  }

  function scheduleWarmup() {
    if (window.requestIdleCallback) idle = window.requestIdleCallback(warmCurrent, { timeout: 2500 })
    else idle = window.setTimeout(warmCurrent, 800)
  }

  function warmNext() {
    if (!active.value || document.hidden || conserveData() || prepared) return
    const next = playlist.value[(trackIndex.value + 1) % playlist.value.length]
    if (next.source === '本地' && next !== currentTrack.value) prepared = prepare(next, 'metadata')
  }

  function stop() {
    generation++
    clearTimeout(nextTimer)
    clearTimeout(deadline)
    state.value = 'paused'
    emit('playing-change', false)
    audio?.pause()
  }

  function playTrack(idx, openOnError = false) {
    const n = playlist.value.length
    const index = (idx + n) % n
    if (index === trackIndex.value && active.value) return
    const track = playlist.value[index]
    const changed = index !== trackIndex.value
    restore = false
    const attempt = ++generation
    clearTimeout(nextTimer)
    clearTimeout(deadline)
    if (!audio || changed || audio.error || state.value === 'error') {
      release(audio)
      const reuse = prepared && !prepared.error && prepared.getAttribute('src') === track.url
      if (!reuse) release(prepared)
      audio = reuse ? prepared : prepare(track, 'auto')
      prepared = null
    }
    trackIndex.value = prefs.trackIndex = index
    prefs.neteaseTrackId = track.id || ''
    problem.value = ''
    syncVolume()
    state.value = 'loading'
    emit('playing-change', false)
    const player = audio
    const valid = () => attempt === generation && player === audio
    const cloud = track.source === '网易云'
    function fail(error) {
      if (!valid()) return
      stop()
      state.value = 'error'
      problem.value = error?.name === 'NotAllowedError' ? '请再点一次播放以允许浏览器放音。'
        : cloud ? '这首歌的外部音源暂不可用，可切歌或返回本地音乐。'
        : '音频加载失败，请检查网络后重试，或切换曲目。'
      if (openOnError) emit('open-self')
    }
    function playing() {
      if (!valid() || player.paused || state.value === 'playing') return
      clearTimeout(deadline)
      state.value = 'playing'
      emit('playing-change', true)
      clearTimeout(nextTimer)
      nextTimer = window.setTimeout(warmNext, 8000)
    }
    player.onplaying = playing
    player.onwaiting = () => {
      if (!valid() || player.paused) return
      state.value = 'loading'
      if (cloud) {
        clearTimeout(deadline)
        deadline = window.setTimeout(fail, 12000)
      }
    }
    player.onpause = () => {
      if (valid() && player.paused && !player.ended) stop()
    }
    player.onended = () => { if (valid()) playTrack(index + 1) }
    player.onerror = () => { if (player.error) fail(player.error) }
    if (cloud) deadline = window.setTimeout(fail, 12000)
    player.play().then(playing).catch(fail)
  }

  function togglePlay() {
    if (active.value) stop()
    else playTrack(trackIndex.value)
  }

  async function loadNeteasePlaylist() {
    controller?.abort()
    const request = new AbortController()
    controller = request
    listNote.value = '正在加载网易云歌单…'
    const timer = window.setTimeout(() => request.abort(), data.netease.timeoutMs)
    try {
      const res = await fetch(data.netease.apiUrl, { signal: request.signal })
      if (!res.ok) throw new Error('playlist unavailable')
      const items = await res.json()
      if (controller !== request || !prefs.neteaseEnabled) return
      const mapped = items.filter(t => typeof t?.url === 'string' && /^https:\/\//.test(t.url))
        .map(t => ({
          title: t.name || t.title || '未命名曲目',
          artist: t.artist || t.author || '网易云音乐',
          url: t.url,
          id: String(t.id || t.url.match(/[?&]id=(\d+)/)?.[1] || ''),
          source: '网易云'
        }))
      if (!mapped.length) throw new Error('empty playlist')
      playlist.value = [...local, ...mapped]
      if (restore) {
        const pos = prefs.neteaseTrackId
          ? mapped.findIndex(t => t.id === prefs.neteaseTrackId)
          : savedIndex - local.length
        trackIndex.value = pos >= 0 && pos < mapped.length ? local.length + pos : 0
        restore = false
      }
      listNote.value = '已追加' + mapped.length + '首网易云曲目，部分音源可能无法播放。'
    } catch {
      if (controller !== request) return
      listNote.value = '歌单暂时加载失败，可重新勾选或先听本地音乐。'
      restore = false
      warmCurrent()
    } finally {
      clearTimeout(timer)
      if (controller === request) controller = null
    }
  }

  function onNeteaseToggle() {
    if (prefs.neteaseEnabled) return loadNeteasePlaylist()
    controller?.abort()
    controller = null
    listNote.value = ''
    restore = false
    const wasCloud = trackIndex.value >= local.length
    const resume = wasCloud && active.value
    if (wasCloud) {
      stop()
      release(audio)
      audio = null
      problem.value = ''
      trackIndex.value = 0
    }
    playlist.value = [...local]
    prefs.trackIndex = trackIndex.value
    prefs.neteaseTrackId = ''
    if (resume) playTrack(0)
    else if (open.value) warmCurrent()
  }

  watch(open, visible => { if (visible) warmCurrent() })
  watch(() => prefs.volume, syncVolume)
  onMounted(() => {
    if (prefs.neteaseEnabled) loadNeteasePlaylist()
    if (document.readyState === 'complete') scheduleWarmup()
    else window.addEventListener('load', scheduleWarmup, { once: true })
  })
  onBeforeUnmount(() => {
    controller?.abort()
    controller = null
    window.removeEventListener('load', scheduleWarmup)
    if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
    else clearTimeout(idle)
    stop()
    release(audio)
    release(prepared)
  })
  return { playlist, trackIndex, currentTrack, state, active, problem, listNote, playTrack, togglePlay, onNeteaseToggle }
}
