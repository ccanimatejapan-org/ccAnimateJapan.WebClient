import { onBeforeUnmount, ref, watch } from 'vue';
import { countUpValue } from '../utils/countUp';

// 數字從 0 跳到目標值（首頁活動快報、會員中心券數／點數、集點卡點數）。使用者要求減少動態、或環境沒有 requestAnimationFrame 時直接顯示目標值。
// source：getter 或 ref；目標值改變時重新從 0 跳。
export function useCountUp(source, duration = 700) {
  const display = ref(0);
  let frame = 0;

  const reduceMotion = typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function run(target) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;

    // 0 或負數（例如點數被扣成負的）不用跳，直接顯示原值
    const goal = Number(target);
    if (!(goal > 0)) {
      display.value = Number.isFinite(goal) ? Math.round(goal) : 0;
      return;
    }

    if (reduceMotion || typeof requestAnimationFrame !== 'function') {
      display.value = countUpValue(target, 1);
      return;
    }

    const start = performance.now();
    const tick = (now) => {
      const progress = (now - start) / duration;
      display.value = countUpValue(target, progress);
      frame = progress < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }

  watch(source, run, { immediate: true });
  onBeforeUnmount(() => {
    if (frame) cancelAnimationFrame(frame);
  });

  return display;
}
