import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHECKOUT_DRAFT_STORAGE_KEY,
  restorableChoices,
  saveCheckoutDraft,
  takeCheckoutDraft
} from './checkoutDraft.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
}

const DATA = {
  deliveryTypes: [{ id: 1 }, { id: 2 }],
  addresses: [
    { id: 10, deliveryTypeId: 1 },
    { id: 20, deliveryTypeId: 2 }
  ]
};

const CHOICES = {
  methodId: 2,
  addressId: 0,
  newAddress: '台中市西區某路 1 號',
  newAddressName: '公司',
  saveAddress: true,
  recipientPhone: '0911222333'
};

const FORM = { activityIds: [8, 15], ...CHOICES };

let original;

beforeEach(() => {
  original = globalThis.sessionStorage;
  globalThis.sessionStorage = createMemoryStorage();
});

afterEach(() => {
  globalThis.sessionStorage = original;
});

// 存 → 取 → 看還放得回什麼，和結帳頁的順序一樣。
function roundTrip(form, profilePhone = '0900000000', data = DATA) {
  saveCheckoutDraft(form, profilePhone);
  return restorableChoices(takeCheckoutDraft(form.activityIds), data);
}

describe('checkout draft (checkout → profile → checkout)', () => {
  it('gives back the method, new address, save tick and recipient phone', () => {
    assert.deepEqual(roundTrip(FORM), CHOICES);
  });

  it('gives back a saved address choice', () => {
    assert.equal(roundTrip({ ...FORM, addressId: 20 }).addressId, 20);
  });

  it('restores only once', () => {
    saveCheckoutDraft(FORM, '');
    assert.ok(takeCheckoutDraft(FORM.activityIds));
    assert.equal(takeCheckoutDraft(FORM.activityIds), null);
    assert.equal(globalThis.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY), null);
  });

  it('matches the same activities in any order', () => {
    saveCheckoutDraft(FORM, '');
    assert.ok(takeCheckoutDraft([15, 8]));
  });

  it('drops a draft left over from a checkout of other activities', () => {
    for (const activityIds of [[9], [8], [8, 15, 16]]) {
      saveCheckoutDraft(FORM, '');
      assert.equal(takeCheckoutDraft(activityIds), null, String(activityIds));
      assert.equal(takeCheckoutDraft(FORM.activityIds), null, 'gone for good');
    }
  });

  it('never carries the coupon choice', () => {
    saveCheckoutDraft({ ...FORM, couponSelection: { memberCouponId: 5, activityId: 8 } }, '');
    assert.ok(!globalThis.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY).includes('coupon'));
  });

  it('follows the profile phone when the recipient phone was not changed', () => {
    const choices = roundTrip({ ...FORM, recipientPhone: '0900000000' }, '0900000000');
    assert.equal('recipientPhone' in choices, false);
  });

  it('keeps an emptied recipient phone', () => {
    assert.equal(roundTrip({ ...FORM, recipientPhone: '' }).recipientPhone, '');
  });

  it('leaves the address choice to the default when the saved address is gone or moved', () => {
    for (const addressId of [99, 10]) {
      const choices = roundTrip({ ...FORM, addressId });
      assert.equal(choices.methodId, 2);
      assert.equal('addressId' in choices, false, String(addressId));
    }
  });

  it('keeps only the phone when the delivery method no longer exists', () => {
    assert.deepEqual(roundTrip({ ...FORM, methodId: 3 }), { recipientPhone: FORM.recipientPhone });
  });

  it('changes nothing without a draft', () => {
    assert.equal(takeCheckoutDraft([8]), null);
    assert.deepEqual(restorableChoices(null, DATA), {});
  });

  it('treats broken content or a broken storage as no draft', () => {
    globalThis.sessionStorage.setItem(CHECKOUT_DRAFT_STORAGE_KEY, '{oops');
    assert.equal(takeCheckoutDraft([8]), null);

    const fail = () => {
      throw new Error('blocked');
    };
    globalThis.sessionStorage = { getItem: fail, setItem: fail, removeItem: fail };
    assert.doesNotThrow(() => saveCheckoutDraft(FORM, ''));
    assert.equal(takeCheckoutDraft(FORM.activityIds), null);
  });
});
