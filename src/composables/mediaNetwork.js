export function connection() {
  return navigator.connection || navigator.mozConnection || navigator.webkitConnection
}

export function conserveData() {
  const net = connection()
  return Boolean(net?.saveData) || ['slow-2g', '2g', '3g'].includes(net?.effectiveType)
}

// An estimated connection class says nothing about an already cached video.
export function allowWallpaper(net, compactTouch, reducedMotion) {
  return !net?.saveData && !compactTouch && !reducedMotion
}
