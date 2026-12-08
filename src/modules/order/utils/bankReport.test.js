import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getBankReportHint,
  getBankReportMode,
  isValidBankLast5,
  normalizeBankLast5Input
} from './bankReport.js';

describe('normalizeBankLast5Input', () => {
  it('keeps only digits and at most 5 of them', () => {
    assert.equal(normalizeBankLast5Input('12a3-4'), '1234');
    assert.equal(normalizeBankLast5Input('1234567890'), '12345');
    assert.equal(normalizeBankLast5Input(' 0 0 1 2 3 '), '00123');
  });

  it('converts full-width digits', () => {
    assert.equal(normalizeBankLast5Input('１２３４５'), '12345');
  });

  it('takes the last 5 digits when a full account number is pasted', () => {
    assert.equal(normalizeBankLast5Input('012-345-678901', { fromPaste: true }), '78901');
    assert.equal(normalizeBankLast5Input('123', { fromPaste: true }), '123');
  });

  it('handles empty values', () => {
    assert.equal(normalizeBankLast5Input(null), '');
    assert.equal(normalizeBankLast5Input(undefined), '');
  });
});

describe('isValidBankLast5', () => {
  it('accepts exactly 5 ASCII digits', () => {
    assert.equal(isValidBankLast5('00123'), true);
    assert.equal(isValidBankLast5('1234'), false);
    assert.equal(isValidBankLast5('123456'), false);
    assert.equal(isValidBankLast5('12a45'), false);
    assert.equal(isValidBankLast5('１２３４５'), false);
    assert.equal(isValidBankLast5(12345), false);
  });
});

describe('getBankReportMode', () => {
  it('shows the form when the backend allows reporting', () => {
    assert.equal(getBankReportMode({ orderStatus: 2, canReportBank: true }), 'form');
    assert.equal(getBankReportMode({ orderStatus: 2, canReportBank: true, subscriberBank: '12345' }), 'form');
  });

  it('shows read-only once it can no longer be changed and a code exists', () => {
    assert.equal(getBankReportMode({ orderStatus: 3, canReportBank: false, subscriberBank: '12345' }), 'readonly');
    assert.equal(getBankReportMode({ orderStatus: 2, canReportBank: false, subscriberBank: '12345' }), 'readonly');
  });

  it('hides for status 1, canceled orders and orders without a code', () => {
    assert.equal(getBankReportMode({ orderStatus: 1, canReportBank: false }), 'hidden');
    assert.equal(getBankReportMode({ orderStatus: 8, canReportBank: false, subscriberBank: '12345' }), 'hidden');
    assert.equal(getBankReportMode({ orderStatus: 5, canReportBank: false, subscriberBank: null }), 'hidden');
    assert.equal(getBankReportMode(null), 'hidden');
  });
});

describe('getBankReportHint', () => {
  it('asks to report when nothing was reported yet', () => {
    assert.deepEqual(getBankReportHint({ canReportBank: true, paymentStatus: 'unpaid' }), { kind: 'todo' });
  });

  it('shows the reported code while waiting for confirmation', () => {
    assert.deepEqual(
      getBankReportHint({ canReportBank: true, paymentStatus: 'reported', subscriberBank: '34512' }),
      { kind: 'reported', code: '34512' }
    );
  });

  it('shows nothing when reporting is not allowed', () => {
    assert.equal(getBankReportHint({ canReportBank: false, paymentStatus: 'paid', subscriberBank: '34512' }), null);
    assert.equal(getBankReportHint(undefined), null);
  });
});
