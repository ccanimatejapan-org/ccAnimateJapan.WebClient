import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getMaxBirthday, isRealDate, isValidBirthday, MIN_BIRTHDAY, toBirthdayPayload } from './birthday.js';

// 台灣 2026-12-09 早上（UTC 前一天晚上）
const now = new Date('2026-12-08T23:30:00Z');

describe('isRealDate', () => {
  it('accepts real yyyy-MM-dd dates only', () => {
    assert.equal(isRealDate('2000-02-29'), true);
    assert.equal(isRealDate('2001-02-29'), false);
    assert.equal(isRealDate('2000-2-9'), false);
    assert.equal(isRealDate('2000/02/09'), false);
    assert.equal(isRealDate(null), false);
  });
});

describe('isValidBirthday', () => {
  it('allows an empty birthday', () => {
    assert.equal(isValidBirthday('', now), true);
    assert.equal(isValidBirthday(null, now), true);
  });

  it('allows dates from 1900-01-01 to today in Taiwan', () => {
    assert.equal(getMaxBirthday(now), '2026-12-09');
    assert.equal(isValidBirthday(MIN_BIRTHDAY, now), true);
    assert.equal(isValidBirthday('2026-12-09', now), true);
    assert.equal(isValidBirthday('1995-06-15', now), true);
  });

  it('rejects future dates, dates before 1900 and impossible dates', () => {
    assert.equal(isValidBirthday('2026-12-10', now), false);
    assert.equal(isValidBirthday('1899-12-31', now), false);
    assert.equal(isValidBirthday('1995-02-30', now), false);
  });
});

describe('toBirthdayPayload', () => {
  it('does not send the birthday once it is locked', () => {
    assert.equal(toBirthdayPayload('1995-06-15', true), undefined);
  });

  it('sends the date, or null when left empty', () => {
    assert.equal(toBirthdayPayload('1995-06-15', false), '1995-06-15');
    assert.equal(toBirthdayPayload('', false), null);
    assert.equal(toBirthdayPayload(null, false), null);
  });
});
