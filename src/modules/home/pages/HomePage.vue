<template>
  <div class="home-page">
    <form class="search-field home-page__search" role="search" data-tour="home-search" @submit.prevent="submitSearch">
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0" /></svg>
      <input
        v-model="keyword"
        type="search"
        enterkeyhint="search"
        :placeholder="t('home.searchPlaceholder')"
        :aria-label="t('home.searchPlaceholder')"
      />
    </form>

    <HomeBannerCarousel />

    <HomePulseStrip
      :ending-soon-count="activityStore.endingSoonActivities.length"
      :latest-count="activityStore.latestActivities.length"
      :loading="activityStore.isEndingSoonLoading || activityStore.isLatestLoading"
    />

    <nav class="home-shortcuts" data-tour="home-shortcuts" :aria-label="t('home.shortcuts.label')">
      <RouterLink
        v-for="(item, index) in shortcuts"
        :key="item.label"
        class="home-shortcuts__item"
        :class="{ 'home-shortcuts__item--twinkle': item.twinkle }"
        :style="{ '--i': index }"
        :to="item.to"
      >
        <span class="home-shortcuts__symbol" aria-hidden="true">
          <svg class="ui-icon" viewBox="0 0 24 24"><path :d="item.icon" /></svg>
        </span>
        {{ t(item.label) }}
      </RouterLink>
    </nav>

    <HomeOngoingActivities
      data-tour="home-ongoing"
      :activities="activityStore.latestActivities"
      :loading="activityStore.isLatestLoading"
    />
    <HomePopularActivities />
    <HomeAnimateTypeRow data-tour="home-works" />
    <HomeEndingSoonActivities
      :activities="activityStore.endingSoonActivities"
      :loading="activityStore.isEndingSoonLoading"
    />

    <div class="home-page__help" data-tour="home-guide">
      <RouterLink class="notice home-page__guide" :to="{ name: ROUTE_NAMES.USER_GUIDE }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C8 2 4 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1ZM12 5v16" /></svg>
        <span>
          <strong>{{ t('home.guide.title') }}</strong><br />
          {{ t('home.guide.description') }}
        </span>
        <svg class="ui-icon home-page__guide-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </RouterLink>

      <TourButton class="home-page__tour" @click="tour.start()" />
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useActivityStore } from '@/modules/activity/stores/activityStore';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import TourButton from '@/shared/components/TourButton.vue';
import { usePageTour } from '@/shared/composables/usePageTour';
import HomeBannerCarousel from '../components/HomeBannerCarousel.vue';
import HomeAnimateTypeRow from '../components/HomeAnimateTypeRow.vue';
import HomePopularActivities from '../components/HomePopularActivities.vue';
import HomeOngoingActivities from '../components/HomeOngoingActivities.vue';
import HomeEndingSoonActivities from '../components/HomeEndingSoonActivities.vue';
import HomePulseStrip from '../components/HomePulseStrip.vue';

const { t } = useI18n();
const router = useRouter();
const activityStore = useActivityStore();
const keyword = ref('');

const shortcuts = [
  {
    label: 'home.shortcuts.works',
    icon: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    to: { name: ROUTE_NAMES.WORK_LIST }
  },
  {
    label: 'home.shortcuts.inStock',
    icon: 'm3 7 9-4 9 4v11l-9 4-9-4ZM3 7l9 4 9-4M12 11v11M7 5l9 4',
    to: { name: ROUTE_NAMES.ACTIVITY_LIST, query: { availability: 'inStock' } }
  },
  {
    label: 'home.shortcuts.latest',
    icon: 'M12 7v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
    to: { name: ROUTE_NAMES.ACTIVITY_LIST }
  },
  {
    label: 'home.shortcuts.wish',
    icon: 'm12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z',
    to: { name: ROUTE_NAMES.WISH_POOL },
    // 許願池的星星每隔幾秒閃一下，吸引手機使用者點進去
    twinkle: true
  }
];

function submitSearch() {
  const q = keyword.value.trim();
  router.push({ name: ROUTE_NAMES.ACTIVITY_LIST, query: q ? { q } : {} });
}

// 首頁導覽：第一次進首頁自動播一次，之後用頁面最下方「操作教學」重看。
// 找不到的步驟會自動略過（例如沒有作品資料時不介紹作品區；電腦版沒有選單鈕就改指上方導覽列）。
const tour = usePageTour({
  id: 'home',
  doneText: () => t('tour.home.done'),
  steps: () => [
    { title: t('tour.home.welcome.title'), description: t('tour.home.welcome.description') },
    { target: '[data-tour="home-search"]', title: t('tour.home.search.title'), description: t('tour.home.search.description') },
    { target: '[data-tour="home-shortcuts"]', title: t('tour.home.shortcuts.title'), description: t('tour.home.shortcuts.description') },
    {
      // 指第一張活動卡；還沒有活動時指區塊標題
      target: ['[data-tour="home-ongoing"] .card-grid > *', '[data-tour="home-ongoing"] .section-head'],
      title: t('tour.home.activity.title'),
      description: t('tour.home.activity.description')
    },
    { target: '[data-tour="home-works"]', title: t('tour.home.works.title'), description: t('tour.home.works.description') },
    { target: '[data-tour="header-cart"]', title: t('tour.home.cart.title'), description: t('tour.home.cart.description') },
    {
      target: ['[data-tour="header-menu"]', '[data-tour="header-nav"]'],
      title: t('tour.home.menu.title'),
      description: t('tour.home.menu.description')
    },
    {
      // 說明框放在上面，才不會蓋住下方的「操作教學」按鈕
      target: '[data-tour="home-guide"]',
      side: 'top',
      title: t('tour.home.guide.title'),
      description: t('tour.home.guide.description')
    }
  ]
});

onMounted(async () => {
  // 「最新活動」資料由後端套用「過去兩週到今天」時間區間後回傳。
  // 「快結束活動」資料由後端套用「今天到一週後」時間區間後回傳。
  await Promise.allSettled([
    activityStore.fetchLatestActivities(),
    activityStore.fetchEndingSoonActivities()
  ]);
  // 等活動卡出來再開始導覽，不然會指到載入中的骨架
  tour.autoStart();
});
</script>

<style scoped lang="scss">
@use '../styles/home-page';
</style>
