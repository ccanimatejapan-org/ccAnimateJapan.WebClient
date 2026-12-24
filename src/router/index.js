import { createRouter, createWebHistory } from 'vue-router';
import DefaultLayout from '@/layouts/DefaultLayout.vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import homeRoutes from '@/modules/home/routes';
import productRoutes from '@/modules/product/routes';
import activityRoutes from '@/modules/activity/routes';
import cartRoutes from '@/modules/cart/routes';
import checkoutRoutes from '@/modules/checkout/routes';
import orderRoutes from '@/modules/order/routes';
import authRoutes from '@/modules/auth/routes';
import memberRoutes from '@/modules/member/routes';
import couponRoutes from '@/modules/coupon/routes';
import pointRoutes from '@/modules/points/routes';
import infoRoutes from '@/modules/info/routes';
import wishPoolRoutes from '@/modules/wishPool/routes';
import tutorialRoutes from '@/modules/tutorial/routes';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { useUiStore } from '@/shared/stores/uiStore';
import { ensureServerAwake } from '@/shared/api/httpClient';
import { resolveLoginFailureRoute } from '@/modules/auth/utils/loginFailure';
import { hasPendingLiffState } from '@/shared/utils/entrySource';
import { rememberPendingInvite } from '@/shared/utils/pendingInvite';
import { ACCOUNT_CHECK, resolveBlockedNavigation } from '@/shared/utils/accountBlock';
import {
  ensureLiffReady,
  getAccessToken,
  getFriendFlag,
  isInClient,
  isLiffConfigured,
  isLoggedIn,
  login as liffLogin,
  rememberEntrySource
} from '@/shared/composables/liffClient';

const PUBLIC_ROUTE_NAMES = new Set([
  ROUTE_NAMES.LOGIN,
  ROUTE_NAMES.LINE_CALLBACK,
  ROUTE_NAMES.LINE_ADD_FRIEND,
  ROUTE_NAMES.PURCHASE_NOTICE,
  ROUTE_NAMES.PRIVACY_POLICY,
  ROUTE_NAMES.TERMS,
  ROUTE_NAMES.USER_GUIDE,
  ROUTE_NAMES.GUIDE_PRACTICE
]);

const routes = [
  {
    path: '/',
    component: DefaultLayout,
    children: [
      ...homeRoutes,
      ...productRoutes,
      ...activityRoutes,
      ...cartRoutes,
      ...checkoutRoutes,
      ...orderRoutes,
      ...memberRoutes,
      ...couponRoutes,
      ...pointRoutes,
      ...infoRoutes,
      ...wishPoolRoutes,
      ...tutorialRoutes
    ]
  },
  {
    path: '/auth',
    component: AuthLayout,
    children: authRoutes
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
];

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to) {
    if (to.hash) {
      return {
        el: to.hash,
        top: 96,
        behavior: 'smooth'
      };
    }

    return { top: 0 };
  }
});

// 有 session 時，每次開站（這次載入的第一次導頁）先向伺服器確認一次帳號狀態，
// 避免被拉黑前就登入的人還能看到商城。之後換頁不再打。
async function verifySessionOnce(auth) {
  if (auth.isAccountVerified()) return ACCOUNT_CHECK.ACTIVE;

  const ui = useUiStore();
  ui.setGlobalLoading(true);
  const coldTimer = setTimeout(() => {
    ui.setGlobalLoading(true, 'auth.wakingServer');
  }, 2500);
  try {
    return await auth.verifyAccount();
  } finally {
    clearTimeout(coldTimer);
    ui.setGlobalLoading(false);
  }
}

// Entering the shop requires a LINE login (and friendship). The whole LIFF flow
// lives here so it works no matter which route the LIFF endpoint opens.
router.beforeEach(async (to) => {
  // 從官方帳號進站（from=oa）要在第一次導頁時就記住，之後站內網址就沒有這個參數了。
  rememberEntrySource(to.query);
  // 邀請連結的 ?invite=（含 liff.state 裡的）也在這裡記到 localStorage（7 天），
  // 一定要在下面導去加好友頁之前：加完好友通常是從官方帳號重新打開，網址上的碼已經不在了。
  rememberPendingInvite(to.query);

  const auth = useAuthStore();

  // 黑名單最優先：被標記的訪客不論去哪（含公開說明頁）都固定在黑名單頁；
  // 沒被標記的人不能停在黑名單頁。
  const blockedNavigation = resolveBlockedNavigation({ isBlocked: auth.isBlocked(), toName: to.name });
  if (blockedNavigation !== null) return blockedNavigation;

  if (PUBLIC_ROUTE_NAMES.has(to.name)) return true;

  if (auth.isSessionValid()) {
    const check = await verifySessionOnce(auth);
    if (check === ACCOUNT_CHECK.BLOCKED) return { name: ROUTE_NAMES.ACCOUNT_BLOCKED };

    if (check !== ACCOUNT_CHECK.SIGNED_OUT) {
      // Session 還有效就不重新登入，但仍在背景（節流、不阻塞）刷新 LINE profile，
      // 讓 members 的 displayName / pictureUrl 不會停在舊資料。
      auth.refreshProfileInBackground();

      // LIFF 深連結（liff.line.me/{id}/orders/1）先落在 endpoint?liff.state=…，
      // 要靠 liff.init() 轉到真正的頁面；已登入也要跑，不然會停在首頁。
      if (isLiffConfigured() && hasPendingLiffState(to.query)) {
        try {
          await ensureLiffReady();
        } catch (error) {
          console.warn('[liff] init for deep link failed', error);
        }
      }
      return true;
    }
    // 會員已不存在：session 已清掉，往下走一般登入流程。
  }

  // Dev only：本地略過 LINE/LIFF（callback URL 設定在正式環境），改向後端 Development-only 的
  // POST /auth/dev-login 取 DB 第一筆會員的真實 session 直接進站。整段被包在
  // import.meta.env.DEV 內，正式 build 會被 tree-shake 移除；後端非 Development 也回 404。
  if (import.meta.env.DEV && import.meta.env.VITE_DEV_AUTO_LOGIN === 'true') {
    try {
      await auth.signInWithDev();
      return true;
    } catch {
      return { name: ROUTE_NAMES.LOGIN, query: { error: 'devlogin' } };
    }
  }

  // No session yet: drive the LIFF login flow. Degrade to the login page if LIFF
  // isn't configured (e.g. VITE_LIFF_ID empty) instead of crashing.
  if (!isLiffConfigured()) return { name: ROUTE_NAMES.LOGIN };

  const ui = useUiStore();
  ui.setGlobalLoading(true);
  const warmUp = ensureServerAwake();
  const coldTimer = setTimeout(() => {
    ui.setGlobalLoading(true, 'auth.wakingServer');
  }, 2500);
  warmUp.finally(() => clearTimeout(coldTimer));
  try {
    await ensureLiffReady();

    // Inside LINE, liff.init() has already logged the user in. In an external
    // browser we redirect to LINE login and return to the same URL.
    if (!isLoggedIn()) {
      if (isInClient()) {
        return { name: ROUTE_NAMES.LOGIN, query: { error: 'liff' } };
      }
      liffLogin(window.location.origin + to.fullPath);
      return false;
    }

    if (!(await getFriendFlag())) {
      return { name: ROUTE_NAMES.LINE_ADD_FRIEND };
    }

    await warmUp;
    await auth.signInWithLiff(getAccessToken());
    return true;
  } catch (error) {
    return resolveLoginFailureRoute(error);
  } finally {
    clearTimeout(coldTimer);
    ui.setGlobalLoading(false);
  }
});
