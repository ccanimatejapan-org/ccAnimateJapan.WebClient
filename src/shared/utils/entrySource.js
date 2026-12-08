// 判斷這次進站是不是從 LINE 官方帳號來的（入口網址帶 from=oa）。
// 官方帳號的圖文選單、卡片按鈕都帶 from=oa；只有這種入口，下單 / 匯款回報後才用
// liff.sendMessages() 把卡片送回官方帳號（從朋友或群組轉貼的連結會送錯聊天室）。
//
// LIFF 從 liff.line.me/{id}/orders/1?from=oa 打開時，第一次落地的網址是
// endpoint?liff.state=%2Forders%2F1%3Ffrom%3Doa，liff.init() 之後才轉到真正的網址，
// 所以 from=oa 也要從 liff.state 裡找。
export const OFFICIAL_ACCOUNT_ENTRY = 'oa';

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function readFromParamInState(state) {
  if (typeof state !== 'string' || state === '') return null;

  let decoded = state;
  if (!decoded.includes('?') && decoded.includes('%')) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return null;
    }
  }

  const queryStart = decoded.indexOf('?');
  if (queryStart < 0) return null;

  const query = decoded.slice(queryStart + 1).split('#')[0];
  return new URLSearchParams(query).get('from');
}

// query：vue-router 的 to.query（值已經解碼一次）。
export function isOfficialAccountEntry(query) {
  if (!query || typeof query !== 'object') return false;
  if (firstValue(query.from) === OFFICIAL_ACCOUNT_ENTRY) return true;
  return readFromParamInState(firstValue(query['liff.state'])) === OFFICIAL_ACCOUNT_ENTRY;
}

// 網址帶 liff.state 代表 LIFF 還沒把頁面轉到真正的路徑，要先跑 liff.init()。
export function hasPendingLiffState(query) {
  if (!query || typeof query !== 'object') return false;
  const state = firstValue(query['liff.state']);
  return typeof state === 'string' && state !== '';
}
