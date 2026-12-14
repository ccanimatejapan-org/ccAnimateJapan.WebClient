import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DISCOUNT_TYPE } from '../../../shared/constants/couponTypes.js';
import { ORDER_STATUS } from '../../../shared/constants/orderStatus.js';
import { COUPON_STATUS } from '../../coupon/utils/couponDisplay.js';
import { getDefaultSelection, getSelectionDiscount, reconcileSelection } from '../../coupon/utils/couponPicker.js';
import {
  PRACTICE_DELIVERY,
  PRACTICE_POINT_BALANCE,
  PRACTICE_PRODUCT_PRICE,
  buildPracticeActivity,
  buildPracticeAddresses,
  buildPracticeCartItem,
  buildPracticeCouponOptions,
  buildPracticeCoupons,
  buildPracticeOrder,
  buildPracticeProduct,
  buildPracticeRules,
  buildRedeemedCoupon,
  calculateCouponDiscount
} from './practiceData.js';

const t = (key) => key;
const NOW = new Date('2026-12-11T04:00:00Z');

function options(subtotal) {
  return buildPracticeCouponOptions(buildPracticeCoupons(t, NOW), { activityId: 1, activityName: 'A', subtotal });
}

describe('practiceData', () => {
  it('builds an orderable pre-order activity', () => {
    const activity = buildPracticeActivity(t, NOW);
    assert.equal(activity.status, 1);
    assert.equal(activity.isPreOrder, true);
    assert.ok(new Date(activity.officialShippingStartTime) > NOW);
  });

  it('builds the cart item from product, activity, quantity and note', () => {
    const activity = buildPracticeActivity(t, NOW);
    const product = buildPracticeProduct(t, 'img.svg');
    const item = buildPracticeCartItem({ product, activity, quantity: 3, note: 'blue' });
    assert.equal(item.activityId, activity.id);
    assert.equal(item.price, PRACTICE_PRODUCT_PRICE);
    assert.equal(item.quantity, 3);
    assert.equal(item.note, 'blue');
    assert.equal(item.imageUrl, 'img.svg');
    assert.equal(item.activityOrderable, true);
  });

  it('gives one address per delivery type with the same id', () => {
    assert.equal(buildPracticeAddresses(t, PRACTICE_DELIVERY.STORE)[0].id, PRACTICE_DELIVERY.STORE);
    assert.equal(buildPracticeAddresses(t, PRACTICE_DELIVERY.HOME)[0].id, PRACTICE_DELIVERY.HOME);
  });

  describe('calculateCouponDiscount', () => {
    const fixed = { discountType: DISCOUNT_TYPE.FIXED_AMOUNT, value: 100, minAmount: 500 };
    const percent = { discountType: DISCOUNT_TYPE.PERCENT, value: 10, maxDiscount: 200, minAmount: 0 };

    it('returns 0 below the minimum amount', () => {
      assert.equal(calculateCouponDiscount(fixed, 499), 0);
      assert.equal(calculateCouponDiscount(fixed, 500), 100);
    });

    it('never discounts more than the subtotal', () => {
      assert.equal(calculateCouponDiscount({ ...fixed, minAmount: 0 }, 60), 60);
    });

    it('floors percent discounts and applies the cap', () => {
      assert.equal(calculateCouponDiscount(percent, 385), 38);
      assert.equal(calculateCouponDiscount(percent, 5000), 200);
      assert.equal(calculateCouponDiscount({ ...percent, maxDiscount: null }, 5000), 500);
    });

    it('treats bad input as no discount', () => {
      assert.equal(calculateCouponDiscount(null, 500), 0);
      assert.equal(calculateCouponDiscount(fixed, 'abc'), 0);
    });
  });

  describe('buildPracticeCouponOptions', () => {
    it('one item (380): the 500 threshold coupon is unusable, percent coupon is best', () => {
      const result = options(PRACTICE_PRODUCT_PRICE);
      const [fixed, percent] = result.coupons;
      assert.equal(fixed.usable, false);
      assert.equal(fixed.shortfall, 120);
      assert.equal(percent.usable, true);
      assert.equal(percent.bestDiscount, 38);
      assert.deepEqual(result.best, { memberCouponId: 2, activityId: 1, discount: 38 });
    });

    it('two items (760): the 100 off coupon becomes the best', () => {
      const result = options(PRACTICE_PRODUCT_PRICE * 2);
      assert.equal(result.coupons[0].usable, true);
      assert.deepEqual(result.best, { memberCouponId: 1, activityId: 1, discount: 100 });
    });

    it('works with the real coupon picker helpers', () => {
      const result = options(PRACTICE_PRODUCT_PRICE * 2);
      const selection = getDefaultSelection(result);
      assert.deepEqual(selection, { memberCouponId: 1, activityId: 1 });
      assert.equal(getSelectionDiscount(result, selection), 100);
      // 選了「不使用」就保持不使用；沒動過就用最划算的
      assert.equal(reconcileSelection(result, null, { choseNone: true }), null);
      assert.deepEqual(reconcileSelection(result, undefined), selection);
    });

    it('has no best coupon when nothing is usable', () => {
      const result = buildPracticeCouponOptions([buildPracticeCoupons(t, NOW)[0]], { activityId: 1, activityName: 'A', subtotal: 100 });
      assert.equal(result.best, null);
    });
  });

  it('the practice balance can redeem the small rule but not the large one', () => {
    const [small, large] = buildPracticeRules(t);
    assert.ok(PRACTICE_POINT_BALANCE >= small.points);
    assert.ok(PRACTICE_POINT_BALANCE < large.points);
  });

  it('buildRedeemedCoupon turns a rule into a usable coupon', () => {
    const [rule] = buildPracticeRules(t);
    const coupon = buildRedeemedCoupon(rule, NOW);
    assert.equal(coupon.id, 101);
    assert.equal(coupon.name, rule.couponName);
    assert.equal(coupon.status, COUPON_STATUS.USABLE);
    assert.equal(coupon.value, rule.value);
    assert.equal(new Date(coupon.expiresAt).getTime() - NOW.getTime(), rule.validDays * 86400000);
  });

  describe('buildPracticeOrder', () => {
    const activity = buildPracticeActivity(t, NOW);

    it('subtracts the discount from the grand total', () => {
      const order = buildPracticeOrder({ activity, subtotal: 760, discount: 100, couponName: 'C', now: NOW });
      assert.equal(order.orderStatus, ORDER_STATUS.CUSTOMER_ORDERED);
      assert.equal(order.grandTotal, 660);
      assert.equal(order.discountAmount, 100);
      assert.equal(order.couponName, 'C');
    });

    it('drops the coupon name when nothing was discounted', () => {
      const order = buildPracticeOrder({ activity, subtotal: 380, discount: 0, couponName: 'C', now: NOW });
      assert.equal(order.grandTotal, 380);
      assert.equal(order.couponName, null);
    });

    it('never discounts below zero', () => {
      const order = buildPracticeOrder({ activity, subtotal: 50, discount: 100, now: NOW });
      assert.equal(order.grandTotal, 0);
      assert.equal(order.discountAmount, 50);
    });
  });
});
