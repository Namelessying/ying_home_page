import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { embedUploads, versionedMedia } from './scripts/versioned-media.mjs'
import library from './api/library.js'

// Local dev and preview serve exactly the same read-only endpoint as Vercel.
function installLibrary(server) {
  server.middlewares.use((req, res, next) => {
    const path = req.url?.split('?')[0]
    // In dev Vite's SPA fallback otherwise handles the directory in public/.
    if (path === '/secret') {
      res.writeHead(302, { Location: '/secret/' + req.url.slice(path.length) })
      res.end()
      return
    }
    if (path === '/secret/') req.url = '/secret/index.html' + req.url.slice(path.length)
    if (path === '/notes' || path === '/thoughts') req.url = path + '/' + req.url.slice(path.length)
    if (path !== '/api/library') return next()
    library(req, res).catch(next)
  })
}

export default defineConfig({
  plugins: [vue(), versionedMedia(), {
    name: 'published-library',
    // Match the production snapshot so local deep links reserve the same height.
    transformIndexHtml(html, context) {
      if (!context.server || !['/', '/index.html'].includes(context.path)) return
      const file = join(context.server.config.publicDir, 'data/bilibili-latest.json')
      return embedUploads(html, JSON.parse(readFileSync(file, 'utf8')))
    },
    configureServer: installLibrary,
    configurePreviewServer: installLibrary
  }],
  build: {
    rollupOptions: { input: { index: 'index.html', notes: 'notes/index.html', thoughts: 'thoughts/index.html' } }
  }
})
