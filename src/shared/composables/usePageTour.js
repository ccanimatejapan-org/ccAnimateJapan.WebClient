import { nextTick, onBeforeUnmount, readonly, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  hasSeenTour,
  isTourReplayRequested,
  markTourSeen,
  resolveTourSteps,
  withoutTourReplayQuery
} from '@/shared/utils/pageTour';
import { createAppTour, nextFrame } from './appTour';
import { setPageTourActive } from './pageTourState';

// 頁面導覽教學（單頁版）：把畫面變暗、只亮出要介紹的元素，旁邊跳說明框一步步帶。
// driver.js 的共用設定在 ./appTour.js；外觀在 shared/styles/tour.scss。
//
// const tour = usePageTour({ id: 'coupons', practice: true, steps: () => [...] });
// const practicing = tour.practicing;   // 要在 template 用就拉成頂層變數（ref 放在物件裡 template 不會自動解開）
// - tour.autoStart()：第一次來才播（看過就記在 localStorage，見 utils/pageTour.js），資料載完再呼叫。
//   網址帶 ?tour=1（使用說明頁「功能操作教學」連過來的）時不管看過沒都播，並把參數從網址拿掉。
// - tour.start()：「操作教學」按鈕（shared/components/TourButton.vue）用，不管看過沒都重播。
// - practice: true ＝模擬練習：導覽期間 practicing 是 true，頁面要改顯示示範資料（各模組 utils/*Demo.js），
//   不拿顧客自己的購物車、優惠券、點數來講（空的也能完整走一遍）；導覽結束 practicing 變回 false、畫面回到真資料。
//   示範畫面只在導覽中出現，導覽中亮起來的元素不能點，所以不會真的送出任何東西。
// steps 是函式，開始時才呼叫（練習模式會等示範資料畫好才呼叫），所以文字用當下語系、條件步驟用當下畫面決定。
// 步驟裡的 title / description 會被 driver.js 當 HTML 放進畫面，只能放語系檔文字，不能放後端或使用者輸入的內容。
// 導覽進行中頁面自己的動畫都會停掉（pageTourState.js + tour.scss），導覽結束才恢復。

// 等頁面進場動畫（main 淡入上移、首頁區塊依序浮上來）跑完再量位置，不然亮起來的框會偏
const AUTO_START_DELAY = 450;

function findVisibleElement(selector) {
  const element = document.querySelector(selector);
  return element && element.getClientRects().length ? element : null;
}

export function usePageTour({ id, version = 1, steps, doneText, practice = false }) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const practicing = ref(false);
  let instance = null;
  let isUnmounted = false;
  let autoStartTimer;
  // 每次 start 都換號：練習模式要等畫面換好才開始，等的期間又按了一次就只算最後一次
  let startToken = 0;

  function finish() {
    practicing.value = false;
    setPageTourActive(false);
  }

  async function start() {
    if (isUnmounted) return false;
    window.clearTimeout(autoStartTimer);
    const token = ++startToken;
    instance?.destroy();

    // 先停掉頁面動畫（進場動畫直接跳到最後畫面）再讓 driver 量位置，亮起來的框才不會偏
    setPageTourActive(true);
    if (practice) {
      practicing.value = true;
      await nextTick();
      await nextFrame();
      if (isUnmounted || token !== startToken) return false;
    }

    const resolved = resolveTourSteps(steps(), findVisibleElement);
    if (!resolved.length) {
      finish();
      return false;
    }

    const tour = createAppTour({
      t,
      steps: resolved,
      doneText: doneText?.(),
      practice,
      onDestroyed: () => {
        if (instance !== tour) return;
        instance = null;
        finish();
      }
    });
    instance = tour;
    tour.drive();
    markTourSeen(id, version);
    return true;
  }

  async function autoStart() {
    if (isUnmounted) return;
    const replay = isTourReplayRequested(route.query);
    if (!replay && hasSeenTour(id, version)) return;
    // 先把 ?tour= 拿掉：重新整理或按上一頁回來不會又播一次
    if (replay) router.replace({ query: withoutTourReplayQuery(route.query), hash: route.hash }).catch(() => {});
    await nextTick();
    window.clearTimeout(autoStartTimer);
    autoStartTimer = window.setTimeout(() => {
      if (!isUnmounted && !instance && (replay || !hasSeenTour(id, version))) start();
    }, AUTO_START_DELAY);
  }

  onBeforeUnmount(() => {
    isUnmounted = true;
    window.clearTimeout(autoStartTimer);
    if (instance) instance.destroy();
    else if (practicing.value) finish();
  });

  return { start, autoStart, practicing: readonly(practicing) };
}
