<template>
  <section class="auth-form blocked-page">
    <p class="eyebrow">{{ t('auth.blockedEyebrow') }}</p>
    <h1>{{ t('auth.blockedTitle') }}</h1>
    <p>{{ t('auth.blockedMessage') }}</p>
    <p class="notice">
      <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
      <span>{{ t('auth.blockedContactHint') }}</span>
    </p>
    <!-- 只有聯絡客服，沒有登入或回商城的入口；離開黑名單頁只能等後台解除。 -->
    <a class="app-button app-button--line" :href="externalLinks.lineOfficial" target="_blank" rel="noopener">
      {{ t('auth.contactOfficialAccount') }}
    </a>
  </section>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { externalLinks } from '@/shared/constants/externalLinks';
import { ROUTE_NAMES } from '@/shared/constants/routes';

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();

// 每次打開都在背景向伺服器重新確認：後台已解除黑名單就回首頁，否則留在這裡。
onMounted(async () => {
  if (await auth.recheckBlocked()) {
    router.replace({ name: ROUTE_NAMES.HOME });
  }
});
</script>

<style scoped lang="scss">
@use '../styles/auth-form';

.blocked-page .notice {
  margin: 0 0 4px;
  text-align: left;
  line-height: 1.75;
}
</style>
