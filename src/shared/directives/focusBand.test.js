import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { FOCUS_BAND_MARGIN, clearFocusBands, vFocusBand } from './focusBand.js';
import { TOUR_ACTIVE_CLASS } from '../constants/tour.js';

function fakeElement() {
  const attrs = new Map();
  return {
    setAttribute: (name, value) => attrs.set(name, value),
    removeAttribute: (name) => attrs.delete(name),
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

// media：這台裝置符合哪些 media query
function setDevice(media) {
  globalThis.window = { matchMedia: (query) => ({ matches: media.includes(query) }) };
}

afterEach(() => {
  delete globalThis.IntersectionObserver;
  delete globalThis.window;
  created = [];
});

test('on touch devices, toggles data-focus as the element crosses the middle band', () => {
  globalThis.IntersectionObserver = FakeObserver;
  setDevice(['(hover: none)']);
  const el = fakeElement();

  vFocusBand.mounted(el);
  assert.equal(created.length, 1);
  assert.equal(created[0].options.rootMargin, FOCUS_BAND_MARGIN);
  assert.equal(el.hasAttribute('data-focus'), false);

  created[0].fire(true);
  assert.equal(el.hasAttribute('data-focus'), true);

  created[0].fire(false);
  assert.equal(el.hasAttribute('data-focus'), false);

  vFocusBand.unmounted(el);
  assert.equal(created[0].disconnected, true);
});

test('does nothing on devices with a mouse (they already have hover)', () => {
  globalThis.IntersectionObserver = FakeObserver;
  setDevice([]);
  const el = fakeElement();

  vFocusBand.mounted(el);
  assert.equal(created.length, 0);
  assert.doesNotThrow(() => vFocusBand.unmounted(el));
});

test('does nothing when the user prefers reduced motion', () => {
  globalThis.IntersectionObserver = FakeObserver;
  setDevice(['(hover: none)', '(prefers-reduced-motion: reduce)']);

  vFocusBand.mounted(fakeElement());
  assert.equal(created.length, 0);
});

test('does nothing without IntersectionObserver', () => {
  setDevice(['(hover: none)']);
  const el = fakeElement();

  vFocusBand.mounted(el);
  assert.equal(el.hasAttribute('data-focus'), false);
});

test('does not light up while a page tour is running (the tour scrolls the page)', () => {
  globalThis.IntersectionObserver = FakeObserver;
  setDevice(['(hover: none)']);
  const classes = new Set([TOUR_ACTIVE_CLASS]);
  globalThis.document = { documentElement: { classList: { contains: (name) => classes.has(name) } } };
  const el = fakeElement();

  try {
    vFocusBand.mounted(el);
    created[0].fire(true);
    assert.equal(el.hasAttribute('data-focus'), false);

    classes.clear();
    created[0].fire(true);
    assert.equal(el.hasAttribute('data-focus'), true);
  } finally {
    delete globalThis.document;
  }
});

test('clearFocusBands removes data-focus from every lit element', () => {
  const lit = [fakeElement(), fakeElement()];
  lit.forEach((el) => el.setAttribute('data-focus', ''));
  const root = { querySelectorAll: (selector) => (selector === '[data-focus]' ? lit : []) };

  clearFocusBands(root);
  assert.equal(lit.some((el) => el.hasAttribute('data-focus')), false);
  assert.doesNotThrow(() => clearFocusBands(null));
});
