import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';

// 全站導覽說明框（driver.js）的共用設定：單頁導覽 usePageTour 和情境練習（modules/tutorial）都從這裡建。
// 外觀在 shared/styles/tour.scss（popoverClass: 'app-tour'）。
// 步驟裡的 title / description 會被 driver.js 當 HTML 放進畫面，只能放語系檔文字。

const PROGRESS_TEXT = '{{current}} / {{total}}';

export function prefersReducedMotion() {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 等瀏覽器畫完一格：換成示範資料後，要等新畫面排好版再讓 driver 量位置
export function nextFrame() {
  return new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

function addSkipButton(popover, tour, t) {
  if (tour.isLastStep()) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'driver-popover-footer-btn app-tour__skip';
  button.textContent = t('tour.skip');
  button.addEventListener('click', () => tour.destroy());
  popover.footer.insertBefore(button, popover.footerButtons);
}

// 模擬練習的說明框標題上面多一個「模擬練習」小標，提醒畫面上是示範資料
function addPracticeBadge(popover, t) {
  if (popover.wrapper.querySelector('.app-tour__badge')) return;
  const badge = document.createElement('span');
  badge.className = 'app-tour__badge';
  badge.textContent = t('tour.practice.badge');
  popover.title.before(badge);
}

// practice：畫面是示範資料（說明框加「模擬練習」小標）。overrides 可以蓋掉預設，例如情境練習自己接管上一步／下一步。
export function createAppTour({ t, steps, doneText, practice = false, onPopoverRender, onDestroyed, ...overrides }) {
  const reducedMotion = prefersReducedMotion();
  return driver({
    steps,
    popoverClass: 'app-tour',
    showProgress: steps.length > 1,
    progressText: PROGRESS_TEXT,
    nextBtnText: t('tour.next'),
    prevBtnText: t('tour.prev'),
    doneBtnText: doneText || t('tour.done'),
    closeBtnLabel: t('tour.close'),
    overlayColor: '#302d27',
    overlayOpacity: 0.55,
    // 點暗處不關閉（新手容易誤觸），要離開用「略過」或右上角 ×
    overlayClickBehavior: 'none',
    stagePadding: 6,
    stageRadius: 12,
    // 導覽中亮起來的按鈕不能點，避免一點就換頁、導覽跟著消失（情境練習要動手的步驟會個別打開）
    disableActiveInteraction: true,
    animate: !reducedMotion,
    smoothScroll: !reducedMotion,
    onPopoverRender: (popover, opts) => {
      if (practice) addPracticeBadge(popover, t);
      addSkipButton(popover, opts.driver, t);
      onPopoverRender?.(popover, opts);
    },
    onDestroyed,
    ...overrides
  });
}
