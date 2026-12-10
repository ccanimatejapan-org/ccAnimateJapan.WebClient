<template>
  <form class="form-grid" novalidate @submit.prevent="onSubmit">
    <label class="form-grid__full">
      <span>{{ t('member.name') }}</span>
      <input v-model="form.name" :aria-invalid="Boolean(nameError)" required />
      <small v-if="nameError" class="form-grid__error">{{ nameError }}</small>
    </label>
    <label class="form-grid__full">
      <span>{{ t('member.email') }}</span>
      <input v-model="form.email" type="email" :aria-invalid="Boolean(emailError)" required />
      <small v-if="emailError" class="form-grid__error">{{ emailError }}</small>
    </label>
    <label class="form-grid__full">
      <span>{{ t('member.phone') }}</span>
      <input
        v-model="form.phone"
        type="tel"
        inputmode="numeric"
        maxlength="10"
        autocomplete="tel"
        :placeholder="t('member.phonePlaceholder')"
        :aria-invalid="Boolean(phoneError)"
        required
        @input="onPhoneInput"
      />
      <small v-if="phoneError" class="form-grid__error">{{ phoneError }}</small>
      <small v-else class="form-grid__hint">{{ t('member.phoneHint') }}</small>
    </label>
    <label class="form-grid__full">
      <span>{{ t('member.birthday') }}</span>
      <input
        v-model="form.birthday"
        type="date"
        :min="MIN_BIRTHDAY"
        :max="maxBirthday"
        :disabled="birthdayLocked"
        :aria-invalid="Boolean(birthdayError)"
        :class="{ 'profile-form__locked': birthdayLocked }"
      />
      <small v-if="birthdayError" class="form-grid__error">{{ birthdayError }}</small>
      <small v-else class="form-grid__hint">{{ birthdayLocked ? t('member.birthdayLockedHint') : t('member.birthdayHint') }}</small>
    </label>
    <!-- 邀請碼（1D，畫面 F9）：只有後端說能填（canEnterInviteCode）時出現。分大小寫，關掉手機自動大寫／自動修正。 -->
    <label v-if="canEnterInvite" class="form-grid__full">
      <span>{{ t('member.invite.field') }}</span>
      <input
        v-model="inviteCode"
        class="profile-form__invite"
        type="text"
        maxlength="32"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        translate="no"
        :aria-invalid="inviteMessage.tone === 'error'"
      />
      <small
        class="profile-form__invite-message"
        :class="{
          'form-grid__error': inviteMessage.tone === 'error',
          'form-grid__hint': inviteMessage.tone === 'hint',
          'profile-form__invite-ok': inviteMessage.tone === 'ok'
        }"
        aria-live="polite"
      >{{ inviteMessage.text }}</small>
    </label>
    <AppButton class="form-grid__full" type="submit" :disabled="saving">{{ t('common.save') }}</AppButton>
  </form>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import { debounce } from '@/shared/utils/debounce';
import { isEmail, isRequired } from '@/shared/utils/validation';
import { checkInviteCode } from '../api/memberApi';
import { getMaxBirthday, isValidBirthday, MIN_BIRTHDAY, toBirthdayPayload } from '../utils/birthday';
import { INVITE_CODE_LENGTH, isInviteCodeFormat, normalizeInviteCode } from '../utils/inviteCodeFormat';
import { getInviteRejectReason, INVITE_REASON, inviteReasonMessageKey, withInviteCode } from '../utils/inviteProfile';

const MOBILE_PHONE_PATTERN = /^09\d{8}$/;
// 停手多久才打 invite/check（每分鐘只能 3 次，打字途中不要用掉）。
const INVITE_CHECK_DELAY_MS = 500;
const INVITE_SYMBOLS = '@ $ -';

const props = defineProps({
  profile: {
    type: Object,
    required: true
  },
  saving: {
    type: Boolean,
    default: false
  },
  // 能不能填邀請碼（後端 canEnterInviteCode，且這次沒有被告知已經不能填）。
  canEnterInvite: {
    type: Boolean,
    default: false
  },
  // 邀請連結記下的碼（pendingInvite），只在一開始帶入。
  initialInviteCode: {
    type: String,
    default: ''
  },
  // 存檔時後端說碼不對（notFound / ownCode），顯示在欄位下面。
  inviteRejectReason: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['submit', 'invite-closed']);

const { t } = useI18n();
const form = reactive({ ...props.profile });
const showErrors = ref(false);

const nameError = computed(() => {
  if (!showErrors.value) return '';
  return isRequired(form.name) ? '' : t('member.nameRequired');
});

const emailError = computed(() => {
  if (!showErrors.value) return '';
  return isEmail((form.email || '').trim()) ? '' : t('member.emailInvalid');
});

const phoneError = computed(() => {
  if (!showErrors.value) return '';
  return MOBILE_PHONE_PATTERN.test((form.phone || '').trim()) ? '' : t('member.phoneInvalid');
});

// 生日填過就鎖（後端 birthdayLocked），鎖住時只顯示、不送。
const birthdayLocked = computed(() => Boolean(props.profile.birthdayLocked));
const maxBirthday = getMaxBirthday();

const birthdayError = computed(() => {
  if (!showErrors.value || birthdayLocked.value) return '';
  return isValidBirthday(form.birthday) ? '' : t('member.birthdayInvalid');
});

watch(
  () => props.profile,
  (value) => Object.assign(form, value),
  { deep: true }
);

// ---- 邀請碼（1D） ----
// inviteCheck.status：idle（沒填或格式還不對）、checking、ok（{inviterName, couponName}）、
// rejected（{reason}）、failed（網路等錯誤，不擋存檔，存檔時後端會再檢查）。
const inviteCode = ref(props.initialInviteCode || '');
const inviteCheck = ref({ status: 'idle' });
let inviteCheckToken = 0;

// 這些原因代表碼不能用：擋住存檔，要顧客改碼或清空（不然整筆會被後端 400 擋下）。
const BLOCKING_REASONS = new Set([INVITE_REASON.NOT_FOUND, INVITE_REASON.OWN_CODE]);

const runInviteCheck = debounce(async (code, token) => {
  try {
    const result = await checkInviteCode(code);
    if (token !== inviteCheckToken) return;
    inviteCheck.value = { status: 'ok', inviterName: result?.inviterName || '', couponName: result?.couponName || '' };
  } catch (error) {
    if (token !== inviteCheckToken) return;
    const reason = getInviteRejectReason(error);
    inviteCheck.value = reason ? { status: 'rejected', reason } : { status: 'failed' };
    // 已經不能填（alreadyUsed）或功能關了（disabled）：交給上層把欄位收起來。
    if (reason === INVITE_REASON.ALREADY_USED || reason === INVITE_REASON.DISABLED) emit('invite-closed', reason);
  }
}, INVITE_CHECK_DELAY_MS);

// 格式對了才打 invite/check，而且停手 0.5 秒才送；改了碼就作廢還沒回來的檢查。
function onInviteChanged() {
  runInviteCheck.cancel();
  inviteCheckToken += 1;
  const code = normalizeInviteCode(inviteCode.value);
  if (!props.canEnterInvite || !isInviteCodeFormat(code)) {
    inviteCheck.value = { status: 'idle' };
    return;
  }
  inviteCheck.value = { status: 'checking' };
  runInviteCheck(code, inviteCheckToken);
}

watch([inviteCode, () => props.canEnterInvite], onInviteChanged, { immediate: true });

watch(
  () => props.inviteRejectReason,
  (reason) => {
    if (!BLOCKING_REASONS.has(reason)) return;
    runInviteCheck.cancel();
    inviteCheckToken += 1;
    inviteCheck.value = { status: 'rejected', reason };
  }
);

onBeforeUnmount(() => {
  runInviteCheck.cancel();
  inviteCheckToken += 1;
});

const inviteFormatInvalid = computed(() => {
  const code = normalizeInviteCode(inviteCode.value);
  return code !== '' && !isInviteCodeFormat(code);
});

const inviteBlocked = computed(() => {
  if (!props.canEnterInvite || !normalizeInviteCode(inviteCode.value)) return false;
  if (inviteFormatInvalid.value) return true;
  return inviteCheck.value.status === 'rejected' && BLOCKING_REASONS.has(inviteCheck.value.reason);
});

// 欄位下面那一行：{ tone: 'hint' | 'ok' | 'error', text }。
const inviteMessage = computed(() => {
  const code = normalizeInviteCode(inviteCode.value);
  // 還在打（不到 10 碼）先不罵，按儲存或打滿 10 碼才說格式不對。
  if (inviteFormatInvalid.value && (showErrors.value || code.length >= INVITE_CODE_LENGTH)) {
    return { tone: 'error', text: t('member.invite.formatInvalid', { symbols: INVITE_SYMBOLS }) };
  }

  const check = inviteCheck.value;
  if (check.status === 'checking') return { tone: 'hint', text: t('member.invite.checking') };
  if (check.status === 'ok') {
    return { tone: 'ok', text: t('member.invite.checkOk', { inviter: check.inviterName, coupon: check.couponName }) };
  }
  if (check.status === 'rejected') return { tone: 'error', text: t(inviteReasonMessageKey(check.reason)) };
  if (check.status === 'failed') return { tone: 'hint', text: t('member.invite.checkFailed') };
  return { tone: 'hint', text: t('member.invite.fieldHint') };
});

function onPhoneInput(event) {
  form.phone = event.target.value.replace(/\D/g, '').slice(0, 10);
}

function onSubmit() {
  if (props.saving) return;

  const nameOk = isRequired(form.name);
  const emailOk = isEmail((form.email || '').trim());
  const phoneOk = MOBILE_PHONE_PATTERN.test((form.phone || '').trim());
  const birthdayOk = birthdayLocked.value || isValidBirthday(form.birthday);

  if (!nameOk || !emailOk || !phoneOk || !birthdayOk || inviteBlocked.value) {
    showErrors.value = true;
    return;
  }

  showErrors.value = false;
  const payload = withInviteCode(
    {
      ...form,
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      birthday: toBirthdayPayload(form.birthday, birthdayLocked.value)
    },
    { canEnter: props.canEnterInvite, code: inviteCode.value }
  );
  if (payload.birthday === undefined) delete payload.birthday;
  emit('submit', payload);
}
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.profile-form__locked {
  background: $color-surface;
  color: $color-muted;
  cursor: not-allowed;
  opacity: 1;
}

// 邀請碼分大小寫、有 @ $ -：等寬字好對。
.profile-form__invite {
  font-family: ui-monospace, 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  letter-spacing: 0.08em;
}

.profile-form__invite-ok {
  color: $color-accent;
  font-weight: 700;
}
</style>
