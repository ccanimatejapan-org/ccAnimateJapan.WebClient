<template>
  <section class="section order-list-page">
    <header class="page-head">
      <p class="eyebrow">{{ t('order.eyebrow') }}</p>
      <h1>{{ t('order.title') }}</h1>
      <p class="page-head__desc">{{ t('order.subtitle') }}</p>
      <TourButton class="page-head__tour" @click="tour.start()" />
    </header>
    <label class="search-field" data-tour="order-search">
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0" /></svg>
      <input
        v-model="searchInput"
        type="search"
        :placeholder="t('order.searchPlaceholder')"
        :aria-label="t('order.searchLabel')"
      />
    </label>
    <OrderStageTabs v-model="orderStage" data-tour="order-stages" />
    <AppLoading v-if="isLoading && !practicing" :label="t('common.loading')" />
    <AppEmpty v-else-if="loadFailed && !practicing" icon="info" :message="t('order.loadFailed')">
      <button type="button" class="app-button app-button--dark" @click="loadOrders">{{ t('common.retry') }}</button>
    </AppEmpty>
    <AppEmpty v-else-if="shownItems.length === 0" icon="box" :message="t('order.empty')" />
    <div v-else class="order-list">
      <OrderCard v-for="order in shownItems" :key="order.id" :order="order" data-tour="order-card" />
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import AppEmpty from '@/shared/components/AppEmpty.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import TourButton from '@/shared/components/TourButton.vue';
import { usePageTour } from '@/shared/composables/usePageTour';
import OrderCard from '../components/OrderCard.vue';
import OrderStageTabs from '../components/OrderStageTabs.vue';
import {
  buildOrderListQuery,
  DEFAULT_ORDER_STAGE,
  normalizeOrderStage
} from '../utils/orderStages';
import { getOrders } from '../api/orderApi';
import { buildDemoOrders } from '../utils/orderDemo';

const { t } = useI18n();
const route = useRoute();
const searchInput = ref('');
const orderStage = ref(normalizeOrderStage(route.query.stage) ?? DEFAULT_ORDER_STAGE);
const items = ref([]);
const isLoading = ref(false);
const loadFailed = ref(false);

let requestId = 0;
let searchTimer = null;

function normalizeItems(result) {
  if (Array.isArray(result)) {
    return result;
  }

  return result?.items ?? [];
}

async function loadOrders() {
  const currentRequestId = ++requestId;
  isLoading.value = true;
  loadFailed.value = false;

  try {
    const query = buildOrderListQuery({
      search: searchInput.value,
      orderStage: orderStage.value
    });
    const response = await getOrders(query);

    if (currentRequestId !== requestId) {
      return;
    }

    items.value = normalizeItems(response);
  } catch (error) {
    if (currentRequestId !== requestId) {
      return;
    }

    loadFailed.value = true;
    items.value = [];
    console.error(error);
  } finally {
    if (currentRequestId === requestId) {
      isLoading.value = false;
    }
  }
}

function scheduleSearch() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }

  searchTimer = setTimeout(loadOrders, 350);
}

watch(orderStage, () => loadOrders());

watch(searchInput, scheduleSearch);

onBeforeUnmount(() => {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
});

// 我的訂單導覽是模擬練習：導覽期間清單換成示範訂單（utils/orderDemo.js），還沒下過單也能看懂；導覽結束換回真的訂單。
const tour = usePageTour({
  id: 'orders',
  practice: true,
  steps: () => [
    { target: '[data-tour="order-stages"]', title: t('tour.orders.stages.title'), description: t('tour.orders.stages.description') },
    { target: '[data-tour="order-search"]', title: t('tour.orders.search.title'), description: t('tour.orders.search.description') },
    { target: '[data-tour="order-card"]', title: t('tour.orders.card.title'), description: t('tour.orders.card.description') }
  ]
});
const practicing = tour.practicing;
const shownItems = computed(() => (practicing.value ? buildDemoOrders(t) : items.value));

onMounted(async () => {
  await loadOrders();
  // 導覽用示範資料，真的資料載入失敗也照樣能播
  tour.autoStart();
});
</script>

<style scoped lang="scss">
@use '../styles/order-list';
</style>
