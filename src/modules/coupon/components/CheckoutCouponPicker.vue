<template>
  <div class="checkout-coupon">
    <p v-if="loading" class="checkout-coupon__status">{{ t('checkout.coupon.loading') }}</p>

    <div v-else-if="failed" class="checkout-coupon__status checkout-coupon__status--error">
      <span>{{ t('checkout.coupon.loadFailed') }}</span>
      <AppButton variant="secondary" @click="emit('retry')">{{ t('checkout.coupon.retry') }}</AppButton>
    </div>

    <template v-else>
      <p v-if="notice" class="notice notice--rose checkout-coupon__notice" role="alert">{{ notice }}</p>

      <div class="checkout-coupon__group" role="radiogroup" :aria-label="t('checkout.coupon.title')">
        <label class="checkout-coupon__option">
          <input type="radio" name="checkout-coupon" :checked="!modelValue" @change="chooseCoupon(null)" />
          <span class="checkout-coupon__text">
            <span class="checkout-coupon__name">{{ t('checkout.coupon.none') }}</span>
          </span>
        </label>

        <label
          v-for="coupon in coupons"
          :key="coupon.memberCouponId"
          class="checkout-coupon__option"
          :class="{ 'is-disabled': !isCouponSelectable(coupon) }"
        >
          <input
            type="radio"
            name="checkout-coupon"
            :checked="isSelectedCoupon(coupon)"
            :disabled="!isCouponSelectable(coupon)"
            @change="chooseCoupon(coupon.memberCouponId)"
          />
          <span class="checkout-coupon__text">
            <span class="checkout-coupon__name">{{ coupon.name }}</span>
            <small>{{ couponDetail(coupon) }}</small>
          </span>
          <span v-if="isCouponSelectable(coupon)" class="checkout-coupon__amount">−{{ formatCouponMoney(couponDiscount(coupon)) }}</span>
        </label>
      </div>

      <fieldset v-if="selectedCoupon && showActivityPicker" class="checkout-coupon__group checkout-coupon__activities">
        <legend class="checkout-coupon__legend">{{ t('checkout.coupon.activityTitle') }}</legend>
        <label
          v-for="activity in activityRows"
          :key="activity.activityId"
          class="checkout-coupon__option"
          :class="{ 'is-disabled': !activity.eligible }"
        >
          <input
            type="radio"
            name="checkout-coupon-activity"
            :checked="modelValue?.activityId === activity.activityId"
            :disabled="!activity.eligible"
            @change="chooseActivity(activity.activityId)"
          />
          <span class="checkout-coupon__text">
            <span class="checkout-coupon__name">{{ activity.activityName || t('activity.unnamed') }}</span>
            <small v-if="activity.eligible">{{ t('checkout.coupon.activitySubtotal', { amount: formatCouponMoney(activity.subtotal) }) }}</small>
            <small v-else-if="activity.shortfall > 0">{{ t('checkout.coupon.activityShortfall', { amount: formatCouponMoney(activity.shortfall) }) }}</small>
          </span>
          <span v-if="activity.eligible" class="checkout-coupon__amount">
            −{{ formatCouponMoney(activity.discount) }}
            <span v-if="activity.isBest" class="checkout-coupon__best">{{ t('checkout.coupon.best') }}</span>
          </span>
        </label>
        <p class="checkout-coupon__hint">{{ t('checkout.coupon.oneCouponNotice') }}</p>
      </fieldset>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import { formatCouponCondition, formatCouponExpiry, formatCouponMoney, formatShortfall } from '../utils/couponDisplay';
import {
  findCoupon,
  getBestActivityId,
  getCouponActivity,
  getCoupons,
  getOptionActivities,
  isCouponSelectable,
  selectActivity,
  selectCoupon,
  shouldShowActivityPicker
} from '../utils/couponPicker';

// 結帳頁的選券區塊。options＝GET /checkout/coupon-options；v-model＝{ memberCouponId, activityId } 或 null（不使用）。
const props = defineProps({
  options: {
    type: Object,
    default: null
  },
  modelValue: {
    type: Object,
    default: null
  },
  loading: {
    type: Boolean,
    default: false
  },
  failed: {
    type: Boolean,
    default: false
  },
  // 送出時券被拒的提示（留在結帳頁重新選）。
  notice: {
    type: String,
    default: ''
  }
});

const emit = defineEmits(['update:modelValue', 'retry']);

const { t } = useI18n();

const coupons = computed(() => getCoupons(props.options));
const selectedCoupon = computed(() => findCoupon(props.options, props.modelValue?.memberCouponId));
const showActivityPicker = computed(() => shouldShowActivityPicker(props.options));

const activityRows = computed(() => {
  const coupon = selectedCoupon.value;
  if (!coupon) return [];
  const bestId = getBestActivityId(coupon);
  return getOptionActivities(props.options).map((activity) => {
    const entry = getCouponActivity(coupon, activity.activityId);
    return {
      activityId: activity.activityId,
      activityName: activity.activityName,
      subtotal: activity.subtotal,
      eligible: entry?.eligible === true,
      discount: Number(entry?.discount) || 0,
      shortfall: Number(entry?.shortfall) || 0,
      isBest: entry?.eligible === true && activity.activityId === bestId
    };
  });
});

function isSelectedCoupon(coupon) {
  return selectedCoupon.value?.memberCouponId === coupon.memberCouponId;
}

// 選中的券顯示目前活動的折扣，其他券顯示它最划算的折扣。
function couponDiscount(coupon) {
  if (isSelectedCoupon(coupon)) {
    const entry = getCouponActivity(coupon, props.modelValue?.activityId);
    if (entry?.eligible) return Number(entry.discount) || 0;
  }
  return Number(coupon.bestDiscount) || 0;
}

function couponDetail(coupon) {
  const condition = isCouponSelectable(coupon) || !(Number(coupon.shortfall) > 0)
    ? formatCouponCondition(coupon.minAmount, t)
    : formatShortfall(coupon, t);
  const expiry = formatCouponExpiry(coupon.expiresAt, t);
  return expiry ? `${condition}${t('coupon.separator')}${expiry}` : condition;
}

function chooseCoupon(memberCouponId) {
  emit('update:modelValue', selectCoupon(props.options, props.modelValue, memberCouponId));
}

function chooseActivity(activityId) {
  emit('update:modelValue', selectActivity(props.options, props.modelValue, activityId));
}
</script>

<style scoped lang="scss">
@use '../styles/checkout-coupon';
</style>
