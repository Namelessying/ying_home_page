import { reactive, watch } from 'vue'
import musicData from '../data/music.json'
import { bindAppearance } from './appearance'

const STORAGE_KEY = 'ying_home_v4_prefs'

const DEFAULTS = {
  appearance: 'system',
  brightness: 75,
  glassBlur: 18,
  dofEnabled: true,
  fontPreset: 'jakarta',
  mascotHidden: false,
  musicPromptDismissed: false,
  neteaseEnabled: false,
  volume: 65,
  trackIndex: 0
}

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    return {}
  }
}

const prefs = reactive({ ...DEFAULTS, ...readStored() })

if (!['light', 'dark', 'system'].includes(prefs.appearance)) prefs.appearance = 'system'

const scheme = window.matchMedia?.('(prefers-color-scheme: dark)')
watch(() => prefs.appearance, (mode, previous, onCleanup) => {
  const cleanup = bindAppearance(scheme, mode, document.documentElement)
  if (cleanup) onCleanup(cleanup)
}, { immediate: true })

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prefs }))
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function applyRootVars() {
  const b = Math.min(105, Math.max(55, Number(prefs.brightness) || 75))
  const g = Math.min(28, Math.max(8, Number(prefs.glassBlur) || 18))
  const preset =
    musicData.fontPresets.find((f) => f.id === prefs.fontPreset) ||
    musicData.fontPresets.find((f) => f.id === 'jakarta') ||
    musicData.fontPresets[0]

  const root = document.documentElement.style
  root.setProperty('--bg-brightness', (b / 100).toFixed(2))
  root.setProperty('--glass-blur', `${g}px`)
  root.setProperty('--font-display', preset.display)
  root.setProperty('--font-mono', preset.mono)
}

watch(
  () => [prefs.brightness, prefs.glassBlur, prefs.fontPreset],
  () => applyRootVars(),
  { immediate: true }
)

watch(prefs, persist, { deep: true })

export function usePreferences() {
  const resetVisuals = () => {
    prefs.appearance = DEFAULTS.appearance
    prefs.brightness = DEFAULTS.brightness
    prefs.glassBlur = DEFAULTS.glassBlur
    prefs.dofEnabled = DEFAULTS.dofEnabled
    prefs.fontPreset = DEFAULTS.fontPreset
  }

  return {
    prefs,
    fontPresets: musicData.fontPresets,
    resetVisuals
  }
}
