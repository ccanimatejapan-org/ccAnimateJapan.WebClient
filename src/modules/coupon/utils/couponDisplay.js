import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';
import { getTaipeiDateString } from '../../../shared/utils/date.js';

// 券在前台畫面上的文字。字串放在語系檔的 coupon.*，這裡只負責挑 key 與算參數，所以每個函式都收 t。
// 中文版和 AdminAPI `CouponDisplayText.cs`、AdminClient `couponDisplay.js` 用同一組說法：
//   折扣：「折 NT$100」「95 折」「95 折，最多折 NT$200」（折數＝100 − value：整十「9 折」、個位數「0.5 折」）
//   使用條件：「無門檻」「滿 NT$1,000 可用」
//   沒滿門檻：「未達門檻：還差 NT$520（滿 NT$3,000 可用）」
// 金額一律寫 NT$（和後台、LINE 卡片一致）；日期用台灣時區算（shared/utils/date.js 的 getTaipeiDateString），
// 後端的到期日是台灣日期 23:59:59。

// 剩幾天以內才在券上寫「剩 N 天」。
export const EXPIRY_SOON_DAYS = 14;

export const COUPON_STATUS = Object.freeze({
  USABLE: 'usable',
  USED: 'used',
  EXPIRED: 'expired'
});

export const COUPON_STATUS_LIST = Object.freeze([COUPON_STATUS.USABLE, COUPON_STATUS.USED, COUPON_STATUS.EXPIRED]);

const moneyFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatCouponMoney(amount) {
  const value = Number(amount);
  return `NT$${moneyFormatter.format(Number.isFinite(value) ? value : 0)}`;
}

// value 是「折掉的百分比」（1–99 的整數）：5 → '95'（95 折）、10 → '9'（9 折）、95 → '0.5'（0.5 折）。
export function formatPercentRate(value) {
  const pay = 100 - Number(value);
  if (pay % 10 === 0) return String(pay / 10);
  return pay < 10 ? `0.${pay}` : String(pay);
}

export function isFixedAmount(coupon) {
  return Number(coupon?.discountType) === DISCOUNT_TYPE.FIXED_AMOUNT;
}

export function formatCouponDiscount(coupon, t) {
  if (isFixedAmount(coupon)) {
    return t('coupon.discount.fixed', { amount: formatCouponMoney(coupon.value) });
  }

  const params = { rate: formatPercentRate(coupon?.value), percent: Number(coupon?.value) };
  if (Number(coupon?.maxDiscount) > 0) {
    return t('coupon.discount.percentCapped', { ...params, max: formatCouponMoney(coupon.maxDiscount) });
  }
  return t('coupon.discount.percent', params);
}

export function formatCouponCondition(minAmount, t) {
  return Number(minAmount) > 0
    ? t('coupon.condition.minAmount', { amount: formatCouponMoney(minAmount) })
    : t('coupon.condition.none');
}

// 「未達門檻：還差 NT$520（滿 NT$3,000 可用）」
export function formatShortfall({ shortfall, minAmount } = {}, t) {
  return t('coupon.belowMinAmount', {
    shortfall: formatCouponMoney(shortfall),
    min: formatCouponMoney(minAmount)
  });
}

// 券面左邊的大字：固定金額「$100」、百分比「5%」。
export function formatCouponStub(coupon) {
  if (isFixedAmount(coupon)) return `$${moneyFormatter.format(Number(coupon?.value) || 0)}`;
  return `${Number(coupon?.value) || 0}%`;
}

// 時間點 → 台灣日期 '2027/02/07'。
export function formatTaiwanDate(value) {
  const dateString = getTaipeiDateString(value);
  return dateString ? dateString.replaceAll('-', '/') : '';
}

function dayNumber(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
}

// 台灣今天到到期日還有幾天（到期日當天＝0）；日期無效回 null。
export function daysUntilExpiry(expiresAt, now = new Date()) {
  const expiry = getTaipeiDateString(expiresAt);
  const today = getTaipeiDateString(now);
  if (!expiry || !today) return null;
  return dayNumber(expiry) - dayNumber(today);
}

// 「2026/12/20 到期」，快到期再補「．剩 11 天」／「．今天到期」。
export function formatCouponExpiry(expiresAt, t, now = new Date()) {
  const date = formatTaiwanDate(expiresAt);
  if (!date) return '';

  const text = t('coupon.expiresOn', { date });
  const days = daysUntilExpiry(expiresAt, now);
  if (days === null || days < 0 || days > EXPIRY_SOON_DAYS) return text;
  return `${text}${t('coupon.separator')}${days === 0 ? t('coupon.expiresToday') : t('coupon.daysLeft', { days })}`;
}

export function countCouponsByStatus(coupons) {
  const counts = Object.fromEntries(COUPON_STATUS_LIST.map((status) => [status, 0]));
  for (const coupon of Array.isArray(coupons) ? coupons : []) {
    if (coupon && coupon.status in counts) counts[coupon.status] += 1;
  }
  return counts;
}
