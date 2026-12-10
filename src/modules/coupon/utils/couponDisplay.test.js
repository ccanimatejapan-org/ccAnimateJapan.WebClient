import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  countCouponsByStatus,
  daysUntilExpiry,
  formatCouponCondition,
  formatCouponDiscount,
  formatCouponExpiry,
  formatCouponMoney,
  formatCouponStub,
  formatPercentRate,
  formatShortfall,
  formatTaiwanDate
} from './couponDisplay.js';

// 用真的語系檔組 t，測的是顧客實際看到的字。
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

const FIXED = 1;
const PERCENT = 2;

describe('formatCouponMoney', () => {
  it('writes NT$ with thousands separators', () => {
    assert.equal(formatCouponMoney(3000), 'NT$3,000');
    assert.equal(formatCouponMoney(520), 'NT$520');
    assert.equal(formatCouponMoney(null), 'NT$0');
  });
});

describe('formatPercentRate', () => {
  it('turns the percent off into the 折 number', () => {
    assert.equal(formatPercentRate(5), '95');
    assert.equal(formatPercentRate(10), '9');
    assert.equal(formatPercentRate(15), '85');
    assert.equal(formatPercentRate(95), '0.5');
  });
});

describe('formatCouponDiscount', () => {
  it('formats fixed, percent and capped percent coupons', () => {
    assert.equal(formatCouponDiscount({ discountType: FIXED, value: 100 }, zh), '折 NT$100');
    assert.equal(formatCouponDiscount({ discountType: PERCENT, value: 5 }, zh), '95 折');
    assert.equal(formatCouponDiscount({ discountType: PERCENT, value: 5, maxDiscount: 200 }, zh), '95 折，最多折 NT$200');
    assert.equal(formatCouponDiscount({ discountType: PERCENT, value: 5, maxDiscount: 200 }, en), '5% off, up to NT$200');
    assert.equal(formatCouponDiscount({ discountType: FIXED, value: 100 }, en), 'NT$100 off');
  });
});

describe('formatCouponCondition', () => {
  it('shows no minimum or the minimum spend', () => {
    assert.equal(formatCouponCondition(0, zh), '無門檻');
    assert.equal(formatCouponCondition(null, zh), '無門檻');
    assert.equal(formatCouponCondition(1000, zh), '滿 NT$1,000 可用');
  });
});

describe('formatShortfall', () => {
  it('tells how much more is needed and the minimum spend', () => {
    assert.equal(formatShortfall({ shortfall: 520, minAmount: 3000 }, zh), '未達門檻：還差 NT$520（滿 NT$3,000 可用）');
    assert.equal(formatShortfall({ shortfall: 520, minAmount: 3000 }, en), 'Below minimum: NT$520 more needed (min. spend NT$3,000)');
  });
});

describe('formatCouponStub', () => {
  it('shows the amount or percent', () => {
    assert.equal(formatCouponStub({ discountType: FIXED, value: 1000 }), '$1,000');
    assert.equal(formatCouponStub({ discountType: PERCENT, value: 5 }), '5%');
  });
});

describe('Taiwan dates', () => {
  // 到期日 2026-12-20 23:59:59 台灣時間 ＝ 2026-12-20T15:59:59Z
  const expiresAt = '2026-12-20T15:59:59Z';

  it('uses the Taiwan date, not the computer time zone', () => {
    assert.equal(formatTaiwanDate(expiresAt), '2026/12/20');
    assert.equal(formatTaiwanDate('2026-12-20T16:00:00Z'), '2026/12/21');
    assert.equal(formatTaiwanDate('not a date'), '');
  });

  it('counts days left in Taiwan dates', () => {
    assert.equal(daysUntilExpiry(expiresAt, new Date('2026-12-09T02:00:00Z')), 11);
    // 台灣 12/20 早上：當天到期
    assert.equal(daysUntilExpiry(expiresAt, new Date('2026-12-20T01:00:00Z')), 0);
    assert.equal(daysUntilExpiry(null), null);
  });

  it('adds days left only when it is close', () => {
    assert.equal(formatCouponExpiry(expiresAt, zh, new Date('2026-12-09T02:00:00Z')), '2026/12/20 到期．剩 11 天');
    assert.equal(formatCouponExpiry(expiresAt, zh, new Date('2026-12-20T01:00:00Z')), '2026/12/20 到期．今天到期');
    assert.equal(formatCouponExpiry(expiresAt, zh, new Date('2026-11-01T02:00:00Z')), '2026/12/20 到期');
    assert.equal(formatCouponExpiry('', zh), '');
  });
});

describe('countCouponsByStatus', () => {
  it('counts each status and ignores unknown ones', () => {
    const counts = countCouponsByStatus([
      { status: 'usable' },
      { status: 'usable' },
      { status: 'used' },
      { status: 'weird' },
      null
    ]);
    assert.deepEqual(counts, { usable: 2, used: 1, expired: 0 });
    assert.deepEqual(countCouponsByStatus(null), { usable: 0, used: 0, expired: 0 });
  });
});
