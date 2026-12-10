import { ROUTE_NAMES } from '@/shared/constants/routes';
import MemberCouponsPage from './pages/MemberCouponsPage.vue';

export default [
  {
    path: 'member/coupons',
    name: ROUTE_NAMES.MEMBER_COUPONS,
    component: MemberCouponsPage
  }
];
