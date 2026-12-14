import { ORDER_STATUS } from '../../../shared/constants/orderStatus.js';

// 我的訂單導覽（模擬練習）用的示範訂單：一張剛下單（用了優惠券）、一張等匯款回報。
// id 用負數（導覽中亮起來的地方不能點，不會真的連到訂單詳情）；活動與券名在語系檔 tour.demo.*。

const DAY_MS = 86400000;

export function buildDemoOrders(t, now = new Date()) {
  const daysFromNow = (days) => new Date(now.getTime() + days * DAY_MS).toISOString();
  return [
    {
      id: -1,
      orderNo: 'CC-DEMO-0002',
      orderStatus: ORDER_STATUS.CUSTOMER_ORDERED,
      activityName: t('tour.demo.activityName'),
      createdAt: daysFromNow(-1),
      activityIsPreOrder: true,
      officialShippingStartTime: daysFromNow(30),
      officialShippingEndTime: daysFromNow(45),
      grandTotal: 660,
      discountAmount: 100,
      couponName: t('tour.demo.coupons.welcome'),
      canReportBank: false
    },
    {
      id: -2,
      orderNo: 'CC-DEMO-0001',
      orderStatus: ORDER_STATUS.CONFIRMATION_SENT,
      activityName: t('tour.demo.activityName2'),
      createdAt: daysFromNow(-6),
      activityIsPreOrder: true,
      officialShippingStartTime: daysFromNow(20),
      officialShippingEndTime: daysFromNow(35),
      grandTotal: 1280,
      discountAmount: 0,
      couponName: null,
      canReportBank: true,
      paymentStatus: 'unpaid'
    }
  ];
}
