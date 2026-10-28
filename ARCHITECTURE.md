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
/member                       會員中心首頁（訂單階段捷徑、個人資料、地址、指南入口）
/auth/login                   LINE 登入導向頁（LIFF 未配置時的降級頁）
/auth/line/callback           LINE callback 防呆頁（LIFF 流程不走 OAuth callback）
/auth/add-friend              非官方帳號好友時的加好友頁
```

> Route guard（`src/router/index.js` 的 `router.beforeEach`）：未登入（localStorage `ccAnimateJapan.auth` 無 `accessToken`）一律導 `/auth/login`；登入相關路由（login / line-callback / add-friend）放行。已設 `VITE_LIFF_ID` 時會在 guard 內啟動 LIFF 登入流程（需加官方好友才進站）；本地若 `import.meta.env.DEV && VITE_DEV_AUTO_LOGIN=true` 則改打後端 `POST /auth/dev-login` 快速登入。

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
- `images/`：放產品以外的前端靜態圖片，例如 banner、視覺素材、預設空狀態圖片。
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

- `DefaultLayout.vue`：正式商城一般頁面外框。包含 mobile-first 單行 sticky header、品牌 logo 與品牌名稱「CC日本動漫代購」、導覽、購物車 icon（標準購物車圖示，`NAV_ICONS.cart`，手機選單的「購物車」項目共用同一個 icon）與數量 badge、手機版漢堡選單（`useMobileMenu`）、`RouterView` 與 footer。頁首右側的語言切換按鈕（`LanguageSwitcher`）由 `SHOW_LANGUAGE_SWITCHER` 旗標控制，**目前隱藏**，見下方「styles/」的說明。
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
  /wish-pool                   -> wish pool（需 LINE 登入與加官方好友）

/auth                          -> AuthLayout
  /auth/login
  /auth/line/callback
  /auth/add-friend
```

路由命名：

- route name 統一放在 `src/shared/constants/routes.js` 的 `ROUTE_NAMES`。
- module 的 `routes.js` 只引用 `ROUTE_NAMES`，不要手寫散落的 route name 字串。
- 新增路由時，先補 route name，再補 module route，最後確認 `src/router/index.js` 是否需要加入對應 layout group。

## styles/

```text
src/styles/
├─ index.scss
├─ reset.scss
├─ utilities.scss
└─ variables.scss
```

資料夾功能：

- `reset.scss`：瀏覽器預設樣式重置。
- `variables.scss`：全域設計 token，例如顏色、間距、陰影、字體或斷點。
- `utilities.scss`：可跨頁面使用的 utility class。
- `index.scss`：全域樣式入口，集中引入 reset、variables、utilities，並定義基本元素樣式。

視覺設計依 `mobile-ui-preview/DESIGN-PLAN.md`（V1.2）：

- token：`$color-paper`、`$color-yellow`（主要 CTA）、`$color-danger`、`$radius-card/control/sheet`、`$shadow-card`、`$content-max`、`$font-sans`、`$font-number`。
- 共用 utility：`.page-head`、`.section-head`、`.panel`、`.text-link`、`.search-field`、`.ui-chips`／`.ui-chip`（`aria-selected`／`aria-pressed` 表示選取，`--wrap` 換行）、`.notice`（`--green`／`--rose`）、`.work-tiles`、`.card-grid`。
- 按鈕變體：`--primary`（黃）、`--dark`、`--secondary`、`--ghost`、`--line`。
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
- `apiResponse.js`：提供 `unwrapApiResponse()` 與 `ApiResponseError`，處理後端包裝格式 `{ status, data, message }`；`status !== '200'` 時丟出帶 `apiStatus` 的 `ApiResponseError`（呼叫端／router 可依狀態碼分流，例如 403 → 加好友頁），成功時回傳 `data`。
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
└─ OfficialShippingCard.vue
```

- `AppButton`：共用按鈕元件。
- `AppCarousel`：共用水平輪播／捲動容器，首頁多個區塊使用。
- `AppEmpty`：空狀態元件。
- `AppLoading`：載入狀態元件。
- `AppModal`：共用 modal 元件，目前被商品加入購物車 dialog 使用。
- `AppPrice`：金額顯示元件。
- `CustomSelect`：下拉控制項 shared shell，提供 listbox/option、鍵盤導航與外部點擊關閉語義。
- `AppToast`：全站 toast 顯示容器，搭配 `shared/stores/uiStore.js`。
- `OfficialShippingCard`：統一顯示預購活動的官方出貨時程，支援完整與 compact 版型。

### shared/composables/

```text
src/shared/composables/
├─ liffClient.js
├─ useConfirm.js
├─ useLoading.js
└─ usePagination.js
```

- `liffClient.js`：封裝 LINE LIFF SDK，供 router guard 與 auth store 使用：`isLiffConfigured()`（檢查 `VITE_LIFF_ID`）、`ensureLiffReady()`（幂等 `liff.init()`）、`isLoggedIn()`、`login(redirectUri)`（外部瀏覽器導向 LINE）、`getFriendFlag()`（官方帳號好友）、`getAccessToken()`、`buildLiffUrl(path)`（`https://liff.line.me/{LIFF ID}/{path}`，未設定回 `null`）。送訊息到官方帳號：`rememberEntrySource(query)`（進站帶 `from=oa` 就記在 sessionStorage）、`canMessageOfficialAccount()`、`sendToOfficialAccount(messages)`（規則見「LINE LIFF 登入流程」）。
- `useConfirm.js`：封裝確認對話框流程。
- `useLoading.js`：封裝 loading 狀態控制。
- `usePagination.js`：封裝分頁狀態與計算。

### shared/constants/

```text
src/shared/constants/
├─ addressKind.js
├─ externalLinks.js
├─ features.js
├─ features.test.js
├─ groupBuy.js
├─ inputLimits.js
├─ inputLimits.test.js
├─ locales.js
├─ locales.test.js
├─ orderStatus.js
├─ quantity.js
├─ quantity.test.js
└─ routes.js
```

- `routes.js`：集中管理 `ROUTE_NAMES`（含 `WORK_LIST`、`WORK_ACTIVITIES`）。
- `orderStatus.js`：訂單狀態代碼、狀態翻譯 key、badge variant 與 helper。
- `addressKind.js`：物流方式的地址類型 `ADDRESS_KIND`（1 賣貨便取貨、2 面交免地址、3 宅配）與 `requiresAddress()`，後端 `deliveryTypes.addressKind` 的鏡像。
- `groupBuy.js`：開團狀態 `GROUP_BUY_STATUS`（`NotRequired` / `Recruiting` / `Formed` / `Failed`）與運費模式 `SHIPPING_MODE`（`PerItemPrepaid` / `FreeOverAmount` / `NoShipping`），後端的鏡像。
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
└─ index.scss
```

放 shared UI pattern 或 shared component 需要的共同樣式入口，由 `src/app/main.js` 全域載入。

### shared/utils/

```text
src/shared/utils/
├─ activityOrderable.js
├─ date.js
├─ debounce.js
├─ entrySource.js
├─ html.js
├─ money.js
├─ officialShipping.js
├─ storage.js
└─ validation.js
```

- `activityOrderable.js`：`isActivityOrderable(activity)` 僅在活動 `status === 1`（進行中）時回傳可下單。
- `date.js`：日期與日期時間格式化 helper。
- `debounce.js`：`debounce(fn, wait = 300)`，回傳的函式帶 `.cancel()`（`debounce.test.js` 覆蓋）。
- `entrySource.js`：`isOfficialAccountEntry(query)` 判斷進站網址是否帶 `from=oa`（也會從還沒轉址的 `liff.state` 裡找）；`hasPendingLiffState(query)` 判斷網址是否還帶 `liff.state`（LIFF 深連結還沒轉到真正頁面）。見「LINE LIFF 登入流程」的深連結與官方帳號訊息（`entrySource.test.js` 覆蓋）。
- `html.js`：商品說明（受限 HTML）的清洗與轉純文字，**不依賴 DOM**（`html.test.js` 以 node:test 覆蓋 XSS 案例）。`sanitizeHtml(value)` 只留 `P/BR/STRONG/B/EM/I/U/UL/OL/LI/DIV` 且去掉全部屬性，`script`/`style` 連內容一起刪，其餘標籤拆掉只留文字，不是標籤的 `<` 轉成 `&lt;`，未閉合的標籤／註解會丟掉後面全部內容，輸出標籤一定成對；`stripHtml(value)` 回傳純文字（`<br>`、`</p>`、`</div>`、`</li>` 等換行，解 `&amp; &lt; &gt; &nbsp; &quot; &#39;`）。凡是要把後端的 HTML 字串 `v-html` 出來，都必須先過 `sanitizeHtml`。**白名單必須與 AdminClient `src/shared/utils/html.js` 的 `allowedTags` 一致**（後台編輯器新增標籤時，前台要同步，否則新標籤會被默默拆掉、只剩文字）；兩邊同名的 `stripHtml` 行為不同（後台收合成單行、前台保留換行）。放在 `shared/utils` 是因為它是無 DOM、無業務知識的通用工具（後台同樣放在 shared），目前的使用者都在 `product` 模組。
- `money.js`：金額格式化 helper。
- `officialShipping.js`：`getOfficialShippingDisplay({ isPreOrder, startTime, endTime }, locale)` 回傳 `hidden` / `pending` / `ready`，並固定以 `Asia/Taipei` 格式化日期。
- `storage.js`：localStorage/sessionStorage 讀寫封裝。
- `validation.js`：表單驗證 helper，例如必填、email 格式。

## modules/

```text
src/modules/
├─ activity/
├─ auth/
├─ cart/
├─ checkout/
├─ home/
├─ info/
├─ member/
├─ order/
├─ product/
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
   ├─ wishPoolPayload.js
   ├─ wishPoolPayload.test.js
   ├─ wishPoolRules.js
   └─ wishPoolRules.test.js
```

資料夾功能：

- `api/wishPoolApi.js`：封裝 `GET /wish-pools`、`GET /wish-pools/animate-types`、`POST /wish-pools` 與 `POST /wish-pools/{id}/reaction`，所有回應先經 `unwrapApiResponse()`；新增使用原生 `FormData`，欄位為 `AnimateTypeId`、`ActivityName`、`ProductUrl`、可選的 `ImageFile`。
- `stores/wishPoolStore.js`：以 `useServerPagination` 管理每頁 12 筆許願，使用 `useSingleFlight` 防止重複新增，reaction 以 item id 管理 pending，成功只套用 API 回傳的 `reacted` 與 `reactionCount`。
- `components/WishPoolForm.vue`、`WishPoolImagePicker.vue`、`WishPoolCard.vue`：`WishPoolForm` 負責許願欄位狀態與表單送出，`WishPoolImagePicker` 負責圖片選擇與預覽 tile，`WishPoolCard` 負責單筆許願呈現。前端不顯示許願者資訊、留言串或子留言，不推論開團狀態。
- `pages/WishPoolPage.vue`、`routes.js`：提供 `/wish-pool`，掛在 `DefaultLayout`，沿用 router 的 LINE／LIFF 登入與加好友守衛。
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
│  ├─ HomeOngoingActivities.vue
│  └─ HomePopularActivities.vue
├─ config/
│  └─ homeBanners.js
├─ pages/
│  └─ HomePage.vue
├─ routes.js
├─ styles/
│  └─ *.scss
└─ utils/
   └─ activityFilters.js
```

資料夾功能：

- `pages/HomePage.vue`：首頁，由下列區塊元件組合，並以「可預購／現貨」篩選 chip 過濾進行中活動。
- `components/HomeBannerCarousel.vue`：輪播 banner（資料來自 `config/homeBanners.js`）。
- `components/HomeCategoryChips.vue`：可用狀態篩選 chip。
- `components/HomePopularActivities.vue`：「熱門活動」區塊，mount 時 `fetchPopularActivities(5)`。
- `components/HomeAnimateTypeRow.vue`：「依作品逛」區塊，mount 時 `fetchHomeWorks(10)`；完整作品頁另以 `fetchAllWorks()` 取資料，不共用 preview cache。圈圈為作品圖片圓形頭像＋名稱＋活動檔數徽章（`work.imageUrl`，無圖退回名稱首字），`WorkListPage` 同款。
- `components/HomeOngoingActivities.vue`：進行中活動列表，由 HomePage 傳入篩選後的活動。
- `components/HomeActivityCard.vue`：首頁活動卡片（含作品標籤、預購／現貨 badge、排名），由熱門、進行中、作品頁共用。
- `config/homeBanners.js`：首頁輪播 banner 設定（圖片放 `src/assets/images/banners/`）。`HomeBannerCarousel` 依陣列長度運作、不寫死張數：增減 banner 只需改此檔並增刪圖檔；只有 1 張時隱藏箭頭與圓點，空陣列時整個輪播區隱藏。
- `utils/activityFilters.js`：`filterByAvailability()` 等首頁活動篩選純函式（依 `isPreOrder`）。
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
- `pages/ProductListPage.vue`：活動商品頁，路由為 `/activities/:activityId/products`。
- `components/ProductCard.vue`：商品卡片，顯示圖片、分類、名稱、價格、商品說明的純文字摘要（`stripHtml(product.note)`，兩行截斷，清洗後為空則不顯示）與加入購物車按鈕。
- `components/ProductAddDialog.vue`：加入購物車 dialog，先顯示完整商品說明（`product-add-dialog__description`，`sanitizeHtml` 後 `v-html`，清洗後無文字則整塊不渲染），再讓顧客選數量、填訂購備註，確認後交給 cart store；`isAdding` pending 時立即 disabled 且 confirm early-return。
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
- `pages/CartPage.vue`：購物車頁。進頁時呼叫 `cartStore.hydrate()` 重拿一次購物車，讓活動是否已結束以當下為準。上方「全選 / 取消全選」按鈕與「已選 N 個活動」；每個活動標題前有勾選框，後端標示不能結帳的活動整塊灰底（商品圖維持原色）、右上角以紅色「已結束」標籤取代活動小計、標題下一行說明可自行刪除商品、不顯示官方出貨期間卡片、勾選框停用、「全選」會跳過；該活動的商品以 `CartItem` 的 `locked` 呈現：數量不能改、刪除鈕紅色凸顯（第一版不提供整個活動移除，顧客可逐件刪除）。勾選 2 個以上活動時提示會拆成幾張訂單。「前往結帳」導向 `/checkout?activities=<勾選的活動編號>`。
- `components/CartItem.vue`：單筆購物車項目，顯示商品名稱、活動名稱、單價、數量、備註、小計與刪除。prop `locked`（活動已結束）時數量控制停用、刪除鈕改紅色凸顯。
- `components/CartSummary.vue`：購物車摘要，只算勾選的活動：已選活動數、總數量、小計；一個都沒勾時「前往結帳」停用並提示「請先勾選要結帳的活動」（購物車裡的活動都已結束時改提示沒有可結帳的活動）。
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
└─ routes.js
```

資料夾功能：

- `pages/CheckoutPage.vue`：結帳頁（`/checkout?activities=8,15`，沿用 `DefaultLayout`）。要結帳的活動**以網址為準**：進頁時用 `parseActivityIds(route.query.activities)` 寫回 `cartStore.setSelection()`，已不在購物車或已不能結帳的活動會被略過；一個都不剩就提示「請先勾選要結帳的活動」並導回購物車，**絕不退回成整台購物車結帳**。摘要只列勾選的活動與其數量、小計，並有「修改要結帳的活動」連結回購物車（勾選保留）。同時載入物流方式、會員資料與地址簿，顧客選物流方式與收件地址（依 `addressKind` 決定是否需要地址）後，以 `cartStore.selection.items` 呼叫 `order/api/orderApi.js` 的 `createOrderFromCartItems()` 建單（`POST /orders`，依活動拆單、部分成功）；送出有結果後（重拿購物車之後）清空勾選（失敗的活動回到購物車且不勾選），有任何一張訂單成立時不等結果地送「新訂單」卡片到官方帳號（見「送訊息到官方帳號」），再導向 `/orders`；送出出錯（例如 409）重拿購物車後若勾選的活動都已不能結帳，就導回購物車重選；會員 email / 姓名 / 電話未填完整時導去會員資料頁補齊。
- `components/DeliveryMethodPicker.vue`：物流方式選擇（props `deliveryTypes`，v-model 為物流方式 id）。
- `components/AddressPicker.vue`：已存地址選擇（props `addresses`，v-model 為地址 id）。
- `routes.js`：定義 `/checkout`。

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
   ├─ orderLineCards.js
   ├─ orderStages.js
   ├─ paymentStatus.js
   └─ shippingPaymentStatus.js
```

資料夾功能：

- `api/orderApi.js`：封裝訂單列表、訂單詳情、`createOrderFromCartItems()` 與 `reportBankLast5(id, bankLast5)`，打後端 `GET /orders`、`GET /orders/{id}`、`POST /orders`、`PUT /orders/{id}/bank-report`（皆需登入帶 token）。
- `pages/OrderListPage.vue`：訂單列表頁。讀取 `route.query.stage` 決定初始階段（會員中心捷徑使用），階段篩選是 `components/OrderStageTabs.vue` 的 4 顆 chips（單列、可橫向捲動）。
- `utils/orderStages.js`：4 個分頁（尚未結單=狀態 1、尚未付款=2、**待出貨=3、4、5、6**、已完成=7、8 含取消）與狀態碼的分組、`normalizeOrderStage`、`buildOrderListQuery`、`countOrdersByStage`（會員中心徽章用）。**這份對照是後端 WebAPI `Application/Orders/OrderStages.cs` 的鏡像**：訂單列表由**後端**依請求的 `orderStage` 參數過濾（`buildOrderListQuery` 只負責帶參數，前端不過濾），只有會員中心的徽章是前端用本檔的 `countOrdersByStage` 對全部訂單計算；兩邊分組不一致就會出現「徽章有數字、點進去列表卻缺訂單」，所以本檔必須與後端保持一致。每個狀態 1 到 8 必須恰好屬於一個分頁。「待出貨」分頁卡片上的狀態標籤仍是各訂單的實際狀態（例如「商品已入庫」）。
- `pages/OrderDetailPage.vue`：訂單詳情簡版，接收 `id` route param。「未成團自行補日本境內運」依 `shippingFee > 0` 顯示需要／不需要，無運費時補運費付款狀態顯示不適用。有補運費時另列「補運費」一行；訂單總額顯示後端算好的 `order.grandTotal`。第一欄最上方是 `components/BankReportPanel.vue`（匯款回報）；網址帶 `?report=bank`（Email / LINE 卡片的「回填匯款後五碼」連結、列表卡片的提示）時，載入後捲到這個區塊並聚焦輸入框。
- `components/BankReportPanel.vue`：匯款回報區塊，顯示應付總額（`grandTotal`）。顯示方式看 `utils/bankReport.js` 的 `getBankReportMode(order)`：`form`（後端 `canReportBank` 為 true：還沒回報直接顯示輸入框，回報過先顯示後五碼與「修改」）、`readonly`（不能再改但有回報過）、`hidden`（狀態 1、8，或沒回報又不能填）。輸入只留數字、全形轉半形，貼上整串帳號取最後 5 碼；送出 `reportBankLast5()` 成功後把回應的訂單交回頁面（付款狀態變「已回報匯款，確認中」），並用 `sendToOfficialAccount()` 不等結果地送「匯款回報」卡片（`orderLineCards.js` 的 `buildBankReportMessages`，條件同下單通知）。後端回 `409` 顯示「目前不能回報」、`400` 顯示格式錯。樣式在 `styles/bank-report.scss`。
- `utils/bankReport.js`：`normalizeBankLast5Input`、`isValidBankLast5`（剛好 5 位半形數字）、`getBankReportMode`、`getBankReportHint`（列表卡片提示：`todo` 還沒回報、`reported` 已回報確認中）。能不能填只看後端 `order.canReportBank`（WebAPI `BankReportRules.CanReport`：訂單狀態 2 且付款狀態 1 / 2），前端不自己用狀態碼推算（`bankReport.test.js` 覆蓋）。
- `components/OrderCard.vue`：訂單摘要卡片，顯示訂單編號、活動名稱、總金額、付款狀態、處理狀態、建立時間。**總金額用後端 `grandTotal`（= 商品 `total` + 補運費 `shippingFee`），前端不自行加總。** 可以回填匯款後五碼的訂單（`canReportBank`），卡片下方多一條提示（還沒回報 →「前往填寫」；已回報 → 後五碼與「確認中」），點了開訂單詳情 `?report=bank`。
- `components/OrderStageTabs.vue`：訂單頁的 4 個階段分頁（chips，單列、可橫向捲動），直接使用 `utils/orderStages.js` 的 `ORDER_STAGES`，樣式在 `styles/order-stage-tabs.scss`。
- `components/OrderStatusBadge.vue`：訂單狀態 badge，搭配 `shared/constants/orderStatus.js`（由狀態碼取 i18n label 與 badge variant）。
- `components/StatusBadge.vue`：純顯示用的通用 badge，只接 `variant` 與 `label` props、不認得任何狀態碼；`OrderDetailPage` 用它顯示付款狀態、補運費付款狀態等非訂單狀態，樣式與 `OrderStatusBadge` 共用 `styles/status-badge.scss`。
- `utils/paymentStatus.js`：`mapPaymentStatus(status)` 把後端 `paymentStatus`（`paid` 已付款 / `reported` 已回報匯款、確認中 / `unpaid` 待付款，其餘當 `unpaid`）對應成 i18n label key 與 badge variant（`paymentStatus.test.js` 覆蓋）。
- `utils/orderLineCards.js`：`buildNewOrderMessages(orders, { orderUrl })` 把 `POST /orders` 回傳的 `orders` 組成要給 `liff.sendMessages()` 的 LINE Flex 訊息（「新訂單」卡片，藍色標題）。一張訂單用 bubble：活動、訂單編號、出貨方式、商品（最多 3 項，其餘寫「等共 N 項」）、訂單金額（`grandTotal`），`orderUrl` 有回網址時加「查看訂單」按鈕；多張用 carousel，每張只放活動、編號、金額，最多 12 張，超過的寫在最後一張「另外還有 N 張」。`altText` 最多 400 字。不放地址、電話。`buildBankReportMessages(order, bankLast5)` 組「匯款回報」卡片（綠色標題），沒有訂單或後五碼回空陣列。卡片是給店家看的通知，文字固定繁體中文、不走 i18n（`orderLineCards.test.js` 覆蓋）。
- `utils/shippingPaymentStatus.js`：`mapShippingPaymentStatus(status)` 把後端 `shippingPaymentStatus`（`none` / `unpaid` / `paid`，其餘當 `unknown`）對應成 i18n label key 與 badge variant（`shippingPaymentStatus.test.js` 覆蓋）。
- `styles/order-detail.scss`：訂單詳情頁樣式（標題列、`order-detail__meta` 與資訊 grid）。
- `routes.js`：定義 `/orders` 與 `/orders/:id`。

> 訂單金額欄位：後端 `OrderResult` 回傳 `total`（商品）、`shippingFee`（補運費）、`shippingPaymentStatus`（none/unpaid/paid）與計算好的 `grandTotal`（= total + shippingFee）。前端一律顯示 `grandTotal`，衍生加總在後端完成。

### modules/auth/

```text
src/modules/auth/
├─ api/
│  └─ authApi.js
├─ pages/
│  ├─ AddFriendPage.vue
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

- `api/authApi.js`：`loginWithLiff(accessToken)` → `POST /auth/line/login`（LIFF 登入）、`devLogin()` → `POST /auth/dev-login`（本地開發專用）。
- `stores/authStore.js`：管理登入 session（`accessToken` + `user`），持久化於 localStorage `ccAnimateJapan.auth`；提供 `signInWithLiff(accessToken)`、`renewSession()`（401 靜默續期）、`refreshProfileInBackground()`（進站背景節流刷新 LINE profile）、`signInWithDev()`、`signOut()`。
- `utils/loginFailure.js`：`resolveLoginFailureRoute(error)`（router guard 的登入失敗導向，純函式、有測試）與 `LOGIN_ERROR`（`/auth/login?error=` 的值：`liff`、`disabled`）。
- `pages/LoginPage.vue`：登入頁／重試入口（LIFF 流程主要由 router guard 驅動）。`?error=disabled` 時顯示「此帳號目前無法使用，如有疑問請聯絡客服。」並隱藏登入按鈕（帳號被後台停用，重試也只會回到這裡）。
- `pages/LineCallbackPage.vue`：LINE callback 防呆頁（LIFF 不走 OAuth callback，僅作降級導回）。
- `pages/AddFriendPage.vue`：非官方帳號好友時的加好友頁，連到 `VITE_LINE_ADD_FRIEND_URL`。
- `routes.js`：定義 `/auth/login`、`/auth/line/callback`、`/auth/add-friend`，並將 `/auth` redirect 到 login。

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
│  └─ ProfilePage.vue
├─ routes.js
└─ styles/
   ├─ address-book.scss
   ├─ address-form.scss
   └─ member-home.scss
```

資料夾功能：

- `api/memberApi.js`：封裝會員資料、更新會員資料與地址清單 API。
- `pages/MemberHomePage.vue`：會員中心首頁（`/member`），提供訂單階段捷徑（導向 `/orders?stage=`）、個人資料／地址／指南／公告選單與客服連結。
- `pages/ProfilePage.vue`：會員資料頁。
- `pages/AddressBookPage.vue`：會員地址簿頁。
- `components/ProfileForm.vue`：會員資料表單。
- `components/AddressForm.vue`：地址表單。`useAddressDraft` 只在明確成功 reset token 後清空，API failure 保留完整輸入並保留目前物流方式。
- `components/AddressPanel.vue`：地址 mutation 共用 `useAddressBook` lock；save/default/delete 成功後以 GET reconciliation，mutation 開始即讓舊 reload response 失效。
- `routes.js`：定義 `/member`、`/member/profile` 與 `/member/addresses`。

模組定位：

- `member` 負責會員中心資料維護。

### modules/info/

```text
src/modules/info/
├─ components/
│  └─ InfoArticle.vue
├─ pages/
│  ├─ PrivacyPolicyPage.vue
│  ├─ PurchaseNoticePage.vue
│  ├─ TermsPage.vue
│  └─ UserGuidePage.vue
├─ routes.js
└─ styles/
   └─ info-page.scss
```

資料夾功能：

- `pages/*`：四個靜態內容頁——隱私權政策（`/privacy`）、服務條款（`/terms`）、購物須知（`/purchase-notice`）、使用指南（`/guide`）。
- `components/InfoArticle.vue`：這些頁面共用的文章版型（標題、更新日期、可展開收合的章節）。
- `routes.js`：定義上述四條路由；路由名稱列在 `router/index.js` 的 `PUBLIC_ROUTE_NAMES`（路由守衛不要求先登入）。

## LINE LIFF 登入流程

進站（除登入相關路由外）需 LIFF 登入，邏輯集中在 `src/router/index.js` 的 `router.beforeEach`，能力由 `src/shared/composables/liffClient.js` 提供：

1. 已有 session（localStorage `ccAnimateJapan.auth` 有 `accessToken`）→ 放行；同時在背景呼叫 `authStore.refreshProfileInBackground()`（節流每 10 分鐘一次、不阻塞導頁、失敗不影響現有 session），重打 `POST /auth/line/login` 觸發後端 upsert，讓 `members.displayName`/`pictureUrl` 不會因 session 未過期而長期停在舊值（例如顧客換頭像後 DB 存的舊網址會 404）。網址還帶 `liff.state` 時（LIFF 深連結，見下方）會先 `await ensureLiffReady()` 再放行，失敗只記 log。
2. **本地 dev-login**：`import.meta.env.DEV && VITE_DEV_AUTO_LOGIN === 'true'` 時，呼叫 `authStore.signInWithDev()`（打 `POST /auth/dev-login`，用 DB 第一筆有效會員發真實 JWT）直接進站。此分支只在 dev build 存在（正式 build 被 tree-shake 移除），後端非 Development 也回 404。
3. **LIFF 流程**：未設 `VITE_LIFF_ID` → 導 `/auth/login`；否則 `ensureLiffReady()` → 若 `!isLoggedIn()`：在 LINE app 內（`isInClient()`）改導登入頁避免卡白畫面，否則 `login(redirectUri)` 導向 LINE → `getFriendFlag()` 為 false（或後端 body 403 `notFriend`）導 `/auth/add-friend` → `authStore.signInWithLiff(getAccessToken())` 換後端 session。後端回 403 `accountDisabled`（會員被後台停用）時**不**導加好友頁（他其實已是好友），改導 `/auth/login?error=disabled` 顯示停用說明。以上失敗導向集中在 `modules/auth/utils/loginFailure.js` 的 `resolveLoginFailureRoute()`。

登入成功後 `httpClient` request interceptor 自動帶 `Authorization: Bearer`；遇 401 會先嘗試靜默續期並重試，失敗才清掉 token 並重導登入頁。

### LIFF 深連結

從 `https://liff.line.me/{LIFF ID}/orders/1?from=oa` 打開時，LINE 先落在 endpoint `?liff.state=%2Forders%2F1%3Ffrom%3Doa`，要等 `liff.init()` 用 `location.replace` 轉到真正的頁面。所以 guard 在「已有 session」時，只要網址還帶 `liff.state`（`shared/utils/entrySource.js` 的 `hasPendingLiffState`）就先 `ensureLiffReady()`，不然會停在首頁。沒有 session 時 LIFF 流程本來就會 `ensureLiffReady()`。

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
- module 之間盡量不要直接互相 import；若真的有跨 module 共用需求，優先抽到 `shared`。既有的例外：`member/pages/MemberHomePage.vue` 直接 import `order/utils/orderStages`（`ORDER_STAGES`、`countOrdersByStage`）與 `order/api/orderApi`（`getOrders`）來計算會員中心的訂單徽章；`checkout/pages/CheckoutPage.vue` 直接使用 `member/api/memberApi`（物流方式、會員資料、地址）、`order/api/orderApi`（建單）、`order/utils/orderLineCards`（下單後送官方帳號的新訂單卡片）、`cart/stores/cartStore`（購物車與勾選狀態）與 `cart/utils/cartSelection`（`parseActivityIds`，解析結帳網址）。若之後要整理，可把 `orderStages.js` 移到 `shared`。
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
src/modules/cart/utils/cartMapper.test.js
src/modules/home/utils/activityFilters.test.js
src/modules/member/composables/useAddressBook.test.js
src/modules/member/composables/useAddressDraft.test.js
src/modules/order/utils/bankReport.test.js
src/modules/order/utils/orderLineCards.test.js
src/modules/order/utils/orderStages.test.js
src/modules/order/utils/paymentStatus.test.js
src/modules/order/utils/shippingPaymentStatus.test.js
src/modules/product/composables/useActivityProducts.test.js
src/modules/product/pages/ProductListPage.test.js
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
src/shared/utils/activityOrderable.test.js
src/shared/utils/date.test.js
src/shared/utils/debounce.test.js
src/shared/utils/entrySource.test.js
src/shared/utils/html.test.js
src/shared/utils/htmlRenderingGuard.test.js
src/shared/utils/money.test.js
src/shared/utils/officialShipping.test.js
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
