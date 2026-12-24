/**
 * Jade 收單程式：把網站訂單寫進這份 Google 試算表，並寄信通知你；也負責 PayPal 刷卡收款。
 * 用法：試算表 → 擴充功能 → Apps Script → 貼上全部內容 → 部署 → 新增部署作業 → 網頁應用程式
 *      執行身分選「我」、存取權選「所有人」。把得到的網址貼到網站後台的「收單」。
 * 刷卡：專案設定 → 指令碼屬性，新增 PAYPAL_CLIENT_ID、PAYPAL_SECRET、PAYPAL_ENV（sandbox 測試，live 正式收款）。
 *      密鑰只放在指令碼屬性，不要寫進程式或 GitHub。
 */
var SITE = 'https://timemap26-sudo.github.io/jade/';
var HEAD = ['訂單編號', '時間', '狀態', '商品', '合計（US$）', '收件人', '電話', 'Email', '地址', '郵遞區號', '國家', '付款方式', '備註', '核對', 'PayPal 訂單', 'PayPal 交易'];
var COL = { status: 3, total: 5, order: 15, capture: 16 }; // 試算表欄位位置
var CARD = '信用卡', WAIT = '等待刷卡', PAID = '已刷卡付款';

function doGet() { return reply({ ok: true, service: 'jade-orders', card: cardState() }); }

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var o = JSON.parse(e.postData.contents);
    if (o.action === 'capture') { lock.waitLock(20000); return reply(capture(String(o.token || ''))); }
    if (o.website) return reply({ ok: true, id: o.id }); // 機器人才會填的隱藏欄位
    if (!/^J\d{4}-[A-Z0-9]{6}$/.test(o.id || '')) return reply({ ok: false, code: 'cart', error: '訂單編號不正確，請重新整理後再送一次。' });
    if (!o.name || !/^\+[1-9]\d{6,14}$/.test(o.phone || '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.contact || '') || !o.address || !o.country) return reply({ ok: false, code: 'form', error: '收件資料不完整，請檢查後再送一次。' });
    if (!Array.isArray(o.items) || !o.items.length || o.items.length > 50) return reply({ ok: false, code: 'cart', error: '推車內容不正確，請重新整理後再試。' });

    lock.waitLock(20000);
    var card = o.payment === CARD, sheet = getSheet(), row = findRow(sheet, 1, o.id);
    if (row) { // 重送不重複建單；還沒刷成功的才重新開一次付款頁
      if (sheet.getRange(row, COL.status).getValue() !== WAIT) return reply({ ok: true, id: o.id, paid: !!sheet.getRange(row, COL.capture).getValue() });
      var old = paypal('get', '/v2/checkout/orders/' + sheet.getRange(row, COL.order).getValue());
      if (old.code === 200 && old.body.status === 'COMPLETED') return reply(settle(sheet, row, old.body)); // 其實已經扣款，只是當時沒收到回覆
    }

    var c = check(o);
    if (c.error) return reply({ ok: false, code: c.code, id: c.id, left: c.left, name: c.name, error: c.error });
    var pay = null;
    if (card) {
      if (c.unverified) return reply({ ok: false, code: 'busy', error: '系統忙線中，請稍後再送一次。' }); // 金額沒核對過就不收款
      if (c.sample && env() === 'live') return reply({ ok: false, code: 'sample', error: '示意商品不能刷卡購買。' });
      pay = openPayment(o, c.total);
      if (!pay) return reply({ ok: false, code: 'nocard', error: '現在沒辦法刷卡，請稍後再試，或改用其他付款方式。' });
    }
    var items = o.items.map(function (x) { return cut(x.name, 80) + (x.size ? ' ' + cut(x.size, 20) : '') + ' × ' + Number(x.qty) + '（US$' + Number(x.price) + '）'; }).join('\n');
    var line = [txt(o.id), new Date(), card ? WAIT : '待確認', txt(items), c.total, txt(cut(o.name, 40)), txt(o.phone), txt(cut(o.contact, 80)), txt(cut(o.address, 330)), txt(cut(o.zip, 12)), txt(cut(o.country, 60)), txt(cut(o.payment, 20)), txt(cut(o.note, 300)), txt(c.note + (card && env() !== 'live' ? '；PayPal 測試模式，沒有真的收款' : '')), txt(pay ? pay.id : ''), ''];
    if (row) sheet.getRange(row, 1, 1, line.length).setValues([line]); else sheet.appendRow(line);
    SpreadsheetApp.flush();
    if (pay) return reply({ ok: true, id: o.id, pay: pay.url }); // 付款完成後才寄通知信
    notify(sheet, row || sheet.getLastRow(), '新訂單 ');
    return reply({ ok: true, id: o.id });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, code: 'busy', error: '系統忙線中，請稍後再送一次。' });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/** 把試算表上的那一列寄給店主 */
function notify(sheet, row, title) {
  try {
    var v = sheet.getRange(row, 1, 1, HEAD.length).getValues()[0];
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), title + v[0] + '　US$' + v[COL.total - 1],
      HEAD.map(function (h, i) { return i === 1 || v[i] === '' ? '' : h + '：' + v[i]; }).filter(String).concat('', SpreadsheetApp.getActiveSpreadsheet().getUrl()).join('\n'));
  } catch (err) { console.error(err); } // 信寄不出去時，訂單仍在試算表
}

/* ---------- PayPal ---------- */
function prop(k) { return (PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }
function env() { return prop('PAYPAL_ENV').toLowerCase() === 'live' ? 'live' : 'sandbox'; } // 沒寫明 live 就只測試，不會誤收錢
function cardState() { // 給後台看：'' 沒設定、error 金鑰不對、sandbox 測試、live 正式
  if (!prop('PAYPAL_CLIENT_ID') || !prop('PAYPAL_SECRET')) return '';
  try { accessToken(); return env(); } catch (err) { console.error(err); return 'error'; }
}
function host() { return env() === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'; }
function accessToken() {
  var cache = CacheService.getScriptCache(), key = 'pp-' + env() + '-' + prop('PAYPAL_CLIENT_ID').slice(-12), hit = cache.get(key);
  if (hit) return hit;
  var r = UrlFetchApp.fetch(host() + '/v1/oauth2/token', { method: 'post', payload: 'grant_type=client_credentials', contentType: 'application/x-www-form-urlencoded', muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(prop('PAYPAL_CLIENT_ID') + ':' + prop('PAYPAL_SECRET')) } });
  if (r.getResponseCode() !== 200) throw new Error('PayPal 金鑰無法使用 ' + r.getResponseCode());
  var j = JSON.parse(r.getContentText());
  cache.put(key, j.access_token, Math.max(60, Math.min(21600, j.expires_in - 300)));
  return j.access_token;
}
function paypal(method, path, body, requestId) {
  var opt = { method: method, contentType: 'application/json', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + accessToken(), Prefer: 'return=representation' } };
  if (requestId) opt.headers['PayPal-Request-Id'] = requestId; // 同一個請求重送不會重複扣款
  if (body) opt.payload = JSON.stringify(body);
  var r = UrlFetchApp.fetch(host() + path, opt), j = {};
  try { j = JSON.parse(r.getContentText()); } catch (x) {}
  if (r.getResponseCode() >= 400) console.error(path + ' ' + r.getResponseCode() + ' ' + (j.name || '') + ' ' + issue(j) + ' ' + (j.debug_id || ''));
  return { code: r.getResponseCode(), body: j };
}
function issue(j) { return j.details && j.details[0] && j.details[0].issue || ''; }

/** 在 PayPal 開一張付款單，回傳買家要去的刷卡頁 */
function openPayment(o, total) {
  if (!cardState() || cardState() === 'error') return null;
  var lang = { hant: 'zh-TW', hans: 'zh-CN', en: 'en-US' }[o.lang] ? o.lang : 'en', back = SITE + '?lang=' + lang;
  var r = paypal('post', '/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [{ reference_id: o.id, custom_id: o.id, invoice_id: o.id, description: 'Jade order ' + o.id, amount: { currency_code: 'USD', value: total.toFixed(2) } }],
    payment_source: { paypal: { experience_context: { brand_name: 'Jade', locale: { hant: 'zh-TW', hans: 'zh-CN', en: 'en-US' }[lang], landing_page: 'GUEST_CHECKOUT', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW', payment_method_preference: 'IMMEDIATE_PAYMENT_REQUIRED', return_url: back + '&paid=1', cancel_url: back + '&unpaid=1' } } }
  }, Utilities.getUuid());
  var link = (r.body.links || []).filter(function (l) { return l.rel === 'payer-action' || l.rel === 'approve'; })[0];
  return r.code < 300 && r.body.id && link ? { id: r.body.id, url: link.href } : null;
}
/** 買家在 PayPal 按下付款、回到網站後才真正扣款 */
function capture(token) {
  if (!/^[A-Z0-9]{8,36}$/.test(token)) return { ok: false, code: 'nopay', error: '找不到這筆付款。' };
  var sheet = getSheet(), row = findRow(sheet, COL.order, token);
  if (!row) return { ok: false, code: 'nopay', error: '找不到這筆付款。' };
  if (sheet.getRange(row, COL.capture).getValue()) return result(sheet, row);
  var path = '/v2/checkout/orders/' + token, r = paypal('post', path + '/capture', {}, 'capture-' + token), why = issue(r.body);
  if (r.code >= 400 && why === 'ORDER_ALREADY_CAPTURED') r = paypal('get', path);
  if (r.code >= 400) {
    if (why === 'ORDER_NOT_APPROVED') return { ok: false, code: 'unpaid', error: '付款還沒完成。' };
    if (r.code === 422) return { ok: false, code: 'declined', error: '這張卡沒有刷成功，沒有扣款。' };
    return { ok: false, code: 'unsure', error: '還沒收到付款結果，請再確認一次。' };
  }
  return settle(sheet, row, r.body);
}
/** 把 PayPal 的扣款結果記到試算表 */
function settle(sheet, row, order) {
  var u = order.purchase_units && order.purchase_units[0], cap = u && u.payments && u.payments.captures && u.payments.captures[0];
  if (!cap) return { ok: false, code: 'unsure', error: '還沒收到付款結果，請再確認一次。' };
  if (cap.status === 'DECLINED' || cap.status === 'FAILED') return { ok: false, code: 'declined', error: '這張卡沒有刷成功，沒有扣款。' };
  var total = Number(sheet.getRange(row, COL.total).getValue()), same = cap.amount && cap.amount.currency_code === 'USD' && cents(Number(cap.amount.value)) === cents(total);
  sheet.getRange(row, COL.status).setValue(cap.status !== 'COMPLETED' ? '付款審核中，先別出貨' : same ? PAID : '⚠ 已收款但金額不符');
  sheet.getRange(row, COL.capture).setValue(txt(cap.id));
  SpreadsheetApp.flush();
  notify(sheet, row, cap.status === 'COMPLETED' ? '已付款訂單 ' : '付款審核中 ');
  return result(sheet, row);
}
function result(sheet, row) {
  var v = sheet.getRange(row, 1, 1, HEAD.length).getValues()[0];
  return { ok: true, id: String(v[0]), total: Number(v[COL.total - 1]), paid: true, pending: String(v[COL.status - 1]).indexOf('付款審核中') === 0 };
}
function findRow(sheet, col, value) {
  if (sheet.getLastRow() < 2) return 0;
  var a = sheet.getRange(2, col, sheet.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < a.length; i++) if (String(a[i][0]) === value) return i + 2;
  return 0;
}

/** 用網站上的商品資料重新計價，不相信瀏覽器送來的金額 */
function check(o) {
  var products, store;
  try {
    var get = function (f) { return JSON.parse(UrlFetchApp.fetch(SITE + 'data/' + f + '?t=' + Date.now()).getContentText()); };
    products = get('products.json'); store = get('store.json');
  } catch (err) { return { total: Number(o.total) || 0, shipping: Number(o.shipping) || 0, unverified: true, note: '⚠ 讀不到商品資料，金額未核對' }; }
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
  return { total: total, shipping: ship, sample: sample, note: (sample ? '⚠ 含示意商品；' : '') + note };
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
