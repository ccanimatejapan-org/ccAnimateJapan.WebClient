import { ROUTE_NAMES } from '@/shared/constants/routes';
import LoginPage from './pages/LoginPage.vue';
import LineCallbackPage from './pages/LineCallbackPage.vue';
import AddFriendPage from './pages/AddFriendPage.vue';
import BlockedPage from './pages/BlockedPage.vue';

export default [
  {
    path: '',
    redirect: { name: ROUTE_NAMES.LOGIN }
  },
  {
    path: 'login',
    name: ROUTE_NAMES.LOGIN,
    component: LoginPage
  },
  {
    path: 'line/callback',
    name: ROUTE_NAMES.LINE_CALLBACK,
    component: LineCallbackPage
  },
  {
    path: 'add-friend',
    name: ROUTE_NAMES.LINE_ADD_FRIEND,
    component: AddFriendPage
  },
  {
    // 黑名單頁：router guard 會把被拉黑的訪客固定在這裡（見 shared/utils/accountBlock.js）。
    path: 'blocked',
    name: ROUTE_NAMES.ACCOUNT_BLOCKED,
    component: BlockedPage
  }
];
