import { formatCouponMoney } from '../../coupon/utils/couponDisplay.js';

// 送出訂單時和優惠券有關的訊息。
// - 整筆不建單：POST /orders 回 409 且 data.reason 是下面兩個值（一般購物車衝突也是 409，但 data 為 null）。
// - 部分失敗：套券的活動沒成立時，那筆 failure 帶 couponReturned=true、couponName，券沒有用掉。

export const COUPON_REJECT_REASON = Object.freeze({
  UNAVAILABLE: 'couponUnavailable',
  BELOW_MIN_AMOUNT: 'couponBelowMinAmount'
});

const REJECT_REASONS = new Set(Object.values(COUPON_REJECT_REASON));

// 是不是「券被拒、整筆不建單」；是的話回 { reason, shortfall, minAmount }，不是回 null。
export function getCouponRejection(error) {
  if (error?.apiStatus !== '409') return null;
  const reason = error?.data?.reason;
  if (!REJECT_REASONS.has(reason)) return null;
  return {
    reason,
    shortfall: Number(error.data.shortfall) || 0,
    minAmount: Number(error.data.minAmount) || 0
  };
}

export function formatCouponRejection(rejection, t) {
  if (rejection?.reason === COUPON_REJECT_REASON.BELOW_MIN_AMOUNT && rejection.shortfall > 0) {
    return t('checkout.coupon.belowMinAmount', { shortfall: formatCouponMoney(rejection.shortfall) });
  }
  return t('checkout.coupon.unavailable');
}

// 「活動「A、B」未能建立訂單，已保留在購物車。優惠券「95 折券」沒有用掉，下次結帳還能用」
export function buildPartialFailureMessage(failures, t) {
  const list = Array.isArray(failures) ? failures.filter(Boolean) : [];
  const names = list.map((failure) => failure.activityName || failure.activityId || t('activity.unnamed')).join('、');
  const sentences = [t('checkout.partialFailureMessage', { names })];

  for (const failure of list) {
    if (failure.couponReturned !== true) continue;
    const name = String(failure.couponName ?? '').trim();
    sentences.push(name ? t('checkout.coupon.returned', { name }) : t('checkout.coupon.returnedUnnamed'));
  }

  return sentences.join(t('checkout.sentenceJoiner'));
}
