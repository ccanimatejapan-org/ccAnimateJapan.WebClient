import test from 'node:test';
import assert from 'node:assert/strict';
import { detectSwipeAxis, resolveSwipe } from './swipe.js';

test('detectSwipeAxis waits until the finger has moved a little', () => {
  assert.equal(detectSwipeAxis(0, 0), null);
  assert.equal(detectSwipeAxis(5, -4), null);
});

test('detectSwipeAxis picks the dominant direction', () => {
  assert.equal(detectSwipeAxis(-20, 6), 'x');
  assert.equal(detectSwipeAxis(12, 0), 'x');
  assert.equal(detectSwipeAxis(4, 15), 'y');
  // 斜 45 度不算左右滑，交還給頁面捲動
  assert.equal(detectSwipeAxis(10, 10), 'y');
});

test('resolveSwipe moves to the next slide when swiping left far enough', () => {
  assert.equal(resolveSwipe({ dx: -80, width: 360, durationMs: 600 }), 1);
});

test('resolveSwipe moves to the previous slide when swiping right far enough', () => {
  assert.equal(resolveSwipe({ dx: 80, width: 360, durationMs: 600 }), -1);
});

test('resolveSwipe snaps back on a short slow drag', () => {
  // 360 * 18% = 64.8px 才算夠遠
  assert.equal(resolveSwipe({ dx: -60, width: 360, durationMs: 600 }), 0);
});

test('resolveSwipe accepts a quick flick even if it is short', () => {
  assert.equal(resolveSwipe({ dx: -40, width: 360, durationMs: 60 }), 1);
  // 太短的抖動就算很快也不換頁
  assert.equal(resolveSwipe({ dx: -20, width: 360, durationMs: 10 }), 0);
});

test('resolveSwipe ignores bad input', () => {
  assert.equal(resolveSwipe({ dx: Number.NaN, width: 360, durationMs: 100 }), 0);
  assert.equal(resolveSwipe({ dx: -200, width: 0, durationMs: 100 }), 0);
});
