// v-focus-band：手機上代替滑鼠 hover 的「捲到哪張，哪張就亮起來」。
// 元素進到畫面正中間那一條帶狀區域（上下各扣 40%，只剩中間 20% 高）時加上 data-focus，離開就拿掉；
// CSS 用 @media (hover: none) 搭配 [data-focus]，套上和電腦版 hover 同一套樣式。
// 有滑鼠的裝置（電腦版本來就有 hover）、使用者要求減少動態、或不支援 IntersectionObserver 時完全不做事。
// 用法：<RouterLink v-focus-band ...>；在 <script setup> 裡 import { vFocusBand } 就能用。
export const FOCUS_BAND_MARGIN = '-40% 0px -40% 0px';

const observers = new WeakMap();

function matches(query) {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(query).matches;
}

function canUse() {
  return typeof IntersectionObserver !== 'undefined'
    && matches('(hover: none)')
    && !matches('(prefers-reduced-motion: reduce)');
}

export const vFocusBand = {
  mounted(el) {
    if (!canUse()) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          el.setAttribute('data-focus', '');
        } else {
          el.removeAttribute('data-focus');
        }
      });
    }, { rootMargin: FOCUS_BAND_MARGIN });

    observer.observe(el);
    observers.set(el, observer);
  },
  unmounted(el) {
    observers.get(el)?.disconnect();
    observers.delete(el);
  }
};
