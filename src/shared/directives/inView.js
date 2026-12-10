// v-in-view：元素第一次捲進畫面時加上 data-inview 屬性（只加一次，之後不再觀察），給「捲到才播放」的動畫用。
// 掛上時先加 data-reveal，CSS 只在 [data-reveal]:not([data-inview]) 時藏起最終狀態，
// 所以指令沒跑（或瀏覽器不支援 IntersectionObserver、使用者要求減少動態）時，畫面直接是最終狀態。
// 用法：<div v-in-view> 或 v-in-view="{ threshold: 0.5 }"；在 <script setup> 裡 import { vInView } 就能用。
const observers = new WeakMap();

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function reveal(el) {
  el.setAttribute('data-inview', '');
}

function stop(el) {
  observers.get(el)?.disconnect();
  observers.delete(el);
}

export const vInView = {
  mounted(el, binding) {
    el.setAttribute('data-reveal', '');

    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion()) {
      reveal(el);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        reveal(el);
        stop(el);
      }
    }, { threshold: binding?.value?.threshold ?? 0.2 });

    observer.observe(el);
    observers.set(el, observer);
  },
  unmounted(el) {
    stop(el);
  }
};
