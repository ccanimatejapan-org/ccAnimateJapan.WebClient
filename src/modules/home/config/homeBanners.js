import bannerInvite from '@/assets/images/banners/CC-Banner-Invite.png';
import bannerMain from '@/assets/images/banners/CC-Banner-Main.png';
import bannerNotice from '@/assets/images/banners/CC-Banner-Notice.png';
import bannerRule from '@/assets/images/banners/CC-Banner-Rule.png';

// 首頁主視覺輪播設定（圖片由營運提供，純展示、不可點擊）。
// 用法：把實際圖片放到 src/assets/images/banners/，在這裡 import 後填入 image。
// 每筆欄位：
//   image  — 圖片（import 後的 URL）
//   altKey — 替代文字的語系 key（zh-TW.json／en.json 的 home.bannerAlt.*）。
//            圖上有說明文字時，替代文字要把那些文字完整寫出來（讀屏軟體只念得到這段）；換圖時記得一起改。
// 空陣列時，首頁的 Banner 輪播區會自動隱藏。
export const homeBanners = [
  { image: bannerMain, altKey: 'home.bannerAlt.main' },
  { image: bannerNotice, altKey: 'home.bannerAlt.notice' },
  { image: bannerRule, altKey: 'home.bannerAlt.rule' },
  { image: bannerInvite, altKey: 'home.bannerAlt.invite' }
];
