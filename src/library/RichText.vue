<template>
  <component v-for="(run, index) in runs" :key="index"
    :is="run.page || run.href ? 'a' : run.code ? 'code' : 'span'"
    :href="run.page ? childHref(run.page) : run.href || undefined"
    :target="run.href && !run.page ? '_blank' : undefined" :rel="run.href ? 'noopener noreferrer' : undefined"
    :class="{ bold: run.bold, italic: run.italic, underline: run.underline, strike: run.strike, 'inline-code': run.code }"
    :data-ink="run.color" :data-highlight="run.highlight">
    <MathText v-if="run.math" :source="run.text" />
    <template v-else>{{ run.text }}</template>
  </component>
</template>

<script setup>
import { defineAsyncComponent, inject } from 'vue'

defineProps({ runs: Array })
const childHref = inject('childHref')
const MathText = defineAsyncComponent(() => import('./MathText.vue'))
</script>
