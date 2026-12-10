<template>
  <article v-in-view="{ threshold: 0.1 }" v-focus-band class="order-card reveal-up">
    <div class="order-card__main">
      <div class="order-card__heading">
        <p>{{ order.orderNo || `#${order.id}` }}</p>
        <OrderStatusBadge :order-status="order.orderStatus" />
      </div>
      <h3>{{ order.activityName }}</h3>
      <span>{{ formatDateTime(order.createdAt) }}</span>
      <OfficialShippingCard
        class="order-card__shipping"
        :is-pre-order="order.activityIsPreOrder"
        :start-time="order.officialShippingStartTime"
        :end-time="order.officialShippingEndTime"
        variant="compact"
      />
    </div>
    <div class="order-card__foot">
      <div class="order-card__total">
        <span>{{ t('order.total') }}</span>
        <AppPrice :value="order.grandTotal" />
        <small v-if="discountAmount > 0" class="order-card__discount">
          {{ order.couponName ? t('order.couponLabel', { name: order.couponName }) : t('order.couponLabelUnnamed') }}
          −{{ formatMoney(discountAmount) }}
        </small>
      </div>
      <RouterLink
        class="app-button app-button--secondary order-card__detail"
        :to="{ name: ROUTE_NAMES.ORDER_DETAIL, params: { id: order.id } }"
      >
        {{ t('order.detail') }}
      </RouterLink>
    </div>
    <RouterLink
      v-if="bankHint"
      class="order-card__bank"
      :class="{ 'order-card__bank--reported': bankHint.kind === 'reported' }"
      :to="{ name: ROUTE_NAMES.ORDER_DETAIL, params: { id: order.id }, query: { report: 'bank' } }"
    >
      <template v-if="bankHint.kind === 'reported'">
        <span>{{ t('order.bankReport.hintReported', { code: bankHint.code }) }}</span>
        <span>{{ t('order.bankReport.hintReportedStatus') }}</span>
      </template>
      <template v-else>
        <span>{{ t('order.bankReport.hintTodo') }}</span>
        <span>{{ t('order.bankReport.hintTodoAction') }} ›</span>
      </template>
    </RouterLink>
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppPrice from '@/shared/components/AppPrice.vue';
import OfficialShippingCard from '@/shared/components/OfficialShippingCard.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { vFocusBand } from '@/shared/directives/focusBand';
import { vInView } from '@/shared/directives/inView';
import { formatDateTime } from '@/shared/utils/date';
import { formatMoney } from '@/shared/utils/money';
import { getBankReportHint } from '../utils/bankReport';
import OrderStatusBadge from './OrderStatusBadge.vue';

const props = defineProps({
  order: {
    type: Object,
    required: true
  }
});

const { t } = useI18n();

// 可以回填匯款後五碼的訂單，卡片下方提示還沒回報或已回報、確認中。
const bankHint = computed(() => getBankReportHint(props.order));

// 用了優惠券的訂單在金額下面註明折了多少（金額本身是後端扣過折扣的 grandTotal）。
const discountAmount = computed(() => Number(props.order.discountAmount) || 0);
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '../styles/order-card';

.order-card__shipping {
  margin-top: 6px;
}

.order-card__total .order-card__discount {
  color: $color-danger;
  font-size: 0.72rem;
}
</style>
