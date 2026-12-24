import { clearPendingInvite, readPendingInvite } from '../../../shared/utils/pendingInvite.js';
import { isInviteCodeFormat, normalizeInviteCode } from './inviteCodeFormat.js';

// 會員資料頁的邀請碼欄位（1D，畫面 F9）。
// 後端 data.reason 與 inviteCodeClosedReason 的值，和 WebAPI `InviteRejectReasons.cs` 一致；文字在語系檔 member.invite.reason.*。
export const INVITE_REASON = Object.freeze({
  NOT_FOUND: 'notFound',
  OWN_CODE: 'ownCode',
  ALREADY_USED: 'alreadyUsed',
  DISABLED: 'disabled',
  TOO_MANY_ATTEMPTS: 'tooManyAttempts'
});

const KNOWN_REASONS = new Set(Object.values(INVITE_REASON));

export function canEnterInviteCode(profile) {
  return profile?.canEnterInviteCode === true;
}

// 打開會員資料頁時決定要不要帶入邀請連結記下的碼：
// 能填 → 回暫存的碼；alreadyUsed（下過單，取消的也算，或已被邀請過）→ 清掉暫存、回 ''；
// disabled（後台暫時關閉）→ 保留暫存、回 ''。
export function resolvePendingInvite(profile, now = Date.now()) {
  if (profile?.inviteCodeClosedReason === INVITE_REASON.ALREADY_USED) {
    clearPendingInvite();
    return '';
  }
  if (!canEnterInviteCode(profile)) return '';
  return readPendingInvite(now) || '';
}

// 存檔成功後要不要忘掉記住的邀請碼。offered ＝送出前邀請碼欄位有給顧客填（能填而且沒被收起來）。
// 帶了碼（已綁定），或欄位有出現卻沒帶碼（顧客清掉了，例如自己的碼、打錯或停用者的碼）都清掉，
// 否則會員資料頁會一直帶出那組碼；欄位沒出現（功能暫時關閉等）時保留。
export function forgetPendingInviteAfterSave(payload, { offered } = {}) {
  if (payload?.inviteCode || offered === true) clearPendingInvite();
}

// API 錯誤 → 邀請碼原因；不是邀請碼的錯誤回 null。429 一律算 tooManyAttempts。
export function getInviteRejectReason(error) {
  if (String(error?.apiStatus) === '429') return INVITE_REASON.TOO_MANY_ATTEMPTS;
  const reason = error?.data?.reason;
  return KNOWN_REASONS.has(reason) ? reason : null;
}

export function inviteReasonMessageKey(reason) {
  return `member.invite.reason.${KNOWN_REASONS.has(reason) ? reason : INVITE_REASON.NOT_FOUND}`;
}

// 輸入框現在的狀態要不要打 invite/check：有填、格式對才打（每分鐘只能 3 次）。
export function shouldCheckInviteCode(raw) {
  return isInviteCodeFormat(normalizeInviteCode(raw));
}

// 送出前把邀請碼放進 payload：能填而且有填才帶 inviteCode（只去頭尾空白）；其他情況一律不帶，
// 避免不能填的人帶到碼，整筆被 400 alreadyUsed 擋下。
export function withInviteCode(payload, { canEnter, code } = {}) {
  const result = { ...payload };
  delete result.inviteCode;
  const value = normalizeInviteCode(code);
  if (canEnter && value) result.inviteCode = value;
  return result;
}
