import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hasPendingLiffState, isOfficialAccountEntry } from './entrySource.js';

describe('isOfficialAccountEntry', () => {
  it('detects from=oa on the real URL', () => {
    assert.equal(isOfficialAccountEntry({ from: 'oa' }), true);
    assert.equal(isOfficialAccountEntry({ from: ['oa', 'x'] }), true);
  });

  it('detects from=oa inside liff.state', () => {
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?from=oa' }), true);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '?from=oa' }), true);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?report=bank&from=oa#bank' }), true);
  });

  it('decodes a still-encoded liff.state', () => {
    assert.equal(isOfficialAccountEntry({ 'liff.state': '%2Forders%2F1%3Ffrom%3Doa' }), true);
  });

  it('returns false for other entries', () => {
    assert.equal(isOfficialAccountEntry({}), false);
    assert.equal(isOfficialAccountEntry({ from: 'friend' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '/orders/1?from=other' }), false);
    assert.equal(isOfficialAccountEntry({ 'liff.state': '%E0%A4%A' }), false);
    assert.equal(isOfficialAccountEntry(null), false);
    assert.equal(isOfficialAccountEntry(), false);
  });
});

describe('hasPendingLiffState', () => {
  it('is true only when liff.state has a value', () => {
    assert.equal(hasPendingLiffState({ 'liff.state': '/orders/1' }), true);
    assert.equal(hasPendingLiffState({ 'liff.state': '' }), false);
    assert.equal(hasPendingLiffState({ from: 'oa' }), false);
    assert.equal(hasPendingLiffState(undefined), false);
  });
});
