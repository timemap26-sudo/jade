import { $, $$, esc, money, safeColor, safeUrl, load, save, copyText, toast } from './util.js';
import { TOPICS, STONES } from './stones.js';
import { TAIWAN } from './taiwan.js';
import { tarotView, ichingView, tarotArt, trigramRing } from './divine.js';

const main = $('#main'), drawer = $('#cart');
let store = {}, products = [], cart = load('jade.cart', []), filter = '全部', sort = 'new', sending = false;

const byId = id => products.find(p => p.id === id);
const soldOut = p => !(p.stock > 0);
const lines = () => cart.map(c => ({ ...c, p: byId(c.id) })).filter(l => l.p && !soldOut(l.p));
const subtotal = () => lines().reduce((s, l) => s + l.p.price * l.qty, 0);
const shipping = sub => store.freeShippingOver > 0 && sub >= store.freeShippingOver ? 0 : Number(store.shippingFee) || 0;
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
  $('#cartbtn').setAttribute('aria-label', `推車，${n} 件`);
  if (drawer.open) drawCart();
}
function add(id, size, qty = 1, quiet) {
  const p = byId(id); if (!p || soldOut(p)) return false;
  const room = p.stock - inCart(id);
  if (room < qty) { toast(room > 0 ? `這款只剩 ${room} 件可以加入` : '推車裡已經是全部庫存了'); return false; }
  const hit = cart.find(c => c.id === id && c.size === size);
  hit ? hit.qty += qty : cart.push({ id, size, qty });
  syncCart(); if (!quiet) toast(`已加入推車：${p.name}${size ? `（${size}）` : ''}`); return true;
}
function drawCart() {
  const L = lines(), sub = subtotal(), left = store.freeShippingOver - sub;
  drawer.innerHTML = `<header><h2 id="carth">推車</h2><button type="button" class="x" data-close aria-label="關閉推車">✕</button></header>
  ${L.length ? `<ul class="items">${L.map(l => `<li><img src="${esc(safeUrl(l.p.images?.[0]?.thumb))}" alt="" width="84" height="105">
    <div><a href="#/p/${encodeURIComponent(l.id)}">${esc(l.p.name)}</a><small>${esc(l.size || l.p.stone)}</small>
    <div class="qty"><button type="button" data-q="-1" data-id="${esc(l.id)}" data-size="${esc(l.size)}" aria-label="${esc(l.p.name)} 減少一件">−</button><output>${l.qty}</output><button type="button" data-q="1" data-id="${esc(l.id)}" data-size="${esc(l.size)}" aria-label="${esc(l.p.name)} 增加一件">＋</button></div></div>
    <div class="r"><span>${money(l.p.price * l.qty)}</span><button type="button" class="link" data-del data-id="${esc(l.id)}" data-size="${esc(l.size)}">移除</button></div></li>`).join('')}</ul>
  <div class="sum"><p><span>小計</span><b>${money(sub)}</b></p>${store.freeShippingOver > 0 ? `<small>${left > 0 ? `再買 ${money(left)} 就免運費` : '已達免運門檻'}</small>` : ''}
  <a class="btn" href="#/checkout" data-close>填寫收件資料</a></div>`
  : `<div class="empty">${ring(120)}<p>推車還是空的，挑一串喜歡的吧。</p><a class="btn" href="#/shop" data-close>看手串</a></div>`}`;
}
$('#cartbtn').onclick = () => { drawCart(); drawer.showModal(); };
drawer.addEventListener('click', e => {
  if (e.target === drawer || e.target.closest('[data-close],.items a')) return drawer.close();
  const b = e.target.closest('button[data-id]'); if (!b) return;
  const c = cart.find(c => c.id === b.dataset.id && (c.size || '') === b.dataset.size); if (!c) return;
  if ('del' in b.dataset) cart = cart.filter(x => x !== c);
  else {
    const d = +b.dataset.q;
    if (d > 0 && inCart(c.id) >= byId(c.id).stock) return toast('已經是全部庫存了');
    c.qty += d; if (c.qty < 1) cart = cart.filter(x => x !== c);
  }
  syncCart(); if (location.hash === '#/checkout') route();
});

/* ---------- 商品 ---------- */
export function card(p, why) {
  const im = p.images?.[0] || {}, out = soldOut(p);
  return `<article class="card${out ? ' out' : ''}"><a href="#/p/${encodeURIComponent(p.id)}"><span class="ph" style="--c:${safeColor(p.color)}">${im.thumb ? `<img src="${esc(safeUrl(im.thumb))}" alt="${esc(p.name)}" loading="lazy" width="560" height="700">` : ''}${p.sample ? '<i>示意商品</i>' : ''}</span>
  <h3>${esc(p.name)}</h3></a><p>${esc([p.stone !== p.name ? p.stone : '', p.bead].filter(Boolean).join('　'))}</p>${why ? `<p class="why">${esc(why)}</p>` : ''}
  <div><span class="price">${out ? '已售出' : money(p.price)}</span>${out ? '' : `<button type="button" class="add" data-add="${esc(p.id)}" aria-label="把${esc(p.name)}加入推車">加入推車</button>`}</div></article>`;
}
// 卡片上的「加入推車」：有手圍選項時先讓買家選
document.addEventListener('click', e => {
  const b = e.target.closest('[data-add]'); if (!b) return;
  const p = byId(b.dataset.add); if (!p) return;
  if (!p.sizes?.length) return add(p.id, '');
  const box = document.createElement('div'); box.className = 'pick';
  box.innerHTML = `<span>選手圍</span>${p.sizes.map(s => `<button type="button">${esc(s)}</button>`).join('')}`;
  $$('.pick').forEach(x => x.remove()); b.closest('article').append(box); $('button', box).focus();
  box.onclick = ev => { const t = ev.target.closest('button'); if (t) { add(p.id, t.textContent); box.remove(); b.focus(); } };
  box.onkeydown = ev => { if (ev.key === 'Escape') { box.remove(); b.focus(); } };
});
function grid() {
  const list = products.filter(p => filter === '全部' || p.stone === filter);
  const f = { new: (a, b) => soldOut(a) - soldOut(b) || String(b.created).localeCompare(String(a.created)), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price }[sort];
  return list.length ? [...list].sort(f).map(p => card(p)).join('') : '<p class="none">新的手串正在準備中，過幾天再來看看。</p>';
}
function home() {
  const stones = ['全部', ...new Set(products.map(p => p.stone).filter(Boolean))];
  if (!stones.includes(filter)) filter = '全部';
  main.innerHTML = `<section class="hero"><picture><source media="(max-width:760px)" srcset="assets/img/hero-m.jpg"><img src="assets/img/hero.jpg" alt="紫水晶、石榴石與白水晶手串，後方立著一簇水晶柱" width="1920" height="1114" fetchpriority="high"></picture>
    <div><h1>${esc(store.heading)}</h1><div class="lead"><p>${esc(store.intro)}</p><p class="cta"><a class="btn" href="#/shop">看手串</a><a class="btn ghost" href="#/tarot">抽塔羅</a><a class="btn ghost" href="#/iching">起一卦</a></p></div></div></section>
  <section class="band" id="shop"><div class="head"><h2>選一串</h2><label>排序 <select id="sort"><option value="new">最新上架</option><option value="low">價格低到高</option><option value="high">價格高到低</option></select></label></div>
    <div class="chips" role="group" aria-label="依寶石篩選">${stones.map(s => `<button type="button" data-f="${esc(s)}" aria-pressed="${s === filter}">${s !== '全部' ? `<span class="dot" style="background:${safeColor(STONES[s]?.color || products.find(p => p.stone === s).color)}"></span>` : ''}${esc(s)}</button>`).join('')}</div>
    ${products.some(p => p.sample) ? '<p class="notice">標示「示意商品」的是版面示範，圖片為電腦繪製，實品上架後會換掉。</p>' : ''}
    <div class="grid" id="grid">${grid()}</div></section>
  <section class="oracle"><a href="#/tarot"><div class="art">${tarotArt()}</div><h2>抽三張塔羅</h2><p>選好想問的事和時間，抽牌看運勢，再看看哪種水晶適合這段日子。</p><span>開始抽牌</span></a>
    <a href="#/iching"><div class="art">${trigramRing()}</div><h2>用生日起一卦</h2><p>輸入出生年月日，算出本命卦與五行，找到與你相生的寶石。</p><span>輸入生日</span></a></section>
  <section class="band" id="guide">${guide()}</section>`;
  $('#sort').value = sort;
  $('#sort').onchange = e => { sort = e.target.value; $('#grid').innerHTML = grid(); };
  $('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; $$('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#grid').innerHTML = grid(); };
}
const guide = () => `<div class="guide"><div><h2>量手圍</h2><p>用軟尺貼著手腕骨下方繞一圈，得到的數字就是手圍。喜歡貼手選相同尺寸，喜歡鬆一點加 1 公分。沒有軟尺，可以用紙條繞一圈做記號，再用直尺量。</p></div>
  <div><h2>平日保養</h2><p>洗澡、游泳和運動前先取下，避開香水與清潔劑。紫水晶、粉晶等有色水晶久曬會褪色，收在陰涼處。髒了用軟布沾清水擦拭，再擦乾。</p></div>
  <div><h2>寄送與付款</h2><p>台灣各縣市宅配到府，運費 ${money(store.shippingFee)}${store.freeShippingOver > 0 ? `，滿 ${money(store.freeShippingOver)} 免運` : ''}。可選${esc((store.payments || []).join('、'))}。</p></div></div>`;

function productView(id) {
  const p = byId(id);
  if (!p) { main.innerHTML = '<section class="band none"><h1>找不到這件手串</h1><p>它可能已經下架了。</p><a class="btn" href="#/shop">看其他手串</a></section>'; return; }
  const ims = p.images || [], out = soldOut(p), info = STONES[p.stone];
  const near = products.filter(x => x !== p && !soldOut(x)).sort((a, b) => (b.topics || []).filter(t => p.topics?.includes(t)).length - (a.topics || []).filter(t => p.topics?.includes(t)).length).slice(0, 4);
  main.innerHTML = `<section class="band detail"><div class="gal"><div class="ph" style="--c:${safeColor(p.color)}">${ims[0] ? `<img id="big" src="${esc(safeUrl(ims[0].src))}" alt="${esc(p.name)}" width="960" height="1200">` : ''}${p.sample ? '<i>示意商品</i>' : ''}</div>
    ${ims.length > 1 ? `<div class="thumbs">${ims.map((m, i) => `<button type="button" data-src="${esc(safeUrl(m.src))}" aria-label="第 ${i + 1} 張照片" aria-pressed="${!i}"><img src="${esc(safeUrl(m.thumb))}" alt=""></button>`).join('')}</div>` : ''}</div>
  <form id="buy"><h1>${esc(p.name)}</h1><p class="price big">${out ? '已售出' : money(p.price)}</p><p class="desc">${esc(p.desc)}</p>
    <dl>${[['材質', p.stone], ['珠徑', p.bead], ['五行', p.el], ['寓意', (p.topics || []).map(t => TOPICS[t]).filter(Boolean).join('、')], ['庫存', out ? '' : `${p.stock} 件`]].filter(r => r[1]).map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
    ${info ? `<p class="say">${esc(p.stone)}：${esc(info.say)}</p>` : ''}
    ${out ? '' : `${p.sizes?.length ? `<fieldset><legend>手圍</legend><div class="opts">${p.sizes.map((s, i) => `<label><input type="radio" name="size" value="${esc(s)}" required ${p.sizes.length === 1 ? 'checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div><a class="link" href="#/guide">怎麼量手圍</a></fieldset>` : ''}
    <div class="buyrow"><label>數量 <select name="qty">${Array.from({ length: Math.min(p.stock, 10) }, (_, i) => `<option>${i + 1}</option>`).join('')}</select></label><button class="btn">加入推車</button></div>`}</form></section>
  ${near.length ? `<section class="band"><div class="head"><h2>寓意相近的手串</h2></div><div class="grid">${near.map(x => card(x)).join('')}</div></section>` : ''}`;
  const t = $('.thumbs'); if (t) t.onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#big').src = b.dataset.src; $$('button', t).forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#buy').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); if (add(p.id, f.get('size') || '', +f.get('qty') || 1, true)) { drawCart(); drawer.showModal(); } };
}

/* ---------- 結帳 ---------- */
const channel = () => /^https:\/\/script\.google\.com\//.test(store.orderEndpoint || '') ? 'auto' : safeUrl(store.lineUrl) || store.email ? 'manual' : 'none';
function checkout() {
  const L = lines(), sub = subtotal(), ship = shipping(sub), me = load('jade.buyer', {}), mode = channel();
  if (!L.length) { main.innerHTML = '<section class="band none"><h1>推車是空的</h1><p>先挑一串喜歡的，再回來填收件資料。</p><a class="btn" href="#/shop">看手串</a></section>'; return; }
  const inp = (k, label, attr = '', hint = '') => `<label for="f-${k}"><span>${label}</span><input id="f-${k}" name="${k}" value="${esc(me[k])}" ${attr}>${hint ? `<small>${hint}</small>` : ''}</label>`;
  main.innerHTML = `<section class="band check"><form id="order" novalidate><h1>收件資料</h1>
    ${mode === 'none' ? '<p class="notice warn">商店還沒開通收單。你可以試填看看流程，但訂單不會送出。</p>' : ''}
    <div class="two">${inp('name', '收件人姓名', 'required autocomplete="name" maxlength="40"')}${inp('phone', '手機', 'required type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="0912345678"')}</div>
    ${inp('contact', 'LINE ID 或 Email（選填）', 'maxlength="80"', '方便通知付款與出貨進度')}
    <fieldset><legend>寄送地址</legend><div class="three"><label for="f-city"><span>縣市</span><select id="f-city" name="city" required><option value="">請選擇</option>${Object.keys(TAIWAN).map(c => `<option ${c === me.city ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label for="f-dist"><span>鄉鎮市區</span><select id="f-dist" name="dist" required></select></label>
      <label for="f-zip"><span>郵遞區號</span><input id="f-zip" name="zip" readonly tabindex="-1"></label></div>
    ${inp('street', '街道、門牌、樓層', 'required autocomplete="street-address" maxlength="120" placeholder="例：中山路 1 段 2 號 3 樓"')}</fieldset>
    <fieldset><legend>付款方式</legend><div class="opts">${(store.payments || []).map((x, i) => `<label><input type="radio" name="payment" value="${esc(x)}" ${i ? '' : 'checked'}><span>${esc(x)}</span></label>`).join('')}</div></fieldset>
    <label for="f-note"><span>備註（選填）</span><textarea id="f-note" name="note" rows="3" maxlength="300"></textarea></label>
    <label class="hp" aria-hidden="true">網站<input name="website" tabindex="-1" autocomplete="off"></label>
    <label class="tick"><input type="checkbox" name="remember" ${me.name ? 'checked' : ''}> 在這台裝置記住收件資料</label>
    <p id="err" class="err" role="alert"></p><button class="btn wide" id="send">${mode === 'none' ? '試走流程' : `送出訂單　${money(sub + ship)}`}</button>
    <p class="fine">資料只用於這筆訂單的聯絡與寄送。</p></form>
  <aside><h2>訂單內容</h2><ul>${L.map(l => `<li><img src="${esc(safeUrl(l.p.images?.[0]?.thumb))}" alt="" width="56" height="70"><span>${esc(l.p.name)}<small>${esc(l.size)} × ${l.qty}</small></span><b>${money(l.p.price * l.qty)}</b></li>`).join('')}</ul>
    <p><span>小計</span><span>${money(sub)}</span></p><p><span>運費</span><span>${ship ? money(ship) : '免運'}</span></p><p class="tot"><span>合計</span><b>${money(sub + ship)}</b></p></aside></section>`;
  const f = $('#order'), dist = d => {
    const a = TAIWAN[f.city.value] || [];
    f.dist.innerHTML = '<option value="">請選擇</option>' + a.map(([n]) => `<option ${n === d ? 'selected' : ''}>${n}</option>`).join(''); zip();
  }, zip = () => { f.zip.value = (TAIWAN[f.city.value] || []).find(x => x[0] === f.dist.value)?.[1] || ''; };
  dist(me.dist); f.city.onchange = () => dist(); f.dist.onchange = zip;
  f.onsubmit = e => { e.preventDefault(); submit(f); };
}
async function submit(f) {
  if (sending) return;
  const v = Object.fromEntries(new FormData(f)), fail = (k, m) => { $('#err').textContent = m; f[k]?.setAttribute?.('aria-invalid', 'true'); f[k]?.focus?.(); };
  $$('[aria-invalid]', f).forEach(x => x.removeAttribute('aria-invalid')); $('#err').textContent = '';
  for (const k of ['name', 'phone', 'contact', 'street', 'note']) v[k] = (v[k] || '').trim();
  v.phone = v.phone.replace(/[\s\-()]/g, '').replace(/^\+?886/, '0');
  if (!v.name) return fail('name', '請填收件人姓名');
  if (!/^0\d{8,9}$/.test(v.phone)) return fail('phone', '電話格式不對，請填 09 開頭的手機或含區碼的市話');
  if (!v.city) return fail('city', '請選縣市');
  if (!v.dist) return fail('dist', '請選鄉鎮市區');
  if (v.street.length < 3) return fail('street', '請填完整的街道與門牌');
  const L = lines(), sub = subtotal(), d = new Date();
  if (!L.length) return route();
  save('jade.buyer', v.remember ? { name: v.name, phone: v.phone, contact: v.contact, city: v.city, dist: v.dist, street: v.street } : {});
  // 同一車內容重送時沿用同一個編號，後端才能避免重複建單
  const sig = JSON.stringify([L.map(l => [l.id, l.size, l.qty]), v.name, v.phone, v.city, v.dist, v.street, v.payment, v.note]), old = load('jade.pending', null);
  const id = old?.sig === sig ? old.id : `J${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), x => '23456789ABCDEFGHJKMNPQRSTUVWXYZ'[x % 31]).join('')}`;
  save('jade.pending', { sig, id });
  const order = { id, items: L.map(l => ({ id: l.id, name: l.p.name + (l.p.sample ? '（示意商品）' : ''), size: l.size || '', qty: l.qty, price: l.p.price })), subtotal: sub, shipping: shipping(sub), total: sub + shipping(sub),
    name: v.name, phone: v.phone, contact: v.contact, zip: v.zip, address: v.city + v.dist + v.street, payment: v.payment || '', note: v.note, website: v.website };
  const mode = channel();
  if (mode === 'auto') {
    sending = true; const b = $('#send'); b.disabled = true; b.textContent = '送出中…';
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 30000);
      // text/plain 可避開 Apps Script 不支援的 CORS 預檢
      const r = await fetch(store.orderEndpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(order), signal: ctl.signal });
      clearTimeout(t); const j = await r.json(); if (!j.ok) throw Object.assign(new Error(j.error), { shown: true });
    } catch (e) {
      $('#err').textContent = e.shown && e.message ? e.message : '訂單沒有送出成功，請檢查網路後再按一次。重按不會重複下單。';
      b.disabled = false; b.textContent = '再送一次'; return;
    } finally { sending = false; }
  }
  const { website, ...rec } = order; sessionStorage.setItem('jade.done', JSON.stringify({ ...rec, mode }));
  if (mode === 'auto') { cart = []; localStorage.removeItem('jade.pending'); syncCart(); }
  location.hash = '#/done';
}
const orderText = o => [`【${store.name} 訂單】${o.id}`, ...o.items.map(i => `・${i.name}${i.size ? ` ${i.size}` : ''} × ${i.qty}　${money(i.price * i.qty)}`), `運費 ${o.shipping ? money(o.shipping) : '免運'}`, `合計 ${money(o.total)}`, '', `收件人 ${o.name}`, `電話 ${o.phone}`, o.contact && `聯絡 ${o.contact}`, `地址 ${o.zip} ${o.address}`, `付款 ${o.payment}`, o.note && `備註 ${o.note}`].filter(x => x !== '' && x != null && x !== false).join('\n');
function done() {
  let o; try { o = JSON.parse(sessionStorage.getItem('jade.done')); } catch { /* 沒有訂單 */ }
  if (!o) { location.hash = '#/'; return; }
  const txt = orderText(o), line = safeUrl(store.lineUrl);
  main.innerHTML = `<section class="band done">${o.mode === 'auto' ? `<h1>訂單收到了</h1><p>訂單編號 <b>${esc(o.id)}</b>，請先留著。店家確認庫存後會用電話或你留的聯絡方式通知。</p>${o.payment.includes('轉帳') && store.bankInfo ? `<h2>匯款資料</h2><pre>${esc(store.bankInfo)}</pre><p>應付金額 ${money(o.total)}</p>` : ''}`
    : o.mode === 'manual' ? `<h1>還差一步</h1><p>把下面的訂單內容傳給店家，訂單才算成立。</p>` : `<h1>流程試走完成</h1><p>商店還沒開通收單，這筆訂單沒有送出。店家收到的內容會像這樣：</p>`}
    <pre>${esc(txt)}</pre><p class="cta">${o.mode === 'manual' ? `${line ? '<button class="btn" type="button" id="toline">複製並開啟 LINE</button>' : ''}${store.email ? `<a class="btn ${line ? 'ghost' : ''}" href="mailto:${encodeURIComponent(store.email)}?subject=${encodeURIComponent('訂單 ' + o.id)}&body=${encodeURIComponent(txt)}">用 Email 寄出</a>` : ''}` : ''}<button class="btn ghost" type="button" id="cp">複製訂單內容</button><a class="btn ghost" href="#/shop">回到商店</a></p>
    ${o.mode === 'manual' ? '<button class="link" type="button" id="clr">已經傳給店家了，清空推車</button>' : ''}</section>`;
  $('#cp').onclick = async () => toast(await copyText(txt) ? '已複製' : '無法自動複製，請長按選取文字');
  if ($('#toline')) $('#toline').onclick = () => { copyText(txt).then(ok => toast(ok ? '訂單已複製，貼到 LINE 對話送出' : '請手動複製訂單文字')); window.open(line, '_blank', 'noopener'); };
  if ($('#clr')) $('#clr').onclick = () => { cart = []; localStorage.removeItem('jade.pending'); syncCart(); location.hash = '#/'; };
}

/* ---------- 路由 ---------- */
let last;
function route() {
  const [, page = '', arg] = location.hash.split('/'), ctx = { main, products: products.filter(p => !soldOut(p)), card };
  const homey = ['', 'shop', 'guide'].includes(page), same = homey && last === 'home';
  document.body.className = ['tarot', 'iching'].includes(page) ? 'night' : homey ? 'home' : '';
  if (drawer.open) drawer.close();
  if (homey) { if (!same || !$('#shop')) home(); }
  else if (page === 'p') { let id = arg; try { id = decodeURIComponent(arg); } catch { /* 網址不完整 */ } productView(id); }
  else if (page === 'tarot') tarotView(ctx);
  else if (page === 'iching') ichingView(ctx);
  else if (page === 'checkout') checkout();
  else if (page === 'done') done();
  else { location.hash = '#/'; return; }
  last = homey ? 'home' : page;
  document.title = ({ tarot: '塔羅占卜', iching: '易經八卦', checkout: '收件資料', done: '訂單', p: byId(arg)?.name }[page] || store.heading) + `｜${store.name}`;
  $$('.top nav a').forEach(a => a.getAttribute('href') === `#/${page}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'shop' || page === 'guide') $('#' + page).scrollIntoView(); else scrollTo(0, 0);
}
addEventListener('hashchange', route);
// 已在同一錨點時再點一次，仍要捲過去
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); } });
$('.skip').onclick = e => { e.preventDefault(); main.focus(); };

try {
  const v = Math.floor(Date.now() / 60000), get = async u => { const r = await fetch(`${u}?v=${v}`); if (!r.ok) throw new Error(u); return r.json(); };
  [store, products] = await Promise.all([get('data/store.json'), get('data/products.json')]);
  products = products.filter(p => !p.hidden);
  // 依最新庫存修正推車數量
  cart = (Array.isArray(cart) ? cart : []).filter(c => byId(c.id) && c.qty > 0);
  for (const p of products) { let room = Math.max(0, p.stock); for (const c of cart.filter(c => c.id === p.id)) { c.qty = Math.min(c.qty, room); room -= c.qty; } }
  cart = cart.filter(c => c.qty > 0);
  $$('[data-store=name]').forEach(e => { e.textContent = store.name; });
  const li = safeUrl(store.lineUrl); $('#contact').innerHTML = `${li ? `<a href="${esc(li)}" target="_blank" rel="noopener">LINE 聯絡</a>` : ''}${store.email ? `<a href="mailto:${encodeURIComponent(store.email)}">Email</a>` : ''}`;
  syncCart(); route();
} catch (e) {
  console.error(e); main.innerHTML = '<section class="band none"><h1>商品沒有載入成功</h1><p>請檢查網路後重新整理。</p><button class="btn" type="button" onclick="location.reload()">重新整理</button></section>';
}
