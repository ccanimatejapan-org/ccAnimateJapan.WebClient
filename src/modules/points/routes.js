import { ROUTE_NAMES } from '@/shared/constants/routes';
import PointCardPage from './pages/PointCardPage.vue';

export default [
  {
    path: 'member/points',
    name: ROUTE_NAMES.MEMBER_POINTS,
    component: PointCardPage
  }
];
