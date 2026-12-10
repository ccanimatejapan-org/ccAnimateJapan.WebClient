import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ApiResponseError } from '../../../shared/api/apiResponse.js';
import {
  buildPartialFailureMessage,
  COUPON_REJECT_REASON,
  formatCouponRejection,
  getCouponRejection
} from './couponCheckout.js';

function makeT(locale) {
  const messages = JSON.parse(readFileSync(new URL(`../../../locales/${locale}.json`, import.meta.url), 'utf8'));
  return (key, params = {}) => {
    const message = key.split('.').reduce((node, part) => node?.[part], messages);
    assert.equal(typeof message, 'string', `missing ${locale} key ${key}`);
    return message.replace(/\{(\w+)\}/g, (_, name) => String(params[name]));
  };
}

const zh = makeT('zh-TW');
const en = makeT('en');

describe('getCouponRejection', () => {
  it('reads the coupon reason from a 409', () => {
    const error = new ApiResponseError('未達優惠券使用門檻', '409', {
      reason: 'couponBelowMinAmount',
      shortfall: 520,
      minAmount: 3000
    });
    assert.deepEqual(getCouponRejection(error), {
      reason: COUPON_REJECT_REASON.BELOW_MIN_AMOUNT,
      shortfall: 520,
      minAmount: 3000
    });
  });

  it('is not a coupon rejection for a plain cart conflict or other errors', () => {
    assert.equal(getCouponRejection(new ApiResponseError('conflict', '409', null)), null);
    assert.equal(getCouponRejection(new ApiResponseError('bad', '400', { reason: 'couponUnavailable' })), null);
    assert.equal(getCouponRejection(new Error('network')), null);
    assert.equal(getCouponRejection(null), null);
  });
});

describe('formatCouponRejection', () => {
  it('asks to choose again, with the shortfall when below the minimum', () => {
    assert.equal(formatCouponRejection({ reason: 'couponUnavailable' }, zh), '這張優惠券已無法使用，請重新選擇');
    assert.equal(
      formatCouponRejection({ reason: 'couponBelowMinAmount', shortfall: 520, minAmount: 3000 }, zh),
      '未達使用門檻（還差 NT$520），請重新選擇'
    );
  });
});

describe('buildPartialFailureMessage', () => {
  it('keeps the old message when no coupon was involved', () => {
    assert.equal(
      buildPartialFailureMessage([{ activityId: 8, activityName: '鬼滅之刃 一番賞', reason: '庫存不足' }], zh),
      '活動「鬼滅之刃 一番賞」未能建立訂單，已保留在購物車'
    );
  });

  it('says the coupon was not used, with its name', () => {
    const failures = [
      { activityId: 8, activityName: '鬼滅之刃 一番賞', couponReturned: true, couponName: '95 折券' },
      { activityId: 15, activityName: '咒術迴戰 POP UP', couponReturned: false, couponName: null }
    ];
    assert.equal(
      buildPartialFailureMessage(failures, zh),
      '活動「鬼滅之刃 一番賞、咒術迴戰 POP UP」未能建立訂單，已保留在購物車。優惠券「95 折券」沒有用掉，下次結帳還能用'
    );
    assert.equal(
      buildPartialFailureMessage(failures, en),
      'Orders for "鬼滅之刃 一番賞、咒術迴戰 POP UP" could not be created; the items remain in your cart. Coupon "95 折券" was not used and can be used next time.'
    );
  });

  it('still says the coupon was returned when the name is missing', () => {
    assert.equal(
      buildPartialFailureMessage([{ activityId: 8, activityName: 'A', couponReturned: true }], zh),
      '活動「A」未能建立訂單，已保留在購物車。優惠券沒有用掉，下次結帳還能用'
    );
  });
});
