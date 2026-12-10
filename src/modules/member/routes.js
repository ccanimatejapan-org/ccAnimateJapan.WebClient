import { ROUTE_NAMES } from '@/shared/constants/routes';
import MemberCenterPage from './pages/MemberCenterPage.vue';
import MemberHomePage from './pages/MemberHomePage.vue';
import MemberInvitePage from './pages/MemberInvitePage.vue';

export default [
  {
    path: 'member',
    name: ROUTE_NAMES.MEMBER_CENTER,
    component: MemberHomePage
  },
  {
    path: 'member/profile',
    name: ROUTE_NAMES.MEMBER_PROFILE,
    component: MemberCenterPage
  },
  {
    path: 'member/addresses',
    name: ROUTE_NAMES.MEMBER_ADDRESS_BOOK,
    component: MemberCenterPage
  },
  {
    path: 'member/invite',
    name: ROUTE_NAMES.MEMBER_INVITE,
    component: MemberInvitePage
  }
];
