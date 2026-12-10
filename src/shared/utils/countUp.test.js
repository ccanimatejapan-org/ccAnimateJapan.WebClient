import test from 'node:test';
import assert from 'node:assert/strict';
import { countUpValue } from './countUp.js';

test('countUpValue starts at 0 and ends exactly at the target', () => {
  assert.equal(countUpValue(12, 0), 0);
  assert.equal(countUpValue(12, 1), 12);
});

test('countUpValue eases out and only returns integers', () => {
  const half = countUpValue(10, 0.5);
  assert.equal(Number.isInteger(half), true);
  assert.ok(half > 5, 'ease-out should be past the midpoint at half time');
  assert.ok(half <= 10);
});

test('countUpValue clamps progress and ignores invalid targets', () => {
  assert.equal(countUpValue(7, 2), 7);
  assert.equal(countUpValue(7, -1), 0);
  assert.equal(countUpValue(0, 0.5), 0);
  assert.equal(countUpValue(-3, 0.5), 0);
  assert.equal(countUpValue('abc', 0.5), 0);
});
