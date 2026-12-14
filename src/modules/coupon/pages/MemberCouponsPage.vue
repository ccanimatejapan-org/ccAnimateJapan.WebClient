<template>
  <section class="section narrow-section member-coupons">
    <header class="page-head" data-tour="coupon-intro">
      <RouterLink class="text-link member-coupons__back" :to="{ name: ROUTE_NAMES.MEMBER_CENTER }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t('nav.member') }}
      </RouterLink>
      <p class="eyebrow">{{ t('coupon.eyebrow') }}</p>
      <h1>{{ t('coupon.title') }}</h1>
      <p class="page-head__desc">{{ t('coupon.desc') }}</p>
      <TourButton class="page-head__tour" @click="tour.start()" />
    </header>

    <AppLoading v-if="isLoading && !practicing" :label="t('common.loading')" />

    <div v-else-if="loadFailed && !practicing" class="panel member-coupons__error">
      <p>{{ t('coupon.loadFailed') }}</p>
      <AppButton variant="secondary" @click="load">{{ t('coupon.retry') }}</AppButton>
    </div>

    <template v-else>
      <div class="ui-chips" role="tablist" :aria-label="t('coupon.title')" data-tour="coupon-tabs">
        <button
          v-for="status in COUPON_STATUS_LIST"
          :key="status"
          type="button"
          class="ui-chip"
          role="tab"
          :aria-selected="activeStatus === status"
          @click="activeStatus = status"
        >
          {{ t(`coupon.tabs.${status}`) }} {{ counts[status] }}
        </button>
      </div>

      <div v-if="visibleCoupons.length" class="member-coupons__list" role="tabpanel">
        <!-- 一張張滑進來（切分頁也會重播）：前 6 張依序晚 60ms，後面的捲到才出現、不再延遲 -->
        <CouponTicket
          v-for="(coupon, index) in visibleCoupons"
          :key="coupon.id"
          v-in-view="{ threshold: 0.1 }"
          data-tour="coupon-ticket"
          class="reveal-up"
          :style="{ '--reveal-delay': `${index < 6 ? index * 60 : 0}ms` }"
          :coupon="coupon"
        />
      </div>
      <div v-else class="member-coupons__empty" role="tabpanel">
        <p>{{ t(`coupon.empty.${activeStatus}`) }}</p>
      </div>

      <p class="notice" data-tour="coupon-notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
        <span>{{ t('coupon.notice') }}</span>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import TourButton from '@/shared/components/TourButton.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { usePageTour } from '@/shared/composables/usePageTour';
import { vInView } from '@/shared/directives/inView';
import { getMyCoupons } from '../api/couponApi';
import { buildDemoCoupons } from '../utils/couponDemo';
import { COUPON_STATUS, COUPON_STATUS_LIST, countCouponsByStatus } from '../utils/couponDisplay';
import CouponTicket from '../components/CouponTicket.vue';

const { t } = useI18n();

const coupons = ref([]);
const isLoading = ref(true);
const loadFailed = ref(false);
const activeStatus = ref(COUPON_STATUS.USABLE);

// 優惠券導覽是模擬練習：導覽期間畫面換成示範券（utils/couponDemo.js，三個分頁都有券），
// 顧客自己一張券都沒有也能看懂；導覽結束換回真的券。
const tour = usePageTour({
  id: 'coupons',
  practice: true,
  steps: () => [
    { target: '[data-tour="coupon-intro"]', title: t('tour.coupons.intro.title'), description: t('tour.coupons.intro.description') },
    { target: '[data-tour="coupon-tabs"]', title: t('tour.coupons.tabs.title'), description: t('tour.coupons.tabs.description') },
    { target: '[data-tour="coupon-ticket"]', title: t('tour.coupons.ticket.title'), description: t('tour.coupons.ticket.description') },
    { target: '[data-tour="coupon-notice"]', title: t('tour.coupons.use.title'), description: t('tour.coupons.use.description') }
  ]
});
const practicing = tour.practicing;

// 一次拿全部（後端已排好：可使用快到期的先、已使用與已過期新的先），分頁只在前端篩。
const shownCoupons = computed(() => (practicing.value ? buildDemoCoupons(t) : coupons.value));
const counts = computed(() => countCouponsByStatus(shownCoupons.value));
const visibleCoupons = computed(() => shownCoupons.value.filter((coupon) => coupon?.status === activeStatus.value));

// 練習一開始先切回「可使用」，示範券才會出現在畫面上
watch(practicing, (value) => {
  if (value) activeStatus.value = COUPON_STATUS.USABLE;
});

async function load() {
  isLoading.value = true;
  loadFailed.value = false;
  try {
    const result = await getMyCoupons();
    coupons.value = Array.isArray(result) ? result : [];
  } catch {
    loadFailed.value = true;
  } finally {
    isLoading.value = false;
  }
}

onMounted(async () => {
  await load();
  // 導覽用示範資料，真的資料載入失敗也照樣能播
  tour.autoStart();
});
</script>

<style scoped lang="scss">
@use '../styles/member-coupons';
</style>
