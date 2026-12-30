<template>
  <template v-for="node in groups" :key="node.id">
    <component v-if="node.list" :is="node.list">
      <li v-for="item in node.items" :key="item.id">
        <RichText :runs="item.runs" />
        <Body v-if="item.children" :nodes="item.children" />
      </li>
    </component>
    <a v-else-if="node.type === 'page'" class="chapter-link" :href="childHref(node.page)">
      <Icon name="page" /><strong>{{ node.title }}</strong>
      <small v-if="node.caption">{{ displayDate(node.caption) }}</small><Icon name="next" />
    </a>
    <component v-else-if="levelOf(node.type)" :is="'h' + levelOf(node.type)" :id="'b-' + node.id" tabindex="-1">
      <RichText :runs="node.runs" />
    </component>
    <hr v-else-if="node.type === 'divider'" />
    <blockquote v-else-if="node.type === 'quote'"><RichText :runs="node.runs" /></blockquote>
    <div v-else-if="node.type === 'callout'" class="callout">
      <span>{{ node.icon || '✦' }}</span>
      <div><RichText :runs="node.runs" /><Body v-if="node.children" :nodes="node.children" /></div>
    </div>
    <details v-else-if="node.type === 'toggle'">
      <summary><RichText :runs="node.runs" /></summary>
      <Body v-if="node.children" :nodes="node.children" />
      <a v-else :href="source + '#'+ node.id" target="_blank" rel="noopener noreferrer">在 Notion 查看此处</a>
    </details>
    <p v-else-if="node.type === 'to_do'">
      <input type="checkbox" disabled :checked="node.checked" aria-label="完成状态" /> <RichText :runs="node.runs" />
    </p>
    <div v-else-if="node.type === 'code'" class="code-block">
      <div><span>{{ node.language || 'Code' }}</span>
        <button type="button" @click="copy(textOf(node.runs), '代码')"><Icon name="copy" />复制</button>
      </div>
      <pre tabindex="0"><code>{{ textOf(node.runs) }}</code></pre>
    </div>
    <MathText v-else-if="node.type === 'equation'" :source="textOf(node.runs)" display />
    <figure v-else-if="node.type === 'image'">
      <button v-if="node.src && !failed.has(node.id)" class="illustration" type="button" aria-label="放大图片"
        :style="{ maxWidth: node.width ? node.width + 'px' : undefined }" @click="zoom(node)">
        <img :src="node.src" :alt="textOf(node.caption) || '笔记插图'" loading="lazy" decoding="async"
          :style="{ aspectRatio: node.aspect ? '1 / ' + node.aspect : undefined }" @error="failed.add(node.id)" />
      </button>
      <a v-else :href="source + '#' + node.id" target="_blank" rel="noopener noreferrer">在 Notion 查看图片 <Icon name="external" /></a>
      <figcaption v-if="node.caption?.length"><RichText :runs="node.caption" /></figcaption>
    </figure>
    <div v-else-if="node.type === 'table'" class="table-scroll" tabindex="0" role="region" aria-label="表格">
      <table><tbody>
        <tr v-for="(row, i) in node.rows" :key="i">
          <component v-for="(cell, j) in row" :key="j" :is="node.head && !i || node.rowHead && !j ? 'th' : 'td'"
            :scope="node.head && !i ? 'col' : node.rowHead && !j ? 'row' : undefined">
            <RichText :runs="cell" />
          </component>
        </tr>
      </tbody></table>
    </div>
    <a v-else-if="node.type === 'bookmark' && node.href" :href="node.href" target="_blank" rel="noopener noreferrer">
      {{ textOf(node.runs) }} <Icon name="external" />
    </a>
    <p v-else-if="node.runs?.length"><RichText :runs="node.runs" /></p>
    <div v-else-if="node.type === 'text' && !node.children" class="paragraph-gap" aria-hidden="true"></div>
    <div v-if="node.children && !['toggle', 'callout'].includes(node.type)"
      :class="{ 'nested-text': !node.type.startsWith('column') }">
      <Body :nodes="node.children" />
    </div>
  </template>
</template>

<script setup>
import { computed, defineAsyncComponent, inject, reactive } from 'vue'
import Icon from './Icon.vue'
import RichText from './RichText.vue'
import { displayDate, textOf, levelOf } from './reader'

const props = defineProps({ nodes: Array })
const childHref = inject('childHref')
const source = inject('source')
const copy = inject('copy')
const zoom = inject('zoom')
const failed = reactive(new Set())
const MathText = defineAsyncComponent(() => import('./MathText.vue'))
const groups = computed(() => {
  const rows = []
  for (const node of props.nodes) {
    const list = node.type === 'numbered_list' ? 'ol' : node.type === 'bulleted_list' ? 'ul' : ''
    if (!list) rows.push(node)
    else if (rows.at(-1)?.list === list) rows.at(-1).items.push(node)
    else rows.push({ id: node.id, list, items: [node] })
  }
  return rows
})
</script>
