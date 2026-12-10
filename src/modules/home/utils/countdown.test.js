import test from 'node:test';
import assert from 'node:assert/strict';
import { getDaysLeft } from './countdown.js';

// 2026-12-10 10:00 台灣時間
const now = new Date('2026-12-10T02:00:00Z');

test('getDaysLeft counts Taipei calendar days until the end date', () => {
  assert.equal(getDaysLeft('2026-12-13T15:59:00Z', now), 3); // 12/13 23:59 台灣
  assert.equal(getDaysLeft('2026-12-11T00:00:00+08:00', now), 1);
});

test('getDaysLeft returns 0 when the activity ends later today', () => {
  assert.equal(getDaysLeft('2026-12-10T15:00:00Z', now), 0); // 12/10 23:00 台灣
});

test('getDaysLeft uses Taipei date, not device date, around midnight UTC', () => {
  // 12/10 16:30 UTC＝12/11 00:30 台灣，已經是隔天
  assert.equal(getDaysLeft('2026-12-10T16:30:00Z', now), 1);
});

test('getDaysLeft returns null for past, missing or invalid end times', () => {
  assert.equal(getDaysLeft('2026-12-09T10:00:00+08:00', now), null);
  assert.equal(getDaysLeft(null, now), null);
  assert.equal(getDaysLeft('', now), null);
  assert.equal(getDaysLeft('not a date', now), null);
});
