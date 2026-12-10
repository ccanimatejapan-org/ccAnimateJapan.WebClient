// 複製文字到剪貼簿。先用 navigator.clipboard.writeText；不行（少數 LINE 內建瀏覽器、非 https）
// 就退回隱藏 textarea ＋ document.execCommand('copy')；兩個都失敗回 false，
// 呼叫端改成在頁面上展開文字讓人長按複製。要在點擊事件裡直接呼叫（瀏覽器要求使用者操作）。
// env 只給測試用：{ clipboard, document }，沒給就用瀏覽器的。
export async function copyText(text, env = {}) {
  const value = text == null ? '' : String(text);
  if (!value) return false;

  const clipboard = 'clipboard' in env ? env.clipboard : globalThis.navigator?.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') {
    try {
      await clipboard.writeText(value);
      return true;
    } catch {
      // 權限被擋：改用舊方法。
    }
  }

  const doc = 'document' in env ? env.document : globalThis.document;
  return copyWithTextarea(value, doc);
}

function copyWithTextarea(value, doc) {
  if (!doc?.body || typeof doc.createElement !== 'function' || typeof doc.execCommand !== 'function') return false;

  const textarea = doc.createElement('textarea');
  textarea.value = value;
  // 放在畫面外但仍可選取；16px 避免 iOS 聚焦時放大畫面。
  Object.assign(textarea.style, {
    position: 'fixed',
    top: '0',
    left: '-9999px',
    fontSize: '16px',
    opacity: '0'
  });
  doc.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    if (typeof textarea.setSelectionRange === 'function') textarea.setSelectionRange(0, value.length);
    return doc.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    textarea.blur?.();
    doc.body.removeChild(textarea);
  }
}
