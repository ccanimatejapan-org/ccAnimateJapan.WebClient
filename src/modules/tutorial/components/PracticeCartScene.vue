<template>
  <div class="practice-cart">
    <h2 class="practice-scene__title">{{ t('cart.title') }}</h2>
    <section class="panel practice-cart__group" :class="{ 'is-selected': selected }">
      <div class="practice-cart__header">
        <label class="practice-cart__select" data-practice="select">
          <input type="checkbox" :checked="selected" @change="onSelect" />
          <span>{{ activity.name }}</span>
        </label>
        <AppPrice :value="item.price * item.quantity" />
      </div>
      <OfficialShippingCard
        :is-pre-order="activity.isPreOrder"
        :start-time="activity.officialShippingStartTime"
        :end-time="activity.officialShippingEndTime"
        variant="compact"
      />
      <CartItem
        :item="item"
        practice
        data-practice="item"
        @practice-quantity="emit('update', { field: 'quantity', value: $event })"
      />
    </section>
    <CartSummary
      data-practice="cart-summary"
      :selection="summary"
      :selectable-count="1"
      @submit="emit('action', PRACTICE_ACTION.GO_CHECKOUT)"
    />
  </div>
</template>

<script setup>
import { computed, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import AppPrice from '@/shared/components/AppPrice.vue';
import OfficialShippingCard from '@/shared/components/OfficialShippingCard.vue';
import CartItem from '@/modules/cart/components/CartItem.vue';
import CartSummary from '@/modules/cart/components/CartSummary.vue';
import { PRACTICE_ACTION } from '../utils/practiceFlows';

// 購物車（只有練習的那一個活動）。勾不勾是由練習進度決定（FlowPracticePage），這裡只負責發出「勾了」。
const props = defineProps({
  activity: { type: Object, required: true },
  item: { type: Object, required: true },
  selected: { type: Boolean, default: false }
});

const emit = defineEmits(['action', 'update']);
const { t } = useI18n();

const summary = computed(() =>
  props.selected
    ? { activityCount: 1, totalQuantity: props.item.quantity, subtotal: props.item.price * props.item.quantity }
    : { activityCount: 0, totalQuantity: 0, subtotal: 0 }
);

// 勾選框的樣子跟著練習進度：送出「勾了」之後，等畫面更新再把勾勾對回 selected（已經勾過再按也不會取消）
function onSelect(event) {
  const input = event.target;
  if (!props.selected) emit('action', PRACTICE_ACTION.SELECT_ACTIVITY);
  nextTick(() => {
    input.checked = props.selected;
  });
}
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use '../styles/practice-scene';

.practice-cart {
  display: grid;
  gap: 14px;
}

.practice-cart__group {
  display: grid;
  gap: 12px;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.practice-cart__group.is-selected {
  @include selected-option;
}

.practice-cart__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.practice-cart__select {
  min-height: 44px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  color: $color-ink;
  font-size: 0.95rem;
  font-weight: 750;
  cursor: pointer;
}

.practice-cart__select input {
  width: 22px;
  height: 22px;
  flex: none;
  margin: 0;
  accent-color: $color-stamp;
}

.practice-cart__select span {
  overflow-wrap: anywhere;
}

@media (prefers-reduced-motion: reduce) {
  .practice-cart__group {
    transition: none;
  }
}
</style>
