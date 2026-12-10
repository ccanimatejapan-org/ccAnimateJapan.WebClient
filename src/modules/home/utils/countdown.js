import { getTaipeiDateString } from '../../../shared/utils/date.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcDay(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

// 活動還剩幾天截止（用台灣日期算，不看裝置時區）：0＝今天截止。
// 已經過了、沒有截止時間或時間格式錯就回 null（卡片不顯示倒數）。
export function getDaysLeft(endTime, now = new Date()) {
  const endDay = getTaipeiDateString(endTime);
  const today = getTaipeiDateString(now);
  if (!endDay || !today) return null;

  const days = Math.round((toUtcDay(endDay) - toUtcDay(today)) / DAY_MS);
  return days >= 0 ? days : null;
}
