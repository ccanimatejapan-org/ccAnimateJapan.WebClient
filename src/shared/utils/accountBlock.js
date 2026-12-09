import { ROUTE_NAMES } from '../constants/routes.js';

// 黑名單（後台「加入黑名單」＝ members.isDelete = true）在前端的共用判斷。
// 後端用同一個訊息回兩種形狀：
// - LINE 登入：HTTP 200 + { status: '403', message: 'accountDisabled' }（unwrapApiResponse 會丟 ApiResponseError）
// - 帶舊 token 打需登入端點：HTTP 403 + 同樣的 body（axios error，body 在 error.response.data）
// 改訊息要同步後端 WebAPI 的 AuthMessages.AccountDisabled。
export const ACCOUNT_DISABLED_MESSAGE = 'accountDisabled';

// 這台裝置是否已被判定為黑名單。router guard 以它為準，所以重新整理、改網址、重新登入都停在黑名單頁；
// 黑名單頁每次打開都會向伺服器重新確認，後台解除後才清掉。
export const ACCOUNT_BLOCKED_STORAGE_KEY = 'ccAnimateJapan.auth.blocked';

export function isAccountDisabledError(error) {
  return (
    error?.message === ACCOUNT_DISABLED_MESSAGE ||
    error?.response?.data?.message === ACCOUNT_DISABLED_MESSAGE
  );
}

// 開站時確認帳號狀態（打一次需登入端點）的結果。
export const ACCOUNT_CHECK = Object.freeze({
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  // token 對應的會員已不存在：丟掉 session，改走一般登入流程。
  SIGNED_OUT: 'signedOut',
  // 網路錯誤、逾時、500：不確定，照常放行，不因暫時性失敗擋住正常會員。
  UNKNOWN: 'unknown'
});

export function classifyAccountCheckError(error) {
  if (isAccountDisabledError(error)) return ACCOUNT_CHECK.BLOCKED;
  if (error?.response?.status === 401) return ACCOUNT_CHECK.SIGNED_OUT;
  return ACCOUNT_CHECK.UNKNOWN;
}

// router guard 的第一道判斷。回傳導頁結果；回 null 代表照一般流程繼續。
// 黑名單訪客連公開說明頁（購買須知、隱私權、條款、使用指南）也一律導回黑名單頁。
export function resolveBlockedNavigation({ isBlocked, toName }) {
  if (isBlocked) {
    return toName === ROUTE_NAMES.ACCOUNT_BLOCKED ? true : { name: ROUTE_NAMES.ACCOUNT_BLOCKED };
  }
  if (toName === ROUTE_NAMES.ACCOUNT_BLOCKED) {
    return { name: ROUTE_NAMES.HOME };
  }
  return null;
}
