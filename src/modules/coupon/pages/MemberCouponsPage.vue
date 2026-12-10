<template>
  <section class="section narrow-section member-coupons">
    <header class="page-head">
      <RouterLink class="text-link member-coupons__back" :to="{ name: ROUTE_NAMES.MEMBER_CENTER }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t('nav.member') }}
      </RouterLink>
      <p class="eyebrow">{{ t('coupon.eyebrow') }}</p>
      <h1>{{ t('coupon.title') }}</h1>
      <p class="page-head__desc">{{ t('coupon.desc') }}</p>
    </header>

    <AppLoading v-if="isLoading" :label="t('common.loading')" />

    <div v-else-if="loadFailed" class="panel member-coupons__error">
      <p>{{ t('coupon.loadFailed') }}</p>
      <AppButton variant="secondary" @click="load">{{ t('coupon.retry') }}</AppButton>
    </div>

    <template v-else>
      <div class="ui-chips" role="tablist" :aria-label="t('coupon.title')">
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
          class="reveal-up"
          :style="{ '--reveal-delay': `${index < 6 ? index * 60 : 0}ms` }"
          :coupon="coupon"
        />
      </div>
      <div v-else class="member-coupons__empty" role="tabpanel">
        <p>{{ t(`coupon.empty.${activeStatus}`) }}</p>
      </div>

      <p class="notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
        <span>{{ t('coupon.notice') }}</span>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { vInView } from '@/shared/directives/inView';
import { getMyCoupons } from '../api/couponApi';
import { COUPON_STATUS, COUPON_STATUS_LIST, countCouponsByStatus } from '../utils/couponDisplay';
import CouponTicket from '../components/CouponTicket.vue';

const { t } = useI18n();

const coupons = ref([]);
const isLoading = ref(true);
const loadFailed = ref(false);
const activeStatus = ref(COUPON_STATUS.USABLE);

// 一次拿全部（後端已排好：可使用快到期的先、已使用與已過期新的先），分頁只在前端篩。
const counts = computed(() => countCouponsByStatus(coupons.value));
const visibleCoupons = computed(() => coupons.value.filter((coupon) => coupon?.status === activeStatus.value));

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

onMounted(load);
</script>

<style scoped lang="scss">
@use '../styles/member-coupons';
</style>
