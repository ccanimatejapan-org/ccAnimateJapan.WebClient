<template>
  <nav
    v-if="loading || items.length"
    class="home-pulse"
    :aria-label="t('home.pulse.label')"
    :aria-busy="loading ? 'true' : undefined"
  >
    <template v-if="loading">
      <span v-for="n in 2" :key="n" class="home-pulse__item home-pulse__item--placeholder" aria-hidden="true" />
    </template>
    <template v-else>
      <RouterLink
        v-for="item in items"
        :key="item.key"
        class="home-pulse__item"
        :class="`home-pulse__item--${item.key}`"
        :to="{ hash: item.hash }"
        :aria-label="t(item.text, { count: item.count }, item.count)"
      >
        <span class="home-pulse__icon" aria-hidden="true">
          <span v-if="item.key === 'ending'" class="home-pulse__beacon" />
          <svg v-else class="ui-icon" viewBox="0 0 24 24"><path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z" /></svg>
        </span>
        <i18n-t :keypath="item.text" :plural="item.count" tag="span" class="home-pulse__text" aria-hidden="true">
          <template #count>
            <strong class="home-pulse__count">{{ item.display }}</strong>
          </template>
        </i18n-t>
      </RouterLink>
    </template>
  </nav>
</template>

<script setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useCountUp } from '@/shared/composables/useCountUp';

// 首頁「活動快報」：一週內截止幾檔、近兩週新上架幾檔，數字從 0 跳上去；點了捲到對應區塊。
// 數字直接用首頁已經抓到的兩份活動清單的筆數，不另外打 API。兩個都是 0 就整條不顯示。
const props = defineProps({
  endingSoonCount: {
    type: Number,
    default: 0
  },
  latestCount: {
    type: Number,
    default: 0
  },
  loading: {
    type: Boolean,
    default: false
  }
});

const { t } = useI18n();
const endingDisplay = useCountUp(() => props.endingSoonCount);
const latestDisplay = useCountUp(() => props.latestCount);

const items = computed(() => [
  {
    key: 'ending',
    hash: '#ending-soon',
    text: 'home.pulse.endingSoon',
    count: props.endingSoonCount,
    display: endingDisplay.value
  },
  {
    key: 'latest',
    hash: '#activities',
    text: 'home.pulse.latest',
    count: props.latestCount,
    display: latestDisplay.value
  }
].filter((item) => item.count > 0));
</script>

<style scoped lang="scss">
@use '../styles/home-pulse';
</style>
