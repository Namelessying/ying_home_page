<template>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="icons[name]" />
  </svg>
</template>

<script setup>
defineProps({ name: { type: String, required: true } })
const icons = {
  back: 'M20 12H4m7-7-7 7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  next: 'm9 6 6 6-6 6',
  top: 'M12 20V4m-6 6 6-6 6 6',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 14.3A9.3 9.3 0 0 1 9.7 3.2a9.1 9.1 0 1 0 11.1 11.1Z',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  link: 'm10.5 13.5 3-3m-5.7.9L5 14.2a3.5 3.5 0 0 0 5 5l2.8-2.8m3.4-3.8 2.8-2.8a3.5 3.5 0 0 0-5-5l-2.8 2.8',
  external: 'M14 4h6v6m0-6L10 14M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-4',
  shuffle: 'M3 6h2c6 0 8 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.4-1.7 5-3.8m4-5.1C15.3 7.3 16.4 6 18 6h3m-3-3 3 3-3 3',
  page: 'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v6h6m-10 4h6m-6 4h4',
  notes: 'M5 3h14a1 1 0 0 1 1 1v17H6a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1Zm-1 16c0-1 .8-2 2-2h14M9 3v9l3-2 3 2V3',
  thoughts: 'M3 20c2-3 5-6 10-10m-6 6C5 5 17 3 21 3c0 3-1 6-3 9l-5 1 3 1c-2 2-5 3-9 2',
  refresh: 'M20 10a8.1 8.1 0 1 0-.6 6M20 4v6h-6',
  close: 'm6 6 12 12m0-12L6 18',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  check: 'm4 12 5 5L20 6',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3'
}
</script>
