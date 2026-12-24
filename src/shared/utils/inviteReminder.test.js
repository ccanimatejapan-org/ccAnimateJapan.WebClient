import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_NAMES } from '../constants/routes.js';
import { buildProfileFromCheckout, resolveCheckoutReturn, shouldRemindInviteCode } from './inviteReminder.js';

describe('shouldRemindInviteCode (checkout reminder)', () => {
  it('reminds everyone who can still enter a code, remembered code or not', () => {
    assert.equal(shouldRemindInviteCode({ canEnterInviteCode: true, inviteCodeClosedReason: null }), true);
  });

  it('stays quiet when the member cannot enter a code', () => {
    assert.equal(shouldRemindInviteCode({ canEnterInviteCode: false, inviteCodeClosedReason: 'alreadyUsed' }), false);
    assert.equal(shouldRemindInviteCode({ canEnterInviteCode: false, inviteCodeClosedReason: 'disabled' }), false);
    assert.equal(shouldRemindInviteCode({}), false);
    assert.equal(shouldRemindInviteCode(null), false);
  });
});

describe('checkout → profile → checkout', () => {
  it('goes to the profile page carrying the selected activities', () => {
    assert.deepEqual(buildProfileFromCheckout([8, 15]), {
      name: ROUTE_NAMES.MEMBER_PROFILE,
      query: { checkout: '8,15' }
    });
  });

  it('returns to the checkout with the same activities', () => {
    const profile = buildProfileFromCheckout([8, 15]);
    assert.deepEqual(resolveCheckoutReturn(profile.query), {
      name: ROUTE_NAMES.CHECKOUT,
      query: { activities: '8,15' }
    });
  });

  it('does not return when the profile page was opened any other way', () => {
    assert.equal(resolveCheckoutReturn({}), null);
    assert.equal(resolveCheckoutReturn(undefined), null);
    assert.equal(resolveCheckoutReturn(buildProfileFromCheckout([]).query), null);
  });

  it('never takes a URL or path from the query', () => {
    for (const value of ['https://evil.example', '//evil.example', '/checkout', '8,15&x=1', '8,', 'javascript:alert(1)']) {
      assert.equal(resolveCheckoutReturn({ checkout: value }), null, value);
    }
    assert.equal(resolveCheckoutReturn({ checkout: ['8', '15'] }), null);
    assert.equal(resolveCheckoutReturn({ returnTo: '/orders', redirect: 'https://evil.example' }), null);
  });
});
