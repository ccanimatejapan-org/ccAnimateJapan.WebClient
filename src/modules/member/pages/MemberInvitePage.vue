<template>
  <section class="section narrow-section member-invite">
    <header class="page-head">
      <RouterLink class="text-link member-invite__back" :to="{ name: ROUTE_NAMES.MEMBER_CENTER }">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        {{ t('nav.member') }}
      </RouterLink>
      <p class="eyebrow">{{ t('member.invite.eyebrow') }}</p>
      <h1>{{ t('member.invite.title') }}</h1>
      <p class="page-head__desc">{{ t('member.invite.desc') }}</p>
    </header>

    <AppLoading v-if="isLoading" :label="t('common.loading')" />

    <div v-else-if="loadFailed" class="panel member-invite__error">
      <p>{{ t('member.invite.loadFailed') }}</p>
      <AppButton variant="secondary" @click="load">{{ t('member.invite.retry') }}</AppButton>
    </div>

    <template v-else>
      <!-- 後台關閉（或券種停用）時入口不出現；直接打網址進來只顯示說明與已邀請的人 -->
      <p v-if="!isEnabled" class="notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="INFO_ICON" /></svg>
        <span>{{ t('member.invite.disabled') }}</span>
      </p>

      <section v-else-if="inviteCode" class="panel member-invite__code-panel">
        <p class="member-invite__brand">{{ t('member.invite.cardBrand') }}</p>
        <h2 class="panel__title">{{ t('member.invite.myCode') }}</h2>
        <p class="member-invite__code" translate="no">{{ inviteCode }}</p>
        <p class="member-invite__code-hint">{{ t('member.invite.codeHint') }}</p>

        <div class="member-invite__actions">
          <AppButton :variant="inviteLink ? 'secondary' : 'primary'" @click="copy(INVITE_SHARE_MODE.CODE)">
            {{ copiedMode === INVITE_SHARE_MODE.CODE ? t('member.invite.copied') : t('member.invite.copyCode') }}
          </AppButton>
          <AppButton v-if="inviteLink" @click="copy(INVITE_SHARE_MODE.LINK)">
            {{ copiedMode === INVITE_SHARE_MODE.LINK ? t('member.invite.copied') : t('member.invite.copyLink') }}
          </AppButton>
        </div>

        <p class="member-invite__copied" aria-live="polite">
          <template v-if="copyHintMode === INVITE_SHARE_MODE.LINK">{{ t('member.invite.copiedLink') }}</template>
          <template v-else-if="copyHintMode === INVITE_SHARE_MODE.CODE">{{ t('member.invite.copiedCode') }}</template>
        </p>

        <!-- 兩種複製方法都失敗（少數 LINE 內建瀏覽器）：展開文字讓人長按複製 -->
        <div v-if="fallbackText" class="member-invite__fallback">
          <p role="alert">{{ t('member.invite.copyFailed') }}</p>
          <textarea
            :value="fallbackText"
            readonly
            rows="5"
            :aria-label="t('member.invite.copyFailed')"
            @focus="$event.target.select()"
          ></textarea>
        </div>
      </section>

      <section v-if="isEnabled && (inviterCoupon || inviteeCoupon)" class="panel member-invite__rewards">
        <h2 class="panel__title">{{ t('member.invite.rewards') }}</h2>
        <dl class="member-invite__reward-list">
          <div v-if="inviterCoupon" class="member-invite__reward">
            <dt>{{ t('member.invite.youGet') }}</dt>
            <dd>
              <strong>{{ inviterCoupon.name }}</strong>
              <small>{{ formatRewardTerms(inviterCoupon) }}</small>
            </dd>
          </div>
          <div v-if="inviteeCoupon" class="member-invite__reward">
            <dt>{{ t('member.invite.friendGets') }}</dt>
            <dd>
              <strong>{{ inviteeCoupon.name }}</strong>
              <small>{{ formatRewardTerms(inviteeCoupon) }}</small>
            </dd>
          </div>
        </dl>
      </section>

      <section v-if="isEnabled || invitedCount > 0" class="panel member-invite__friends">
        <h2 class="panel__title">{{ t('member.invite.invitedCount', { count: invitedCount }) }}</h2>
        <ul v-if="friends.length" class="member-invite__friend-list">
          <li v-for="(friend, index) in friends" :key="`${friend.invitedAt}-${index}`" class="member-invite__friend">
            <span class="member-invite__avatar" aria-hidden="true">{{ friendInitial(friend.name) }}</span>
            <div class="member-invite__friend-text">
              <span class="member-invite__friend-name">{{ friend.name }}</span>
              <small class="member-invite__friend-date">{{ t('member.invite.invitedAt', { date: formatTaiwanDate(friend.invitedAt) }) }}</small>
            </div>
            <span class="member-invite__friend-badge">{{ t('member.invite.rewarded') }}</span>
          </li>
        </ul>
        <div v-else class="member-invite__empty">
          <p>{{ t('member.invite.noFriends') }}</p>
        </div>
        <p v-if="invitedCount > friends.length && friends.length" class="member-invite__more">
          {{ t('member.invite.latestFriends', { count: friends.length }) }}
        </p>
      </section>

      <p v-if="isEnabled" class="notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="INFO_ICON" /></svg>
        <span>{{ t('member.invite.notice') }}</span>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppLoading from '@/shared/components/AppLoading.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { buildLiffUrl } from '@/shared/composables/liffClient';
import { copyText } from '@/shared/utils/clipboard';
import { formatCouponCondition, formatCouponDiscount, formatTaiwanDate } from '@/modules/coupon/utils/couponDisplay';
import { getMemberInvite } from '../api/memberApi';
import { buildInviteLink, buildInviteShareText, INVITE_SHARE_MODE } from '../utils/inviteShareText';

const INFO_ICON = 'M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0';
// 按鈕變「✓ 已複製」多久後變回來。
const COPIED_RESET_MS = 2000;

const { t } = useI18n();

const invite = ref(null);
const isLoading = ref(true);
const loadFailed = ref(false);
const copiedMode = ref(null);
const copyHintMode = ref(null);
const fallbackText = ref('');
let copiedTimer = null;

const isEnabled = computed(() => invite.value?.enabled === true);
const inviteCode = computed(() => invite.value?.inviteCode || '');
const inviterCoupon = computed(() => invite.value?.inviterCoupon || null);
const inviteeCoupon = computed(() => invite.value?.inviteeCoupon || null);
const friends = computed(() => (Array.isArray(invite.value?.friends) ? invite.value.friends : []));
// 後端名單最多 100 筆，總數看 invitedCount。
const invitedCount = computed(() => {
  const count = Number(invite.value?.invitedCount);
  return Number.isFinite(count) && count > 0 ? count : friends.value.length;
});
// 沒設定 LIFF ID（本機）時組不出分享連結，「複製連結」不出現。
const inviteLink = computed(() => buildInviteLink(buildLiffUrl(), inviteCode.value));

function formatRewardTerms(coupon) {
  return [
    formatCouponDiscount(coupon, t),
    formatCouponCondition(coupon?.minAmount, t),
    t('member.invite.validDays', { days: Number(coupon?.validDays) || 0 })
  ].join(t('coupon.separator'));
}

// 好友名單左邊的圓形頭像：名字（後端已遮好，如「王*明」）的第一個字；Array.from 避免把 emoji 切一半。
function friendInitial(name) {
  return Array.from(String(name || '').trim())[0] || '?';
}

async function copy(mode) {
  const text = buildInviteShareText(
    { mode, code: inviteCode.value, link: inviteLink.value, couponName: inviteeCoupon.value?.name },
    t
  );
  if (!text) return;

  const copied = await copyText(text);
  clearTimeout(copiedTimer);
  if (copied) {
    fallbackText.value = '';
    copiedMode.value = mode;
    copyHintMode.value = mode;
    copiedTimer = setTimeout(() => {
      copiedMode.value = null;
    }, COPIED_RESET_MS);
    return;
  }

  copiedMode.value = null;
  copyHintMode.value = null;
  fallbackText.value = text;
}

async function load() {
  isLoading.value = true;
  loadFailed.value = false;
  try {
    invite.value = await getMemberInvite();
  } catch {
    loadFailed.value = true;
  } finally {
    isLoading.value = false;
  }
}

onMounted(load);
onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>

<style scoped lang="scss">
@use '../styles/member-invite';
</style>
