// 「操作教學」重播按鈕的圖示（圓圈問號），TourButton 與使用說明頁的教學清單共用
export const TOUR_ICON = 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0';

// 導覽進行中加在 <html> 上的 class：shared/styles/tour.scss 用它停掉頁面動畫，v-focus-band 用它暫停「捲到中間就亮起來」
export const TOUR_ACTIVE_CLASS = 'page-tour-active';

// 網址帶 ?tour=1 進頁面：不管看過沒，資料載完就重播該頁導覽（使用說明頁「功能操作教學」清單用），播了就把參數拿掉
export const TOUR_REPLAY_QUERY = 'tour';

// 模擬練習用的示範商品圖（禮物盒＋DEMO 字樣）：導覽和情境練習的假資料都用它，不打後端、不放真的商品圖。
const DEMO_IMAGE_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">',
  '<rect width="400" height="400" fill="#f3e5c0"/>',
  '<circle cx="200" cy="190" r="122" fill="#fff4e8"/>',
  '<rect x="128" y="152" width="144" height="118" rx="14" fill="#e09a6c"/>',
  '<rect x="116" y="128" width="168" height="42" rx="10" fill="#d0784a"/>',
  '<rect x="188" y="128" width="24" height="142" fill="#ebcf8c"/>',
  '<path d="M200 128c-18-34-58-34-50-8 6 16 32 12 50 8Zm0 0c18-34 58-34 50-8-6 16-32 12-50 8Z" fill="#ebcf8c"/>',
  '<text x="200" y="338" text-anchor="middle" font-family="sans-serif" font-size="30" font-weight="700" fill="#80551b">DEMO</text>',
  '</svg>'
].join('');

export const TOUR_DEMO_IMAGE = `data:image/svg+xml,${encodeURIComponent(DEMO_IMAGE_SVG)}`;
