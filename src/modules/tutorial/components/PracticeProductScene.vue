<template>
  <div class="practice-product">
    <h2 class="practice-scene__title">{{ activity.name }}</h2>
    <div class="practice-product__card" data-practice="product">
      <ProductCard :product="product" :activity="activity" @add="emit('action', PRACTICE_ACTION.OPEN_ADD)" />
    </div>

    <!-- 加入購物車：真的商城是彈窗（ProductAddDialog），練習用面板放在商品下面，導覽亮框才對得準 -->
    <section v-if="adding" class="panel practice-sheet" :aria-label="t('product.addDialog.title')">
      <h3 class="panel__title">{{ t('product.addDialog.title') }}</h3>
      <div class="practice-product__mini">
        <img :src="product.imageUrls[0]" :alt="product.name" />
        <div>
          <strong>{{ product.name }}</strong>
          <AppPrice :value="product.price" />
        </div>
      </div>
      <div class="practice-product__field" data-practice="quantity">
        <span class="practice-product__label">{{ t('product.addDialog.quantity') }}</span>
        <QuantityControl :model-value="quantity" @update:model-value="emit('update', { field: 'quantity', value: $event })" />
      </div>
      <label class="practice-product__field practice-product__field--stack" data-practice="note">
        <span class="practice-product__label">{{ t('product.addDialog.note') }}</span>
        <textarea
          :value="note"
          rows="2"
          :maxlength="NOTE_MAX_LENGTH"
          :placeholder="t('product.addDialog.notePlaceholder')"
          @input="emit('update', { field: 'note', value: $event.target.value })"
        ></textarea>
      </label>
      <div class="practice-row practice-row--total">
        <span>{{ t('product.addDialog.subtotal') }}</span>
        <AppPrice :value="product.price * quantity" />
      </div>
      <AppButton class="practice-submit" data-practice="confirm" @click="emit('action', PRACTICE_ACTION.CONFIRM_ADD)">
        {{ t('product.addDialog.confirm') }}
      </AppButton>
    </section>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n';
import AppButton from '@/shared/components/AppButton.vue';
import AppPrice from '@/shared/components/AppPrice.vue';
import QuantityControl from '@/modules/cart/components/QuantityControl.vue';
import ProductCard from '@/modules/product/components/ProductCard.vue';
import { PRACTICE_ACTION } from '../utils/practiceFlows';

// 顧客備註上限（和加入購物車彈窗、cartMapper 一樣 80 字）
const NOTE_MAX_LENGTH = 80;

defineProps({
  product: { type: Object, required: true },
  activity: { type: Object, required: true },
  // 按過「加入購物車」：下面展開選數量、備註的面板
  adding: { type: Boolean, default: false },
  quantity: { type: Number, default: 1 },
  note: { type: String, default: '' }
});

const emit = defineEmits(['action', 'update']);
const { t } = useI18n();
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use '../styles/practice-scene';

.practice-product {
  display: grid;
  gap: 16px;
}

.practice-product__card {
  width: min(100%, 320px);
}

.practice-product__mini {
  display: flex;
  align-items: center;
  gap: 12px;
}

.practice-product__mini img {
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: $radius-control;
  object-fit: cover;
}

.practice-product__mini div {
  min-width: 0;
  display: grid;
  gap: 2px;
}

.practice-product__mini strong {
  font-size: 0.92rem;
  overflow-wrap: anywhere;
}

.practice-product__field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.practice-product__field--stack {
  display: grid;
  gap: 6px;
}

.practice-product__label {
  color: $color-ink;
  font-size: 0.9rem;
  font-weight: 700;
}

.practice-product__field textarea {
  width: 100%;
  min-height: 72px;
  padding: 10px 12px;
  border: 1px solid $color-border;
  border-radius: $radius-control;
  background: $color-paper;
  color: $color-ink;
  font: inherit;
  font-size: 16px;
  resize: vertical;
}

.practice-product__field textarea:focus {
  @include field-focus;
}
</style>
