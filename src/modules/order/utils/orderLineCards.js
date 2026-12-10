// 組 LINE Flex 訊息，由顧客用 liff.sendMessages() 送到官方帳號聊天室，讓店家馬上知道：
// - buildNewOrderMessages：結帳成功後的「新訂單」卡片（POST /orders 回傳的 orders）
// - buildBankReportMessages：回填匯款後五碼後的「匯款回報」卡片
// 卡片是給店家看的通知，文字固定用繁體中文（不走 i18n）；訂單內容一律以後台為準。
// 金額用後端的 grandTotal（已扣優惠券、含補運費）；用了優惠券的訂單多一行「優惠券 券名 −NT$ X」。
// 不放地址、電話，聊天紀錄裡不留個資。

// LINE 的限制：carousel 最多 12 張、altText 最多 400 字。
export const MAX_CAROUSEL_BUBBLES = 12;
export const MAX_ALT_TEXT_LENGTH = 400;
// 卡片上最多列幾項商品，其餘寫「等共 N 項」。
export const MAX_LISTED_ITEMS = 3;

const MAX_ACTIVITY_NAME_LENGTH = 60;
const MAX_PRODUCT_NAME_LENGTH = 40;

const COLORS = Object.freeze({
  hero: '#2563EB',
  heroSub: '#DBEAFE',
  reportHero: '#16A34A',
  reportHeroSub: '#DCFCE7',
  heroText: '#FFFFFF',
  label: '#8C8C8C',
  value: '#111111',
  note: '#8C8C8C'
});

function truncate(text, maxLength) {
  const chars = Array.from(String(text ?? ''));
  if (chars.length <= maxLength) return chars.join('');
  return `${chars.slice(0, maxLength - 1).join('')}…`;
}

// Flex 的 text 不能是空字串。
function displayText(value, maxLength = MAX_ACTIVITY_NAME_LENGTH) {
  const text = String(value ?? '').trim();
  return text ? truncate(text, maxLength) : '-';
}

function orderAmount(order) {
  const amount = Number(order?.grandTotal ?? order?.total);
  return Number.isFinite(amount) ? amount : 0;
}

function formatAmount(amount) {
  return Math.round(amount).toLocaleString('en-US');
}

// 優惠券折抵：沒用券回 null。金額（grandTotal）後端已扣過，這一行只是讓店家看得出為什麼比小計少。
function discountRow(order) {
  const discount = Number(order?.discountAmount);
  if (!Number.isFinite(discount) || discount <= 0) return null;
  const name = String(order?.couponName ?? '').trim();
  const amount = `−NT$ ${formatAmount(discount)}`;
  return textRow('優惠券', name ? `${truncate(name, MAX_PRODUCT_NAME_LENGTH)} ${amount}` : amount);
}

function withDiscountRow(order) {
  const row = discountRow(order);
  return row ? [row] : [];
}

function orderNumber(order) {
  return order?.orderNo || (order?.id != null ? `#${order.id}` : '-');
}

function textRow(label, value) {
  return {
    type: 'box',
    layout: 'baseline',
    spacing: 'sm',
    contents: [
      { type: 'text', text: label, size: 'sm', color: COLORS.label, flex: 2 },
      { type: 'text', text: value, size: 'sm', color: COLORS.value, weight: 'bold', wrap: true, flex: 5 }
    ]
  };
}

function itemRows(items) {
  const list = Array.isArray(items) ? items : [];
  const rows = list.slice(0, MAX_LISTED_ITEMS).map((item) => ({
    type: 'box',
    layout: 'baseline',
    spacing: 'sm',
    contents: [
      { type: 'text', text: displayText(item?.productName, MAX_PRODUCT_NAME_LENGTH), size: 'sm', color: COLORS.value, wrap: true, flex: 5 },
      { type: 'text', text: `×${Number(item?.quantity) || 0}`, size: 'sm', color: COLORS.value, align: 'end', flex: 1 }
    ]
  }));

  if (list.length > MAX_LISTED_ITEMS) {
    rows.push({ type: 'text', text: `等共 ${list.length} 項`, size: 'sm', color: COLORS.note });
  }
  return rows;
}

function header(position, theme = {}) {
  const { eyebrow = 'NEW ORDER', title = '我下單了！', background = COLORS.hero, eyebrowColor = COLORS.heroSub } = theme;
  return {
    type: 'box',
    layout: 'vertical',
    backgroundColor: background,
    paddingAll: '16px',
    contents: [
      { type: 'text', text: position ? `${eyebrow} ${position}` : eyebrow, size: 'xs', weight: 'bold', color: eyebrowColor },
      { type: 'text', text: title, size: 'xl', weight: 'bold', color: COLORS.heroText }
    ]
  };
}

// 單張訂單：活動、編號、出貨方式、商品（最多 3 項）、金額，可帶「查看訂單」按鈕。
function detailedBubble(order, orderUrl) {
  const items = itemRows(order?.items);
  const bubble = {
    type: 'bubble',
    header: header(null),
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        textRow('活動', displayText(order?.activityName)),
        textRow('訂單編號', orderNumber(order)),
        textRow('出貨方式', displayText(order?.deliveryTypeName)),
        ...(items.length > 0
          ? [{ type: 'separator' }, { type: 'box', layout: 'vertical', spacing: 'xs', contents: items }, { type: 'separator' }]
          : []),
        ...withDiscountRow(order),
        textRow('訂單金額', `NT$ ${formatAmount(orderAmount(order))}`)
      ]
    }
  };

  const uri = typeof orderUrl === 'function' ? orderUrl(order) : null;
  if (uri) {
    bubble.footer = {
      type: 'box',
      layout: 'vertical',
      contents: [{ type: 'button', style: 'link', height: 'sm', action: { type: 'uri', label: '查看訂單', uri } }]
    };
  }
  return bubble;
}

// 多張訂單（carousel）每張只放活動、編號、金額。
function compactBubble(order, position, extraCount) {
  const contents = [
    textRow('活動', displayText(order?.activityName)),
    textRow('訂單編號', orderNumber(order)),
    ...withDiscountRow(order),
    textRow('訂單金額', `NT$ ${formatAmount(orderAmount(order))}`)
  ];
  if (extraCount > 0) {
    contents.push({ type: 'text', text: `另外還有 ${extraCount} 張`, size: 'sm', color: COLORS.note, wrap: true });
  }
  return {
    type: 'bubble',
    header: header(position),
    body: { type: 'box', layout: 'vertical', spacing: 'md', contents }
  };
}

function buildAltText(orders) {
  if (orders.length === 1) {
    const order = orders[0];
    const activity = String(order?.activityName ?? '').trim();
    const text = `【新訂單】${activity ? `${activity} ` : ''}${orderNumber(order)} NT$${formatAmount(orderAmount(order))}`;
    return truncate(text, MAX_ALT_TEXT_LENGTH);
  }

  const sum = orders.reduce((total, order) => total + orderAmount(order), 0);
  return truncate(`【新訂單】共 ${orders.length} 張，合計 NT$${formatAmount(sum)}`, MAX_ALT_TEXT_LENGTH);
}

// orders：POST /orders 回傳的 orders（只放成功建立的）。
// options.orderUrl(order)：可選，回傳「查看訂單」按鈕的網址（只有單張訂單時顯示）。
// 回傳要傳給 liff.sendMessages() 的陣列；沒有訂單時回空陣列。
export function buildNewOrderMessages(orders, options = {}) {
  const list = Array.isArray(orders) ? orders.filter(Boolean) : [];
  if (list.length === 0) return [];

  const contents = list.length === 1
    ? detailedBubble(list[0], options.orderUrl)
    : {
        type: 'carousel',
        contents: list.slice(0, MAX_CAROUSEL_BUBBLES).map((order, index, shown) => {
          const isLast = index === shown.length - 1;
          const extraCount = isLast ? list.length - shown.length : 0;
          return compactBubble(order, `${index + 1} / ${list.length}`, extraCount);
        })
      };

  return [{ type: 'flex', altText: buildAltText(list), contents }];
}

const REPORT_THEME = Object.freeze({
  eyebrow: 'PAYMENT REPORT',
  title: '匯款回報',
  background: COLORS.reportHero,
  eyebrowColor: COLORS.reportHeroSub
});

// 顧客回填匯款後五碼成功後送給官方帳號的「匯款回報」卡片（綠色標題，和新訂單的藍色區分）。
// order：回填後的訂單（PUT /orders/{id}/bank-report 的回應）；bankLast5：剛送出的後五碼。
export function buildBankReportMessages(order, bankLast5) {
  if (!order) return [];
  const code = String(bankLast5 ?? '').trim();
  if (!code) return [];

  const bubble = {
    type: 'bubble',
    header: header(null, REPORT_THEME),
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        textRow('活動', displayText(order.activityName)),
        textRow('訂單編號', orderNumber(order)),
        textRow('帳號後五碼', code),
        ...withDiscountRow(order),
        textRow('應付總額', `NT$ ${formatAmount(orderAmount(order))}`),
        { type: 'separator' },
        { type: 'text', text: '我已完成匯款，麻煩幫我確認，謝謝！', size: 'sm', color: COLORS.note, wrap: true }
      ]
    }
  };

  const altText = truncate(`【匯款回報】${orderNumber(order)} 後五碼 ${code}`, MAX_ALT_TEXT_LENGTH);
  return [{ type: 'flex', altText, contents: bubble }];
}
