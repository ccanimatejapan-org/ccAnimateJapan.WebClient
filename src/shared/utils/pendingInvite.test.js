import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  clearPendingInvite,
  PENDING_INVITE_STORAGE_KEY,
  PENDING_INVITE_TTL_MS,
  readPendingInvite,
  rememberPendingInvite,
  savePendingInvite
} from './pendingInvite.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    store,
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('SecurityError');
  },
  removeItem() {
    throw new Error('SecurityError');
  }
};

describe('pendingInvite', () => {
  let original;
  let storage;

  beforeEach(() => {
    original = globalThis.localStorage;
    storage = createMemoryStorage();
    globalThis.localStorage = storage;
  });

  afterEach(() => {
    globalThis.localStorage = original;
  });

  it('reads back a saved code', () => {
    assert.equal(savePendingInvite('Kq7@Xm3$Tn', 1000), true);
    assert.equal(readPendingInvite(2000), 'Kq7@Xm3$Tn');
    assert.deepEqual(JSON.parse(storage.store.get(PENDING_INVITE_STORAGE_KEY)), { code: 'Kq7@Xm3$Tn', savedAt: 1000 });
  });

  it('keeps the code for 7 days, then drops and deletes it', () => {
    savePendingInvite('Kq7@Xm3$Tn', 0);
    assert.equal(readPendingInvite(PENDING_INVITE_TTL_MS), 'Kq7@Xm3$Tn');
    assert.equal(readPendingInvite(PENDING_INVITE_TTL_MS + 1), null);
    assert.equal(storage.store.has(PENDING_INVITE_STORAGE_KEY), false);
  });

  it('overwrites the old code with a new one', () => {
    savePendingInvite('Kq7@Xm3$Tn', 0);
    savePendingInvite('Ab2-cDe3@F', PENDING_INVITE_TTL_MS);
    assert.equal(readPendingInvite(PENDING_INVITE_TTL_MS + 10), 'Ab2-cDe3@F');
  });

  it('ignores empty or absurdly long codes', () => {
    assert.equal(savePendingInvite('   '), false);
    assert.equal(savePendingInvite(null), false);
    assert.equal(savePendingInvite('x'.repeat(65)), false);
    assert.equal(storage.store.size, 0);
  });

  it('drops a broken entry', () => {
    storage.setItem(PENDING_INVITE_STORAGE_KEY, '{not json');
    assert.equal(readPendingInvite(), null);
    assert.equal(storage.store.has(PENDING_INVITE_STORAGE_KEY), false);

    storage.setItem(PENDING_INVITE_STORAGE_KEY, JSON.stringify({ code: 'Kq7@Xm3$Tn' }));
    assert.equal(readPendingInvite(), null);
  });

  it('treats a throwing localStorage as empty', () => {
    globalThis.localStorage = throwingStorage;
    assert.equal(savePendingInvite('Kq7@Xm3$Tn'), false);
    assert.equal(readPendingInvite(), null);
    assert.doesNotThrow(() => clearPendingInvite());
  });

  it('treats a missing localStorage as empty', () => {
    globalThis.localStorage = undefined;
    assert.equal(savePendingInvite('Kq7@Xm3$Tn'), false);
    assert.equal(readPendingInvite(), null);
    assert.doesNotThrow(() => clearPendingInvite());
  });

  it('clearPendingInvite removes the code', () => {
    savePendingInvite('Kq7@Xm3$Tn');
    clearPendingInvite();
    assert.equal(readPendingInvite(), null);
  });

  it('remembers invite from the entry URL, including liff.state', () => {
    assert.equal(rememberPendingInvite({ from: 'oa' }, 0), false);
    assert.equal(readPendingInvite(0), null);

    assert.equal(rememberPendingInvite({ 'liff.state': '?invite=Kq7%40Xm3%24Tn' }, 0), true);
    assert.equal(readPendingInvite(0), 'Kq7@Xm3$Tn');

    rememberPendingInvite({ invite: 'Ab2-cDe3@F' }, 1);
    assert.equal(readPendingInvite(1), 'Ab2-cDe3@F');
  });
});
