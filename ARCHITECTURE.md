# ccAnimateJapan.WebClient Architecture

> **狀態碼 / 開團**：狀態值權威在後端 [`../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md)、運作見 [`GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)；本 repo 的狀態鏡像檔清單見 [`CLAUDE.md`](CLAUDE.md) 的「狀態碼 / 開團」段。

本文件說明 `ccAnimateJapan.WebClient` 目前前台商城的架構、資料夾責任、資料流與開發規則。此專案是 ccAnimateJapan 面向一般使用者的 Web 前台，主要使用情境是手機瀏覽器、LINE 官方帳號與 LIFF WebView。

資料一律從正式後端 `ccAnimateJapan.WebAPI` 取得（活動／商品／購物車／訂單／作品），**前端已移除所有 mock／假資料切換**，永遠打真 API。進站需 **LINE LIFF 登入＋加官方好友**；本地開發可設 `VITE_DEV_AUTO_LOGIN=true` 改走後端 `POST /auth/dev-login` 快速登入。購物流程如下：

```text
首頁（活動／熱門／依作品逛）
  -> 活動商品列表
  -> 加入購物車
  -> 購物車 -> 勾選要結帳的活動 -> 前往結帳（選物流方式 / 收件地址）
  -> 我的訂單列表 / 訂單詳情
```

購物車以**活動為單位勾選**要結帳的活動（預設全部不勾，有「全選」按鈕；後端標示已結束的活動不能勾），按「前往結帳」進入獨立結帳流程 `modules/checkout`（`/checkout?activities=8,15`）：選物流方式 → 依物流方式的 `addressKind` 選/填收件地址（免地址型態則略過）→ 送出建立訂單（打後端 `POST /orders`，只送勾選活動的購物車項目；後端只刪除成功建單的項目並寫入收件快照，沒勾的活動留在購物車）後導向訂單列表。舊的活動訂購表單模組 `modules/order-form` 已**完全移除**，所有活動訂購統一走購物車流程。

## 技術棧

- Vue 3：元件與頁面開發，採 Composition API。
- Vite：本機開發伺服器、建置與預覽。
- Vue Router：前台頁面路由與 layout 分組。
- Pinia：跨元件狀態管理。
- vue-i18n：繁中與英文語系資源。
- Axios：HTTP client 與 API 呼叫。
- `@line/liff`：LINE LIFF SDK，提供 LINE app 內／外的登入與好友檢查。
- `driver.js`：頁面導覽教學（首頁、購物車、訂單、許願池、優惠券、集點卡、邀請好友第一次進來的逐步說明，除首頁外都用示範資料模擬；使用指南頁可一鍵重播）與情境練習（`modules/tutorial`：如何下單／使用優惠券／點數兌換），共用設定在 `shared/composables/appTour.js`，單頁導覽封裝在 `usePageTour.js`。
- SCSS / Sass：全域樣式、layout 樣式、模組樣式與元件樣式。
- npm：套件管理與 script 執行。
- Vercel rewrite：讓 SPA 重新整理任何路由時都回到 `index.html`。

## 啟動流程

前端入口由 `index.html` 指向 `src/app/main.js`，再掛載到 `#app`。

```text
index.html
  -> src/app/main.js
    -> 建立 Vue app
    -> 註冊 Pinia
    -> 註冊 Vue Router
    -> 註冊 vue-i18n
    -> 載入全域 SCSS 與 shared SCSS
    -> mount 到 #app
```

主要入口檔責任：

- `src/app/main.js`：建立 Vue app，註冊 `pinia`、`router`、`i18n`，並載入 `src/styles/index.scss` 與 `src/shared/styles/index.scss`。
- `src/app/App.vue`：根元件，只保留全站 `RouterView` 與全站 toast 容器 `AppToast`。
- `src/app/router.js`：重新匯出 `src/router/index.js` 的 router，讓 app 入口維持簡潔。
- `src/app/pinia.js`：建立並匯出 Pinia instance。
- `src/app/i18n.js`：建立 vue-i18n instance，預設語系為 `zh-TW`，fallback 為 `en`。

## 根目錄

```text
ccAnimateJapan.WebClient/
├─ src/                 主要前端原始碼
├─ dist/                Vite build 產物，本機建置後產生
├─ node_modules/        npm 相依套件，本機安裝後產生
├─ index.html           Vite SPA HTML 入口（含瀏覽器分頁圖示 favicon）
├─ package.json         npm scripts 與 dependencies
├─ package-lock.json    npm lockfile
├─ vite.config.js       Vite、Vue plugin、dev proxy、alias 設定
├─ jsconfig.json        JavaScript tooling 與 @ alias 設定
├─ vercel.json          Vercel SPA rewrite 設定
├─ README.md            專案簡介與文件入口
└─ ARCHITECTURE.md      本架構文件
```

根目錄重點：

- `dist/` 與 `node_modules/` 是產生物，不應手動維護，也不應作為架構邏輯來源。
- `vite.config.js` 設定 `@` 指向 `src`，並把本機 `/api` proxy 到 `VITE_API_PROXY_TARGET`，預設為 `http://localhost:5222`。
- `vercel.json` 將所有路徑 rewrite 到 `/index.html`，支援 Vue Router history mode 的前端路由。
- `index.html` 以 `<link rel="icon" type="image/jpeg" href="/src/assets/logo/brand-logo.jpg" />` 把品牌 logo 當作瀏覽器分頁圖示（favicon）。圖檔直接引用 `src/assets/logo/brand-logo.jpg`（與版面的 logo 同一張），由 Vite 處理：dev 時由 dev server 直接提供、build 時隨資源雜湊輸出；換 favicon 只要換這張圖（或改這個 `href`）。
- `jsconfig.json` 讓編輯器理解 `@/* -> src/*`，與 Vite alias 保持一致。

## src 目錄總覽

```text
src/
├─ app/        應用程式入口與 plugin 初始化
├─ assets/     靜態資源預留位置
├─ layouts/    頁面外框與 layout 專用樣式
├─ locales/    多語系 JSON
├─ modules/    依業務領域切分的功能模組
├─ router/     Vue Router 組裝與 layout 分組
├─ shared/     跨模組共用的 API、元件、工具、常數、store
└─ styles/     全域 SCSS foundation
```

架構核心原則：

- `app/` 負責初始化，不放業務邏輯。
- `router/` 負責組裝路由，不直接處理畫面資料。
- `layouts/` 負責頁面外框，不承擔特定業務流程。
- `modules/` 以業務領域為界線，每個模組管理自己的頁面、元件、API、store、樣式與路由。
- `shared/` 放真正跨模組共用的能力，不能依賴任何特定 module。
- `styles/` 放全域樣式基礎，不放單一頁面或單一元件的樣式。

## 現行頁面流程

正式商城目前流程：

```text
/                             首頁（輪播、分類、熱門活動、依作品逛、進行中活動、指南）
/activities/:activityId/products
                              活動商品列表，一行兩筆商品的手機版 grid
/activities                   活動列表（支援 `?q=` 關鍵字與 `?availability=inStock` 深連結）
/works                        作品列表（依作品逛）
/works/:animateTypeId         特定作品底下的活動列表
/cart                         購物車，以活動為單位勾選要結帳的活動，可修改數量、刪除商品
/checkout?activities=8,15     結帳頁，只處理網址帶的活動（重新整理不會遺失選擇）
/orders                       我的訂單列表（支援 `?stage=` 深連結指定階段）
  /orders/:id                   訂單詳情簡版
  /wish-pool                    許願池（需 LINE 登入與加官方好友）
/guide                        使用指南（公開頁；上方有「情境練習」與「功能操作教學」清單）
/guide/practice/:flow         情境練習（order / coupon / redeem，公開頁，全部示範資料、不打 API）
/member                       會員中心首頁（訂單階段捷徑、個人資料、地址、指南入口）
/auth/login                   LINE 登入導向頁（LIFF 未配置時的降級頁）
/auth/line/callback           LINE callback 防呆頁（LIFF 流程不走 OAuth callback）
/auth/add-friend              非官方帳號好友時的加好友頁
/auth/blocked                 黑名單頁（會員被後台加入黑名單時，所有路由都固定導到這裡）
```

> Route guard（`src/router/index.js` 的 `router.beforeEach`）：**黑名單最優先**——localStorage `ccAnimateJapan.auth.blocked` 為 true 時不論去哪（含公開說明頁）都導 `/auth/blocked`，沒被標記的人進 `/auth/blocked` 會被導回首頁。其次，未登入（localStorage `ccAnimateJapan.auth` 無 `accessToken`）一律導 `/auth/login`；登入相關路由（login / line-callback / add-friend）放行。已設 `VITE_LIFF_ID` 時會在 guard 內啟動 LIFF 登入流程（需加官方好友才進站）；本地若 `import.meta.env.DEV && VITE_DEV_AUTO_LOGIN=true` 則改打後端 `POST /auth/dev-login` 快速登入。

目前特別沒有：

- 有獨立 `/checkout` route（`modules/checkout`）；沿用 `DefaultLayout`，沒有獨立 `CheckoutLayout`。
- 沒有舊的 `order-form` 流程（`/activity/:activityId` 已移除）。
- 沒有商品詳情 route；`/products` 會 redirect 回首頁。
- 購物車可跨活動加入商品；結帳時依活動拆單，一個活動一張訂單（採部分成功）。
- 只能以活動為單位勾選結帳，不能只勾單一商品（之後的優惠券也是一個活動一張）。

## app/

```text
src/app/
├─ App.vue
├─ i18n.js
├─ main.js
├─ pinia.js
└─ router.js
```

資料夾功能：

- `App.vue`：最上層根元件。它渲染目前路由對應的 layout/page，並放置全站 `AppToast`。
- `main.js`：唯一的前端啟動點。所有全域 plugin、全域樣式都在此註冊。
- `pinia.js`：建立 Pinia instance。
- `router.js`：app 層的 router facade，目前只重新匯出 `@/router`。
- `i18n.js`：集中設定 locale、fallbackLocale 與 message bundle。

放置規則：

- 可以放 app 啟動必備的初始化設定。
- 不放頁面、API 呼叫、業務 store、業務元件。
- 若某段程式只服務單一功能模組，應放回該 module。

## assets/

```text
src/assets/
├─ icons/
├─ images/
└─ logo/
```

資料夾功能：

- `icons/`：放專案自有 icon 檔，例如 SVG、PNG icon。
- `images/`：放產品以外的前端靜態圖片，例如 banner、視覺素材、預設空狀態圖片。`images/points/cc-stamp.png` 是集點卡蓋好格子的印章圖（`StampGrid` 用；圖本身是 #ec6014，`StampGrid` 用 `filter: saturate(0.7)` 降彩度配合 `$color-stamp`）。
- `logo/`：放品牌 logo、商標相關圖檔。`brand-logo.jpg` 同時用於頁首／登入頁品牌區，以及 `index.html` 的 favicon。

放置規則：

- 由 API 回傳的圖片 URL 不放在 `assets/`。
- 大型使用者上傳檔案不應放入前端 repo。

## layouts/

```text
src/layouts/
├─ AuthLayout.vue
├─ DefaultLayout.vue
└─ styles/
   ├─ auth-layout.scss
   └─ default-layout.scss
```

資料夾功能：

- `DefaultLayout.vue`：正式商城一般頁面外框。包含 mobile-first 單行 sticky header（上緣一條印章橘細帶、桌面版目前頁面的導覽底下一條橘線）、品牌 logo 與品牌名稱「CC日本動漫代購」、導覽、購物車 icon（標準購物車圖示，`NAV_ICONS.cart`，手機選單的「購物車」項目共用同一個 icon）與數量 badge、手機版漢堡選單（`useMobileMenu`）、`RouterView` 與 footer（上緣一條印章橘虛線，像收據撕線）。頁首右側的語言切換按鈕（`LanguageSwitcher`）由 `SHOW_LANGUAGE_SWITCHER` 旗標控制，**目前隱藏**，見下方「styles/」的說明。
- `AuthLayout.vue`：登入與相關頁面的簡化 layout，頁首為品牌 logo 與品牌名稱；語言切換按鈕同樣受 `SHOW_LANGUAGE_SWITCHER` 控制（目前隱藏）。
- `styles/default-layout.scss`：一般頁面外框與 header 樣式。
- `styles/auth-layout.scss`：登入頁外框樣式。

放置規則：

- layout 可以引用 shared constants、shared components，以及必要的跨頁狀態，例如 `cartStore.totalQuantity`。
- layout 不應直接呼叫業務 API。
- layout 不應塞入單一頁面的主要內容；主要內容應由 route page 提供。

## locales/

```text
src/locales/
├─ en.json
└─ zh-TW.json
```

資料夾功能：

- `zh-TW.json`：繁體中文翻譯 key（預設語系）。
- `en.json`：英文翻譯 key，作為 fallback locale。

使用方式：

- 在 Vue 元件中透過 `useI18n()` 取得 `t()`。
- 翻譯 key 應依功能命名，例如 `nav.products`、`work.listTitle`、`home.popular.title`、`order.status.customerPaid`。
- 新增畫面文字時，要同步補齊 `zh-TW.json` 與 `en.json`。

## router/

```text
src/router/
└─ index.js
```

資料夾功能：

- 建立 `createRouter` 與 `createWebHistory`。
- 匯入 `DefaultLayout` 與 `AuthLayout`。
- 匯入各 module 的 `routes.js`，再依 layout 分組。
- 設定萬用路由 `/:pathMatch(.*)*`，未知路徑導回首頁。
- 設定 `scrollBehavior()`，換頁時回到頁面頂端；若有 hash 會平滑捲動到目標區塊。
- `router.beforeEach` 守衛集中整個登入流程：已有 session 放行（並在背景節流刷新 LINE profile）；本地 dev-login 分支（`import.meta.env.DEV && VITE_DEV_AUTO_LOGIN`）；否則走 LIFF 流程（`ensureLiffReady` → `isLoggedIn` → `getFriendFlag` → `signInWithLiff`），未配置 `VITE_LIFF_ID` 時降級到 `/auth/login`。

目前路由分組：

```text
/                              -> DefaultLayout
  /                            -> home
  /activities/:activityId/products
                               -> activity products
  /products                    -> redirect home
  /works                       -> work list（依作品逛）
  /works/:animateTypeId        -> work activities（特定作品的活動）
  /cart                        -> cart
  /orders                      -> order list
  /orders/:id                  -> order detail
  /member                      -> member center home（ROUTE_NAMES.MEMBER_CENTER）
  /member/profile              -> member profile
  /member/addresses            -> member address book
  /member/coupons              -> my coupons（ROUTE_NAMES.MEMBER_COUPONS，modules/coupon）
  /member/points               -> stamp card（ROUTE_NAMES.MEMBER_POINTS，modules/points）
  /member/invite               -> invite friends（ROUTE_NAMES.MEMBER_INVITE，1D 邀請碼）
  /wish-pool                   -> wish pool（需 LINE 登入與加官方好友）

/auth                          -> AuthLayout
  /auth/login
  /auth/line/callback
  /auth/add-friend
  /auth/blocked
```

路由命名：

- route name 統一放在 `src/shared/constants/routes.js` 的 `ROUTE_NAMES`。
- module 的 `routes.js` 只引用 `ROUTE_NAMES`，不要手寫散落的 route name 字串。
- 新增路由時，先補 route name，再補 module route，最後確認 `src/router/index.js` 是否需要加入對應 layout group。

## styles/

```text
src/styles/
├─ index.scss
├─ mixins.scss
├─ reset.scss
├─ utilities.scss
└─ variables.scss
```

資料夾功能：

- `reset.scss`：瀏覽器預設樣式重置。
- `variables.scss`：全域設計 token，例如顏色、間距、陰影、字體或斷點。
- `mixins.scss`：共用的樣式 mixin（見下方「全站統一規則」）。只產生 CSS，沒有全域 `additionalData`，要用的檔案自己 `@use '@/styles/mixins' as *;`（和 `variables` 一樣）。
- `utilities.scss`：可跨頁面使用的 utility class。
- `index.scss`：全域樣式入口，集中引入 reset、variables、utilities，並定義基本元素樣式。

視覺設計依 `mobile-ui-preview/DESIGN-PLAN.md`（V1.2）：

- token：`$color-paper`、`$color-yellow`（主要 CTA，低彩度黃 #ebcf8c；按鈕一律用黃，不改成橘）、`$color-yellow-deep`（黃色按鈕滑過／按下、黃色漸層深端）、`$color-danger`、`$radius-card/control/sheet`、`$shadow-card`、`$content-max`、`$font-sans`、`$font-number`。
- 共用 utility：`.page-head`、`.section-head`、`.panel`、`.text-link`、`.search-field`、`.ui-chips`／`.ui-chip`（`aria-selected`／`aria-pressed` 表示選取，`--wrap` 換行）、`.notice`（`--green`／`--rose`）、`.work-tiles`、`.card-grid`。
- 按鈕變體：`--primary`（黃）、`--dark`、`--secondary`、`--ghost`、`--line`。
- **CC 印章品牌點綴（2026-12）**：`$color-stamp`（#d0784a，低彩度橘；2026-12 從 #ec6014 調降，原本太顯色）只當裝飾色（卡片邊、票根、橘條、橘點、光暈），不拿來寫小字；放在橘底上的字（優惠券／邀請碼／兌換票根、會員中心訂單數字徽章）用深色 `$color-ink`，不用白字（低彩度橘配白字對比不夠）。**整體風格是低彩度的橘黃色系**：按鈕用低彩度黃，卡片邊和票根用低彩度橘，不要用更深的陶土色或高彩度的橘／黃。全站共用的點綴：`.eyebrow` 前一顆橘點、`.section-head h2` 與 `.panel__title` 前一小條橘（各頁不要再自己加 `::before`）、`AppEmpty` 圖示是橘色虛線圈（像還沒蓋章的格子）、頁首上緣一條橘→黃細帶、頁尾上緣一條橘色虛線。**印章圖 `cc-stamp.png` 只用在集點卡的 8 格（`StampGrid`）**，其他頁面不再貼印章圖當裝飾，只用顏色、虛線、半圓缺口這些元素維持同一套風格。需要「卡片感」的頁面（集點卡、邀請卡、會員卡）用同一套紙卡（`@include paper-card`）：底色 `$color-paper-warm` ＋點點紋、上緣 5px 印章橘（不貼印章圖）；票券類（優惠券、兌換、邀請獎勵、訂單卡撕線、購物車／結帳摘要的總計撕線）用半圓缺口，缺口填色要等於外層底色。可選項目（購物車勾選的活動、結帳的物流方式／地址／優惠券）選中時一律印章橘框＋淡橘底 `$color-stamp-soft`（`@include selected-option`）、`accent-color: $color-stamp`；金額重點（商品價、小計、應付）用 `$color-primary`。動畫都要有 `prefers-reduced-motion` 的關閉版本。
- **全站統一規則（2026-12）**：各頁不要再自己寫顏色或重做一次這些樣式，改用 token 與 `mixins.scss`：
  - 顏色 token：`$color-stamp-soft`（淡橘底）、`$color-stamp-ink`（橘底上的深色字）、`$color-stamp-icon`（圖示）、`$color-stamp-light`（#e09a6c，漸層亮端：頁首頂線、進度條）、`$color-paper-warm`（紙卡底）、`$color-notice-ink`（`.notice` 字色）、`$color-warn/success/danger-soft` ＋對應 `-ink`、`$color-neutral-soft`、`$color-focus`（`:focus-visible` 外框）、`$color-field-focus`（輸入框聚焦框線）。
  - 一般區塊＝白色 `.panel`，標題前一小條橘；紙卡（`paper-card`）只給身分類卡片（集點卡、會員卡、邀請碼、許願箋）；半圓缺口（`tear-notches-x` 上下兩端、`tear-notches-y` 左右兩端）只給票券和金額總計（優惠券、兌換、訂單卡、購物車／結帳摘要、訂單詳情的總計）。缺口用 `::before`／`::after`，同一個元素不能再用這兩個偽元素。
  - 選取狀態：chip、分頁頁碼用 `chip-active`；卡片式選項用 `selected-option`；下拉選單（`CustomSelect`、地址表單物流方式）選中的項目同樣淡橘底＋深橘字。
  - 狀態標籤：`status-pill(warn|success|danger|neutral)` 四種色調。訂單狀態的 `status-badge.scss`、許願池決議、訂單卡的匯款提示都用它。
  - 輸入框聚焦：一律 `@include field-focus`（黃色框線＋淡黃光暈），`.form-grid`、`CustomSelect`、數量控制、結帳欄位、加入購物車視窗、許願表單共用。
  - 圖示底色塊（首頁捷徑、會員中心、作品無圖時）用 `icon-tile`；成團進度條用 `progress-track`／`progress-fill`；小膠囊標籤（地址「預設」）用 `stamp-pill`；載入中骨架用 `skeleton-shimmer`。
  - 加了 `v-in-view` 的 `.section-head`（目前只有首頁）標題前的橘條會在捲進畫面時往上長出來；其他頁面不受影響。作品磚滑過（手機是捲到畫面中間，`v-focus-band` 的 `data-focus`）時底色變奶油 `$color-surface`（#f3eddf，不要外框、外圈 3px 淡橘光暈，和卡片同一套）、作品名稱變深橘棕、作品圖外圈亮起淡橘並微放大，按下微縮。
  - **手機互動（2026-12，全站）**：前台多數人用手機，手機沒有 hover，所以每個滑過效果都要有手機版：
    - 滑過樣式一律包在 `@media (hover: hover)`，另外給 `:active` 按下回饋（縮一下 `scale(.9～.98)`、底色變淡橘、箭頭右推）。`AppButton`／`.app-button`、`.ui-chip`、`.text-link`、Header 圖示鈕、手機選單、頁尾連結、分頁頁碼、輪播箭頭、數量 ＋／－、地址卡按鈕、商品圖放大鈕都有。
    - 卡片的「浮起來」用 `@include hover-or-focus-band { … }`：電腦是 `:hover`，手機是捲到畫面中間（元素要加 `v-focus-band`）。卡片亮起來時**顏色和造型一起變**：`@include card-glow`（底色變奶油 `$color-surface` #f3eddf、**不要外框**（框線和底色同色）、外圈一圈 3px 淡橘光暈、圓角由 `$radius-card` 16px 變 `$radius-card-raised` 22px、陰影加深），標題變深橘棕 `$color-stamp-ink`（各卡片自己寫）。活動卡、商品卡、許願卡用 `@include card-raised`（`card-glow` ＋上移 3px；許願卡左側圖片圓角要跟著變）；訂單卡只用 `card-glow`、上緣那條印章橘保留並變實心，不上浮（整張不能點）。卡片本體的 transition 用 `mixins.scss` 的 `$card-glow-transition`。首頁人氣／快結束輪播的軌道會切掉超出部分，所以軌道用 padding 留空間、負 margin 抵銷（`home-popular.scss`、`home-ending-soon.scss`），不然亮起來的卡片上緣會被切平。
    - 列表卡片捲進畫面淡入上浮：元素加 `v-in-view` 和全域 class `.reveal-up`（`utilities.scss`，每個只播一次）。`.card-grid`／`.work-tiles` 兩欄時右欄晚 80ms，其他列表自己設 `--reveal-delay`（訂單、許願池在 ≥700px 兩欄時右欄晚 80ms；優惠券前 6 張依序晚 60ms，切分頁會重播）。目前用在商品卡、訂單卡、許願卡、我的優惠券。
    - 可點的選項卡（結帳物流方式、地址、優惠券）用 `@include option-pressable`（滑過框變淡橘、按下縮一下＋淡橘底），選中規則裡加 `@include select-pop`（選到時彈一下；`@keyframes option-select-pop` 在 `shared/styles/index.scss`，全域）。
    - 換頁時 `<main>` 內容淡入上移 12px（`default-layout.scss` 的 `site-page-in`；首頁有自己的分段動畫所以排除）；手機選單打開時選項依序滑下（`--i` 由 `DefaultLayout` 帶入，每項晚 35ms）。
    - 數字從 0 跳上去用 `shared/composables/useCountUp.js`：首頁活動快報、會員中心的可用券數／點數、集點卡的點數（跳動中的數字不給報讀器唸，`aria-label` 用最終數字）。會員中心訂單分類的數字小圈進頁面時彈出來。
    - 每個動畫都有 `prefers-reduced-motion` 關閉版本；不加 fixed/sticky，觸控範圍至少 44px（商品圖放大鈕 34px，用隱形 `::after` 補到 44px）。
  - 空狀態＝`AppEmpty`（橘色虛線圈＋一句話）；金額一律 `$color-primary`。
  - 滑過效果放在 `@media (hover: hover)` 裡（觸控不會卡住），可點擊元件都要有 `:focus-visible` 外框（`$color-focus`）。
- Header、手機選單與操作列皆在頁面流中，不使用 fixed/sticky，也不鎖 body 捲動；可點擊元件至少 44px、輸入框 16px 字級。
- `LanguageSwitcher`（`src/shared/components/LanguageSwitcher.vue`）為地球 icon 按鈕，點擊後開啟語系選擇 sheet（`AppModal` 手機為 bottom sheet、≥700px 置中）。**目前在畫面上隱藏**：`DefaultLayout.vue` 與 `AuthLayout.vue` 以 `v-if="SHOW_LANGUAGE_SWITCHER"` 讀取 `src/shared/constants/features.js` 的旗標，預設 `false`。元件、語系 store（`useLocale`／`appStore`）、i18n 切換邏輯與 `en`／`zh-TW` 語系檔都完整保留；要重新開啟只要把 `SHOW_LANGUAGE_SWITCHER` 改成 `true`（兩個 layout 同時恢復，不需改其他檔案）。隱藏期間新增畫面文字仍須同步補齊 `zh-TW.json` 與 `en.json`。

樣式分層：

1. 全域 foundation 放 `src/styles/`。
2. 共用元件樣式放 `src/shared/styles/` 或元件自己的 scoped style。
3. layout 外框樣式放 `src/layouts/styles/`。
4. module page/component 樣式放各 module 的 `styles/`。
5. 單一 `.vue` 元件需要非常局部的樣式時，可使用 `<style scoped lang="scss">` 再 `@use` 該模組樣式。

## shared/

```text
src/shared/
├─ api/
├─ components/
├─ composables/
├─ constants/
├─ directives/
├─ stores/
├─ styles/
└─ utils/
```

`shared` 是底層共用層，可以被任何 module 使用，但不能依賴 `src/modules/*`。

### shared/api/

```text
src/shared/api/
├─ apiResponse.js
├─ apiResponse.test.js
└─ httpClient.js
```

- `httpClient.js`：建立 Axios instance。預設 `baseURL` 為 `VITE_API_BASE_URL`（未設用 `/api`）；timeout 15 秒。**request interceptor** 會從 localStorage `ccAnimateJapan.auth` 取 `accessToken` 帶上 `Authorization: Bearer`；**response interceptor** 成功時回傳 `response.data`，遇 401（HTTP 狀態或 body `status` 皆然）會先嘗試靜默續期並重試，失敗才清掉 token 並導回登入頁（動態 import 避免與 authStore 形成循環相依；auth 端點本身帶 `skipAuthHandling`，不走此續期流程以免遞迴卡死）。
- `apiResponse.js`：提供 `unwrapApiResponse()` 與 `ApiResponseError`，處理後端包裝格式 `{ status, data, message }`；`status !== '200'` 時丟出帶 `apiStatus` 的 `ApiResponseError`（呼叫端／router 可依狀態碼分流，例如 403 → 加好友頁），成功時回傳 `data`。失敗回應的 `data`（後端 `errorData`，例如結帳 409 的 `{ reason, shortfall, minAmount }`）存在 `error.data`，沒有時為 `null`。
- `apiResponse.test.js`：API response helper 的測試。

> 已移除 mock 切換層：沒有 `mockMode.js`，各 API 檔直接呼叫 `httpClient`，不要再加回假資料分支。

### shared/components/

```text
src/shared/components/
├─ AppButton.vue
├─ AppCarousel.vue
├─ AppEmpty.vue
├─ AppLoading.vue
├─ AppModal.vue
├─ AppPrice.vue
├─ CustomSelect.vue
├─ AppToast.vue
├─ OfficialShippingCard.vue
└─ TourButton.vue
```

- `AppButton`：共用按鈕元件。
- `AppCarousel`：共用水平輪播／捲動容器，首頁多個區塊使用。
- `AppEmpty`：空狀態元件（圖示在印章橘虛線圈裡，略微傾斜）。
- `AppLoading`：載入狀態元件。
- `AppModal`：共用 modal 元件，目前被商品加入購物車 dialog 使用。標題前一小條印章橘（和 `.panel__title` 同款），關閉鈕滑過淡橘底、有 `:focus-visible` 外框。
- `AppPrice`：金額顯示元件。
- `CustomSelect`：下拉控制項 shared shell，提供 listbox/option、鍵盤導航與外部點擊關閉語義。觸發鈕聚焦／展開時用 `field-focus`，選中的選項淡橘底深橘字。
- `AppToast`：全站 toast 顯示容器，搭配 `shared/stores/uiStore.js`。
- `OfficialShippingCard`：統一顯示預購活動的官方出貨時程，支援完整與 compact 版型。
- `TourButton`：「操作教學」重播鈕（`ui-chip` + 圓圈問號圖示 + `tour.replay`），父層綁 `@click="tour.start()"`、用 class 決定位置；放在頁首時用 `.page-head__tour`（`utilities.scss`，靠左）。

### shared/composables/

```text
src/shared/composables/
├─ liffClient.js
├─ useConfirm.js
├─ useCountUp.js
├─ useLoading.js
├─ appTour.js
├─ pageTourState.js
├─ usePageTour.js
└─ usePagination.js
```

- `liffClient.js`：封裝 LINE LIFF SDK，供 router guard 與 auth store 使用：`isLiffConfigured()`（檢查 `VITE_LIFF_ID`）、`ensureLiffReady()`（幂等 `liff.init()`）、`isLoggedIn()`、`login(redirectUri)`（外部瀏覽器導向 LINE）、`getFriendFlag()`（官方帳號好友）、`getAccessToken()`、`buildLiffUrl(path)`（`https://liff.line.me/{LIFF ID}/{path}`，未設定回 `null`）。送訊息到官方帳號：`rememberEntrySource(query)`（進站帶 `from=oa` 就記在 sessionStorage）、`canMessageOfficialAccount()`、`sendToOfficialAccount(messages)`（規則見「LINE LIFF 登入流程」）。
- `useConfirm.js`：封裝確認對話框流程。
- `useCountUp.js`：`useCountUp(source, duration = 700)`，數字從 0 跳到目標值（回傳 ref）；目標值改變時重新從 0 跳。用 `utils/countUp.js` 配 `requestAnimationFrame`，減少動態效果、沒有 `requestAnimationFrame`、或目標值是 0／負數時直接顯示目標值。用在首頁活動快報、會員中心券數／點數、集點卡點數。
- `useLoading.js`：封裝 loading 狀態控制。
- `usePageTour.js`：頁面導覽教學（單頁版，用 `driver.js`）：畫面變暗、只亮出要介紹的元素，旁邊說明框一步步帶（下一步／上一步／略過／×）。`usePageTour({ id, version = 1, steps, doneText, practice = false })` 回傳 `{ start, autoStart, practicing }`：`autoStart()` 只在沒看過時播（頁面資料載完再呼叫，延遲 450ms 等進場動畫），`start()` 給「操作教學」按鈕（`TourButton`）無條件重播；開始播就記成看過（`utils/pageTour.js`）。網址帶 `?tour=1`（`constants/tour.js` 的 `TOUR_REPLAY_QUERY`，使用說明頁「功能操作教學」清單連過來的）時 `autoStart()` 不管看過沒都播，並先用 `router.replace` 把參數拿掉（其他 query 照留），重新整理不會再播。
  - **模擬練習（`practice: true`）**：導覽一律用示範資料，不用顧客目前的購物車、券、點數。開始時先把唯讀 ref `practicing` 設成 `true`、等畫面換成示範資料（`nextTick` + 一個 frame）再找元素，導覽結束（或離開頁面）設回 `false`。頁面在 top level 寫 `const practicing = tour.practicing`（ref 放在物件裡模板不會自動解開），練習中把資料來源換成各模組 `utils/*Demo.js` 的示範資料（id 用負數、文字在語系檔 `tour.demo.*`、圖片用 `TOUR_DEMO_IMAGE`），載入中／載入失敗畫面也要加 `&& !practicing`；練習中會送出的動作（結帳、複製、兌換）直接 return。因為不靠真的資料，購物車空的、資料載入失敗也照樣能播。說明框標題上會有「模擬練習・示範資料」小標（`tour.practice.badge`）。除首頁外都開了模擬練習。
  - `appTour.js`：`createAppTour({ t, steps, doneText, practice, onPopoverRender, onDestroyed, ...overrides })` 建 driver.js 實例的共用設定（說明框外觀 `app-tour`、進度文字、暗幕顏色、點暗處不關、亮起來的元素預設不能點、減少動態效果不做動畫、「略過」按鈕、練習小標），`usePageTour` 和情境練習頁（`modules/tutorial`）共用；另外匯出 `prefersReducedMotion()`、`nextFrame()`。`steps` 是函式，開始時才呼叫（用當下語系與資料），每步 `{ target?, title, description, side? }`：沒有 `target` 是置中說明；`target` 可給一組 selector，取第一個找得到且看得到的，全都找不到就跳過這一步。要指的元素加 `data-tour="..."`（例如 `DefaultLayout` 的 `header-cart`／`header-menu`／`header-nav`）。點暗處不關閉、導覽中亮起來的元素不能點（避免換頁）、離開頁面自動關閉、減少動態效果時不做動畫。**`title`／`description` 會被當 HTML 放進畫面，只能放語系檔文字**，不要放後端或使用者輸入的內容。文字在語系檔 `tour.*`，外觀在 `shared/styles/tour.scss`。目前用在首頁（`home`）、購物車（`cart`）、我的訂單（`orders`）、許願池（`wishPool`）、我的優惠券（`coupons`）、集點卡（`points`）、邀請好友（`invite`，後台關閉邀請時不播）；各頁頁首（購物車在工具列、首頁在最下方）有 `TourButton` 可重看，使用說明頁（`/guide`）的「功能操作教學」清單可一鍵帶到該頁重播。新增一頁導覽時：頁面加 `data-tour` 與 `usePageTour`、語系檔補 `tour.{id}.*`，再到 `modules/info/components/TourGuideList.vue` 加一筆、補 `tour.guide.items.{key}`。
  - **導覽進行中停掉頁面動畫**：`pageTourState.js` 的 `isPageTourActive`（唯讀 ref，不 import driver.js）在導覽開始／結束時切換，並在 `<html>` 加上 `page-tour-active`（`constants/tour.js` 的 `TOUR_ACTIVE_CLASS`）。`tour.scss` 據此把頁面所有動畫與轉場縮成 0.01ms、只跑一次（和 reduced-motion 同寫法；不用 `animation: none`，否則結束時進場動畫會重播），導覽說明框與暗幕除外；`v-focus-band` 不亮卡片且開始時熄掉已亮的。自己會處理暫停的區塊加 `data-tour-keep-motion` 排除，例如首頁 Banner：導覽中停自動換頁、計時條停住，結束後從剩下的時間接著跑。
- `usePagination.js`：封裝分頁狀態與計算。

### shared/directives/

```text
src/shared/directives/
├─ focusBand.js
├─ focusBand.test.js
├─ inView.js
└─ inView.test.js
```

- `inView.js`：`v-in-view`，元素第一次捲進畫面（IntersectionObserver，預設 threshold 0.2，可傳 `{ threshold }`）時加上 `data-inview` 屬性，只加一次就停止觀察。掛上時先加 `data-reveal`，CSS 只在 `[data-reveal]:not([data-inview])` 時藏起最終狀態，所以不支援 IntersectionObserver 或使用者開了「減少動態效果」時直接是最終畫面。沒有全域註冊，要用的元件在 `<script setup>` 裡 `import { vInView } from '@/shared/directives/inView'`。目前用在首頁：區段標題橘條、活動卡與作品磚捲進畫面時淡入上浮、成團進度條、「已成團」、人氣第 1 名獎盃、人氣輪播的「可以滑」提示；其他頁面搭配全域 `.reveal-up`：商品卡、訂單卡、許願卡、我的優惠券。
- `focusBand.js`：`v-focus-band`，手機上代替滑鼠 hover。元素進到畫面正中間那一條（`rootMargin: -40% 0px -40% 0px`，中間 20% 高）時加上 `data-focus`，離開就拿掉，CSS 用 `@media (hover: none)` 配 `[data-focus]` 套上和電腦版 hover 同一套樣式（捲到哪張，哪張就浮起來／亮起來）。有滑鼠的裝置、減少動態效果、或不支援 IntersectionObserver 時完全不做事；導覽教學進行中（`<html>` 有 `page-tour-active`）也不亮，`clearFocusBands()` 在導覽開始時熄掉已亮的。用在 `HomeActivityCard`（所以活動列表、作品活動頁也有）、首頁作品磚、`WorkListPage` 作品磚、`ProductCard`、`OrderCard`、`WishPoolCard`。樣式寫法用 `mixins.scss` 的 `hover-or-focus-band`。

### shared/constants/

```text
src/shared/constants/
├─ addressKind.js
├─ couponTypes.js
├─ couponTypes.test.js
├─ externalLinks.js
├─ features.js
├─ features.test.js
├─ groupBuy.js
├─ inputLimits.js
├─ inputLimits.test.js
├─ locales.js
├─ locales.test.js
├─ orderStatus.js
├─ pointLedger.js
├─ quantity.js
├─ quantity.test.js
├─ routes.js
└─ tour.js
```

- `routes.js`：集中管理 `ROUTE_NAMES`（含 `WORK_LIST`、`WORK_ACTIVITIES`）。
- `tour.js`：「操作教學」重播按鈕的圖示 `TOUR_ICON`（`TourButton` 共用）、導覽進行中加在 `<html>` 的 class `TOUR_ACTIVE_CLASS`（`page-tour-active`）、要求重播導覽的網址參數 `TOUR_REPLAY_QUERY`（`tour`，見 `usePageTour`）、模擬練習用的示範商品圖 `TOUR_DEMO_IMAGE`（SVG data URI 的禮物盒＋DEMO 字樣，不打網路）。
- `orderStatus.js`：訂單狀態代碼、狀態翻譯 key、badge variant 與 helper。
- `addressKind.js`：物流方式的地址類型 `ADDRESS_KIND`（1 賣貨便取貨、2 面交免地址、3 宅配）與 `requiresAddress()`，後端 `deliveryTypes.addressKind` 的鏡像。
- `groupBuy.js`：開團狀態 `GROUP_BUY_STATUS`（`NotRequired` / `Recruiting` / `Formed` / `Failed`）與運費模式 `SHIPPING_MODE`（`PerItemPrepaid` / `FreeOverAmount` / `NoShipping`），後端的鏡像。
- `couponTypes.js`：優惠方式 `DISCOUNT_TYPE`（1 固定金額、2 百分比），後端 `couponTypes.discountType` 的鏡像。`pointLedger.js`：點數原因 `POINT_LEDGER_REASON`（1 活動發點、2 取消／退款收回、3 後台手動調整、4 兌換扣點），後端 `memberPointLedger.reason` 的鏡像，顯示文字放語系檔。兩者值由 `couponTypes.test.js` 覆蓋。
- `inputLimits.js`：自由文字欄位的長度上限（地址 200、地址標籤 60、電話 20），須與後端 WebAPI `Application/Common/InputLimits.cs` 一致（`inputLimits.test.js` 覆蓋）。
- `locales.js`：支援語系清單（`zh-TW` / `en`）、預設語系、localStorage key `ccAnimateJapan.locale` 與 `<html lang>` 對應（`locales.test.js` 覆蓋）。
- `quantity.js`：單一商品可購買數量上限 `MAX_ORDER_QUANTITY`（10）與 `clampQuantity()`；後端加購與結帳也會檢查，前端只是預先限制（`quantity.test.js` 覆蓋）。
- `externalLinks.js`：外部連結常數（例如官方帳號、社群連結）。
- `features.js`：功能旗標，集中管理「程式與語系檔都保留、但暫時不對外顯示」的功能；旗標一律為嚴格 boolean（`features.test.js` 驗證）。目前只有 `SHOW_LANGUAGE_SWITCHER`（`false`＝隱藏語言切換按鈕，見「styles/」）。

### shared/stores/

```text
src/shared/stores/
├─ appStore.js
└─ uiStore.js
```

- `appStore.js`：全站 app 狀態，例如 locale 與 initialized。
- `uiStore.js`：全站 UI 狀態，例如 global loading、modal、toast。

### shared/styles/

```text
src/shared/styles/
├─ index.scss
└─ tour.scss
```

放 shared UI pattern 或 shared component 需要的共同樣式入口，由 `src/app/main.js` 全域載入。`tour.scss`（`index.scss` 以 `@use` 引入）是導覽教學說明框的外觀：白底卡片、標題前一小條印章橘、「下一步」低彩度黃按鈕、按鈕至少 44px；driver.css 用 `all: unset`，所以選擇器一律加 `.app-tour` 提高權重。說明框底色維持白色（driver 的小箭頭是白色）。模擬練習的小標 `.app-tour__badge`、情境練習要顧客自己按的步驟最後那行提示 `.app-tour__action-hint` 也在這裡。

### shared/utils/

```text
src/shared/utils/
├─ accountBlock.js
├─ activityOrderable.js
├─ clipboard.js
├─ countUp.js
├─ date.js
├─ debounce.js
├─ entrySource.js
├─ html.js
├─ money.js
├─ officialShipping.js
├─ inviteReminder.js
├─ pageTour.js
├─ pendingInvite.js
├─ storage.js
└─ validation.js
```

- `accountBlock.js`：黑名單判斷的純函式（`accountBlock.test.js` 覆蓋）。`isAccountDisabledError(error)` 認得後端兩種黑名單回應（LINE 登入的 body `{ status: '403', message: 'accountDisabled' }`、需登入端點的 HTTP 403 同 message）；`classifyAccountCheckError(error)` 把開站確認的錯誤分成 `ACCOUNT_CHECK.BLOCKED / SIGNED_OUT（HTTP 401，會員不存在）/ UNKNOWN（網路等，照常放行）`；`resolveBlockedNavigation({ isBlocked, toName })` 是 router guard 最前面的黑名單導向規則；`ACCOUNT_BLOCKED_STORAGE_KEY`（`ccAnimateJapan.auth.blocked`）。放在 shared 是因為 `httpClient` 也要用（shared 不能 import modules）。
- `activityOrderable.js`：`isActivityOrderable(activity)` 僅在活動 `status === 1`（進行中）時回傳可下單。
- `clipboard.js`：`copyText(text)` 先用 `navigator.clipboard.writeText`，不行就退回隱藏 textarea ＋ `execCommand('copy')`，兩個都失敗回 `false`（呼叫端改成展開文字讓人長按複製）。要在點擊事件裡直接呼叫（`clipboard.test.js` 覆蓋）。
- `countUp.js`：`countUpValue(target, progress)`，數字跳動的 ease-out 中間值（整數，0～target）；`shared/composables/useCountUp.js` 用它（`countUp.test.js` 覆蓋）。
- `date.js`：日期與日期時間格式化 helper；`getTaipeiDateString(value)` 取台灣時間的 `yyyy-MM-dd`（優惠券到期天數、生日上限用，`date.test.js` 覆蓋）。
- `debounce.js`：`debounce(fn, wait = 300)`，回傳的函式帶 `.cancel()`（`debounce.test.js` 覆蓋）。
- `entrySource.js`：`isOfficialAccountEntry(query)` 判斷進站網址是否帶 `from=oa`（也會從還沒轉址的 `liff.state` 裡找）；`readInviteParam(query)` 讀邀請連結的 `invite`（先看真正網址，再看 `liff.state`；只去頭尾空白、不改大小寫，`%40`/`%24` 解回 `@`/`$`）；`hasPendingLiffState(query)` 判斷網址是否還帶 `liff.state`（LIFF 深連結還沒轉到真正頁面）。見「LINE LIFF 登入流程」的深連結與官方帳號訊息（`entrySource.test.js` 覆蓋）。
- `html.js`：商品說明（受限 HTML）的清洗與轉純文字，**不依賴 DOM**（`html.test.js` 以 node:test 覆蓋 XSS 案例）。`sanitizeHtml(value)` 只留 `P/BR/STRONG/B/EM/I/U/UL/OL/LI/DIV` 且去掉全部屬性，`script`/`style` 連內容一起刪，其餘標籤拆掉只留文字，不是標籤的 `<` 轉成 `&lt;`，未閉合的標籤／註解會丟掉後面全部內容，輸出標籤一定成對；`stripHtml(value)` 回傳純文字（`<br>`、`</p>`、`</div>`、`</li>` 等換行，解 `&amp; &lt; &gt; &nbsp; &quot; &#39;`）。凡是要把後端的 HTML 字串 `v-html` 出來，都必須先過 `sanitizeHtml`。**白名單必須與 AdminClient `src/shared/utils/html.js` 的 `allowedTags` 一致**（後台編輯器新增標籤時，前台要同步，否則新標籤會被默默拆掉、只剩文字）；兩邊同名的 `stripHtml` 行為不同（後台收合成單行、前台保留換行）。放在 `shared/utils` 是因為它是無 DOM、無業務知識的通用工具（後台同樣放在 shared），目前的使用者都在 `product` 模組。
- `inviteReminder.js`：結帳頁的邀請碼提醒與往返（`inviteReminder.test.js` 覆蓋）。`shouldRemindInviteCode(profile)`：`canEnterInviteCode=true` 就提醒，不管 `pendingInvite` 有沒有碼；`buildProfileFromCheckout(activityIds)` → 會員資料頁 `?checkout=8,15`；`resolveCheckoutReturn(query)` 只讀這串活動 id、目的地寫死是結帳頁（不接受網址給的任何位置），不是從結帳來的回 `null`。放在 shared 是因為 `checkout` 與 `member` 兩個模組都要用。
- `money.js`：金額格式化 helper。
- `officialShipping.js`：`getOfficialShippingDisplay({ isPreOrder, startTime, endTime }, locale)` 回傳 `hidden` / `pending` / `ready`，並固定以 `Asia/Taipei` 格式化日期。
- `pageTour.js`：導覽教學的純函式。看過哪些導覽記在 localStorage `ccAnimateJapan.tours` = `{ [id]: 版本 }`，`hasSeenTour(id, version)`／`markTourSeen(id, version)`；導覽內容大改時把該頁的 `version` +1，所有人會再自動看到一次。storage 不能用時改記在記憶體（同一次開網頁只自動播一次）。`resolveTourSteps(steps, findElement)` 把步驟定義對應到畫面元素、拿掉找不到的步驟；`isTourReplayRequested(query)`／`withoutTourReplayQuery(query)` 判斷與拿掉 `?tour=` 重播參數（`pageTour.test.js` 覆蓋）。
- `pendingInvite.js`：邀請連結帶來的碼（1D）暫存在 localStorage `ccAnimateJapan.pendingInvite` = `{ code, savedAt }`，7 天過期（讀到過期或壞掉的順便刪）。`rememberPendingInvite(query)`（router guard 最前面呼叫，新碼蓋舊碼）、`savePendingInvite`、`readPendingInvite`、`clearPendingInvite`；讀寫都包 try/catch，storage 丟錯當作沒有。用 localStorage 不用 sessionStorage：還不是好友的人會先被導去加好友頁，加完通常從官方帳號重新打開（新的 webview）。什麼時候清見 `modules/member/` 的邀請碼說明（`pendingInvite.test.js` 覆蓋）。
- `storage.js`：localStorage/sessionStorage 讀寫封裝。
- `validation.js`：表單驗證 helper，例如必填、email 格式。

## modules/

```text
src/modules/
├─ activity/
├─ auth/
├─ cart/
├─ checkout/
├─ coupon/
├─ home/
├─ info/
├─ member/
├─ order/
├─ points/
├─ product/
├─ tutorial/
└─ wishPool/
```

常見 module 內部資料夾：

- `pages/`：路由直接掛載的頁面元件。
- `components/`：只服務該 module 的 UI 元件。
- `api/`：該 module 的後端 endpoint 封裝。
- `stores/`：該 module 的 Pinia store。
- `composables/`：該 module 私有的 Composition API helper。
- `utils/`：該 module 私有的純函式或業務規則。
- `styles/`：該 module 的 SCSS。
- `routes.js`：該 module 對外提供的路由設定。

### modules/wishPool/

```text
src/modules/wishPool/
├─ api/
│  └─ wishPoolApi.js
├─ components/
│  ├─ WishPoolForm.vue
│  ├─ WishPoolImagePicker.vue
│  └─ WishPoolCard.vue
├─ pages/
│  └─ WishPoolPage.vue
├─ routes.js
├─ stores/
│  └─ wishPoolStore.js
├─ styles/
│  ├─ wish-pool-card.scss
│  ├─ wish-pool-form.scss
│  └─ wish-pool-page.scss
└─ utils/
   ├─ wishPoolDemo.js
   ├─ wishPoolPayload.js
   ├─ wishPoolPayload.test.js
   ├─ wishPoolRules.js
   └─ wishPoolRules.test.js
```

資料夾功能：

- `api/wishPoolApi.js`：封裝 `GET /wish-pools`、`GET /wish-pools/animate-types`、`POST /wish-pools` 與 `POST /wish-pools/{id}/reaction`，所有回應先經 `unwrapApiResponse()`；新增使用原生 `FormData`，欄位為 `AnimateTypeId`、`ActivityName`、`ProductUrl`、可選的 `ImageFile`。
- `stores/wishPoolStore.js`：以 `useServerPagination` 管理每頁 12 筆許願，使用 `useSingleFlight` 防止重複新增，reaction 以 item id 管理 pending，成功只套用 API 回傳的 `reacted` 與 `reactionCount`。
- `components/WishPoolForm.vue`、`WishPoolImagePicker.vue`、`WishPoolCard.vue`：`WishPoolForm` 負責許願欄位狀態與表單送出，`WishPoolImagePicker` 負責圖片選擇與預覽 tile，`WishPoolCard` 負責單筆許願呈現（做成一張票：圖片｜內容｜支持票根，票根前虛線撕線＋上下半圓缺口，缺口填 canvas 色，所以卡片不能 `overflow: hidden`、圖片自己切左側圓角；已支持的愛心填印章橘、有 pop 動畫並受 `prefers-reduced-motion` 關閉）。`WishPoolImagePicker` 的隱藏 file input 是絕對定位、不佔 grid 列；選圖格是橘色虛線框，預覽格放了圖才換橘框。前端不顯示許願者資訊、留言串或子留言，不推論開團狀態。
- `pages/WishPoolPage.vue`、`routes.js`：提供 `/wish-pool`，掛在 `DefaultLayout`，沿用 router 的 LINE／LIFF 登入與加好友守衛。頁首下方的每日提示＋「新增許願」按鈕包成一張許願箋（和集點卡同一套紙卡：上緣印章橘、點點紋，提示前一個橘色虛線圈星星圖示；桌機版按鈕在右）。「新增許願」按鈕沿用全站低彩度黃（`AppButton` primary），加一點暖色陰影讓它浮在奶油色許願箋上，「＋」放在半透明白圓裡。
  - **導覽教學**（`id: 'wishPool'`，模擬練習：播放時顯示 `utils/wishPoolDemo.js` 的兩個示範願望，不顯示分頁）：列表載完第一次進來自動播，頁首「操作教學」可重看。4 步：頁首（許願池是什麼）→ 許願箋與「新增許願」（`data-tour="wish-add"`）→ 第一張願望卡（`wish-card`）→ 卡片上的愛心（`WishPoolCard` 的 `wish-heart`）；還沒有願望時後兩步自動跳過。
- `utils/`：純函式驗證表單、商品連結、圖片格式／大小、開團決策 mapping、reaction guard 與 multipart payload；以 Node 內建測試覆蓋這些契約規則。

功能邊界：清單的 `canReact`、`hasReacted`、`reactionCount` 與 `groupBuyDecision` 以 API 回傳為準；未知決策顯示中性狀態。前端不建立 mock、不自行建立活動或商品，也不保存或渲染 memberId、姓名、LINE 暱稱與頭像。

### modules/activity/

```text
src/modules/activity/
├─ api/
│  └─ activityApi.js
├─ pages/
│  ├─ WorkActivitiesPage.vue
│  └─ WorkListPage.vue
├─ routes.js
├─ stores/
│  └─ activityStore.js
└─ styles/
   ├─ work-activities.scss
   └─ work-list.scss
```

資料夾功能：

- `api/activityApi.js`：封裝活動與作品 API——`getActivities({ animateTypeId, limit })`（打 `/activities`，`animateTypeId` 用於作品 drill-down）、`getPopularActivities(limit)`（打 `/activities/popular`）、`getWorks(limit)`（打 `/works`，回作品 `{id,name,imageUrl,activityCount}`）。
- `stores/activityStore.js`：管理 `activities`、`popularActivities`，以及由 `useWorksCatalog` 分離的 `homeWorks`（preview）／`allWorks`（完整清單）狀態；兩者有獨立 cache、loaded/loading/error 與 request sequence，提供 `fetchHomeWorks(10)`、`fetchAllWorks()`。
- `pages/WorkListPage.vue`：作品列表頁，路由 `/works`，只使用 `allWorksLoaded`／`allWorks`，空陣列代表已載入但沒有資料。
- `pages/WorkActivitiesPage.vue`：特定作品底下的活動，路由 `/works/:animateTypeId`，使用 `fetchActivitiesByWork()`。
- `routes.js`：定義 `/works` 與 `/works/:animateTypeId`。

模組定位：

- `activity` 負責活動資料、人氣活動與作品（animateType）列表與相關路由。
- 活動資料現在會帶 `animateTypeId` / `animateTypeName`（後端 `/activities` 已 join 作品表），活動卡片據此顯示作品標籤。

### modules/home/

```text
src/modules/home/
├─ components/
│  ├─ HomeActivityCard.vue
│  ├─ HomeAnimateTypeRow.vue
│  ├─ HomeBannerCarousel.vue
│  ├─ HomeCategoryChips.vue
│  ├─ HomeActivitySkeleton.vue
│  ├─ HomeEndingSoonActivities.vue
│  ├─ HomeOngoingActivities.vue
│  ├─ HomePopularActivities.vue
│  └─ HomePulseStrip.vue
├─ config/
│  └─ homeBanners.js
├─ pages/
│  └─ HomePage.vue
├─ routes.js
├─ styles/
│  └─ *.scss
└─ utils/
   ├─ activityFilters.js
   ├─ countdown.js
   └─ swipe.js
```

資料夾功能：

- `pages/HomePage.vue`：首頁，由下列區塊元件組合，並以「可預購／現貨」篩選 chip 過濾進行中活動。搜尋列下方四個捷徑（作品分類／現貨專區／最新活動／一起許願）統一用 `icon-tile` 淡橘底色塊（不再各自一種顏色），滑過微微上浮。**首頁動畫（2026-12）**：各區塊依序淡入上浮（`home-page.scss` 的 `home-rise`，間隔 70ms、fill-mode `backwards` 播完不留 transform）；四顆捷徑圖示依序輕彈一次（`--i` 由 HomePage 帶入）。所有首頁動畫都有 `prefers-reduced-motion` 關閉版本，只動 transform／opacity，會一直重複的只有 Banner 計時條、兩個呼吸燈和「一起許願」的星星（每 3.2 秒閃一下）。**手機互動（2026-12）**：前台多數人用手機、手機沒有 hover，所以每個「滑過」效果都要有手機對應——捷徑、「查看全部」、提示卡按下有回饋（`:active` 縮一下／變色／箭頭右推）；卡片與作品磚改用 `v-focus-band`（捲到畫面中間自己浮起來）；Banner 可以手指左右滑；人氣輪播會停在卡片邊緣（`scroll-snap`），第一次捲進畫面時整排往左探一下再彈回，提示可以滑（只在 `hover: none`）。
  - **導覽教學**（`usePageTour`，`id: 'home'`）：最新／快結束活動載完後，第一次進首頁自動播一次，8 步：歡迎（置中）→ 搜尋列 → 捷徑 → 第一張活動卡（沒有活動時指區塊標題）→ 作品區（沒有作品資料就跳過）→ Header 購物車 → 選單鈕（電腦版沒有選單鈕就改指上方導覽列）→ 購物說明＋「操作教學」（說明框放上面，不蓋住按鈕）。最下方購物說明下的「操作教學」chip 可重看。要指的元素是 `data-tour="home-search"`、`home-shortcuts`、`home-ongoing`、`home-works`、`home-guide`（`.home-page__help` 包住購物說明與重看按鈕）。
- `components/HomeBannerCarousel.vue`：輪播 banner（資料來自 `config/homeBanners.js`）。目前這張的圓點是計時條：5 秒內由左往右填滿印章橘（CSS 動畫，和 `setTimeout` 5 秒自動換頁同步；點目前這張的圓點不重算計時，避免兩者不同步）。**手指滑動**：手機看不到左右箭頭（< 700px 隱藏），所以 Banner 用 pointer events 支援左右滑——圖片跟著手指移動，按住時計時暫停、計時條也停住（`home-banner--paused`），放開時滑超過寬度 18% 或快速一甩就換頁，否則彈回並從剩下的時間繼續；第一張往右、最後一張往左拉會變重。上下捲頁面交給瀏覽器（`touch-action: pan-y`）。判斷邏輯在 `utils/swipe.js`（`detectSwipeAxis`、`resolveSwipe`，有測試）。圓點按鈕是 28×44 觸控目標（看得到的點只有 5px）。
- `components/HomeCategoryChips.vue`：可用狀態篩選 chip。
- `components/HomePopularActivities.vue`：「熱門活動」區塊，mount 時 `fetchPopularActivities(5)`。輪播加了 `scroll-snap`（停在卡片左邊緣），手機第一次捲進畫面時卡片整排往左探一下（`v-in-view`，只播一次）。
- `components/HomeAnimateTypeRow.vue`：「依作品逛」區塊，mount 時 `fetchHomeWorks(10)`；完整作品頁另以 `fetchAllWorks()` 取資料，不共用 preview cache。圈圈為作品圖片圓形頭像＋名稱＋活動檔數徽章（`work.imageUrl`，無圖退回名稱首字），`WorkListPage` 同款。
- `components/HomeOngoingActivities.vue`：進行中活動列表，由 HomePage 傳入篩選後的活動。載入中顯示 `HomeActivitySkeleton`（4 張）。
- `components/HomeEndingSoonActivities.vue`：「快結束活動」區塊（`id="ending-soon"`，活動快報的連結會捲到這裡），卡片帶 `show-countdown`；載入中顯示 2 張骨架。
- `components/HomePulseStrip.vue`：Banner 下方的「活動快報」：「N 檔活動一週內截止」（呼吸燈，連到 `#ending-soon`）、「近兩週新上架 N 檔」（連到 `#activities`）。數字直接用首頁已抓的 `endingSoonActivities`／`latestActivities` 筆數（不另外打 API），用 `shared/composables/useCountUp.js` 從 0 跳上去；兩份都在載入時顯示兩顆骨架膠囊（不會跳版），載入完兩個都是 0 就整條不顯示。連結的 `aria-label` 是最終數字，跳動中的數字對螢幕閱讀器隱藏。文字在 `home.pulse.*`（英文用 `|` 單複數）。
- `components/HomeActivitySkeleton.vue`：和活動卡同尺寸的灰色閃光骨架（`card-grid`、`role="status"`），取代首頁活動區的轉圈圈。閃光用 `mixins.scss` 的 `skeleton-shimmer`（`@keyframes skeleton-shimmer` 定義在 `shared/styles/index.scss`，全域才讓 scoped 樣式找得到）。
- `components/HomeActivityCard.vue`：首頁活動卡片（含作品標籤、預購／現貨 badge、排名），由熱門、進行中、作品頁共用。滑過上浮只在 `@media (hover: hover)`；手機用 `v-focus-band`，捲到畫面中間的卡片自己浮起來、圖片微放大，底色／框／圓角／活動名稱顏色跟著變（樣式用 `mixins.scss` 的 `hover-or-focus-band` ＋ `card-raised`，和其他卡片同一套）；按下微縮。整張卡片捲進畫面時淡入上浮（`v-in-view`，兩欄時右邊晚 80ms）。排名獎盃前三名金／銀／銅（`$color-rank-gold/silver/bronze`，第 4 名以後 `$color-rank`），第 1 名捲進畫面時彈一下、閃金光。成團進度條捲進畫面才從 0 長到實際百分比；「已成團」是綠色 `status-pill` 膠囊，捲進畫面掃過一道光（都用 `v-in-view`）。`showCountdown`（快結束區用）時圖片左下角顯示「剩 N 天／今天截止」深色膠囊＋呼吸燈，天數用 `utils/countdown.js` 的 `getDaysLeft()`（台灣日期，已過期／無截止時間不顯示；已結束的活動也不顯示）。
- `config/homeBanners.js`：首頁輪播 banner 設定（圖片放 `src/assets/images/banners/`）。每筆是 `{ image, altKey }`，替代文字放語系檔 `home.bannerAlt.*`（zh-TW／en 都要補）；圖上有說明文字（價格說明、取貨方式、注意事項、未成年規範、邀請朋友得優惠券）時，替代文字要完整寫出那些文字，換圖時一起改。`HomeBannerCarousel` 依陣列長度運作、不寫死張數：增減 banner 只需改此檔並增刪圖檔；只有 1 張時隱藏箭頭與圓點，空陣列時整個輪播區隱藏。
- `utils/activityFilters.js`：`filterByAvailability()` 等首頁活動篩選純函式（依 `isPreOrder`）。
- `utils/swipe.js`：Banner 手指滑動判斷，`detectSwipeAxis(dx, dy)`（移動 8px 後判斷左右滑還是上下捲）、`resolveSwipe({ dx, width, durationMs })`（放開時換下一張／上一張／彈回）；有測試。
- `utils/countdown.js`：`getDaysLeft(endTime, now)`，用台灣日期算還剩幾天（0＝今天截止，過期／無效回 `null`）；有測試。
- `routes.js`：定義首頁路由 `path: ''`、`name: ROUTE_NAMES.HOME`。

### modules/product/

```text
src/modules/product/
├─ api/
│  └─ productApi.js
├─ components/
│  ├─ ProductAddDialog.vue
│  ├─ ProductCard.vue
│  ├─ ProductImageCarousel.vue
│  └─ ProductImageLightbox.vue
├─ composables/
│  ├─ useActivityProducts.js
│  └─ useActivityProducts.test.js
├─ pages/
│  ├─ ProductListPage.test.js
│  └─ ProductListPage.vue
├─ routes.js
├─ stores/
│  └─ productStore.js
└─ styles/
   ├─ product-add-dialog.scss
   ├─ product-card.scss
   ├─ product-grid.scss
   ├─ product-image-carousel.scss
   └─ product-image-lightbox.scss
```

資料夾功能：

- `api/productApi.js`：封裝活動商品列表（`getProductsByActivity(activityId)` 打 `GET /api/activities/{id}/products`）。目前活動資訊改由 `activityStore.getOrFetchActivity()` 提供（快取優先、未命中才打單筆 `GET /api/activities/{id}`），不再重撈整包活動清單。
- `stores/productStore.js`：管理目前活動、活動商品清單、載入狀態、錯誤狀態與分類狀態。
- `pages/ProductListPage.vue`：活動商品頁，路由為 `/activities/:activityId/products`。封面左上角有預購／現貨標籤（活動已不能下單時不顯示）；截止日、募集進度做成淡橘膠囊，「N 件商品」後接一條橘色虛線。
- `components/ProductCard.vue`：商品卡片，顯示圖片、分類、名稱、價格、商品說明的純文字摘要（`stripHtml(product.note)`，兩行截斷，清洗後為空則不顯示）與加入購物車按鈕（卡片底部內縮的黃色圓角鈕；分類是淡橘小標籤、價格用 `$color-primary`，hover 微浮起）。
- `components/ProductAddDialog.vue`：加入購物車 dialog，先顯示完整商品說明（`product-add-dialog__description`，`sanitizeHtml` 後 `v-html`，清洗後無文字則整塊不渲染），再讓顧客選數量、填訂購備註，確認後交給 cart store；`isAdding` pending 時立即 disabled 且 confirm early-return。小計是橘色虛線框（收據感）；相簿加 `isolation: isolate`，放大鈕捲動時不會壓到 `AppModal` 的 sticky 標題列。
- `components/ProductImageCarousel.vue`：商品圖片輪播（橫向 scroll-snap；多張時有前後箭頭與圓點，右上角放大鏡開啟 lightbox），`ProductCard` 與 `ProductAddDialog` 共用。
- `components/ProductImageLightbox.vue`：全螢幕看圖（Teleport 到 `body` 的 dialog，支援 Esc 關閉、左右鍵換圖，開啟時鎖住頁面捲動），由 `ProductImageCarousel` 開啟。
- `composables/useActivityProducts.js`：包住「載入某活動商品」的流程，提供 `products` / `isLoading` / `loadFailed` / `load(activityId)` / `reset()`，以 request sequence 丟掉過期的回應與錯誤（`ProductListPage` 使用；`useActivityProducts.test.js` 覆蓋競態、失敗與 reset）。
- `pages/ProductListPage.test.js`：以讀原始碼字串斷言頁面的資料流（不使用分頁、走 `useActivityProducts`、不呼叫 activity store reset）。
- `routes.js`：定義活動商品頁；舊 `/products` route 會 redirect 回首頁。

模組定位：

- `product` 負責活動商品列表與商品加入購物車入口。
- 商品專用 UI 放在 `product/components`，不放到 `shared/components`。

商品說明 vs 顧客備註（兩個不同的東西，不要混用）：

- **商品說明**：後台（AdminClient）用富文字編輯器維護，後端欄位 `info`，`productApi.js` 對應成 `product.note`（`...product` 展開後原始的 `product.info` 也還在；`note` / `info` 都是**未清洗的原始 HTML**，不可直接渲染）。內容是**受限 HTML**，只會有 `P`、`BR`、`STRONG`、`B`、`EM`、`I`、`U`、`UL`、`OL`、`LI`、`DIV`，且不帶任何屬性。後端不保證資料乾淨，所以前台**一律不可直接 `{{ }}` 顯示（會看到原始標籤），也不可未清洗就 `v-html`**：
  - 要渲染成 HTML（段落、換行、粗體、清單）→ 先經 `src/shared/utils/html.js` 的 `sanitizeHtml()` 再 `v-html`（目前只有 `ProductAddDialog`）。
  - 只要純文字（卡片摘要、判斷是否為空）→ 用 `stripHtml()`，回傳純文字，只能用 `{{ }}` 顯示，不可再丟進 `v-html`。
  - 整個前台目前只有 `ProductAddDialog` 一處使用 `v-html`；新增任何 `v-html` 前必須先清洗，並補 `html.test.js` 的對應案例。`src/shared/utils/htmlRenderingGuard.test.js` 會自動檢查：`v-html` / `innerHTML` / `outerHTML` / `insertAdjacentHTML` 只能出現在 `ProductAddDialog.vue`，且它綁定的值必須來自 `sanitizeHtml(...)`；要新增合法用途時，要同步更新該測試的白名單。
- **顧客備註**：顧客在加入購物車 dialog 的 textarea 自己填的訂購備註（上限 80 字），純文字，存在購物車與訂單品項的 `item.note`，由 `CartItem`、`OrderDetailPage` 以 `{{ }}` 顯示，**不是 HTML，也不經 `html.js`**。空白備註不顯示。
- **名稱陷阱：`info` 有兩個意思**。商品的 `info`（`productApi.js` 對應成 `product.note`，原始受限 HTML，渲染前要 `sanitizeHtml`）是商品說明；購物車 / 訂單品項的 `info`（`cartMapper.js` 的 `info: note`、後端 `CartResultMapper`）**只是顧客備註 `note` 的別名**，與商品說明無關，兩者不可互相當成對方使用。

### modules/cart/

```text
src/modules/cart/
├─ api/
│  └─ cartApi.js
├─ components/
│  ├─ CartItem.vue
│  ├─ CartSummary.vue
│  └─ QuantityControl.vue
├─ pages/
│  └─ CartPage.vue
├─ routes.js
├─ stores/
│  ├─ cartHydration.js
│  └─ cartStore.js
├─ utils/
│  ├─ cartDemo.js
│  ├─ cartMapper.js
│  └─ cartSelection.js
└─ styles/
   ├─ cart-item.scss
   ├─ cart-page.scss
   ├─ cart-summary.scss
   └─ quantity-control.scss
```

資料夾功能：

- `stores/cartStore.js`：管理購物車品項、總數量、小計、活動限制、加入/更新/移除/清空，透過 `cart/api/cartApi.js` 與後端同步，操作後以伺服器回傳的購物車覆蓋本地（**伺服器為準**）。初始載入不在 store setup 隱式執行；由 `DefaultLayout` 作為唯一 lifecycle owner 呼叫 `ensureHydrated()`，該方法以 shared promise single-flight，`hydrate()` 保留為明確強制 refresh，`clearCart()` 會失效舊回覆。也管理「選活動結帳」的勾選狀態：`selectedActivityIds`（只存在記憶體，預設空，離開購物車再回來保留、重新開網站清空）、`selectedGroups` / `selection`（勾選活動的數量、小計、品項）、`isAllSelected`、`toggleActivity` / `setAllSelected` / `setSelection` / `clearSelection`。每次套用伺服器購物車都會把已不在購物車或已不能結帳的活動從勾選中拿掉；`clearCart()`（登出）也會清空勾選。
- `utils/cartMapper.js`：伺服器購物車 → 前端 item / 依活動分組的 group。後端 `activityOrderable`（活動目前能否結帳）帶進 item 與 group；欄位缺少時當作可結帳（舊版後端相容，送出時後端仍會再擋）。
- `utils/cartSelection.js`：勾選規則的純函式（`parseActivityIds` / `formatActivityIds` 處理結帳網址 `?activities=8,15`、`toggleActivityId`、`selectableActivityIds`、`pruneSelection`、`pickGroups`、`summarizeGroups`）。只有 `activityOrderable` 的活動能被選；`pickGroups` 即使收到已結束活動的編號也不會回傳它。
- `api/cartApi.js`：購物車 4 支端點封裝（`GET /cart`、`POST /cart/items`、`PUT/DELETE /cart/items/{id}`）。
- `pages/CartPage.vue`：購物車頁。進頁時呼叫 `cartStore.hydrate()` 重拿一次購物車，讓活動是否已結束以當下為準。上方「全選 / 取消全選」按鈕與「已選 N 個活動」；每個活動標題前有勾選框，後端標示不能結帳的活動整塊灰底（商品圖維持原色）、右上角以紅色「已結束」標籤取代活動小計、標題下一行說明可自行刪除商品、不顯示官方出貨期間卡片、勾選框停用、「全選」會跳過；該活動的商品以 `CartItem` 的 `locked` 呈現：數量不能改、刪除鈕紅色凸顯（第一版不提供整個活動移除，顧客可逐件刪除）。勾選中的活動外框為印章橘、左側一條橘線，商品之間用虛線分隔。勾選 2 個以上活動時提示會拆成幾張訂單。「前往結帳」導向 `/checkout?activities=<勾選的活動編號>`。
  - **導覽教學**（`usePageTour`，`id: 'cart'`，模擬練習）：`hydrate()` 完成後第一次進來自動播，3 步：活動勾選（含全選說明）→ 商品數量／移除 → 訂單摘要與拆單。播放時整頁換成 `utils/cartDemo.js` 的示範購物車（兩個活動、第一個已勾），`buildDemoCartView()` 回傳和 `cartStore` getter 一樣的形狀，模板一律讀 `view.*`；`CartItem` 帶 `practice`（改數量只改畫面、不打 API，不顯示移除鈕），`CartSummary` 用 `selection`／`selectable-count` props 蓋掉 store 的值；練習中「前往結帳」不動作。購物車是空的時頁首有「操作教學」，有商品時在工具列。要指的元素是 `data-tour="cart-group"`（活動標題列）、`cart-item`、`cart-summary`。
- `components/CartItem.vue`：單筆購物車項目，顯示商品名稱、活動名稱、單價、數量、備註、小計與刪除。prop `locked`（活動已結束）時數量控制停用、刪除鈕改紅色凸顯。prop `practice`（導覽示範、情境練習）時改數量只發 `practice-quantity` 事件、不打 API，也不顯示刪除鈕。
- `components/CartSummary.vue`：購物車摘要，只算勾選的活動：已選活動數、總數量、小計；一個都沒勾時「前往結帳」停用並提示「請先勾選要結帳的活動」（購物車裡的活動都已結束時改提示沒有可結帳的活動）。外觀是收據：上緣細印章橘、小計前虛線撕線＋兩端半圓缺口（填 canvas 色，位置依 `.panel` padding 18px 算）。可選 props `selection`／`selectableCount` 蓋掉 store 的值（示範資料用；沒給就讀 `cartStore`）。
- `components/QuantityControl.vue`：數量調整控制；prop `disabled` 時加減鈕與輸入框都停用並呈灰色。
- `routes.js`：定義 `/cart`。

購物車 item 結構：

```js
{
  id,
  activityId,
  activityName,
  productId,
  productName,
  imageUrl,
  price,
  quantity,
  note,
  info,
  activityIsPreOrder,
  officialShippingStartTime,
  officialShippingEndTime,
  activityOrderable // 後端判斷活動目前能否結帳（未開始、已結束、已刪除都是 false）
}
```

其中 `info` 只是 `note`（顧客備註，純文字）的別名，**不是商品說明**；商品說明是商品物件上的 `product.note` / `product.info`（受限 HTML，見「modules/product/」）。

MVP 限制：

- 購物車可跨活動加入商品；結帳時依活動拆單，一個活動一張訂單（由後端把關，採部分成功，失敗活動的商品保留在購物車）。
- 顧客勾選要結帳的活動後進入 `/checkout?activities=...` 結帳流程（選物流方式 + 收件地址）再建立訂單（打後端 `POST /orders`，只送勾選活動的項目，回傳 `{ orders, failures }`）。
- 「活動已結束」只是顯示：打開購物車那一刻的狀態。從打開到送出之間活動仍可能結束，送出時後端會再檢查並把該活動列進 `failures`，前端提示「活動「X」未能建立訂單，已保留在購物車」。

### modules/checkout/

```text
src/modules/checkout/
├─ components/
│  ├─ AddressPicker.vue
│  └─ DeliveryMethodPicker.vue
├─ pages/
│  └─ CheckoutPage.vue
├─ routes.js
└─ utils/
   ├─ checkoutDraft.js
   ├─ checkoutDraft.test.js
   ├─ couponCheckout.js
   └─ couponCheckout.test.js
```

資料夾功能：

- `pages/CheckoutPage.vue`：結帳頁（`/checkout?activities=8,15`，沿用 `DefaultLayout`）。要結帳的活動**以網址為準**：進頁時用 `parseActivityIds(route.query.activities)` 寫回 `cartStore.setSelection()`，已不在購物車或已不能結帳的活動會被略過；一個都不剩就提示「請先勾選要結帳的活動」並導回購物車，**絕不退回成整台購物車結帳**。摘要只列勾選的活動與其數量、小計，並有「修改要結帳的活動」連結回購物車（勾選保留）。同時載入物流方式、會員資料與地址簿，顧客選物流方式與收件地址（依 `addressKind` 決定是否需要地址）後，以 `cartStore.selection.items` 呼叫 `order/api/orderApi.js` 的 `createOrderFromCartItems()` 建單（`POST /orders`，依活動拆單、部分成功）；送出有結果後（重拿購物車之後）清空勾選（失敗的活動回到購物車且不勾選），有任何一張訂單成立時不等結果地送「新訂單」卡片到官方帳號（見「送訊息到官方帳號」），再導向 `/orders`；送出出錯（例如 409）重拿購物車後若勾選的活動都已不能結帳，就導回購物車重選；會員 email / 姓名 / 電話未填完整時導去會員資料頁補齊。摘要和 `CartSummary` 同一套收據外觀（應付金額前虛線撕線＋缺口），多個活動之間用虛線隔開。
- **邀請碼提醒**：還能填邀請碼（會員資料 `canEnterInviteCode`，`shouldRemindInviteCode`）時，左欄最上面顯示「有朋友的邀請碼嗎？下單前填，馬上拿優惠券」與「去填寫」。只是提醒，不擋下單。「去填寫」帶著勾選的活動到會員資料頁（`/member/profile?checkout=8,15`，有記住的碼會自動帶入），存檔成功後回到 `/checkout?activities=8,15`；存檔失敗或被擋就留在會員資料頁。
  - 離開前由 `utils/checkoutDraft.js` 把物流方式、地址選擇、新地址與名稱、「存成常用地址」、收件電話記在 sessionStorage `ccAnimateJapan.checkoutDraft`；回到結帳頁讀一次就清掉。一起記下這次結帳的活動 id，和網址的 `?activities=` 不同（沒回來、之後結帳別的活動）就整筆丟掉。收件電話沒改過就不記（跟著會員資料，可能剛換號碼）；記下的物流方式或常用地址已經不在時用預設值。**優惠券的選擇不記**，回來後照預設（`best`）重挑，剛拿到的券才選得到。換物流方式的 `watch` 會清空地址欄位，所以要等 `nextTick()` 之後才放回。
- `components/DeliveryMethodPicker.vue`：物流方式選擇（props `deliveryTypes`，v-model 為物流方式 id）。
- `components/AddressPicker.vue`：已存地址選擇（props `addresses`，v-model 為地址 id）。
- **優惠券**（一次結帳最多用一張券、只套在其中一個活動的訂單）：頁面準備好後打 `coupon/api/couponApi.js` 的 `getCouponOptions(activityIds)`（`GET /checkout/coupon-options`），後端算好每張券能不能用、每個活動的折抵與最划算組合（`best`），前端**不自己算折扣**。第一次載入預設選 `best`；之後重拿（例如 409 之後）用 `reconcileSelection` 盡量保留顧客原本的選擇、選過「不使用」就維持不用。券區塊由 `coupon/components/CheckoutCouponPicker.vue` 顯示（載入完、沒有任何券也沒有錯誤時不顯示）；摘要在該活動小計下列「優惠券（名稱）−$X」，最後列優惠折抵與應付金額，並註明實際金額以訂單為準。送出時 `buildCouponRequest()` 組成 `shipping.coupon = { memberCouponId, activityId }`（沒選就是 `null`）由 `createOrderFromCartItems` 帶給 `POST /orders`。券載入中不能送出。
- 送出時券被拒（後端 409，`error.data.reason` 為 `couponUnavailable` 或 `couponBelowMinAmount`）：`utils/couponCheckout.js` 的 `getCouponRejection()` 判斷，**留在結帳頁**顯示原因、跳警告提示、重拿購物車與 coupon-options 讓顧客重選；其他 409（購物車衝突，`data` 為 `null`）照舊處理。部分成功時，失敗活動若帶 `couponReturned`（券套在建單失敗的活動上、沒被用掉），`buildPartialFailureMessage()` 在原本的部分失敗訊息後補「優惠券「名稱」沒有用掉，下次結帳還能用」（`couponCheckout.test.js` 覆蓋）。
- `routes.js`：定義 `/checkout`。

### modules/coupon/

```text
src/modules/coupon/
├─ api/
│  └─ couponApi.js
├─ components/
│  ├─ CheckoutCouponPicker.vue
│  └─ CouponTicket.vue
├─ pages/
│  └─ MemberCouponsPage.vue
├─ routes.js
├─ styles/
│  ├─ checkout-coupon.scss
│  ├─ coupon-ticket.scss
│  └─ member-coupons.scss
└─ utils/
   ├─ couponDemo.js
   ├─ couponDemo.test.js
   ├─ couponDisplay.js
   ├─ couponDisplay.test.js
   ├─ couponPicker.js
   └─ couponPicker.test.js
```

資料夾功能：

- `api/couponApi.js`：`getMyCoupons(status)` → `GET /member/coupons`（可帶 `usable` / `used` / `expired`）、`getCouponOptions(activityIds)` → `GET /checkout/coupon-options?activities=8,15`。
- `pages/MemberCouponsPage.vue`：我的優惠券（`/member/coupons`）。一次載入全部券，用 chips 切「可使用／已使用／已過期」並顯示各自張數；已使用的券連到該訂單（訂單已被刪除時寫「用於已刪除的訂單」）。空狀態是橘色虛線框加一句話。底部說明：在結帳頁選用；訂單在「預購已完成」之前被取消，券會自動退回（退券由後端取消流程處理）。
  - **導覽教學**（`id: 'coupons'`，模擬練習：播放時顯示 `utils/couponDemo.js` 的示範券，可使用／已使用／已過期都有，並切回「可使用」分頁）：載完第一次進來自動播，頁首「操作教學」可重看。4 步：頁首（券從哪來、一次限用一張）→ 狀態分頁（`data-tour="coupon-tabs"`）→ 第一張券（`coupon-ticket`，目前分頁沒券就跳過）→ 底部說明（`coupon-notice`）。
- `components/CouponTicket.vue`：票券卡片（左側金額／折數、右側名稱、折抵與門檻、到期日或使用的訂單）。左側票根是低彩度橘漸層（`$color-stamp` → `$color-stamp-light`）、深色字、虛線分隔，上下兩個半圓缺口（缺口填色 `var(--coupon-notch-bg, $color-canvas)`，放進白色面板時外層要把它設成白色）。已使用／已過期時票根變灰、右上角蓋一個斜的「已使用／已過期」章（文字用 `coupon.tabs.*`）。`expiryText` 有值時取代到期日那行（集點卡兌換確認用，券還沒發出）。
- `components/CheckoutCouponPicker.vue`：結帳頁的券選擇（`v-model` 為 `{ memberCouponId, activityId }` 或 `null`）。「不使用」＋每張券的 radio；不能用的券灰掉並寫原因（例如「未達門檻：還差 NT$520（滿 NT$3,000 可用）」）。選了券且結帳有 2 個以上活動時，才出現「套用在哪個活動」，標出最划算的活動，未達門檻的活動不能選。載入失敗可重試。
- `utils/couponDisplay.js`：券的顯示文字（`NT$` 金額、百分比券顯示成「95 折」、門檻、還差多少、台灣日期到期與剩餘天數（14 天內顯示）、各狀態張數），走 i18n（`couponDisplay.test.js` 用真的語系檔驗證）。
- `utils/couponPicker.js`：結帳選券的純函式：`getDefaultSelection`、`selectCoupon`、`selectActivity`、`reconcileSelection`、`getSelectionDiscount`、`shouldShowActivityPicker`、`buildCouponRequest`。不能用的券（`usable=false` 或沒有符合門檻的活動）永遠不會被預設或選到（`couponPicker.test.js` 覆蓋）。
- `routes.js`：定義 `/member/coupons`（掛在 `DefaultLayout`）。

> 折扣怎麼算（百分比券 `ceil(小計 × % / 100)` 並受 `maxDiscount` 限制、固定金額券不超過小計、門檻看活動小計）全部在後端 WebAPI；前端只顯示後端回傳的 `discount` / `shortfall`。

### modules/points/

```text
src/modules/points/
├─ api/
│  └─ pointApi.js
├─ components/
│  ├─ RedeemSheet.vue
│  └─ StampGrid.vue
├─ pages/
│  └─ PointCardPage.vue
├─ routes.js
├─ styles/
│  └─ point-card.scss
└─ utils/
   ├─ pointDemo.js
   ├─ pointDemo.test.js
   ├─ pointDisplay.js
   └─ pointDisplay.test.js
```

資料夾功能（1B：點數與紀錄；1C：兌換區塊與確認面板）：

- `api/pointApi.js`：`getMyPoints({ page, pageSize })` → `GET /member/points`，回 `{ balance, page, pageSize, totalCount, items }`（紀錄新的在前）；`getRedemptionRules()` → `GET /member/points/rules`（只回上架中且券種啟用的規則，點數由小到大）；`redeemPoints(ruleId)` → `POST /member/points/redeem`，成功回 `{ memberCouponId, couponName, points, balance, expiresAt }`。
- `pages/PointCardPage.vue`：集點卡（`/member/points`，畫面 F6）。上方是一張「紙卡」（上緣印章橘條、點點紋、內圈虛線，顏色 token `$color-stamp`）：左上「CC SHOPPING · STAMP CARD」、右上大數字是目前點數、下面 8 格，8 格下面是進度條加一行「再 N 點可兌換「X」」（`findNextRedemption`：點數比目前多的規則裡最便宜的，沒有就整段不顯示；進度條 `getRedeemProgress`＝目前點數 / 該門檻）；中間「兌換」區塊（沒有上架的兌換項目時整塊不出現；讀取失敗只影響這塊，可重試），每個項目做成一張票（左邊票根寫要幾點，點數夠時票根變印章橘），本體寫券名、「無門檻．兌換後 60 天內有效」與按鈕（夠點數「5 點兌換」、不夠時停用寫「還差 3 點」），右上連到我的優惠券；點數紀錄是一條時間線（左邊圖示依 `getPointLedgerKind`：活動發點是印章橘的「＋」、收回／調整／兌換各一個線條圖示（`LEDGER_ICONS`）；右邊點數膠囊加綠、扣紅），每次 20 筆，「載入更多」接下一頁（`mergeLedgerPages` 以 `id` 去重，避免載入期間有新紀錄時 offset 分頁重複）。收回的紀錄可以點進該訂單。兌換送出後**不論成敗都關面板並重抓**第一頁紀錄與兌換項目（網路錯誤時伺服器可能已經換成功，不讓顧客停在面板上再按一次）；成功用 toast「「X」已放進「我的優惠券」」，409 依 `data.reason`（`insufficientPoints` / `ruleUnavailable`，`getRedeemRejection` / `formatRedeemRejection`）顯示原因。
  - **導覽教學**（`id: 'points'`，模擬練習：播放時顯示 `utils/pointDemo.js` 的 6 點示範集點卡、兩個兌換項目與紀錄，練習中不能開兌換面板）：載完第一次進來自動播，頁首「操作教學」可重看。4 步：紙卡（`data-tour="points-card"`）→ 兌換區塊（`points-redeem`，沒有上架項目就跳過）→ 點數紀錄（`points-ledger`）→ 底部發點說明（`points-notice`）。
- `components/RedeemSheet.vue`：兌換確認（畫面 F7，用 `AppModal` 底部面板，不用瀏覽器 `confirm()`）：標題「用 N 點兌換「X」？」、券面（共用 `coupon/components/CouponTicket.vue`，還沒發出所以用 `expiryText` 寫「兌換後 N 天內有效」）、兌換後剩餘點數、「兌換後不能取消；券會出現在「我的優惠券」」、取消／確認兌換；送出中不能關。
- `components/StampGrid.vue`：固定 8 格（4×2），點數 8 以內蓋幾格，超過 8 全滿、實際點數看大數字；格數和兌換門檻無關。蓋好的格子顯示印章圖 `src/assets/images/points/cc-stamp.png`（256×256 透明底 PNG，由設計原圖縮小；要換圖直接覆蓋這個檔），每格固定歪一點角度（`getStampTilt`，不用亂數，重新整理不會跳），進頁面時依序播「蓋下去」動畫（系統設定減少動態時不播）；沒蓋的格子是虛線圓圈加格號。
- `utils/pointDisplay.js`：`buildStampSlots`、`getStampTilt`、`formatPointDelta`（`+1` / `−5` / `0`）、每筆紀錄的標題與小字（`getPointLedgerTitle` / `getPointLedgerMeta` / 圖示種類 `getPointLedgerKind`，依 `shared/constants/pointLedger.js` 的原因：活動發點＝活動名、收回＝「活動名，訂單取消或退款收回」（點數已用掉、記 0 時另一句）、後台調整＝「點數調整」（原因是後台內部紀錄，後端不回）、兌換＝「兌換 券名」；日期用台灣時區）；兌換用的 `canRedeem` / `getRedeemShortfall` / `findNextRedemption` / `getRedeemProgress` / `formatRedeemTerms`（使用條件借 `coupon/utils/couponDisplay.formatCouponCondition`）/ `toRedeemTicket` / `getRedeemRejection` / `formatRedeemRejection`，`pointDisplay.test.js` 覆蓋。
- `routes.js`：定義 `/member/points`（掛在 `DefaultLayout`）。

> 點數怎麼發、怎麼收回、能不能兌換全部在後端（AdminAPI 後台發點、取消／退款時收回、兌換規則；WebAPI 兌換時在點數鎖裡算餘額、發券與扣點同一交易）；前端只顯示 `GET /member/points` 的結果，不自己加總，按鈕停用只是提示。`points` 依賴 `coupon` 的 `CouponTicket` 與 `couponDisplay`（領域相依，`coupon` 不 import `points`）。

### modules/order/

```text
src/modules/order/
├─ api/
│  └─ orderApi.js
├─ components/
│  ├─ BankReportPanel.vue
│  ├─ OrderCard.vue
│  ├─ OrderStageTabs.vue
│  ├─ OrderStatusBadge.vue
│  └─ StatusBadge.vue
├─ pages/
│  ├─ OrderDetailPage.vue
│  └─ OrderListPage.vue
├─ routes.js
├─ styles/
│  ├─ bank-report.scss
│  ├─ order-card.scss
│  ├─ order-detail.scss
│  ├─ order-list.scss
│  ├─ order-stage-tabs.scss
│  └─ status-badge.scss
└─ utils/
   ├─ bankReport.js
   ├─ orderDemo.js
   ├─ orderLineCards.js
   ├─ orderStages.js
   ├─ paymentStatus.js
   └─ shippingPaymentStatus.js
```

資料夾功能：

- `api/orderApi.js`：封裝訂單列表、訂單詳情、`createOrderFromCartItems()` 與 `reportBankLast5(id, bankLast5)`，打後端 `GET /orders`、`GET /orders/{id}`、`POST /orders`、`PUT /orders/{id}/bank-report`（皆需登入帶 token）。
- `pages/OrderListPage.vue`：訂單列表頁。讀取 `route.query.stage` 決定初始階段（會員中心捷徑使用），階段篩選是 `components/OrderStageTabs.vue` 的 4 顆 chips（單列、可橫向捲動）。
  - **導覽教學**（`id: 'orders'`，模擬練習：播放時顯示 `utils/orderDemo.js` 的兩張示範訂單）：第一次載完自動播，頁首「操作教學」可重看。3 步：進度分頁（`data-tour="order-stages"`）→ 搜尋（`order-search`）→ 第一張訂單卡（`order-card`，沒有訂單就跳過）。
- `utils/orderStages.js`：4 個分頁（尚未結單=狀態 1、尚未付款=2、**待出貨=3、4、5、6**、已完成=7、8 含取消）與狀態碼的分組、`normalizeOrderStage`、`buildOrderListQuery`、`countOrdersByStage`（會員中心徽章用）。**這份對照是後端 WebAPI `Application/Orders/OrderStages.cs` 的鏡像**：訂單列表由**後端**依請求的 `orderStage` 參數過濾（`buildOrderListQuery` 只負責帶參數，前端不過濾），只有會員中心的徽章是前端用本檔的 `countOrdersByStage` 對全部訂單計算；兩邊分組不一致就會出現「徽章有數字、點進去列表卻缺訂單」，所以本檔必須與後端保持一致。每個狀態 1 到 8 必須恰好屬於一個分頁。「待出貨」分頁卡片上的狀態標籤仍是各訂單的實際狀態（例如「商品已入庫」）。
- `pages/OrderDetailPage.vue`：訂單詳情簡版，接收 `id` route param。「未成團自行補日本境內運」依 `shippingFee > 0` 顯示需要／不需要，無運費時補運費付款狀態顯示不適用。有補運費時另列「補運費」一行；訂單總額顯示後端算好的 `order.grandTotal`。訂單編號是虛線框等寬字小標籤（同訂單卡）；商品明細面板做成收據：上緣細印章橘、品項之間虛線、總計前撕線＋兩端半圓缺口。第一欄最上方是 `components/BankReportPanel.vue`（匯款回報）；網址帶 `?report=bank`（Email / LINE 卡片的「回填匯款後五碼」連結、列表卡片的提示）時，載入後捲到這個區塊並聚焦輸入框。
- `components/BankReportPanel.vue`：匯款回報區塊，顯示應付總額（`grandTotal`）。顯示方式看 `utils/bankReport.js` 的 `getBankReportMode(order)`：`form`（後端 `canReportBank` 為 true：還沒回報直接顯示輸入框，回報過先顯示後五碼與「修改」）、`readonly`（不能再改但有回報過）、`hidden`（狀態 1、8，或沒回報又不能填）。輸入只留數字、全形轉半形，貼上整串帳號取最後 5 碼；送出 `reportBankLast5()` 成功後把回應的訂單交回頁面（付款狀態變「已回報匯款，確認中」），並用 `sendToOfficialAccount()` 不等結果地送「匯款回報」卡片（`orderLineCards.js` 的 `buildBankReportMessages`，條件同下單通知）。後端回 `409` 顯示「目前不能回報」、`400` 顯示格式錯。樣式在 `styles/bank-report.scss`：上緣細印章橘、應付金額 `$color-primary`、輸入框橘色虛線（只改平常狀態的框色，聚焦／錯誤時仍由 `.form-grid` 決定）。
- `utils/bankReport.js`：`normalizeBankLast5Input`、`isValidBankLast5`（剛好 5 位半形數字）、`getBankReportMode`、`getBankReportHint`（列表卡片提示：`todo` 還沒回報、`reported` 已回報確認中）。能不能填只看後端 `order.canReportBank`（WebAPI `BankReportRules.CanReport`：訂單狀態 2 且付款狀態 1 / 2），前端不自己用狀態碼推算（`bankReport.test.js` 覆蓋）。
- `components/OrderCard.vue`：訂單摘要卡片，顯示訂單編號、活動名稱、總金額、付款狀態、處理狀態、建立時間。外觀像收據：上緣細的印章橘、訂單編號是虛線框等寬字小標籤、總計那段用虛線撕線＋兩端半圓缺口（填 `$color-canvas`，卡片只放在頁面底色上）。**總金額用後端 `grandTotal`（= 商品 `total` − 優惠券 `discountAmount` + 補運費 `shippingFee`），前端不自行加總。** 可以回填匯款後五碼的訂單（`canReportBank`），卡片下方多一條提示（還沒回報 →「前往填寫」；已回報 → 後五碼與「確認中」），點了開訂單詳情 `?report=bank`。
- `components/OrderStageTabs.vue`：訂單頁的 4 個階段分頁（chips，單列、可橫向捲動），直接使用 `utils/orderStages.js` 的 `ORDER_STAGES`，樣式在 `styles/order-stage-tabs.scss`。
- `components/OrderStatusBadge.vue`：訂單狀態 badge（`status-pill` 膠囊：處理中類＝warn、已付款／完成＝success、取消＝danger、其他＝neutral），搭配 `shared/constants/orderStatus.js`（由狀態碼取 i18n label 與 badge variant）。
- `components/StatusBadge.vue`：純顯示用的通用 badge，只接 `variant` 與 `label` props、不認得任何狀態碼；`OrderDetailPage` 用它顯示付款狀態、補運費付款狀態等非訂單狀態，樣式與 `OrderStatusBadge` 共用 `styles/status-badge.scss`。
- `utils/paymentStatus.js`：`mapPaymentStatus(status)` 把後端 `paymentStatus`（`paid` 已付款 / `reported` 已回報匯款、確認中 / `unpaid` 待付款，其餘當 `unpaid`）對應成 i18n label key 與 badge variant（`paymentStatus.test.js` 覆蓋）。
- `utils/orderLineCards.js`：`buildNewOrderMessages(orders, { orderUrl })` 把 `POST /orders` 回傳的 `orders` 組成要給 `liff.sendMessages()` 的 LINE Flex 訊息（「新訂單」卡片，藍色標題）。一張訂單用 bubble：活動、訂單編號、出貨方式、商品（最多 3 項，其餘寫「等共 N 項」）、訂單金額（`grandTotal`），`orderUrl` 有回網址時加「查看訂單」按鈕；多張用 carousel，每張只放活動、編號、金額，最多 12 張，超過的寫在最後一張「另外還有 N 張」。`altText` 最多 400 字。不放地址、電話。`buildBankReportMessages(order, bankLast5)` 組「匯款回報」卡片（綠色標題），沒有訂單或後五碼回空陣列。卡片是給店家看的通知，文字固定繁體中文、不走 i18n（`orderLineCards.test.js` 覆蓋）。
- `utils/shippingPaymentStatus.js`：`mapShippingPaymentStatus(status)` 把後端 `shippingPaymentStatus`（`none` / `unpaid` / `paid`，其餘當 `unknown`）對應成 i18n label key 與 badge variant（`shippingPaymentStatus.test.js` 覆蓋）。
- `styles/order-detail.scss`：訂單詳情頁樣式（標題列、`order-detail__meta` 與資訊 grid）。
- `routes.js`：定義 `/orders` 與 `/orders/:id`。

> 訂單金額欄位：後端 `OrderResult` 回傳 `total`（商品）、`shippingFee`（補運費）、`shippingPaymentStatus`（none/unpaid/paid）、`discountAmount`（優惠券折抵，沒用券為 0）、`couponName`（用了哪張券由後端 JOIN 券種帶出目前名稱，沒用券為 `null`）與計算好的 `grandTotal`（= total − discountAmount + shippingFee）。前端一律顯示 `grandTotal`，衍生加總在後端完成。有折抵時：訂單詳情多列「商品小計」與「優惠券（名稱）−$X」；列表卡片在總金額下小字寫折抵；匯款回報區塊註明應付總額已扣優惠券；LINE 新訂單／匯款回報卡片多一列「優惠券」（`orderLineCards.js` 的 `discountRow`）。

### modules/auth/

```text
src/modules/auth/
├─ api/
│  └─ authApi.js
├─ pages/
│  ├─ AddFriendPage.vue
│  ├─ BlockedPage.vue
│  ├─ LineCallbackPage.vue
│  └─ LoginPage.vue
├─ routes.js
├─ stores/
│  └─ authStore.js
├─ utils/
│  ├─ loginFailure.js
│  └─ loginFailure.test.js
└─ styles/
   └─ auth-form.scss
```

資料夾功能：

- `api/authApi.js`：`loginWithLiff(accessToken)` → `POST /auth/line/login`（LIFF 登入）、`devLogin()` → `POST /auth/dev-login`（本地開發專用）、`checkAccount()` → `GET /member/profile`（開站確認帳號狀態，`skipAuthHandling`，由呼叫端分類錯誤）。
- `stores/authStore.js`：管理登入 session（`accessToken` + `user`），持久化於 localStorage `ccAnimateJapan.auth`；提供 `signInWithLiff(accessToken)`、`renewSession()`（401 靜默續期）、`refreshProfileInBackground()`（進站背景節流刷新 LINE profile）、`signInWithDev()`、`signOut()`。黑名單狀態也在這裡：`isBlocked()`／`markBlocked()`（記住 `ccAnimateJapan.auth.blocked` 並登出）、`redirectToBlocked()`、`verifyAccount()`（每次載入頁面確認一次 session）、`recheckBlocked()`（黑名單頁每次打開向伺服器重新確認）。登入成功會清掉黑名單標記。
- `utils/loginFailure.js`：`resolveLoginFailureRoute(error)`（router guard 的登入失敗導向，純函式、有測試；`accountDisabled` → `/auth/blocked`）與 `LOGIN_ERROR`（`/auth/login?error=` 的值：`liff`）。
- `pages/LoginPage.vue`：登入頁／重試入口（LIFF 流程主要由 router guard 驅動）。
- `pages/LineCallbackPage.vue`：LINE callback 防呆頁（LIFF 不走 OAuth callback，僅作降級導回）。
- `pages/AddFriendPage.vue`：非官方帳號好友時的加好友頁，連到 `VITE_LINE_ADD_FRIEND_URL`。有暫存的邀請碼（`shared/utils/pendingInvite.js`）時多一行「加好友後回來填會員資料，邀請碼已經幫你記住了」。
- `pages/BlockedPage.vue`：黑名單頁。只有說明與「聯絡 LINE 官方帳號」按鈕（`externalLinks.lineOfficial`），沒有回商城或登入入口；打開時呼叫 `authStore.recheckBlocked()`，後台已解除就導回首頁。
- `routes.js`：定義 `/auth/login`、`/auth/line/callback`、`/auth/add-friend`、`/auth/blocked`，並將 `/auth` redirect 到 login。

> 登入流程的編排（LIFF init／好友檢查／dev-login 分支）集中在 `src/router/index.js` 的 `beforeEach`，見「LINE LIFF 登入流程」一節。

### modules/member/

```text
src/modules/member/
├─ api/
│  └─ memberApi.js
├─ components/
│  ├─ AddressForm.vue
│  └─ ProfileForm.vue
├─ pages/
│  ├─ AddressBookPage.vue
│  ├─ MemberHomePage.vue
│  ├─ MemberInvitePage.vue
│  └─ ProfilePage.vue
├─ routes.js
├─ styles/
│  ├─ address-book.scss
│  ├─ address-form.scss
│  ├─ member-home.scss
│  └─ member-invite.scss
└─ utils/
   ├─ birthday.js
   ├─ birthday.test.js
   ├─ inviteCodeFormat.js
   ├─ inviteCodeFormat.test.js
   ├─ inviteDemo.js
   ├─ inviteDemo.test.js
   ├─ inviteProfile.js
   ├─ inviteProfile.test.js
   ├─ inviteShareText.js
   └─ inviteShareText.test.js
```

資料夾功能：

- `api/memberApi.js`：封裝會員資料、更新會員資料與地址清單 API；邀請好友（1D）`getMemberInvite()` → `GET /member/invite`、`checkInviteCode(code)` → `GET /member/invite/check?code=`（碼一定 `encodeURIComponent`）。
- `pages/MemberHomePage.vue`：會員中心首頁（`/member`）。最上面是會員卡（紙卡，頭像、名字、email，頭像用 `GET /member/profile` 的 `pictureUrl`（LINE 大頭貼，登入／背景刷新時同步），沒有、非 http(s) 或圖片載入失敗就退回名字首字；下半部「可用優惠券」「目前點數」兩格連到各自頁面；讀不到顯示「–」不顯示 0）；卡片右上角是邀請碼（`utils/inviteChip.js`；只在 `profile.inviteEnabled` 時打 `GET /member/invite`；按一下複製和邀請頁同一段文字，複製不了就進邀請頁；還沒填資料顯示「填資料領邀請碼」連到會員資料；和「MY PAGE」小標同一列、靠右，放不下才換列）；訂單階段是一列四格圖示捷徑（導向 `/orders?stage=`，有訂單時圖示右上角橘色數字，`aria-label` 帶筆數）；「會員資料與地址」（一列；常用地址在會員資料頁上方的分頁切換）／我的優惠券（徽章＝可使用張數，`coupon/api/couponApi` 的 `getMyCoupons('usable')`）／集點卡（徽章＝目前點數，`points/api/pointApi` 的 `getMyPoints({ pageSize: 1 })`，0 點不顯示）／邀請好友（只在 `profile.inviteEnabled` 時出現）／指南／公告選單與客服連結。
- `pages/MemberInvitePage.vue`：邀請好友頁（`/member/invite`，1D，畫面 F8）。顯示我的邀請碼（等寬字、分大小寫）、「複製邀請碼」「複製連結」（`utils/inviteShareText.js` 組整段邀請訊息 → `shared/utils/clipboard.js` 的 `copyText`；成功按鈕變「✓ 已複製」2 秒並出現提示，失敗就展開文字讓人長按複製；沒設 `VITE_LIFF_ID` 時組不出連結，「複製連結」不出現）、兩邊的獎勵券（`coupon/utils/couponDisplay` 的折扣與門檻文字）、已邀請的人（名字由後端遮字，最多回 100 筆，總數看 `invitedCount`）。外觀和集點卡同一套：邀請碼區塊是紙卡（上緣印章橘、點點紋、`member.invite.cardBrand` 小字），邀請碼框是橘色虛線；獎勵做成兩張小券（左側票根寫「你拿到」橘色／「好友拿到」黃色，有半圓缺口）；好友名單左邊是圓形頭像（遮字後名字的第一個字，`friendInitial`）＋名字與日期，右邊膠囊依 `friends[].rewarded`（邀請人拿到券了沒）顯示綠色「你已拿券」或灰色「等朋友付款」（好友的券在填碼存檔當下就發，邀請人的券等好友第一筆訂單付款後才發）；沒有好友時只顯示一句說明。`needsProfile=true`（姓名、Email、手機未填齊，還沒有邀請碼）時，邀請碼區塊換成「填完會員資料就能邀請朋友」＋「去填寫」（到會員資料頁），沒邀過人時好友名單也不出現。`enabled=false`（後台關閉）時只顯示說明與已邀請的人。
  - **導覽教學**（`id: 'invite'`，模擬練習：播放時顯示 `utils/inviteDemo.js` 的示範邀請碼與好友，練習中複製不動作）：真的資料 `enabled=true` 時載完第一次進來自動播（`needsProfile=true` 時先不自動播、不記成看過；`?tour=1` 重播照播），頁首「操作教學」可重看（關閉時兩者都沒有）。4 步：邀請碼紙卡（`data-tour="invite-code"`）→ 複製按鈕（`invite-share`）→ 獎勵（`invite-rewards`）→ 好友名單（`invite-friends`）。
- `pages/ProfilePage.vue`：會員資料頁。
- `pages/AddressBookPage.vue`：會員地址簿頁。「預設」標籤用 `stamp-pill`；編輯／刪除等按鈕滑過淡橘底（刪除滑過淡紅），樣式在 `styles/address-book.scss`。
- `components/ProfileForm.vue`：會員資料表單。生日選填（`<input type="date">`，範圍 1900-01-01～台灣今天）；後端 `birthdayLocked` 為 true（填過）就唯讀並提示「填錯請聯絡客服」，送出時不帶 `birthday`。`utils/birthday.js` 的 `toBirthdayPayload`：鎖住 → 不送、空白 → `null`（後端當「不改」）（`birthday.test.js` 覆蓋）。`ProfilePanel` 收到 400 時顯示後端訊息，送過生日就重拿會員資料。
- **邀請碼欄位（1D，畫面 F9）**：只在後端 `canEnterInviteCode=true` 時出現（沒有任何訂單（取消的也算）、沒被邀請過，且功能開著；填過會員資料不影響）；`autocapitalize="off"`、`autocorrect="off"`、`spellcheck="false"`、等寬字。`utils/inviteCodeFormat.js` 的 `isInviteCodeFormat` 和 WebAPI `InviteCodeRules` 同一組規則（10 碼、大寫小寫數字 `@ $ -` 各至少一個、去掉 `I O l o 0 1`），**格式對了才打 `invite/check`，而且停手 0.5 秒才送**（每分鐘只能 3 次）；打滿 10 碼或按儲存時才提示格式不對。檢查通過顯示「✓ 王＊明 的邀請碼．儲存後馬上拿到「券名」」。帶碼存檔成功時後端就發好友的券，回應帶 `issuedCouponName`（只有發券的那次有值），`ProfilePanel` 改提示「已儲存，「券名」已放進「我的優惠券」」；邀請人的券等好友第一筆訂單付款。`notFound` / `ownCode` 會擋住儲存（要改碼或清空），`tooManyAttempts`（429）與網路錯誤不擋（存檔時後端會再檢查）。`utils/inviteProfile.js` 的 `withInviteCode` 只在能填且有填時帶 `inviteCode`（不能填的人帶碼會整筆被 400 `alreadyUsed` 擋下）。
  - 暫存碼：`ProfilePanel` 打開時用 `resolvePendingInvite(profile)`：能填 → 帶入 `pendingInvite`；`inviteCodeClosedReason='alreadyUsed'` → 清掉暫存；`'disabled'` → 保留暫存（後台可能只是暫時關）。存檔成功時由 `forgetPendingInviteAfterSave` 清掉：帶了碼，或送出前欄位有出現、顧客清掉了（自己的碼、打錯或停用者的碼，否則每次打開會員資料頁都會再帶入）；欄位沒出現（`disabled`）時保留。
  - 從結帳頁提醒過來（`?checkout=活動 id`）時，存檔成功後回結帳頁（上一頁就是那張結帳頁時用 `router.back()`，否則 `router.replace`）；失敗或被擋留在本頁。`MemberCenterPage` 切分頁會保留 query。只改邀請碼、其他資料沒動也能存。
  - 檢查或存檔回 `alreadyUsed` / `disabled`：只在畫面上收起欄位（`inviteClosed`），不重拿會員資料，免得蓋掉還沒存的輸入；`alreadyUsed` 同時清暫存。帶碼存檔被擋時會員資料也沒存，提示文字用語系檔 `member.invite.reason.*`（和 WebAPI `InviteRejectReasons` 同一組值）。
- `utils/inviteShareText.js`：`buildInviteLink(buildLiffUrl(), code)` → `https://liff.line.me/{LIFF ID}?invite=`＋`encodeURIComponent(code)`；`buildInviteShareText({ mode, code, link, couponName }, t)` 組兩段邀請訊息（文字在 `member.invite.share.link` / `.code`）：都以「CC日本動漫代購歡迎你的加入！🎁」開頭；連結版網址自己一行放最後、後面不接字；邀請碼版碼放最後一行、不附網址也不附大小寫提醒（`inviteShareText.test.js` 用真的兩份語系檔檢查）。
- `components/AddressForm.vue`：地址表單。`useAddressDraft` 只在明確成功 reset token 後清空，API failure 保留完整輸入並保留目前物流方式。
- `components/AddressPanel.vue`：地址 mutation 共用 `useAddressBook` lock；save/default/delete 成功後以 GET reconciliation，mutation 開始即讓舊 reload response 失效。
- `routes.js`：定義 `/member`、`/member/profile` 與 `/member/addresses`。

模組定位：

- `member` 負責會員中心資料維護。

### modules/info/

```text
src/modules/info/
├─ components/
│  ├─ InfoArticle.vue
│  └─ TourGuideList.vue
├─ pages/
│  ├─ PrivacyPolicyPage.vue
│  ├─ PurchaseNoticePage.vue
│  ├─ TermsPage.vue
│  └─ UserGuidePage.vue
├─ routes.js
└─ styles/
   ├─ info-page.scss
   └─ tour-guide.scss
```

資料夾功能：

- `pages/*`：四個靜態內容頁——隱私權政策（`/privacy`）、服務條款（`/terms`）、購物須知（`/purchase-notice`）、使用指南（`/guide`）。
- `components/InfoArticle.vue`：這些頁面共用的文章版型（標題、更新日期、可展開收合的章節）。每節是一張卡片，展開中的那節（`.is-open`）左邊一條印章橘；開頭說明是奶油色底的提示框。預設 slot 放在開頭說明和章節之間。
- `components/TourGuideList.vue`：使用指南頁上方兩張清單卡。上面是「情境練習」：如何下單／如何使用優惠券／如何用點數兌換優惠券三列，連到 `/guide/practice/:flow`（`modules/tutorial`；key 要和 `tutorial/utils/practiceFlows.js` 一致）。下面是「功能操作教學」清單（左邊印章橘條的奶油紙卡；手機一欄、桌機兩欄，每列至少 56px）。首頁、購物車、我的訂單、許願池、我的優惠券、集點卡、邀請好友各一列，點了帶 `?tour=1` 到那一頁，載完後重播該頁導覽（見 `shared/composables/usePageTour.js`）。邀請好友和會員中心一樣只在 `profile.inviteEnabled` 時列出；使用指南是公開頁，所以只有 `authStore.isSessionValid()` 時才打 `getProfile()`（沒登入打會 401 被導去登入頁），其他項目點了會先走登入。這裡直接 import `modules/auth` 的 store 與 `modules/member` 的 API（和會員中心首頁一樣是例外）。
- `routes.js`：定義上述四條路由；路由名稱列在 `router/index.js` 的 `PUBLIC_ROUTE_NAMES`（路由守衛不要求先登入）。

### modules/tutorial/

```text
src/modules/tutorial/
├─ components/
│  ├─ PracticeCartScene.vue
│  ├─ PracticeCheckoutScene.vue
│  ├─ PracticeCouponsScene.vue
│  ├─ PracticeDoneScene.vue
│  ├─ PracticePointsScene.vue
│  └─ PracticeProductScene.vue
├─ pages/
│  └─ FlowPracticePage.vue
├─ routes.js
├─ styles/
│  ├─ flow-practice.scss
│  └─ practice-scene.scss
└─ utils/
   ├─ practiceData.js
   └─ practiceFlows.js
```

情境練習（使用指南頁「情境練習」清單連過來）：用示範資料一步一步帶顧客實際按一次「如何下單」「如何使用優惠券」「如何用點數兌換優惠券」。**整個模組不打任何 API**，不會真的下單、用券或扣點，所以是公開頁。

- `routes.js`：`/guide/practice/:flow`（`ROUTE_NAMES.GUIDE_PRACTICE`，列在 `PUBLIC_ROUTE_NAMES`）；`beforeEnter` 用 `isPracticeFlow` 擋掉不存在的練習，導回使用指南。
- `utils/practiceFlows.js`：每個練習有哪些步驟（純資料＋純函式，有測試）。每步 `{ key, scene, target, action?, interactive? }`：`scene` 決定畫面顯示哪個場景，`target` 是要亮起來的元素（畫面上的 `data-practice="..."`），`action` 表示要顧客自己按亮起來的按鈕才往下（說明框不顯示「下一步」），`interactive` 表示亮起來的區塊可以操作（改數量、選物流、選券）但用「下一步」繼續。顧客做過什麼（加進購物車、勾了活動、兌換了）不另外記，一律用 `hasPassedAction(steps, index, action)` 從目前步驟推，所以按「上一步」畫面也會退回當時的樣子；`nextIndexForAction` 決定場景發出 action 時跳到哪一步（導覽關掉後自己按也能往下走）。文字在語系檔 `tutorial.flows.{flow}.steps.{key}`。
- `utils/practiceData.js`：示範資料（活動、商品、購物車項目、物流、收件資料、優惠券、coupon-options、兌換項目、兌換到的券、送出後的訂單），形狀和真的 API 回應一樣，才能直接餵給真的元件；折扣在真的結帳是後端算，練習時用 `calculateCouponDiscount` 照同樣規則在前端估（有測試）。文字在 `tutorial.demo.*`。
- `pages/FlowPracticePage.vue`：頁首（回使用說明、標題）、「這是練習」提示條（第一步指它）、練習畫面。進頁 400ms 後自動開始；導覽被關掉時顯示「第 N / M 步」「從這一步繼續」「從頭開始」，畫面還能自己玩；練完顯示「再練一次」「回使用說明」與其他練習的連結。顧客可以改的（數量、備註、物流、收件、選券）存在頁面 state，其餘都由目前步驟算出來。導覽用 `shared/composables/appTour.js` 的 `createAppTour`，自己接管上一步／下一步：先換畫面、等一個 frame，再 `moveTo`（元素用函式，換完畫面才找）。練習畫面上的連結（例如訂單卡的「訂單明細」）一律在 capture 階段擋掉。
- `components/Practice*Scene.vue`：各場景，**盡量直接用商城真的元件**（`ProductCard`、`QuantityControl`、`CartItem`（`practice`）、`CartSummary`、`OfficialShippingCard`、`DeliveryMethodPicker`、`AddressPicker`、`CheckoutCouponPicker`、`OrderCard`、`CouponTicket`、`StampGrid`），只把資料換成示範的；只用 props／emit（`action`、`update { field, value }`）和頁面溝通。加入購物車、兌換確認用頁面內的面板代替彈窗（彈窗會蓋在導覽暗幕上面）。真的元件改版時，記得順手看一下情境練習還對不對（`data-practice`、元件 class `.product-card__buy`、`.cart-summary__submit`）。

## LINE LIFF 登入流程

進站（除登入相關路由外）需 LIFF 登入，邏輯集中在 `src/router/index.js` 的 `router.beforeEach`，能力由 `src/shared/composables/liffClient.js` 提供：

0. **黑名單**（導頁判斷裡最優先；guard 只有「記 `from=oa`、記邀請碼」排在它前面，`shared/utils/accountBlock.js` 的 `resolveBlockedNavigation`）：`authStore.isBlocked()`（localStorage `ccAnimateJapan.auth.blocked`）為 true 時，所有路由（含購物須知等公開說明頁）一律導 `/auth/blocked`；沒被標記的人進 `/auth/blocked` 導回首頁。
1. 已有 session（localStorage `ccAnimateJapan.auth` 有 `accessToken`）→ 這次載入頁面的第一次導頁先 `authStore.verifyAccount()`（打 `GET /member/profile`）向伺服器確認一次：HTTP 403 `accountDisabled` → 標記黑名單並導 `/auth/blocked`；HTTP 401（會員已不存在）→ 清 session 走下面的登入流程；網路錯誤等不確定的情況照常放行。之後換頁不再確認。放行時同時在背景呼叫 `authStore.refreshProfileInBackground()`（節流每 10 分鐘一次、不阻塞導頁、失敗不影響現有 session），重打 `POST /auth/line/login` 觸發後端 upsert，讓 `members.displayName`/`pictureUrl` 不會因 session 未過期而長期停在舊值（例如顧客換頭像後 DB 存的舊網址會 404）；這次續登若發現已被拉黑也會導 `/auth/blocked`。網址還帶 `liff.state` 時（LIFF 深連結，見下方）會先 `await ensureLiffReady()` 再放行，失敗只記 log。
2. **本地 dev-login**：`import.meta.env.DEV && VITE_DEV_AUTO_LOGIN === 'true'` 時，呼叫 `authStore.signInWithDev()`（打 `POST /auth/dev-login`，用 DB 第一筆有效會員發真實 JWT）直接進站。此分支只在 dev build 存在（正式 build 被 tree-shake 移除），後端非 Development 也回 404。
3. **LIFF 流程**：未設 `VITE_LIFF_ID` → 導 `/auth/login`；否則 `ensureLiffReady()` → 若 `!isLoggedIn()`：在 LINE app 內（`isInClient()`）改導登入頁避免卡白畫面，否則 `login(redirectUri)` 導向 LINE → `getFriendFlag()` 為 false（或後端 body 403 `notFriend`）導 `/auth/add-friend` → `authStore.signInWithLiff(getAccessToken())` 換後端 session。後端回 body 403 `accountDisabled`（會員在黑名單）時 `signInWithLiff` 會標記黑名單，導 `/auth/blocked`（**不**導加好友頁，他其實已是好友）。以上失敗導向集中在 `modules/auth/utils/loginFailure.js` 的 `resolveLoginFailureRoute()`。

登入成功後 `httpClient` request interceptor 自動帶 `Authorization: Bearer`；遇 401 會先嘗試靜默續期並重試，失敗才清掉 token 並重導登入頁；遇 HTTP 403 `accountDisabled`（瀏覽中途被拉黑）標記黑名單並導 `/auth/blocked`。

### 黑名單（後台「加入黑名單」）

- 後台把會員加入黑名單＝`members.isDelete = true`。後端：LINE 登入回 body 403 `accountDisabled`；需登入的端點回 **HTTP 403** `{ status: '403', message: 'accountDisabled' }`；公開端點把黑名單 token 當匿名。
- 前端用 localStorage `ccAnimateJapan.auth.blocked` 把訪客固定在 `/auth/blocked`，重新登入也一樣（登入時伺服器仍回 `accountDisabled`）。伺服器才是準：登入成功會清掉標記，黑名單頁每次打開也會 `recheckBlocked()` 重新確認，後台解除後下次打開就回首頁。
- 外部瀏覽器沒有 LINE 登入狀態時，黑名單頁無法確認，會清掉標記交給一般登入流程；登入時若仍是黑名單會再被導回來。
- 已知邊界：被拉黑**且**已不是官方帳號好友的會員，在從未被標記過的裝置上會先看到加好友頁（好友檢查在登入前），加好友後登入才會進黑名單頁。
- 本地開發想離開黑名單頁：DevTools 刪掉 localStorage `ccAnimateJapan.auth.blocked`（或後台解除黑名單後重新整理）。

### LIFF 深連結

從 `https://liff.line.me/{LIFF ID}/orders/1?from=oa` 打開時，LINE 先落在 endpoint `?liff.state=%2Forders%2F1%3Ffrom%3Doa`，要等 `liff.init()` 用 `location.replace` 轉到真正的頁面。所以 guard 在「已有 session」時，只要網址還帶 `liff.state`（`shared/utils/entrySource.js` 的 `hasPendingLiffState`）就先 `ensureLiffReady()`，不然會停在首頁。沒有 session 時 LIFF 流程本來就會 `ensureLiffReady()`。

### 邀請連結（1D）

邀請連結是 `https://liff.line.me/{LIFF ID}?invite=Kq7%40Xm3%24Tn`（碼 `encodeURIComponent`，`@`→`%40`、`$`→`%24`）。guard 每次導頁在 `rememberEntrySource` 之後馬上呼叫 `rememberPendingInvite(to.query)`（`shared/utils/pendingInvite.js`）：網址上的 `invite`，或還沒轉址的 `liff.state` 裡的 `invite`（`entrySource.js` 的 `readInviteParam`），存進 localStorage 7 天。一定要在導去 `/auth/add-friend` **之前**存：新朋友多半還不是好友，加完好友通常從官方帳號重新打開，網址上的碼已經不在了。到會員資料頁時自動帶入邀請碼欄位。清掉的時機：帶碼存檔成功（已綁定）；送出前邀請碼欄位有出現、而且存檔成功（沒帶碼也清，例如顧客把帶入的碼清掉）；`inviteCodeClosedReason='alreadyUsed'`，或檢查／存檔回 `alreadyUsed`。`disabled`、欄位沒出現時保留（見 `modules/member/`）。還能填邀請碼的人結帳時會看到提醒，和有沒有記住碼無關（見 `modules/checkout/`）。

### 送訊息到官方帳號（下單通知、匯款回報）

- 官方帳號的入口（圖文選單、卡片按鈕）網址都帶 `from=oa`。guard 每次導頁第一件事是 `rememberEntrySource(to.query)`：看到 `from=oa`（或 `liff.state` 裡有）就記在 sessionStorage `ccAnimateJapan.entryFromOfficialAccount`，之後站內網址沒有這個參數也算數；只會記上、不會清掉。
- `sendToOfficialAccount(messages)` 先 `await ensureLiffReady()`，再用 `canMessageOfficialAccount()` 確認三個條件都成立才 `liff.sendMessages()`：有記到 `from=oa`、`liff.getContext().type === 'utou'`（一對一聊天室；朋友或群組裡打開會送錯地方）、`liff.isApiAvailable('sendMessages')`（外部瀏覽器或顧客沒同意 `chat_message.write` 都不行）。不能送回 `false`；失敗只 `console.warn`、不丟錯。
- `CheckoutPage` 的 `placeOrder()` 在 `orders.length > 0` 時呼叫 `notifyOfficialAccount(orders)`：用 `order/utils/orderLineCards.js` 組「新訂單」卡片（「查看訂單」按鈕＝`buildLiffUrl('orders/{id}?from=oa')`），**不 await**，照原本流程 `cart.hydrate()` 後導去 `/orders`。部分活動建單失敗時只送成功的訂單。
- 訂單詳情的 `BankReportPanel` 回填後五碼成功後，同樣不 await 地送「匯款回報」卡片（`buildBankReportMessages(order, bankLast5)`，綠色標題：活動、訂單編號、帳號後五碼、應付總額）。成功提示只說「已收到匯款回報」，不宣稱 LINE 訊息有送到。
- LINE 端設定（LIFF scope `chat_message.write`、圖文選單連結加 `?from=oa`、回應設定開「聊天」）見 `../../plans/LINE_LIFF_MESSAGE_SETUP.md`。

## 依賴方向

建議維持以下依賴方向：

```text
app
  -> router
  -> layouts
  -> modules
  -> shared

router
  -> layouts
  -> modules routes
  -> shared constants
  -> modules auth store + shared liffClient（登入守衛）

layouts
  -> modules stores/components when needed
  -> shared

modules
  -> shared

shared
  -> 不依賴 modules
```

規則：

- `shared` 不能 import `modules`。**唯一的既有例外**：`shared/api/httpClient.js` 在處理 401 時以**動態 import** 取用 `modules/auth/stores/authStore`（以及 `app/router`），目的是避免與 authStore 形成循環相依；不要在其他 shared 檔案仿效。
- module 之間盡量不要直接互相 import；若真的有跨 module 共用需求，優先抽到 `shared`。既有的例外：`member/pages/MemberHomePage.vue` 直接 import `order/utils/orderStages`（`ORDER_STAGES`、`countOrdersByStage`）與 `order/api/orderApi`（`getOrders`）來計算會員中心的訂單徽章；`checkout/pages/CheckoutPage.vue` 直接使用 `member/api/memberApi`（物流方式、會員資料、地址）、`order/api/orderApi`（建單）、`order/utils/orderLineCards`（下單後送官方帳號的新訂單卡片）、`cart/stores/cartStore`（購物車與勾選狀態）與 `cart/utils/cartSelection`（`parseActivityIds`，解析結帳網址）、`coupon/api/couponApi`、`coupon/utils/couponPicker` 與 `coupon/components/CheckoutCouponPicker`（結帳選券）；`member/pages/MemberHomePage.vue` 也用 `coupon/api/couponApi`（可使用券張數徽章）；`member/pages/MemberInvitePage.vue` 用 `coupon/utils/couponDisplay`（邀請獎勵券的折扣、門檻與日期文字）；`modules/tutorial`（情境練習）刻意直接用 `cart`／`product`／`checkout`／`coupon`／`order`／`points` 的元件與純函式（練習畫面要和真的長得一樣），但只用 props／emit 與純函式，不碰這些模組的 API 與 store；`coupon/utils/couponDemo.js` 用 `couponDisplay` 的 `COUPON_STATUS`。若之後要整理，可把 `orderStages.js` 移到 `shared`。
- page 可以協調 store、API、route params 與元件，但應避免塞入過多可重用邏輯。
- component 應以 props/emit 為主要介面，避免直接知道太多外部狀態。
- API function 應隱藏 endpoint 細節，讓 page/store 呼叫語意化函式。

## 資料流

首頁資料流（各區塊各自取資料）：

```text
HomePage
  -> HomeOngoingActivities  -> activityStore.fetchActivities()        -> activityApi.getActivities()       -> GET /api/activities
  -> HomePopularActivities  -> activityStore.fetchPopularActivities() -> activityApi.getPopularActivities()-> GET /api/activities/popular
  -> HomeAnimateTypeRow     -> activityStore.fetchHomeWorks(10)        -> activityApi.getWorks(10)          -> GET /api/works?limit=10
  -> WorkListPage           -> activityStore.fetchAllWorks()           -> activityApi.getWorks()             -> GET /api/works
```

作品 drill-down 與活動商品資料流：

```text
WorkActivitiesPage
  -> activityStore.fetchActivitiesByWork(animateTypeId) -> activityApi.getActivities({ animateTypeId }) -> GET /api/activities?animateTypeId=...

ProductListPage
  -> productStore.fetchProductsByActivity(activityId)
       -> productApi.getProductsByActivity(activityId)  -> GET /api/activities/{id}/products
       -> activityStore.getOrFetchActivity(activityId)  -> 命中首頁快取則不打 API，未命中才 GET /api/activities/{id}
  -> ProductCard -> ProductAddDialog
```

購物車與訂單資料流（皆走後端、帶 JWT）：

```text
ProductAddDialog
  -> single-flight addToCart -> cartStore.addItem()
  -> cartApi.addCartItem() -> POST /cart/items（以伺服器回傳覆蓋本地）

CartPage
  -> cartStore.hydrate() -> GET /cart（每個 item 帶 activityOrderable）
  -> 勾選活動（cartStore.toggleActivity / setAllSelected）
  -> /checkout?activities=8,15

CheckoutPage
  -> cartStore.setSelection(parseActivityIds(route.query.activities))
  -> createOrderFromCartItems(cartStore.selection.items)
  -> POST /orders（後端只刪除成功建單的購物車項目）
  -> cartStore.hydrate() + cartStore.clearSelection()
  -> /orders（全部失敗則回 /cart）
```

官方出貨時程資料流：

```text
Activity API
  -> GET /api/activities（含 /popular /latest /ending-soon /animateTypeId）
  -> 直接回傳 officialShippingStartTime / officialShippingEndTime

Cart API
  -> GET /cart
  -> cartMapper 透過 item/group 轉換保留 activityIsPreOrder
  -> 同步保留 officialShippingStartTime / officialShippingEndTime
  -> 同步保留 activityOrderable（勾選與「活動已結束」標示用）

Order API
  -> GET /orders、GET /orders/{id}
  -> 透過 JOIN 以 activities 最新值補齊官方出貨欄位
  -> 不使用 orders/orderProducts 快照欄位
```

購物車初始 hydration 只由 `DefaultLayout` 擁有；`ensureHydrated()` 共享同一個 pending promise，登出／`clearCart()` 會使舊會員的延遲回覆不能寫回。完整 mutation queue、Checkout flush／等待仍屬 P1-4/P1-5，未由本項宣稱解決。

官方出貨顯示規則：

- `ProductListPage` 與 `OrderDetailPage` 顯示完整版。
- `ProductAddDialog`、`CheckoutPage` 與 `OrderCard` 顯示 compact 版。
- `CartPage` 只在可結帳的活動顯示 compact 版；已結束（`activityOrderable=false`）的活動不顯示。
- `HomeActivityCard` 不顯示。
- 現貨活動隱藏；預購活動同時有 start/end 時為 `ready`，缺漏時為 `pending`。
- 日期統一以 `Asia/Taipei` 格式化。

常見模式：

- 列表資料：由 module store 管理，例如 `activityStore`、`productStore`。
- 全站 UI 狀態：由 `shared/stores/uiStore.js` 管理。
- localStorage 持久化：透過 `shared/utils/storage.js` 封裝（例如登入 session）。

## API 層規則

API 層分兩種：

- 共用 API 基礎：`src/shared/api/`
- 業務 API endpoint：`src/modules/{module}/api/`

目前 API 檔案：

```text
src/shared/api/httpClient.js
src/shared/api/apiResponse.js
src/modules/activity/api/activityApi.js
src/modules/auth/api/authApi.js
src/modules/cart/api/cartApi.js
src/modules/member/api/memberApi.js
src/modules/order/api/orderApi.js
src/modules/product/api/productApi.js
src/modules/wishPool/api/wishPoolApi.js
```

規則：

- 所有 HTTP 呼叫一律透過 `httpClient`（已無 mock 分支）。
- 後端回傳統一包裝格式 `{ status, data, message }`，用 `unwrapApiResponse()` 解開（`status !== '200'` 丟錯）。
- API function 命名要描述業務意圖，例如 `getActivities()`、`getActivity()`、`getPopularActivities()`、`getWorks()`、`getProductsByActivity()`、`createOrderFromCartItems()`。

## Store 規則

Pinia store 放置位置：

- module 狀態：`src/modules/{module}/stores/`
- 全站共用狀態：`src/shared/stores/`

目前 store：

```text
src/modules/activity/stores/activityStore.js
src/modules/auth/stores/authStore.js
src/modules/cart/stores/cartStore.js
src/modules/product/stores/productStore.js
src/modules/wishPool/stores/wishPoolStore.js
src/shared/stores/appStore.js
src/shared/stores/uiStore.js
```

規則：

- store 管理跨元件共享或流程型狀態。
- 單一元件內部狀態保留在元件內，不必抽成 store。
- store action 可以呼叫 module API。
- store 不應處理 DOM 操作。
- 需要持久化時透過 shared storage helper，不直接散落 `localStorage` 呼叫。

## 測試檔

目前測試檔與被測程式放在同一個資料夾，用 Node 內建 `node:test` + `node:assert/strict`，以 `node --test` 執行（沒有 test script／測試框架）：

```text
src/layouts/useMobileMenu.test.js
src/modules/activity/composables/useWorksCatalog.test.js
src/modules/auth/utils/loginFailure.test.js
src/modules/cart/stores/cartHydration.test.js
src/modules/cart/utils/cartDemo.test.js
src/modules/cart/utils/cartMapper.test.js
src/modules/checkout/utils/checkoutDraft.test.js
src/modules/checkout/utils/couponCheckout.test.js
src/modules/coupon/utils/couponDemo.test.js
src/modules/coupon/utils/couponDisplay.test.js
src/modules/coupon/utils/couponPicker.test.js
src/modules/points/utils/pointDemo.test.js
src/modules/points/utils/pointDisplay.test.js
src/modules/home/utils/activityFilters.test.js
src/modules/home/utils/countdown.test.js
src/modules/home/utils/swipe.test.js
src/modules/member/composables/useAddressBook.test.js
src/modules/member/composables/useAddressDraft.test.js
src/modules/member/utils/birthday.test.js
src/modules/member/utils/inviteCodeFormat.test.js
src/modules/member/utils/inviteDemo.test.js
src/modules/member/utils/inviteProfile.test.js
src/modules/member/utils/inviteShareText.test.js
src/modules/order/utils/bankReport.test.js
src/modules/order/utils/orderLineCards.test.js
src/modules/order/utils/orderStages.test.js
src/modules/order/utils/paymentStatus.test.js
src/modules/order/utils/shippingPaymentStatus.test.js
src/modules/product/composables/useActivityProducts.test.js
src/modules/product/pages/ProductListPage.test.js
src/modules/tutorial/utils/practiceData.test.js
src/modules/tutorial/utils/practiceFlows.test.js
src/modules/wishPool/components/WishPoolForm.test.js
src/modules/wishPool/components/WishPoolImagePicker.test.js
src/modules/wishPool/pages/WishPoolPage.test.js
src/modules/wishPool/utils/wishPoolPayload.test.js
src/modules/wishPool/utils/wishPoolRules.test.js
src/shared/api/apiResponse.test.js
src/shared/components/CustomSelect.test.js
src/shared/composables/useSingleFlight.test.js
src/shared/constants/features.test.js
src/shared/constants/inputLimits.test.js
src/shared/constants/locales.test.js
src/shared/constants/quantity.test.js
src/shared/directives/focusBand.test.js
src/shared/directives/inView.test.js
src/shared/utils/accountBlock.test.js
src/shared/utils/activityOrderable.test.js
src/shared/utils/clipboard.test.js
src/shared/utils/countUp.test.js
src/shared/utils/date.test.js
src/shared/utils/debounce.test.js
src/shared/utils/entrySource.test.js
src/shared/utils/html.test.js
src/shared/utils/htmlRenderingGuard.test.js
src/shared/utils/inviteReminder.test.js
src/shared/utils/money.test.js
src/shared/utils/officialShipping.test.js
src/shared/utils/pageTour.test.js
src/shared/utils/pendingInvite.test.js
src/shared/utils/storage.test.js
```

規則：

- 純函式、資料轉換、重要業務規則優先補測試。
- 測試檔使用 `*.test.js` 命名，與來源檔 colocate。
- 若之後測試數量變多，可再補 Vitest 設定與集中測試 script。

## 新增功能的建議流程

新增一個業務模組時：

1. 在 `src/modules/{feature}/` 建立資料夾。
2. 建立 `pages/`，放 route page。
3. 視需要建立 `components/`、`api/`、`stores/`、`composables/`、`utils/`、`styles/`。
4. 建立 `routes.js`。
5. 在 `src/shared/constants/routes.js` 增加 route name。
6. 在 `src/router/index.js` 將 module routes 加入合適的 layout group。
7. 將畫面文字補到 `src/locales/zh-TW.json` 與 `src/locales/en.json`。
8. 對資料轉換、驗證、重要流程規則補測試。

新增 shared 能力時：

1. 先確認是否真的會被兩個以上 module 使用。
2. 放到 `shared/components`、`shared/composables`、`shared/utils`、`shared/constants`、`shared/stores` 或 `shared/api` 中合適的位置。
3. 避免 shared import module。
4. 若 shared helper 有分支邏輯，補上 colocated test。

## 命名規則

- Vue component：PascalCase，例如 `ProductCard.vue`。
- page component：以 `Page` 結尾，例如 `ProductListPage.vue`。
- composable：`useXxx.js`，例如 `useLoading.js`。
- Pinia store 檔案：`xxxStore.js`，匯出 `useXxxStore`。
- API 檔案：`xxxApi.js`。
- route name：集中在 `ROUTE_NAMES`。
- SCSS：依功能命名，使用 kebab-case，例如 `product-card.scss`。
- 測試檔：與來源檔同名加 `.test.js`。

## 環境變數

目前前端使用的環境變數（見 `.env.example`）：

- `VITE_API_BASE_URL`：前端呼叫 API 的 base URL。未設定時使用 `/api`。
- `VITE_API_PROXY_TARGET`：Vite dev server proxy `/api` 的目標，未設定時為 `http://localhost:5222`。
- `VITE_LIFF_ID`：LINE LIFF ID（= 後端 `Line:LiffId`）。未設定時 route guard 降級到 `/auth/login`；設定後進站走 LIFF 登入流程。
- `VITE_LINE_ADD_FRIEND_URL`：官方帳號加好友連結，非好友時的加好友頁用。
- `VITE_DEV_AUTO_LOGIN`：本地開發免 LINE 登入（`true`/`false`，預設 `false`）。僅在 `npm run dev`（`import.meta.env.DEV`）生效；設 `true` 時 route guard 改打後端 `POST /auth/dev-login` 快速登入，正式 build 會被 tree-shake 移除。

複製 `.env.example` 為 `.env.local` 後填值（`.env.local` 不進 git）；改 `.env.local` 後需重啟 `npm run dev` 才會生效。

注意：

- Vite 只會將 `VITE_` 開頭的環境變數暴露給前端程式。
- 不要把後端 secret、private key 或不可公開的 token 放進前端環境變數。

## 開發指令

```bash
npm install
npm run dev
npm run build
npm run preview

node --test                                  # 執行所有 *.test.js
node --test src/shared/api/apiResponse.test.js   # 執行單一測試檔
```

script 說明：

- `npm run dev`：啟動 Vite dev server，host 為 `0.0.0.0`。
- `npm run build`：建置正式環境檔案到 `dist/`。
- `npm run preview`：預覽 build 產物，host 為 `0.0.0.0`。

若需要指定本機 port：

```bash
npm run dev -- --host 127.0.0.1 --port 5174
```

## 未來可改善項目

- 補上正式測試 script，例如 Vitest，讓現有 `*.test.js` 可由 CI 執行。
- 補上端到端測試，覆蓋首頁、依作品逛、活動商品、加入購物車、送出訂單、訂單查詢與 LIFF 登入/好友檢查流程。
- 考慮增加商品詳情頁面（目前 MVP 無此功能）。
