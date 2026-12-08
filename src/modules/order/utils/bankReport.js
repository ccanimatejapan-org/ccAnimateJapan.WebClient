// 匯款帳號後五碼回報（PUT /orders/{id}/bank-report）的前端規則。
// 能不能填由後端的 order.canReportBank 決定（BankReportRules.CanReport：訂單狀態 2 且付款狀態 1 / 2），
// 前端不自己用狀態碼推算。
export const BANK_LAST5_LENGTH = 5;

const ORDER_STATUS_CUSTOMER_ORDERED = 1;
const ORDER_STATUS_CANCELED = 8;

// 輸入時只留數字（全形數字轉半形），最多 5 碼。
// 一般打字超過 5 碼就擋掉；貼上整串帳號（fromPaste）時取最後 5 碼，因為要的是「後」五碼。
export function normalizeBankLast5Input(value, { fromPaste = false } = {}) {
  const digits = String(value ?? '')
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
    .replace(/\D/g, '');
  return fromPaste ? digits.slice(-BANK_LAST5_LENGTH) : digits.slice(0, BANK_LAST5_LENGTH);
}

export function isValidBankLast5(value) {
  return typeof value === 'string' && /^[0-9]{5}$/.test(value);
}

// 訂單詳情的「匯款回報」區塊：
// - form：可以填 / 修改（已回報過的先顯示後五碼，按「修改」才出現輸入框）
// - readonly：後台已確認收款等，不能再改，但有回報過就顯示
// - hidden：狀態 1（還沒收到確認信）、8（已取消），或沒有回報過又不能填
export function getBankReportMode(order) {
  if (!order) return 'hidden';
  if (order.canReportBank) return 'form';

  const status = Number(order.orderStatus);
  if (status === ORDER_STATUS_CUSTOMER_ORDERED || status === ORDER_STATUS_CANCELED) return 'hidden';
  return order.subscriberBank ? 'readonly' : 'hidden';
}

// 訂單列表卡片下方的提示：還能填時才顯示。
// todo：還沒回報；reported：已回報、等待確認（帶後五碼）。
export function getBankReportHint(order) {
  if (!order?.canReportBank) return null;
  if (order.paymentStatus === 'reported' && order.subscriberBank) {
    return { kind: 'reported', code: order.subscriberBank };
  }
  return { kind: 'todo' };
}
