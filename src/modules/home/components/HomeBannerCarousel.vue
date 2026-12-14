<template>
  <section
    v-if="banners.length"
    class="home-banner"
    :class="{ 'home-banner--paused': paused }"
    data-tour-keep-motion
    :aria-label="t('home.bannerAriaLabel')"
  >
    <div
      ref="viewport"
      class="home-banner__viewport"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
    >
      <div
        class="home-banner__track"
        :class="{ 'home-banner__track--dragging': dragging }"
        :style="trackStyle"
      >
        <div
          v-for="(banner, index) in banners"
          :key="index"
          class="home-banner__slide"
        >
          <img :src="banner.image" :alt="t(banner.altKey)" draggable="false" />
        </div>
      </div>
      <button
        v-if="banners.length > 1"
        type="button"
        class="home-banner__arrow home-banner__arrow--prev"
        :aria-label="t('home.bannerPrev')"
        @click="prev"
      >
        <span aria-hidden="true">‹</span>
      </button>
      <button
        v-if="banners.length > 1"
        type="button"
        class="home-banner__arrow home-banner__arrow--next"
        :aria-label="t('home.bannerNext')"
        @click="next"
      >
        <span aria-hidden="true">›</span>
      </button>
    </div>

    <div v-if="banners.length > 1" class="home-banner__dots">
      <button
        v-for="(banner, index) in banners"
        :key="index"
        type="button"
        class="home-banner__dot"
        :class="{ 'home-banner__dot--active': index === current }"
        :aria-label="t('home.bannerSlideAriaLabel', { num: index + 1 })"
        @click="go(index)"
      />
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { isPageTourActive } from '@/shared/composables/pageTourState';
import { homeBanners } from '../config/homeBanners';
import { detectSwipeAxis, resolveSwipe } from '../utils/swipe';

// 自動換頁間隔，要和 home-banner.scss 圓點計時條的 5s 一致
const AUTOPLAY_MS = 5000;

const { t } = useI18n();
const banners = homeBanners;
const current = ref(0);
const viewport = ref(null);
// 手指拖曳中：Banner 跟著手指移動 dragX px，計時暫停（圓點計時條也一起停）
const dragging = ref(false);
const dragX = ref(0);
const paused = ref(false);

let timer = 0;
let cycleStart = 0;
let remaining = AUTOPLAY_MS;
let gesture = null;

const trackStyle = computed(() => ({
  transform: dragX.value
    ? `translateX(calc(${current.value * -100}% + ${dragX.value}px))`
    : `translateX(-${current.value * 100}%)`
}));

function go(index) {
  // 點目前這張不重算計時：圓點上的計時條（CSS 5 秒）才會和自動換頁同步
  if (index === current.value) return;
  current.value = index;
  startTimer();
}

function next() {
  current.value = (current.value + 1) % banners.length;
  startTimer();
}

function prev() {
  current.value = (current.value - 1 + banners.length) % banners.length;
  startTimer();
}

function startTimer(delay = AUTOPLAY_MS) {
  window.clearTimeout(timer);
  paused.value = false;
  if (banners.length < 2) return;
  remaining = delay;
  cycleStart = Date.now();
  timer = window.setTimeout(next, delay);
}

// 暫停時記住這一輪還剩多久；彈回原位時從剩下的時間繼續，和暫停住的計時條對得上
function pauseTimer() {
  window.clearTimeout(timer);
  remaining = Math.max(0, remaining - (Date.now() - cycleStart));
  paused.value = true;
}

function onPointerDown(event) {
  if (banners.length < 2 || event.button > 0 || event.target.closest('button')) return;
  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    time: Date.now(),
    width: viewport.value?.clientWidth || 0
  };
}

function onPointerMove(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const dx = event.clientX - gesture.x;

  if (!dragging.value) {
    const axis = detectSwipeAxis(dx, event.clientY - gesture.y);
    if (axis === 'y') {
      // 上下捲頁面，不是在滑 Banner
      gesture = null;
      return;
    }
    if (axis !== 'x') return;
    dragging.value = true;
    viewport.value?.setPointerCapture?.(event.pointerId);
    pauseTimer();
  }

  // 第一張再往右、最後一張再往左：拉起來會變重（只跟 1/3），提示到底了
  const last = banners.length - 1;
  const atEdge = (current.value === 0 && dx > 0) || (current.value === last && dx < 0);
  dragX.value = atEdge ? dx / 3 : dx;
}

function finishGesture(event, allowChange) {
  if (!gesture || event.pointerId !== gesture.id) return;
  const step = allowChange && dragging.value
    ? resolveSwipe({ dx: event.clientX - gesture.x, width: gesture.width, durationMs: Date.now() - gesture.time })
    : 0;
  const wasDragging = dragging.value;
  gesture = null;
  if (!wasDragging) return;

  dragging.value = false;
  dragX.value = 0;
  if (step > 0) next();
  else if (step < 0) prev();
  else startTimer(remaining);
}

function onPointerUp(event) {
  finishGesture(event, true);
}

function onPointerCancel(event) {
  finishGesture(event, false);
}

onMounted(() => {
  startTimer();
});

// 導覽教學進行中不自動換頁：和手指按住一樣暫停（計時條也停住），導覽結束從剩下的時間接著跑。
// Banner 有 data-tour-keep-motion，所以全站「導覽時停動畫」不會把計時條直接跑完，兩邊才對得上。
watch(isPageTourActive, (active) => {
  if (active) pauseTimer();
  else if (!dragging.value) startTimer(remaining);
});

onBeforeUnmount(() => {
  window.clearTimeout(timer);
});
</script>

<style scoped lang="scss">
@use '../styles/home-banner';
</style>
