import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SELECTED_ACTIVITY_ID, buildDemoCartItems, buildDemoCartView } from './cartDemo.js';

const t = (key) => key;
const NOW = new Date('2026-12-11T04:00:00Z');

describe('cartDemo', () => {
  it('builds two activities with negative ids', () => {
    const items = buildDemoCartItems(t, 'img.svg', NOW);
    assert.equal(items.length, 3);
    assert.ok(items.every((item) => item.id < 0 && item.activityId < 0 && item.productId < 0));
    assert.deepEqual([...new Set(items.map((item) => item.activityId))], [-1, -2]);
    assert.ok(items.every((item) => item.imageUrl === 'img.svg'));
  });

  it('builds the same shape as the cart store getters, first activity selected', () => {
    const view = buildDemoCartView(buildDemoCartItems(t, '', NOW));
    assert.equal(view.groups.length, 2);
    assert.deepEqual(view.selectedActivityIds, [DEMO_SELECTED_ACTIVITY_ID]);
    assert.deepEqual([...view.selectableIds].sort((a, b) => a - b), [-2, -1]);
    assert.equal(view.isAllSelected, false);
    assert.equal(view.selection.activityCount, 1);
    // 第一個活動：380 × 2 ＋ 150 × 1
    assert.equal(view.selection.subtotal, 910);
  });

  it('is all selected when every activity is selected', () => {
    const view = buildDemoCartView(buildDemoCartItems(t, '', NOW), [-1, -2]);
    assert.equal(view.isAllSelected, true);
    assert.equal(view.selection.activityCount, 2);
  });
});
