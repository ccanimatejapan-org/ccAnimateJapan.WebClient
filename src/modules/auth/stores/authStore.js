import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ensureLiffReady, getAccessToken, isLiffConfigured, isLoggedIn } from '@/shared/composables/liffClient';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import {
  ACCOUNT_BLOCKED_STORAGE_KEY,
  ACCOUNT_CHECK,
  classifyAccountCheckError,
  isAccountDisabledError
} from '@/shared/utils/accountBlock';
import { getStorageItem, removeStorageItem, setStorageItem } from '@/shared/utils/storage';
import { checkAccount, devLogin, loginWithLiff } from '../api/authApi';

const AUTH_STORAGE_KEY = 'ccAnimateJapan.auth';
// 背景刷新 LINE profile（displayName / pictureUrl）的最短間隔，避免 SPA 換頁狂打 LINE API。
const PROFILE_REFRESH_INTERVAL_MS = 10 * 60_000;

export const useAuthStore = defineStore('auth', () => {
  const session = ref(getStorageItem(AUTH_STORAGE_KEY, null));
  // 黑名單（後台「加入黑名單」）。存在 localStorage，router guard 以它為準把訪客固定在黑名單頁。
  const blocked = ref(getStorageItem(ACCOUNT_BLOCKED_STORAGE_KEY, false) === true);
  let lastProfileRefreshAt = 0;
  // 這次載入頁面是否已向伺服器確認過 session（每次開站確認一次，之後換頁不再打）。
  let accountVerified = false;

  async function resetMemberScopedStores() {
    const [{ useCartStore }, { useProductStore }, { useActivityStore }] = await Promise.all([
      import('@/modules/cart/stores/cartStore'),
      import('@/modules/product/stores/productStore'),
      import('@/modules/activity/stores/activityStore')
    ]);
    useCartStore().clearCart();
    useProductStore().reset();
    useActivityStore().reset();
  }

  function isBlocked() {
    return blocked.value;
  }

  // 伺服器回 accountDisabled：記住黑名單、丟掉 session 與會員資料。只改狀態，不導頁。
  function markBlocked() {
    blocked.value = true;
    setStorageItem(ACCOUNT_BLOCKED_STORAGE_KEY, true);
    signOut();
  }

  function clearBlocked() {
    blocked.value = false;
    try {
      removeStorageItem(ACCOUNT_BLOCKED_STORAGE_KEY);
    } catch {}
  }

  // 導到黑名單頁（不在 router guard 裡時用，例如 API 回 403 或背景續登發現被拉黑）。
  // 動態 import router，避免 router -> authStore -> router 的循環引用。
  async function redirectToBlocked() {
    const { router } = await import('@/app/router');
    if (router.currentRoute.value.name !== ROUTE_NAMES.ACCOUNT_BLOCKED) {
      await router.replace({ name: ROUTE_NAMES.ACCOUNT_BLOCKED });
    }
  }

  async function signInWithLiff(accessToken) {
    try {
      session.value = await loginWithLiff(accessToken);
    } catch (error) {
      if (isAccountDisabledError(error)) markBlocked();
      throw error;
    }
    setStorageItem(AUTH_STORAGE_KEY, session.value);
    // 伺服器肯發 token＝不在黑名單（例如後台已解除）。
    clearBlocked();
    accountVerified = true;
  }

  function isSessionValid() {
    const expiresAt = Date.parse(session.value?.expiresAt);
    return Boolean(session.value?.accessToken && Number.isFinite(expiresAt) && expiresAt - 60_000 > Date.now());
  }

  function isAccountVerified() {
    return accountVerified;
  }

  // 開站時確認 session：被拉黑前就登入的人，token 還沒過期，公開頁面的 API 不會擋（後端當匿名），
  // 所以要主動打一次需登入的端點。網路錯誤等不確定的情況照常放行，不因暫時性失敗擋住正常會員。
  async function verifyAccount() {
    try {
      await checkAccount();
      accountVerified = true;
      return ACCOUNT_CHECK.ACTIVE;
    } catch (error) {
      const result = classifyAccountCheckError(error);
      if (result === ACCOUNT_CHECK.BLOCKED) {
        markBlocked();
      } else if (result === ACCOUNT_CHECK.SIGNED_OUT) {
        signOut();
      } else {
        accountVerified = true;
      }
      return result;
    }
  }

  async function renewSession() {
    try {
      if (!isLiffConfigured()) return false;
      await ensureLiffReady();
      if (!isLoggedIn()) return false;
      await signInWithLiff(getAccessToken());
      return true;
    } catch {
      return false;
    }
  }

  // 黑名單頁每次打開時呼叫，向伺服器重新確認。回 true 代表可以離開黑名單頁：
  // - 重新登入成功：後台已解除黑名單（signInWithLiff 已清掉標記）。
  // - 外部瀏覽器沒有 LINE 登入狀態，無法在這裡確認：清掉標記交給一般登入流程，
  //   登入時伺服器若仍回 accountDisabled 會再被導回來，不會因此看到商城。
  // 其他情況（仍是黑名單、非好友、網路錯誤、未設定 LIFF）都留在黑名單頁。
  async function recheckBlocked() {
    try {
      if (!isLiffConfigured()) return false;
      await ensureLiffReady();
      if (!isLoggedIn()) {
        clearBlocked();
        return true;
      }
      await signInWithLiff(getAccessToken());
      return true;
    } catch {
      return false;
    }
  }

  // 進站時在背景把 members 的 displayName / pictureUrl 同步成 LINE 最新值。
  // JWT 沒過期時 guard 不會重新登入，DB 會停在舊資料（例如換過頭像後，DB 存的舊網址會 404）；
  // 這裡沿用 renewSession（ensureLiffReady + 重打 /auth/line/login 觸發後端 upsert），
  // 節流成每 PROFILE_REFRESH_INTERVAL_MS 一次，不阻塞導頁、失敗也不影響現有 session。
  // 若這次續登發現已被拉黑，直接導到黑名單頁。
  function refreshProfileInBackground() {
    if (!isSessionValid()) return;
    const now = Date.now();
    if (now - lastProfileRefreshAt < PROFILE_REFRESH_INTERVAL_MS) return;
    lastProfileRefreshAt = now;
    void renewSession().then(() => {
      if (blocked.value) redirectToBlocked().catch(() => {});
    });
  }

  // 僅本地開發使用（見 router guard 的 import.meta.env.DEV + VITE_DEV_AUTO_LOGIN 分支）。
  async function signInWithDev() {
    session.value = await devLogin();
    setStorageItem(AUTH_STORAGE_KEY, session.value);
    accountVerified = true;
  }

  function signOut() {
    session.value = null;
    accountVerified = false;
    removeStorageItem(AUTH_STORAGE_KEY);
    resetMemberScopedStores().catch(() => {});
  }

  return {
    session,
    blocked,
    isBlocked,
    markBlocked,
    redirectToBlocked,
    signInWithLiff,
    isSessionValid,
    isAccountVerified,
    verifyAccount,
    renewSession,
    recheckBlocked,
    refreshProfileInBackground,
    signInWithDev,
    signOut
  };
});
