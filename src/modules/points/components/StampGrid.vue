<template>
  <ol class="stamp-grid" :aria-label="t('points.stampsLabel', { count: filledCount, total: STAMP_SLOT_COUNT })">
    <li
      v-for="slot in slots"
      :key="slot.index"
      class="stamp-grid__slot"
      :class="{ 'is-filled': slot.filled }"
      :style="slot.filled ? { '--stamp-tilt': `${getStampTilt(slot.index)}deg`, '--stamp-delay': `${(slot.index - 1) * 70}ms` } : null"
      aria-hidden="true"
    >
      <img v-if="slot.filled" class="stamp-grid__stamp" :src="stampImage" alt="" draggable="false" />
      <span v-else class="stamp-grid__number">{{ slot.index }}</span>
    </li>
  </ol>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import stampImage from '@/assets/images/points/cc-stamp.png';
import { STAMP_SLOT_COUNT, buildStampSlots, getStampTilt } from '../utils/pointDisplay';

// 集點卡的 8 格（4×2）。超過 8 點格子全滿，實際點數由頁面的大數字顯示。
// 蓋好的格子是印章圖，每格固定歪一點角度；進頁面時依序「蓋下去」（系統設定減少動態時不播）。
const props = defineProps({
  balance: { type: Number, default: 0 }
});

const { t } = useI18n();
const slots = computed(() => buildStampSlots(props.balance));
const filledCount = computed(() => slots.value.filter((slot) => slot.filled).length);
</script>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.stamp-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stamp-grid__slot {
  aspect-ratio: 1;
  max-width: 100%;
  display: grid;
  place-items: center;
  border: 2px dashed rgba($color-stamp, 0.32);
  border-radius: 50%;
  background: rgba($color-paper, 0.85);
}

.stamp-grid__number {
  color: rgba($color-primary, 0.55);
  font-family: $font-number;
  font-size: 0.95rem;
  font-weight: 700;
}

/* 蓋好的格子：印章圖本身就有外圈，不再畫格子框線 */
.stamp-grid__slot.is-filled {
  border-color: transparent;
  background: transparent;
}

.stamp-grid__stamp {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  // multiply 讓印章像蓋在紙上的墨（底下的點點紋路會透出來）
  mix-blend-mode: multiply;
  // 印章圖本身是 #ec6014（較顯色），降一點彩度配合全站低彩度的 $color-stamp
  filter: saturate(0.7);
  transform: rotate(var(--stamp-tilt, 0deg));
  user-select: none;
  animation: stamp-press 420ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
  animation-delay: var(--stamp-delay, 0ms);
}

@keyframes stamp-press {
  0% {
    opacity: 0;
    transform: rotate(var(--stamp-tilt, 0deg)) scale(1.45);
  }
  60% {
    opacity: 1;
    transform: rotate(var(--stamp-tilt, 0deg)) scale(0.94);
  }
  100% {
    opacity: 1;
    transform: rotate(var(--stamp-tilt, 0deg)) scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stamp-grid__stamp {
    animation: none;
  }
}
</style>
