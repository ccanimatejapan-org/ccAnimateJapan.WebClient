// 活動狀態 1（進行中）才可以下單；狀態碼權威見 AdminAPI docs/STATUS_CODES.md。
export function isActivityOrderable(activity) {
  return Number(activity?.status) === 1;
}
