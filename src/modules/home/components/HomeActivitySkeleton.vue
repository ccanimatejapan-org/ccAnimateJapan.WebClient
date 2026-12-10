<template>
  <div class="card-grid home-skeleton" role="status" :aria-label="t('common.loading')">
    <div v-for="n in count" :key="n" class="home-skeleton__card" aria-hidden="true">
      <div class="home-skeleton__media" />
      <div class="home-skeleton__body">
        <span class="home-skeleton__line home-skeleton__line--short" />
        <span class="home-skeleton__line" />
        <span class="home-skeleton__line home-skeleton__line--mid" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';

// 首頁活動區載入中：和 HomeActivityCard 同尺寸的灰色閃光骨架（取代轉圈圈，版面不會跳）。
defineProps({
  count: {
    type: Number,
    default: 4
  }
});

const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.home-skeleton__card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid $color-border;
  border-radius: $radius-card;
  background: $color-paper;
}

.home-skeleton__media {
  aspect-ratio: 1.25;
  @include skeleton-shimmer;
}

.home-skeleton__body {
  display: grid;
  gap: 8px;
  padding: 12px;
}

.home-skeleton__line {
  display: block;
  height: 10px;
  border-radius: 999px;
  @include skeleton-shimmer;
}

.home-skeleton__line--short {
  width: 40%;
}

.home-skeleton__line--mid {
  width: 62%;
}

@media (min-width: 700px) {
  .home-skeleton__body {
    padding: 16px;
  }
}
</style>
