// 使用說明頁的「情境練習」：用示範資料一步步帶顧客實際按一次（不會真的下單、扣點）。
// 這裡只定義每個練習有哪些步驟（純資料＋純函式，有測試）；畫面在 pages/FlowPracticePage.vue 和 components/Practice*Scene.vue。
//
// 每一步：
//   key      語系檔 tutorial.flows.{flow}.steps.{key}.{title,description}
//   scene    這一步畫面上顯示哪個場景（PRACTICE_SCENE）
//   target   要亮起來的元素（CSS selector，多半是畫面上的 data-practice="..."）
//   action   要顧客自己按亮起來的按鈕才會往下（說明框不顯示「下一步」）；場景按了會發出同名的 action
//   interactive  不用按特定按鈕，但亮起來的區塊可以操作（例如改數量、選券），按「下一步」繼續
//
// 顧客做過什麼（加進購物車、勾了活動、兌換了）不另外記，一律由「目前在第幾步、有沒有走過那個 action」推出來，
// 所以按「上一步」退回去畫面也會跟著回到當時的樣子。

export const PRACTICE_SCENE = Object.freeze({
  PRODUCT: 'product',
  ADD: 'add',
  CART: 'cart',
  CHECKOUT: 'checkout',
  DONE: 'done',
  COUPONS: 'coupons',
  POINTS: 'points',
  REDEEM: 'redeem'
});

export const PRACTICE_ACTION = Object.freeze({
  OPEN_ADD: 'openAdd',
  CONFIRM_ADD: 'confirmAdd',
  SELECT_ACTIVITY: 'selectActivity',
  GO_CHECKOUT: 'goCheckout',
  SUBMIT_ORDER: 'submitOrder',
  OPEN_REDEEM: 'openRedeem',
  CONFIRM_REDEEM: 'confirmRedeem'
});

const S = PRACTICE_SCENE;
// 畫面上 data-practice="name" 的元素；按鈕在共用元件裡面的，用外層 data-practice 加元件自己的 class 指到按鈕
const p = (name) => `[data-practice="${name}"]`;
const A = PRACTICE_ACTION;

const FLOWS = {
  // 如何下單：挑商品 → 加入購物車 → 勾活動 → 結帳（物流、收件、優惠券）→ 送出
  order: [
    { key: 'start', scene: S.PRODUCT, target: p('banner') },
    { key: 'product', scene: S.PRODUCT, target: p('product') },
    { key: 'add', scene: S.PRODUCT, target: `${p('product')} .product-card__buy`, action: A.OPEN_ADD },
    { key: 'quantity', scene: S.ADD, target: p('quantity'), interactive: true },
    { key: 'note', scene: S.ADD, target: p('note'), interactive: true },
    { key: 'confirm', scene: S.ADD, target: p('confirm'), action: A.CONFIRM_ADD },
    { key: 'select', scene: S.CART, target: p('select'), action: A.SELECT_ACTIVITY },
    { key: 'item', scene: S.CART, target: p('item'), interactive: true },
    { key: 'checkout', scene: S.CART, target: `${p('cart-summary')} .cart-summary__submit`, action: A.GO_CHECKOUT },
    { key: 'delivery', scene: S.CHECKOUT, target: p('delivery'), interactive: true },
    { key: 'address', scene: S.CHECKOUT, target: p('address'), interactive: true },
    { key: 'coupon', scene: S.CHECKOUT, target: p('coupon'), interactive: true },
    { key: 'submit', scene: S.CHECKOUT, target: p('submit'), action: A.SUBMIT_ORDER },
    { key: 'done', scene: S.DONE, target: p('order') }
  ],
  // 如何使用優惠券：看我的優惠券 → 結帳選券（灰色＝沒滿門檻）→ 看折抵 → 送出 → 訂單上註明用了哪張
  coupon: [
    { key: 'start', scene: S.COUPONS, target: p('banner') },
    { key: 'ticket', scene: S.COUPONS, target: p('ticket') },
    { key: 'picker', scene: S.CHECKOUT, target: p('coupon'), interactive: true },
    { key: 'total', scene: S.CHECKOUT, target: p('summary') },
    { key: 'submit', scene: S.CHECKOUT, target: p('submit'), action: A.SUBMIT_ORDER },
    { key: 'done', scene: S.DONE, target: p('order') }
  ],
  // 如何用點數兌換優惠券：看點數 → 兌換項目 → 按兌換 → 確認 → 券出現在我的優惠券
  redeem: [
    { key: 'start', scene: S.POINTS, target: p('banner') },
    { key: 'card', scene: S.POINTS, target: p('card') },
    { key: 'rules', scene: S.POINTS, target: p('rules') },
    { key: 'redeem', scene: S.POINTS, target: p('redeem-button'), action: A.OPEN_REDEEM },
    { key: 'sheet', scene: S.REDEEM, target: p('sheet') },
    { key: 'confirm', scene: S.REDEEM, target: p('confirm'), action: A.CONFIRM_REDEEM },
    { key: 'result', scene: S.COUPONS, target: p('new-ticket') }
  ]
};

export const PRACTICE_FLOW_KEYS = Object.freeze(Object.keys(FLOWS));

export function isPracticeFlow(key) {
  return typeof key === 'string' && Object.hasOwn(FLOWS, key);
}

export function getPracticeSteps(key) {
  return isPracticeFlow(key) ? FLOWS[key] : [];
}

// 練習進行到 index 這一步時，是不是已經做過 action（那個 action 的步驟在前面）。
// 這個練習沒有這個 action 時回 fallback：例如「使用優惠券」一開始購物車就有東西、活動也勾好了。
export function hasPassedAction(steps, index, action, fallback = false) {
  const actionIndex = steps.findIndex((step) => step.action === action);
  if (actionIndex < 0) return fallback;
  return index > actionIndex;
}

// 夾在 0 ～ 最後一步之間
export function clampStepIndex(steps, index) {
  const last = steps.length - 1;
  if (last < 0) return 0;
  const value = Number.isInteger(index) ? index : 0;
  return Math.min(Math.max(value, 0), last);
}

// 場景發出 action 時要跳到第幾步：從目前這一步往後找第一個要動手的步驟，剛好是這個 action 就跳到它的下一步；
// 不是（還沒輪到、或已經做過）就不動，回 null。
// 往後找是為了導覽關掉後畫面還能自己玩：停在「調整數量」那步時直接按「前往結帳」也能往下走。
export function nextIndexForAction(steps, index, action) {
  if (!Array.isArray(steps) || !action) return null;
  const start = Math.max(0, Number.isInteger(index) ? index : 0);
  for (let i = start; i < steps.length; i += 1) {
    if (!steps[i].action) continue;
    return steps[i].action === action && i + 1 < steps.length ? i + 1 : null;
  }
  return null;
}
