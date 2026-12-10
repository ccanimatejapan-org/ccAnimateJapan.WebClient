// 邀請碼格式（1D）。和 WebAPI `Application/Invites/InviteCodeRules.cs`、DB 的 ck_members_inviteCode 同一組規則：
// 10 碼；大寫去掉 I O、小寫去掉 l o、數字 2–9、符號只用 @ $ -；四種都至少一個；分大小寫。
// 會員資料頁格式對了才打 GET /member/invite/check（每分鐘只能 3 次），後端規則改了這裡要一起改。
export const INVITE_CODE_LENGTH = 10;

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '@$-';

// 和後端一樣只去頭尾空白、不改大小寫；空白回 ''。
export function normalizeInviteCode(raw) {
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isInviteCodeFormat(code) {
  if (typeof code !== 'string' || code.length !== INVITE_CODE_LENGTH) return false;

  let upper = false;
  let lower = false;
  let digit = false;
  let symbol = false;
  for (const char of code) {
    if (UPPER.includes(char)) upper = true;
    else if (LOWER.includes(char)) lower = true;
    else if (DIGITS.includes(char)) digit = true;
    else if (SYMBOLS.includes(char)) symbol = true;
    else return false;
  }
  return upper && lower && digit && symbol;
}
