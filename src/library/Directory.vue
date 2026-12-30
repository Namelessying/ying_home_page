<template>
  <div class="collection-head">
    <div>
      <div class="eyebrow"><Icon :name="entry.id" />{{ isNotes ? 'NOTES' : 'THOUGHTS' }}</div>
      <h1>{{ entry.title }}</h1>
      <p>{{ entry.sub }}<span v-if="page"> · {{ page.pages.length }} {{ isNotes ? '门课程' : '篇' }}</span></p>
    </div>
    <div class="actions" v-if="page?.pages.length">
      <label class="search">
        <Icon name="search" /><input v-model="query" type="search" :aria-label="isNotes ? '搜索课程' : '搜索篇名或日期'"
          :placeholder="isNotes ? '搜索课程' : '搜索篇名或日期'" @keydown.esc="query = ''" />
      </label>
      <button v-if="!isNotes && filtered.length" type="button" class="control shuffle" @click="randomPage">
        <Icon name="shuffle" />随手翻一篇
      </button>
    </div>
  </div>
  <slot v-if="!page" />
  <div v-else-if="!page.pages.length" class="state" role="status">这里还没有公开的篇目。</div>
  <div v-else-if="!filtered.length" class="state" role="status">
    <p>没有找到匹配的{{ isNotes ? '课程' : '篇目' }}。</p>
    <button class="control" type="button" @click="query = ''">清空搜索</button>
  </div>
  <div v-else-if="isNotes" class="bookcase">
    <BookCover v-for="book in filtered" :key="book.id" :title="book.title" :index="page.pages.indexOf(book)" :href="childHref(book.id)" />
  </div>
  <div v-else class="essays" :class="{ 'no-feature': !featured }">
    <a v-if="featured" class="featured" :href="childHref(featured.id)">
      <img src="/library/thoughts.svg" alt="" width="300" height="195" />
      <div>
        <small>{{ displayDate(featured.caption) }}</small>
        <h2>{{ featured.title }}</h2>
        <p v-if="intro">{{ intro }}</p>
        <span>阅读全文 <Icon name="right" /></span>
      </div>
    </a>
    <div class="essay-list">
      <a v-for="essay in more" :key="essay.id" :href="childHref(essay.id)">
        <strong>{{ essay.title }}</strong>
        <small v-if="essay.caption">{{ displayDate(essay.caption) }}</small>
        <Icon name="next" />
      </a>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue'
import BookCover from './BookCover.vue'
import Icon from './Icon.vue'
import { displayDate, excerpt, fetchPage, filterPages } from './reader'

const props = defineProps({ entry: Object, page: Object })
const query = defineModel('query', { default: '' })
const childHref = inject('childHref')
const isNotes = props.entry.id === 'notes'
const filtered = computed(() => filterPages(props.page?.pages || [], query.value))
const featured = computed(() => !isNotes && !query.value.trim() && filtered.value[0])
const more = computed(() => featured.value ? filtered.value.slice(1) : filtered.value)
const intro = ref('')

function randomPage() {
  const item = filtered.value[Math.floor(Math.random() * filtered.value.length)]
  if (item) location.assign(childHref(item.id))
}

// The feature always follows the author's first entry and uses its actual opening.
watch(() => props.page?.pages[0]?.id, async (id, previous, onCleanup) => {
  if (isNotes || !id) return
  intro.value = ''
  const request = new AbortController()
  onCleanup(() => request.abort())
  try {
    const article = await fetchPage(props.entry.id, [id], request.signal)
    if (!request.signal.aborted) intro.value = excerpt(article.body)
  } catch { /* The directory is usable even if the optional excerpt fails. */ }
}, { immediate: true })
</script>
