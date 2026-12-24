<template>
  <section class="section narrow-section checkout">
    <header class="page-head">
      <p class="eyebrow">{{ t('checkout.eyebrow') }}</p>
      <h1>{{ t('checkout.title') }}</h1>
      <p class="page-head__desc">{{ t('checkout.subtitle') }}</p>
    </header>

    <div v-if="ready" class="checkout__layout">
      <div class="checkout__main">
        <!-- 還能填邀請碼的人都提醒：下單後就不能填了。只是提醒，不擋下單。 -->
        <div v-if="showInviteReminder" class="notice checkout__invite-reminder">
          <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
          <span>{{ t('checkout.inviteReminder.message') }}</span>
          <AppButton variant="secondary" :disabled="isSubmitting" @click="fillInviteCode">
            {{ t('checkout.inviteReminder.action') }}
          </AppButton>
        </div>

        <div class="checkout__block panel">
          <h2 class="panel__title">{{ t('checkout.chooseMethod') }}</h2>
          <DeliveryMethodPicker v-model="selectedMethodId" :delivery-types="deliveryTypes" />
        </div>

        <div class="checkout__block panel">
          <h2 class="panel__title">{{ t('checkout.chooseAddress') }}</h2>
          <template v-if="needsAddress">
            <AddressPicker v-model="selectedAddressId" :addresses="methodAddresses" />
            <div v-if="usingNew" class="checkout__new-address">
              <input
                class="checkout__field"
                v-model="newAddress"
                :maxlength="ADDRESS_MAX_LENGTH"
                :placeholder="addressPlaceholder"
                :aria-label="t('checkout.chooseAddress')"
              />
              <label class="checkout__save">
                <input v-model="saveAddress" type="checkbox" />
                <span>{{ t('checkout.saveAsAddress') }}</span>
              </label>
              <input
                v-if="saveAddress"
                class="checkout__field"
                v-model="newAddressName"
                :maxlength="ADDRESS_NAME_MAX_LENGTH"
                :placeholder="labelPlaceholder"
                :aria-label="t('member.label')"
              />
            </div>
          </template>
          <p v-else class="notice">
            <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
            <span>{{ t('checkout.noAddressNeeded') }}</span>
          </p>
        </div>

        <div class="checkout__block panel">
          <h2 class="panel__title">
            <label for="checkout-recipient-phone">{{ t('checkout.recipientPhone') }}</label>
          </h2>
          <input
            id="checkout-recipient-phone"
            class="checkout__field"
            v-model="recipientPhone"
            :maxlength="PHONE_MAX_LENGTH"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
          />
        </div>

        <div v-if="showCouponBlock" class="checkout__block panel">
          <h2 class="panel__title">{{ t('checkout.coupon.title') }}</h2>
          <CheckoutCouponPicker
            :model-value="couponSelection"
            :options="couponOptions"
            :loading="couponLoading"
            :failed="couponFailed"
            :notice="couponNotice"
            @update:model-value="onCouponChange"
            @retry="loadCouponOptions"
          />
        </div>
      </div>

      <aside class="checkout__summary panel">
        <h2 class="panel__title">{{ t('checkout.summary') }}</h2>
        <div class="checkout__groups">
          <div
            v-for="group in cart.selectedGroups"
            :key="group.activityId"
            class="checkout__group"
          >
            <div class="summary-row checkout__group-row">
              <span>{{ group.activityName || t("activity.unnamed") }}</span>
              <AppPrice :value="group.subtotal" />
            </div>
            <div v-if="couponDiscount > 0 && couponSelection?.activityId === group.activityId" class="summary-row checkout__group-row checkout__discount">
              <span>{{ t('checkout.coupon.summaryLine', { name: couponName }) }}</span>
              <span>−<AppPrice :value="couponDiscount" /></span>
            </div>
            <OfficialShippingCard
              class="checkout__group-shipping"
              :is-pre-order="group.activityIsPreOrder"
              :start-time="group.officialShippingStartTime"
              :end-time="group.officialShippingEndTime"
              variant="compact"
            />
          </div>
        </div>
        <RouterLink class="checkout__edit-selection" :to="{ name: ROUTE_NAMES.CART }">
          {{ t('checkout.editSelection') }}
        </RouterLink>
        <p v-if="cart.selection.activityCount" class="notice">
          {{ t('checkout.splitNotice', { count: cart.selection.activityCount }) }}
        </p>
        <div class="summary-row">
          <span>{{ t('cart.totalQuantity') }}</span>
          <strong>{{ cart.selection.totalQuantity }}</strong>
        </div>
        <div class="summary-row" :class="{ checkout__total: couponDiscount === 0 }">
          <span>{{ t('cart.subtotal') }}</span>
          <AppPrice :value="cart.selection.subtotal" />
        </div>
        <template v-if="couponDiscount > 0">
          <div class="summary-row checkout__discount">
            <span>{{ t('checkout.coupon.discountTotal') }}</span>
            <span>−<AppPrice :value="couponDiscount" /></span>
          </div>
          <div class="summary-row checkout__total">
            <span>{{ t('checkout.coupon.payable') }}</span>
            <AppPrice :value="payableTotal" />
          </div>
          <p class="checkout__hint">{{ t('checkout.coupon.previewHint') }}</p>
        </template>
        <AppButton class="checkout__submit" :disabled="isSubmitting || couponLoading" @click="placeOrder">
          {{ isSubmitting ? t('checkout.submitting') : t('checkout.placeOrder') }}
        </AppButton>
      </aside>
    </div>
    <AppLoading v-else :label="t('common.loading')" />
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import OfficialShippingCard from '@/shared/components/OfficialShippingCard.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { ADDRESS_KIND, requiresAddress } from '@/shared/constants/addressKind';
import { ADDRESS_MAX_LENGTH, ADDRESS_NAME_MAX_LENGTH, PHONE_MAX_LENGTH } from '@/shared/constants/inputLimits';
import { useUiStore } from '@/shared/stores/uiStore';
import { buildProfileFromCheckout, shouldRemindInviteCode } from '@/shared/utils/inviteReminder';
import { useCartStore } from '@/modules/cart/stores/cartStore';
import { parseActivityIds } from '@/modules/cart/utils/cartSelection';
import { getAddresses, getDeliveryTypes, getProfile } from '@/modules/member/api/memberApi';
import { createOrderFromCartItems } from '@/modules/order/api/orderApi';
import { buildNewOrderMessages } from '@/modules/order/utils/orderLineCards';
import { buildLiffUrl, sendToOfficialAccount } from '@/shared/composables/liffClient';
import { getCouponOptions } from '@/modules/coupon/api/couponApi';
import CheckoutCouponPicker from '@/modules/coupon/components/CheckoutCouponPicker.vue';
import {
  buildCouponRequest,
  findCoupon,
  getCoupons,
  getDefaultSelection,
  getSelectionDiscount,
  reconcileSelection
} from '@/modules/coupon/utils/couponPicker';
import DeliveryMethodPicker from '../components/DeliveryMethodPicker.vue';
import AddressPicker from '../components/AddressPicker.vue';
import { restorableChoices, saveCheckoutDraft, takeCheckoutDraft } from '../utils/checkoutDraft';
import { buildPartialFailureMessage, formatCouponRejection, getCouponRejection } from '../utils/couponCheckout';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const ui = useUiStore();
const cart = useCartStore();

const ready = ref(false);
const isSubmitting = ref(false);
const deliveryTypes = ref([]);
const addresses = ref([]);
const profile = ref(null);

const selectedMethodId = ref(null);
const selectedAddressId = ref(0);
const newAddress = ref('');
const newAddressName = ref('');
const saveAddress = ref(false);
const recipientPhone = ref('');

// 優惠券：選項由後端試算（coupon-options），selection 為 { memberCouponId, activityId } 或 null（不使用）。
const couponOptions = ref(null);
const couponSelection = ref(null);
const couponLoading = ref(false);
const couponFailed = ref(false);
const couponChoseNone = ref(false);
const couponNotice = ref('');
let couponRequestId = 0;

const checkoutActivityIds = computed(() => cart.selectedGroups.map((group) => group.activityId));
const showInviteReminder = computed(() => shouldRemindInviteCode(profile.value));
const couponDiscount = computed(() => getSelectionDiscount(couponOptions.value, couponSelection.value));
const couponName = computed(() => findCoupon(couponOptions.value, couponSelection.value?.memberCouponId)?.name || '');
const payableTotal = computed(() => Math.max(0, cart.selection.subtotal - couponDiscount.value));
// 沒有任何券（也沒在載入、沒出錯）就不顯示這一區。
const showCouponBlock = computed(
  () => couponLoading.value || couponFailed.value || Boolean(couponNotice.value) || getCoupons(couponOptions.value).length > 0
);

const selectedMethod = computed(() => deliveryTypes.value.find((type) => type.id === selectedMethodId.value) || null);
const selectedKind = computed(() => selectedMethod.value?.addressKind ?? ADDRESS_KIND.NONE);
const needsAddress = computed(() => requiresAddress(selectedKind.value));
const methodAddresses = computed(() =>
  addresses.value.filter((address) => address.deliveryTypeId === selectedMethodId.value)
);
const usingNew = computed(() => selectedAddressId.value === 0);
const addressPlaceholder = computed(() =>
  selectedKind.value === ADDRESS_KIND.STORE_PICKUP ? t('member.addressHint.store') : t('member.addressHint.home')
);
const labelPlaceholder = computed(() =>
  selectedKind.value === ADDRESS_KIND.STORE_PICKUP ? t('member.labelHint.store') : t('member.labelHint.home')
);

watch(selectedMethodId, () => {
  const preferred = methodAddresses.value.find((address) => address.isDefault) || methodAddresses.value[0];
  selectedAddressId.value = preferred ? preferred.id : 0;
  newAddress.value = '';
  newAddressName.value = '';
  saveAddress.value = false;
});

onMounted(async () => {
  await cart.ensureHydrated();

  if (!cart.items.length) {
    router.replace({ name: ROUTE_NAMES.CART });
    return;
  }

  // 要結帳的活動以網址 ?activities= 為準（重新整理也不會遺失）；已不在購物車或已不能結帳的會被略過。
  // 一個都不剩就回購物車重選，絕不退回成整台購物車結帳。
  cart.setSelection(parseActivityIds(route.query.activities));
  if (!cart.selection.activityCount) {
    ui.showToast({ title: t('checkout.title'), message: t('cart.selectToCheckout') });
    router.replace({ name: ROUTE_NAMES.CART });
    return;
  }

  try {
    const [types, profileData, addressList] = await Promise.all([getDeliveryTypes(), getProfile(), getAddresses()]);
    deliveryTypes.value = types;
    profile.value = profileData;
    addresses.value = addressList;
  } catch (error) {
    ui.showToast({ title: t('member.saveFailed'), message: t('member.loadFailed') });
    return;
  }

  if (!profile.value?.email || !profile.value?.name || !profile.value?.phone) {
    ui.showToast({ title: t('member.profile'), message: t('member.completeProfileFirst') });
    router.replace({ name: ROUTE_NAMES.MEMBER_PROFILE });
    return;
  }

  recipientPhone.value = profile.value.phone || '';
  // 從邀請碼提醒去了一趟會員資料頁回來：放回剛剛選的配送內容。
  const draft = takeCheckoutDraft(parseActivityIds(route.query.activities));
  const choices = restorableChoices(draft, { deliveryTypes: deliveryTypes.value, addresses: addresses.value });
  selectedMethodId.value = choices.methodId ?? deliveryTypes.value[0]?.id ?? null;
  // 換物流方式的 watch 會清空地址欄位，等它跑完再放回去。
  await nextTick();
  applyChoices(choices);
  ready.value = true;
  loadCouponOptions();
});

function applyChoices(choices) {
  const fields = { addressId: selectedAddressId, newAddress, newAddressName, saveAddress, recipientPhone };
  for (const [key, field] of Object.entries(fields)) {
    if (key in choices) field.value = choices[key];
  }
}

// 第一次載入帶入最划算的組合；之後重拿（例如送出時券被拒）時保留仍有效的選擇或顧客選的「不使用」。
async function loadCouponOptions() {
  const requestId = ++couponRequestId;
  const isFirstLoad = couponOptions.value === null;
  couponLoading.value = true;
  couponFailed.value = false;
  try {
    const options = await getCouponOptions(checkoutActivityIds.value);
    if (requestId !== couponRequestId) return;
    couponOptions.value = options;
    couponSelection.value = isFirstLoad
      ? getDefaultSelection(options)
      : reconcileSelection(options, couponSelection.value, { choseNone: couponChoseNone.value });
  } catch (error) {
    if (requestId !== couponRequestId) return;
    console.warn('[checkout] load coupon options failed', error);
    couponFailed.value = true;
    couponOptions.value = null;
    couponSelection.value = null;
  } finally {
    if (requestId === couponRequestId) couponLoading.value = false;
  }
}

// 去會員資料頁填邀請碼（有記住的碼會自動帶入），帶著這次勾選的活動，存好後回到這裡。
function fillInviteCode() {
  const activityIds = parseActivityIds(route.query.activities);
  saveCheckoutDraft(
    {
      activityIds,
      methodId: selectedMethodId.value,
      addressId: selectedAddressId.value,
      newAddress: newAddress.value,
      newAddressName: newAddressName.value,
      saveAddress: saveAddress.value,
      recipientPhone: recipientPhone.value
    },
    profile.value?.phone
  );
  router.push(buildProfileFromCheckout(activityIds));
}

function onCouponChange(selection) {
  couponSelection.value = selection;
  couponChoseNone.value = selection === null;
  couponNotice.value = '';
}

async function placeOrder() {
  const checkoutItems = cart.selection.items;
  if (isSubmitting.value || !checkoutItems.length) return;

  if (!selectedMethodId.value) {
    ui.showToast({ title: t('checkout.title'), message: t('checkout.chooseMethod') });
    return;
  }

  if (needsAddress.value) {
    const missingNew = usingNew.value && !newAddress.value.trim();
    const missingSaved = !usingNew.value && !selectedAddressId.value;
    if (missingNew || missingSaved) {
      ui.showToast({ title: t('checkout.title'), message: t('checkout.selectAddress') });
      return;
    }
  }

  const shipping = {
    deliveryTypeId: selectedMethodId.value,
    recipientPhone: recipientPhone.value.trim() || null,
    coupon: buildCouponRequest(couponOptions.value, couponSelection.value, checkoutActivityIds.value)
  };

  if (needsAddress.value) {
    if (usingNew.value) {
      shipping.address = newAddress.value.trim();
      shipping.saveAddress = saveAddress.value;
      shipping.addressName = saveAddress.value ? newAddressName.value.trim() || null : null;
    } else {
      shipping.addressId = selectedAddressId.value;
    }
  }

  isSubmitting.value = true;
  try {
    const result = await createOrderFromCartItems(checkoutItems, shipping);
    const orders = Array.isArray(result?.orders) ? result.orders : [];
    const failures = Array.isArray(result?.failures) ? result.failures : [];

    if (orders.length > 0) {
      ui.showToast({
        title: t('cart.toast.orderCreatedTitle'),
        message: t('cart.toast.ordersCreatedMessage', { count: orders.length }),
        actionLabel: t('order.viewOrders'),
        actionTo: { name: ROUTE_NAMES.ORDER_LIST }
      });

      if (failures.length > 0) {
        showPartialFailureToast(failures, { queue: true });
      }

      notifyOfficialAccount(orders);
      await cart.hydrate();
      // 已送出：成功的活動已從購物車消失，失敗的活動留在購物車但回到不勾選。
      // 在 hydrate 之後才清，避免離開前摘要先閃成空的 $0。
      cart.clearSelection();
      router.push({ name: ROUTE_NAMES.ORDER_LIST });
      return;
    }

    if (failures.length > 0) {
      showPartialFailureToast(failures);
    } else {
      ui.showToast({
        type: 'warning',
        title: t('cart.toast.submitFailedTitle'),
        message: t('cart.toast.submitFailedMessage')
      });
    }
    await cart.hydrate();
    cart.clearSelection();
    router.push({ name: ROUTE_NAMES.CART });
  } catch (error) {
    if (error.message === 'PROFILE_INCOMPLETE') {
      ui.showToast({ title: t('member.profile'), message: t('member.completeProfileFirst') });
      router.replace({ name: ROUTE_NAMES.MEMBER_PROFILE });
      return;
    }

    // 券不能用或不到門檻：整筆沒建單。留在結帳頁、顯示原因，重拿購物車與券的選項讓顧客重選。
    const rejection = getCouponRejection(error);
    if (rejection) {
      const message = formatCouponRejection(rejection, t);
      couponNotice.value = message;
      ui.showToast({ type: 'warning', title: t('checkout.coupon.rejectedTitle'), message, duration: 5200 });
      await cart.hydrate();
      if (!cart.selection.activityCount) {
        router.replace({ name: ROUTE_NAMES.CART });
        return;
      }
      await loadCouponOptions();
      return;
    }

    await cart.hydrate();
    ui.showToast({
      type: 'warning',
      title: t('cart.toast.submitFailedTitle'),
      message: t('cart.toast.submitFailedMessage')
    });
    // 重拿購物車後勾選的活動都已不能結帳（例如剛好結束），留在這頁送出鈕會沒反應，改回購物車重選
    if (!cart.selection.activityCount) {
      router.replace({ name: ROUTE_NAMES.CART });
    }
  } finally {
    isSubmitting.value = false;
  }
}

// 結帳成功後把「新訂單」卡片送到官方帳號聊天室（只在從官方帳號進站、LINE 一對一聊天室裡才會送）。
// 只是通知：不等結果、失敗只記 log（sendToOfficialAccount 不會丟錯），不擋導頁。
function notifyOfficialAccount(orders) {
  try {
    const messages = buildNewOrderMessages(orders, {
      orderUrl: (order) => (order?.id != null ? buildLiffUrl(`orders/${order.id}?from=oa`) : null)
    });
    void sendToOfficialAccount(messages);
  } catch (error) {
    // 訂單已成立，組卡片出錯也不能讓結帳變成失敗。
    console.warn('[checkout] build new-order card failed', error);
  }
}

// 套券的活動沒成立時（couponReturned），提示券沒有用掉、下次還能用。
function showPartialFailureToast(failures, options = {}) {
  ui.showToast({
    type: 'warning',
    queue: Boolean(options.queue),
    title: t('cart.toast.submitFailedTitle'),
    message: buildPartialFailureMessage(failures, t),
    duration: 5200
  });
}
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.checkout__layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: start;
}

.checkout__main {
  min-width: 0;
  display: grid;
  gap: 16px;
}

.checkout__invite-reminder {
  flex-wrap: wrap;
  align-items: center;
  margin: 0;

  span {
    white-space: pre-line;
  }
}

.checkout__invite-reminder span {
  flex: 1;
  min-width: 0;
}

.checkout__invite-reminder .app-button {
  flex: none;
  min-height: 44px;
}

.checkout__block {
  display: grid;
  gap: 12px;
}

.checkout__block .panel__title {
  margin: 0;
}

.checkout__new-address {
  display: grid;
  gap: 10px;
}

.checkout__field {
  width: 100%;
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid $color-border;
  border-radius: $radius-control;
  background: $color-paper;
  color: $color-ink;
  font-size: 16px;
}

.checkout__field:focus {
  @include field-focus;
}

.checkout__save {
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 8px;
  color: $color-ink;
  font-size: 0.87rem;
  cursor: pointer;
}

.checkout__save input {
  width: 20px;
  height: 20px;
  accent-color: $color-stamp;
}

// 訂單摘要做成收據：上緣細印章橘，應付金額前用虛線撕線＋兩端半圓缺口（同 CartSummary／OrderCard）
.checkout__summary {
  display: grid;
  gap: 10px;
  border-top: 3px solid rgba($color-stamp, 0.75);
}

.checkout__summary .panel__title {
  margin-bottom: 4px;
}

.checkout__edit-selection {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-self: start;
  color: $color-primary;
  font-size: 0.85rem;
  text-decoration: underline;
}

.checkout__groups {
  display: grid;
  gap: 12px;
}

.checkout__group {
  display: grid;
  gap: 8px;
}

.checkout__group + .checkout__group {
  padding-top: 12px;
  border-top: 1px dashed $color-border;
}

.checkout__group-row {
  padding-top: 0;
  border-bottom: 0;
  padding-bottom: 0;
  font-weight: 650;
}

.checkout__group-row span {
  min-width: 0;
  overflow-wrap: anywhere;
}

.checkout__group-shipping {
  align-self: start;
}

.checkout__summary .summary-row:has(+ .checkout__total) {
  border-bottom: 0;
}

.checkout__total {
  position: relative;
  align-items: center;
  margin-top: 4px;
  padding-top: 16px;
  border-top: 1.5px dashed $color-border;
  border-bottom: 0;
  font-weight: 700;
}

// 撕線兩端的半圓缺口：panel padding 18 + 邊框 1 + 半徑 8；摘要放在頁面底色上，填 canvas 色
.checkout__total {
  @include tear-notches-x(-27px);
}

.checkout__total .app-price {
  color: $color-primary;
  font-size: 1.35rem;
}

.checkout__discount {
  color: $color-danger;
}

.checkout__discount > span:last-child {
  flex: none;
  white-space: nowrap;
}

.checkout__hint {
  margin: 0;
  color: $color-muted;
  font-size: 0.76rem;
}

.checkout__submit {
  width: 100%;
  margin-top: 4px;
}

@media (min-width: 860px) {
  .checkout__layout {
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 24px;
  }

  .checkout__summary {
    position: sticky;
    top: 24px;
  }
}
</style>
