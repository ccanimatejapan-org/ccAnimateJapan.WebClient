<template>
  <AppModal :model-value="Boolean(rule)" :title="title" fit-content @update:model-value="onModalToggle">
    <template v-if="rule">
      <CouponTicket :coupon="ticket" :expiry-text="t('points.redeem.validDays', { days: rule.validDays })" />

      <div class="redeem-sheet__sum">
        <span>{{ t('points.redeem.remaining') }}</span>
        <strong>{{ t('points.redeem.pointsValue', { points: remaining }) }}</strong>
      </div>

      <p class="notice">
        <svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 11v6M12 7h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0" /></svg>
        <span>{{ t('points.redeem.notice') }}</span>
      </p>

      <div class="redeem-sheet__actions">
        <AppButton variant="secondary" :disabled="isSubmitting" @click="emit('close')">
          {{ t('points.redeem.cancel') }}
        </AppButton>
        <AppButton :disabled="isSubmitting" :aria-busy="isSubmitting" @click="emit('confirm', rule)">
          {{ isSubmitting ? t('points.redeem.submitting') : t('points.redeem.confirm') }}
        </AppButton>
      </div>
    </template>
  </AppModal>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppModal from '@/shared/components/AppModal.vue';
import CouponTicket from '@/modules/coupon/components/CouponTicket.vue';
import { toRedeemTicket } from '../utils/pointDisplay';

// 兌換確認（畫面 F7，頁內底部面板，不用瀏覽器 confirm()）。rule 有值＝打開。
// 送出中不能關（關了請求也不會中斷，只會看不到結果）。真正能不能換由後端決定（POST /member/points/redeem）。
const props = defineProps({
  rule: {
    type: Object,
    default: null
  },
  balance: {
    type: Number,
    default: 0
  },
  isSubmitting: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['close', 'confirm']);
const { t } = useI18n();

const title = computed(() =>
  props.rule ? t('points.redeem.confirmTitle', { points: props.rule.points, name: props.rule.couponName }) : ''
);
const ticket = computed(() => toRedeemTicket(props.rule));
const remaining = computed(() => Math.max(0, props.balance - Number(props.rule?.points || 0)));

function onModalToggle(open) {
  if (!open && !props.isSubmitting) emit('close');
}
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.redeem-sheet__sum {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid $color-border;
  border-radius: $radius-control;
  background: $color-paper;
  font-size: 0.9rem;
}

.redeem-sheet__sum strong {
  font-family: $font-number;
  font-size: 1.1rem;
}

.notice {
  margin: 0;
}

.redeem-sheet__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
</style>
