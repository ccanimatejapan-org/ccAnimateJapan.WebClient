<template>
  <div class="practice-points">
    <h2 class="practice-scene__title">{{ t('points.title') }}</h2>

    <section class="practice-points__card" data-practice="card" :aria-label="t('points.title')">
      <div class="practice-points__card-head">
        <p class="practice-points__brand">{{ t('points.cardBrand') }}</p>
        <p class="practice-points__balance">
          <span>{{ t('points.balance') }}</span>
          <strong>{{ balance }}<small>{{ t('points.unit') }}</small></strong>
        </p>
      </div>
      <StampGrid :balance="balance" />
    </section>

    <section class="panel practice-points__rules" data-practice="rules">
      <h3 class="panel__title">{{ t('points.redeem.title') }}</h3>
      <ul class="practice-points__list">
        <li v-for="(rule, index) in rules" :key="rule.id" class="practice-points__rule" :class="{ 'is-ready': canRedeem(rule, balance) }">
          <div class="practice-points__stub" aria-hidden="true">
            <strong>{{ rule.points }}</strong>
            <span>{{ t('points.unit') }}</span>
          </div>
          <div class="practice-points__rule-text">
            <span>{{ rule.couponName }}</span>
            <small>{{ formatRedeemTerms(rule, t) }}</small>
          </div>
          <AppButton
            class="practice-points__button"
            :variant="canRedeem(rule, balance) ? 'primary' : 'secondary'"
            :disabled="!canRedeem(rule, balance)"
            :data-practice="index === 0 ? 'redeem-button' : null"
            @click="emit('action', PRACTICE_ACTION.OPEN_REDEEM)"
          >
            {{
              canRedeem(rule, balance)
                ? t('points.redeem.button', { points: rule.points })
                : t('points.redeem.shortfall', { points: getRedeemShortfall(rule, balance) })
            }}
          </AppButton>
        </li>
      </ul>
    </section>

    <!-- 兌換確認：真的集點卡是彈窗（RedeemSheet），練習用面板放在下面，導覽亮框才對得準 -->
    <section v-if="confirmingRule" class="panel practice-sheet" data-practice="sheet">
      <h3 class="panel__title">{{ t('points.redeem.confirmTitle', { points: confirmingRule.points, name: confirmingRule.couponName }) }}</h3>
      <CouponTicket
        :coupon="toRedeemTicket(confirmingRule)"
        :expiry-text="t('points.redeem.validDays', { days: confirmingRule.validDays })"
      />
      <div class="practice-row">
        <span>{{ t('points.redeem.remaining') }}</span>
        <strong>{{ t('points.redeem.pointsValue', { points: balance - confirmingRule.points }) }}</strong>
      </div>
      <p class="practice-points__notice">{{ t('points.redeem.notice') }}</p>
      <AppButton class="practice-submit" data-practice="confirm" @click="emit('action', PRACTICE_ACTION.CONFIRM_REDEEM)">
        {{ t('points.redeem.confirm') }}
      </AppButton>
    </section>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import CouponTicket from '@/modules/coupon/components/CouponTicket.vue';
import StampGrid from '@/modules/points/components/StampGrid.vue';
import { canRedeem, formatRedeemTerms, getRedeemShortfall, toRedeemTicket } from '@/modules/points/utils/pointDisplay';
import { PRACTICE_ACTION } from '../utils/practiceFlows';

// 集點卡（練習版）：點數、兌換項目；confirmingRule 有值時下面展開兌換確認。練習只會換第一個項目（點數夠的那個）。
defineProps({
  balance: { type: Number, required: true },
  rules: { type: Array, required: true },
  confirmingRule: { type: Object, default: null }
});

const emit = defineEmits(['action']);
const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use '../styles/practice-scene';

.practice-points {
  display: grid;
  gap: 14px;
}

.practice-points__card {
  @include paper-card;
  display: grid;
  gap: 14px;
  padding: 18px;
  border-radius: $radius-card;
}

.practice-points__card-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.practice-points__brand {
  margin: 0;
  color: $color-stamp-ink;
  font-size: 0.8rem;
  font-weight: 750;
  letter-spacing: 0.08em;
}

.practice-points__balance {
  margin: 0;
  display: grid;
  justify-items: end;
  color: $color-muted;
  font-size: 0.8rem;
}

.practice-points__balance strong {
  color: $color-ink;
  font-family: $font-number;
  font-size: 2rem;
  line-height: 1.1;
}

.practice-points__balance small {
  margin-left: 4px;
  font-size: 0.85rem;
}

.practice-points__rules {
  display: grid;
  gap: 10px;
}

.practice-points__list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.practice-points__rule {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid $color-border;
  border-radius: $radius-control;
  background: $color-paper;
}

.practice-points__rule.is-ready {
  border-color: rgba($color-stamp, 0.45);
  background: $color-paper-warm;
}

.practice-points__stub {
  width: 52px;
  flex: none;
  display: grid;
  justify-items: center;
  color: $color-stamp-ink;
}

.practice-points__stub strong {
  font-family: $font-number;
  font-size: 1.3rem;
  line-height: 1.1;
}

.practice-points__stub span {
  font-size: 0.72rem;
}

.practice-points__rule-text {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 2px;
}

.practice-points__rule-text span {
  font-size: 0.9rem;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.practice-points__rule-text small {
  color: $color-muted;
  font-size: 0.78rem;
}

.practice-points__button {
  flex: none;
  min-height: 44px;
}

.practice-points__notice {
  margin: 0;
  color: $color-muted;
  font-size: 0.84rem;
}
</style>
