<template>
  <ProfileForm
    v-if="profile"
    :profile="profile"
    :saving="saving"
    :can-enter-invite="canEnterInvite"
    :initial-invite-code="pendingInviteCode"
    :invite-reject-reason="inviteRejectReason"
    @submit="save"
    @invite-closed="onInviteClosed"
  />
  <AppLoading v-else :label="t('common.loading')" />
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import AppLoading from '@/shared/components/AppLoading.vue';
import { ROUTE_NAMES } from '@/shared/constants/routes';
import { useUiStore } from '@/shared/stores/uiStore';
import { resolveCheckoutReturn } from '@/shared/utils/inviteReminder';
import { clearPendingInvite } from '@/shared/utils/pendingInvite';
import { getProfile, updateProfile } from '../api/memberApi';
import {
  canEnterInviteCode,
  forgetPendingInviteAfterSave,
  getInviteRejectReason,
  INVITE_REASON,
  inviteReasonMessageKey,
  resolvePendingInvite
} from '../utils/inviteProfile';
import ProfileForm from './ProfileForm.vue';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const ui = useUiStore();
const profile = ref(null);
const saving = ref(false);

// 邀請碼（1D）：欄位只在後端 canEnterInviteCode 時出現。檢查或存檔時被告知 alreadyUsed / disabled，
// 先在畫面上收起欄位（不重拿資料，免得蓋掉顧客還沒存的輸入）。
const pendingInviteCode = ref('');
const inviteClosed = ref(false);
const inviteRejectReason = ref('');
const canEnterInvite = computed(() => canEnterInviteCode(profile.value) && !inviteClosed.value);

onMounted(async () => {
  try {
    const result = await getProfile();
    // 能填就帶入邀請連結記下的碼；alreadyUsed 時順便清掉暫存，disabled 時保留。
    // 先算好再放 profile，表單第一次出現時就帶著碼。
    pendingInviteCode.value = resolvePendingInvite(result);
    profile.value = result;
  } catch (error) {
    ui.showToast({ title: t('member.saveFailed'), message: t('member.loadFailed') });
  }
});

async function save(payload) {
  saving.value = true;
  inviteRejectReason.value = '';
  // 要在送出前記下：存完 profile 會換掉，欄位有沒有出現就看不出來了。
  const offered = canEnterInvite.value;
  try {
    profile.value = await updateProfile(payload);
    inviteClosed.value = false;
    // 綁定成功、或顧客把欄位清掉才存，都忘掉暫存的碼；後端回 alreadyUsed 時也清。
    forgetPendingInviteAfterSave(payload, { offered });
    resolvePendingInvite(profile.value);
    // 只有剛發券的那一次存檔有 issuedCouponName：告訴顧客拿到哪張券（提示是全站的，回結帳頁後仍看得到）。
    const couponName = profile.value?.issuedCouponName;
    ui.showToast({
      title: t('member.profile'),
      message: couponName ? t('member.invite.couponReceived', { coupon: couponName }) : t('member.saveSuccess'),
      duration: couponName ? 5200 : undefined
    });
    returnToCheckout();
  } catch (error) {
    // 帶邀請碼被擋：整筆沒存（會員資料也沒存），依原因處理欄位。
    const inviteReason = getInviteRejectReason(error);
    if (inviteReason) {
      applyInviteReason(inviteReason);
      ui.showToast({ title: t('member.saveFailed'), message: t(inviteReasonMessageKey(inviteReason)) });
      return;
    }

    // 400 帶後端原因（例如「生日填寫後不能修改，請聯絡客服」：別的分頁剛填過生日）。
    // 有送生日時重拿資料，讓生日欄位顯示成鎖住（其他還沒存的修改會被蓋掉，這種情況很少）。
    const badRequest = error?.apiStatus === '400';
    ui.showToast({
      title: t('member.saveFailed'),
      message: badRequest && error.message ? error.message : t('member.saveFailed')
    });
    if (badRequest && payload?.birthday) await reloadProfile();
  } finally {
    saving.value = false;
  }
}

// 從結帳頁的邀請碼提醒過來的（?checkout=活動 id），存檔成功後回結帳頁；存檔失敗或被擋就留在這頁。
// 存檔途中顧客已經離開這頁就不拉回去。上一頁正好是那張結帳頁時用「返回」，歷史紀錄才不會多一筆。
function returnToCheckout() {
  if (route.name !== ROUTE_NAMES.MEMBER_PROFILE) return;
  const target = resolveCheckoutReturn(route.query);
  if (!target) return;
  if (window.history.state?.back === router.resolve(target).fullPath) router.back();
  else router.replace(target);
}

// alreadyUsed：以後都不能填，清掉暫存並收起欄位；disabled：收起欄位、暫存保留（後台可能只是暫時關）；
// notFound / ownCode：留在欄位上顯示；tooManyAttempts：只跳提示。
function applyInviteReason(reason) {
  if (reason === INVITE_REASON.ALREADY_USED || reason === INVITE_REASON.DISABLED) {
    inviteClosed.value = true;
    if (reason === INVITE_REASON.ALREADY_USED) clearPendingInvite();
    return;
  }
  if (reason !== INVITE_REASON.TOO_MANY_ATTEMPTS) inviteRejectReason.value = reason;
}

// 輸入時的檢查就發現不能填了。
function onInviteClosed(reason) {
  applyInviteReason(reason);
  ui.showToast({ title: t('member.invite.title'), message: t(inviteReasonMessageKey(reason)) });
}

async function reloadProfile() {
  try {
    profile.value = await getProfile();
  } catch {
    // 重拿失敗就維持畫面上的資料。
  }
}
</script>
