import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { versionedMedia } from './scripts/versioned-media.mjs'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), versionedMedia()],
})
