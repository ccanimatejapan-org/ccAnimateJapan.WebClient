import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';
import { COUPON_STATUS } from './couponDisplay.js';

// 我的優惠券導覽（模擬練習）用的示範券：可使用兩張（一張快到期）、已使用一張、已過期一張，三個分頁都有東西可看。
// id 用負數，不會和真的券撞號；券名在語系檔 tour.demo.*。

const DAY_MS = 86400000;
const DEMO_ORDER_NO = 'CC-DEMO-0001';

export function buildDemoCoupons(t, now = new Date()) {
  const daysFromNow = (days) => new Date(now.getTime() + days * DAY_MS).toISOString();
  return [
    {
      id: -1,
      name: t('tour.demo.coupons.welcome'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 100,
      maxDiscount: null,
      minAmount: 500,
      status: COUPON_STATUS.USABLE,
      expiresAt: daysFromNow(5)
    },
    {
      id: -2,
      name: t('tour.demo.coupons.percent'),
      discountType: DISCOUNT_TYPE.PERCENT,
      value: 10,
      maxDiscount: 200,
      minAmount: 0,
      status: COUPON_STATUS.USABLE,
      expiresAt: daysFromNow(60)
    },
    {
      id: -3,
      name: t('tour.demo.coupons.points'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 50,
      maxDiscount: null,
      minAmount: 0,
      status: COUPON_STATUS.USED,
      // 示範訂單（導覽中亮起來的地方不能點，不會真的連過去）
      usedOrderId: -1,
      usedOrderNo: DEMO_ORDER_NO,
      expiresAt: daysFromNow(20)
    },
    {
      id: -4,
      name: t('tour.demo.coupons.expired'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 80,
      maxDiscount: null,
      minAmount: 800,
      status: COUPON_STATUS.EXPIRED,
      expiresAt: daysFromNow(-10)
    }
  ];
}
