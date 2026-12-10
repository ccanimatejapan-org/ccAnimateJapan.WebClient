// data：失敗時後端放在 envelope 的附加資料（例如結帳套券被拒的 {reason, shortfall, minAmount}），沒有時為 null。
export class ApiResponseError extends Error {
  constructor(message, apiStatus, data = null) {
    super(message);
    this.name = 'ApiResponseError';
    this.apiStatus = apiStatus;
    this.data = data ?? null;
  }
}

export function unwrapApiResponse(response, fallbackMessage = 'Request failed') {
  if (!response || typeof response !== 'object' || !('status' in response)) {
    return response;
  }

  if (response.status !== '200') {
    throw new ApiResponseError(response.message || fallbackMessage, response.status, response.data);
  }

  return response.data;
}
