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
import AppLoading from '@/shared/components/AppLoading.vue';
import { useUiStore } from '@/shared/stores/uiStore';
import { clearPendingInvite } from '@/shared/utils/pendingInvite';
import { getProfile, updateProfile } from '../api/memberApi';
import {
  canEnterInviteCode,
  getInviteRejectReason,
  INVITE_REASON,
  inviteReasonMessageKey,
  resolvePendingInvite
} from '../utils/inviteProfile';
import ProfileForm from './ProfileForm.vue';

const { t } = useI18n();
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
  try {
    profile.value = await updateProfile(payload);
    inviteClosed.value = false;
    // 綁定成功一定清；沒帶碼的存檔也會讓資料變成「填過」（alreadyUsed），一起看。
    if (payload?.inviteCode) clearPendingInvite();
    resolvePendingInvite(profile.value);
    ui.showToast({ title: t('member.profile'), message: t('member.saveSuccess') });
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
