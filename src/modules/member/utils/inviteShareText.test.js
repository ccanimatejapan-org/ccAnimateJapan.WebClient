import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInviteLink, buildInviteShareText, INVITE_SHARE_MODE } from './inviteShareText.js';

// 用真的語系檔測，文字改了也要守住「網址在最後一行」「碼在最後一行」這些規則。
const LOCALES = {
  'zh-TW': JSON.parse(readFileSync(new URL('../../../locales/zh-TW.json', import.meta.url), 'utf8')),
  en: JSON.parse(readFileSync(new URL('../../../locales/en.json', import.meta.url), 'utf8'))
};

function createT(messages) {
  return (key, params = {}) => {
    const template = key.split('.').reduce((node, part) => node?.[part], messages);
    assert.equal(typeof template, 'string', `missing ${key}`);
    return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''));
  };
}

const CODE = 'Kq7@Xm3$Tn';
const LINK = buildInviteLink('https://liff.line.me/2007000000-AbCdEfGh', CODE);
const COUPON = '新朋友 100 元券';

describe('buildInviteLink', () => {
  it('encodes the code into the liff link', () => {
    assert.equal(LINK, 'https://liff.line.me/2007000000-AbCdEfGh?invite=Kq7%40Xm3%24Tn');
    assert.equal(new URL(LINK).searchParams.get('invite'), CODE);
  });

  it('returns null without a LIFF id or a code', () => {
    assert.equal(buildInviteLink(null, CODE), null);
    assert.equal(buildInviteLink('https://liff.line.me/x', ''), null);
    assert.equal(buildInviteLink('https://liff.line.me/x', null), null);
  });
});

for (const [locale, messages] of Object.entries(LOCALES)) {
  const t = createT(messages);
  const greeting = t('member.invite.share.code', { coupon: '', code: '' }).split('\n')[0];

  describe(`buildInviteShareText (${locale})`, () => {
    it('link version: greeting first, encoded link alone on the last line', () => {
      const text = buildInviteShareText({ mode: INVITE_SHARE_MODE.LINK, code: CODE, link: LINK, couponName: COUPON }, t);
      const lines = text.split('\n');
      assert.equal(lines[0], greeting);
      assert.match(lines[0], /CC/);
      assert.equal(lines.at(-1), LINK, 'nothing after the link');
      assert.ok(text.includes(COUPON));
      assert.ok(!text.includes(CODE), 'the raw code only appears encoded inside the link');
    });

    it('code version: greeting first, raw code on the last line, no URL or case reminder', () => {
      const text = buildInviteShareText({ mode: INVITE_SHARE_MODE.CODE, code: CODE, link: LINK, couponName: COUPON }, t);
      const lines = text.split('\n');
      assert.equal(lines[0], greeting);
      assert.ok(lines.at(-1).endsWith(CODE), 'code is at the very end');
      assert.ok(text.includes(COUPON));
      assert.ok(!/https?:\/\//.test(text), 'no URL at all');
      assert.ok(!/大小寫|case/i.test(text), 'no case reminder');
    });
  });
}

describe('buildInviteShareText (zh-TW exact text)', () => {
  const t = createT(LOCALES['zh-TW']);

  it('matches the F8-1 wording', () => {
    assert.equal(
      buildInviteShareText({ mode: INVITE_SHARE_MODE.LINK, code: CODE, link: LINK, couponName: COUPON }, t),
      `CC日本動漫代購歡迎你的加入！🎁\n點下面的連結加入會員，邀請碼會自動幫你填好。還沒下過單的話，儲存會員資料後馬上拿到「${COUPON}」。\n${LINK}`
    );
    assert.equal(
      buildInviteShareText({ mode: INVITE_SHARE_MODE.CODE, code: CODE, couponName: COUPON }, t),
      `CC日本動漫代購歡迎你的加入！🎁\n第一筆訂單前在會員資料頁輸入我的邀請碼，儲存後馬上拿到「${COUPON}」。\n邀請碼：${CODE}`
    );
  });

  it('returns empty when the needed part is missing', () => {
    assert.equal(buildInviteShareText({ mode: INVITE_SHARE_MODE.LINK, code: CODE, link: null, couponName: COUPON }, t), '');
    assert.equal(buildInviteShareText({ mode: INVITE_SHARE_MODE.CODE, code: '', couponName: COUPON }, t), '');
  });
});
