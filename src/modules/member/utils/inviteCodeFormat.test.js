import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isInviteCodeFormat, normalizeInviteCode } from './inviteCodeFormat.js';

// 和 WebAPI 測試 InviteTests.IsValidFormat 同一組案例。
const CASES = [
  ['Kq7@Xm3$Tn', true],
  ['Bb2-Cc3@Dd', true],
  ['Kq7@Xm3$T', false], // 9 碼
  ['Kq7@Xm3$Tnn', false], // 11 碼
  ['Iq7@Xm3$Tn', false], // I
  ['Oq7@Xm3$Tn', false], // O
  ['Kl7@Xm3$Tn', false], // l
  ['Ko7@Xm3$Tn', false], // o
  ['Kq0@Xm3$Tn', false], // 0
  ['Kq1@Xm3$Tn', false], // 1
  ['Kq7#Xm3$Tn', false], // 其他符號
  ['Kq7@Xm3 Tn', false], // 中間空白
  ['kq7@xm3$tn', false], // 沒有大寫
  ['KQ7@XM3$TN', false], // 沒有小寫
  ['Kqa@Xmb$Tn', false], // 沒有數字
  ['Kq7aXm3bTn', false], // 沒有符號
  ['', false],
  [null, false],
  [undefined, false]
];

describe('isInviteCodeFormat', () => {
  for (const [code, expected] of CASES) {
    it(`${JSON.stringify(code)} → ${expected}`, () => {
      assert.equal(isInviteCodeFormat(code), expected);
    });
  }

  it('rejects other symbols and full-width characters', () => {
    for (const symbol of ['&', '=', '#', '+', '%', '?', '!', '.', ')', '＠']) {
      assert.equal(isInviteCodeFormat(`Kq7${symbol}Xm3$Tn`), false, symbol);
    }
  });
});

describe('normalizeInviteCode', () => {
  it('trims the ends only and keeps the case', () => {
    assert.equal(normalizeInviteCode('  Kq7@Xm3$Tn \t'), 'Kq7@Xm3$Tn');
    assert.equal(normalizeInviteCode('kq7@Xm3$Tn'), 'kq7@Xm3$Tn');
    assert.equal(normalizeInviteCode('   '), '');
    assert.equal(normalizeInviteCode(null), '');
  });
});
