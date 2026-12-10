// 首頁 Banner 的手指滑動判斷（純函式，有測試）。
// 手機看不到左右箭頭，所以 Banner 要能直接用手指左右滑。

// 手指移動超過這個距離才判斷方向；之前都當作還沒決定（避免點一下手抖就被當成滑動）。
export const SWIPE_LOCK_DISTANCE = 8;
// 放開時滑超過 Banner 寬度的 18% 就換頁。
export const SWIPE_DISTANCE_RATIO = 0.18;
// 快速一甩：速度超過 0.45 px/ms、且至少移動 24px，距離短也換頁。
export const SWIPE_FLICK_SPEED = 0.45;
export const SWIPE_FLICK_MIN = 24;

// 判斷手勢方向：'x'＝左右滑 Banner、'y'＝上下捲頁面（交還給瀏覽器）、null＝移動太少還不能判斷。
export function detectSwipeAxis(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_LOCK_DISTANCE) return null;
  return Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
}

// 手指放開時要換到哪裡：1＝下一張（往左滑）、-1＝上一張（往右滑）、0＝彈回原位。
export function resolveSwipe({ dx, width, durationMs }) {
  if (!Number.isFinite(dx) || !(width > 0)) return 0;

  const distance = Math.abs(dx);
  const speed = durationMs > 0 ? distance / durationMs : 0;
  const farEnough = distance >= width * SWIPE_DISTANCE_RATIO;
  const flicked = distance >= SWIPE_FLICK_MIN && speed >= SWIPE_FLICK_SPEED;

  if (!farEnough && !flicked) return 0;
  return dx < 0 ? 1 : -1;
}
