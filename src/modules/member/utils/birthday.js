import { getTaipeiDateString } from '../../../shared/utils/date.js';

// 會員生日：選填、填過就鎖（後端 PUT /member/profile 的規則，見 WebAPI docs/API.md）。
// 格式 yyyy-MM-dd，介於 1900-01-01 與台灣今天之間；這裡是送出前的同一套檢查，後端仍會再驗。
export const MIN_BIRTHDAY = '1900-01-01';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// 'yyyy-MM-dd' 是不是真的存在的日期（2 月 30 日不算）。
export function isRealDate(value) {
  const match = DATE_PATTERN.exec(String(value ?? ''));
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getMaxBirthday(now = new Date()) {
  return getTaipeiDateString(now);
}

// 空白＝不填（合法）；有填就要是真的日期且在範圍內。
export function isValidBirthday(value, now = new Date()) {
  const text = String(value ?? '').trim();
  if (!text) return true;
  return isRealDate(text) && text >= MIN_BIRTHDAY && text <= getMaxBirthday(now);
}

// 送出用的 birthday 欄位：已鎖定就不送（undefined，後端不動生日）；空白送 null。
export function toBirthdayPayload(value, locked) {
  if (locked) return undefined;
  const text = String(value ?? '').trim();
  return text || null;
}
