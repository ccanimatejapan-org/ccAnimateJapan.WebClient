import { mapCartGroups } from './cartMapper.js';
import { pickGroups, selectableActivityIds, summarizeGroups } from './cartSelection.js';

// 購物車導覽（模擬練習）用的示範購物車：兩個活動，第一個已勾選、第二個還沒勾，
// 顧客自己的購物車是空的也能看懂「勾活動 → 改數量 → 前往結帳」。id 用負數；文字在語系檔 tour.demo.*。

const DAY_MS = 86400000;

export const DEMO_SELECTED_ACTIVITY_ID = -1;

export function buildDemoCartItems(t, imageUrl, now = new Date()) {
  const daysFromNow = (days) => new Date(now.getTime() + days * DAY_MS).toISOString();
  const first = {
    activityId: -1,
    activityName: t('tour.demo.activityName'),
    activityIsPreOrder: true,
    officialShippingStartTime: daysFromNow(30),
    officialShippingEndTime: daysFromNow(45),
    activityOrderable: true
  };
  const second = {
    activityId: -2,
    activityName: t('tour.demo.activityName2'),
    activityIsPreOrder: true,
    officialShippingStartTime: daysFromNow(20),
    officialShippingEndTime: daysFromNow(35),
    activityOrderable: true
  };
  return [
    { ...first, id: -1, productId: -1, productName: t('tour.demo.products.acrylic'), imageUrl, price: 380, quantity: 2, note: t('tour.demo.products.note') },
    { ...first, id: -2, productId: -2, productName: t('tour.demo.products.badge'), imageUrl, price: 150, quantity: 1, note: '' },
    { ...second, id: -3, productId: -3, productName: t('tour.demo.products.plush'), imageUrl, price: 890, quantity: 1, note: '' }
  ];
}

// 和 cartStore 的 groups / selection 等 getter 同樣的形狀，讓 CartPage 練習時直接換掉資料來源
export function buildDemoCartView(items, selectedIds = [DEMO_SELECTED_ACTIVITY_ID]) {
  const groups = mapCartGroups(items);
  const selectableIds = selectableActivityIds(groups);
  const selection = summarizeGroups(pickGroups(groups, selectedIds));
  return {
    items,
    groups,
    selectedActivityIds: selectedIds,
    selectableIds,
    selection,
    isAllSelected: selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id))
  };
}
