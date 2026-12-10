import { POINT_LEDGER_REASON } from '../../../shared/constants/pointLedger.js';
import { getTaipeiDateString } from '../../../shared/utils/date.js';
import { formatCouponCondition } from '../../coupon/utils/couponDisplay.js';

// 集點卡（1B／1C）畫面上的文字與格子。字串放在語系檔的 points.*，這裡只挑 key、算參數，所以要文字的函式都收 t。

// 集點卡固定 8 格（4×2）：點數 8 以內蓋幾格，超過 8 格子全滿、大數字照實顯示。和兌換門檻無關。
export const STAMP_SLOT_COUNT = 8;

// 點數紀錄每次多載幾筆（後端 pageSize 上限 100）。
export const POINT_LEDGER_PAGE_SIZE = 20;

function toBalance(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : 0;
}

// [{ index: 1, filled: true }, …] 共 8 格；餘額 ≤ 0 全空、≥ 8 全滿。
export function buildStampSlots(balance) {
  const filled = Math.min(Math.max(toBalance(balance), 0), STAMP_SLOT_COUNT);
  return Array.from({ length: STAMP_SLOT_COUNT }, (_, i) => ({ index: i + 1, filled: i < filled }));
}

// +1 / −5 / 0（減號用全形負號 U+2212，和後台一致）。
export function formatPointDelta(delta) {
  const value = toBalance(delta);
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}

export function getPointDeltaTone(delta) {
  const value = toBalance(delta);
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'zero';
}

// 時間點 → 台灣日期 '2026/12/02'。
export function formatPointDate(value) {
  const dateString = getTaipeiDateString(value);
  return dateString ? dateString.replaceAll('-', '/') : '';
}

function activityName(entry, t) {
  return entry?.activityName || t('points.ledger.activityDeleted');
}

// 每筆紀錄的標題：
//   1 活動發點：「鬼滅之刃 一番賞」
//   2 收回：「咒術迴戰 預購，訂單取消或退款收回」（點數已用掉、記 0 時改「…，點數已用掉沒有扣回」）
//   3 後台調整：「點數調整」（調整原因是後台內部紀錄，後端不回）
//   4 兌換：「兌換 點數 100 元券」
export function getPointLedgerTitle(entry, t) {
  switch (Number(entry?.reason)) {
    case POINT_LEDGER_REASON.ACTIVITY_ISSUED:
      return activityName(entry, t);
    case POINT_LEDGER_REASON.REVOKED:
      return t(toBalance(entry?.delta) === 0 ? 'points.ledger.revokedZero' : 'points.ledger.revoked', {
        name: activityName(entry, t)
      });
    case POINT_LEDGER_REASON.ADMIN_ADJUSTED:
      return t('points.ledger.adjusted');
    case POINT_LEDGER_REASON.REDEEMED:
      return entry?.couponName
        ? t('points.ledger.redeemed', { name: entry.couponName })
        : t('points.ledger.redeemedUnnamed');
    default:
      return t('points.ledger.unknown');
  }
}

// 標題下的小字：活動發點「活動點數．2026/12/02」、收回「CC20261115P3D9LA．2026/11/22」、其他只有日期。
export function getPointLedgerMeta(entry, t) {
  const date = formatPointDate(entry?.createdAt);
  const reason = Number(entry?.reason);
  let label = '';
  if (reason === POINT_LEDGER_REASON.ACTIVITY_ISSUED) label = t('points.ledger.activityPoint');
  else if (reason === POINT_LEDGER_REASON.REVOKED && entry?.orderNo) label = entry.orderNo;

  return [label, date].filter(Boolean).join(t('points.separator'));
}

// 每筆紀錄左邊的小圖示用哪一種（只決定圖示與顏色，文字看 getPointLedgerTitle）。
const LEDGER_KINDS = {
  [POINT_LEDGER_REASON.ACTIVITY_ISSUED]: 'earned',
  [POINT_LEDGER_REASON.REVOKED]: 'revoked',
  [POINT_LEDGER_REASON.ADMIN_ADJUSTED]: 'adjusted',
  [POINT_LEDGER_REASON.REDEEMED]: 'redeemed'
};

export function getPointLedgerKind(entry) {
  return LEDGER_KINDS[Number(entry?.reason)] || 'unknown';
}

// 收回的那筆可以點到訂單（訂單被刪掉時 orderId 是 null）。
export function getPointLedgerOrderId(entry) {
  return Number(entry?.reason) === POINT_LEDGER_REASON.REVOKED && Number(entry?.orderId) > 0
    ? Number(entry.orderId)
    : null;
}

// 把下一頁接在後面，用 id 去重（載入期間有新紀錄進來時，offset 分頁可能把同一筆再回一次）。
export function mergeLedgerPages(current, next) {
  const seen = new Set((Array.isArray(current) ? current : []).map((entry) => entry?.id));
  const merged = Array.isArray(current) ? [...current] : [];
  for (const entry of Array.isArray(next) ? next : []) {
    if (entry && !seen.has(entry.id)) {
      seen.add(entry.id);
      merged.push(entry);
    }
  }
  return merged;
}

// ── 兌換（1C）────────────────────────────────────────────────
// 規則由後台設定（AdminAPI 兌換規則），GET /member/points/rules 只回上架中且券種啟用的；能不能換以後端為準，
// 這裡的判斷只決定按鈕與提示文字。

// 後端 409 的 data.reason（WebAPI `PointRedeemRejectReasons`，見 WebAPI docs/STATUS_CODES.md）。
export const POINT_REDEEM_REJECT_REASON = Object.freeze({
  INSUFFICIENT_POINTS: 'insufficientPoints',
  RULE_UNAVAILABLE: 'ruleUnavailable'
});

const REJECT_REASONS = new Set(Object.values(POINT_REDEEM_REJECT_REASON));

// 還差幾點（夠了回 0）。
export function getRedeemShortfall(rule, balance) {
  return Math.max(0, toBalance(rule?.points) - toBalance(balance));
}

export function canRedeem(rule, balance) {
  return toBalance(rule?.points) > 0 && getRedeemShortfall(rule, balance) === 0;
}

// 集點卡下面那行「再 N 點可兌換「X」」：點數比目前多的規則裡最便宜的（同點數取 id 小的）；沒有就回 null（不顯示）。
export function findNextRedemption(rules, balance) {
  const current = toBalance(balance);
  let next = null;
  for (const rule of Array.isArray(rules) ? rules : []) {
    const points = toBalance(rule?.points);
    if (points <= current) continue;
    if (!next || points < toBalance(next.points) || (points === toBalance(next.points) && rule.id < next.id)) {
      next = rule;
    }
  }
  return next;
}

// 集點卡下面的進度條：目前點數佔下一個兌換門檻幾 %（0–100 的整數）。門檻不合理時回 0。
export function getRedeemProgress(rule, balance) {
  const points = toBalance(rule?.points);
  if (points <= 0) return 0;
  const ratio = Math.min(Math.max(toBalance(balance), 0), points) / points;
  return Math.round(ratio * 100);
}

// 蓋好的印章每格歪一點點，看起來像手蓋的；固定角度（不用亂數），重新整理不會跳。
const STAMP_TILTS = [-8, 5, -3, 7, -6, 4, -2, 6];

export function getStampTilt(index) {
  const i = toBalance(index) - 1;
  return i >= 0 ? STAMP_TILTS[i % STAMP_TILTS.length] : 0;
}

// 兌換列表每列的小字：「無門檻．兌換後 60 天內有效」。
export function formatRedeemTerms(rule, t) {
  return `${formatCouponCondition(rule?.minAmount, t)}${t('points.separator')}${t('points.redeem.validDays', {
    days: toBalance(rule?.validDays)
  })}`;
}

// 確認面板上的券面（共用 coupon 模組的 CouponTicket；還沒發出所以沒有到期日，改寫「兌換後 N 天內有效」）。
export function toRedeemTicket(rule) {
  return {
    name: rule?.couponName || '',
    discountType: rule?.discountType,
    value: rule?.value,
    maxDiscount: rule?.maxDiscount ?? null,
    minAmount: rule?.minAmount ?? 0,
    status: 'usable'
  };
}

// 兌換被拒（409）時後端放的原因；不是這兩種（網路錯誤、500 等）回 null。
export function getRedeemRejection(error) {
  const reason = error?.data?.reason;
  if (!REJECT_REASONS.has(reason)) return null;
  return {
    reason,
    shortfall: toBalance(error.data.shortfall),
    balance: error.data.balance == null ? null : toBalance(error.data.balance)
  };
}

export function formatRedeemRejection(rejection, t) {
  if (rejection?.reason === POINT_REDEEM_REJECT_REASON.INSUFFICIENT_POINTS) {
    return rejection.shortfall > 0
      ? t('points.redeem.insufficient', { points: rejection.shortfall })
      : t('points.redeem.insufficientUnknown');
  }
  return t('points.redeem.unavailable');
}
