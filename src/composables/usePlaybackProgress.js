import { ref } from 'vue'

const STORAGE_KEY = 'ying_home_v4_playback'

// Never store provider URLs. Local URLs contain a fingerprint of the audio bytes.
export function trackKey(track) {
  if (track.source === '本地') return track.url
  return track.id ? 'netease:' + track.id : ''
}

export function readPlayback() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (typeof value?.key === 'string' && value.key && Number.isFinite(value.time) && value.time >= 0) {
      return value
    }
  } catch { /* Private browsing or unavailable storage. */ }
  return null
}

export function usePlaybackProgress(currentTrack) {
  const position = ref(0)
  const duration = ref(0)
  let player
  let pending = false
  let autoplay = false
  let lastSaved = 0

  function reset(saved) {
    player = null
    pending = false
    position.value = lastSaved = saved?.time ?? 0
    duration.value = 0
    autoplay = saved?.autoplay === true
  }

  function checkpoint(play = autoplay) {
    autoplay = play
    const key = trackKey(currentTrack.value)
    if (!key) return
    if (!pending && Number.isFinite(player?.currentTime) && !player.error) position.value = player.currentTime
    lastSaved = position.value
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ key, time: lastSaved, autoplay }))
    } catch { /* Playback still works without storage. */ }
  }

  function attach(element) {
    player = element
    pending = position.value > 0
    function metadata() {
      if (element !== player || !Number.isFinite(element.duration) || element.duration <= 0) return
      duration.value = element.duration
      if (pending && element.readyState >= 1) {
        if (position.value >= element.duration) position.value = 0
        element.currentTime = position.value
        pending = false
      }
    }
    element.onloadedmetadata = element.ondurationchange = metadata
    element.ontimeupdate = () => {
      if (element !== player || pending || element.error || element.ended || element.paused) return
      position.value = element.currentTime
      if (autoplay && Math.abs(position.value - lastSaved) >= 2) checkpoint()
    }
    metadata()
  }

  function seek(seconds) {
    if (!player || !duration.value || !Number.isFinite(seconds)) return
    position.value = Math.max(0, Math.min(seconds, duration.value))
    pending = false
    player.currentTime = position.value
    checkpoint()
  }

  return { position, duration, reset, checkpoint, attach, seek }
}
