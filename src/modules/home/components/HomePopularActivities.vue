<template>
  <section v-if="popularActivities.length" class="home-popular">
    <div v-in-view class="section-head">
      <h2>{{ t('home.popular.title') }}</h2>
    </div>
    <AppCarousel v-in-view="{ threshold: 0.5 }" class="home-popular__carousel" :gap="12">
      <div
        v-for="(activity, index) in popularActivities"
        :key="activity.id"
        class="home-popular__item"
      >
        <HomeActivityCard :activity="activity" :rank="index + 1" variant="compact" />
      </div>
    </AppCarousel>
  </section>
</template>

<script setup>
import { onMounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import { useActivityStore } from '@/modules/activity/stores/activityStore';
import AppCarousel from '@/shared/components/AppCarousel.vue';
import { vInView } from '@/shared/directives/inView';

import HomeActivityCard from './HomeActivityCard.vue';

const { t } = useI18n();
const activityStore = useActivityStore();
const { popularActivities } = storeToRefs(activityStore);

onMounted(() => {
  activityStore.fetchPopularActivities(5);
});
</script>

<style scoped lang="scss">
@use '../styles/home-popular';
</style>
