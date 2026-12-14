<template>
  <div class="practice-checkout">
    <h2 class="practice-scene__title">{{ t('checkout.title') }}</h2>

    <div class="panel practice-checkout__block" data-practice="delivery">
      <h3 class="panel__title">{{ t('checkout.chooseMethod') }}</h3>
      <DeliveryMethodPicker
        :model-value="deliveryTypeId"
        :delivery-types="deliveryTypes"
        @update:model-value="emit('update', { field: 'deliveryTypeId', value: $event })"
      />
    </div>

    <div class="panel practice-checkout__block" data-practice="address">
      <h3 class="panel__title">{{ t('checkout.chooseAddress') }}</h3>
      <AddressPicker
        :model-value="addressId"
        :addresses="addresses"
        @update:model-value="emit('update', { field: 'addressId', value: $event })"
      />
      <p v-if="addressId === 0" class="practice-checkout__hint">{{ t('tutorial.scene.newAddressHint') }}</p>
    </div>

    <div class="panel practice-checkout__block" data-practice="coupon">
      <h3 class="panel__title">{{ t('checkout.coupon.title') }}</h3>
      <CheckoutCouponPicker
        :options="couponOptions"
        :model-value="couponSelection"
        @update:model-value="emit('update', { field: 'couponChoice', value: $event })"
      />
    </div>

    <aside class="panel practice-checkout__summary" data-practice="summary">
      <h3 class="panel__title">{{ t('checkout.summary') }}</h3>
      <div class="practice-row">
        <span>{{ activity.name }}</span>
        <AppPrice :value="subtotal" />
      </div>
      <div class="practice-row practice-row--muted">
        <span>{{ t('cart.totalQuantity') }}</span>
        <strong>{{ quantity }}</strong>
      </div>
      <template v-if="discount > 0">
        <div class="practice-row practice-row--discount">
          <span>{{ t('checkout.coupon.summaryLine', { name: couponName }) }}</span>
          <span>−<AppPrice :value="discount" /></span>
        </div>
        <div class="practice-row practice-row--total">
          <span>{{ t('checkout.coupon.payable') }}</span>
          <AppPrice :value="subtotal - discount" />
        </div>
      </template>
      <div v-else class="practice-row practice-row--total">
        <span>{{ t('cart.subtotal') }}</span>
        <AppPrice :value="subtotal" />
      </div>
      <AppButton class="practice-submit" data-practice="submit" @click="emit('action', PRACTICE_ACTION.SUBMIT_ORDER)">
        {{ t('checkout.placeOrder') }}
      </AppButton>
    </aside>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import AddressPicker from '@/modules/checkout/components/AddressPicker.vue';
import DeliveryMethodPicker from '@/modules/checkout/components/DeliveryMethodPicker.vue';
import CheckoutCouponPicker from '@/modules/coupon/components/CheckoutCouponPicker.vue';
import { PRACTICE_ACTION } from '../utils/practiceFlows';

// 結帳（練習版）：物流、收件、優惠券都用真的選擇元件，選了什麼由 FlowPracticePage 記著；折扣用示範規則在前端估。
defineProps({
  activity: { type: Object, required: true },
  quantity: { type: Number, required: true },
  subtotal: { type: Number, required: true },
  deliveryTypes: { type: Array, required: true },
  deliveryTypeId: { type: Number, default: null },
  addresses: { type: Array, required: true },
  addressId: { type: Number, default: 0 },
  couponOptions: { type: Object, required: true },
  couponSelection: { type: Object, default: null },
  discount: { type: Number, default: 0 },
  couponName: { type: String, default: '' }
});

const emit = defineEmits(['action', 'update']);
const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '../styles/practice-scene';

.practice-checkout {
  display: grid;
  gap: 14px;
}

.practice-checkout__block {
  display: grid;
  gap: 10px;
}

.practice-checkout__hint {
  margin: 0;
  color: $color-muted;
  font-size: 0.84rem;
}

.practice-checkout__summary {
  display: grid;
  gap: 10px;
}
</style>
