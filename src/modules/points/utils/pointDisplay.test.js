import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  POINT_REDEEM_REJECT_REASON,
  STAMP_SLOT_COUNT,
  buildStampSlots,
  canRedeem,
  findNextRedemption,
  formatPointDate,
  formatPointDelta,
  formatRedeemRejection,
  formatRedeemTerms,
  getPointDeltaTone,
  getPointLedgerKind,
  getPointLedgerMeta,
  getPointLedgerOrderId,
  getPointLedgerTitle,
  getRedeemProgress,
  getRedeemRejection,
  getRedeemShortfall,
  getStampTilt,
  mergeLedgerPages,
  toRedeemTicket
} from './pointDisplay.js';

// 簡化的 t：回 key 加參數，方便斷言挑了哪個 key。
const t = (key, params) => (params ? `${key}:${JSON.stringify(params)}` : key);

test('buildStampSlots always returns 8 slots, filling up to the balance', () => {
  assert.equal(STAMP_SLOT_COUNT, 8);
  const count = (slots) => slots.filter((slot) => slot.filled).length;

  assert.equal(count(buildStampSlots(0)), 0);
  assert.equal(count(buildStampSlots(7)), 7);
  assert.equal(count(buildStampSlots(12)), 8);
  assert.equal(count(buildStampSlots(-3)), 0);
  assert.equal(count(buildStampSlots(null)), 0);
  assert.equal(count(buildStampSlots('5')), 5);
  assert.deepEqual(buildStampSlots(2).slice(0, 3), [
    { index: 1, filled: true },
    { index: 2, filled: true },
    { index: 3, filled: false }
  ]);
  assert.equal(buildStampSlots(12).length, 8);
});

test('formatPointDelta and tone', () => {
  assert.equal(formatPointDelta(1), '+1');
  assert.equal(formatPointDelta(-5), '−5');
  assert.equal(formatPointDelta(0), '0');
  assert.equal(formatPointDelta(undefined), '0');
  assert.equal(getPointDeltaTone(1), 'up');
  assert.equal(getPointDeltaTone(-1), 'down');
  assert.equal(getPointDeltaTone(0), 'zero');
});

test('formatPointDate uses the Taiwan date', () => {
  // 2026-12-01T17:30Z 是台灣 12/02 凌晨。
  assert.equal(formatPointDate('2026-12-01T17:30:00Z'), '2026/12/02');
  assert.equal(formatPointDate(null), '');
});

test('getPointLedgerTitle picks a title per reason', () => {
  assert.equal(getPointLedgerTitle({ reason: 1, activityName: '鬼滅之刃 一番賞' }, t), '鬼滅之刃 一番賞');
  assert.equal(getPointLedgerTitle({ reason: 1, activityName: null }, t), 'points.ledger.activityDeleted');
  assert.equal(
    getPointLedgerTitle({ reason: 2, delta: -1, activityName: '咒術迴戰 預購' }, t),
    'points.ledger.revoked:{"name":"咒術迴戰 預購"}'
  );
  assert.equal(
    getPointLedgerTitle({ reason: 2, delta: 0, activityName: '咒術迴戰 預購' }, t),
    'points.ledger.revokedZero:{"name":"咒術迴戰 預購"}'
  );
  assert.equal(getPointLedgerTitle({ reason: 3, delta: 5 }, t), 'points.ledger.adjusted');
  assert.equal(
    getPointLedgerTitle({ reason: 4, delta: -5, couponName: '點數 100 元券' }, t),
    'points.ledger.redeemed:{"name":"點數 100 元券"}'
  );
  assert.equal(getPointLedgerTitle({ reason: 4, delta: -5 }, t), 'points.ledger.redeemedUnnamed');
  assert.equal(getPointLedgerTitle({ reason: 9 }, t), 'points.ledger.unknown');
});

test('getPointLedgerMeta adds the activity label or order number before the date', () => {
  const createdAt = '2026-12-02T04:00:00Z';
  assert.equal(getPointLedgerMeta({ reason: 1, createdAt }, t), 'points.ledger.activityPointpoints.separator2026/12/02');
  assert.equal(
    getPointLedgerMeta({ reason: 2, orderNo: 'CC20261115P3D9LA', createdAt }, t),
    'CC20261115P3D9LApoints.separator2026/12/02'
  );
  assert.equal(getPointLedgerMeta({ reason: 2, orderNo: null, createdAt }, t), '2026/12/02');
  assert.equal(getPointLedgerMeta({ reason: 3, createdAt }, t), '2026/12/02');
});

test('getPointLedgerOrderId only links revoked rows that still have an order', () => {
  assert.equal(getPointLedgerOrderId({ reason: 2, orderId: 31 }), 31);
  assert.equal(getPointLedgerOrderId({ reason: 2, orderId: null }), null);
  assert.equal(getPointLedgerOrderId({ reason: 1, orderId: 31 }), null);
});

test('mergeLedgerPages appends the next page without duplicates', () => {
  const merged = mergeLedgerPages([{ id: 5 }, { id: 4 }], [{ id: 4 }, { id: 3 }, null]);
  assert.deepEqual(merged.map((entry) => entry.id), [5, 4, 3]);
  assert.deepEqual(mergeLedgerPages(null, [{ id: 1 }]).map((entry) => entry.id), [1]);
  assert.deepEqual(mergeLedgerPages([{ id: 1 }], undefined).map((entry) => entry.id), [1]);
});

// ── 兌換（1C）──
const rule100 = { id: 1, points: 5, couponName: '點數 100 元券', discountType: 1, value: 100, maxDiscount: null, minAmount: 0, validDays: 60 };
const rule95 = { id: 2, points: 10, couponName: '點數 95 折券', discountType: 2, value: 5, maxDiscount: 200, minAmount: 1000, validDays: 30 };

test('getRedeemShortfall / canRedeem compare the rule points with the balance', () => {
  assert.equal(getRedeemShortfall(rule100, 7), 0);
  assert.equal(getRedeemShortfall(rule95, 7), 3);
  assert.equal(getRedeemShortfall(rule95, null), 10);
  assert.equal(canRedeem(rule100, 5), true);
  assert.equal(canRedeem(rule100, 4), false);
  assert.equal(canRedeem({ points: 0 }, 10), false);
  assert.equal(canRedeem(null, 10), false);
});

test('findNextRedemption picks the cheapest rule above the balance', () => {
  assert.equal(findNextRedemption([rule95, rule100], 7)?.id, 2);
  assert.equal(findNextRedemption([rule95, rule100], 3)?.id, 1);
  // 全部都換得起、沒有規則：不顯示
  assert.equal(findNextRedemption([rule95, rule100], 10), null);
  assert.equal(findNextRedemption([], 0), null);
  assert.equal(findNextRedemption(null, 0), null);
  // 同點數取 id 小的
  assert.equal(findNextRedemption([{ id: 9, points: 8 }, { id: 4, points: 8 }], 2)?.id, 4);
});

test('getPointLedgerKind maps each reason to an icon kind', () => {
  assert.equal(getPointLedgerKind({ reason: 1 }), 'earned');
  assert.equal(getPointLedgerKind({ reason: 2 }), 'revoked');
  assert.equal(getPointLedgerKind({ reason: 3 }), 'adjusted');
  assert.equal(getPointLedgerKind({ reason: '4' }), 'redeemed');
  assert.equal(getPointLedgerKind({ reason: 9 }), 'unknown');
  assert.equal(getPointLedgerKind(null), 'unknown');
});

test('getRedeemProgress is the balance as a whole percent of the next threshold', () => {
  assert.equal(getRedeemProgress({ points: 8 }, 0), 0);
  assert.equal(getRedeemProgress({ points: 8 }, 3), 38);
  assert.equal(getRedeemProgress({ points: 3 }, 1), 33);
  // 夠了或超過都是 100；負數當 0
  assert.equal(getRedeemProgress({ points: 8 }, 8), 100);
  assert.equal(getRedeemProgress({ points: 8 }, 12), 100);
  assert.equal(getRedeemProgress({ points: 8 }, -2), 0);
  // 門檻不合理
  assert.equal(getRedeemProgress({ points: 0 }, 3), 0);
  assert.equal(getRedeemProgress(null, 3), 0);
});

test('getStampTilt gives each slot a fixed small angle', () => {
  const tilts = Array.from({ length: STAMP_SLOT_COUNT }, (_, i) => getStampTilt(i + 1));
  assert.equal(new Set(tilts).size, STAMP_SLOT_COUNT);
  assert.ok(tilts.every((deg) => Math.abs(deg) <= 8));
  assert.equal(getStampTilt(1), getStampTilt(1));
  assert.equal(getStampTilt(0), 0);
  assert.equal(getStampTilt('x'), 0);
});

test('formatRedeemTerms joins condition and validity', () => {
  assert.equal(
    formatRedeemTerms(rule100, t),
    `coupon.condition.none${'points.separator'}points.redeem.validDays:{"days":60}`
  );
  assert.equal(
    formatRedeemTerms(rule95, t),
    `coupon.condition.minAmount:{"amount":"NT$1,000"}points.separatorpoints.redeem.validDays:{"days":30}`
  );
});

test('toRedeemTicket shapes a rule for CouponTicket', () => {
  assert.deepEqual(toRedeemTicket(rule95), {
    name: '點數 95 折券',
    discountType: 2,
    value: 5,
    maxDiscount: 200,
    minAmount: 1000,
    status: 'usable'
  });
});

test('getRedeemRejection only accepts the two backend reasons', () => {
  const insufficient = { data: { reason: 'insufficientPoints', shortfall: 3, balance: 2 } };
  assert.deepEqual(getRedeemRejection(insufficient), { reason: 'insufficientPoints', shortfall: 3, balance: 2 });
  assert.deepEqual(getRedeemRejection({ data: { reason: 'ruleUnavailable' } }), {
    reason: POINT_REDEEM_REJECT_REASON.RULE_UNAVAILABLE,
    shortfall: 0,
    balance: null
  });
  assert.equal(getRedeemRejection({ data: { reason: 'couponUnavailable' } }), null);
  assert.equal(getRedeemRejection(new Error('network')), null);
  assert.equal(getRedeemRejection(null), null);
});

test('formatRedeemRejection picks the message key', () => {
  assert.equal(
    formatRedeemRejection({ reason: 'insufficientPoints', shortfall: 3 }, t),
    'points.redeem.insufficient:{"points":3}'
  );
  assert.equal(formatRedeemRejection({ reason: 'insufficientPoints', shortfall: 0 }, t), 'points.redeem.insufficientUnknown');
  assert.equal(formatRedeemRejection({ reason: 'ruleUnavailable' }, t), 'points.redeem.unavailable');
});
