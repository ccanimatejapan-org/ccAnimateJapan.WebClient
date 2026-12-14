<template>
  <!-- 「操作教學」重播鈕：點了就重新播這一頁的導覽（@click 由父層綁 tour.start）。位置由父層用 class 調整 -->
  <button type="button" class="ui-chip tour-button">
    <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="TOUR_ICON" /></svg>
    {{ t('tour.replay') }}
  </button>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import { TOUR_ICON } from '@/shared/constants/tour';

const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.tour-button .ui-icon {
  width: 18px;
  height: 18px;
  color: $color-stamp-icon;
}
</style>
