import { readInviteParam } from './entrySource.js';

// 邀請連結帶來的碼先記在這裡（1D），等新朋友到會員資料頁時自動帶入。
// 用 localStorage 而不是 sessionStorage：還不是官方帳號好友的人會先被導去加好友頁，
// 加完通常是從官方帳號聊天室重新打開（新的 webview），sessionStorage 已經清空。
// 存 { code, savedAt }，超過 7 天就當作沒有並刪掉。storage 丟錯（無痕模式等）一律當作沒有。
// 清掉的時機（呼叫端決定）：帶碼存會員資料成功；邀請碼欄位有出現、顧客清掉後存檔成功；或會員資料頁回 inviteCodeClosedReason = 'alreadyUsed'。
// 'disabled'（後台暫時關閉）時保留，重新開啟後碼還在。
export const PENDING_INVITE_STORAGE_KEY = 'ccAnimateJapan.pendingInvite';
export const PENDING_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// 正確的碼是 10 碼；這裡只擋明顯不是邀請碼的長字串，格式留給會員資料頁檢查。
const MAX_CODE_LENGTH = 64;

function getStorage() {
  return globalThis.localStorage;
}

// 新的碼覆蓋舊的碼。存成功回 true。
export function savePendingInvite(code, now = Date.now()) {
  const value = typeof code === 'string' ? code.trim() : '';
  if (!value || value.length > MAX_CODE_LENGTH) return false;
  try {
    getStorage().setItem(PENDING_INVITE_STORAGE_KEY, JSON.stringify({ code: value, savedAt: now }));
    return true;
  } catch {
    return false;
  }
}

// 進站時（router guard 最前面）呼叫：網址或 liff.state 有 invite 就記下來。
export function rememberPendingInvite(query, now = Date.now()) {
  const code = readInviteParam(query);
  return code ? savePendingInvite(code, now) : false;
}

// 回暫存的碼；沒有、過期、內容壞掉都回 null（過期與壞掉的順便刪掉）。
export function readPendingInvite(now = Date.now()) {
  let raw;
  try {
    raw = getStorage().getItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  let entry = null;
  try {
    entry = JSON.parse(raw);
  } catch {
    entry = null;
  }

  const code = typeof entry?.code === 'string' ? entry.code : '';
  const savedAt = Number(entry?.savedAt);
  if (!code || !Number.isFinite(savedAt) || now - savedAt > PENDING_INVITE_TTL_MS) {
    clearPendingInvite();
    return null;
  }
  return code;
}

export function clearPendingInvite() {
  try {
    getStorage().removeItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    // 刪不掉就算了，7 天後讀的時候也會當作過期。
  }
}
