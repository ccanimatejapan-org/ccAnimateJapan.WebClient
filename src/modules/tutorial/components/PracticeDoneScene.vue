<template>
  <div class="practice-done">
    <div class="practice-done__head">
      <span class="practice-done__icon" aria-hidden="true">
        <svg class="ui-icon" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
      <div>
        <h2 class="practice-scene__title">{{ t('tutorial.scene.doneTitle') }}</h2>
        <p>{{ t('tutorial.scene.doneDescription') }}</p>
      </div>
    </div>
    <OrderCard :order="order" data-practice="order" />
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import OrderCard from '@/modules/order/components/OrderCard.vue';

// 送出後：用真的訂單卡顯示練習訂單（卡片上的連結在練習頁會被擋下來，不會連到真的訂單）
defineProps({
  order: { type: Object, required: true }
});

const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use '../styles/practice-scene';

.practice-done {
  display: grid;
  gap: 14px;
}

.practice-done__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.practice-done__head .practice-scene__title {
  margin-bottom: 4px;
}

.practice-done__head p {
  margin: 0;
  color: $color-muted;
  font-size: 0.88rem;
  line-height: 1.6;
}

.practice-done__icon {
  width: 44px;
  height: 44px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: $color-success-soft;
  color: $color-success-ink;
}

.practice-done__icon .ui-icon {
  width: 24px;
  height: 24px;
}
</style>
