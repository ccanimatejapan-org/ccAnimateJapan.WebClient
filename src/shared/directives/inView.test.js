import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { vInView } from './inView.js';

function fakeElement() {
  const attrs = new Map();
  return {
    setAttribute: (name, value) => attrs.set(name, value),
    hasAttribute: (name) => attrs.has(name)
  };
}

let created = [];

class FakeObserver {
  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.disconnected = false;
    created.push(this);
  }

  observe(el) {
    this.el = el;
  }

  disconnect() {
    this.disconnected = true;
  }

  fire(isIntersecting) {
    this.callback([{ isIntersecting, target: this.el }]);
  }
}

afterEach(() => {
  delete globalThis.IntersectionObserver;
  delete globalThis.window;
  created = [];
});

test('marks the element as revealable, then in view once it intersects', () => {
  globalThis.IntersectionObserver = FakeObserver;
  const el = fakeElement();

  vInView.mounted(el, { value: undefined });
  assert.equal(el.hasAttribute('data-reveal'), true);
  assert.equal(el.hasAttribute('data-inview'), false);
  assert.equal(created[0].options.threshold, 0.2);

  created[0].fire(false);
  assert.equal(el.hasAttribute('data-inview'), false);

  created[0].fire(true);
  assert.equal(el.hasAttribute('data-inview'), true);
  assert.equal(created[0].disconnected, true);
});

test('passes a custom threshold and disconnects on unmount', () => {
  globalThis.IntersectionObserver = FakeObserver;
  const el = fakeElement();

  vInView.mounted(el, { value: { threshold: 0.6 } });
  assert.equal(created[0].options.threshold, 0.6);

  vInView.unmounted(el);
  assert.equal(created[0].disconnected, true);
});

test('shows the final state right away without IntersectionObserver', () => {
  const el = fakeElement();
  vInView.mounted(el, {});
  assert.equal(el.hasAttribute('data-inview'), true);
});

test('shows the final state right away when the user prefers reduced motion', () => {
  globalThis.IntersectionObserver = FakeObserver;
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  const el = fakeElement();

  vInView.mounted(el, {});
  assert.equal(el.hasAttribute('data-inview'), true);
  assert.equal(created.length, 0);
});
