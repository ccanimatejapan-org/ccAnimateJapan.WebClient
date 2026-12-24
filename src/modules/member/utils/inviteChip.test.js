import test from 'node:test';
import assert from 'node:assert/strict';
import { getInviteChip } from './inviteChip.js';

test('邀請功能沒開或讀不到時不顯示', () => {
  assert.equal(getInviteChip(null), null);
  assert.equal(getInviteChip(undefined), null);
  assert.equal(getInviteChip({ enabled: false, inviteCode: 'Gift-2468a' }), null);
});

test('還沒填資料的人顯示去填資料', () => {
  assert.deepEqual(getInviteChip({ enabled: true, needsProfile: true, inviteCode: null }), { kind: 'needsProfile' });
});

test('有邀請碼就顯示邀請碼', () => {
  assert.deepEqual(getInviteChip({ enabled: true, needsProfile: false, inviteCode: 'Gift-2468a' }), {
    kind: 'code',
    code: 'Gift-2468a'
  });
});

test('開著但沒有邀請碼時不顯示空白', () => {
  assert.equal(getInviteChip({ enabled: true, needsProfile: false, inviteCode: '' }), null);
});
