import { ROUTE_NAMES } from '@/shared/constants/routes';
import FlowPracticePage from './pages/FlowPracticePage.vue';
import { isPracticeFlow } from './utils/practiceFlows';

// 情境練習（下單／使用優惠券／點數兌換）：全部是示範資料、不打 API，所以不用登入也能練
export default [
  {
    path: 'guide/practice/:flow',
    name: ROUTE_NAMES.GUIDE_PRACTICE,
    component: FlowPracticePage,
    beforeEnter: (to) => (isPracticeFlow(to.params.flow) ? true : { name: ROUTE_NAMES.USER_GUIDE })
  }
];
