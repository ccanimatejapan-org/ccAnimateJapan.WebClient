import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DISCOUNT_TYPE } from './couponTypes.js';
import { POINT_LEDGER_REASON } from './pointLedger.js';

test('coupon / point codes mirror AdminAPI STATUS_CODES groups 12 and 13', () => {
  assert.deepEqual(Object.values(DISCOUNT_TYPE), [1, 2]);
  assert.deepEqual(Object.values(POINT_LEDGER_REASON), [1, 2, 3, 4]);
});
