export function resolveAppearance(mode, systemDark) {
  if (mode === 'light' || mode === 'dark') return mode
  return systemDark ? 'dark' : 'light'
}

export function bindAppearance(query, mode, root) {
  const apply = () => {
    root.dataset.theme = resolveAppearance(mode, query?.matches)
  }
  apply()
  if (mode !== 'system' || !query) return
  if (query.addEventListener) {
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }
  query.addListener(apply)
  return () => query.removeListener(apply)
}
