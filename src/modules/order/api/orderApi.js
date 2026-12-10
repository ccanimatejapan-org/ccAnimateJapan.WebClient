import { httpClient } from '@/shared/api/httpClient';
import { unwrapApiResponse } from '@/shared/api/apiResponse';

export async function getOrders(params = {}) {
  const response = await httpClient.get('/orders', { params });
  return unwrapApiResponse(response, 'order.loadFailed');
}

export async function getOrderById(id) {
  const response = await httpClient.get(`/orders/${id}`);
  return unwrapApiResponse(response, 'order.notFound');
}

// 回填匯款帳號後五碼；成功回傳更新後的訂單。失敗時 ApiResponseError.apiStatus 是 '400' / '404' / '409'。
export async function reportBankLast5(id, bankLast5) {
  const response = await httpClient.put(`/orders/${id}/bank-report`, { bankLast5 });
  return unwrapApiResponse(response, 'order.bankReport.submitFailed');
}

// shipping.coupon：可選，{ memberCouponId, activityId }（一次結帳一張券，只折那個活動的訂單）；不用券為 null。
// 券被拒時整筆不建單：ApiResponseError.apiStatus '409'，error.data.reason 為 couponUnavailable / couponBelowMinAmount。
export async function createOrderFromCartItems(items, shipping = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('cart.toast.submitFailedMessage');
  }

  const checkoutItems = items.map((item) => ({
    cartItemId: Number(item?.id),
    quantity: Number(item?.quantity)
  }));

  if (checkoutItems.some((item) => !Number.isInteger(item.cartItemId) || item.cartItemId <= 0 || !Number.isInteger(item.quantity) || item.quantity <= 0)) {
    throw new Error('cart.toast.submitFailedMessage');
  }

  const payload = {
    items: checkoutItems,
    deliveryTypeId: shipping.deliveryTypeId ?? null,
    addressId: shipping.addressId ?? null,
    saveAddress: Boolean(shipping.saveAddress),
    addressName: shipping.addressName ?? null,
    address: shipping.address ?? null,
    recipientPhone: shipping.recipientPhone ?? null,
    coupon: shipping.coupon ?? null
  };

  const response = await httpClient.post('/orders', payload);
  return unwrapApiResponse(response, 'cart.toast.submitFailedMessage');
}
