<template>
  <section class="section narrow-section flow-practice">
    <header class="page-head">
      <RouterLink class="text-link flow-practice__back" :to="{ name: ROUTE_NAMES.USER_GUIDE }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t('tutorial.back') }}
      </RouterLink>
      <p class="eyebrow">{{ t('tutorial.eyebrow') }}</p>
      <h1>{{ t(`tutorial.flows.${flowKey}.title`) }}</h1>
      <p class="page-head__desc">{{ t(`tutorial.flows.${flowKey}.description`) }}</p>
    </header>

    <p class="flow-practice__banner" data-practice="banner">
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="TOUR_ICON" /></svg>
      <span>{{ t('tutorial.banner') }}</span>
    </p>

    <!-- 練完：再練一次、回使用說明、換別的練習 -->
    <section v-if="finished" class="panel flow-practice__finish" aria-live="polite">
      <h2 class="panel__title">{{ t('tutorial.finished.title') }}</h2>
      <p>{{ t('tutorial.finished.description') }}</p>
      <div class="flow-practice__actions">
        <AppButton @click="restart">{{ t('tutorial.finished.again') }}</AppButton>
        <RouterLink class="app-button app-button--secondary" :to="{ name: ROUTE_NAMES.USER_GUIDE }">
          {{ t('tutorial.finished.guide') }}
        </RouterLink>
      </div>
      <ul class="flow-practice__others">
        <li v-for="key in otherFlows" :key="key">
          <RouterLink class="text-link" :to="{ name: ROUTE_NAMES.GUIDE_PRACTICE, params: { flow: key } }">
            {{ t(`tutorial.flows.${key}.title`) }} ›
          </RouterLink>
        </li>
      </ul>
    </section>

    <!-- 導覽被關掉（右上角 × 或「略過」）：畫面還能自己玩，也可以接著從這一步繼續 -->
    <div v-else-if="!touring" class="flow-practice__controls">
      <span class="flow-practice__progress">{{ t('tutorial.progress', { current: stepIndex + 1, total: steps.length }) }}</span>
      <AppButton @click="goTo(stepIndex)">{{ t('tutorial.resume') }}</AppButton>
      <AppButton variant="secondary" @click="restart">{{ t('tutorial.restart') }}</AppButton>
    </div>

    <!-- 練習畫面：卡片上的連結（訂單詳情等）一律擋下來，不會離開練習頁 -->
    <div class="flow-practice__stage" @click.capture="blockLinks">
      <component :is="scene.component" v-bind="scene.props" @action="onAction" @update="onUpdate" />
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import { createAppTour, nextFrame } from '@/shared/composables/appTour';
import { setPageTourActive } from '@/shared/composables/pageTourState';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { TOUR_DEMO_IMAGE, TOUR_ICON } from '@/shared/constants/tour';
import { findCoupon, getSelectionDiscount, reconcileSelection } from '@/modules/coupon/utils/couponPicker';
import PracticeCartScene from '../components/PracticeCartScene.vue';
import PracticeCheckoutScene from '../components/PracticeCheckoutScene.vue';
import PracticeCouponsScene from '../components/PracticeCouponsScene.vue';
import PracticeDoneScene from '../components/PracticeDoneScene.vue';
import PracticePointsScene from '../components/PracticePointsScene.vue';
import PracticeProductScene from '../components/PracticeProductScene.vue';
import {
  PRACTICE_ACTION,
  PRACTICE_FLOW_KEYS,
  PRACTICE_SCENE,
  clampStepIndex,
  getPracticeSteps,
  hasPassedAction,
  nextIndexForAction
} from '../utils/practiceFlows';
import {
  PRACTICE_DELIVERY,
  PRACTICE_POINT_BALANCE,
  buildPracticeActivity,
  buildPracticeAddresses,
  buildPracticeCartItem,
  buildPracticeCouponOptions,
  buildPracticeCoupons,
  buildPracticeDeliveryTypes,
  buildPracticeOrder,
  buildPracticeProduct,
  buildRedeemedCoupon,
  buildPracticeRules
} from '../utils/practiceData';

// 情境練習頁（/guide/practice/:flow）：用示範資料，帶顧客實際按一次「下單」「使用優惠券」「點數兌換優惠券」。
// 步驟定義在 utils/practiceFlows.js；示範資料在 utils/practiceData.js；每個畫面是 components/Practice*Scene.vue，
// 盡量直接用商城真的元件（商品卡、購物車項目、結帳選擇、選券、訂單卡、優惠券），只把資料換成示範的。
// 整頁不打任何 API，不會真的下單、扣點。導覽用共用的 driver.js 設定（shared/composables/appTour.js），
// 上一步／下一步由這頁自己接管：先換畫面、等畫好，再讓 driver 移到那一步。
// 要顧客動手的步驟（action）不顯示「下一步」，按了畫面上亮起來的按鈕才往下。

const ENTER_DELAY = 400;
const EDITABLE_FIELDS = new Set(['quantity', 'note', 'deliveryTypeId', 'addressId', 'couponChoice']);

const { t } = useI18n();
const route = useRoute();
const now = new Date();

// 路由的 beforeEnter 已經擋掉不存在的練習（utils/practiceFlows.js 的 isPracticeFlow）
const flowKey = computed(() => String(route.params.flow));
const steps = computed(() => getPracticeSteps(flowKey.value));
const otherFlows = computed(() => PRACTICE_FLOW_KEYS.filter((key) => key !== flowKey.value));

const stepIndex = ref(0);
const touring = ref(false);
const finished = ref(false);
const state = reactive(createState(flowKey.value));

let tour = null;
let moveToken = 0;
let enterTimer;
let isUnmounted = false;

// 顧客可以改的東西（數量、備註、物流、收件、選券）。「使用優惠券」練習一開始就放 2 個，夠用滿額券。
// couponChoice：undefined ＝還沒動過（用最划算的）、null ＝選了不使用、{ memberCouponId, activityId } ＝選了某張。
function createState(flow) {
  return {
    quantity: flow === 'coupon' ? 2 : 1,
    note: '',
    deliveryTypeId: PRACTICE_DELIVERY.STORE,
    addressId: PRACTICE_DELIVERY.STORE,
    couponChoice: undefined
  };
}

const currentStep = computed(() => steps.value[stepIndex.value] || steps.value[0]);
const passed = (action, fallback) => hasPassedAction(steps.value, stepIndex.value, action, fallback);

// 這一步畫面上要顯示的所有示範資料（全部由「示範資料＋顧客改過的東西＋目前進度」算出來）
const practice = computed(() => {
  const activity = buildPracticeActivity(t, now);
  const product = buildPracticeProduct(t, TOUR_DEMO_IMAGE);
  const item = buildPracticeCartItem({ product, activity, quantity: state.quantity, note: state.note });
  const subtotal = product.price * state.quantity;
  const coupons = buildPracticeCoupons(t, now);
  const couponOptions = buildPracticeCouponOptions(coupons, { activityId: activity.id, activityName: activity.name, subtotal });
  const couponSelection = reconcileSelection(couponOptions, state.couponChoice, { choseNone: state.couponChoice === null });
  const discount = getSelectionDiscount(couponOptions, couponSelection);
  const couponName = findCoupon(couponOptions, couponSelection?.memberCouponId)?.name || '';
  const rules = buildPracticeRules(t);
  const redeemRule = rules[0];
  const redeemed = passed(PRACTICE_ACTION.CONFIRM_REDEEM, false);
  const redeemedCoupon = buildRedeemedCoupon(redeemRule, now);
  return {
    activity,
    product,
    item,
    subtotal,
    coupons: redeemed ? [redeemedCoupon, ...coupons] : coupons,
    redeemedCouponId: redeemed ? redeemedCoupon.id : null,
    couponOptions,
    couponSelection,
    discount,
    couponName,
    order: buildPracticeOrder({ activity, subtotal, discount, couponName, now }),
    rules,
    redeemRule,
    balance: redeemed ? PRACTICE_POINT_BALANCE - redeemRule.points : PRACTICE_POINT_BALANCE
  };
});

const scene = computed(() => {
  const data = practice.value;
  switch (currentStep.value?.scene) {
    case PRACTICE_SCENE.PRODUCT:
    case PRACTICE_SCENE.ADD:
      return {
        component: PracticeProductScene,
        props: {
          product: data.product,
          activity: data.activity,
          adding: currentStep.value.scene === PRACTICE_SCENE.ADD,
          quantity: state.quantity,
          note: state.note
        }
      };
    case PRACTICE_SCENE.CART:
      return {
        component: PracticeCartScene,
        props: { activity: data.activity, item: data.item, selected: passed(PRACTICE_ACTION.SELECT_ACTIVITY, true) }
      };
    case PRACTICE_SCENE.CHECKOUT:
      return {
        component: PracticeCheckoutScene,
        props: {
          activity: data.activity,
          quantity: state.quantity,
          subtotal: data.subtotal,
          deliveryTypes: buildPracticeDeliveryTypes(t),
          deliveryTypeId: state.deliveryTypeId,
          addresses: buildPracticeAddresses(t, state.deliveryTypeId),
          addressId: state.addressId,
          couponOptions: data.couponOptions,
          couponSelection: data.couponSelection,
          discount: data.discount,
          couponName: data.couponName
        }
      };
    case PRACTICE_SCENE.DONE:
      return { component: PracticeDoneScene, props: { order: data.order } };
    case PRACTICE_SCENE.POINTS:
    case PRACTICE_SCENE.REDEEM:
      return {
        component: PracticePointsScene,
        props: {
          balance: data.balance,
          rules: data.rules,
          confirmingRule: currentStep.value.scene === PRACTICE_SCENE.REDEEM ? data.redeemRule : null
        }
      };
    case PRACTICE_SCENE.COUPONS:
    default:
      return { component: PracticeCouponsScene, props: { coupons: data.coupons, highlightId: data.redeemedCouponId } };
  }
});

// driver.js 的步驟：元素用函式，換完畫面後才去找；要動手的步驟拿掉「下一步」、亮起來的地方可以按
function buildTourSteps() {
  const base = `tutorial.flows.${flowKey.value}.steps`;
  return steps.value.map((step) => {
    const description = t(`${base}.${step.key}.description`);
    return {
      element: () => document.querySelector(step.target),
      popover: {
        title: t(`${base}.${step.key}.title`),
        // 只放語系檔文字（driver.js 會當 HTML 插入）
        description: step.action
          ? `${description}<span class="app-tour__action-hint">${t('tutorial.tapHint')}</span>`
          : description,
        showButtons: step.action ? ['previous', 'close'] : ['next', 'previous', 'close']
      },
      disableActiveInteraction: !(step.action || step.interactive)
    };
  });
}

function createTour() {
  const instance = createAppTour({
    t,
    steps: buildTourSteps(),
    practice: true,
    doneText: t('tutorial.finish'),
    onNextClick: () => {
      // 要動手的步驟不能用鍵盤 → 跳過
      if (currentStep.value?.action) return;
      if (stepIndex.value >= steps.value.length - 1) {
        finished.value = true;
        instance.destroy();
        return;
      }
      goTo(stepIndex.value + 1);
    },
    onPrevClick: () => {
      if (stepIndex.value > 0) goTo(stepIndex.value - 1);
    },
    onDestroyed: () => {
      if (tour !== instance) return;
      tour = null;
      touring.value = false;
      setPageTourActive(false);
      if (finished.value) window.scrollTo({ top: 0 });
    }
  });
  return instance;
}

// 換到第 index 步：先換畫面、等畫好，再讓 driver 亮起那一步的元素
async function goTo(index) {
  const token = ++moveToken;
  stepIndex.value = clampStepIndex(steps.value, index);
  finished.value = false;
  touring.value = true;
  setPageTourActive(true);
  await nextTick();
  await nextFrame();
  if (isUnmounted || token !== moveToken) return;

  if (tour?.isActive()) {
    tour.moveTo(stepIndex.value);
  } else {
    tour = createTour();
    tour.drive(stepIndex.value);
  }
}

function onAction(action) {
  const next = nextIndexForAction(steps.value, stepIndex.value, action);
  if (next === null) return;
  if (touring.value) goTo(next);
  else stepIndex.value = next;
}

function onUpdate({ field, value } = {}) {
  if (!EDITABLE_FIELDS.has(field)) return;
  state[field] = value;
  // 換物流就帶入那種物流的常用收件資料（練習裡一種物流一筆，id 和物流一樣）
  if (field === 'deliveryTypeId') state.addressId = value;
}

function stopTour() {
  window.clearTimeout(enterTimer);
  moveToken += 1;
  const current = tour;
  tour = null;
  current?.destroy();
  touring.value = false;
  setPageTourActive(false);
}

function restart() {
  stopTour();
  Object.assign(state, createState(flowKey.value));
  finished.value = false;
  window.scrollTo({ top: 0 });
  goTo(0);
}

function blockLinks(event) {
  if (!event.target.closest?.('a[href]')) return;
  event.preventDefault();
  event.stopPropagation();
}

function startLater() {
  window.clearTimeout(enterTimer);
  // 等頁面進場動畫跑完再開始，亮框位置才準
  enterTimer = window.setTimeout(() => {
    if (!isUnmounted) goTo(0);
  }, ENTER_DELAY);
}

// 從練完的畫面點別的練習：同一頁換參數，整個重來
watch(flowKey, () => {
  stopTour();
  Object.assign(state, createState(flowKey.value));
  stepIndex.value = 0;
  finished.value = false;
  startLater();
});

onMounted(startLater);

onBeforeUnmount(() => {
  isUnmounted = true;
  stopTour();
});
</script>

<style scoped lang="scss">
@use '../styles/flow-practice';
</style>
