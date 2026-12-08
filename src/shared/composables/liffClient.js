import liff from '@line/liff';
import { isOfficialAccountEntry, OFFICIAL_ACCOUNT_ENTRY } from '@/shared/utils/entrySource';

const LIFF_ID = import.meta.env.VITE_LIFF_ID;

let initPromise = null;

// True only when a LIFF ID is configured. Without an ID the app should degrade
// gracefully (back to the login page), not crash.
export function isLiffConfigured() {
  return Boolean(LIFF_ID);
}

// Idempotent: the router guard runs on every navigation, so liff.init() must run
// at most once. On failure we clear the cache so a manual retry can re-init.
export function ensureLiffReady() {
  if (!initPromise) {
    initPromise = liff.init({ liffId: LIFF_ID }).catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export function isInClient() {
  return liff.isInClient();
}

export function isLoggedIn() {
  return liff.isLoggedIn();
}

// External browser only: redirects to LINE login and returns to redirectUri.
// Inside the LINE in-app browser this is unnecessary — liff.init() logs in already.
export function login(redirectUri) {
  liff.login({ redirectUri });
}

// Requires the LINE Official Account to be linked to the same LINE Login channel
// as this LIFF app, otherwise the SDK rejects.
export async function getFriendFlag() {
  const { friendFlag } = await liff.getFriendship();
  return friendFlag;
}

export function getAccessToken() {
  return liff.getAccessToken();
}

// liff.line.me/{LIFF ID}/{path} 的網址：在 LINE 裡點會直接用 LIFF 打開對應頁面。
// 沒設定 LIFF ID 時回 null。
export function buildLiffUrl(path = '') {
  if (!LIFF_ID) return null;
  const normalized = String(path).replace(/^\/+/, '');
  return `https://liff.line.me/${LIFF_ID}${normalized ? `/${normalized}` : ''}`;
}

const ENTRY_SOURCE_STORAGE_KEY = 'ccAnimateJapan.entryFromOfficialAccount';

// 進站那一刻記住「是從官方帳號來的」：之後在站內逛、結帳時網址上已經沒有 from=oa。
// 只會記上去、不會清掉（同一個分頁的這次瀏覽都算）。storage 不能用時當作沒記到。
export function rememberEntrySource(query) {
  if (!isOfficialAccountEntry(query)) return;
  try {
    sessionStorage.setItem(ENTRY_SOURCE_STORAGE_KEY, OFFICIAL_ACCOUNT_ENTRY);
  } catch {
    // 無痕模式等情況 storage 會丟錯；只是不送卡片，不影響購物。
  }
}

function isEnteredFromOfficialAccount() {
  try {
    return sessionStorage.getItem(ENTRY_SOURCE_STORAGE_KEY) === OFFICIAL_ACCOUNT_ENTRY;
  } catch {
    return false;
  }
}

// 三個條件都成立才可以送訊息到官方帳號：
// 1. 從官方帳號進站（from=oa）；2. 在 LINE 一對一聊天室裡開（utou）——
// sendMessages 會送到打開 LIFF 的那個聊天室，朋友或群組裡開會送錯地方；
// 3. sendMessages 可用（外部瀏覽器、顧客沒同意 chat_message.write 都不行）。
// 呼叫前要先 liff.init()。
export function canMessageOfficialAccount() {
  if (!isEnteredFromOfficialAccount()) return false;
  try {
    return liff.getContext()?.type === 'utou' && liff.isApiAvailable('sendMessages');
  } catch {
    return false;
  }
}

// 用顧客身分把訊息送到官方帳號聊天室（下單通知、匯款回報共用）。
// 只是通知：不能送就回 false，失敗只記 log、不丟錯，呼叫端不要 await 它擋流程。
export async function sendToOfficialAccount(messages) {
  if (!isLiffConfigured() || !Array.isArray(messages) || messages.length === 0) return false;
  try {
    await ensureLiffReady();
    if (!canMessageOfficialAccount()) return false;
    await liff.sendMessages(messages);
    return true;
  } catch (error) {
    console.warn('[liff] sendMessages failed', error);
    return false;
  }
}
