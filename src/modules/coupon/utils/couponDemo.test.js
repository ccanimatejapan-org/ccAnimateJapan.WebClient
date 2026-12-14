import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { COUPON_STATUS } from './couponDisplay.js';
import { buildDemoCoupons } from './couponDemo.js';

describe('couponDemo', () => {
  it('has coupons in every status tab, all with negative ids', () => {
    const coupons = buildDemoCoupons((key) => key, new Date('2026-12-11T04:00:00Z'));
    const statuses = new Set(coupons.map((coupon) => coupon.status));
    assert.deepEqual([...statuses].sort(), [COUPON_STATUS.EXPIRED, COUPON_STATUS.USABLE, COUPON_STATUS.USED].sort());
    assert.ok(coupons.every((coupon) => coupon.id < 0));
    assert.equal(new Set(coupons.map((coupon) => coupon.id)).size, coupons.length);
  });
});
