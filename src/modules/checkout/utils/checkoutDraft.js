// 結帳頁按邀請碼提醒的「去填寫」要離開一趟，回來時結帳頁是全新的：
// 先把顧客選的配送內容記在 sessionStorage，回來放回去。
// 優惠券的選擇刻意不記：回來後照預設重新挑，剛拿到的券才選得到。
// storage 丟錯（無痕模式等）一律當作沒有，畫面回到預設值。
export const CHECKOUT_DRAFT_STORAGE_KEY = 'ccAnimateJapan.checkoutDraft';

// 一起記下這次結帳的活動：沒回來、之後結帳別的活動時，不能把舊的地址和電話帶過去。
// 收件電話沒改過（和會員資料一樣）就不記，回來時跟著會員資料（可能剛在資料頁換了號碼）。
export function saveCheckoutDraft(form, profilePhone) {
  const draft = {
    activities: activityKey(form.activityIds),
    methodId: form.methodId,
    addressId: form.addressId,
    newAddress: form.newAddress,
    newAddressName: form.newAddressName,
    saveAddress: form.saveAddress,
    recipientPhone: form.recipientPhone === (profilePhone || '') ? null : form.recipientPhone
  };
  try {
    globalThis.sessionStorage.setItem(CHECKOUT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // 記不住就算了，回來時是預設值。
  }
}

function activityKey(activityIds) {
  return [...activityIds].sort((a, b) => a - b).join(',');
}

// 讀出來就清掉（只放回一次）。沒有、內容壞掉，或是別的活動那次結帳記的都回 null。
export function takeCheckoutDraft(activityIds) {
  try {
    const raw = globalThis.sessionStorage.getItem(CHECKOUT_DRAFT_STORAGE_KEY);
    globalThis.sessionStorage.removeItem(CHECKOUT_DRAFT_STORAGE_KEY);
    const draft = JSON.parse(raw);
    return draft?.activities === activityKey(activityIds) ? draft : null;
  } catch {
    return null;
  }
}

// 記下的內容裡現在還放得回去的部分；沒出現在回傳值的欄位＝維持結帳頁的預設。
export function restorableChoices(draft, { deliveryTypes, addresses }) {
  const choices = {};
  if (!draft) return choices;
  if (typeof draft.recipientPhone === 'string') choices.recipientPhone = draft.recipientPhone;

  // 物流方式已經拿掉：地址欄位是跟著物流方式的，一起不放回。
  if (!deliveryTypes.some((type) => type.id === draft.methodId)) return choices;
  choices.methodId = draft.methodId;
  choices.newAddress = String(draft.newAddress || '');
  choices.newAddressName = String(draft.newAddressName || '');
  choices.saveAddress = draft.saveAddress === true;

  // 0 是「使用新地址」；常用地址可能剛在地址簿被刪掉或改了物流方式。
  const stillSaved = addresses.some(
    (address) => address.id === draft.addressId && address.deliveryTypeId === draft.methodId
  );
  if (draft.addressId === 0 || stillSaved) choices.addressId = draft.addressId;
  return choices;
}
