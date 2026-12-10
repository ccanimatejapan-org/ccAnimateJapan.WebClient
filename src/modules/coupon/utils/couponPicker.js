// 結帳頁選券的純邏輯。options 是 GET /checkout/coupon-options 的回應：
//   { activities[]{activityId, activityName, subtotal},
//     coupons[]{memberCouponId, name, ..., usable, unusableReason, shortfall, bestActivityId, bestDiscount,
//               activities[]{activityId, eligible, discount, shortfall}},
//     best{memberCouponId, activityId, discount} | null }
// 選擇 selection 是 { memberCouponId, activityId }，不使用優惠券是 null。
// 能折多少、哪個活動最划算都由後端算；前端只決定「選了什麼」，送出時的實際折扣以建單結果為準。

function toId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function getCoupons(options) {
  return Array.isArray(options?.coupons) ? options.coupons.filter(Boolean) : [];
}

export function getOptionActivities(options) {
  return Array.isArray(options?.activities) ? options.activities.filter(Boolean) : [];
}

export function findCoupon(options, memberCouponId) {
  const id = toId(memberCouponId);
  if (id === null) return null;
  return getCoupons(options).find((coupon) => toId(coupon.memberCouponId) === id) || null;
}

export function getCouponActivity(coupon, activityId) {
  const id = toId(activityId);
  if (id === null || !Array.isArray(coupon?.activities)) return null;
  return coupon.activities.find((activity) => toId(activity?.activityId) === id) || null;
}

export function getEligibleActivities(coupon) {
  return Array.isArray(coupon?.activities) ? coupon.activities.filter((activity) => activity?.eligible === true) : [];
}

// 灰掉的券（沒滿門檻）不能選；後端說可用但沒有任何活動夠格的也當不能選。
export function isCouponSelectable(coupon) {
  return coupon?.usable === true && getEligibleActivities(coupon).length > 0;
}

export function isValidSelection(options, selection) {
  if (!selection) return false;
  const coupon = findCoupon(options, selection.memberCouponId);
  if (!isCouponSelectable(coupon)) return false;
  return getCouponActivity(coupon, selection.activityId)?.eligible === true;
}

// 券折最多的那個活動；後端給的 bestActivityId 不合格時退回第一個合格的活動。
export function getBestActivityId(coupon) {
  const best = getCouponActivity(coupon, coupon?.bestActivityId);
  if (best?.eligible === true) return toId(best.activityId);
  const first = getEligibleActivities(coupon)[0];
  return first ? toId(first.activityId) : null;
}

// 預設：後端算好的最划算組合；沒有可用的券時不使用。
export function getDefaultSelection(options) {
  const best = options?.best;
  if (best) {
    const selection = { memberCouponId: toId(best.memberCouponId), activityId: toId(best.activityId) };
    if (isValidSelection(options, selection)) return selection;
  }

  const firstSelectable = getCoupons(options).find(isCouponSelectable);
  if (!firstSelectable) return null;
  return { memberCouponId: toId(firstSelectable.memberCouponId), activityId: getBestActivityId(firstSelectable) };
}

// 點某張券：帶入那張券最划算的活動。點不能用的券不改變選擇；memberCouponId 為 null ＝ 不使用。
export function selectCoupon(options, current, memberCouponId) {
  if (memberCouponId === null || memberCouponId === undefined) return null;

  const coupon = findCoupon(options, memberCouponId);
  if (!isCouponSelectable(coupon)) return current ?? null;
  if (current && toId(current.memberCouponId) === toId(coupon.memberCouponId) && isValidSelection(options, current)) {
    return current;
  }
  return { memberCouponId: toId(coupon.memberCouponId), activityId: getBestActivityId(coupon) };
}

// 改用在哪個活動：那個活動不夠格就不改。
export function selectActivity(options, current, activityId) {
  if (!current) return current ?? null;
  const next = { memberCouponId: toId(current.memberCouponId), activityId: toId(activityId) };
  return isValidSelection(options, next) ? next : current;
}

// 重新拿到 coupon-options 之後（例如送出時券被拒）：顧客自己選了「不使用」就維持不使用；
// 原本的選擇還有效就保留；否則改回預設的最划算組合。
export function reconcileSelection(options, previous, { choseNone = false } = {}) {
  if (choseNone) return null;
  if (isValidSelection(options, previous)) {
    return { memberCouponId: toId(previous.memberCouponId), activityId: toId(previous.activityId) };
  }
  return getDefaultSelection(options);
}

// 目前選擇的預估折扣（沒選或無效為 0）。
export function getSelectionDiscount(options, selection) {
  if (!isValidSelection(options, selection)) return 0;
  const coupon = findCoupon(options, selection.memberCouponId);
  const discount = Number(getCouponActivity(coupon, selection.activityId)?.discount);
  return Number.isFinite(discount) && discount > 0 ? discount : 0;
}

// 只勾一個活動時不用問「用在哪個活動」。
export function shouldShowActivityPicker(options) {
  return getOptionActivities(options).length > 1;
}

// POST /orders 的 coupon 欄位：沒選、選擇無效或活動不在這次結帳裡都不帶（null）。
export function buildCouponRequest(options, selection, checkoutActivityIds = []) {
  if (!isValidSelection(options, selection)) return null;
  const activityId = toId(selection.activityId);
  const inCheckout = checkoutActivityIds.map(toId).includes(activityId);
  return inCheckout ? { memberCouponId: toId(selection.memberCouponId), activityId } : null;
}
