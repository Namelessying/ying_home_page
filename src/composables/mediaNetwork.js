export function connection() {
  return navigator.connection || navigator.mozConnection || navigator.webkitConnection
}

export function conserveData() {
  const net = connection()
  return Boolean(net?.saveData) || ['slow-2g', '2g', '3g'].includes(net?.effectiveType)
}

// A long RTT can label a fast cross-region connection "3g". Do not stop an
// already playing video just because this estimate fluctuates around the cutoff.
export function allowWallpaper(net, running) {
  if (net?.saveData || ['slow-2g', '2g'].includes(net?.effectiveType)) return false
  return net?.effectiveType !== '3g' || running || net.downlink >= 5
}
