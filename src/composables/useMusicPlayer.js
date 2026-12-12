import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { connection, conserveData } from './mediaNetwork.js'
import { readPlayback, trackKey, usePlaybackProgress } from './usePlaybackProgress.js'
import { localStudyResolver } from './musicResolver.js'

export function useMusicPlayer(data, prefs, open, emit, resolveSong = localStudyResolver()) {
  const local = data.localTracks
  const playlist = ref([...local])
  const saved = readPlayback()
  const cloudId = saved?.key.startsWith('netease:') ? saved.key.slice(8) : ''
  const previous = Number.isInteger(prefs.trackIndex) && prefs.trackIndex >= 0 ? prefs.trackIndex : 0
  const savedIndex = !saved ? previous : cloudId ? local.length : Math.max(0, local.findIndex(t => trackKey(t) === saved.key))
  const trackIndex = ref(savedIndex < local.length ? savedIndex : 0)
  const currentTrack = computed(() => playlist.value[trackIndex.value])
  const progress = usePlaybackProgress(currentTrack)
  const state = ref('paused')
  const active = computed(() => ['loading', 'playing'].includes(state.value))
  const problem = ref('')
  const listNote = ref('')
  let audio, prepared, controller, idle, nextTimer, deadline
  let resolving
  let poster
  let resumeOnline = false
  let generation = 0
  let restore = prefs.neteaseEnabled && savedIndex >= local.length

  function restorePlayback() {
    if (!saved || saved.key !== trackKey(currentTrack.value)) return
    progress.reset(saved)
    if (saved.autoplay === true) playTrack(trackIndex.value, { automatic: true })
  }

  function syncVolume() {
    const level = Number(prefs.volume)
    if (audio && Number.isFinite(level)) audio.volume = Math.max(0, Math.min(1, level / 100))
  }

  function release(player) {
    if (!player) return
    player.onplaying = player.onwaiting = player.onpause = player.onended = player.onerror = null
    player.onloadedmetadata = player.ondurationchange = player.ontimeupdate = null
    player.onprogress = null
    player.pause()
    player.removeAttribute('src')
    player.load()
  }

  function cloudFallback(track) {
    // Use only a public song ID. Never forward playlist signatures or cookies.
    if (track.source !== '网易云' || !/^\d{1,16}$/.test(track.id)) return ''
    return 'https://music.163.com/song/media/outer/url?id=' + track.id + '.mp3'
  }

  // Promote the same element on play. Never assign src again to resume a buffered track.
  function prepare(track, preload, direct = false) {
    const player = new Audio()
    player.preload = preload
    // One network retry on the same original asset, outside the media worker.
    player.src = !direct ? track.url : track.source === '网易云'
      ? cloudFallback(track) || track.url
      : track.url + '?direct=1'
    return player
  }

  function warmCurrent() {
    if (audio || restore || document.hidden || currentTrack.value.source !== '本地') return
    const net = connection()
    if (conserveData() && !(open.value && !net?.saveData && net?.effectiveType === '3g')) return
    audio = prepare(currentTrack.value, 'metadata')
    progress.attach(audio)
  }

  function scheduleWarmup() {
    window.removeEventListener('load', scheduleWarmup)
    poster?.removeEventListener('load', scheduleWarmup)
    if (idle != null) return
    if (window.requestIdleCallback) idle = window.requestIdleCallback(warmCurrent, { timeout: 2500 })
    else idle = window.setTimeout(warmCurrent, 800)
  }

  function warmNext() {
    if (!active.value || document.hidden || conserveData() || prepared) return
    const next = playlist.value[(trackIndex.value + 1) % playlist.value.length]
    if (next.source === '本地' && next !== currentTrack.value) prepared = prepare(next, 'metadata')
  }

  function cancelResolution() {
    resolving?.abort()
    resolving = null
  }

  function stop(manual = false) {
    cancelResolution()
    resumeOnline = false
    if (manual) progress.checkpoint(false)
    generation++
    clearTimeout(nextTimer)
    clearTimeout(deadline)
    state.value = 'paused'
    emit('playing-change', false)
    audio?.pause()
  }

  function playTrack(idx, { openOnError = false, automatic = false, direct = false, recovered = false, resolvedUrl = '', skips = 0 } = {}) {
    const n = playlist.value.length
    const index = (idx + n) % n
    if (index === trackIndex.value && active.value && !direct) return
    cancelResolution()
    resumeOnline = false
    const track = playlist.value[index]
    const changed = index !== trackIndex.value
    restore = false
    const attempt = ++generation
    clearTimeout(nextTimer)
    clearTimeout(deadline)
    if (changed) progress.reset()
    trackIndex.value = prefs.trackIndex = index
    prefs.neteaseTrackId = track.id || ''
    if (!audio || changed || audio.error || state.value === 'error' || direct) {
      release(audio)
      const reuse = !direct && prepared && !prepared.error && prepared.getAttribute('src') === track.url
      if (!reuse) release(prepared)
      audio = reuse ? prepared : resolvedUrl
        ? prepare({ ...track, url: resolvedUrl }, 'auto')
        : prepare(track, 'auto', direct)
      prepared = null
      progress.attach(audio)
    }
    problem.value = ''
    syncVolume()
    state.value = 'loading'
    emit('playing-change', false)
    const player = audio
    const valid = () => attempt === generation && player === audio
    const cloud = track.source === '网易云'
    let started = false
    function unavailable() {
      // Only skip songs we reached by natural progression, never a manual choice,
      // an interrupted stream or a saved song. Bound consecutive requests.
      if (cloud && skips > 0 && !started && !progress.position.value && navigator.onLine !== false) {
        return playTrack(index + 1, { automatic: true, skips: skips - 1 })
      }
      stop()
      state.value = 'error'
      problem.value = cloud ? '这首歌的外部音源暂不可用，可切歌或返回本地音乐。'
        : '音频加载失败，请检查网络后重试，或切换曲目。'
      if (openOnError) emit('open-self')
    }

    async function tryResolver() {
      progress.checkpoint(true)
      const token = ++generation
      clearTimeout(deadline)
      clearTimeout(nextTimer)
      player.pause()
      state.value = 'loading'
      emit('playing-change', false)
      const request = new AbortController()
      resolving = request
      const timeout = window.setTimeout(() => request.abort(), 6000)
      let url
      try {
        url = await resolveSong(track.id, request.signal)
      } catch { /* Fall through to the ordinary unavailable state. */ }
      finally { clearTimeout(timeout) }
      if (generation !== token || resolving !== request) return
      resolving = null
      if (!url || request.signal.aborted) return unavailable()
      playTrack(index, { openOnError, automatic, direct: true, recovered: true, resolvedUrl: url, skips })
    }

    function fail(error) {
      if (!valid()) return
      if (error?.name === 'NotAllowedError') {
        stop()
        state.value = 'blocked'
        problem.value = '浏览器需要你点一下播放键才能放音。'
        if (automatic && !open.value) emit('resume-required', track.title)
        else if (openOnError) emit('open-self')
        return
      }
      // A direct retry while offline just spends the only retry immediately.
      // Keep the request cancellable through the normal pause/track controls.
      if (navigator.onLine === false &&
          (error?.name === 'TimeoutError' || player.error?.code === 2)) {
        progress.checkpoint(true)
        clearTimeout(deadline)
        clearTimeout(nextTimer)
        generation++
        player.pause()
        state.value = 'loading'
        emit('playing-change', false)
        resumeOnline = true
        return
      }
      // Retry the same song before declaring its sources unavailable.
      // A fallback that already played can be reopened once after an interruption.
      if (cloud && cloudFallback(track) && (!direct || (started && !recovered)) &&
          (error?.name === 'TimeoutError' || error?.name === 'NotSupportedError' ||
           [2, 3, 4].includes(player.error?.code))) {
        progress.checkpoint(true)
        return playTrack(index, { openOnError, automatic, direct: true, recovered: direct, skips })
      }
      if (!cloud && !direct && (error?.name === 'TimeoutError' || [2, 3, 4].includes(player.error?.code))) {
        progress.checkpoint(true)
        return playTrack(index, { openOnError, automatic, direct: true })
      }
      if (cloud && direct && !resolvedUrl && resolveSong && cloudFallback(track)) {
        return tryResolver()
      }
      unavailable()
    }
    function playing() {
      if (!valid() || player.paused || state.value === 'playing') return
      clearTimeout(deadline)
      skips = 0
      started = true
      state.value = 'playing'
      progress.checkpoint(true)
      emit('playing-change', true)
      clearTimeout(nextTimer)
      nextTimer = window.setTimeout(warmNext, 8000)
    }
    function watchBuffer() {
      if (!valid() || state.value !== 'loading') return
      clearTimeout(deadline)
      deadline = window.setTimeout(() => {
        if (valid() && state.value === 'loading') fail({ name: 'TimeoutError' })
      }, cloud ? 12000 : direct ? 15000 : 8000)
    }
    player.onplaying = playing
    player.onprogress = watchBuffer
    player.onwaiting = () => {
      if (!valid() || player.paused) return
      state.value = 'loading'
      watchBuffer()
    }
    player.onpause = () => {
      if (valid() && player.paused && !player.ended && !player.error) stop(!document.hidden)
    }
    player.onended = () => {
      if (!valid()) return
      if (cloud && Number.isFinite(player.duration) && player.currentTime + 2 < player.duration) {
        fail({ name: 'TimeoutError' })
        return
      }
      playTrack(index + 1, { automatic: true, skips: 3 })
    }
    player.onerror = () => { if (player.error) fail(player.error) }
    watchBuffer()
    player.play().then(playing).catch(fail)
  }

  function togglePlay() {
    if (active.value) stop(true)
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
        const id = cloudId || prefs.neteaseTrackId
        const pos = id
          ? mapped.findIndex(t => t.id === id)
          : savedIndex - local.length
        trackIndex.value = pos >= 0 && pos < mapped.length ? local.length + pos : 0
        restore = false
        restorePlayback()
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
      progress.reset()
      progress.checkpoint(false)
    }
    playlist.value = [...local]
    prefs.trackIndex = trackIndex.value
    prefs.neteaseTrackId = ''
    if (resume) playTrack(0)
    else if (open.value) warmCurrent()
  }

  watch(open, visible => { if (visible) warmCurrent() })
  watch(() => prefs.volume, syncVolume)
  function onOnline() {
    if (resumeOnline) playTrack(trackIndex.value, { automatic: true, direct: true })
  }
  function saveOnLeave() {
    if (active.value) progress.checkpoint(true)
  }
  function onVisibilityChange() {
    if (document.hidden) saveOnLeave()
  }
  onMounted(() => {
    window.addEventListener('online', onOnline)
    window.addEventListener('pagehide', saveOnLeave)
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (!restore) restorePlayback()
    if (prefs.neteaseEnabled) loadNeteasePlaylist()
    // A slow avatar or gallery should not hold up the first song.
    poster = document.querySelector?.('#wallpaper .bg-poster')
    if (poster?.complete || document.readyState === 'complete') scheduleWarmup()
    else {
      poster?.addEventListener('load', scheduleWarmup, { once: true })
      window.addEventListener('load', scheduleWarmup, { once: true })
    }
  })
  onBeforeUnmount(() => {
    saveOnLeave()
    window.removeEventListener('online', onOnline)
    window.removeEventListener('pagehide', saveOnLeave)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    controller?.abort()
    controller = null
    window.removeEventListener('load', scheduleWarmup)
    poster?.removeEventListener('load', scheduleWarmup)
    if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
    else clearTimeout(idle)
    stop()
    release(audio)
    release(prepared)
  })
  function dismissResume() {
    problem.value = ''
    stop(true)
  }
  return { playlist, trackIndex, currentTrack, state, active, problem, listNote, playTrack, togglePlay, onNeteaseToggle,
    position: progress.position, duration: progress.duration, seek: progress.seek, dismissResume }
}
