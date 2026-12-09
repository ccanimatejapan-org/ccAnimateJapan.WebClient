import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE_NAMES } from '../constants/routes.js';
import { ApiResponseError } from '../api/apiResponse.js';
import {
  ACCOUNT_CHECK,
  classifyAccountCheckError,
  isAccountDisabledError,
  resolveBlockedNavigation
} from './accountBlock.js';

// The two shapes the backend uses for a blacklisted member:
// - LINE login: HTTP 200 + { status: '403', message: 'accountDisabled' } -> unwrapApiResponse throws ApiResponseError
// - any [Authorize] endpoint with a still-valid token: HTTP 403 + the same body -> axios error
const loginRefusal = () => new ApiResponseError('accountDisabled', '403');
const guardRefusal = () =>
  Object.assign(new Error('Request failed with status code 403'), {
    response: { status: 403, data: { status: '403', message: 'accountDisabled' } }
  });
const httpError = (status, data = undefined) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });

test('recognises the login refusal and the JWT-guard refusal as a blacklisted account', () => {
  assert.equal(isAccountDisabledError(loginRefusal()), true);
  assert.equal(isAccountDisabledError(guardRefusal()), true);
});

test('other failures are not treated as a blacklisted account', () => {
  assert.equal(isAccountDisabledError(new ApiResponseError('notFriend', '403')), false);
  assert.equal(isAccountDisabledError(httpError(403, { status: '403', message: 'Forbidden' })), false);
  assert.equal(isAccountDisabledError(httpError(401)), false);
  assert.equal(isAccountDisabledError(new Error('Network Error')), false);
  assert.equal(isAccountDisabledError(undefined), false);
  assert.equal(isAccountDisabledError(null), false);
});

test('session check: blacklisted, signed out, or unknown (never blocks on a transient failure)', () => {
  assert.equal(classifyAccountCheckError(guardRefusal()), ACCOUNT_CHECK.BLOCKED);
  assert.equal(classifyAccountCheckError(httpError(401)), ACCOUNT_CHECK.SIGNED_OUT);
  assert.equal(classifyAccountCheckError(httpError(500)), ACCOUNT_CHECK.UNKNOWN);
  assert.equal(classifyAccountCheckError(new Error('timeout of 15000ms exceeded')), ACCOUNT_CHECK.UNKNOWN);
});

test('a blocked visitor is sent to the blocked page from every route, public pages included', () => {
  for (const toName of [
    ROUTE_NAMES.HOME,
    ROUTE_NAMES.CART,
    ROUTE_NAMES.CHECKOUT,
    ROUTE_NAMES.LOGIN,
    ROUTE_NAMES.PRIVACY_POLICY,
    ROUTE_NAMES.PURCHASE_NOTICE,
    ROUTE_NAMES.TERMS,
    ROUTE_NAMES.USER_GUIDE,
    undefined
  ]) {
    assert.deepEqual(resolveBlockedNavigation({ isBlocked: true, toName }), { name: ROUTE_NAMES.ACCOUNT_BLOCKED });
  }
});

test('a blocked visitor may stay on the blocked page', () => {
  assert.equal(resolveBlockedNavigation({ isBlocked: true, toName: ROUTE_NAMES.ACCOUNT_BLOCKED }), true);
});

test('a visitor who is not blocked cannot sit on the blocked page and goes home instead', () => {
  assert.deepEqual(resolveBlockedNavigation({ isBlocked: false, toName: ROUTE_NAMES.ACCOUNT_BLOCKED }), {
    name: ROUTE_NAMES.HOME
  });
});

test('a visitor who is not blocked continues with the normal flow everywhere else', () => {
  assert.equal(resolveBlockedNavigation({ isBlocked: false, toName: ROUTE_NAMES.HOME }), null);
  assert.equal(resolveBlockedNavigation({ isBlocked: false, toName: ROUTE_NAMES.PRIVACY_POLICY }), null);
});

test('the blocked page has its own route name', () => {
  assert.equal(ROUTE_NAMES.ACCOUNT_BLOCKED, 'account-blocked');
});
