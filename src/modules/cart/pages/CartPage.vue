<template>
  <section class="section">
    <header class="page-head">
      <p class="eyebrow">{{ t('cart.eyebrow') }}</p>
      <h1>{{ t('cart.title') }}</h1>
      <p class="page-head__desc">{{ t('cart.subtitle') }}</p>
      <TourButton v-if="!view.items.length" class="page-head__tour" @click="tour.start()" />
    </header>

    <div v-if="view.items.length" class="cart-layout">
      <div class="cart-list">
        <div class="cart-toolbar">
          <button
            type="button"
            class="ui-chip cart-toolbar__select-all"
            :disabled="!view.selectableIds.length"
            @click="cart.setAllSelected(!cart.isAllSelected)"
          >
            {{ view.isAllSelected ? t('cart.deselectAll') : t('cart.selectAll') }}
          </button>
          <span class="cart-toolbar__count">{{ t('cart.selectedCount', { count: view.selection.activityCount }) }}</span>
          <TourButton class="cart-toolbar__tour" @click="tour.start()" />
        </div>
        <p v-if="view.selection.activityCount > 1" class="notice">
          <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
          <span>{{ t('cart.splitNotice', { count: view.selection.activityCount }) }}</span>
        </p>
        <section
          v-for="group in view.groups"
          :key="group.activityId"
          class="cart-group panel"
          :class="{ 'is-selected': isSelected(group), 'is-ended': !group.activityOrderable }"
        >
          <div class="cart-group__header" data-tour="cart-group">
            <h2 class="cart-group__title">
              <label class="cart-group__select">
                <input
                  class="cart-group__checkbox"
                  type="checkbox"
                  :checked="isSelected(group)"
                  :disabled="!group.activityOrderable"
                  @change="cart.toggleActivity(group.activityId)"
                />
                <span>{{ group.activityName || t('activity.unnamed') }}</span>
              </label>
            </h2>
            <AppPrice v-if="group.activityOrderable" :value="group.subtotal" />
            <span v-else class="cart-group__ended-badge">{{ t('cart.endedBadge') }}</span>
          </div>
          <p v-if="!group.activityOrderable" class="cart-group__ended-hint">{{ t('cart.activityEndedHint') }}</p>
          <OfficialShippingCard
            v-if="group.activityOrderable"
            :is-pre-order="group.activityIsPreOrder"
            :start-time="group.officialShippingStartTime"
            :end-time="group.officialShippingEndTime"
            variant="compact"
          />
          <CartItem
            v-for="item in group.items"
            :key="item.id"
            data-tour="cart-item"
            :item="item"
            :locked="!group.activityOrderable"
            :practice="practicing"
          />
        </section>
      </div>
      <CartSummary
        data-tour="cart-summary"
        :selection="practicing ? view.selection : null"
        :selectable-count="practicing ? view.selectableIds.length : null"
        @submit="goCheckout"
      />
    </div>

    <AppEmpty v-else icon="bag" :message="t('cart.empty')">
      <RouterLink class="app-button app-button--dark" :to="{ name: ROUTE_NAMES.ACTIVITY_LIST }">
        {{ t('cart.goShopping') }}
      </RouterLink>
    </AppEmpty>
  </section>
</template>

<script setup>
import { computed, onMounted } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppEmpty from '@/shared/components/AppEmpty.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import OfficialShippingCard from '@/shared/components/OfficialShippingCard.vue';
import CartItem from '../components/CartItem.vue';
import CartSummary from '../components/CartSummary.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { TOUR_DEMO_IMAGE } from '@/shared/constants/tour';
import TourButton from '@/shared/components/TourButton.vue';
import { usePageTour } from '@/shared/composables/usePageTour';
import { useCartStore } from '../stores/cartStore';
import { buildDemoCartView, buildDemoCartItems } from '../utils/cartDemo';
import { formatActivityIds } from '../utils/cartSelection';

const router = useRouter();
const { t } = useI18n();
const cart = useCartStore();

// 購物車導覽是模擬練習：導覽期間畫面換成示範購物車（utils/cartDemo.js），
// 顧客自己的購物車是空的也能完整看一遍；導覽結束換回真的購物車。示範商品的數量只在畫面上變，不會打後端。
const tour = usePageTour({
  id: 'cart',
  practice: true,
  steps: () => [
    { target: '[data-tour="cart-group"]', title: t('tour.cart.group.title'), description: t('tour.cart.group.description') },
    { target: '[data-tour="cart-item"]', title: t('tour.cart.item.title'), description: t('tour.cart.item.description') },
    { target: '[data-tour="cart-summary"]', title: t('tour.cart.summary.title'), description: t('tour.cart.summary.description') }
  ]
});
const practicing = tour.practicing;

// 畫面的資料來源：平常是 cartStore，練習時是示範購物車（形狀相同）
const view = computed(() => (practicing.value ? buildDemoCartView(buildDemoCartItems(t, TOUR_DEMO_IMAGE)) : cart));

// 每次進購物車都向後端重拿一次，活動是否已結束以當下為準
onMounted(async () => {
  await cart.hydrate();
  tour.autoStart();
});

function isSelected(group) {
  return view.value.selectedActivityIds.includes(group.activityId);
}

function goCheckout() {
  if (practicing.value) return;
  const activityIds = cart.selectedGroups.map((group) => group.activityId);
  if (!activityIds.length) return;
  router.push({ name: ROUTE_NAMES.CHECKOUT, query: { activities: formatActivityIds(activityIds) } });
}
</script>

<style scoped lang="scss">
@use '../styles/cart-page';
</style>
