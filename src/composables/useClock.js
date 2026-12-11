import { ref, onMounted, onBeforeUnmount } from 'vue'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function getMoodByHour(h) {
  if (h < 5) return { text: '深夜肝片中', accent: '#4f46e5', tint: '#eef0ff', border: 'rgba(79,70,229,0.20)' }
  if (h < 9) return { text: '早安晴空', accent: '#0284c7', tint: '#e6f4fe', border: 'rgba(2,132,199,0.20)' }
  if (h < 12) return { text: '元气上午', accent: '#1f8a8a', tint: '#e7f7f6', border: 'rgba(31,138,138,0.20)' }
  if (h < 17) return { text: '午后微风', accent: '#059669', tint: '#e8faf2', border: 'rgba(5,150,105,0.20)' }
  if (h < 20) return { text: '黄昏时刻', accent: '#d97706', tint: '#fef3df', border: 'rgba(217,119,6,0.22)' }
  return { text: '夜色温柔', accent: '#6d28d9', tint: '#f1ecff', border: 'rgba(109,40,217,0.20)' }
}

function snapshot() {
  const now = new Date()
  const h = now.getHours()
  const hh = String(h).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const ss = String(now.getSeconds()).padStart(2, '0')
  return {
    hh,
    mm,
    ss,
    text: `${hh}:${mm}:${ss}`,
    secPct: ((now.getSeconds() + 1) / 60) * 100,
    dateText: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} · ${WEEKDAYS[now.getDay()]}`,
    mood: getMoodByHour(h)
  }
}

export function useClock() {
  const clock = ref(snapshot())
  let timer = null

  onMounted(() => {
    timer = window.setInterval(() => {
      clock.value = snapshot()
    }, 1000)
  })

  onBeforeUnmount(() => {
    if (timer) window.clearInterval(timer)
  })

  return { clock }
}
