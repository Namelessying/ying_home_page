export function connection() {
  return navigator.connection || navigator.mozConnection || navigator.webkitConnection
}

export function conserveData() {
  const net = connection()
  return Boolean(net?.saveData) || ['slow-2g', '2g', '3g'].includes(net?.effectiveType)
}
