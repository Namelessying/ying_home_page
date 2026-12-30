import { createApp } from 'vue'
import { resolveAppearance } from '../composables/appearance'
import App from './App.vue'
import './reader.css'

const system = window.matchMedia('(prefers-color-scheme: dark)')
let mode = 'system'
try {
  const prefs = JSON.parse(localStorage.getItem('ying_home_v4_prefs') || '{}')
  mode = sessionStorage.getItem('ying_library_theme') || prefs.appearance || 'system'
  if (Number.isFinite(prefs.brightness)) {
    document.documentElement.style.setProperty('--brightness', Math.max(.28, Math.min(1, prefs.brightness / 100)))
  }
} catch { /* System theme also works without storage. */ }
function update() {
  document.documentElement.dataset.theme = resolveAppearance(mode, system.matches)
}
system.addEventListener('change', update)
update()
createApp(App, {
  section: document.body.dataset.section,
  setTheme(theme) {
    mode = theme
    update()
    try { sessionStorage.setItem('ying_library_theme', theme) } catch { /* private window */ }
  }
}).mount('#app')
