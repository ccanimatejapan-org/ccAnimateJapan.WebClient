import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRACTICE_ACTION,
  PRACTICE_FLOW_KEYS,
  PRACTICE_SCENE,
  clampStepIndex,
  getPracticeSteps,
  hasPassedAction,
  isPracticeFlow,
  nextIndexForAction
} from './practiceFlows.js';

const SCENES = new Set(Object.values(PRACTICE_SCENE));
const ACTIONS = new Set(Object.values(PRACTICE_ACTION));

describe('practiceFlows', () => {
  it('has the three practice flows', () => {
    assert.deepEqual([...PRACTICE_FLOW_KEYS], ['order', 'coupon', 'redeem']);
  });

  it('isPracticeFlow only accepts known keys', () => {
    assert.equal(isPracticeFlow('order'), true);
    assert.equal(isPracticeFlow('redeem'), true);
    assert.equal(isPracticeFlow('toString'), false);
    assert.equal(isPracticeFlow('unknown'), false);
    assert.equal(isPracticeFlow(undefined), false);
    assert.equal(isPracticeFlow(['order']), false);
  });

  it('getPracticeSteps returns [] for an unknown flow', () => {
    assert.deepEqual(getPracticeSteps('nope'), []);
  });

  for (const key of PRACTICE_FLOW_KEYS) {
    it(`${key}: steps are well formed`, () => {
      const steps = getPracticeSteps(key);
      assert.ok(steps.length > 2);
      const keys = new Set();
      for (const step of steps) {
        assert.ok(step.key && !keys.has(step.key), `duplicate or empty key ${step.key}`);
        keys.add(step.key);
        assert.ok(SCENES.has(step.scene), `unknown scene ${step.scene}`);
        assert.equal(typeof step.target, 'string');
        assert.ok(step.target.includes('data-practice'), `target ${step.target}`);
        if (step.action) assert.ok(ACTIONS.has(step.action), `unknown action ${step.action}`);
        assert.ok(!(step.action && step.interactive), 'a step is either an action or interactive');
      }
      // 第一步指向「這是練習」提示條；最後一步不能是要按按鈕的（沒有下一步可去）
      assert.equal(steps[0].target, '[data-practice="banner"]');
      assert.equal(steps.at(-1).action, undefined);
    });
  }

  it('hasPassedAction compares with the action step index', () => {
    const steps = getPracticeSteps('order');
    const confirmIndex = steps.findIndex((step) => step.action === PRACTICE_ACTION.CONFIRM_ADD);
    assert.equal(hasPassedAction(steps, confirmIndex, PRACTICE_ACTION.CONFIRM_ADD), false);
    assert.equal(hasPassedAction(steps, confirmIndex + 1, PRACTICE_ACTION.CONFIRM_ADD), true);
  });

  it('hasPassedAction returns the fallback when the flow has no such action', () => {
    const steps = getPracticeSteps('coupon');
    assert.equal(hasPassedAction(steps, 0, PRACTICE_ACTION.SELECT_ACTIVITY, true), true);
    assert.equal(hasPassedAction(steps, 0, PRACTICE_ACTION.SELECT_ACTIVITY), false);
  });

  it('clampStepIndex keeps the index inside the flow', () => {
    const steps = getPracticeSteps('redeem');
    assert.equal(clampStepIndex(steps, -3), 0);
    assert.equal(clampStepIndex(steps, 99), steps.length - 1);
    assert.equal(clampStepIndex(steps, 2), 2);
    assert.equal(clampStepIndex(steps, 1.5), 0);
    assert.equal(clampStepIndex([], 4), 0);
  });

  describe('nextIndexForAction', () => {
    const steps = getPracticeSteps('order');
    const addIndex = steps.findIndex((step) => step.action === PRACTICE_ACTION.OPEN_ADD);

    it('moves past the matching action step', () => {
      assert.equal(nextIndexForAction(steps, addIndex, PRACTICE_ACTION.OPEN_ADD), addIndex + 1);
    });

    it('looks ahead from an earlier non-action step', () => {
      assert.equal(nextIndexForAction(steps, 0, PRACTICE_ACTION.OPEN_ADD), addIndex + 1);
    });

    it('ignores actions that are not the next one to do', () => {
      assert.equal(nextIndexForAction(steps, 0, PRACTICE_ACTION.SUBMIT_ORDER), null);
      assert.equal(nextIndexForAction(steps, addIndex + 1, PRACTICE_ACTION.OPEN_ADD), null);
    });

    it('returns null for bad input', () => {
      assert.equal(nextIndexForAction(null, 0, PRACTICE_ACTION.OPEN_ADD), null);
      assert.equal(nextIndexForAction(steps, 0, ''), null);
    });
  });
});
