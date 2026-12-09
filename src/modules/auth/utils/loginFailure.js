import { ROUTE_NAMES } from '../../../shared/constants/routes.js';
import { isAccountDisabledError } from '../../../shared/utils/accountBlock.js';

// Query values for /auth/login?error=… (LoginPage decides which message to show).
export const LOGIN_ERROR = Object.freeze({
  LIFF: 'liff'
});

// The backend answers a refused LINE login with HTTP 200 + { status: '403', message: <code> }.
// unwrapApiResponse() throws ApiResponseError(message, apiStatus) for it.
const MESSAGE_NOT_FRIEND = 'notFriend';

// Where to send the user when the LIFF login flow in the router guard throws.
// - accountDisabled: an admin blacklisted this member. They ARE friends, so the add-friend page would be
//   misleading; show the blocked page (authStore has already remembered the blocked state).
// - notFriend / any other 403: ask them to add the official account (previous behaviour).
// - anything else: generic LIFF login error.
export function resolveLoginFailureRoute(error) {
  if (isAccountDisabledError(error)) {
    return { name: ROUTE_NAMES.ACCOUNT_BLOCKED };
  }

  if (error?.apiStatus === '403' || error?.message === MESSAGE_NOT_FRIEND) {
    return { name: ROUTE_NAMES.LINE_ADD_FRIEND };
  }

  return { name: ROUTE_NAMES.LOGIN, query: { error: LOGIN_ERROR.LIFF } };
}
