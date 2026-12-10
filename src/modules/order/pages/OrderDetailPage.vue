<template>
  <AppLoading v-if="isLoading" :label="t('common.loading')" />
  <section v-else-if="order" class="section order-detail">
    <header class="page-head">
      <p class="eyebrow">{{ t('order.detailEyebrow') }}</p>
      <div class="order-detail__heading">
        <h1>{{ order.activityName }}</h1>
        <OrderStatusBadge :order-status="order.orderStatus" />
      </div>
      <p class="page-head__desc order-detail__meta">
        {{ t('order.orderNoLabel') }}<span class="order-detail__no">{{ order.orderNo || `#${order.id}` }}</span>
        <span aria-hidden="true">·</span>
        {{ t('order.createdAt') }} {{ formatDateTime(order.createdAt) }}
      </p>
    </header>

    <div class="order-detail__grid">
      <div class="order-detail__stack">
        <BankReportPanel ref="bankReportPanel" :order="order" @updated="onBankReported" />

        <OfficialShippingCard
          :is-pre-order="order.activityIsPreOrder"
          :start-time="order.officialShippingStartTime"
          :end-time="order.officialShippingEndTime"
          variant="full"
        />

        <!-- 購買明細做成收據（同購物車／結帳摘要） -->
        <section class="panel order-detail__receipt">
          <h2 class="panel__title">{{ t('order.section.items') }}</h2>
          <div class="order-detail__items">
            <article v-for="item in order.items" :key="item.productId" class="order-detail__item">
              <div>
                <h3>{{ item.productName }}</h3>
                <p v-if="item.note">{{ item.note }}</p>
                <span class="order-detail__qty">x {{ item.quantity }}</span>
              </div>
              <AppPrice :value="item.price * item.quantity" />
            </article>
          </div>
          <template v-if="hasDiscount">
            <div class="summary-row">
              <span>{{ t('order.subtotalLabel') }}</span>
              <AppPrice :value="order.total" />
            </div>
            <div class="summary-row order-detail__discount">
              <span>{{ order.couponName ? t('order.couponLabel', { name: order.couponName }) : t('order.couponLabelUnnamed') }}</span>
              <span>−<AppPrice :value="order.discountAmount" /></span>
            </div>
          </template>
          <div v-if="order.shippingFee > 0" class="summary-row">
            <span>{{ t('order.shippingFeeAmountLabel') }}</span>
            <AppPrice :value="order.shippingFee" />
          </div>
          <div class="summary-row order-detail__total">
            <span>{{ t('order.total') }}</span>
            <AppPrice :value="order.grandTotal" />
          </div>
        </section>
      </div>

      <div class="order-detail__stack">
        <section class="panel">
          <h2 class="panel__title">{{ t('order.section.status') }}</h2>
          <div class="order-detail__row">
            <span>{{ t('order.processStatusLabel') }}</span>
            <OrderStatusBadge :order-status="order.orderStatus" />
          </div>
          <div class="order-detail__row">
            <span>{{ t('order.paymentStatusLabel') }}</span>
            <StatusBadge :variant="paymentStatus.variant" :label="t(paymentStatus.labelKey)" />
          </div>
          <div class="order-detail__row">
            <span>{{ t('order.shippingFeeLabel') }}</span>
            <span class="order-detail__value">
              {{ requiresJapanShipping ? t('order.shippingRequired') : t('order.shippingNotRequired') }}
            </span>
          </div>
          <div class="order-detail__row">
            <span>{{ t('order.shippingPaymentStatusLabel') }}</span>
            <StatusBadge
              v-if="requiresJapanShipping"
              :variant="shippingPaymentStatus.variant"
              :label="t(shippingPaymentStatus.labelKey)"
            />
            <StatusBadge v-else variant="neutral" :label="t('order.shippingPaymentStatus.none')" />
          </div>
        </section>

        <section class="panel">
          <h2 class="panel__title">{{ t('order.section.shipping') }}</h2>
          <div v-if="order.deliveryTypeName" class="order-detail__row">
            <span>{{ t('order.deliveryMethod') }}</span>
            <span class="order-detail__value">{{ order.deliveryTypeName }}</span>
          </div>
          <div v-if="order.address" class="order-detail__row">
            <span>{{ t('order.recipientAddress') }}</span>
            <span class="order-detail__value">{{ order.address }}</span>
          </div>
          <div v-if="order.recipientPhone" class="order-detail__row">
            <span>{{ t('order.recipientPhone') }}</span>
            <span class="order-detail__value">{{ order.recipientPhone }}</span>
          </div>
          <p v-if="!order.deliveryTypeName && !order.address && !order.recipientPhone" class="order-detail__empty-hint">
            {{ t('order.noShippingInfo') }}
          </p>
        </section>

        <RouterLink class="app-button app-button--secondary" :to="{ name: ROUTE_NAMES.ORDER_LIST }">
          {{ t('order.backToList') }}
        </RouterLink>
      </div>
    </div>
  </section>
  <AppEmpty v-else icon="box" :message="t(loadFailed ? 'order.loadFailed' : 'order.notFound')">
    <RouterLink class="app-button app-button--dark" :to="{ name: ROUTE_NAMES.ORDER_LIST }">
      {{ t('order.backToList') }}
    </RouterLink>
  </AppEmpty>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, useRoute } from 'vue-router';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import AppEmpty from '@/shared/components/AppEmpty.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import OfficialShippingCard from '@/shared/components/OfficialShippingCard.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import { formatDateTime } from '@/shared/utils/date';
import { mapPaymentStatus } from '../utils/paymentStatus';
import { mapShippingPaymentStatus } from '../utils/shippingPaymentStatus';
import BankReportPanel from '../components/BankReportPanel.vue';
import OrderStatusBadge from '../components/OrderStatusBadge.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { getOrderById } from '../api/orderApi';

const props = defineProps({
  id: {
    type: [String, Number],
    required: true
  }
});

const { t } = useI18n();
const route = useRoute();
const order = ref(null);
const isLoading = ref(true);
const loadFailed = ref(false);
const bankReportPanel = ref(null);

const paymentStatus = computed(() => mapPaymentStatus(order.value?.paymentStatus));

// 是否需補日本境內運：依後端 shippingFee 判斷，不由付款狀態推算。
const requiresJapanShipping = computed(() => Number(order.value?.shippingFee) > 0);

// 用了優惠券：多列商品小計與「優惠券 −X」。應付金額仍直接用後端的 grandTotal（＝小計 − 折扣 + 補運費）。
const hasDiscount = computed(() => Number(order.value?.discountAmount) > 0);

const shippingPaymentStatus = computed(() => mapShippingPaymentStatus(order.value?.shippingPaymentStatus));

function onBankReported(updated) {
  if (updated) order.value = updated;
}

onMounted(async () => {
  try {
    order.value = await getOrderById(props.id);
  } catch {
    loadFailed.value = true;
  } finally {
    isLoading.value = false;
  }

  // Email / LINE 卡片的「回填匯款後五碼」連結帶 ?report=bank：載入後捲到匯款回報區塊。
  if (order.value && route.query.report === 'bank') {
    await nextTick();
    bankReportPanel.value?.focusEntry();
  }
});
</script>

<style scoped lang="scss">
@use '../styles/order-detail';
</style>
