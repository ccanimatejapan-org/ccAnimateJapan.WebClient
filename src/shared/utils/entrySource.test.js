import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasPendingLiffState, isOfficialAccountEntry, readInviteParam } from './entrySource.js';

describe('isOfficialAccountEntry', () => {
  it('detects from=oa on the real URL', () => {
    assert.equal(isOfficialAccountEntry({ from: 'oa' }), true);
    assert.equal(isOfficialAccountEntry({ from: ['oa', 'x'] }), true);
  });

  it('detects from=oa inside liff.state', () => {
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?from=oa' }), true);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '?from=oa' }), true);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?report=bank&from=oa#bank' }), true);
  });

  it('decodes a still-encoded liff.state', () => {
    assert.equal(isOfficialAccountEntry({ 'liff.state': '%2Forders%2F1%3Ffrom%3Doa' }), true);
  });

  it('returns false for other entries', () => {
    assert.equal(isOfficialAccountEntry({}), false);
    assert.equal(isOfficialAccountEntry({ from: 'friend' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?from=other' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '%E0%A4%A' }), false);
    assert.equal(isOfficialAccountEntry(null), false);
    assert.equal(isOfficialAccountEntry(), false);
  });
});

describe('hasPendingLiffState', () => {
  it('is true only when liff.state has a value', () => {
    assert.equal(hasPendingLiffState({ 'liff.state': '/orders/1' }), true);
    assert.equal(hasPendingLiffState({ 'liff.state': '' }), false);
    assert.equal(hasPendingLiffState({ from: 'oa' }), false);
    assert.equal(hasPendingLiffState(undefined), false);
  });
});

describe('readInviteParam', () => {
  const CODE = 'Kq7@Xm3$Tn';
  const ENCODED = encodeURIComponent(CODE);

  it('encodes @ and $ so they survive the share link', () => {
    assert.equal(ENCODED, 'Kq7%40Xm3%24Tn');
    assert.equal(decodeURIComponent(ENCODED), CODE);
    assert.equal(new URLSearchParams(`invite=${ENCODED}`).get('invite'), CODE);
    assert.equal(new URLSearchParams(`invite=${encodeURIComponent('a-B2@c$Dk9')}`).get('invite'), 'a-B2@c$Dk9');
  });

  it('reads invite from the real URL (vue-router already decoded it)', () => {
    assert.equal(readInviteParam({ invite: CODE }), CODE);
    assert.equal(readInviteParam({ invite: [CODE, 'other'] }), CODE);
    assert.equal(readInviteParam({ invite: `  ${CODE} ` }), CODE);
  });

  it('reads invite inside liff.state', () => {
    // liff.line.me/{id}?invite=Kq7%40Xm3%24Tn → endpoint?liff.state=%3Finvite%3DKq7%2540Xm3%2524Tn
    assert.equal(readInviteParam({ 'liff.state': `?invite=${ENCODED}` }), CODE);
    assert.equal(readInviteParam({ 'liff.state': `/member/profile?from=oa&invite=${ENCODED}#x` }), CODE);
    assert.equal(readInviteParam({ 'liff.state': encodeURIComponent(`?invite=${ENCODED}`) }), CODE);
  });

  it('keeps the case of the code', () => {
    assert.equal(readInviteParam({ invite: 'kq7@xm3$tn' }), 'kq7@xm3$tn');
  });

  it('prefers the real URL over liff.state', () => {
    assert.equal(readInviteParam({ invite: CODE, 'liff.state': '?invite=Other' }), CODE);
  });

  it('returns null when there is no invite', () => {
    assert.equal(readInviteParam({}), null);
    assert.equal(readInviteParam({ invite: '   ' }), null);
    assert.equal(readInviteParam({ 'liff.state': '/orders/1?from=oa' }), null);
    assert.equal(readInviteParam({ 'liff.state': '%E0%A4%A' }), null);
    assert.equal(readInviteParam(null), null);
    assert.equal(readInviteParam(), null);
  });

  it('does not change the from=oa check', () => {
    const query = { 'liff.state': `/orders/1?from=oa&invite=${ENCODED}` };
    assert.equal(isOfficialAccountEntry(query), true);
    assert.equal(readInviteParam(query), CODE);
  });
});
