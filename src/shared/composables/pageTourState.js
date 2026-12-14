import { readonly, ref } from 'vue';
import { TOUR_ACTIVE_CLASS } from '@/shared/constants/tour';
import { clearFocusBands } from '@/shared/directives/focusBand';

// 導覽是否正在進行（全站同時只會有一個導覽）。獨立一個檔案、不 import driver.js，
// 讓需要「導覽時暫停自己」的元件（例如首頁 Banner 自動換頁）可以輕量地讀。
const active = ref(false);

export const isPageTourActive = readonly(active);

export function setPageTourActive(value) {
  active.value = Boolean(value);
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle(TOUR_ACTIVE_CLASS, active.value);
  if (active.value) clearFocusBands();
}
