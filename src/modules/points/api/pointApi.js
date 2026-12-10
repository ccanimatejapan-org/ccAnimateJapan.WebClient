import { httpClient } from '@/shared/api/httpClient';
import { unwrapApiResponse } from '@/shared/api/apiResponse';

// 我的點數（1B）：餘額＋點數紀錄（新的在前）。回 { balance, page, pageSize, totalCount, items }。
export async function getMyPoints({ page = 1, pageSize = 20 } = {}) {
  const response = await httpClient.get('/member/points', { params: { page, pageSize } });
  return unwrapApiResponse(response, 'points.loadFailed');
}

// 兌換項目（1C）：只回上架中且券種啟用的規則，點數由小到大。
// 回 [{ id, points, couponTypeId, couponName, discountType, value, maxDiscount, minAmount, validDays }]。
export async function getRedemptionRules() {
  const response = await httpClient.get('/member/points/rules');
  const data = unwrapApiResponse(response, 'points.redeem.rulesFailed');
  return Array.isArray(data) ? data : [];
}

// 兌換（1C）：成功回 { memberCouponId, couponName, points, balance, expiresAt }。
// 點數不夠／項目已下架時後端回 409，ApiResponseError.data = { reason, shortfall?, balance? }（見 pointDisplay.getRedeemRejection）。
export async function redeemPoints(ruleId) {
  const response = await httpClient.post('/member/points/redeem', { ruleId });
  return unwrapApiResponse(response, 'points.redeem.failedMessage');
}
