import { httpClient } from '@/shared/api/httpClient';
import { unwrapApiResponse } from '@/shared/api/apiResponse';

export async function loginWithLiff(accessToken) {
  // accessToken comes from liff.getAccessToken(); the backend verifies it with LINE
  // and upserts the member, returning our own session token in `data.accessToken`.
  const response = await httpClient.post('/auth/line/login', { accessToken }, { skipAuthHandling: true, timeout: 30000 });
  return unwrapApiResponse(response, 'auth.loginFailed');
}

export async function devLogin() {
  // 僅本地開發使用：後端 Development-only 端點，用 DB 第一筆有效會員發真實 JWT，
  // 回傳格式與 /auth/line/login 相同（{ accessToken, expiresAt, user }）。正式環境回 404。
  const response = await httpClient.post('/auth/dev-login', null, { skipAuthHandling: true });
  return unwrapApiResponse(response, 'auth.loginFailed');
}

// 開站時確認手上的 session 仍可用：打一次需登入的端點（會員資料是單列查詢，最輕）。
// 黑名單會員的 token 會得到 HTTP 403 accountDisabled、會員不存在得到 HTTP 401，由呼叫端分類。
// skipAuthHandling：不讓 httpClient 自動續登或導頁，結果由 router guard 決定。
export async function checkAccount() {
  await httpClient.get('/member/profile', { skipAuthHandling: true, skipGlobalLoading: true });
}
