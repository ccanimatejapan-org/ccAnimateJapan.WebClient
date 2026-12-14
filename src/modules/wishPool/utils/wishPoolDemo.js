// 許願池導覽（模擬練習）用的示範願望：一張自己按過愛心、還沒回覆，一張已開團。
// id 用負數；圖片用共用的示範圖（shared/constants/tour.js 的 TOUR_DEMO_IMAGE，由呼叫端傳進來）；文字在語系檔 tour.demo.wish.*。

const DAY_MS = 86400000;

export function buildDemoWishes(t, imageUrl, now = new Date()) {
  const daysAgo = (days) => new Date(now.getTime() - days * DAY_MS).toISOString();
  return [
    {
      id: -1,
      productImageUrl: imageUrl,
      animateTypeName: t('tour.demo.wish.animateType'),
      groupBuyDecision: 'Pending',
      activityName: t('tour.demo.wish.pending'),
      productUrl: '',
      createdAt: daysAgo(1),
      hasReacted: true,
      reactionCount: 12,
      canReact: true
    },
    {
      id: -2,
      productImageUrl: imageUrl,
      animateTypeName: t('tour.demo.wish.animateType2'),
      groupBuyDecision: 'Opened',
      activityName: t('tour.demo.wish.opened'),
      productUrl: '',
      createdAt: daysAgo(9),
      hasReacted: false,
      reactionCount: 36,
      canReact: true
    }
  ];
}
