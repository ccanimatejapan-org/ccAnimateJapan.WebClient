<template>
  <section class="section narrow-section point-card">
    <header class="page-head">
      <RouterLink class="text-link point-card__back" :to="{ name: ROUTE_NAMES.MEMBER_CENTER }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t('nav.member') }}
      </RouterLink>
      <p class="eyebrow">{{ t('points.eyebrow') }}</p>
      <h1>{{ t('points.title') }}</h1>
      <p class="page-head__desc">{{ t('points.desc') }}</p>
      <TourButton class="page-head__tour" @click="tour.start()" />
    </header>

    <AppLoading v-if="isLoading && !practicing" :label="t('common.loading')" />

    <div v-else-if="loadFailed && !practicing" class="panel point-card__error">
      <p>{{ t('points.loadFailed') }}</p>
      <AppButton variant="secondary" @click="load">{{ t('points.retry') }}</AppButton>
    </div>

    <template v-else>
      <section class="point-card__card" :aria-label="t('points.title')" data-tour="points-card">
        <div class="point-card__card-head">
          <p class="point-card__brand">{{ t('points.cardBrand') }}</p>
          <!-- 點數從 0 跳到目前餘額；跳動中的數字不給報讀器唸，改唸最終數字 -->
          <div class="point-card__balance" role="group" :aria-label="`${t('points.balance')} ${shownBalance} ${t('points.unit')}`">
            <span aria-hidden="true">{{ t('points.balance') }}</span>
            <strong aria-hidden="true">{{ balanceDisplay }}<small>{{ t('points.unit') }}</small></strong>
          </div>
        </div>
        <StampGrid :balance="shownBalance" />
        <div v-if="nextRedemption" class="point-card__next">
          <div
            class="point-card__progress"
            role="progressbar"
            aria-valuemin="0"
            :aria-valuemax="nextRedemption.points"
            :aria-valuenow="Math.min(shownBalance, nextRedemption.points)"
            :aria-label="nextRedemptionText"
          >
            <span :style="{ width: `${getRedeemProgress(nextRedemption, shownBalance)}%` }"></span>
          </div>
          <p>{{ nextRedemptionText }}</p>
        </div>
      </section>

      <!-- 兌換（1C）：沒有上架的兌換項目時整塊不出現 -->
      <section v-if="shownRules.length || shownRulesFailed" class="panel point-card__redeem" data-tour="points-redeem">
        <div class="point-card__panel-head">
          <h2 class="panel__title">{{ t('points.redeem.title') }}</h2>
          <RouterLink class="text-link point-card__coupons-link" :to="{ name: ROUTE_NAMES.MEMBER_COUPONS }">
            {{ t('points.redeem.myCoupons') }}
          </RouterLink>
        </div>

        <div v-if="shownRulesFailed" class="point-card__error">
          <p role="alert">{{ t('points.redeem.rulesFailed') }}</p>
          <AppButton variant="secondary" @click="loadRules">{{ t('points.retry') }}</AppButton>
        </div>
        <ul v-else class="point-card__tickets">
          <li
            v-for="rule in shownRules"
            :key="rule.id"
            class="point-card__ticket"
            :class="{ 'is-ready': canRedeem(rule, shownBalance) }"
          >
            <!-- 票根：要幾點（按鈕文字已經有，報讀器不用再唸一次） -->
            <div class="point-card__ticket-stub" aria-hidden="true">
              <strong>{{ rule.points }}</strong>
              <span>{{ t('points.unit') }}</span>
            </div>
            <div class="point-card__ticket-body">
              <div class="point-card__row-text">
                <span class="point-card__row-title">{{ rule.couponName }}</span>
                <small class="point-card__row-meta">{{ formatRedeemTerms(rule, t) }}</small>
              </div>
              <AppButton
                class="point-card__redeem-button"
                :variant="canRedeem(rule, shownBalance) ? 'primary' : 'secondary'"
                :disabled="!canRedeem(rule, shownBalance) || isRedeeming"
                @click="openRedeem(rule)"
              >
                {{
                  canRedeem(rule, shownBalance)
                    ? t('points.redeem.button', { points: rule.points })
                    : t('points.redeem.shortfall', { points: getRedeemShortfall(rule, shownBalance) })
                }}
              </AppButton>
            </div>
          </li>
        </ul>
      </section>

      <section class="panel point-card__ledger" data-tour="points-ledger">
        <h2 class="panel__title">{{ t('points.ledger.title') }}</h2>

        <ol v-if="shownItems.length" class="point-card__timeline">
          <li v-for="entry in shownItems" :key="entry.id" class="point-card__entry">
            <span class="point-card__entry-icon" :class="`is-${getPointLedgerKind(entry)}`" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path :d="LEDGER_ICONS[getPointLedgerKind(entry)]" /></svg>
            </span>
            <div class="point-card__row-text">
              <span class="point-card__row-title">{{ getPointLedgerTitle(entry, t) }}</span>
              <RouterLink
                v-if="getPointLedgerOrderId(entry)"
                class="text-link point-card__row-meta point-card__row-link"
                :to="{ name: ROUTE_NAMES.ORDER_DETAIL, params: { id: getPointLedgerOrderId(entry) } }"
              >
                {{ getPointLedgerMeta(entry, t) }}
              </RouterLink>
              <small v-else class="point-card__row-meta">{{ getPointLedgerMeta(entry, t) }}</small>
            </div>
            <span class="point-card__delta" :class="`is-${getPointDeltaTone(entry.delta)}`">
              {{ formatPointDelta(entry.delta) }}
            </span>
          </li>
        </ol>
        <div v-else class="point-card__empty">
          <p>{{ t('points.ledger.empty') }}</p>
        </div>

        <p v-if="loadMoreFailed && !practicing" class="point-card__more-error" role="alert">{{ t('points.loadMoreFailed') }}</p>
        <AppButton
          v-if="hasMore && !practicing"
          variant="secondary"
          class="point-card__more"
          :disabled="isLoadingMore"
          @click="loadMore"
        >
          {{ isLoadingMore ? t('common.loading') : t('points.loadMore') }}
        </AppButton>
      </section>

      <p class="notice" data-tour="points-notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
        <span>{{ t('points.notice') }}</span>
      </p>
    </template>

    <RedeemSheet
      :rule="redeemTarget"
      :balance="balance"
      :is-submitting="isRedeeming"
      @close="closeRedeem"
      @confirm="confirmRedeem"
    />
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import TourButton from '@/shared/components/TourButton.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { useCountUp } from '@/shared/composables/useCountUp';
import { usePageTour } from '@/shared/composables/usePageTour';
import { useUiStore } from '@/shared/stores/uiStore';
import { getMyPoints, getRedemptionRules, redeemPoints } from '../api/pointApi';
import RedeemSheet from '../components/RedeemSheet.vue';
import StampGrid from '../components/StampGrid.vue';
import { buildDemoPointCard } from '../utils/pointDemo';
import {
  POINT_LEDGER_PAGE_SIZE,
  canRedeem,
  findNextRedemption,
  formatPointDelta,
  formatRedeemRejection,
  formatRedeemTerms,
  getPointDeltaTone,
  getPointLedgerKind,
  getPointLedgerMeta,
  getPointLedgerOrderId,
  getPointLedgerTitle,
  getRedeemProgress,
  getRedeemRejection,
  getRedeemShortfall,
  mergeLedgerPages
} from '../utils/pointDisplay';

// 集點卡（畫面 F6）：點數、8 格、點數紀錄（1B），兌換區塊與確認面板 F7（1C）。
// 點數與能不能換都以後端為準：兌換完（成功或被拒）都重抓點數與兌換項目。
const { t } = useI18n();
const ui = useUiStore();

// 點數紀錄左邊的線條圖示（依紀錄種類）。
const LEDGER_ICONS = {
  earned: 'M12 5v14M5 12h14',
  revoked: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  adjusted: 'M4 20v-6M4 10V4M12 20v-8M12 8V4M20 20v-4M20 12V4M2 14h4M10 8h4M18 16h4',
  redeemed: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4ZM15 6v12',
  unknown: 'M12 8v5M12 16.5h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'
};

const balance = ref(0);
const items = ref([]);
const totalCount = ref(0);
const page = ref(1);
const isLoading = ref(true);
const loadFailed = ref(false);
const isLoadingMore = ref(false);
const loadMoreFailed = ref(false);
const lastPageEmpty = ref(false);

const rules = ref([]);
const rulesFailed = ref(false);
const redeemTarget = ref(null);
const isRedeeming = ref(false);

// 集點卡導覽是模擬練習：導覽期間畫面換成示範點數（utils/pointDemo.js：6 點、兩個兌換項目、幾筆紀錄），
// 顧客還沒有點數也能看懂怎麼集點、怎麼換；導覽結束換回真的點數。
const tour = usePageTour({
  id: 'points',
  practice: true,
  steps: () => [
    { target: '[data-tour="points-card"]', title: t('tour.points.card.title'), description: t('tour.points.card.description') },
    { target: '[data-tour="points-redeem"]', title: t('tour.points.redeem.title'), description: t('tour.points.redeem.description') },
    { target: '[data-tour="points-ledger"]', title: t('tour.points.ledger.title'), description: t('tour.points.ledger.description') },
    { target: '[data-tour="points-notice"]', title: t('tour.points.notice.title'), description: t('tour.points.notice.description') }
  ]
});
const practicing = tour.practicing;

// 畫面上用的點數／兌換項目／紀錄：平常是真資料，練習時是示範資料
const demo = computed(() => (practicing.value ? buildDemoPointCard(t) : null));
const shownBalance = computed(() => demo.value?.balance ?? balance.value);
const shownRules = computed(() => demo.value?.rules ?? rules.value);
const shownRulesFailed = computed(() => !demo.value && rulesFailed.value);
const shownItems = computed(() => demo.value?.items ?? items.value);

// 卡片上的大數字：卡片出現（載入完）時從 0 跳到餘額；兌換後餘額變了也會重跳一次
const balanceDisplay = useCountUp(() => (isLoading.value && !practicing.value ? 0 : shownBalance.value));

const hasMore = computed(() => !lastPageEmpty.value && items.value.length < totalCount.value);
const nextRedemption = computed(() => findNextRedemption(shownRules.value, shownBalance.value));
const nextRedemptionText = computed(() =>
  nextRedemption.value
    ? t('points.redeem.next', {
        points: getRedeemShortfall(nextRedemption.value, shownBalance.value),
        name: nextRedemption.value.couponName
      })
    : ''
);

function toCount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : 0;
}

function applyFirstPage(result) {
  balance.value = toCount(result?.balance);
  totalCount.value = toCount(result?.totalCount);
  items.value = mergeLedgerPages([], result?.items);
  page.value = 1;
  loadMoreFailed.value = false;
  lastPageEmpty.value = false;
}

// 兌換項目讀不到只影響兌換區塊，不擋整頁。
async function loadRules() {
  try {
    rules.value = await getRedemptionRules();
    rulesFailed.value = false;
  } catch {
    rulesFailed.value = true;
  }
}

async function load() {
  isLoading.value = true;
  loadFailed.value = false;
  const rulesLoading = loadRules();
  try {
    applyFirstPage(await getMyPoints({ page: 1, pageSize: POINT_LEDGER_PAGE_SIZE }));
  } catch {
    loadFailed.value = true;
  } finally {
    await rulesLoading;
    isLoading.value = false;
  }
}

// 兌換後重抓第一頁紀錄與兌換項目（不顯示整頁讀取中；失敗就保留目前畫面）。
async function refresh() {
  await Promise.all([
    getMyPoints({ page: 1, pageSize: POINT_LEDGER_PAGE_SIZE }).then(applyFirstPage, () => {}),
    loadRules()
  ]);
}

// 下一頁接在後面；餘額也用最新的（載入期間可能剛好有點數進出）。
async function loadMore() {
  if (isLoadingMore.value) return;
  isLoadingMore.value = true;
  loadMoreFailed.value = false;
  try {
    const nextPage = page.value + 1;
    const result = await getMyPoints({ page: nextPage, pageSize: POINT_LEDGER_PAGE_SIZE });
    const nextItems = Array.isArray(result?.items) ? result.items : [];
    balance.value = toCount(result?.balance);
    totalCount.value = toCount(result?.totalCount);
    items.value = mergeLedgerPages(items.value, nextItems);
    page.value = nextPage;
    lastPageEmpty.value = nextItems.length === 0;
  } catch {
    loadMoreFailed.value = true;
  } finally {
    isLoadingMore.value = false;
  }
}

function openRedeem(rule) {
  if (practicing.value || isRedeeming.value || !canRedeem(rule, balance.value)) return;
  redeemTarget.value = rule;
}

function closeRedeem() {
  if (!isRedeeming.value) redeemTarget.value = null;
}

// 不論成敗都關面板並重抓：網路錯誤時伺服器可能其實已經換成功，不要讓顧客停在面板上再按一次。
async function confirmRedeem(rule) {
  if (isRedeeming.value || !rule) return;
  isRedeeming.value = true;
  try {
    const result = await redeemPoints(rule.id);
    redeemTarget.value = null;
    if (result?.balance != null) balance.value = toCount(result.balance);
    ui.showToast({
      title: t('points.redeem.successTitle'),
      message: t('points.redeem.successMessage', { name: result?.couponName || rule.couponName })
    });
  } catch (error) {
    redeemTarget.value = null;
    const rejection = getRedeemRejection(error);
    ui.showToast({
      type: 'warning',
      title: t('points.redeem.failedTitle'),
      message: rejection ? formatRedeemRejection(rejection, t) : t('points.redeem.failedMessage'),
      duration: 5200
    });
  } finally {
    await refresh();
    isRedeeming.value = false;
  }
}

onMounted(async () => {
  await load();
  // 導覽用示範資料，真的資料載入失敗也照樣能播
  tour.autoStart();
});
</script>

<style scoped lang="scss">
@use '../styles/point-card';
</style>
