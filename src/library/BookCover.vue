<template>
  <a class="course" :href="href" :style="{ '--dye': palette[0], '--paint': palette[1], '--ink': palette[2] }">
    <div class="binding">
      <div class="cover">
        <span class="volume" aria-hidden="true">VOL. {{ String(index + 1).padStart(2, '0') }}</span>
        <strong :class="{ 'long-title': title.length > 7 }">{{ title }}</strong>
        <svg viewBox="0 0 180 137" aria-hidden="true" class="cover-art" fill="none"
          stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
          <g opacity=".18" stroke-width=".65">
            <path v-for="n in 14" :key="'x'+n" :d="'M'+(n * 14)+' 0v137'" />
            <path v-for="n in 9" :key="'y'+n" :d="'M0 '+(n * 14)+'h180'" />
          </g>
          <g v-if="design === 0">
            <path v-for="n in 10" :key="n" :d="'M-4 '+(118-n*2)+' C56 '+(118-n*2)+' 58 '+(32-n*2)+' 94 '+(32-n*2)+' S127 '+(118-n*2)+' 189 '+(118-n*2)"
              stroke-width="1" :opacity=".17 + n*.07" />
            <path d="M-4 98C56 98 58 12 94 12S127 98 189 98v40H-4Z" fill="currentColor" fill-opacity=".09" />
            <path d="M94 13v85M60 47v51m68-51v51" stroke-dasharray="2.5 4" />
            <path d="M16 98H173m-5-5 5 5-5 5" />
            <circle cx="94" cy="12" r="4.5" fill="var(--paint)" stroke-width="2.4" />
            <circle cx="60" cy="47" r="3" fill="currentColor" />
            <circle cx="128" cy="47" r="3" fill="currentColor" />
          </g>
          <g v-else-if="design === 1">
            <path d="m16 87 76 38 80-40M16 99l76 38 80-40" opacity=".45" />
            <g v-for="n in 3" :key="n" :transform="'translate(0 '+(3-n)*20+')'">
              <path d="m28 40 65-32 65 32v8L93 80 28 48Z" fill="var(--dye)" />
              <path d="m28 40 65 32 65-32v8L93 80 28 48Z" fill="var(--ink)" fill-opacity=".24" />
              <path d="M93 72v8M59 24l65 32M59 56l65-32" />
            </g>
            <path d="m65 40 28-14 28 14-28 14Z" fill="var(--ink)" fill-opacity=".64" />
            <g fill="var(--paint)"><circle cx="28" cy="40" r="4"/><circle cx="158" cy="40" r="4"/><circle cx="93" cy="72" r="4"/></g>
          </g>
          <g v-else-if="design === 2" transform="translate(2 -3)">
            <g v-for="i in 3" :key="i">
              <path v-for="j in 4" :key="j" :d="'M32 '+(i*34)+' 90 '+(j*29-4)+' 148 '+(i*34)" opacity=".48" />
            </g>
            <g v-for="n in 3" :key="n" fill="var(--paint)">
              <circle cx="32" :cy="n*34" r="8" />
              <circle cx="148" :cy="n*34" r="8" />
              <circle cx="148" :cy="n*34" r="3" fill="currentColor" />
            </g>
            <circle v-for="n in 4" :key="'node'+n" cx="90" :cy="n*29-4" r="8" fill="var(--ink)" stroke="var(--paint)" stroke-width="2.5" />
          </g>
          <g v-else-if="design === 3">
            <path d="M28 15v96h135m-5-5 5 5-5 5M23 20l5-5 5 5"/>
            <path d="M30 95C88 86 129 45 153 12M30 23Q80 81 155 98" stroke-width="2.7" />
            <path d="M28 66h66v45" stroke-dasharray="3 4"/>
            <path d="M30 95Q68 90 94 66 62 57 30 23Z" fill="currentColor" opacity=".18"/>
            <circle cx="94" cy="66" r="5" fill="var(--paint)" stroke-width="2.6" />
          </g>
          <g v-else-if="design === 4" transform="rotate(-8 94 67)">
            <rect x="38" y="30" width="122" height="82" rx="8" fill="currentColor" opacity=".16" />
            <rect x="28" y="21" width="122" height="82" rx="8" fill="var(--dye)" />
            <path d="M28 43h122" /><circle v-for="n in 3" :key="n" :cx="29+n*11" cy="32" r="2.2" fill="currentColor" />
            <path d="m62 60-14 11 14 11M110 60l14 11-14 11m-16-28L78 88" stroke-width="4" />
          </g>
          <g v-else>
            <ellipse v-for="n in 7" :key="n" cx="90" cy="66" rx="64" ry="23" :transform="'rotate('+n*26+' 90 66)'" />
            <circle cx="90" cy="66" r="8" fill="currentColor" />
          </g>
        </svg>
      </div>
    </div>
    <span class="open-book">翻开笔记 <Icon name="right" /></span>
  </a>
</template>

<script setup>
import { computed } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({ title: String, index: Number, href: String })
const design = computed(() => [/统计/, /系统设计/, /cs224n/i, /经济/, /python/i].findIndex(pattern => pattern.test(props.title)))
const inks = [
  ['#aacaef', '#e2f2ff', '#264f94'], ['#bdb4e5', '#efebff', '#594293'],
  ['#a5d6e4', '#e3f9ff', '#16607e'], ['#edc9a4', '#fff2db', '#90452c'],
  ['#a7b8de', '#e4ecff', '#304878']
]
const palette = computed(() => inks[design.value] || inks[props.index % inks.length])
</script>
