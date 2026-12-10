import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { copyText } from './clipboard.js';

function createFakeDocument({ execResult = true, execThrows = false } = {}) {
  const children = [];
  const calls = { exec: 0, selected: false, copiedValue: null };
  const doc = {
    calls,
    children,
    body: {
      appendChild: (node) => children.push(node),
      removeChild: (node) => children.splice(children.indexOf(node), 1)
    },
    createElement: () => {
      const node = {
        value: '',
        style: {},
        focus() {},
        blur() {},
        select() {
          calls.selected = true;
        },
        setSelectionRange() {}
      };
      return node;
    },
    execCommand(command) {
      calls.exec += 1;
      if (execThrows) throw new Error('not allowed');
      if (command === 'copy') calls.copiedValue = children[0]?.value ?? null;
      return execResult;
    }
  };
  return doc;
}

describe('copyText', () => {
  it('uses navigator.clipboard when it works', async () => {
    let written = null;
    const doc = createFakeDocument();
    const ok = await copyText('hello', {
      clipboard: { writeText: async (value) => (written = value) },
      document: doc
    });
    assert.equal(ok, true);
    assert.equal(written, 'hello');
    assert.equal(doc.calls.exec, 0);
  });

  it('falls back to a hidden textarea when clipboard rejects', async () => {
    const doc = createFakeDocument();
    const ok = await copyText('Kq7@Xm3$Tn', {
      clipboard: { writeText: async () => Promise.reject(new Error('denied')) },
      document: doc
    });
    assert.equal(ok, true);
    assert.equal(doc.calls.exec, 1);
    assert.equal(doc.calls.selected, true);
    assert.equal(doc.calls.copiedValue, 'Kq7@Xm3$Tn');
    assert.equal(doc.children.length, 0, 'textarea is removed afterwards');
  });

  it('falls back when there is no clipboard API', async () => {
    const doc = createFakeDocument();
    assert.equal(await copyText('hi', { clipboard: undefined, document: doc }), true);
  });

  it('returns false when both ways fail', async () => {
    const rejecting = { writeText: async () => Promise.reject(new Error('denied')) };
    assert.equal(await copyText('hi', { clipboard: rejecting, document: createFakeDocument({ execResult: false }) }), false);

    const throwingDoc = createFakeDocument({ execThrows: true });
    assert.equal(await copyText('hi', { clipboard: rejecting, document: throwingDoc }), false);
    assert.equal(throwingDoc.children.length, 0);

    assert.equal(await copyText('hi', { clipboard: undefined, document: undefined }), false);
  });

  it('returns false for empty text', async () => {
    let called = false;
    const clipboard = { writeText: async () => (called = true) };
    assert.equal(await copyText('', { clipboard, document: createFakeDocument() }), false);
    assert.equal(await copyText(null, { clipboard, document: createFakeDocument() }), false);
    assert.equal(called, false);
  });
});
