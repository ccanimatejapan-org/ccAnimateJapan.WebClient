import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';
import { ORDER_STATUS } from '../../../shared/constants/orderStatus.js';
import { COUPON_STATUS } from '../../coupon/utils/couponDisplay.js';

// 情境練習（FlowPracticePage）用的示範資料。全部在前端組，不打後端；文字在語系檔 tutorial.demo.*，所以要文字的函式都收 t。
// 形狀和真的 API 回應一樣，才能直接餵給真的元件（ProductCard、CartItem、CheckoutCouponPicker、OrderCard、CouponTicket…）。
// 折扣在真的結帳是後端算（GET /checkout/coupon-options）；練習時用 calculateCouponDiscount 照同樣規則在前端估。

const DAY_MS = 86400000;

export const PRACTICE_ACTIVITY_ID = 1;
export const PRACTICE_PRODUCT_PRICE = 380;
export const PRACTICE_POINT_BALANCE = 6;

export const PRACTICE_DELIVERY = Object.freeze({
  STORE: 1,
  HOME: 2
});

function daysFrom(now, days) {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

// 活動狀態 1 ＝進行中（shared/utils/activityOrderable.js），商品卡的「加入購物車」才按得下去
export function buildPracticeActivity(t, now = new Date()) {
  return {
    id: PRACTICE_ACTIVITY_ID,
    name: t('tutorial.demo.activityName'),
    status: 1,
    isPreOrder: true,
    officialShippingStartTime: daysFrom(now, 30),
    officialShippingEndTime: daysFrom(now, 45)
  };
}

export function buildPracticeProduct(t, imageUrl) {
  return {
    id: 1,
    name: t('tutorial.demo.product.name'),
    productTypeName: t('tutorial.demo.product.type'),
    note: t('tutorial.demo.product.note'),
    price: PRACTICE_PRODUCT_PRICE,
    imageUrls: imageUrl ? [imageUrl] : [],
    isOutStock: false
  };
}

// 購物車裡的那一筆（cartMapper.mapServerCartItem 之後的形狀）
export function buildPracticeCartItem({ product, activity, quantity, note }) {
  return {
    id: 1,
    activityId: activity.id,
    activityName: activity.name,
    productId: product.id,
    productName: product.name,
    imageUrl: product.imageUrls[0] || '',
    price: product.price,
    quantity,
    note,
    activityIsPreOrder: activity.isPreOrder,
    officialShippingStartTime: activity.officialShippingStartTime,
    officialShippingEndTime: activity.officialShippingEndTime,
    activityOrderable: true
  };
}

export function buildPracticeDeliveryTypes(t) {
  return [
    { id: PRACTICE_DELIVERY.STORE, name: t('tutorial.demo.delivery.store') },
    { id: PRACTICE_DELIVERY.HOME, name: t('tutorial.demo.delivery.home') }
  ];
}

// 每種物流一筆常用收件資料（id 和物流 id 一樣，方便換物流時直接帶入）
export function buildPracticeAddresses(t, deliveryTypeId) {
  if (deliveryTypeId === PRACTICE_DELIVERY.HOME) {
    return [{ id: PRACTICE_DELIVERY.HOME, addressName: t('tutorial.demo.address.homeName'), address: t('tutorial.demo.address.home') }];
  }
  return [{ id: PRACTICE_DELIVERY.STORE, addressName: t('tutorial.demo.address.storeName'), address: t('tutorial.demo.address.store') }];
}

// 我的優惠券裡的示範券：一張「滿 NT$500 折 100」（買 1 個 NT$380 不夠門檻、買 2 個就能用），一張「9 折」無門檻。
export function buildPracticeCoupons(t, now = new Date()) {
  return [
    {
      id: 1,
      name: t('tutorial.demo.coupons.fixed'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 100,
      maxDiscount: null,
      minAmount: 500,
      status: COUPON_STATUS.USABLE,
      expiresAt: daysFrom(now, 20)
    },
    {
      id: 2,
      name: t('tutorial.demo.coupons.percent'),
      discountType: DISCOUNT_TYPE.PERCENT,
      value: 10,
      maxDiscount: 200,
      minAmount: 0,
      status: COUPON_STATUS.USABLE,
      expiresAt: daysFrom(now, 45)
    }
  ];
}

function toAmount(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

// 沒滿門檻回 0；固定金額最多折到小計；百分比無條件捨去、有上限就不超過上限。
export function calculateCouponDiscount(coupon, subtotal) {
  const amount = toAmount(subtotal);
  if (amount < toAmount(coupon?.minAmount)) return 0;
  if (Number(coupon?.discountType) === DISCOUNT_TYPE.FIXED_AMOUNT) return Math.min(toAmount(coupon.value), amount);

  const discount = Math.floor((amount * toAmount(coupon?.value)) / 100);
  const cap = toAmount(coupon?.maxDiscount);
  return cap > 0 ? Math.min(discount, cap) : discount;
}

// 組成 GET /checkout/coupon-options 的形狀（只有一個活動），給 CheckoutCouponPicker 和 couponPicker.js 用
export function buildPracticeCouponOptions(coupons, { activityId, activityName, subtotal }) {
  const amount = toAmount(subtotal);
  const options = {
    activities: [{ activityId, activityName, subtotal: amount }],
    coupons: (Array.isArray(coupons) ? coupons : []).map((coupon) => {
      const shortfall = Math.max(0, toAmount(coupon.minAmount) - amount);
      const discount = calculateCouponDiscount(coupon, amount);
      const eligible = shortfall === 0 && discount > 0;
      return {
        memberCouponId: coupon.id,
        name: coupon.name,
        discountType: coupon.discountType,
        value: coupon.value,
        maxDiscount: coupon.maxDiscount,
        minAmount: coupon.minAmount,
        expiresAt: coupon.expiresAt,
        usable: eligible,
        shortfall,
        bestActivityId: activityId,
        bestDiscount: eligible ? discount : 0,
        activities: [{ activityId, eligible, discount: eligible ? discount : 0, shortfall }]
      };
    }),
    best: null
  };

  const best = options.coupons
    .filter((coupon) => coupon.usable)
    .reduce((top, coupon) => (!top || coupon.bestDiscount > top.bestDiscount ? coupon : top), null);
  if (best) options.best = { memberCouponId: best.memberCouponId, activityId, discount: best.bestDiscount };
  return options;
}

// 集點卡的兌換項目（GET /member/points/rules 的形狀）：5 點換 50 元券（練習的 6 點夠換）、10 點換 120 元券（不夠）
export function buildPracticeRules(t) {
  return [
    {
      id: 1,
      points: 5,
      couponName: t('tutorial.demo.rules.small'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 50,
      maxDiscount: null,
      minAmount: 0,
      validDays: 60
    },
    {
      id: 2,
      points: 10,
      couponName: t('tutorial.demo.rules.large'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 120,
      maxDiscount: null,
      minAmount: 1000,
      validDays: 60
    }
  ];
}

// 兌換後放進我的優惠券的那張（到期日＝今天＋有效天數）
export function buildRedeemedCoupon(rule, now = new Date()) {
  return {
    id: 100 + Number(rule?.id || 0),
    name: rule?.couponName || '',
    discountType: rule?.discountType,
    value: rule?.value,
    maxDiscount: rule?.maxDiscount ?? null,
    minAmount: rule?.minAmount ?? 0,
    status: COUPON_STATUS.USABLE,
    expiresAt: daysFrom(now, Number(rule?.validDays) || 0)
  };
}

// 送出後的訂單（GET /orders 一筆的形狀）；grandTotal 已扣折扣，和真的訂單一樣
export function buildPracticeOrder({ activity, subtotal, discount = 0, couponName = null, now = new Date() }) {
  const amount = toAmount(subtotal);
  const off = Math.min(toAmount(discount), amount);
  return {
    id: 1,
    orderNo: 'CC-PRACTICE-0001',
    orderStatus: ORDER_STATUS.CUSTOMER_ORDERED,
    activityName: activity.name,
    createdAt: now.toISOString(),
    activityIsPreOrder: activity.isPreOrder,
    officialShippingStartTime: activity.officialShippingStartTime,
    officialShippingEndTime: activity.officialShippingEndTime,
    grandTotal: amount - off,
    discountAmount: off,
    couponName: off > 0 ? couponName : null,
    canReportBank: false
  };
}
