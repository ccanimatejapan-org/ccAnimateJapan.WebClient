import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isInviteCodeFormat } from './inviteCodeFormat.js';
import { DEMO_INVITE_CODE, buildDemoInvite } from './inviteDemo.js';

describe('inviteDemo', () => {
  it('uses a code that looks like a real invite code', () => {
    assert.equal(isInviteCodeFormat(DEMO_INVITE_CODE), true);
  });

  it('invited count matches the friend list', () => {
    const invite = buildDemoInvite((key) => key, new Date('2026-12-11T04:00:00Z'));
    assert.equal(invite.enabled, true);
    assert.equal(invite.invitedCount, invite.friends.length);
  });

  it('matches the API shape and shows both friend states', () => {
    const invite = buildDemoInvite((key) => key, new Date('2026-12-11T04:00:00Z'));
    assert.equal(invite.needsProfile, false);
    assert.deepEqual(invite.friends.map((friend) => friend.rewarded), [false, true]);
  });
});
