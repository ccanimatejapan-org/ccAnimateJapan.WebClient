<template>
  <article class="coupon-ticket" :class="{ 'coupon-ticket--dim': dimmed }">
    <div class="coupon-ticket__stub" aria-hidden="true">
      <small>{{ stubTop }}</small>
      <strong>{{ formatCouponStub(coupon) }}</strong>
      <small v-if="!fixed">{{ t('coupon.stubOff') }}</small>
    </div>
    <div class="coupon-ticket__body">
      <!-- 已使用／已過期蓋狀態章 -->
      <span v-if="dimmed && statusLabel" class="coupon-ticket__status" :class="`is-${coupon.status}`">{{ statusLabel }}</span>
      <h3>{{ coupon.name }}</h3>
      <p>{{ terms }}</p>
      <RouterLink
        v-if="coupon.status === COUPON_STATUS.USED && coupon.usedOrderId"
        class="text-link coupon-ticket__order"
        :to="{ name: ROUTE_NAMES.ORDER_DETAIL, params: { id: coupon.usedOrderId } }"
      >
        {{ t('coupon.usedOrder', { orderNo: coupon.usedOrderNo || `#${coupon.usedOrderId}` }) }}
      </RouterLink>
      <p v-else-if="coupon.status === COUPON_STATUS.USED">{{ t('coupon.usedOrderDeleted') }}</p>
      <p v-else class="coupon-ticket__expiry">{{ expiry }}</p>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import {
  COUPON_STATUS,
  formatCouponCondition,
  formatCouponDiscount,
  formatCouponExpiry,
  formatCouponStub,
  formatPercentRate,
  isFixedAmount
} from '../utils/couponDisplay';

// 我的優惠券的一張券（GET /member/coupons 的一筆）；集點卡的兌換確認也用它顯示還沒發出的券（expiryText 取代到期日）。
const props = defineProps({
  coupon: {
    type: Object,
    required: true
  },
  expiryText: {
    type: String,
    default: ''
  }
});

const { t } = useI18n();

const fixed = computed(() => isFixedAmount(props.coupon));
const dimmed = computed(() => props.coupon.status !== COUPON_STATUS.USABLE);
// 已使用／已過期蓋在券上的狀態章（文字和分頁標籤同一組 key）；其他不認得的狀態不蓋。
const statusLabel = computed(() =>
  [COUPON_STATUS.USED, COUPON_STATUS.EXPIRED].includes(props.coupon.status) ? t(`coupon.tabs.${props.coupon.status}`) : ''
);
const stubTop = computed(() =>
  fixed.value ? t('coupon.stubFixed') : t('coupon.stubPercent', { rate: formatPercentRate(props.coupon.value) })
);
const terms = computed(
  () => `${formatCouponDiscount(props.coupon, t)}${t('coupon.separator')}${formatCouponCondition(props.coupon.minAmount, t)}`
);
const expiry = computed(() => props.expiryText || formatCouponExpiry(props.coupon.expiresAt, t));
</script>

<style scoped lang="scss">
@use '../styles/coupon-ticket';
</style>
