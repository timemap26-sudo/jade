/**
 * Jade 收單程式：把網站訂單寫進這份 Google 試算表，並寄信通知你。
 * 用法：試算表 → 擴充功能 → Apps Script → 貼上全部內容 → 部署 → 新增部署作業 → 網頁應用程式
 *      執行身分選「我」、存取權選「所有人」。把得到的網址貼到網站後台的「收單」。
 */
var SITE = 'https://timemap26-sudo.github.io/jade/';
var HEAD = ['訂單編號', '時間', '狀態', '商品', '合計（US$）', '收件人', '電話', 'Email', '地址', '郵遞區號', '國家', '付款方式', '備註', '核對'];

function doGet() { return reply({ ok: true, service: 'jade-orders' }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var o = JSON.parse(e.postData.contents);
    if (o.website) return reply({ ok: true, id: o.id }); // 機器人才會填的隱藏欄位
    if (!/^J\d{4}-[A-Z0-9]{6}$/.test(o.id || '')) return reply({ ok: false, code: 'cart', error: '訂單編號不正確，請重新整理後再送一次。' });
    if (!o.name || !/^\+[1-9]\d{6,14}$/.test(o.phone || '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.contact || '') || !o.address || !o.country) return reply({ ok: false, code: 'form', error: '收件資料不完整，請檢查後再送一次。' });
    if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) return reply({ ok: false, code: 'cart', error: '推車內容不正確，請重新整理後再試。' });

    lock.waitLock(20000);
    var sheet = getSheet();
    var ids = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues() : [];
    for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === o.id) return reply({ ok: true, id: o.id }); // 重送不重複建單

    var c = check(o);
    if (c.error) return reply({ ok: false, code: c.code, id: c.id, left: c.left, name: c.name, error: c.error });
    var items = o.items.map(function (x) { return cut(x.name, 80) + (x.size ? ' ' + cut(x.size, 20) : '') + ' × ' + Number(x.qty) + '（US$' + Number(x.price) + '）'; }).join('\n');
    sheet.appendRow([txt(o.id), new Date(), '待確認', txt(items), c.total, txt(cut(o.name, 40)), txt(o.phone), txt(cut(o.contact, 80)), txt(cut(o.address, 330)), txt(cut(o.zip, 12)), txt(cut(o.country, 60)), txt(cut(o.payment, 20)), txt(cut(o.note, 300)), txt(c.note)]);
    SpreadsheetApp.flush();
    try {
      MailApp.sendEmail(Session.getEffectiveUser().getEmail(), '新訂單 ' + o.id + '　US$' + c.total,
        [items, '', '合計 US$' + c.total + '（含運費 US$' + c.shipping + '）', c.note, '', '收件人 ' + cut(o.name, 40), '電話 ' + o.phone, 'Email ' + cut(o.contact, 80), '地址 ' + cut(o.address, 330), '郵遞區號 ' + cut(o.zip, 12), '國家 ' + cut(o.country, 60), '付款 ' + cut(o.payment, 20), '備註 ' + cut(o.note, 300), '', SpreadsheetApp.getActiveSpreadsheet().getUrl()].join('\n'));
    } catch (err) { console.error(err); } // 信寄不出去時，訂單仍在試算表
    return reply({ ok: true, id: o.id });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, code: 'busy', error: '系統忙線中，請稍後再送一次。' });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/** 用網站上的商品資料重新計價，不相信瀏覽器送來的金額 */
function check(o) {
  var products, store;
  try {
    var get = function (f) { return JSON.parse(UrlFetchApp.fetch(SITE + 'data/' + f + '?t=' + Date.now()).getContentText()); };
    products = get('products.json'); store = get('store.json');
  } catch (err) { return { total: Number(o.total) || 0, shipping: Number(o.shipping) || 0, note: '⚠ 讀不到商品資料，金額未核對' }; }
  var sub = 0, want = {}, sample = false;
  for (var i = 0; i < o.items.length; i++) {
    var x = o.items[i], q = Number(x.qty), p = products.filter(function (p) { return p.id === x.id; })[0];
    if (!p || p.hidden) return { code: 'gone', id: x.id, name: cut(x.name, 40), error: '「' + cut(x.name, 40) + '」已經下架，請從推車移除後再下單。' };
    if (!(q > 0) || q !== Math.floor(q)) return { code: 'cart', error: '商品數量不正確，請重新整理後再試。' };
    want[p.id] = (want[p.id] || 0) + q;
    if (want[p.id] > p.stock) return { code: p.stock > 0 ? 'short' : 'sold', id: p.id, left: p.stock, error: p.stock > 0 ? '「' + p.name + '」只剩 ' + p.stock + ' 件，請調整數量。' : '「' + p.name + '」剛剛售完了，請從推車移除後再下單。' };
    sub += p.price * q; if (p.sample) sample = true;
    x.name = p.name; x.price = p.price;
  }
  sub = cents(sub);
  var ship = store.freeShippingOver > 0 && sub >= store.freeShippingOver ? 0 : Number(store.shippingFee) || 0, total = cents(sub + ship);
  var note = total === Number(o.total) ? '金額相符' : '⚠ 買家看到的金額是 US$' + (Number(o.total) || 0) + '，出貨前請先確認';
  return { total: total, shipping: ship, note: (sample ? '⚠ 含示意商品；' : '') + note };
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), s = ss.getSheetByName('訂單');
  if (!s) { s = ss.insertSheet('訂單'); s.appendRow(HEAD); s.setFrozenRows(1); }
  return s;
}
function cents(n) { return Math.round(n * 100) / 100; } // 美金算到分
function cut(v, n) { return String(v == null ? '' : v).slice(0, n); }
function txt(v) { return "'" + v; } // 一律存成文字，保留電話開頭的 0，也避免被當成公式
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
