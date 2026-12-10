<template>
  <section class="member-home">
    <div class="member-home__card">
      <div class="member-home__identity">
        <div class="member-home__avatar" aria-hidden="true">
          <img
            v-if="avatarUrl"
            :src="avatarUrl"
            alt=""
            referrerpolicy="no-referrer"
            draggable="false"
            @error="avatarFailed = true"
          />
          <template v-else>{{ initial }}</template>
        </div>
        <div class="member-home__identity-text">
          <p class="eyebrow">{{ t('member.home.eyebrow') }}</p>
          <h1>{{ profile?.name || t('member.home.fallbackName') }}</h1>
          <p v-if="profile?.email" class="member-home__email">{{ profile.email }}</p>
        </div>
      </div>
      <!-- 讀不到就顯示「–」，不要顯示 0 讓人以為券或點數不見了。
           讀到時數字從 0 跳上去；跳動中的數字不給報讀器唸，連結名稱直接用最終數字。 -->
      <div class="member-home__stats">
        <RouterLink
          class="member-home__stat"
          :to="{ name: ROUTE_NAMES.MEMBER_COUPONS }"
          :aria-label="`${t('member.home.statCoupons')} ${usableCouponCount ?? '–'}`"
        >
          <strong>{{ usableCouponCount === null ? '–' : couponCountDisplay }}</strong>
          <span>{{ t('member.home.statCoupons') }}</span>
        </RouterLink>
        <RouterLink
          class="member-home__stat"
          :to="{ name: ROUTE_NAMES.MEMBER_POINTS }"
          :aria-label="`${t('member.home.statPoints')} ${pointBalance ?? '–'}`"
        >
          <strong>{{ pointBalance === null ? '–' : pointBalanceDisplay }}</strong>
          <span>{{ t('member.home.statPoints') }}</span>
        </RouterLink>
      </div>
    </div>

    <section class="panel">
      <div class="member-home__panel-head">
        <h2 class="panel__title">{{ t('nav.orders') }}</h2>
        <RouterLink class="text-link" :to="{ name: ROUTE_NAMES.ORDER_LIST }">
          {{ t('member.home.viewAllOrders') }}
          <svg class="ui-icon member-home__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
        </RouterLink>
      </div>
      <div class="member-home__stages">
        <RouterLink
          v-for="stage in ORDER_STAGES"
          :key="stage.value"
          class="member-home__stage"
          :class="{ 'has-orders': orderCounts?.[stage.value] > 0 }"
          :to="{ name: ROUTE_NAMES.ORDER_LIST, query: { stage: stage.value } }"
          :aria-label="orderCounts
            ? `${t(stage.labelKey)} ${t('member.home.orderCount', { count: orderCounts[stage.value] })}`
            : t(stage.labelKey)"
        >
          <span class="member-home__stage-icon" aria-hidden="true">
            <svg class="ui-icon" viewBox="0 0 24 24"><path :d="STAGE_ICONS[stage.value]" /></svg>
            <span v-if="orderCounts?.[stage.value] > 0" class="member-home__stage-count">{{ orderCounts[stage.value] }}</span>
          </span>
          <span class="member-home__stage-label" aria-hidden="true">{{ t(stage.labelKey) }}</span>
        </RouterLink>
      </div>
    </section>

    <nav class="panel member-home__menu" :aria-label="t('member.title')">
      <RouterLink
        v-for="item in menuItems"
        :key="item.label"
        class="member-home__row"
        :to="{ name: item.name }"
      >
        <span class="member-home__row-label">
          <span class="member-home__icon" aria-hidden="true">
            <svg class="ui-icon" viewBox="0 0 24 24"><path :d="item.icon" /></svg>
          </span>
          {{ t(item.label) }}
        </span>
        <span class="member-home__row-value">
          <span v-if="item.badge" class="member-home__badge">{{ item.badge }}</span>
          <svg class="ui-icon member-home__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
        </span>
      </RouterLink>
    </nav>

    <section class="panel member-home__menu">
      <h2 class="panel__title">{{ t('member.home.support') }}</h2>
      <a
        v-for="link in supportLinks"
        :key="link.label"
        class="member-home__row"
        :href="link.href"
        target="_blank"
        rel="noopener"
      >
        <span class="member-home__row-label">
          <span class="member-home__icon member-home__icon--green" aria-hidden="true">
            <svg class="ui-icon" viewBox="0 0 24 24"><path :d="ICONS.message" /></svg>
          </span>
          {{ t(link.label) }}
        </span>
        <svg class="ui-icon member-home__arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </a>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { externalLinks } from '@/shared/constants/externalLinks';
import { useCountUp } from '@/shared/composables/useCountUp';
import { countOrdersByStage, ORDER_STAGES } from '@/modules/order/utils/orderStages';
import { getOrders } from '@/modules/order/api/orderApi';
import { getMyCoupons } from '@/modules/coupon/api/couponApi';
import { getMyPoints } from '@/modules/points/api/pointApi';
import { getProfile } from '../api/memberApi';

// 訂單四格的圖示：已下單（單據）、待付款（錢包）、待出貨（箱子）、已完成（勾勾）
const STAGE_ICONS = {
  customerOrdered: 'M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2ZM9 8h6M9 12h6',
  awaitingPayment: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2ZM16 14.5h.01',
  awaitingShipment: 'm3 7 9-4 9 4v11l-9 4-9-4ZM3 7l9 4 9-4M12 11v11',
  completed: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 12.5l2.7 2.7L16 10'
};

const ICONS = {
  user: 'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  ticket: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4ZM14 5v14',
  stamp: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 10.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M13.5 10.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M19 10.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M6.5 15h11',
  gift: 'M20 12v9H4v-9M2 7h20v5H2ZM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7ZM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7Z',
  book: 'M12 5C8 2 4 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1ZM12 5v16',
  info: 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  message: 'M21 11a9 9 0 0 1-9 9H4l-3 2 2-6a9 9 0 1 1 18-5Z'
};

const { t } = useI18n();
const profile = ref(null);
const orderCounts = ref(null);
// null = 還沒讀到或讀取失敗（會員卡上顯示「–」，選單徽章不顯示）
const usableCouponCount = ref(null);
const pointBalance = ref(null);
// 會員卡上的數字：讀到後從 0 跳到實際值
const couponCountDisplay = useCountUp(() => usableCouponCount.value ?? 0);
const pointBalanceDisplay = useCountUp(() => pointBalance.value ?? 0);

const menuItems = computed(() => [
  { name: ROUTE_NAMES.MEMBER_PROFILE, label: 'member.profile', icon: ICONS.user },
  { name: ROUTE_NAMES.MEMBER_ADDRESS_BOOK, label: 'member.addressBook', icon: ICONS.pin },
  {
    name: ROUTE_NAMES.MEMBER_COUPONS,
    label: 'member.home.coupons',
    icon: ICONS.ticket,
    badge: usableCouponCount.value > 0 ? t('member.home.couponCount', { count: usableCouponCount.value }) : ''
  },
  {
    name: ROUTE_NAMES.MEMBER_POINTS,
    label: 'member.home.points',
    icon: ICONS.stamp,
    badge: pointBalance.value > 0 ? t('member.home.pointCount', { count: pointBalance.value }) : ''
  },
  // 邀請好友（1D）：後台開啟且兩個券種都啟用時才出現（profile.inviteEnabled）。
  ...(profile.value?.inviteEnabled ? [{ name: ROUTE_NAMES.MEMBER_INVITE, label: 'member.home.invite', icon: ICONS.gift }] : []),
  { name: ROUTE_NAMES.USER_GUIDE, label: 'footer.userGuide', icon: ICONS.book },
  { name: ROUTE_NAMES.PURCHASE_NOTICE, label: 'footer.purchaseNotice', icon: ICONS.info }
]);

const supportLinks = [
  { href: externalLinks.lineOfficial, label: 'footer.lineOfficial' },
  { href: externalLinks.lineCommunity, label: 'footer.lineCommunity' },
  { href: externalLinks.instagram, label: 'footer.instagram' },
  { href: externalLinks.threads, label: 'footer.threads' }
];

const initial = computed(() => (profile.value?.name || 'CC').trim().slice(0, 1));
// 頭像用會員的 LINE 大頭貼（後端 members.pictureUrl，登入時由 LINE profile 同步）；
// 沒有、不是 http(s) 網址或載入失敗（顧客換頭像後舊網址會 404）就退回名字首字。
const avatarFailed = ref(false);
const avatarUrl = computed(() => {
  const url = String(profile.value?.pictureUrl ?? '').trim();
  if (avatarFailed.value || !/^https?:\/\//i.test(url)) return '';
  return url;
});
watch(() => profile.value?.pictureUrl, () => {
  avatarFailed.value = false;
});

async function loadProfile() {
  try {
    profile.value = await getProfile();
  } catch {
    profile.value = null;
  }
}

async function loadOrderCounts() {
  try {
    const result = await getOrders();
    orderCounts.value = countOrdersByStage(Array.isArray(result) ? result : result?.items);
  } catch {
    orderCounts.value = null;
  }
}

// 徽章只是提示，讀不到就不顯示。
async function loadUsableCouponCount() {
  try {
    const coupons = await getMyCoupons('usable');
    usableCouponCount.value = Array.isArray(coupons) ? coupons.length : 0;
  } catch {
    usableCouponCount.value = null;
  }
}

// 點數徽章同樣只是提示；只要餘額，紀錄拿 1 筆就好。
async function loadPointBalance() {
  try {
    const result = await getMyPoints({ page: 1, pageSize: 1 });
    const balance = Number(result?.balance);
    pointBalance.value = Number.isFinite(balance) ? balance : null;
  } catch {
    pointBalance.value = null;
  }
}

onMounted(() => {
  loadProfile();
  loadOrderCounts();
  loadUsableCouponCount();
  loadPointBalance();
});
</script>

<style scoped lang="scss">
@use '../styles/member-home';
</style>
