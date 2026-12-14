import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { TOUR_REPLAY_QUERY } from '../constants/tour.js';
import {
  TOUR_STORAGE_KEY,
  hasSeenTour,
  isTourReplayRequested,
  markTourSeen,
  resetTourMemory,
  resolveTourSteps,
  withoutTourReplayQuery
} from './pageTour.js';

function createMemoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    store,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key, value) {
      store[key] = String(value);
    },
    removeItem(key) {
      delete store[key];
    }
  };
}

describe('pageTour：看過的導覽', () => {
  let original;

  beforeEach(() => {
    original = globalThis.localStorage;
    resetTourMemory();
  });

  afterEach(() => {
    globalThis.localStorage = original;
  });

  it('沒看過時回傳 false，標記後回傳 true', () => {
    globalThis.localStorage = createMemoryStorage();
    assert.equal(hasSeenTour('home', 1), false);
    markTourSeen('home', 1);
    assert.equal(hasSeenTour('home', 1), true);
  });

  it('每個導覽分開記，標記一個不影響另一個', () => {
    globalThis.localStorage = createMemoryStorage();
    markTourSeen('home', 1);
    assert.equal(hasSeenTour('cart', 1), false);
    assert.deepEqual(JSON.parse(globalThis.localStorage.store[TOUR_STORAGE_KEY]), { home: 1 });
  });

  it('導覽版本升級後，看過舊版的人要再看一次', () => {
    globalThis.localStorage = createMemoryStorage({ [TOUR_STORAGE_KEY]: JSON.stringify({ home: 1 }) });
    assert.equal(hasSeenTour('home', 1), true);
    assert.equal(hasSeenTour('home', 2), false);
  });

  it('localStorage 壞掉的資料當成沒看過，標記時覆蓋成正確格式', () => {
    globalThis.localStorage = createMemoryStorage({ [TOUR_STORAGE_KEY]: '["home"]' });
    assert.equal(hasSeenTour('home', 1), false);
    markTourSeen('cart', 1);
    assert.deepEqual(JSON.parse(globalThis.localStorage.store[TOUR_STORAGE_KEY]), { cart: 1 });
  });

  it('localStorage 不能用時不丟錯，且同一次開網頁只算一次', () => {
    globalThis.localStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {}
    };

    assert.equal(hasSeenTour('home', 1), false);
    assert.doesNotThrow(() => markTourSeen('home', 1));
    assert.equal(hasSeenTour('home', 1), true);
  });
});

describe('pageTour：resolveTourSteps', () => {
  const elements = { '#search': { id: 'search' }, '#nav': { id: 'nav' } };
  const find = (selector) => elements[selector] ?? null;

  it('沒有 target 的步驟保留成置中說明', () => {
    assert.deepEqual(resolveTourSteps([{ title: '歡迎', description: '說明' }], find), [
      { popover: { title: '歡迎', description: '說明' } }
    ]);
  });

  it('target 對應到元素，其他欄位放進 popover', () => {
    assert.deepEqual(resolveTourSteps([{ target: '#search', title: 'A', side: 'bottom' }], find), [
      { element: elements['#search'], popover: { title: 'A', side: 'bottom' } }
    ]);
  });

  it('多個 selector 時取第一個找得到的', () => {
    const [step] = resolveTourSteps([{ target: ['#menu', '#nav', '#search'], title: 'B' }], find);
    assert.equal(step.element, elements['#nav']);
  });

  it('全部找不到的步驟直接拿掉', () => {
    const steps = resolveTourSteps(
      [{ target: '#missing', title: 'X' }, { target: '#search', title: 'Y' }],
      find
    );
    assert.equal(steps.length, 1);
    assert.equal(steps[0].popover.title, 'Y');
  });

  it('不是陣列或有空值時不丟錯', () => {
    assert.deepEqual(resolveTourSteps(null, find), []);
    assert.deepEqual(resolveTourSteps([null, undefined], find), []);
  });
});

describe('pageTour：?tour= 重播參數', () => {
  it('有帶 tour（不管值是什麼，只有 ?tour 時 vue-router 給 null）都算要重播', () => {
    assert.equal(isTourReplayRequested({ [TOUR_REPLAY_QUERY]: '1' }), true);
    assert.equal(isTourReplayRequested({ [TOUR_REPLAY_QUERY]: null }), true);
  });

  it('沒帶或 query 不存在時不重播', () => {
    assert.equal(isTourReplayRequested({ stage: 'completed' }), false);
    assert.equal(isTourReplayRequested({}), false);
    assert.equal(isTourReplayRequested(undefined), false);
  });

  it('拿掉 tour 參數時其他參數照留，也不改到原本的物件', () => {
    const query = { [TOUR_REPLAY_QUERY]: '1', stage: 'completed', invite: 'Ab@1' };
    assert.deepEqual(withoutTourReplayQuery(query), { stage: 'completed', invite: 'Ab@1' });
    assert.equal(query[TOUR_REPLAY_QUERY], '1');
  });

  it('query 不是物件時回傳空物件', () => {
    assert.deepEqual(withoutTourReplayQuery(null), {});
  });
});
