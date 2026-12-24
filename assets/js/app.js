import { $, $$, esc, money, cents, safeColor, safeUrl, load, save, copyText, toast, buddy, strand, sparkles } from './util.js';
import { t, lang, plain, setLang, initLang, picker } from './i18n.js';
import { TOPICS, STONES } from './stones.js';
import { countries, countryName, NEED_STATE } from './countries.js';
import { tarotView, ichingView, tarotArt, trigramRing } from './divine.js';

const main = $('#main'), drawer = $('#cart');
let store = {}, products = [], cart = load('jade.cart', []), filter = '全部', sort = 'new', sending = false;

// 店主填的英文欄位；沒填就顯示原文
const pName = p => lang === 'en' && p.nameEn || p.name;
const pDesc = p => lang === 'en' && p.descEn || p.desc;
const E = (s, ...a) => esc(t(s, ...a));
const byId = id => products.find(p => p.id === id);
const soldOut = p => !(p.stock > 0);
const lines = () => cart.map(c => ({ ...c, p: byId(c.id) })).filter(l => l.p && !soldOut(l.p));
const subtotal = () => cents(lines().reduce((s, l) => s + l.p.price * l.qty, 0));
const shipping = sub => store.freeShippingOver > 0 && sub >= store.freeShippingOver ? 0 : Number(store.shippingFee) || 0;
// 刷卡要等店主在收單程式設好 PayPal 才會出現；store.card 是 '' | 'sandbox' | 'live'
const CARD = '信用卡';
const cardOn = () => channel() === 'auto' && ['sandbox', 'live'].includes(store.card);
const pays = () => [...(cardOn() ? [CARD] : []), ...(store.payments || []).filter(x => x !== CARD)];
const inCart = id => cart.filter(c => c.id === id).reduce((s, c) => s + c.qty, 0);

/* ---------- 推車 ---------- */
// 推車圖示是一圈珠子：每放進一件，就串上一顆該手串顏色的珠子
function ring(size = 26) {
  const beads = lines().flatMap(l => Array(l.qty).fill(safeColor(l.p.color))), n = 10;
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI + Math.PI / 2, c = beads[i];
    return `<circle cx="${(20 + 15 * Math.cos(a)).toFixed(2)}" cy="${(20 + 15 * Math.sin(a)).toFixed(2)}" r="4.1" ${c ? `fill="${c}"` : 'fill="none" stroke="currentColor" stroke-opacity=".45"'}/>`;
  }).join('')}</svg>`;
}
function syncCart() {
  save('jade.cart', cart);
  const n = lines().reduce((s, l) => s + l.qty, 0);
  $('#ring').innerHTML = ring(); $('#count').textContent = n;
  $('#cartbtn').setAttribute('aria-label', t('小推車，{0} 件', n));
  if (drawer.open) drawCart();
}
function add(id, size, qty = 1, quiet) {
  const p = byId(id); if (!p || soldOut(p)) return false;
  const room = p.stock - inCart(id);
  if (room < qty) { toast(room > 0 ? t('這款只剩 {0} 件囉', room) : t('全部庫存都在你的小推車裡了')); return false; }
  const hit = cart.find(c => c.id === id && c.size === size);
  hit ? hit.qty += qty : cart.push({ id, size, qty });
  syncCart(); $('#ring').classList.remove('pop'); void $('#ring').offsetWidth; $('#ring').classList.add('pop'); if (!quiet) toast(t('{0} 跳進小推車了！', pName(p) + (size ? ` ${size}` : ''))); return true;
}
function drawCart() {
  const L = lines(), sub = subtotal(), left = store.freeShippingOver - sub;
  drawer.innerHTML = `<header><h2 id="carth">${E('我的小推車')}</h2><button type="button" class="x" data-close aria-label="${E('關閉小推車')}">✕</button></header>
  ${L.length ? `<ul class="items">${L.map(l => `<li><img src="${esc(safeUrl(l.p.images?.[0]?.thumb))}" alt="" width="84" height="105">
    <div><a href="#/p/${encodeURIComponent(l.id)}">${esc(pName(l.p))}</a><small>${esc(l.size || t(l.p.stone))}</small>
    <div class="qty"><button type="button" data-q="-1" data-id="${esc(l.id)}" data-size="${esc(l.size)}" aria-label="${E('{0} 減少一件', pName(l.p))}">−</button><output>${l.qty}</output><button type="button" data-q="1" data-id="${esc(l.id)}" data-size="${esc(l.size)}" aria-label="${E('{0} 增加一件', pName(l.p))}">＋</button></div></div>
    <div class="r"><span>${money(l.p.price * l.qty)}</span><button type="button" class="link" data-del data-id="${esc(l.id)}" data-size="${esc(l.size)}">${E('移除')}</button></div></li>`).join('')}</ul>
  <div class="sum">${store.freeShippingOver > 0 ? `<div class="ship"><i style="width:${Math.min(100, sub / store.freeShippingOver * 100)}%"></i></div><small>${left > 0 ? E('再 {0} 就免運費囉', money(left)) : E('太棒了，這單免運費！')}</small>` : ''}<p><span>${E('小計')}</span><b>${money(sub)}</b></p>
  <a class="btn" href="#/checkout" data-close>${E('帶它們回家')}</a></div>`
  : `<div class="empty">${buddy('#d9a8c4', 'sleepy')}<h3>${E('小推車還空空的')}</h3><p>${E('珠子們都在等你來挑呢。')}</p><a class="btn" href="#/shop" data-close>${E('去逛逛')}</a></div>`}`;
}
$('#cartbtn').onclick = () => { drawCart(); drawer.showModal(); };
drawer.addEventListener('click', e => {
  if (e.target === drawer || e.target.closest('[data-close],.items a')) return drawer.close();
  const b = e.target.closest('button[data-id]'); if (!b) return;
  const c = cart.find(c => c.id === b.dataset.id && (c.size || '') === b.dataset.size); if (!c) return;
  if ('del' in b.dataset) cart = cart.filter(x => x !== c);
  else {
    const d = +b.dataset.q;
    if (d > 0 && inCart(c.id) >= byId(c.id).stock) return toast(t('全部庫存都在你的小推車裡了'));
    c.qty += d; if (c.qty < 1) cart = cart.filter(x => x !== c);
  }
  syncCart(); if (location.hash === '#/checkout') route(true);
});

/* ---------- 商品 ---------- */
export function card(p) {
  const im = p.images?.[0] || {}, out = soldOut(p), info = STONES[p.stone];
  return `<article class="card${out ? ' out' : ''}"><a href="#/p/${encodeURIComponent(p.id)}"><span class="ph" style="--c:${safeColor(p.color)}">${im.thumb ? `<img src="${esc(safeUrl(im.thumb))}" alt="${esc(pName(p))}" loading="lazy" width="560" height="700">` : ''}${p.sample ? `<i>${E('示意商品')}</i>` : ''}</span>
  <h3>${esc(pName(p))}</h3></a><p>${esc(info ? t(info.nick) : t(p.stone))}</p>
  <div><span class="price">${out ? E('被帶回家了') : money(p.price)}</span>${out ? '' : `<button type="button" class="add" data-add="${esc(p.id)}" aria-label="${E('把{0}放進小推車', pName(p))}">${E('帶走')}</button>`}</div></article>`;
}
// 卡片上的「加入推車」：有手圍選項時先讓買家選
document.addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  const p = byId(b.dataset.add); if (!p) return;
  if (!p.sizes?.length) return add(p.id, '');
  const box = document.createElement('div'); box.className = 'pick';
  box.innerHTML = `<span>${E('你的手圍是？')}</span>${p.sizes.map((s, i) => `<button type="button" data-i="${i}">${esc(s)}</button>`).join('')}`;
  $$('.pick').forEach(x => x.remove()); b.closest('article').append(box); $('button', box).focus();
  box.onclick = ev => { const hit = ev.target.closest('button'); if (hit) { add(p.id, p.sizes[hit.dataset.i]); box.remove(); b.focus(); } };
  box.onkeydown = ev => { if (ev.key === 'Escape') { box.remove(); b.focus(); } };
});
function grid() {
  const list = products.filter(p => filter === '全部' || p.stone === filter);
  const f = { new: (a, b) => soldOut(a) - soldOut(b) || String(b.created).localeCompare(String(a.created)), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price }[sort];
  return list.length ? [...list].sort(f).map(p => card(p)).join('') : `<div class="none">${buddy('#a9c7e0', 'sleepy')}<p>${E('新的手串正在串珠子中，過幾天再來看看吧。')}</p></div>`;
}
function home() {
  const stones = ['全部', ...new Set(products.map(p => p.stone).filter(Boolean))];
  if (!stones.includes(filter)) filter = '全部';
  main.innerHTML = `<section class="hero"><picture><source media="(max-width:760px)" srcset="assets/img/hero-m.jpg"><img src="assets/img/hero.jpg" alt="${E('紫水晶、石榴石與白水晶手串，後方立著一簇水晶柱')}" width="1920" height="1114" fetchpriority="high"></picture>${sparkles()}
    <div class="in"><h1>${esc(lang === 'en' && store.headingEn || store.heading)}</h1><div class="lead"><p>${esc(lang === 'en' && store.introEn || store.intro)}</p><p class="cta"><a class="btn" href="#/shop">${E('去逛逛')}</a><a class="btn ghost" href="#/tarot">${E('抽塔羅')}</a><a class="btn ghost" href="#/iching">${E('算生日')}</a></p></div></div></section>
  ${strand()}
  <section class="band" id="shop"><div class="head"><h2>${E('今天想戴哪一串？')}</h2><label for="sort">${E('排序')} <select id="sort"><option value="new">${E('新來的先看')}</option><option value="low">${E('價格低到高')}</option><option value="high">${E('價格高到低')}</option></select></label></div>
    <div class="chips" role="group" aria-label="${E('依寶石篩選')}">${stones.map(s => `<button type="button" data-f="${esc(s)}" aria-pressed="${s === filter}">${s !== '全部' ? `<span class="dot" style="background-color:${safeColor(STONES[s]?.color || products.find(p => p.stone === s).color)}"></span>` : ''}${E(s)}</button>`).join('')}</div>
    ${products.some(p => p.sample) ? `<p class="notice">${E('標著「示意商品」的是版面示範，圖片是電腦畫的，實品上架後會換掉。')}</p>` : ''}
    <div class="grid" id="grid">${grid()}</div></section>
  <section class="oracle"><a href="#/tarot"><div class="art">${tarotArt()}</div><h2>${E('抽三張塔羅')}</h2><p>${E('心裡有個小問號？選個主題和時間，讓牌卡陪你聊聊，再挑一顆合拍的水晶。')}</p><span class="btn">${E('開始抽牌')}</span></a>
    <a href="#/iching"><div class="art">${trigramRing()}</div><h2>${E('用生日找寶石')}</h2><p>${E('告訴我你的生日，用易經八卦找出你的本命卦，還有最疼你的那顆寶石。')}</p><span class="btn">${E('輸入生日')}</span></a></section>
  <section class="band" id="guide">${guide()}</section>`;
  $('#sort').value = sort;
  $('#sort').onchange = e => { sort = e.target.value; $('#grid').innerHTML = grid(); };
  $('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; $$('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#grid').innerHTML = grid(); };
}
const guide = () => { const G = (c, m, h, p) => `<div>${buddy(c, m)}<h2>${h}</h2><p>${p}</p></div>`; return `<div class="guide">${G('#e8a9bb', 'happy', E('量量小手腕'), E('用軟尺貼著手腕骨下方繞一圈，量到的數字就是手圍。喜歡貼貼的選同樣尺寸，喜歡鬆鬆的加 1 公分。沒有軟尺，就拿紙條繞一圈做記號，再用直尺量。'))}
  ${G('#9fb9dd', 'sleepy', E('好好照顧它'), E('洗澡、游泳、運動前先讓它休息，也別碰到香水和清潔劑。紫水晶、粉晶曬太久會褪色，請收在陰涼的地方。髒了就用軟布沾清水擦一擦，再擦乾。'))}
  ${G('#ecc06f', 'wink', E('寄到你身邊'), (store.freeShippingOver > 0 ? E('從店裡直接寄到海外，運費 {0}，滿 {1} 免運。', money(store.shippingFee), money(store.freeShippingOver)) : E('從店裡直接寄到海外，運費 {0}。', money(store.shippingFee))) + E('付款方式：{0}。', pays().map(x => t(x)).join(t('、'))))}</div>`; };

function productView(id) {
  const p = byId(id);
  if (!p) { main.innerHTML = `<section class="band none">${buddy('#b9a6d6', 'sad')}<h1>${E('咦，找不到這串')}</h1><p>${E('它可能已經下架，或被帶回家了。')}</p><a class="btn" href="#/shop">${E('看看其他手串')}</a></section>`; return; }
  const ims = p.images || [], out = soldOut(p), info = STONES[p.stone];
  const near = products.filter(x => x !== p && !soldOut(x)).sort((a, b) => (b.topics || []).filter(k => p.topics?.includes(k)).length - (a.topics || []).filter(k => p.topics?.includes(k)).length).slice(0, 4);
  main.innerHTML = `<section class="band detail"><div class="gal"><div class="ph" style="--c:${safeColor(p.color)}">${ims[0] ? `<img id="big" src="${esc(safeUrl(ims[0].src))}" alt="${esc(pName(p))}" width="960" height="1200">` : ''}${p.sample ? `<i>${E('示意商品')}</i>` : ''}</div>
    ${ims.length > 1 ? `<div class="thumbs">${ims.map((m, i) => `<button type="button" data-src="${esc(safeUrl(m.src))}" aria-label="${E('第 {0} 張照片', i + 1)}" aria-pressed="${!i}"><img src="${esc(safeUrl(m.thumb))}" alt=""></button>`).join('')}</div>` : ''}</div>
  <form id="buy"><h1>${esc(pName(p))}</h1><p class="price big">${out ? E('被帶回家了') : money(p.price)}</p><p class="desc">${esc(pDesc(p))}</p>
    ${info ? `<div class="meet">${buddy(p.color)}<p><b>${E(info.nick)}</b><br>${E(info.say)}</p></div>` : ''}
    <dl>${[['材質', t(p.stone)], ['珠徑', p.bead], ['五行', p.el && t(p.el)], ['擅長', (p.topics || []).map(k => TOPICS[k]).filter(Boolean).map(x => t(x)).join(t('、'))], ['庫存', out ? '' : t('還有 {0} 件', p.stock)]].filter(r => r[1]).map(r => `<div><dt>${E(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
    ${out ? '' : `${p.sizes?.length ? `<fieldset><legend>${E('你的手圍是？')}</legend><div class="opts">${p.sizes.map((s, i) => `<label><input type="radio" name="size" value="${esc(s)}" required ${p.sizes.length === 1 ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div><a class="link" href="#/guide">${E('怎麼量手圍')}</a></fieldset>` : ''}
    <div class="buyrow"><label for="qty">${E('數量')} <select name="qty" id="qty">${Array.from({ length: Math.min(p.stock, 10) }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label><button class="btn">${E('放進小推車')}</button></div>`}</form></section>
  ${near.length ? `<section class="band"><div class="head"><h2>${E('它的好朋友們')}</h2></div><div class="grid">${near.map(x => card(x)).join('')}</div></section>` : ''}`;
  const th = $('.thumbs'); if (th) th.onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#big').src = b.dataset.src; $$('button', th).forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#buy').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); if (add(p.id, f.get('size') || '', +f.get('qty') || 1, true)) { drawCart(); drawer.showModal(); } };
}

/* ---------- 結帳 ---------- */
const channel = () => /^https:\/\/script\.google\.com\//.test(store.orderEndpoint || '') ? 'auto' : safeUrl(store.lineUrl) || store.email ? 'manual' : 'none';
// 去 PayPal 刷卡前先記住表單，取消回來時不用重填；只留在這個分頁
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem('jade.draft')) || {}; } catch { return {}; } };
async function call(body) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000);
  // text/plain 可避開 Apps Script 不支援的 CORS 預檢
  try { return await (await fetch(store.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal })).json(); } finally { clearTimeout(tm); }
}
const emptyCart = () => { cart = []; localStorage.removeItem('jade.pending'); sessionStorage.removeItem('jade.draft'); syncCart(); };
function checkout() {
  const L = lines(), sub = subtotal(), ship = shipping(sub), draft = readDraft(), me = { ...load('jade.buyer', {}), ...draft }, mode = channel(), P = pays(), chosen = P.includes(me.payment) ? me.payment : P[0];
  if (!L.length) { main.innerHTML = `<section class="band none">${buddy('#d9a8c4', 'sleepy')}<h1>${E('小推車還空空的')}</h1><p>${E('先挑一串喜歡的，再回來填收件資料。')}</p><a class="btn" href="#/shop">${E('去逛逛')}</a></section>`; return; }
  const inp = (k, label, attr = '', hint = '') => `<label for="f-${k}"><span>${label}</span><input id="f-${k}" name="${k}" value="${esc(me[k])}" ${attr}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  main.innerHTML = `<section class="band check"><form id="order" novalidate><h1>${E('要寄到哪裡呢？')}</h1>
    ${mode === 'none' ? `<p class="notice warn">${E('商店還在準備中，尚未開始收單。你可以試填看看流程，但訂單不會送出。')}</p>` : ''}
    <div class="two">${inp('name', E('收件人姓名'), 'required autocomplete="name" maxlength="40"')}${inp('phone', E('電話（含國碼）'), 'required type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="+1 415 555 0123"')}</div>
    ${inp('contact', E('Email'), 'required type="email" inputmode="email" autocomplete="email" maxlength="80"', E('付款和出貨進度會寄到這裡'))}
    <fieldset><legend>${E('寄送地址')}</legend><small>${E('請用英文或當地文字填寫，包裹才不會迷路。')}</small>
    <label for="f-country"><span>${E('國家或地區')}</span><select id="f-country" name="country" required autocomplete="country"><option value="">${E('請選擇')}</option>${countries(lang).map(([c, n]) => `<option value="${c}" ${c === me.country ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    ${inp('street', E('街道和門牌'), 'required autocomplete="address-line1" maxlength="120" placeholder="123 Main St"')}
    ${inp('street2', E('公寓、樓層、室（選填）'), 'autocomplete="address-line2" maxlength="80" placeholder="Apt 4B"')}
    <div class="three">${inp('city', E('城市'), 'required autocomplete="address-level2" maxlength="60"')}${inp('state', E('州或省'), 'autocomplete="address-level1" maxlength="60"')}${inp('zip', E('郵遞區號'), 'autocomplete="postal-code" maxlength="12"')}</div></fieldset>
    <fieldset><legend>${E('付款方式')}</legend><div class="opts">${P.map(x => `<label><input type="radio" name="payment" value="${esc(x)}" ${x === chosen ? 'checked' : ''}><span>${E(x)}</span></label>`).join('')}</div>${cardOn() ? `<small>${E('刷卡會前往 PayPal 的安全頁面，我們不會看到你的卡號。')}</small>${store.card === 'sandbox' ? `<p class="notice warn">${E('刷卡目前是測試模式，不會真的扣款。')}</p>` : ''}` : ''}</fieldset>
    <label for="f-note"><span>${E('想說的話（選填）')}</span><textarea id="f-note" name="note" rows="3" maxlength="300" placeholder="${E('例：要送人的，請幫我包漂亮一點')}">${esc(draft.note)}</textarea></label>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="tick"><input type="checkbox" id="f-remember" name="remember" ${(draft.name ? draft.remember : me.name) ? 'checked' : ''}> ${E('在這台裝置記住收件資料')}</label>
    <p id="err" class="err" role="alert"></p><button class="btn wide" id="send">${mode === 'none' ? E('試走流程') : E('送出訂單　{0}', money(sub + ship))}</button>
    <p class="fine">${E('資料只用在這筆訂單的聯絡和寄送，請放心。')}</p></form>
  <aside><h2>${E('要帶回家的寶貝')}</h2><ul>${L.map(l => `<li><img src="${esc(safeUrl(l.p.images?.[0]?.thumb))}" alt="" width="56" height="70"><span>${esc(pName(l.p))}<small>${esc(l.size)} × ${l.qty}</small></span><b>${money(l.p.price * l.qty)}</b></li>`).join('')}</ul>
    <p><span>${E('小計')}</span><span>${money(sub)}</span></p><p><span>${E('運費')}</span><span>${ship ? money(ship) : E('免運')}</span></p><p class="tot"><span>${E('合計')}</span><b>${money(sub + ship)}</b></p></aside></section>`;
  const f = $('#order'), label = () => { if (mode !== 'none') $('#send').textContent = f.payment.value === CARD ? t('前往刷卡　{0}', money(sub + ship)) : t('送出訂單　{0}', money(sub + ship)); };
  label(); $$('[name=payment]', f).forEach(x => { x.onchange = label; });
  f.onsubmit = e => { e.preventDefault(); submit(f); };
}
// 收單程式回傳的錯誤代碼 → 目前語言的說明
const problem = j => { const p = byId(j.id), n = p ? pName(p) : j.name || ''; return ({ sold: t('「{0}」剛剛被帶走了，請從小推車移除後再下單。', n), short: t('「{0}」只剩 {1} 件，請調整數量。', n, j.left), gone: t('「{0}」已經下架，請從小推車移除後再下單。', n), form: t('收件資料不完整，請檢查後再送一次。'), cart: t('小推車的內容怪怪的，請重新整理後再試。'), busy: t('系統忙線中，請稍後再送一次。'), nocard: t('現在沒辦法刷卡，請稍後再試，或改用其他付款方式。'), sample: t('示意商品只是展示，還不能刷卡購買喔。'), declined: t('這張卡沒有刷成功，也沒有扣款。換張卡再試一次吧。'), unpaid: t('付款還沒完成，也沒有扣款。'), nopay: t('找不到這筆付款。') })[j.code] || j.error; };
async function submit(f) {
  if (sending) return;
  const v = Object.fromEntries(new FormData(f)), fail = (k, m) => { $('#err').textContent = t(m); f[k]?.setAttribute?.('aria-invalid', 'true'); f[k]?.focus?.(); };
  $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid')); $('#err').textContent = '';
  for (const k of ['name', 'phone', 'contact', 'street', 'street2', 'city', 'state', 'zip', 'note']) v[k] = (v[k] || '').trim();
  v.phone = v.phone.replace(/[\s\-().]/g, '').replace(/^00/, '+');
  if (!v.name) return fail('name', '要寄給誰呢？請填收件人姓名');
  if (!/^\+[1-9]\d{6,14}$/.test(v.phone)) return fail('phone', '電話好像怪怪的，請加上國碼，例如 +1 415 555 0123');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.contact)) return fail('contact', 'Email 好像怪怪的，再看一下喔');
  if (!v.country) return fail('country', '請選國家或地區喔');
  if (v.street.length < 3) return fail('street', '請填完整的街道和門牌，才不會迷路');
  if (!v.city) return fail('city', '請填城市喔');
  if (NEED_STATE.includes(v.country) && !v.state) return fail('state', '這個國家的地址需要填州或省');
  if (NEED_STATE.includes(v.country) && !v.zip) return fail('zip', '這個國家的地址需要填郵遞區號');
  const L = lines(), sub = subtotal(), d = new Date();
  if (!L.length) return route();
  save('jade.buyer', v.remember ? { name: v.name, phone: v.phone, contact: v.contact, country: v.country, street: v.street, street2: v.street2, city: v.city, state: v.state, zip: v.zip } : {});
  // 同一車內容重送時沿用同一個編號，後端才能避免重複建單
  const sig = JSON.stringify([L.map(l => [l.id, l.size, l.qty]), v.name, v.phone, v.contact, v.country, v.street, v.street2, v.city, v.state, v.zip, v.payment, v.note]), old = load('jade.pending', null);
  const id = old?.sig === sig ? old.id : `J${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), x => '23456789ABCDEFGHJKMNPQRSTUVWXYZ'[x % 31]).join('')}`;
  save('jade.pending', { sig, id });
  const order = { id, items: L.map(l => ({ id: l.id, name: l.p.name + (l.p.sample ? '（示意商品）' : ''), size: l.size || '', qty: l.qty, price: l.p.price })), subtotal: sub, shipping: shipping(sub), total: cents(sub + shipping(sub)),
    name: v.name, phone: v.phone, contact: v.contact, zip: v.zip, country: `${countryName(v.country, 'en')}（${countryName(v.country)}）`, address: [v.street, v.street2, v.city, v.state].filter(Boolean).join(', '), payment: v.payment || '', note: v.note, website: v.website, lang };
  const mode = channel();
  let paid = false;
  if (mode === 'auto') {
    sending = true; const b = $('#send'); b.disabled = true; b.textContent = t('正在送出…');
    try {
      const j = await call(order); if (!j.ok) throw Object.assign(new Error(problem(j)), { shown: true });
      paid = !!j.paid;
      if (j.pay) {
        if (!/^https:\/\/www\.(sandbox\.)?paypal\.com\//.test(j.pay)) throw new Error('pay url');
        const { website, ...rec } = order; sessionStorage.setItem('jade.done', JSON.stringify({ ...rec, mode: 'card' })); sessionStorage.setItem('jade.draft', JSON.stringify(v));
        b.textContent = t('正在前往 PayPal…'); location.href = j.pay; return;
      }
    } catch (e) {
      $('#err').textContent = e.shown && e.message ? e.message : t('訂單沒有送出去，請檢查網路後再按一次。重按不會重複下單，放心。');
      b.disabled = false; b.textContent = t('再送一次'); return;
    } finally { sending = false; }
  }
  const { website, ...rec } = order; sessionStorage.setItem('jade.done', JSON.stringify({ ...rec, mode: paid ? 'card' : mode }));
  if (mode === 'auto') emptyCart();
  location.hash = '#/done';
}
// 從 PayPal 回來：請收單程式扣款並確認結果。重試不會重複扣款
async function payView(token) {
  main.innerHTML = `<section class="band done">${buddy('#a5cbe3', 'open')}<h1>${E('正在確認付款…')}</h1><p>${E('請先不要關掉這一頁。')}</p></section>`;
  const mine = `#/pay/${token}`; let j;
  try { j = await call({ action: 'capture', token }); } catch { j = { code: 'unsure' }; }
  if (j.ok) {
    let o = {}; try { o = JSON.parse(sessionStorage.getItem('jade.done')) || {}; } catch { /* 換了分頁，只顯示編號和金額 */ }
    sessionStorage.setItem('jade.done', JSON.stringify({ ...(o.id === j.id ? o : { id: j.id, total: j.total, payment: CARD }), mode: 'card', pending: j.pending }));
    emptyCart(); if (location.hash === mine) location.replace('#/done'); return;
  }
  if (location.hash !== mine) return;
  const known = ['declined', 'unpaid', 'nopay'].includes(j.code);
  main.innerHTML = `<section class="band done">${buddy('#b9a6d6', 'sad')}<h1>${known ? E('付款沒有完成') : E('還沒收到付款結果')}</h1><p>${known ? esc(problem(j)) : E('請再確認一次。重按不會重複扣款，放心。')}</p><p class="cta">${known ? `<a class="btn" href="#/checkout">${E('回去結帳')}</a>` : `<button class="btn" type="button" id="again">${E('再確認一次')}</button>`}</p></section>`;
  if ($('#again')) $('#again').onclick = () => payView(token);
}
const orderText = o => [`【${store.name} 訂單】${o.id}`, ...o.items.map(i => `・${i.name}${i.size ? ` ${i.size}` : ''} × ${i.qty}　${money(i.price * i.qty)}`), `運費 ${o.shipping ? money(o.shipping) : '免運'}`, `合計 ${money(o.total)}`, '', `收件人 ${o.name}`, `電話 ${o.phone}`, o.contact && `Email ${o.contact}`, `地址 ${o.address}`, o.zip && `郵遞區號 ${o.zip}`, `國家 ${o.country}`, `付款 ${o.payment}`, o.note && `備註 ${o.note}`].filter(x => x !== '' && x != null && x !== false).join('\n');
function done() {
  let o; try { o = JSON.parse(sessionStorage.getItem('jade.done')); } catch { /* 沒有訂單 */ }
  if (!o) { location.hash = '#/'; return; }
  const txt = o.items ? orderText(o) : '', line = safeUrl(store.lineUrl);
  const face = ['auto', 'card'].includes(o.mode) ? buddy('#e8a9bb', 'happy') : buddy('#ecc06f', 'wink');
  main.innerHTML = `<section class="band done">${face}${o.mode === 'card' ? `<h1>${o.pending ? E('訂單收到了，付款審核中') : E('付款成功，謝謝你！')}</h1><p>${E('訂單編號')} <b>${esc(o.id)}</b></p><p>${E('刷卡金額')} <b>${money(o.total)}</b></p><p>${o.pending ? E('PayPal 正在審核這筆付款，通過後我們就會準備出貨。') : E('請先把編號留著。我們會用 Email 告訴你出貨進度。')}</p>`
    : o.mode === 'auto' ? `<h1>${E('收到訂單了，謝謝你！')}</h1><p>${E('訂單編號')} <b>${esc(o.id)}</b></p><p>${E('請先把編號留著。店家確認庫存後，會用 Email 通知你。')}</p>${o.payment.includes('轉帳') && store.bankInfo ? `<h2>${E('匯款資料')}</h2><pre data-raw>${esc(store.bankInfo)}</pre><p>${E('應付金額 {0}', money(o.total))}</p>` : ''}`
    : o.mode === 'manual' ? `<h1>${E('只差最後一步！')}</h1><p>${E('把下面的訂單內容傳給店家，訂單才算成立喔。')}</p>` : `<h1>${E('流程試走完成')}</h1><p>${E('商店還沒開始收單，這筆訂單沒有送出。店家收到的內容會像這樣：')}</p>`}
    ${txt ? `<pre data-raw>${esc(txt)}</pre>` : ''}<p class="cta">${o.mode === 'manual' ? `${line ? `<button class="btn" type="button" id="toline">${E('複製並開啟 LINE')}</button>` : ''}${store.email ? `<a class="btn ${line ? 'ghost' : ''}" href="mailto:${encodeURIComponent(store.email)}?subject=${encodeURIComponent('訂單 ' + o.id)}&body=${encodeURIComponent(txt)}">${E('用 Email 寄出')}</a>` : ''}` : ''}${txt ? `<button class="btn ghost" type="button" id="cp">${E('複製訂單內容')}</button>` : ''}<a class="btn ghost" href="#/shop">${E('再逛一下')}</a></p>
    ${o.mode === 'manual' ? `<button class="link" type="button" id="clr">${E('已經傳給店家了，清空小推車')}</button>` : ''}</section>`;
  if ($('#cp')) $('#cp').onclick = async () => toast(await copyText(txt) ? t('複製好了') : t('無法自動複製，請長按選取文字'));
  if ($('#toline')) $('#toline').onclick = () => { copyText(txt).then(ok => toast(ok ? t('訂單複製好了，貼到 LINE 對話送出吧') : t('請手動複製訂單文字'))); window.open(line, '_blank', 'noopener'); };
  if ($('#clr')) $('#clr').onclick = () => { cart = []; localStorage.removeItem('jade.pending'); syncCart(); location.hash = '#/'; };
}

/* ---------- 路由 ---------- */
let last;
function route(again) {
  again = again === true;
  const [, page = '', arg] = location.hash.split('/'), ctx = { main, products: products.filter(p => !soldOut(p)), card };
  const homey = ['', 'shop', 'guide'].includes(page), same = homey && last === 'home' && !again;
  document.body.className = ['tarot', 'iching'].includes(page) ? 'night' : homey ? 'home' : '';
  if (drawer.open && !again) drawer.close();
  if (!again) $('#toast').classList.remove('on');
  if (homey) { if (!same || !$('#shop')) home(); }
  else if (page === 'p') { let id = arg; try { id = decodeURIComponent(arg); } catch { /* 網址不完整 */ } productView(id); }
  else if (page === 'tarot') tarotView(ctx, again);
  else if (page === 'iching') ichingView(ctx, again);
  else if (page === 'checkout') checkout();
  else if (page === 'pay' && /^[A-Z0-9]{8,36}$/.test(arg || '')) payView(arg);
  else if (page === 'done') done();
  else { location.hash = '#/'; return; }
  last = homey ? 'home' : page;
  const here = page === 'p' && products.find(p => encodeURIComponent(p.id) === arg);
  document.title = plain(`${here ? pName(here) : ({ tarot: t('塔羅占卜'), iching: t('易經八卦'), checkout: t('收件資料'), done: t('訂單'), pay: t('付款') }[page] || (lang === 'en' && store.headingEn || store.heading))}｜${store.name}`);
  $$('.top nav a').forEach(a => a.getAttribute('href') === `#/${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (again) return;
  if (page === 'shop' || page === 'guide') $('#' + page).scrollIntoView(); else scrollTo(0, 0);
}
addEventListener('hashchange', () => route());
// 從 PayPal 按上一頁回來時，還原停在「正在前往」的按鈕
addEventListener('pageshow', e => { if (e.persisted) { sending = false; if (location.hash === '#/checkout') route(true); } });
/* 頁首頁尾，以及切換語言 */
function chrome() {
  $('#mainnav').innerHTML = `<a href="#/shop">${E('手串')}</a><a href="#/tarot">${E('塔羅')}</a><a href="#/iching">${E('易卦')}</a>`;
  $('#cartword').textContent = t('小推車'); $('.skip').textContent = t('跳到主要內容'); $('#langbox').innerHTML = picker();
  const li = safeUrl(store.lineUrl);
  $('#foot').innerHTML = `<p class="mark">${esc(store.name)}</p><nav aria-label="${E('頁尾')}"><a href="#/shop">${E('全部手串')}</a><a href="#/tarot">${E('塔羅占卜')}</a><a href="#/iching">${E('易經八卦')}</a><a href="#/guide">${E('手圍和保養')}</a>${li ? `<a href="${esc(li)}" target="_blank" rel="noopener">${E('LINE 找我們')}</a>` : ''}${store.email ? `<a href="mailto:${encodeURIComponent(store.email)}">Email</a>` : ''}</nav>
  <p class="fine">${E('占卜和寶石寓意來自民俗文化，看看就好、開心最重要，沒有醫療或投資效果喔。')}<a href="admin.html" rel="nofollow">${E('店主後台')}</a></p>`;
  $('#lang').onchange = async e => {
    const l = e.target.value; e.target.disabled = true;
    // 記住填到一半的欄位，換語言後放回去
    const key = x => x.id || (x.name ? `${x.name}=${x.value}` : ''), snap = $$('input,select,textarea', main).map(x => [key(x), /radio|checkbox/.test(x.type) ? x.checked : x.value]), y = scrollY;
    try { await setLang(l); } catch { toast(t('語言檔沒有載入成功，請再試一次')); }
    chrome(); route(true); syncCart();
    for (const [k, v] of snap) { const x = k && $$('input,select,textarea', main).find(x => key(x) === k); if (!x) continue; if (/radio|checkbox/.test(x.type)) x.checked = v; else if (x.value !== v) { x.value = v; if (x.tagName === 'SELECT') x.onchange?.({ target: x }); } }
    scrollTo(0, y); $('#lang').focus({ preventScroll: true });
  };
}
// 已在同一錨點時再點一次，仍要捲過去
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } });
$('.skip').onclick = e => { e.preventDefault(); main.focus(); };

await initLang();
// PayPal 付款後的回程網址帶有 ?paid 或 ?unpaid，換成站內路徑
const back = new URLSearchParams(location.search), cancelled = back.has('unpaid');
if (back.has('paid') || cancelled) history.replaceState(null, '', `${location.pathname}?lang=${lang}${cancelled ? '#/checkout' : `#/pay/${encodeURIComponent(back.get('token') || '')}`}`);
try {
  const v = Math.floor(Date.now() / 60000), get = async u => { const r = await fetch(`${u}?v=${v}`); if (!r.ok) throw new Error(u); return r.json(); };
  [store, products] = await Promise.all([get('data/store.json'), get('data/products.json')]);
  products = products.filter(p => !p.hidden);
  // 依最新庫存修正推車數量
  cart = (Array.isArray(cart) ? cart : []).filter(c => byId(c.id) && c.qty > 0);
  for (const p of products) { let room = Math.max(0, p.stock); for (const c of cart.filter(c => c.id === p.id)) { c.qty = Math.min(c.qty, room); room -= c.qty; } }
  cart = cart.filter(c => c.qty > 0);
  $('#mark').textContent = store.name; chrome();
  syncCart(); route(); if (cancelled) toast(t('還沒付款，也沒有扣款。寶貝們都還在小推車裡。'));
} catch (e) {
  console.error(e); main.innerHTML = `<section class="band none">${buddy('#b9a6d6', 'sad')}<h1>${E('珠子們迷路了')}</h1><p>${E('商品沒有載入成功，請檢查網路後重新整理。')}</p><button class="btn" type="button" onclick="location.reload()">${E('重新整理')}</button></section>`;
}
