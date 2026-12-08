import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapPaymentStatus } from './paymentStatus.js';

test('maps the three API payment states', () => {
  assert.deepEqual(mapPaymentStatus('paid'), { labelKey: 'order.paymentStatus.paid', variant: 'paid' });
  assert.deepEqual(mapPaymentStatus('reported'), { labelKey: 'order.paymentStatus.reported', variant: 'info' });
  assert.deepEqual(mapPaymentStatus('unpaid'), { labelKey: 'order.paymentStatus.unpaid', variant: 'pending' });
});

test('falls back to unpaid for unknown or missing values', () => {
  assert.deepEqual(mapPaymentStatus('bad-value'), { labelKey: 'order.paymentStatus.unpaid', variant: 'pending' });
  assert.deepEqual(mapPaymentStatus(undefined), { labelKey: 'order.paymentStatus.unpaid', variant: 'pending' });
});
