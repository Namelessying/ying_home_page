<template>
  <section id="about" class="section is-first" aria-labelledby="about-heading">
    <article class="about-banner interactive-card reveal">
      <div class="about-profile">
        <div class="profile-top">
          <button
            id="avatarBtn"
            class="avatar-btn"
            :class="{ 'is-spinning': avatarSpinning }"
            type="button"
            :aria-label="`${profile.name}头像`"
            @click="$emit('avatar-click', false)"
          >
            <img class="avatar-img" :src="profile.avatar" :alt="profile.name" />
          </button>
          <div class="profile-meta">
            <div class="profile-kicker">
              <span class="miku-01-mark">{{ profile.kickerMark }}</span>
              <span>{{ profile.kickerText }}</span>
            </div>
            <div class="profile-name-row">
              <h1 id="about-heading" class="profile-name">{{ profile.name }}</h1>
              <span class="profile-en">{{ profile.enName }}</span>
            </div>
            <div class="profile-domain">
              <span class="status-dot" aria-hidden="true"></span>
              <span>{{ profile.domain }}</span>
            </div>
          </div>
        </div>

        <div class="social-row" aria-label="社交平台链接">
          <a
            v-for="s in profile.socials"
            :key="s.id"
            class="social-link magnetic"
            :href="s.url"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="s.label"
            :title="s.label"
          >
            <svg viewBox="0 0 24 24"><path :d="SOCIAL_PATHS[s.id]" /></svg>
          </a>
        </div>
      </div>

      <div class="about-divider" aria-hidden="true"></div>

      <div class="about-center">
        <div class="quote-stage">
          <div class="quote-top">
            <div
              ref="quoteViewportRef"
              class="quote-viewport"
              :style="lockedHeight ? { '--quote-locked-h': `${lockedHeight}px` } : undefined"
            >
              <p class="quote-text" :class="{ 'is-fading': quoteFading }">
                <span class="quote-mark" aria-hidden="true">“</span><span>{{ profile.quotes[qIndex] }}</span>
              </p>
            </div>
            <button
              id="quoteBtn"
              class="quote-next-btn"
              type="button"
              aria-label="切换下一条语录"
              title="切换下一条语录"
              @click="nextQuote"
            >
              <span>{{ String(qIndex + 1).padStart(2, '0') }}/{{ profile.quotes.length }}</span>
              <span aria-hidden="true">↻</span>
            </button>
          </div>
          <div class="quote-timer-track" aria-hidden="true">
            <div
              :key="progressKey"
              class="quote-timer-fill"
              :class="{ 'is-running': !reducedMotion }"
            ></div>
          </div>
        </div>

        <div class="tag-row" aria-label="个人兴趣标签">
          <span
            v-for="t in profile.tags"
            :key="t.label"
            class="tag-pill"
            :style="{ '--tag-ink': t.ink, '--tag-bg': t.bg, '--tag-line': t.line }"
          >{{ t.label }}</span>
        </div>
      </div>

      <div class="about-divider" aria-hidden="true"></div>

      <div
        class="clock-panel"
        aria-label="本地24小时实时时钟"
        :style="{
          '--clock-accent': clock.mood.accent,
          '--clock-tint': clock.mood.tint,
          '--clock-border': clock.mood.border
        }"
      >
        <div class="clock-kicker">
          <span>24H</span>
          <span class="clock-mood">{{ clock.mood.text }}</span>
        </div>
        <div class="clock-digits" aria-live="off">
          <span>{{ clock.hh }}</span><span class="clock-colon">:</span><span>{{ clock.mm }}</span><span class="clock-colon">:</span><span>{{ clock.ss }}</span>
        </div>
        <div class="clock-sec-bar" aria-hidden="true">
          <div class="clock-sec-fill" :style="{ width: `${clock.secPct}%` }"></div>
        </div>
        <div class="clock-date">{{ clock.dateText }}</div>
      </div>
    </article>

    <a
      id="secretCapsule"
      class="secret-capsule"
      :class="{ 'is-revealed': secretRevealed }"
      href="/secret/"
    >
      <span>你发现了一个秘密 →</span>
    </a>

    <!-- Multi-Color RPG / Studio Skill Matrix Panel -->
    <article class="skill-panel interactive-card reveal" style="--reveal-delay: 90ms" aria-labelledby="skill-heading">
      <div class="skill-head">
        <div class="skill-head-left">
          <h2 id="skill-heading" class="skill-title">能力面板</h2>
          <span class="skill-kicker">SKILL MATRIX</span>
        </div>
        <div class="skill-summary">
          <span>{{ profile.skills.length }}项核心技能</span>
          <span class="skill-avg-pill">AVG {{ avgScore }}</span>
        </div>
      </div>
      <div id="skillGrid" class="skill-grid">
        <div
          v-for="(sk, idx) in profile.skills"
          :key="sk.name"
          class="skill-cell"
          :style="{ '--sk-from': sk.from, '--sk-to': sk.to, '--sk-ink': sk.ink, '--sk-bg': sk.bg }"
        >
          <div class="skill-row-top">
            <div class="skill-name-wrap">
              <span class="skill-name">{{ sk.name }}</span>
              <span class="skill-role">{{ sk.role }}</span>
            </div>
            <span class="skill-score">{{ sk.score }}<small>/100</small></span>
          </div>
          <div
            class="skill-bar-track"
            role="progressbar"
            :aria-valuenow="sk.score"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-label="`${sk.name}熟练度${sk.score}`"
          >
            <div
              class="skill-bar-fill"
              :style="{ '--target-w': `${sk.score}%`, '--bar-delay': `${idx * 95}ms` }"
            ></div>
            <div class="skill-bar-ticks" aria-hidden="true"></div>
          </div>
        </div>
      </div>
    </article>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import profile from '../data/profile.json'

defineProps({
  clock: { type: Object, required: true },
  secretRevealed: { type: Boolean, default: false },
  avatarSpinning: { type: Boolean, default: false }
})

defineEmits(['avatar-click'])

const SOCIAL_PATHS = {
  bilibili:
    'M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c0-.373.129-.689.386-.947.258-.257.574-.386.947-.386zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373Z',
  youtube:
    'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z',
  steam:
    'M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658a3.387 3.387 0 0 1 1.912-.59c.064 0 .127.003.19.008l2.861-4.142V8.91a4.528 4.528 0 0 1 4.524-4.524 4.528 4.528 0 0 1 4.524 4.524 4.528 4.528 0 0 1-4.524 4.524h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375a2.54 2.54 0 0 0 .006-1.958 2.538 2.538 0 0 0-1.375-1.375 2.52 2.52 0 0 0-1.883-.031l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012zm11.415-9.303a3.015 3.015 0 0 0-3.015-3.015 3.015 3.015 0 0 0-3.015 3.015 3.015 3.015 0 0 0 3.015 3.015 3.015 3.015 0 0 0 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z',
  github:
    'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  weibo:
    'M4.278 8.592c2.773-2.77 6.004-4.033 7.219-2.816c.537.537.588 1.464.244 2.572c-.178.557.524.25.524.25c2.241-.938 4.197-.994 4.91.027c.38.542.343 1.306-.008 2.19c-.163.407.048.47.36.563c1.262.392 2.668 1.336 2.668 3.004c0 2.763-3.98 6.239-9.964 6.239c-4.565 0-9.23-2.213-9.23-5.852c0-1.902 1.204-4.102 3.277-6.177m12.133 5.742c-.237-2.391-3.382-4.039-7.023-3.677c-3.64.359-6.403 2.59-6.167 4.98c.237 2.394 3.382 4.039 7.023 3.68c3.641-.362 6.401-2.592 6.167-4.983m-10.249.104c.754-1.528 2.712-2.39 4.446-1.94c1.792.463 2.707 2.154 1.976 3.799c-.744 1.683-2.883 2.58-4.695 1.994c-1.752-.566-2.493-2.295-1.727-3.853m2.715.578c-.563-.237-1.291.008-1.64.553c-.354.547-.189 1.201.371 1.456c.568.257 1.325.013 1.676-.55c.346-.568.163-1.217-.408-1.459m1.387-.578c-.216-.084-.486.018-.613.232c-.123.214-.054.458.163.547c.219.092.501-.012.628-.231c.123-.22.044-.466-.178-.548m5.694-11.514A5.83 5.83 0 0 1 21.5 4.72a5.84 5.84 0 0 1 1.22 5.704a.84.84 0 0 1-1.06.54a.844.844 0 0 1-.542-1.062a4.142 4.142 0 0 0-4.808-5.327a.845.845 0 0 1-.353-1.65m.626 2.926a2.836 2.836 0 0 1 3.29 3.648a.725.725 0 1 1-1.378-.45a1.38 1.38 0 0 0-.287-1.357a1.4 1.4 0 0 0-1.322-.426a.723.723 0 1 1-.303-1.415'
}

const quoteViewportRef = ref(null)
const lockedHeight = ref(0)
const qIndex = ref(0)
const quoteFading = ref(false)
const progressKey = ref(0)
const reducedMotion = ref(false)

const avgScore = computed(() => {
  const sum = profile.skills.reduce((acc, s) => acc + s.score, 0)
  return (sum / profile.skills.length).toFixed(1)
})

function lockQuoteHeight() {
  const vp = quoteViewportRef.value
  if (!vp || !vp.clientWidth) return
  const probe = document.createElement('p')
  probe.className = 'quote-text'
  probe.style.cssText = `position:fixed;left:-9999px;top:0;width:${vp.clientWidth}px;visibility:hidden;pointer-events:none;`
  document.body.appendChild(probe)
  let maxH = 0
  for (const q of profile.quotes) {
    probe.innerHTML = `<span class="quote-mark">“</span>${q}`
    maxH = Math.max(maxH, Math.ceil(probe.getBoundingClientRect().height))
  }
  probe.remove()
  lockedHeight.value = maxH
}

let quoteTimer = null
let fadeTimer = null

function stepQuote(animate) {
  const next = (qIndex.value + 1) % profile.quotes.length
  if (animate && !reducedMotion.value) {
    quoteFading.value = true
    if (fadeTimer) window.clearTimeout(fadeTimer)
    fadeTimer = window.setTimeout(() => {
      qIndex.value = next
      quoteFading.value = false
    }, 220)
  } else {
    qIndex.value = next
  }
  progressKey.value += 1
}

function startQuoteLoop() {
  if (reducedMotion.value) return
  if (quoteTimer) window.clearInterval(quoteTimer)
  quoteTimer = window.setInterval(() => stepQuote(true), 8000)
}

function nextQuote() {
  stepQuote(true)
  startQuoteLoop()
}

onMounted(() => {
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  lockQuoteHeight()
  startQuoteLoop()
  window.addEventListener('resize', lockQuoteHeight)
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(lockQuoteHeight)
  }
})

onBeforeUnmount(() => {
  if (quoteTimer) window.clearInterval(quoteTimer)
  if (fadeTimer) window.clearTimeout(fadeTimer)
  window.removeEventListener('resize', lockQuoteHeight)
})

defineExpose({ lockQuoteHeight })
</script>
