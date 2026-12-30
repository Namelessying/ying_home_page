// Keep the public URLs for older pages. Only content-addressed copies get immutable caching.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'

// Treat uploader text as data even if a title contains HTML or a replacement token.
export function embedUploads(html, snapshot) {
  const data = JSON.stringify(snapshot).replace(/</g, '\\u003c')
  return html.replace('</body>', () =>
    '<script type="application/json" id="bili-snapshot">' + data + '</script></body>')
}

export function versionedMedia() {
  const assets = new Map()
  let publicDir

  function rewrite(text) {
    return text.replace(/(["'])(\/(?:img\/|music\/|fonts\/|dream\/|favicon\.|apple-touch-icon\.)[^"'?\s]+)\s*\1/g,
      (match, quote, url) => {
        const path = decodeURI(url)
        if (path.includes('..') || !/\.(?:mp3|mp4|webm|woff2|png|webp|jpe?g)$/i.test(path)) return match
        if (!assets.has(path)) {
          const bytes = readFileSync(join(publicDir, path))
          const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
          const ext = extname(path)
          const prefix = path.startsWith('/dream/') ? 'dream-' : ''
          const stem = ext === '.woff2' ? 'font' : prefix + basename(path, ext)
          assets.set(path, { name: stem + '.' + hash + ext, bytes })
        }
        return quote + '/media/' + assets.get(path).name + quote
      })
  }

  function page(html) {
    // Inline the small @font-face list, avoiding a separate blocking stylesheet.
    const css = readFileSync(join(publicDir, 'fonts/local-fonts.css'), 'utf8')
    return rewrite(html.replace('<link rel="stylesheet" href="/fonts/local-fonts.css" />',
      () => '<style>' + css + '</style>'))
  }

  function inlineHomeStyle(html, dir) {
    // The single entry stylesheet is small over the wire. Avoid a render-blocking
    // cross-region round trip, while keeping Vite's asset intact for other pages.
    return html.replace(/<link rel="stylesheet" crossorigin href="\/(assets\/index-[\w-]+\.css)">/,
      (link, file) => {
        const css = readFileSync(join(dir, file), 'utf8')
        // Relative URLs would resolve differently in HTML. Fall back to the link.
        if (css.length > 96 * 1024 || /url\(|@import|<\/style/i.test(css)) return link
        return '<style data-home>' + css + '</style>'
      })
  }

  function prioritizeHome(html) {
    // Discover the production entry before the inline CSS and fonts. Keep the
    // module script in place so execution order and long-lived caching are unchanged.
    const entry = html.match(/<script type="module" crossorigin src="(\/assets\/index-[\w-]+\.js)"/)
    if (!entry) return html
    const hints = [
      '<link rel="modulepreload" crossorigin fetchpriority="high" href="' + entry[1] + '" />',
      // Shared by every preset. Use anonymous CORS to reuse the font request.
      rewrite('<link rel="preload" as="font" type="font/woff2" crossorigin fetchpriority="low" href="/fonts/JetBrainsMono-600.woff2" />')
    ]
    return html.replace('<title>', () => hints.join('\n    ') + '\n    <title>')
  }

  return {
    name: 'versioned-home-media',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir },
    buildStart() { assets.clear() },
    // Run before Rollup hashes the chunks so updated media also invalidates referring JS.
    renderChunk(code) {
      const next = rewrite(code)
      return next === code ? null : { code: next, map: null }
    },
    writeBundle({ dir }) {
      // Vite resolves srcset late, after transformIndexHtml. Rewrite the final HTML together.
      for (const subpage of ['', 'friends', 'messageboard', 'notes', 'thoughts']) {
        const file = join(dir, subpage, 'index.html')
        if (!existsSync(file)) continue
        const html = page(readFileSync(file, 'utf8'))
        if (subpage) writeFileSync(file, html)
        else {
          const snapshot = JSON.parse(readFileSync(join(publicDir, 'data/bilibili-latest.json'), 'utf8'))
          writeFileSync(file, embedUploads(prioritizeHome(inlineHomeStyle(html, dir)), snapshot))
        }
      }
      mkdirSync(join(dir, 'media'), { recursive: true })
      for (const { name, bytes } of assets.values()) writeFileSync(join(dir, 'media', name), bytes)
    }
  }
}
