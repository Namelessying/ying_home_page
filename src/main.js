import { createApp } from 'vue'
import './styles/main.css'
import './styles/appearance.css'
import App from './App.vue'

createApp(App).mount('#app')

// Register after mounting, without waiting for unrelated image loads or blocking playback.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/media-cache.js').catch(() => {})
}
