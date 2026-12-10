import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBankReportMessages,
  buildNewOrderMessages,
  MAX_ALT_TEXT_LENGTH,
  MAX_CAROUSEL_BUBBLES
} from './orderLineCards.js';

function makeOrder(overrides = {}) {
  return {
    id: 1,
    orderNo: 'CC261208K7Q2MX',
    activityName: '咒術迴戰 POP UP 預購',
    deliveryTypeName: '賣貨便',
    total: 2400,
    shippingFee: 80,
    grandTotal: 2480,
    address: '台北市某某路 1 號',
    recipientPhone: '0912345678',
    items: [
      { productName: '虎杖悠仁 壓克力立牌', quantity: 2 },
      { productName: '五條悟 徽章', quantity: 1 }
    ],
    ...overrides
  };
}

function collectTexts(node, texts = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => collectTexts(child, texts));
  } else if (node && typeof node === 'object') {
    if (node.type === 'text') texts.push(node.text);
    Object.values(node).forEach((value) => collectTexts(value, texts));
  }
  return texts;
}

describe('buildNewOrderMessages', () => {
  it('returns no message without orders', () => {
    assert.deepEqual(buildNewOrderMessages([]), []);
    assert.deepEqual(buildNewOrderMessages(null), []);
  });

  it('builds a single bubble with activity, order number, delivery, items and grandTotal', () => {
    const [message] = buildNewOrderMessages([makeOrder()]);
    assert.equal(message.type, 'flex');
    assert.equal(message.contents.type, 'bubble');
    assert.equal(message.altText, '【新訂單】咒術迴戰 POP UP 預購 CC261208K7Q2MX NT$2,480');

    const texts = collectTexts(message.contents);
    assert.ok(texts.includes('NEW ORDER'));
    assert.ok(texts.includes('咒術迴戰 POP UP 預購'));
    assert.ok(texts.includes('CC261208K7Q2MX'));
    assert.ok(texts.includes('賣貨便'));
    assert.ok(texts.includes('虎杖悠仁 壓克力立牌'));
    assert.ok(texts.includes('×2'));
    assert.ok(texts.includes('NT$ 2,480'));
  });

  it('never includes address or phone', () => {
    const serialized = JSON.stringify(buildNewOrderMessages([makeOrder(), makeOrder({ id: 2 })]))
      + JSON.stringify(buildNewOrderMessages([makeOrder()]));
    assert.ok(!serialized.includes('台北市'));
    assert.ok(!serialized.includes('0912345678'));
  });

  it('lists at most 3 items and summarizes the rest', () => {
    const items = Array.from({ length: 5 }, (_, index) => ({ productName: `商品${index + 1}`, quantity: 1 }));
    const [message] = buildNewOrderMessages([makeOrder({ items })]);
    const texts = collectTexts(message.contents);
    assert.ok(texts.includes('商品3'));
    assert.ok(!texts.includes('商品4'));
    assert.ok(texts.includes('等共 5 項'));
  });

  it('adds a view-order button only when orderUrl returns a URL', () => {
    const [withButton] = buildNewOrderMessages([makeOrder()], {
      orderUrl: (order) => `https://liff.line.me/abc/orders/${order.id}?from=oa`
    });
    assert.deepEqual(withButton.contents.footer.contents[0].action, {
      type: 'uri',
      label: '查看訂單',
      uri: 'https://liff.line.me/abc/orders/1?from=oa'
    });

    const [withoutButton] = buildNewOrderMessages([makeOrder()], { orderUrl: () => null });
    assert.equal(withoutButton.contents.footer, undefined);
  });

  it('uses a carousel for several orders with position and summed altText', () => {
    const [message] = buildNewOrderMessages([
      makeOrder(),
      makeOrder({ id: 2, orderNo: 'CC261208P3D9TW', activityName: '排球少年 現貨', grandTotal: 680 })
    ]);
    assert.equal(message.contents.type, 'carousel');
    assert.equal(message.contents.contents.length, 2);
    assert.equal(message.altText, '【新訂單】共 2 張，合計 NT$3,160');

    const secondTexts = collectTexts(message.contents.contents[1]);
    assert.ok(secondTexts.includes('NEW ORDER 2 / 2'));
    assert.ok(secondTexts.includes('CC261208P3D9TW'));
  });

  it('caps the carousel at 12 bubbles and notes the remaining orders', () => {
    const orders = Array.from({ length: 15 }, (_, index) => makeOrder({ id: index + 1, orderNo: `CC${index + 1}` }));
    const [message] = buildNewOrderMessages(orders);
    assert.equal(message.contents.contents.length, MAX_CAROUSEL_BUBBLES);

    const lastTexts = collectTexts(message.contents.contents[MAX_CAROUSEL_BUBBLES - 1]);
    assert.ok(lastTexts.includes('NEW ORDER 12 / 15'));
    assert.ok(lastTexts.includes('另外還有 3 張'));
    assert.ok(!collectTexts(message.contents.contents[0]).some((text) => text.startsWith('另外還有')));
    assert.equal(message.altText, `【新訂單】共 15 張，合計 NT$${(2480 * 15).toLocaleString('en-US')}`);
  });

  it('keeps altText within 400 characters and truncates long activity names on the card', () => {
    const longName = '很長的活動名稱'.repeat(100);
    const [message] = buildNewOrderMessages([makeOrder({ activityName: longName })]);
    assert.ok(Array.from(message.altText).length <= MAX_ALT_TEXT_LENGTH);
    assert.ok(message.altText.endsWith('…'));

    const activityText = collectTexts(message.contents).find((text) => text.startsWith('很長的活動名稱'));
    assert.ok(Array.from(activityText).length <= 60);
  });

  it('falls back when fields are missing so Flex text is never empty', () => {
    const [message] = buildNewOrderMessages([{ id: 9, items: [{ productName: '', quantity: 1 }] }]);
    const texts = collectTexts(message.contents);
    assert.ok(texts.every((text) => typeof text === 'string' && text.length > 0));
    assert.ok(texts.includes('#9'));
    assert.ok(texts.includes('NT$ 0'));
    assert.equal(message.altText, '【新訂單】#9 NT$0');
  });

  // 商品小計 2,480、95 折券折 124 → 後端 grandTotal 2,356
  const couponOrder = () => makeOrder({ total: 2480, shippingFee: 0, discountAmount: 124, couponName: '95 折券', grandTotal: 2356 });

  it('shows the coupon discount and the discounted grandTotal', () => {
    const [message] = buildNewOrderMessages([couponOrder()]);
    const texts = collectTexts(message.contents);
    assert.ok(texts.includes('優惠券'));
    assert.ok(texts.includes('95 折券 −NT$ 124'));
    assert.ok(texts.includes('NT$ 2,356'));
    assert.ok(!texts.includes('NT$ 2,480'));
    assert.equal(message.altText, '【新訂單】咒術迴戰 POP UP 預購 CC261208K7Q2MX NT$2,356');
  });

  it('adds the discount row to carousel bubbles and sums discounted amounts', () => {
    const [message] = buildNewOrderMessages([couponOrder(), makeOrder({ id: 2, grandTotal: 680, discountAmount: 0 })]);
    assert.ok(collectTexts(message.contents.contents[0]).includes('95 折券 −NT$ 124'));
    assert.ok(!collectTexts(message.contents.contents[1]).includes('優惠券'));
    assert.equal(message.altText, '【新訂單】共 2 張，合計 NT$3,036');
  });

  it('has no discount row without a coupon', () => {
    const texts = collectTexts(buildNewOrderMessages([makeOrder({ discountAmount: 0, couponName: null })])[0].contents);
    assert.ok(!texts.includes('優惠券'));
  });
});

describe('buildBankReportMessages', () => {
  it('builds a green payment-report bubble with order number, code and grand total', () => {
    const [message] = buildBankReportMessages(makeOrder(), '12345');
    assert.equal(message.type, 'flex');
    assert.equal(message.contents.type, 'bubble');
    assert.equal(message.altText, '【匯款回報】CC261208K7Q2MX 後五碼 12345');
    assert.equal(message.contents.header.backgroundColor, '#16A34A');

    const texts = collectTexts(message.contents);
    assert.ok(texts.includes('PAYMENT REPORT'));
    assert.ok(texts.includes('匯款回報'));
    assert.ok(texts.includes('咒術迴戰 POP UP 預購'));
    assert.ok(texts.includes('12345'));
    assert.ok(texts.includes('NT$ 2,480'));
  });

  it('never includes address or phone', () => {
    const serialized = JSON.stringify(buildBankReportMessages(makeOrder(), '12345'));
    assert.ok(!serialized.includes('台北市'));
    assert.ok(!serialized.includes('0912345678'));
  });

  it('returns no message without an order or a code', () => {
    assert.deepEqual(buildBankReportMessages(null, '12345'), []);
    assert.deepEqual(buildBankReportMessages(makeOrder(), ''), []);
  });

  it('shows the coupon discount and the discounted amount due', () => {
    const order = makeOrder({ total: 2480, shippingFee: 60, discountAmount: 124, couponName: '95 折券', grandTotal: 2416 });
    const texts = collectTexts(buildBankReportMessages(order, '12345')[0].contents);
    assert.ok(texts.includes('95 折券 −NT$ 124'));
    assert.ok(texts.includes('NT$ 2,416'));
  });
});
