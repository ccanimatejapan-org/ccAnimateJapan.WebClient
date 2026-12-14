import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';
import { POINT_LEDGER_REASON } from '../../../shared/constants/pointLedger.js';

// 集點卡導覽（模擬練習）用的示範點數：6 點（夠換 5 點的券、差 4 點換 10 點的券），
// 紀錄：三個活動各得 1 點（一個活動 1 點）＋一筆點數調整 3 點，加起來剛好是 6 點。id 用負數；名稱在語系檔 tour.demo.*。

const DAY_MS = 86400000;

export const DEMO_POINT_BALANCE = 6;

export function buildDemoPointCard(t, now = new Date()) {
  const daysAgo = (days) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const smallRuleName = t('tour.demo.points.smallRule');
  return {
    balance: DEMO_POINT_BALANCE,
    rules: [
      {
        id: -1,
        points: 5,
        couponName: smallRuleName,
        discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
        value: 50,
        maxDiscount: null,
        minAmount: 0,
        validDays: 60
      },
      {
        id: -2,
        points: 10,
        couponName: t('tour.demo.points.largeRule'),
        discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
        value: 120,
        maxDiscount: null,
        minAmount: 1000,
        validDays: 60
      }
    ],
    items: [
      { id: -1, reason: POINT_LEDGER_REASON.ACTIVITY_ISSUED, delta: 1, activityName: t('tour.demo.activityName'), createdAt: daysAgo(3) },
      { id: -2, reason: POINT_LEDGER_REASON.ACTIVITY_ISSUED, delta: 1, activityName: t('tour.demo.activityName2'), createdAt: daysAgo(15) },
      { id: -3, reason: POINT_LEDGER_REASON.ACTIVITY_ISSUED, delta: 1, activityName: t('tour.demo.activityName3'), createdAt: daysAgo(32) },
      { id: -4, reason: POINT_LEDGER_REASON.ADMIN_ADJUSTED, delta: 3, createdAt: daysAgo(60) }
    ]
  };
}
