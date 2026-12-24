# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

> 本文件以繁體中文為主，協助 Claude Code 以及新加入的開發者快速了解專案。

## 專案概述

ccAnimateJapan 的前台商城，技術棧為 **Vue 3（Composition API）+ Vite + Pinia**，主要使用情境是手機瀏覽器、LINE 官方帳號與 LIFF WebView。

資料一律來自正式後端 `ccAnimateJapan.WebAPI`（活動/商品/購物車/訂單），**已移除所有 mock/假資料切換**，前端永遠打真 API。**LINE 登入為必要流程**（需登入＋加官方好友才能進商城）。

`ARCHITECTURE.md`（繁體中文）是專案最完整、最權威的說明，涵蓋資料夾責任、資料流、頁面路由與所有規範。**做任何結構性調整前請先閱讀它。** 本文件只補充那些「光看 `ARCHITECTURE.md` 或檔案結構不容易看出來」的重點。

## 狀態碼 / 開團（跨 repo）

狀態碼**權威在後端**，前端是鏡像；改值要同步後端與本 repo：

- 權威登記表：[`../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md)（顧客端子集見 [`../ccAnimateJapan.WebAPI/docs/STATUS_CODES.md`](../ccAnimateJapan.WebAPI/docs/STATUS_CODES.md)）
- 開團 / 運費 / 補運費怎麼運作：[`../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)
- 本 repo 鏡像檔：`src/shared/constants/groupBuy.js`（開團狀態 / 運費模式）、`orderStatus.js`、`orderStages.js`（`src/modules/order/utils/`，顧客端訂單分頁與狀態碼的分組，須與後端 WebAPI `Application/Orders/OrderStages.cs` 一致）、`addressKind.js`、`couponTypes.js`（優惠方式 1/2）、`pointLedger.js`（點數原因 1–4）、`src/modules/member/utils/inviteProfile.js` 的 `INVITE_REASON`（邀請碼原因，和 WebAPI `InviteRejectReasons` 一致）；活動狀態碼：`src/shared/utils/activityOrderable.js`（1 進行中才可下單）、`ACTIVITY_STATUS_ENDED = 2` 在 `src/modules/home/components/HomeActivityCard.vue` 與 `src/modules/activity/pages/ActivityListPage.vue`；付款狀態對照在 `src/modules/order/utils/paymentStatus.js`，付款 / 補運費標籤在 `src/locales/zh-TW.json`。
- 商品說明 HTML 白名單（不是狀態碼，但同樣是跨 repo 鏡像）：`src/shared/utils/html.js` 的 `sanitizeHtml` 白名單（`P/BR/STRONG/B/EM/I/U/UL/OL/LI/DIV`，全部去掉屬性）必須與 AdminClient（`../ccAnimateJapan.AdminClient/src/shared/utils/html.js` 的 `allowedTags`）一致；後台編輯器新增標籤時，前台要同步改，否則新標籤會被默默拆掉。兩邊同名的 `stripHtml` 行為不同（後台收合成單行、前台保留換行）。

## 工作流程規範（重要）

- **每次修改完成後都要做 code review**（由 Claude 進行，可使用 `/code-review`），再進入下一個變更。
- **工具分工**：
  - **規劃**：由 Claude 負責（分析需求、設計實作策略、拆解步驟）。
  - **實作開發**：由 Codex 負責（依規劃撰寫程式與測試）。
  - **Code review**：由 Claude 負責。
- **不要自動 commit**：所有調整完成後，僅將變更留在工作目錄（unstaged）即可，
  不要執行 `git add` / `git commit` / `git push`。由使用者自行做最後檢查後再 commit、push。

## 文件同步規則（改功能就改文件）

新增或修改功能時，**必須同步更新相關文件**，並與程式碼一起 commit（不要事後補）：架構 / 模組邊界 → [`ARCHITECTURE.md`](ARCHITECTURE.md)；狀態值 → 同步各鏡像檔並確認與後端 [`STATUS_CODES.md`](../ccAnimateJapan.AdminAPI/docs/STATUS_CODES.md) 一致；開團 / 運費行為 → 後端 [`GROUP_BUY.md`](../ccAnimateJapan.AdminAPI/docs/GROUP_BUY.md)。

## 常用指令

```bash
npm run dev        # 啟動 Vite dev server（host 0.0.0.0，會把 /api proxy 到 VITE_API_PROXY_TARGET，預設 http://localhost:5222）
npm run build      # 建置正式檔案到 dist/
npm run preview    # 預覽 build 產物

node --test                                  # 執行所有 *.test.js
node --test src/shared/api/apiResponse.test.js   # 執行單一測試檔
```

注意：`package.json` 沒有 test script，也沒有安裝測試框架。測試是用 Node 內建的 `node:test` + `node:assert/strict` 撰寫，直接以 `node --test` 執行。目前**沒有 lint 指令**。

## 重要慣例

- **路徑別名**：`@` → `src`（同時設定在 `vite.config.js` 與 `jsconfig.json`，兩處要保持一致）。
- **模組結構**：功能放在 `src/modules/{feature}/`，各自擁有 `pages/ components/ api/ stores/ composables/ utils/ styles/ routes.js`。`src/shared/` 放跨模組共用程式，**不可以 import `src/modules/` 內的東西**；模組之間也盡量不要互相 import，有共用需求請抽到 `src/shared/`。
- **路由**：route name 集中在 `src/shared/constants/routes.js` 的 `ROUTE_NAMES`，各模組 `routes.js` 只引用、不硬寫字串。`src/router/index.js` 把模組路由分組到 `DefaultLayout` / `AuthLayout`。新增路由流程：先補 route name → 補模組 route → 再到 `src/router/index.js` 掛進正確的 layout group。
- **i18n**：每個畫面文字都要**同時**補上 `src/locales/zh-TW.json`（預設語系）與 `src/locales/en.json`（fallback）的 key。語言切換按鈕（`LanguageSwitcher`）目前被功能旗標隱藏（`src/shared/constants/features.js` 的 `SHOW_LANGUAGE_SWITCHER = false`，`DefaultLayout`／`AuthLayout` 以 `v-if` 讀取），但元件、語系 store 與兩份語系檔都保留，所以 en／zh-TW 仍要同步維護；要恢復只要把旗標改成 `true`。
- **UI 設計**：依 `../mobile-ui-preview/DESIGN-PLAN.md`（V1.2）。優先使用 `src/styles/variables.scss` 的 token 與 `src/styles/utilities.scss` 的共用 class（`.page-head`、`.panel`、`.ui-chip`、`.notice`、`.card-grid` 等）；Header／選單／操作列不使用 fixed/sticky；可點擊元件至少 44px、輸入框 16px 字級；成團進度只顯示百分比；空白備註不顯示。
- **商品說明是受限 HTML，要先清洗才能 `v-html`**：後端 `info`（`productApi` 對應成 `product.note`）是後台富文字編輯器產生的 HTML（只有 P/BR/STRONG/B/EM/I/U/UL/OL/LI/DIV、無屬性），但後端不保證乾淨。要渲染成 HTML 一定先過 `src/shared/utils/html.js` 的 `sanitizeHtml()`（不依賴 DOM、有 XSS 測試）；只要純文字（卡片摘要、判斷是否為空）用 `stripHtml()`，不可直接 `{{ product.note }}`（會露出原始標籤）。**顧客備註不同**：加入購物車 dialog 的 textarea、購物車 / 訂單的 `item.note` 是顧客填的純文字（上限 80 字），照一般文字 `{{ }}` 顯示，不經 `html.js`。細節見 `ARCHITECTURE.md` 的 `modules/product/`。
- **測試 colocate**：測試檔以 `*.test.js` 命名，放在來源檔旁邊。純函式 / 業務規則（例如 `quantityPolicy.js`）優先補測試。

## API 寫法

各 API 檔（`src/modules/*/api/*.js`）直接呼叫 `httpClient` 並經過 `unwrapApiResponse()` 處理。**已移除所有 mock 分支與 `mockMode.js`**，不要再加回假資料切換。

- 所有 HTTP 都走 `httpClient`（`src/shared/api/httpClient.js`），其 response interceptor 已經回傳 `response.data`。後端包裝格式 `{ status, data, message }` 由 `unwrapApiResponse()` 解開，`status !== '200'` 時會丟出錯誤。新增 endpoint 時沿用此結構即可。
- 購物車由 `cartStore` 透過 `src/modules/cart/api/cartApi.js` 與後端同步（**伺服器為準**，覆蓋本地）；訂單走 `orderApi`（`POST /orders`）。登入後 `httpClient` request interceptor 會自動帶 `Authorization: Bearer`（見下方 LINE 登入）。

## MVP 範圍注意事項（依 ARCHITECTURE.md）

- 結帳流程：`CartPage` 以**活動為單位勾選**要結帳的活動（預設全部不勾、有「全選」按鈕；後端購物車回應的 `activityOrderable=false` 的活動顯示「活動已結束」且不能勾），「前往結帳」導向 `/checkout?activities=8,15`（`modules/checkout`，要結帳的活動以網址為準，重新整理不會遺失；網址裡沒有可結帳的活動就回購物車，**絕不退回成整台購物車結帳**）→ 選物流方式 + 收件地址（依 `deliveryTypes.addressKind`：1 賣貨便 / 2 面交 / 3 宅配地址）→ `createOrderFromCartItems(cart.selection.items, shipping)` 打 `POST /orders` 建訂單（只送勾選活動的項目；後端依活動拆單、寫入收件快照，並只清掉已成立活動的購物車項目）後導向 `/orders`。勾選規則的純函式在 `src/modules/cart/utils/cartSelection.js`（有測試）。結帳前會檢查會員 email/姓名/電話，未填則導去會員資料頁補齊。
- 購物車可跨活動加入商品；結帳時依活動自動拆單（一個活動一張訂單），採部分成功：某活動建單失敗時其他活動照建，失敗活動的商品保留在購物車。`POST /orders` 回傳 `{ orders, failures }`。
- **優惠券（`modules/coupon`）**：一次結帳最多一張券、只套在一個活動的訂單上。結帳頁打 `GET /checkout/coupon-options`，**折扣、門檻差額、最划算組合都由後端算**，前端只顯示（選券純函式在 `coupon/utils/couponPicker.js`，不能用的券永遠不會被預設或選到）；活動選擇只在結帳有 2 個以上活動時出現。送出帶 `coupon: { memberCouponId, activityId }`。券被拒時後端回 409 且 `error.data.reason` 為 `couponUnavailable` / `couponBelowMinAmount`（`ApiResponseError.data` 保留後端 `data`）：**留在結帳頁**、重拿 coupon-options 讓顧客重選，不要當成一般購物車 409 導回購物車；判斷與部分失敗「優惠券沒有用掉」訊息在 `checkout/utils/couponCheckout.js`。訂單 `grandTotal` 已扣 `discountAmount`，前端不自己減。我的優惠券在 `/member/coupons`，會員中心選單有可使用張數徽章。
- **集點卡（`modules/points`，1B／1C）**：`/member/points` 顯示點數與紀錄（`GET /member/points`，餘額與紀錄都由後端給，前端不加總）；8 格是顯示用，超過 8 點格子全滿、數字照實。後台手動調整的原因不給顧客看，紀錄只寫「點數調整」。1C 兌換：`GET /member/points/rules` 列出上架中的兌換項目（沒有就不顯示區塊），「再 N 點可兌換」在前端用規則算（`findNextRedemption`）；確認面板 `RedeemSheet`（`AppModal`）→ `POST /member/points/redeem`，被拒時後端回 409 + `data.reason`（`insufficientPoints` / `ruleUnavailable`）。送出後不論成敗都關面板並重抓點數與規則（網路錯誤時可能其實已換成功）。
- **生日**：會員資料的生日選填，後端 `birthdayLocked=true`（填過）後唯讀、送出時不帶 `birthday`（`member/utils/birthday.js`）；要改只能聯絡客服。日期一律用台灣時間（`shared/utils/date.js` 的 `getTaipeiDateString`）。
- **邀請碼（1D）**：`/member/invite`（`MemberInvitePage`，入口只在 `profile.inviteEnabled` 時出現）顯示我的邀請碼與「複製邀請碼」「複製連結」（整段邀請訊息由 `member/utils/inviteShareText.js` 組、文字在語系檔 `member.invite.share.*`；複製走 `shared/utils/clipboard.js`，失敗就展開文字）。邀請碼 10 碼、**分大小寫**、含 `@ $ -`：連結一律 `encodeURIComponent`，輸入框關掉自動大寫，格式檢查 `member/utils/inviteCodeFormat.js` 要和 WebAPI `InviteCodeRules` 一致。guard 最前面（導去加好友頁之前）用 `rememberPendingInvite` 把 `?invite=`（含 `liff.state` 裡的）存進 localStorage 7 天；會員資料頁只在 `canEnterInviteCode` 時出現欄位並帶入，綁定成功或 `inviteCodeClosedReason='alreadyUsed'` 清掉、`disabled` 保留。`invite/check` 每分鐘 3 次：格式對了才打、停手 0.5 秒才送；429 顯示「試太多次了」。帶碼存檔被擋（400 + `data.reason`）時會員資料也沒存。**發券時機**：朋友存下邀請碼就拿券（`PUT /member/profile` 回 `issuedCouponName`，`ProfilePanel` 跳提示）；邀請人要等朋友訂單的付款狀態變成「款項已收到」（AdminAPI 發），邀請頁顯示「等朋友付款／你已拿券」。另外兩個入口：會員中心卡片右上的邀請碼（`member/utils/inviteChip.js`；資料沒填齊時改成連到會員資料頁）、結帳頁給 `canEnterInviteCode` 的人一行提醒（`shared/utils/inviteReminder.js`）——按「去填寫」存完會回結帳頁，選過的物流與地址由 `checkout/utils/checkoutDraft.js` 帶回（只在結帳的活動相同時）。細節見 `ARCHITECTURE.md` 的 `modules/member/`、「邀請連結」。
- 沒有商品詳情 route；`/products` 會 redirect 回首頁。
- **導覽教學（driver.js）**：`shared/composables/usePageTour.js`（driver 共用設定在 `appTour.js`），目前首頁、購物車、我的訂單、許願池、我的優惠券、集點卡、邀請好友各一套（第一次進來自動播，頁面上的「操作教學」`TourButton` 重看；看過記在 localStorage `ccAnimateJapan.tours`，改內容要讓大家再看一次就把該頁 `version` +1）。使用指南頁（`/guide`）的「功能操作教學」清單（`modules/info/components/TourGuideList.vue`）帶 `?tour=1` 到該頁，`autoStart()` 會不管看過沒重播並把參數拿掉。要指的元素加 `data-tour="..."`，找不到的步驟會自動跳過；改版面時別把 `data-tour` 拿掉。步驟文字會被 driver.js 當 HTML 插入，**只能放語系檔文字**（`tour.*`、`tutorial.*`）。新增一頁導覽記得在 `TourGuideList` 加一筆。細節見 `ARCHITECTURE.md` 的 `shared/composables/`。
  - **導覽一律模擬練習，不用顧客的真實資料**：除首頁外都是 `usePageTour({ practice: true })`，播放時 `practicing` 為 true，頁面把資料換成各模組 `utils/*Demo.js` 的示範資料（id 負數、文字 `tour.demo.*`、圖 `TOUR_DEMO_IMAGE`），會送出的動作（結帳、複製、兌換、改數量打 API）在練習中不動作。新增導覽也照這個做。
  - **情境練習（`modules/tutorial`，`/guide/practice/:flow`，公開頁）**：如何下單／使用優惠券／點數兌換，用示範資料一步步讓顧客自己按（**不打任何 API**）。步驟在 `tutorial/utils/practiceFlows.js`、示範資料在 `practiceData.js`（都有測試）、畫面是 `components/Practice*Scene.vue`，直接用 cart／product／checkout／coupon／order／points 的真元件（只走 props／emit，是模組互相 import 的既有例外）。改這些元件時別拿掉情境練習用到的 `data-practice`、`.product-card__buy`、`.cart-summary__submit`。
- 舊的 `modules/order-form`（`/activity/:activityId`）流程**已整個移除**（含前端模組與後端 `GET /activities/:id/order-form`、`POST /activities/:id/orders`）；現在一律走購物車流程。
- **LINE 登入＝LIFF**：整個登入流程集中在 `src/router/index.js` 的 `beforeEach` guard，能力由 `src/shared/composables/liffClient.js` 提供（`ensureLiffReady`/`isLoggedIn`/`getFriendFlag`/`getAccessToken`）。成功後 `authStore.signInWithLiff(accessToken)` → `POST /auth/line/login` 存 token（localStorage `ccAnimateJapan.auth`）。`httpClient` request interceptor 帶 `Authorization: Bearer`、收到 401 清 token。非官方好友導 `/auth/add-friend`；後端回 403 `accountDisabled`（會員被後台加入黑名單）導 `/auth/blocked` 黑名單頁（判斷集中在 `src/modules/auth/utils/loginFailure.js`）；未設 `VITE_LIFF_ID` 時降級導 `/auth/login`。（已不走舊的 OAuth `/auth/line/callback` redirect。）已有 session 但網址還帶 `liff.state`（LIFF 深連結）時，guard 仍要先 `ensureLiffReady()`，不然會停在首頁。
- **黑名單**：localStorage `ccAnimateJapan.auth.blocked` 為 true 時，guard 最優先把所有路由（含公開說明頁）導到 `/auth/blocked`（規則在 `src/shared/utils/accountBlock.js`）。有 session 時每次載入頁面先打一次 `GET /member/profile` 確認（HTTP 403 `accountDisabled` → 黑名單、HTTP 401 → 會員不存在）；瀏覽中途 API 回 HTTP 403 `accountDisabled` 由 `httpClient` 導黑名單頁。伺服器為準：登入成功清掉標記，黑名單頁每次打開會重新確認。本地要離開黑名單頁就刪掉該 localStorage key。細節見 `ARCHITECTURE.md` 的「黑名單」一節。
- **送訊息到官方帳號**：`liffClient.sendToOfficialAccount(messages)`（下單通知、匯款回報共用）只在「進站網址帶過 `from=oa`（guard 的 `rememberEntrySource` 記在 sessionStorage）＋ `liff.getContext().type === 'utou'` ＋ `sendMessages` 可用」時送；呼叫端不要 await 它擋流程，失敗只記 log。新訂單 / 匯款回報卡片在 `modules/order/utils/orderLineCards.js`。匯款後五碼回填在訂單詳情的 `BankReportPanel`（`PUT /orders/{id}/bank-report`），能不能填只看後端 `canReportBank`；`?report=bank` 會捲到該區塊。細節見 `ARCHITECTURE.md`「送訊息到官方帳號」。
- **本地免登入（dev-login）**：`import.meta.env.DEV && VITE_DEV_AUTO_LOGIN === 'true'` 時，guard 改打 `authStore.signInWithDev()` → 後端 Development-only `POST /auth/dev-login`（DB 第一筆有效會員發真實 JWT）直接進站。正式 build 此分支被 tree-shake、後端非 Development 回 404。
- **首頁重設計 + 作品頁**：首頁（`modules/home`）改用區塊元件——`HomeBannerCarousel`／`HomeCategoryChips`／`HomePopularActivities`（熱門）／`HomeAnimateTypeRow`（依作品逛：圈圈為作品圖片圓形頭像＋名稱＋活動檔數徽章，無圖退回名稱首字）／`HomeOngoingActivities`。新增路由 `/works`（作品列表 `WorkListPage`，圈圈同款）與 `/works/:animateTypeId`（作品活動 `WorkActivitiesPage`）。
- **活動／作品 API（activityStore + activityApi）**：`getActivities({animateTypeId,limit})`（`/activities`，活動帶 `animateTypeId/animateTypeName`、支援 `?animateTypeId` 篩選）、`getPopularActivities(limit)`（`/activities/popular`，人氣）、`getWorks(limit)`（`/works`，只回有活動的作品，回 `{id,name,imageUrl,activityCount}`；`fetchWorks` 正規化為 `{id,name,imageUrl,count}`）、`getActivity(id)`（`/activities/{id}`，單筆公開活動，供商品頁取目前活動）。store actions：`fetchActivities`／`fetchPopularActivities`／`fetchWorks`／`fetchActivitiesByWork`／`getOrFetchActivity`（快取優先，未命中才打 `getActivity`；商品頁不再重撈整包活動清單）。

## 環境變數

只有 `VITE_` 開頭的變數會暴露給前端：`VITE_API_BASE_URL`（預設 `/api`）、`VITE_API_PROXY_TARGET`（dev proxy 目標，預設 `http://localhost:5222`）、`VITE_LINE_ADD_FRIEND_URL`（官方帳號加好友連結，非好友頁用）、`VITE_LIFF_ID`（= 後端 `Line:LiffId`，登入入口）、`VITE_DEV_AUTO_LOGIN`（本地免 LINE 登入，預設 `false`，僅 dev 生效，走後端 `POST /auth/dev-login`）。範本見 `.env.example`（複製為 `.env.local` 後填值）。**改 `.env.local` 後要重啟 `npm run dev` 才生效。**
