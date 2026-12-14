<template>
  <section class="wish-pool-page section">
    <header class="page-head" data-tour="wish-intro">
      <p class="eyebrow">{{ t('wishPool.eyebrow') }}</p>
      <h1>{{ t('wishPool.title') }}</h1>
      <p class="page-head__desc">{{ t('wishPool.description') }}</p>
      <TourButton class="page-head__tour" @click="tour.start()" />
    </header>

    <!-- 許願箋：和集點卡同一套紙卡（上緣印章橘、點點紋） -->
    <div class="wish-pool-page__slip" data-tour="wish-add">
      <p class="wish-pool-page__notice">
        <span class="wish-pool-page__notice-icon" aria-hidden="true">
          <svg class="ui-icon" viewBox="0 0 24 24"><path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z" /></svg>
        </span>
        <span>{{ t('wishPool.dailyNotice') }}</span>
      </p>

      <AppButton
        type="button"
        variant="primary"
        class="wish-pool-page__add-button"
        :aria-label="t('wishPool.addWish')"
        @click="openForm"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <path d="M11 4h2v16h-2z" fill="currentColor" />
          <path d="M4 11h16v2H4z" fill="currentColor" />
        </svg>
        <span aria-hidden="true">{{ t('wishPool.addWish') }}</span>
      </AppButton>
    </div>

    <AppLoading v-if="isLoading && !practicing" :label="t('common.loading')" />
    <AppEmpty v-else-if="loadFailed && !practicing" icon="info" :message="t('wishPool.loadFailed')">
      <AppButton variant="secondary" @click="load(1)">{{ t('common.retry') }}</AppButton>
    </AppEmpty>
    <AppEmpty v-else-if="!shownItems.length" icon="spark" :message="t('wishPool.empty')" />
    <div v-else class="wish-pool-page__grid">
      <WishPoolCard
        v-for="item in shownItems"
        :key="item.id"
        data-tour="wish-card"
        :item="item"
        :reaction-pending="isReactionPending(item.id)"
        @react="onReaction"
      />
    </div>
    <AppPagination v-if="!practicing" :page="page" :total-pages="totalPages" @update:page="goTo" />

    <AppModal v-model="isFormModalOpen" :title="t('wishPool.form.title')" fit-content>
      <WishPoolForm
        :animate-types="animateTypes"
        :animate-types-loading="animateTypesLoading"
        :animate-types-load-failed="animateTypesLoadFailed"
        :saving="isSubmitting"
        :reset-token="formResetToken"
        @submit="onSubmit"
        @cancel="isFormModalOpen = false"
        @retry-animate-types="retryAnimateTypes"
      />
    </AppModal>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import AppEmpty from '@/shared/components/AppEmpty.vue';
import AppButton from '@/shared/components/AppButton.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import AppModal from '@/shared/components/AppModal.vue';
import AppPagination from '@/shared/components/AppPagination.vue';
import TourButton from '@/shared/components/TourButton.vue';
import { TOUR_DEMO_IMAGE } from '@/shared/constants/tour';
import { usePageTour } from '@/shared/composables/usePageTour';
import { useUiStore } from '@/shared/stores/uiStore';
import WishPoolCard from '../components/WishPoolCard.vue';
import WishPoolForm from '../components/WishPoolForm.vue';
import { useWishPoolStore } from '../stores/wishPoolStore';
import { buildDemoWishes } from '../utils/wishPoolDemo';

const { t } = useI18n();
const ui = useUiStore();
const wishPoolStore = useWishPoolStore();
const {
  items,
  page,
  totalPages,
  isLoading,
  loadFailed,
  animateTypes,
  animateTypesLoading,
  animateTypesLoadFailed,
  isSubmitting
} = storeToRefs(wishPoolStore);
const { load, goTo, isReactionPending } = wishPoolStore;
const isFormOpen = ref(false);
const formResetToken = ref(0);
const isFormModalOpen = computed({
  get: () => isFormOpen.value,
  set: (value) => {
    if (!value && isSubmitting.value) return;
    isFormOpen.value = value;
  }
});

function openForm() {
  isFormOpen.value = true;
  wishPoolStore.loadAnimateTypes().catch(() => {});
}

function retryAnimateTypes() {
  wishPoolStore.loadAnimateTypes(true).catch(() => {});
}

async function onSubmit(draft) {
  try {
    await wishPoolStore.createWishPool(draft);
    formResetToken.value += 1;
    isFormOpen.value = false;
    ui.showToast({ title: t('wishPool.toast.createSuccess'), message: t('wishPool.toast.createSuccessMessage') });
    await wishPoolStore.load(1);
  } catch (error) {
    const isDailyLimit = error?.apiStatus === '409' || error?.message === 'DAILY_WISH_LIMIT_REACHED';
    ui.showToast({
      type: 'warning',
      title: t('wishPool.toast.createFailed'),
      message: t(isDailyLimit ? 'wishPool.toast.dailyLimitMessage' : 'wishPool.toast.createFailedMessage')
    });
  }
}

async function onReaction(id) {
  try {
    await wishPoolStore.toggleReaction(id);
  } catch {
    ui.showToast({
      type: 'warning',
      title: t('wishPool.toast.reactionFailed'),
      message: t('wishPool.toast.reactionFailedMessage')
    });
  }
}

// 許願池導覽是模擬練習：導覽期間清單換成示範願望（utils/wishPoolDemo.js），還沒有人許願也能看懂卡片和愛心；
// 導覽結束換回真的清單。每張卡片都有 data-tour，querySelector 會指到第一張。
const tour = usePageTour({
  id: 'wishPool',
  practice: true,
  steps: () => [
    { target: '[data-tour="wish-intro"]', title: t('tour.wishPool.intro.title'), description: t('tour.wishPool.intro.description') },
    { target: '[data-tour="wish-add"]', title: t('tour.wishPool.add.title'), description: t('tour.wishPool.add.description') },
    { target: '[data-tour="wish-card"]', title: t('tour.wishPool.card.title'), description: t('tour.wishPool.card.description') },
    {
      target: '[data-tour="wish-card"] [data-tour="wish-heart"]',
      title: t('tour.wishPool.heart.title'),
      description: t('tour.wishPool.heart.description')
    }
  ]
});
const practicing = tour.practicing;
const shownItems = computed(() => (practicing.value ? buildDemoWishes(t, TOUR_DEMO_IMAGE) : items.value));

onMounted(async () => {
  await wishPoolStore.load(1);
  // 導覽用示範資料，真的資料載入失敗也照樣能播
  tour.autoStart();
});
</script>

<style scoped lang="scss">
@use '../styles/wish-pool-page';
</style>
