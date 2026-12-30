<template>
  <nav class="reading-shelf" aria-label="笔记和随笔">
    <a v-for="item in books" :key="item.id" :href="item.url"
      class="book-entry" :class="'book-' + item.id">
      <div class="book-copy">
        <span class="book-eyebrow" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path v-if="item.id === 'notes'" d="M4 3h13a3 3 0 0 1 3 3v15H6a2 2 0 0 1-2-2zm0 16c0-1 .8-2 2-2h14M9 3v9l3-2 3 2V3" />
            <path v-else d="M3 20c2-3 5-6 10-10m-6 6C5 5 17 3 21 3c0 3-1 6-3 9l-5 1 3 1c-2 2-5 3-9 2" />
          </svg>
          {{ item.id === 'notes' ? 'NOTES' : 'THOUGHTS' }}
        </span>
        <h4>{{ item.title }}</h4>
        <p>{{ item.sub }}</p>
        <span class="book-more">{{ item.id === 'notes' ? '翻开笔记' : '翻阅文集' }}
          <svg viewBox="0 0 22 22" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11h14m-6-6 6 6-6 6"/></svg>
        </span>
      </div>
      <img :src="'/library/' + item.id + '.svg'" width="300" height="195" loading="lazy" alt="" />
    </a>
  </nav>
</template>

<script setup>
defineProps({ books: { type: Array, required: true } })
</script>
