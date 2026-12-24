import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readPendingInvite, savePendingInvite } from '../../../shared/utils/pendingInvite.js';
import { ApiResponseError } from '../../../shared/api/apiResponse.js';
import {
  canEnterInviteCode,
  forgetPendingInviteAfterSave,
  getInviteRejectReason,
  INVITE_REASON,
  inviteReasonMessageKey,
  resolvePendingInvite,
  shouldCheckInviteCode,
  withInviteCode
} from './inviteProfile.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
}

const OPEN = { canEnterInviteCode: true, inviteCodeClosedReason: null };
const USED = { canEnterInviteCode: false, inviteCodeClosedReason: 'alreadyUsed' };
const DISABLED = { canEnterInviteCode: false, inviteCodeClosedReason: 'disabled' };

describe('canEnterInviteCode (field shown only when the API says so)', () => {
  it('is true only for canEnterInviteCode === true', () => {
    assert.equal(canEnterInviteCode(OPEN), true);
    assert.equal(canEnterInviteCode(USED), false);
    assert.equal(canEnterInviteCode(DISABLED), false);
    assert.equal(canEnterInviteCode({}), false);
    assert.equal(canEnterInviteCode(null), false);
  });
});

describe('resolvePendingInvite', () => {
  let original;

  beforeEach(() => {
    original = globalThis.localStorage;
    globalThis.localStorage = createMemoryStorage();
    savePendingInvite('Kq7@Xm3$Tn', 0);
  });

  afterEach(() => {
    globalThis.localStorage = original;
  });

  it('prefills the pending code when the member can enter one', () => {
    assert.equal(resolvePendingInvite(OPEN, 1), 'Kq7@Xm3$Tn');
    assert.equal(readPendingInvite(1), 'Kq7@Xm3$Tn');
  });

  it('clears the pending code on alreadyUsed', () => {
    assert.equal(resolvePendingInvite(USED, 1), '');
    assert.equal(readPendingInvite(1), null);
  });

  it('keeps the pending code on disabled', () => {
    assert.equal(resolvePendingInvite(DISABLED, 1), '');
    assert.equal(readPendingInvite(1), 'Kq7@Xm3$Tn');
  });

  it('returns empty when nothing is pending', () => {
    globalThis.localStorage = createMemoryStorage();
    assert.equal(resolvePendingInvite(OPEN), '');
  });
});

describe('forgetPendingInviteAfterSave', () => {
  let original;
  const payload = { name: '張雅婷', email: 'a@b.c', phone: '0912345678' };

  beforeEach(() => {
    original = globalThis.localStorage;
    globalThis.localStorage = createMemoryStorage();
    savePendingInvite('Kq7@Xm3$Tn', 0);
  });

  afterEach(() => {
    globalThis.localStorage = original;
  });

  it('forgets the code once it was sent with the save', () => {
    forgetPendingInviteAfterSave({ ...payload, inviteCode: 'Kq7@Xm3$Tn' }, { offered: true });
    assert.equal(readPendingInvite(1), null);
  });

  it('forgets the code when the field was offered and the member emptied it', () => {
    forgetPendingInviteAfterSave(payload, { offered: true });
    assert.equal(readPendingInvite(1), null);
  });

  it('keeps the code when the field was not offered (e.g. invites switched off)', () => {
    forgetPendingInviteAfterSave(payload, { offered: false });
    forgetPendingInviteAfterSave(payload);
    assert.equal(readPendingInvite(1), 'Kq7@Xm3$Tn');
  });
});

describe('getInviteRejectReason', () => {
  it('reads data.reason from a 400', () => {
    for (const reason of ['notFound', 'ownCode', 'alreadyUsed', 'disabled']) {
      assert.equal(getInviteRejectReason(new ApiResponseError('x', '400', { reason })), reason);
    }
  });

  it('treats 429 as tooManyAttempts', () => {
    assert.equal(getInviteRejectReason(new ApiResponseError('x', '429', { reason: 'tooManyAttempts' })), 'tooManyAttempts');
    assert.equal(getInviteRejectReason(new ApiResponseError('x', '429')), 'tooManyAttempts');
  });

  it('returns null for other errors (e.g. birthday locked, network)', () => {
    assert.equal(getInviteRejectReason(new ApiResponseError('生日填寫後不能修改', '400')), null);
    assert.equal(getInviteRejectReason(new ApiResponseError('x', '409', { reason: 'couponUnavailable' })), null);
    assert.equal(getInviteRejectReason(new Error('Network Error')), null);
    assert.equal(getInviteRejectReason(null), null);
  });
});

describe('inviteReasonMessageKey', () => {
  it('maps reasons to i18n keys and falls back to notFound', () => {
    assert.equal(inviteReasonMessageKey(INVITE_REASON.OWN_CODE), 'member.invite.reason.ownCode');
    assert.equal(inviteReasonMessageKey('weird'), 'member.invite.reason.notFound');
  });
});

describe('shouldCheckInviteCode', () => {
  it('checks only a well-formed code (ends trimmed)', () => {
    assert.equal(shouldCheckInviteCode(' Kq7@Xm3$Tn '), true);
    assert.equal(shouldCheckInviteCode('Kq7@Xm3$T'), false);
    assert.equal(shouldCheckInviteCode('kq7@xm3$tn'), false);
    assert.equal(shouldCheckInviteCode(''), false);
  });
});

describe('withInviteCode', () => {
  const payload = { name: '張雅婷', email: 'a@b.c', phone: '0912345678' };

  it('adds the trimmed code only when the member can enter one', () => {
    assert.deepEqual(withInviteCode(payload, { canEnter: true, code: ' Kq7@Xm3$Tn ' }), { ...payload, inviteCode: 'Kq7@Xm3$Tn' });
  });

  it('never sends a code when the member cannot enter one or left it blank', () => {
    assert.deepEqual(withInviteCode(payload, { canEnter: false, code: 'Kq7@Xm3$Tn' }), payload);
    assert.deepEqual(withInviteCode(payload, { canEnter: true, code: '   ' }), payload);
    assert.deepEqual(withInviteCode({ ...payload, inviteCode: 'old' }, { canEnter: false }), payload);
  });
});
