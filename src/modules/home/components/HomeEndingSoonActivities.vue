<template>
  <section id="ending-soon" class="home-ending-soon">
    <div v-in-view class="section-head">
      <h2>{{ t('home.endingSoon.title') }}</h2>
      <RouterLink class="section-head__more" :to="{ name: ROUTE_NAMES.ACTIVITY_LIST }">
        {{ t('home.endingSoon.viewAll') }}
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" width="15" height="15"><path d="m9 5 7 7-7 7" /></svg>
      </RouterLink>
    </div>

    <HomeActivitySkeleton v-if="loading" :count="2" />
    <AppEmpty v-else-if="!activities.length" :message="t('activity.empty')" />
    <AppCarousel v-else :gap="12">
      <div
        v-for="activity in activities"
        :key="activity.id"
        class="home-ending-soon__item"
      >
        <HomeActivityCard :activity="activity" variant="compact" show-countdown />
      </div>
    </AppCarousel>
  </section>
</template>

<script setup>
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import AppCarousel from '@/shared/components/AppCarousel.vue';
import AppEmpty from '@/shared/components/AppEmpty.vue';
import { vInView } from '@/shared/directives/inView';
import HomeActivityCard from './HomeActivityCard.vue';
import HomeActivitySkeleton from './HomeActivitySkeleton.vue';

defineProps({
  activities: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  }
});

const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '../styles/home-ending-soon';
</style>
