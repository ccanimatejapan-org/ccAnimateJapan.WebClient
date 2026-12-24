// 邀請頁「複製連結」「複製邀請碼」要複製的整段邀請訊息（1D，畫面 F8-1）。
// 文字放語系檔 member.invite.share.link / member.invite.share.code（{coupon}、{link}、{code} 佔位）：
//   連結版：歡迎詞／點連結加入、碼會自動帶入、還沒下過單的話儲存會員資料後馬上拿到「{coupon}」／{link}
//   邀請碼版：歡迎詞／第一筆訂單前在會員資料頁輸入我的邀請碼、儲存後馬上拿到「{coupon}」／邀請碼：{code}
// 規則：網址自己一行、放最後、後面不接任何字（聊天軟體才不會把網址切錯）；碼自己一行、顯示原樣；
// 邀請碼版不附網址、不附大小寫提醒（還不是好友的人進商城時 guard 會帶去加好友頁）。
export const INVITE_SHARE_MODE = Object.freeze({
  LINK: 'link',
  CODE: 'code'
});

// liffBaseUrl：liffClient.buildLiffUrl() 的結果（https://liff.line.me/{LIFF ID}）。
// 碼一律 encodeURIComponent（@ → %40、$ → %24）；沒有 LIFF ID 或沒有碼時回 null。
export function buildInviteLink(liffBaseUrl, code) {
  if (!liffBaseUrl || typeof code !== 'string' || code === '') return null;
  return `${liffBaseUrl}?invite=${encodeURIComponent(code)}`;
}

// 組不出來（連結版沒有連結、邀請碼版沒有碼）回 ''。
export function buildInviteShareText({ mode, code, link, couponName } = {}, t) {
  const coupon = couponName || '';
  if (mode === INVITE_SHARE_MODE.LINK) {
    if (!link) return '';
    return t('member.invite.share.link', { coupon, link }).trim();
  }
  if (!code) return '';
  return t('member.invite.share.code', { coupon, code }).trim();
}
