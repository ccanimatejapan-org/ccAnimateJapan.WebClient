import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCouponRequest,
  getDefaultSelection,
  getSelectionDiscount,
  isCouponSelectable,
  isValidSelection,
  reconcileSelection,
  selectActivity,
  selectCoupon,
  shouldShowActivityPicker
} from './couponPicker.js';

// 兩個活動：鬼滅 2,480、咒術 860。
// #11 95 折券（可用，鬼滅最划算 124）、#12 回饋券 100 元（可用）、#13 滿 3000 折 300（沒滿門檻，灰掉）。
function makeOptions(overrides = {}) {
  return {
    activities: [
      { activityId: 8, activityName: '鬼滅之刃 一番賞', subtotal: 2480 },
      { activityId: 15, activityName: '咒術迴戰 POP UP', subtotal: 860 }
    ],
    coupons: [
      {
        memberCouponId: 11,
        name: '95 折券',
        usable: true,
        bestActivityId: 8,
        bestDiscount: 124,
        activities: [
          { activityId: 8, eligible: true, discount: 124, shortfall: null },
          { activityId: 15, eligible: true, discount: 43, shortfall: null }
        ]
      },
      {
        memberCouponId: 12,
        name: '回饋券 100 元',
        usable: true,
        bestActivityId: 8,
        bestDiscount: 100,
        activities: [
          { activityId: 8, eligible: true, discount: 100, shortfall: null },
          { activityId: 15, eligible: true, discount: 100, shortfall: null }
        ]
      },
      {
        memberCouponId: 13,
        name: '滿 3000 折 300',
        usable: false,
        unusableReason: 'belowMinAmount',
        shortfall: 520,
        bestActivityId: null,
        bestDiscount: 0,
        activities: [
          { activityId: 8, eligible: false, discount: 0, shortfall: 520 },
          { activityId: 15, eligible: false, discount: 0, shortfall: 2140 }
        ]
      }
    ],
    best: { memberCouponId: 11, activityId: 8, discount: 124 },
    ...overrides
  };
}

describe('getDefaultSelection', () => {
  it('starts with the best combination from the backend', () => {
    assert.deepEqual(getDefaultSelection(makeOptions()), { memberCouponId: 11, activityId: 8 });
  });

  it('uses no coupon when nothing is usable', () => {
    const options = makeOptions({ best: null });
    options.coupons = options.coupons.filter((coupon) => coupon.memberCouponId === 13);
    assert.equal(getDefaultSelection(options), null);
    assert.equal(getDefaultSelection(null), null);
  });

  it('never defaults to an unusable coupon, even if best points at it', () => {
    const options = makeOptions({ best: { memberCouponId: 13, activityId: 8, discount: 300 } });
    assert.deepEqual(getDefaultSelection(options), { memberCouponId: 11, activityId: 8 });
  });
});

describe('selectCoupon', () => {
  const options = makeOptions();

  it('picks the coupon with its best activity', () => {
    assert.deepEqual(selectCoupon(options, { memberCouponId: 11, activityId: 8 }, 12), { memberCouponId: 12, activityId: 8 });
  });

  it('does not let a below-threshold coupon be selected', () => {
    assert.equal(isCouponSelectable(options.coupons[2]), false);
    const current = { memberCouponId: 11, activityId: 15 };
    assert.equal(selectCoupon(options, current, 13), current);
    assert.equal(selectCoupon(options, null, 13), null);
  });

  it('keeps the chosen activity when the same coupon is clicked again', () => {
    const current = { memberCouponId: 11, activityId: 15 };
    assert.equal(selectCoupon(options, current, 11), current);
  });

  it('chooses no coupon', () => {
    assert.equal(selectCoupon(options, { memberCouponId: 11, activityId: 8 }, null), null);
  });
});

describe('selectActivity', () => {
  it('moves the coupon to another eligible activity', () => {
    const options = makeOptions();
    assert.deepEqual(selectActivity(options, { memberCouponId: 11, activityId: 8 }, 15), { memberCouponId: 11, activityId: 15 });
  });

  it('ignores activities that are not eligible', () => {
    const options = makeOptions();
    options.coupons[0].activities[1].eligible = false;
    const current = { memberCouponId: 11, activityId: 8 };
    assert.equal(selectActivity(options, current, 15), current);
  });
});

describe('getSelectionDiscount', () => {
  it('returns the previewed discount of the chosen activity', () => {
    const options = makeOptions();
    assert.equal(getSelectionDiscount(options, { memberCouponId: 11, activityId: 8 }), 124);
    assert.equal(getSelectionDiscount(options, { memberCouponId: 11, activityId: 15 }), 43);
    assert.equal(getSelectionDiscount(options, null), 0);
    assert.equal(getSelectionDiscount(options, { memberCouponId: 13, activityId: 8 }), 0);
  });
});

describe('reconcileSelection', () => {
  it('keeps a selection that is still valid', () => {
    assert.deepEqual(reconcileSelection(makeOptions(), { memberCouponId: 12, activityId: 15 }), { memberCouponId: 12, activityId: 15 });
  });

  it('falls back to the best combination when the chosen coupon is gone', () => {
    const options = makeOptions();
    options.coupons = options.coupons.filter((coupon) => coupon.memberCouponId !== 12);
    assert.deepEqual(reconcileSelection(options, { memberCouponId: 12, activityId: 8 }), { memberCouponId: 11, activityId: 8 });
  });

  it('keeps "no coupon" when the customer chose it', () => {
    assert.equal(reconcileSelection(makeOptions(), null, { choseNone: true }), null);
  });
});

describe('shouldShowActivityPicker', () => {
  it('only asks which activity when more than one is checked out', () => {
    assert.equal(shouldShowActivityPicker(makeOptions()), true);
    assert.equal(shouldShowActivityPicker(makeOptions({ activities: [{ activityId: 8, subtotal: 2480 }] })), false);
    assert.equal(shouldShowActivityPicker(null), false);
  });
});

describe('buildCouponRequest', () => {
  const options = makeOptions();

  it('sends the chosen coupon and activity', () => {
    assert.deepEqual(buildCouponRequest(options, { memberCouponId: 11, activityId: 15 }, [8, 15]), { memberCouponId: 11, activityId: 15 });
  });

  it('sends nothing for no coupon, invalid picks or activities outside the checkout', () => {
    assert.equal(buildCouponRequest(options, null, [8, 15]), null);
    assert.equal(buildCouponRequest(options, { memberCouponId: 13, activityId: 8 }, [8, 15]), null);
    assert.equal(buildCouponRequest(options, { memberCouponId: 11, activityId: 15 }, [8]), null);
    assert.equal(isValidSelection(options, { memberCouponId: 99, activityId: 8 }), false);
  });
});
