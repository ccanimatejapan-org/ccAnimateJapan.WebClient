<template>
  <section v-if="mode !== 'hidden'" ref="rootEl" class="panel bank-report">
    <h2 class="panel__title">{{ t('order.bankReport.title') }}</h2>

    <div class="summary-row bank-report__amount">
      <span>{{ t('order.bankReport.amountLabel') }}</span>
      <AppPrice :value="order.grandTotal" />
    </div>
    <p v-if="discountAmount > 0" class="bank-report__hint bank-report__discount">
      {{ t('order.bankReport.discountIncluded', { amount: formatMoney(discountAmount) }) }}
    </p>
    <p v-if="mode === 'form'" class="bank-report__hint">{{ t('order.bankReport.accountHint') }}</p>

    <form v-if="mode === 'form' && isEditing" class="form-grid bank-report__form" novalidate @submit.prevent="submit">
      <label class="form-grid__full">
        <span>{{ t('order.bankReport.inputLabel') }}</span>
        <input
          ref="inputEl"
          class="bank-report__input"
          :value="draft"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :placeholder="t('order.bankReport.inputPlaceholder')"
          :aria-invalid="Boolean(errorMessage)"
          :disabled="isSubmitting"
          @input="onInput"
        />
        <small v-if="errorMessage" class="form-grid__error" role="alert">{{ errorMessage }}</small>
        <small v-else class="form-grid__hint">{{ t('order.bankReport.editableHint') }}</small>
      </label>
      <div class="form-grid__full bank-report__actions">
        <AppButton type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? t('order.bankReport.submitting') : t('order.bankReport.submit') }}
        </AppButton>
        <AppButton v-if="order.subscriberBank" variant="ghost" :disabled="isSubmitting" @click="cancelEdit">
          {{ t('order.bankReport.cancel') }}
        </AppButton>
      </div>
    </form>

    <div v-else class="bank-report__done">
      <div class="bank-report__reported">
        <span>{{ t('order.bankReport.reportedLabel') }}</span>
        <strong class="bank-report__code">{{ order.subscriberBank }}</strong>
      </div>
      <AppButton v-if="mode === 'form'" variant="secondary" @click="startEdit">
        {{ t('order.bankReport.edit') }}
      </AppButton>
    </div>
    <p v-if="mode === 'readonly'" class="bank-report__hint">{{ t('order.bankReport.lockedHint') }}</p>
  </section>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import { useUiStore } from '@/shared/stores/uiStore';
import { sendToOfficialAccount } from '@/shared/composables/liffClient';
import { formatMoney } from '@/shared/utils/money';
import { reportBankLast5 } from '../api/orderApi';
import { getBankReportMode, isValidBankLast5, normalizeBankLast5Input } from '../utils/bankReport';
import { buildBankReportMessages } from '../utils/orderLineCards';

const props = defineProps({
  order: {
    type: Object,
    required: true
  }
});

const emit = defineEmits(['updated']);

const { t } = useI18n();
const ui = useUiStore();

const rootEl = ref(null);
const inputEl = ref(null);
const draft = ref('');
const errorMessage = ref('');
const isSubmitting = ref(false);
// 還沒回報過就直接顯示輸入框；回報過的先顯示後五碼，按「修改」才打開。
const isEditing = ref(!props.order.subscriberBank);

const mode = computed(() => getBankReportMode(props.order));
// 應付總額是後端扣過優惠券的 grandTotal；用了券就註明已扣多少，免得顧客以為金額算錯。
const discountAmount = computed(() => Number(props.order.discountAmount) || 0);

watch(
  () => props.order.subscriberBank,
  (value) => {
    isEditing.value = !value;
  }
);

function onInput(event) {
  const fromPaste = event.inputType === 'insertFromPaste';
  draft.value = normalizeBankLast5Input(event.target.value, { fromPaste });
  // 直接把整理過的值寫回去，避免非數字留在畫面上。
  event.target.value = draft.value;
  errorMessage.value = '';
}

async function startEdit() {
  draft.value = props.order.subscriberBank || '';
  errorMessage.value = '';
  isEditing.value = true;
  await nextTick();
  inputEl.value?.focus();
}

function cancelEdit() {
  errorMessage.value = '';
  isEditing.value = false;
}

function resolveErrorMessage(error) {
  if (error?.apiStatus === '409') return t('order.bankReport.notAllowed');
  if (error?.apiStatus === '400') return t('order.bankReport.invalid');
  return t('order.bankReport.submitFailed');
}

async function submit() {
  if (isSubmitting.value) return;
  if (!isValidBankLast5(draft.value)) {
    errorMessage.value = t('order.bankReport.invalid');
    return;
  }

  const code = draft.value;
  isSubmitting.value = true;
  try {
    const updated = await reportBankLast5(props.order.id, code);
    emit('updated', updated);
    isEditing.value = false;
    ui.showToast({ title: t('order.bankReport.successTitle'), message: t('order.bankReport.successMessage') });
    notifyOfficialAccount(updated, code);
  } catch (error) {
    errorMessage.value = resolveErrorMessage(error);
  } finally {
    isSubmitting.value = false;
  }
}

// 資料已經存好；回報卡片只是通知，不等結果、失敗只記 log。
function notifyOfficialAccount(order, code) {
  try {
    void sendToOfficialAccount(buildBankReportMessages(order || props.order, code));
  } catch (error) {
    console.warn('[order] build bank-report card failed', error);
  }
}

// 從 Email / LINE 卡片的「回填匯款後五碼」進來（?report=bank）時，捲到這裡並聚焦輸入框。
async function focusEntry() {
  await nextTick();
  if (!rootEl.value) return;
  rootEl.value.scrollIntoView({ behavior: 'smooth', block: 'start' });
  inputEl.value?.focus({ preventScroll: true });
}

defineExpose({ focusEntry });
</script>

<style scoped lang="scss">
@use '../styles/bank-report';
</style>
