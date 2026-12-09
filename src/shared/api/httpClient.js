import axios from 'axios';
import { getActivePinia } from 'pinia';
import { getStorageItem, removeStorageItem } from '@/shared/utils/storage';
import { isLiffConfigured } from '@/shared/composables/liffClient';
import { useUiStore } from '@/shared/stores/uiStore';
import { isAccountDisabledError } from '@/shared/utils/accountBlock';
import { ApiResponseError } from './apiResponse';

const AUTH_STORAGE_KEY = 'ccAnimateJapan.auth';
// Only reveal the full-screen overlay if a request is genuinely slow. Fast requests
// (add-to-cart, quantity change, navigation fetches) finish before the delay and
// never flash the overlay; when the last request finishes we hide immediately with
// no forced minimum. Pass `skipGlobalLoading: true` on background/high-frequency
// requests (health pings etc.) to opt them out entirely.
const API_LOADING_SHOW_DELAY = 400;
const LOADING_TRACKED_KEY = '__globalLoadingTracked';

let pendingApiRequests = 0;
let loadingShown = false;
let loadingShowTimer = null;

function getUiStore() {
  const pinia = getActivePinia();
  return pinia ? useUiStore(pinia) : null;
}

function startGlobalLoading(config) {
  if (!config || config.skipGlobalLoading || config[LOADING_TRACKED_KEY]) return;

  config[LOADING_TRACKED_KEY] = true;
  pendingApiRequests += 1;

  if (pendingApiRequests === 1 && !loadingShown && loadingShowTimer === null) {
    loadingShowTimer = window.setTimeout(() => {
      loadingShowTimer = null;
      if (pendingApiRequests > 0) {
        loadingShown = true;
        getUiStore()?.setGlobalLoading(true, 'common.loading');
      }
    }, API_LOADING_SHOW_DELAY);
  }
}

function finishGlobalLoading(config) {
  if (!config?.[LOADING_TRACKED_KEY]) return;

  config[LOADING_TRACKED_KEY] = false;
  pendingApiRequests = Math.max(0, pendingApiRequests - 1);
  if (pendingApiRequests > 0) return;

  if (loadingShowTimer !== null) {
    window.clearTimeout(loadingShowTimer);
    loadingShowTimer = null;
  }
  if (loadingShown) {
    loadingShown = false;
    getUiStore()?.setGlobalLoading(false);
  }
}

export const httpClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach the LINE-issued JWT (if logged in) so the backend resolves the real member.
// Without a (valid) token the backend's protected endpoints return 401 (handled below).
httpClient.interceptors.request.use((config) => {
  startGlobalLoading(config);
  const session = getStorageItem(AUTH_STORAGE_KEY, null);
  const token = session?.accessToken;
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, async (error) => {
  await finishGlobalLoading(error?.config);
  return Promise.reject(error);
});

let renewPromise = null;

async function renewSessionOnce(authStore) {
  const pendingRenew = renewPromise || authStore.renewSession();
  renewPromise = pendingRenew;
  try {
    return await pendingRenew;
  } finally {
    if (renewPromise === pendingRenew) {
      renewPromise = null;
    }
  }
}

async function dropSessionAndRedirect() {
  removeStorageItem(AUTH_STORAGE_KEY);
  try {
    const [{ useAuthStore }, { router }, { ROUTE_NAMES }] = await Promise.all([
      import('@/modules/auth/stores/authStore'),
      import('@/app/router'),
      import('@/shared/constants/routes')
    ]);
    const auth = useAuthStore();
    auth.signOut();
    // 續登時伺服器回 accountDisabled（authStore 已記住黑名單）：去黑名單頁，不是「登入過期」。
    if (auth.isBlocked()) {
      await auth.redirectToBlocked();
      return;
    }
    if (router.currentRoute.value.name !== ROUTE_NAMES.LOGIN) {
      await router.replace({ name: ROUTE_NAMES.LOGIN, query: { error: 'session' } });
    }
  } catch {
    window.location.assign('/auth/login');
  }
}

// 需登入的端點回 HTTP 403 accountDisabled：這個會員被加入黑名單。記住狀態並導到黑名單頁。
async function handleAccountDisabled() {
  try {
    const { useAuthStore } = await import('@/modules/auth/stores/authStore');
    const auth = useAuthStore();
    auth.markBlocked();
    await auth.redirectToBlocked();
  } catch {
    window.location.assign('/auth/blocked');
  }
}

// Dynamic imports avoid the httpClient<->authStore import cycle.
async function handleUnauthorized(config) {
  if (config && !config._retried) {
    try {
      if (isLiffConfigured()) {
        const { useAuthStore } = await import('@/modules/auth/stores/authStore');
        const renewed = await renewSessionOnce(useAuthStore());
        if (renewed) {
          config._retried = true;
          return await httpClient(config);
        }
      }
    } catch {
      renewPromise = null;
    }
  }
  await dropSessionAndRedirect();
  return null;
}

httpClient.interceptors.response.use(
  async (response) => {
    const body = response.data;
    if (!response.config?.skipAuthHandling && body && typeof body === 'object' && body.status === '401') {
      try {
        const retried = await handleUnauthorized(response.config);
        if (retried) return retried;
        throw new ApiResponseError(body.message || 'Unauthorized', '401');
      } finally {
        await finishGlobalLoading(response.config);
      }
    }

    await finishGlobalLoading(response.config);
    return body;
  },
  async (error) => {
    try {
      if (!error.config?.skipAuthHandling && isAccountDisabledError(error)) {
        await handleAccountDisabled();
        return Promise.reject(error);
      }
      if (error?.response?.status === 401 && !error.config?.skipAuthHandling) {
        const retried = await handleUnauthorized(error.config);
        if (retried) return retried;
      }
      return Promise.reject(error);
    } finally {
      await finishGlobalLoading(error?.config);
    }
  }
);

const HEALTH_PATH = '/db/health';
const WARMUP_FIRST_TIMEOUT = 8000;
const WARMUP_POLL_TIMEOUT = 12000;
const WARMUP_POLL_INTERVAL = 4000;
const WARMUP_TOTAL_BUDGET = 90000;
const WARM_CACHE_MS = 60000;

let warmUpPromise = null;
let lastWarmAt = 0;

function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function pingHealth(timeout) {
  return httpClient.get(HEALTH_PATH, { skipAuthHandling: true, skipGlobalLoading: true, timeout });
}

export async function ensureServerAwake() {
  if (lastWarmAt && Date.now() - lastWarmAt < WARM_CACHE_MS) return true;
  if (warmUpPromise) return warmUpPromise;

  warmUpPromise = (async () => {
    try {
      await pingHealth(WARMUP_FIRST_TIMEOUT);
      lastWarmAt = Date.now();
      return true;
    } catch {}

    const deadline = Date.now() + WARMUP_TOTAL_BUDGET;
    while (Date.now() < deadline) {
      await delay(WARMUP_POLL_INTERVAL);
      try {
        await pingHealth(WARMUP_POLL_TIMEOUT);
        lastWarmAt = Date.now();
        return true;
      } catch {}
    }
    return false;
  })();

  try {
    return await warmUpPromise;
  } finally {
    warmUpPromise = null;
  }
}
