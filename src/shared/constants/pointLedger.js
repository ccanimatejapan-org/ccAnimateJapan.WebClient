// memberPointLedger.reason 的鏡像（權威在 AdminAPI Application/Points/PointLedgerReasonCodes.cs，
// 見 AdminAPI docs/STATUS_CODES.md 第 13 組）。改值要四個 repo 一起改。顯示文字放語系檔。
export const POINT_LEDGER_REASON = {
  ACTIVITY_ISSUED: 1,
  REVOKED: 2,
  ADMIN_ADJUSTED: 3,
  REDEEMED: 4
};
