import { ROUTE_NAMES } from '../constants/routes.js';

// 結帳頁的邀請碼提醒，以及「去填寫 → 會員資料頁存好 → 回結帳頁」的往返。
// 會員資料頁網址只帶勾選的活動 id（?checkout=8,15）；要回哪一頁寫死是結帳頁，不接受網址給的任何位置。
export const CHECKOUT_RETURN_QUERY = 'checkout';

const ACTIVITY_IDS_PATTERN = /^\d+(,\d+)*$/;

// 還能填邀請碼（會員資料的 canEnterInviteCode）的人都提醒，不管有沒有記住的碼。只是提醒，不擋下單。
export function shouldRemindInviteCode(profile) {
  return profile?.canEnterInviteCode === true;
}

// 「去填寫」要去的地方。
export function buildProfileFromCheckout(activityIds) {
  return {
    name: ROUTE_NAMES.MEMBER_PROFILE,
    query: { [CHECKOUT_RETURN_QUERY]: activityIds.join(',') }
  };
}

// 會員資料存好後要回的結帳頁；不是從結帳來的（或參數不是活動 id 清單）回 null。
export function resolveCheckoutReturn(query) {
  const activities = query?.[CHECKOUT_RETURN_QUERY];
  if (typeof activities !== 'string' || !ACTIVITY_IDS_PATTERN.test(activities)) return null;
  return { name: ROUTE_NAMES.CHECKOUT, query: { activities } };
}
