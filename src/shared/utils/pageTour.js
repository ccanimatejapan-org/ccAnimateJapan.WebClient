import { TOUR_REPLAY_QUERY } from '../constants/tour.js';
import { getStorageItem, setStorageItem } from './storage.js';

// 導覽教學（usePageTour）的純函式：記錄看過哪些導覽、把步驟定義對應到畫面上的元素。

// localStorage 存 { [導覽 id]: 看過的版本 }。導覽內容大改時把版本 +1，大家會再看到一次。
export const TOUR_STORAGE_KEY = 'ccAnimateJapan.tours';

// localStorage 不能用（無痕模式、被擋）時，至少這次開著網頁的期間只自動播一次
const memorySeen = new Map();

function readSeenTours() {
  const value = getStorageItem(TOUR_STORAGE_KEY, {});
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function hasSeenTour(id, version = 1) {
  const stored = Number(readSeenTours()[id]);
  if (Number.isFinite(stored) && stored >= version) return true;
  return (memorySeen.get(id) ?? 0) >= version;
}

export function markTourSeen(id, version = 1) {
  memorySeen.set(id, version);
  return setStorageItem(TOUR_STORAGE_KEY, { ...readSeenTours(), [id]: version });
}

// 測試用：清掉記憶體裡的紀錄
export function resetTourMemory() {
  memorySeen.clear();
}

// 網址有沒有帶 ?tour=…（使用說明頁「功能操作教學」連過來的，要重播導覽）。值是什麼都算（vue-router 把只有 ?tour 當成 null）。
export function isTourReplayRequested(query) {
  return Boolean(query) && query[TOUR_REPLAY_QUERY] !== undefined;
}

// 拿掉 ?tour= 之後的 query（其他參數照留），重播一次後換掉網址，重新整理才不會又播
export function withoutTourReplayQuery(query) {
  if (!query || typeof query !== 'object') return {};
  const { [TOUR_REPLAY_QUERY]: _omitted, ...rest } = query;
  return rest;
}

// 步驟定義：{ target?, title, description, side?, align? }
// - 沒有 target：畫面正中間的說明（例如歡迎詞）。
// - target 可以是一個 selector 或一組 selector，依序找第一個「找得到、畫面上看得到」的元素。
// - 全部找不到（例如購物車沒有已結束的活動、作品區塊沒資料）就拿掉這一步，不要指到空白處。
// findElement(selector) 由呼叫端提供，找不到或看不到時回傳 null。
export function resolveTourSteps(steps, findElement) {
  if (!Array.isArray(steps)) return [];

  return steps.flatMap((step) => {
    if (!step) return [];
    const { target, ...popover } = step;
    if (!target) return [{ popover }];

    const selectors = Array.isArray(target) ? target : [target];
    for (const selector of selectors) {
      const element = findElement(selector);
      if (element) return [{ element, popover }];
    }
    return [];
  });
}
