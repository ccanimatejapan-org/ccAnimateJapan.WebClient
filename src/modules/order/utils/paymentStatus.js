// 訂單付款狀態：後端 WebAPI OrderResultMapper.ToPaymentStatusName 回傳 'paid' / 'reported' / 'unpaid'
// （對應 DB 3 款項已收到 / 2 顧客已回報 / 其他）。不認得的值當作待付款。
const STATUS_MAP = Object.freeze({
  unpaid: { labelKey: 'order.paymentStatus.unpaid', variant: 'pending' },
  reported: { labelKey: 'order.paymentStatus.reported', variant: 'info' },
  paid: { labelKey: 'order.paymentStatus.paid', variant: 'paid' }
});

export function mapPaymentStatus(status) {
  return STATUS_MAP[status] || STATUS_MAP.unpaid;
}
