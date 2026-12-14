import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { POINT_LEDGER_REASON } from '../../../shared/constants/pointLedger.js';
import { DEMO_POINT_BALANCE, buildDemoPointCard } from './pointDemo.js';

describe('pointDemo', () => {
  const card = buildDemoPointCard((key) => key, new Date('2026-12-11T04:00:00Z'));

  it('ledger adds up to the balance', () => {
    assert.equal(card.balance, DEMO_POINT_BALANCE);
    assert.equal(card.items.reduce((sum, item) => sum + item.delta, 0), DEMO_POINT_BALANCE);
  });

  it('gives 1 point per activity, like the real rule', () => {
    const issued = card.items.filter((item) => item.reason === POINT_LEDGER_REASON.ACTIVITY_ISSUED);
    assert.ok(issued.length > 0);
    assert.ok(issued.every((item) => item.delta === 1));
  });

  it('has one rule the balance can redeem and one it cannot', () => {
    assert.ok(card.rules.some((rule) => rule.points <= card.balance));
    assert.ok(card.rules.some((rule) => rule.points > card.balance));
  });
});
