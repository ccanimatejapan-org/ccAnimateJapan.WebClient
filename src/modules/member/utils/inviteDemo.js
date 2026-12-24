import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';

// 邀請好友導覽（模擬練習）用的示範資料，格式同 GET /member/invite。
// 邀請碼是假的，但格式和真的一樣（10 碼、有大小寫數字和符號，通過 inviteCodeFormat 檢查）；好友名字已遮（如「王*明」），文字在語系檔 tour.demo.invite.*。

const DAY_MS = 86400000;

export const DEMO_INVITE_CODE = 'Gift-2468a';

export function buildDemoInvite(t, now = new Date()) {
  const daysAgo = (days) => new Date(now.getTime() - days * DAY_MS).toISOString();
  return {
    enabled: true,
    needsProfile: false,
    inviteCode: DEMO_INVITE_CODE,
    inviterCoupon: {
      name: t('tour.demo.invite.inviterCoupon'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 100,
      maxDiscount: null,
      minAmount: 500,
      validDays: 30
    },
    inviteeCoupon: {
      name: t('tour.demo.invite.inviteeCoupon'),
      discountType: DISCOUNT_TYPE.FIXED_AMOUNT,
      value: 50,
      maxDiscount: null,
      minAmount: 0,
      validDays: 30
    },
    invitedCount: 2,
    // 一位還沒付款、一位已發券，兩種標籤都看得到
    friends: [
      { name: t('tour.demo.invite.friend1'), invitedAt: daysAgo(2), rewarded: false },
      { name: t('tour.demo.invite.friend2'), invitedAt: daysAgo(12), rewarded: true }
    ]
  };
}
