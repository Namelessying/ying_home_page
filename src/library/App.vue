<template>
  <a class="skip" href="#read">跳到正文</a>
  <header class="toolbar glass">
    <a href="/#bookshelf" class="home" aria-label="返回主页书架"><Icon name="back" /><img :src="profile.avatar" width="32" height="32" alt="" />
      <strong>{{ profile.name }}</strong><span>主页</span>
    </a>
    <nav aria-label="书架">
      <a v-for="item in books" :key="item.id" :href="item.url" :aria-current="item.id === section ? 'page' : undefined">
        <Icon :name="item.id" />{{ item.title }}
      </a>
    </nav>
    <div class="tools">
      <button v-if="!directory && page" type="button" class="round size" :aria-pressed="large"
        :aria-label="large ? '还原字号' : '放大字号'" @click="toggleSize">Aa</button>
      <button class="round" type="button" :aria-label="dark ? '使用浅色' : '使用深色'" @click="toggleTheme">
        <Icon :name="dark ? 'sun' : 'moon'" />
      </button>
    </div>
  </header>
  <div v-if="!directory && page" class="progress" aria-hidden="true" :style="{ transform: 'scaleX(' + progress + ')' }" />
  <main id="read" ref="main" tabindex="-1" @click="navigate">
    <section v-if="directory" class="collection glass">
      <Directory :entry="entry" :page="page" v-model:query="search">
        <div v-if="loading" role="status" class="state loading">正在翻开{{ entry.title }}…</div>
      </Directory>
      <section v-if="!loading && !page" class="state" role="alert">
        <p>{{ error }}</p>
        <button type="button" class="control" @click="load()"><Icon name="refresh" />再试一次</button>
      </section>
      <footer class="source">
        <span>{{ profile.name }}</span>
        <a :href="original" target="_blank" rel="noopener noreferrer">在 Notion 查看 <Icon name="external" /></a>
      </footer>
    </section>

    <section v-else-if="!page" class="glass state">
      <p v-if="loading" role="status" class="loading">正在翻页…</p>
      <template v-else>
        <p role="alert">{{ error }}</p>
        <div class="actions">
          <a class="control" :href="entry.url"><Icon name="back" />{{ entry.title }}</a>
          <button type="button" class="control" @click="load()"><Icon name="refresh" />再试一次</button>
          <a class="control" :href="original" target="_blank" rel="noopener noreferrer">Notion 原页 <Icon name="external" /></a>
        </div>
      </template>
    </section>

    <div v-else class="layout">
      <aside class="rail glass">
        <a :href="up" class="up"><Icon name="back" />{{ parentTitle }}</a>
        <details ref="rail" :open="wide.matches">
          <summary><Icon name="list" />{{ toc.length ? '本页目录' : !isNotes ? '文集目录' : ids.length === 1 ? '课程列表' : '章节目录' }}</summary>
          <nav v-if="toc.length" class="toc" aria-label="本页目录">
            <a v-for="t in toc" :key="t.id" :data-level="t.level" :href="'#b-' + t.id"
              :aria-current="t.id === activeHeading ? 'location' : undefined" @click.prevent="jump(t.id)">{{ t.label }}</a>
          </nav>
          <nav v-else :aria-label="isNotes ? '笔记目录' : '文集目录'">
            <a v-for="item in page.siblings" :key="item.id" :href="siblingHref(item.id)"
              :aria-current="item.id === page.id ? 'page' : undefined">{{ item.title }}</a>
          </nav>
        </details>
      </aside>
      <article class="paper glass" :class="{ large }">
        <nav class="crumbs" aria-label="阅读路径">
          <template v-for="(p, i) of page.ancestors" :key="p.id">
            <Icon v-if="i" name="next" /><a :href="hrefFor(section, ids.slice(0, i))">{{ i ? p.title : entry.title }}</a>
          </template>
        </nav>
        <h1>{{ page.title }}</h1>
        <div class="byline">
          <span v-if="page.caption">{{ displayDate(page.caption) }}</span>
          <span v-else-if="page.pages.length">共 {{ page.pages.length }} {{ isNotes ? '项' : '篇' }}</span>
          <span v-else>{{ profile.name }}</span>
          <div>
            <button type="button" @click="copy(locationHref(), '链接')"><Icon name="link" />复制链接</button>
            <a :href="original" target="_blank" rel="noopener noreferrer">Notion 原页 <Icon name="external" /></a>
          </div>
        </div>
        <div v-if="page.body.length" :key="page.id" class="prose">
          <Body :nodes="page.body" />
        </div>
        <p v-else class="state blank">这一页还是空白的。</p>
        <p v-if="page.unsupported" class="missing">
          有 {{ page.unsupported }} 处内容暂时无法显示，可<a :href="original" target="_blank" rel="noopener noreferrer">前往 Notion 查看</a>。
        </p>
        <nav class="flips" aria-label="翻页">
          <a v-if="previous" :href="siblingHref(previous.id)">
            <small><Icon name="back" />上一篇</small><span>{{ previous.title }}</span>
          </a>
          <a v-if="next" :href="siblingHref(next.id)">
            <small>下一篇<Icon name="right" /></small><span>{{ next.title }}</span>
          </a>
          <a v-else :href="up"><small>回到目录<Icon name="right" /></small><span>{{ parentTitle }}</span></a>
        </nav>
      </article>
    </div>
  </main>
  <button v-if="showTop" class="round go-top glass" type="button" aria-label="返回顶部" @click="goTop">
    <Icon name="top" />
  </button>
  <div role="status" class="toast" v-show="notice">{{ notice }}</div>
  <dialog ref="dialog" class="enlarged" aria-label="查看大图" @click.self="dialog.close()" @close="picture = null">
    <button type="button" class="round" aria-label="关闭大图" @click="dialog.close()"><Icon name="close" /></button>
    <img v-if="picture" :src="picture.src" :alt="textOf(picture.caption) || '笔记插图'"
      :class="{ actual }" @click="actual = !actual" />
  </dialog>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef } from 'vue'
import extras from '../data/extras.json'
import profile from '../data/profile.json'
import Icon from './Icon.vue'
import Body from './Body.vue'
import Directory from './Directory.vue'
import { displayDate, fetchPage, hrefFor, originalFor, outlineOf, parsePath, textOf } from './reader'

const props = defineProps({ section: String, setTheme: Function })
const section = props.section
const isNotes = section === 'notes'
const books = extras.shelves.find(s => s.id === 'notion').books
const entry = books.find(item => item.id === section)
const page = shallowRef(null)
const ids = ref(parsePath(location.search))
const directory = computed(() => ids.value?.length === 0)
const original = computed(() => originalFor(section, page.value && ids.value?.length ? page.value.id : null))
const parentTitle = computed(() => ids.value?.length > 1 ? page.value.ancestors.at(-1).title : entry.title)
const up = computed(() => hrefFor(section, ids.value.slice(0, -1)))
const toc = computed(() => outlineOf(page.value?.body))
const index = computed(() => page.value.siblings.findIndex(p => p.id === page.value.id))
const previous = computed(() => page.value.siblings[index.value - 1])
const next = computed(() => page.value.siblings[index.value + 1])
const siblingHref = id => hrefFor(section, [...ids.value.slice(0, -1), id])
const locationHref = () => location.href
const error = ref('')
const loading = ref(true)
const notice = ref('')
const search = ref('')
const main = ref(null)
const dialog = ref(null)
const rail = ref(null)
const picture = ref(null)
const actual = ref(false)
const activeHeading = ref('')
const showTop = ref(false)
const progress = ref(0)
const dark = ref(document.documentElement.dataset.theme === 'dark')
const large = ref(false)
const wide = matchMedia('(min-width: 881px)')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let request
let timer
let headings = []
let frame = 0
try { large.value = localStorage.getItem('ying_library_large') === 'true' } catch { /* storage optional */ }

provide('childHref', id => hrefFor(section, [...ids.value, id]))
provide('source', original)
provide('copy', copy)
provide('zoom', async node => {
  picture.value = node
  actual.value = false
  await nextTick()
  dialog.value.showModal()
})

function toggleTheme() {
  props.setTheme(dark.value ? 'light' : 'dark')
}
const observe = new MutationObserver(() => { dark.value = document.documentElement.dataset.theme === 'dark' })
function toggleSize() {
  large.value = !large.value
  try { localStorage.setItem('ying_library_large', String(large.value)) } catch { /* optional */ }
}
async function copy(value, subject) {
  try {
    await navigator.clipboard.writeText(value)
    notice.value = subject + '已复制'
  } catch { notice.value = '复制失败，请手动复制' }
  clearTimeout(timer)
  timer = setTimeout(() => { notice.value = '' }, 1900)
}
function goTop() {
  window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' })
  main.value.focus({ preventScroll: true })
}

function measure() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    showTop.value = window.scrollY > 560
    const height = document.documentElement.scrollHeight - innerHeight
    progress.value = height > 0 ? Math.max(0, Math.min(1, scrollY / height)) : 0
    const active = headings.findLast(h => h.getBoundingClientRect().top <= 145) || headings[0]
    const id = active?.id.slice(2) || ''
    if (id === activeHeading.value) return
    activeHeading.value = id
    const menu = rail.value?.parentElement
    if (!id || !wide.matches || !menu || !rail.value.open || menu.matches(':hover, :focus-within')) return
    const link = menu.querySelector('a[href="#b-' + id + '"]')
    if (link && (link.offsetTop < menu.scrollTop || link.offsetTop + link.offsetHeight > menu.scrollTop + menu.clientHeight)) {
      menu.scrollTop = Math.max(0, link.offsetTop - menu.clientHeight / 3)
    }
  })
}
function jump(id) {
  if (!wide.matches && rail.value) rail.value.open = false
  const heading = document.getElementById('b-' + id)
  if (!heading) return
  history.replaceState(history.state, '', '#b-' + id)
  heading.focus({ preventScroll: true })
  heading.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth' })
}
function navigate(event) {
  const a = event.target.closest('a')
  if (!a || event.defaultPrevented || a.target || event.button || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey ||
    a.origin !== location.origin || a.pathname !== entry.url || a.hash) return
  event.preventDefault()
  history.replaceState({ scroll: window.scrollY, search: search.value }, '')
  history.pushState(null, '', a.href)
  load()
}
function restore(event) { load(event.state) }
async function load(state) {
  request?.abort()
  const current = request = new AbortController()
  const deadline = setTimeout(() => current.abort(), 28000)
  headings = []
  page.value = null
  ids.value = parsePath(location.search)
  search.value = state?.search || ''
  error.value = ''
  loading.value = true
  document.title = entry.title + '｜' + profile.name
  window.scrollTo(0, 0)
  try {
    if (!ids.value) throw new Error('链接格式不正确。')
    const data = await fetchPage(section, ids.value, current.signal)
    if (current !== request) return
    page.value = data
    if (!directory.value) document.title = data.title + ' · ' + document.title
  } catch (reason) {
    if (current !== request) return
    error.value = current.signal.aborted ? '读取超时，请稍后再试。'
      : reason instanceof TypeError || reason instanceof SyntaxError ? '暂时连不上书架，请检查网络后重试。' : reason.message
  } finally {
    clearTimeout(deadline)
    if (current === request) loading.value = false
  }
  await nextTick()
  if (current !== request || !main.value) return
  headings = toc.value.map(t => document.getElementById('b-' + t.id)).filter(Boolean)
  main.value.focus({ preventScroll: true })
  if (state?.scroll !== undefined) window.scrollTo(0, state.scroll)
  else if (location.hash.startsWith('#b-')) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  measure()
}
function resizeRail() { if (rail.value) rail.value.open = wide.matches }
let observer
onMounted(() => {
  history.scrollRestoration = 'manual'
  window.addEventListener('popstate', restore)
  window.addEventListener('scroll', measure, { passive: true })
  wide.addEventListener('change', resizeRail)
  observer = new ResizeObserver(measure)
  observer.observe(main.value)
  observe.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  load(history.state)
})
onBeforeUnmount(() => {
  request?.abort()
  clearTimeout(timer)
  cancelAnimationFrame(frame)
  window.removeEventListener('popstate', restore)
  window.removeEventListener('scroll', measure)
  wide.removeEventListener('change', resizeRail)
  observer?.disconnect()
  observe.disconnect()
})
</script>
