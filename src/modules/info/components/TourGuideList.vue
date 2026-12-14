<template>
  <div class="tour-guide-group">
    <!-- 情境練習：用示範資料一步一步帶顧客實際按一次（modules/tutorial，/guide/practice/:flow），不會真的下單或扣點 -->
    <section class="tour-guide" aria-labelledby="practice-guide-title">
      <div class="tour-guide__head">
        <h2 id="practice-guide-title" class="tour-guide__title">{{ t('tutorial.list.title') }}</h2>
        <p class="tour-guide__desc">{{ t('tutorial.list.description') }}</p>
      </div>
      <ul class="tour-guide__list">
        <li v-for="flow in PRACTICE_ITEMS" :key="flow.key">
          <RouterLink class="tour-guide__link" :to="{ name: ROUTE_NAMES.GUIDE_PRACTICE, params: { flow: flow.key } }">
            <span class="tour-guide__icon" aria-hidden="true">
              <svg class="ui-icon" viewBox="0 0 24 24"><path :d="flow.icon" /></svg>
            </span>
            <span class="tour-guide__text">
              <strong>{{ t(`tutorial.flows.${flow.key}.title`) }}</strong>
              <small>{{ t(`tutorial.flows.${flow.key}.summary`) }}</small>
            </span>
            <svg class="ui-icon tour-guide__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
          </RouterLink>
        </li>
      </ul>
    </section>

    <!-- 功能操作教學：哪個功能不熟就點哪個，會帶到那一頁、資料載完後重新播一次那頁的導覽（?tour=1，見 usePageTour） -->
    <section class="tour-guide" aria-labelledby="tour-guide-title">
      <div class="tour-guide__head">
        <h2 id="tour-guide-title" class="tour-guide__title">{{ t('tour.guide.title') }}</h2>
        <p class="tour-guide__desc">{{ t('tour.guide.description') }}</p>
      </div>
      <ul class="tour-guide__list">
        <li v-for="item in items" :key="item.key">
          <RouterLink class="tour-guide__link" :to="{ name: item.route, query: { [TOUR_REPLAY_QUERY]: '1' } }">
            <span class="tour-guide__icon" aria-hidden="true">
              <svg class="ui-icon" viewBox="0 0 24 24"><path :d="item.icon" /></svg>
            </span>
            <span class="tour-guide__text">
              <strong>{{ t(`tour.guide.items.${item.key}.title`) }}</strong>
              <small>{{ t(`tour.guide.items.${item.key}.description`) }}</small>
            </span>
            <svg class="ui-icon tour-guide__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { TOUR_REPLAY_QUERY } from '@/shared/constants/tour';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { getProfile } from '@/modules/member/api/memberApi';

const { t } = useI18n();

// 每一項對應一頁的導覽（各頁的 usePageTour）；新增導覽時在這裡加一筆、語系檔補 tour.guide.items.{key}
const ICONS = {
  cart: 'M6 7h12l-1 13H7L6 7ZM9 7a3 3 0 0 1 6 0',
  coupon: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4ZM15 6v12',
  points: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v8M8 12h8'
};

// 情境練習：key 要和 modules/tutorial/utils/practiceFlows.js 的 FLOWS 一致（不存在的 key 會被路由導回這頁）
const PRACTICE_ITEMS = [
  { key: 'order', icon: ICONS.cart },
  { key: 'coupon', icon: ICONS.coupon },
  { key: 'redeem', icon: ICONS.points }
];

const GUIDE_ITEMS = [
  { key: 'home', route: ROUTE_NAMES.HOME, icon: 'M3 10.7 12 4l9 6.7M5.5 9.5V20h13V9.5M9.7 20v-5.2h4.6V20' },
  { key: 'cart', route: ROUTE_NAMES.CART, icon: ICONS.cart },
  { key: 'orders', route: ROUTE_NAMES.ORDER_LIST, icon: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4' },
  { key: 'wishPool', route: ROUTE_NAMES.WISH_POOL, icon: 'm12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6Z' },
  { key: 'coupons', route: ROUTE_NAMES.MEMBER_COUPONS, icon: ICONS.coupon },
  { key: 'points', route: ROUTE_NAMES.MEMBER_POINTS, icon: ICONS.points },
  { key: 'invite', route: ROUTE_NAMES.MEMBER_INVITE, icon: 'M4 10h16v10H4zM2 7h20v3H2zM12 7v13M12 7c-2-4-6-4-6-1.5S10 7 12 7Zm0 0c2-4 6-4 6-1.5S14 7 12 7Z' }
];

// 邀請好友和會員中心一樣：後台開啟（profile.inviteEnabled）才列出；讀不到會員資料就先不列。
// 使用說明頁不用登入也能看：沒登入時不打會員資料（會 401 被導去登入頁），其他項目點了會先走登入。
const auth = useAuthStore();
const inviteEnabled = ref(false);
const items = computed(() => GUIDE_ITEMS.filter((item) => item.key !== 'invite' || inviteEnabled.value));

onMounted(async () => {
  if (!auth.isSessionValid()) return;
  try {
    const profile = await getProfile();
    inviteEnabled.value = profile?.inviteEnabled === true;
  } catch {
    inviteEnabled.value = false;
  }
});
</script>

<style scoped lang="scss">
@use '../styles/tour-guide';
</style>
