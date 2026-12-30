<template><span ref="formula" :class="{ 'display-formula': display }" /></template>

<script setup>
import { ref, watchEffect } from 'vue'
import katex from 'katex'
import 'katex/dist/katex.min.css'

const props = defineProps({ source: String, display: Boolean })
const formula = ref(null)
watchEffect(() => {
  if (!formula.value) return
  try {
    katex.render(props.source || '', formula.value, {
      displayMode: props.display, throwOnError: false, strict: 'ignore',
      trust: false, maxExpand: 500, maxSize: 12, errorColor: 'currentColor'
    })
  } catch {
    formula.value.textContent = props.source
  }
})
</script>
