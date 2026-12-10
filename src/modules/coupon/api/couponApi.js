import { httpClient } from '@/shared/api/httpClient';
import { unwrapApiResponse } from '@/shared/api/apiResponse';

// 我的優惠券。status 不帶＝全部（可使用 → 已使用 → 已過期，後端排好）；也可帶 usable / used / expired。
export async function getMyCoupons(status) {
  const params = status ? { status } : undefined;
  const response = await httpClient.get('/member/coupons', { params });
  return unwrapApiResponse(response, 'coupon.loadFailed');
}

// 結帳試算：這次勾選的活動 id，回每張券能折多少與最划算的組合（只是預覽，實際以建單結果為準）。
export async function getCouponOptions(activityIds) {
  const activities = (Array.isArray(activityIds) ? activityIds : []).join(',');
  const response = await httpClient.get('/checkout/coupon-options', { params: { activities } });
  return unwrapApiResponse(response, 'checkout.coupon.loadFailed');
}
