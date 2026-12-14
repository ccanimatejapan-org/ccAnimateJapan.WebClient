<template>
  <div class="practice-coupons">
    <h2 class="practice-scene__title">{{ t('coupon.title') }}</h2>
    <div class="practice-coupons__list">
      <CouponTicket
        v-for="(coupon, index) in coupons"
        :key="coupon.id"
        :coupon="coupon"
        :data-practice="practiceTarget(coupon, index)"
      />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import CouponTicket from '@/modules/coupon/components/CouponTicket.vue';

// 我的優惠券（練習版）。highlightId：剛兌換到的那張（兌換練習最後一步要指它）。
const props = defineProps({
  coupons: { type: Array, required: true },
  highlightId: { type: Number, default: null }
});

const { t } = useI18n();

function practiceTarget(coupon, index) {
  if (props.highlightId !== null && coupon.id === props.highlightId) return 'new-ticket';
  return index === 0 ? 'ticket' : null;
}
</script>

<style scoped lang="scss">
@use '../styles/practice-scene';

.practice-coupons__list {
  display: grid;
  gap: 12px;
}
</style>
