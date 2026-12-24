import { $, $$, esc, money, safeColor, copyText, toast, buddy } from './util.js';
import { plain, setLang, initLang, picker, toHant } from './i18n.js';
import { TOPICS, STONES, ELEMENTS } from './stones.js';
import { REPO } from './config.js';
const main = $('#main'), dlg = $('#edit'), API = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}`, KEY = 'jade.token';
let token = sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '', products = [], store = {};

/* ---------- GitHub ---------- */
async function gh(path, opt = {}) {
  const r = await fetch(API + path, { cache: 'no-store', ...opt, headers: { Authorization: `Bearer ${token}`, Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) throw Object.assign(new Error(`GitHub ${r.status}`), { status: r.status });
  return r.json();
}
const post = (p, b, method = 'POST') => gh(p, { method, body: JSON.stringify(b) });
const file = (p, ref) => gh(`/contents/${p}?ref=${ref}`, { raw: true });
const explain = e => e.status === 401 ? '金鑰失效或過期了，請重新連接。' : [403, 404].includes(e.status) ? '金鑰沒有寫入權限。請確認金鑰選了 jade 這個儲存庫，且 Contents 設為 Read and write。' : e.status === 409 || e.status === 422 ? '同一時間有其他更新，請再存一次。' : '沒有連上 GitHub，請檢查網路後再試。';
/** 讀最新版 → 套用修改 → 一次提交（照片與資料同一個 commit），遇到別人先更新就重做 */
async function publish(message, edits, uploads = []) {
  const blobs = [];
  for (const u of uploads) blobs.push({ path: u.path, mode: '100644', type: 'blob', sha: (await post('/git/blobs', { content: u.b64, encoding: 'base64' })).sha });
  for (let n = 0; ; n++) {
    try {
      const head = (await gh(`/git/ref/heads/${REPO.branch}`)).object.sha, base = (await gh(`/git/commits/${head}`)).tree.sha, tree = [...blobs], fresh = {};
      for (const [path, fn] of Object.entries(edits)) {
        const before = await file(path, head), after = fn(structuredClone(before)); fresh[path] = after;
        tree.push({ path, mode: '100644', type: 'blob', content: JSON.stringify(after, null, 1) + '\n' });
        if (path === 'data/products.json') { // 沒有商品在用的上傳照片一併刪掉
          const use = new Set(after.flatMap(p => p.images.flatMap(i => [i.src, i.thumb])));
          for (const s of new Set(before.flatMap(p => p.images.flatMap(i => [i.src, i.thumb])))) if (s?.startsWith('images/') && !use.has(s)) tree.push({ path: s, mode: '100644', type: 'blob', sha: null });
        }
      }
      const t = await post('/git/trees', { base_tree: base, tree }), c = await post('/git/commits', { message, tree: t.sha, parents: [head] });
      await post(`/git/refs/heads/${REPO.branch}`, { sha: c.sha }, 'PATCH');
      if (fresh['data/products.json']) products = fresh['data/products.json'];
      if (fresh['data/store.json']) store = fresh['data/store.json'];
      return;
    } catch (e) { if (![409, 422].includes(e.status) || n > 2) throw e; await new Promise(r => setTimeout(r, 600 * (n + 1))); }
  }
}
const DONE = '已儲存，約 1 分鐘後網站會更新';
async function busy(btn, label, fn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = label;
  try { await fn(); return true; } catch (e) { console.error(e); toast(e.say || explain(e)); return false; } finally { btn.disabled = false; btn.textContent = old; }
}
const imgUrl = p => p ? `https://raw.githubusercontent.com/${REPO.owner}/${REPO.repo}/${REPO.branch}/${p.split('/').map(encodeURIComponent).join('/')}` : '';

/* ---------- 連接 ---------- */
function connect(msg = '') {
  $('#tabs').hidden = true; if (dlg.open) dlg.close();
  const url = `https://github.com/settings/personal-access-tokens/new?name=${encodeURIComponent('Jade 商店後台')}&target_name=${REPO.owner}&expires_in=365&contents=write`;
  main.innerHTML = `<h1>連接你的商店</h1><p>商品和照片存在你的 GitHub。第一次使用需要一把金鑰，之後這台裝置就能直接上架。</p>
  <ol class="steps"><li><a href="${url}" target="_blank" rel="noopener">開啟 GitHub 建立金鑰</a>，用 ${esc(REPO.owner)} 帳號登入。</li><li>Repository access 選「Only select repositories」，再選 <b>${esc(REPO.repo)}</b>。</li><li>Permissions 裡的 Contents 要是「Read and write」。</li><li>按 Generate token，複製 github_pat_ 開頭的文字，貼到下面。</li></ol>
  <form id="cf"><label for="tk"><span>金鑰</span><input id="tk" type="password" autocomplete="off" required placeholder="github_pat_…"></label>
  <label class="tick"><input type="checkbox" id="keep" checked> 記住這台裝置（公用電腦請取消勾選）</label><p class="err" role="alert">${esc(msg)}</p><button class="btn">連接</button></form>
  <p class="fine" style="margin-top:20px">金鑰只存在你的瀏覽器，等同這個商店的鑰匙，不要傳給別人。</p>`;
  $('#cf').onsubmit = async e => { e.preventDefault(); token = $('#tk').value.trim(); const b = $('#cf .btn'); b.disabled = true; b.textContent = '連接中…';
    try { await post('/git/blobs', { content: 'ok', encoding: 'utf-8' }); // 測試是否真的能寫入，不會改動網站
      const keep = $('#keep').checked; await start(); (keep ? localStorage : sessionStorage).setItem(KEY, token);
    } catch (er) { token = ''; connect(explain(er)); } };
}
async function start() {
  const head = (await gh(`/git/ref/heads/${REPO.branch}`)).object.sha;
  [products, store] = await Promise.all([file('data/products.json', head), file('data/store.json', head)]);
  $('#tabs').hidden = false; view();
}
function view() {
  if (!token) return connect();
  const t = location.hash.slice(1) || 'products';
  $$('#tabs a').forEach(a => a.hash.slice(1) === t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  ({ products: listView, orders: ordersView, settings: settingsView }[t] || listView)(); scrollTo(0, 0);
}

/* ---------- 商品 ---------- */
function listView() {
  const samples = products.filter(p => p.sample).length;
  main.innerHTML = `<div class="bar"><h1>商品</h1><button class="btn" id="new" type="button">上架新手串</button></div>
  ${samples ? `<div class="state"><p>目前有 ${samples} 件示意商品。實品上架後，就可以把它們清掉。</p><button class="link" id="clear" type="button">刪除全部示意商品</button></div>` : ''}
  <ul class="rows">${products.map(p => `<li>${p.images[0] ? `<img src="${esc(imgUrl(p.images[0].thumb))}" alt="" loading="lazy">` : '<span class="noimg"></span>'}<div><h3>${esc(p.name)}</h3><p>${money(p.price)}　${p.stock > 0 ? `庫存 ${p.stock}` : '已售完'}${p.hidden ? '　已隱藏' : ''}${p.sample ? '　示意' : ''}</p></div>
    <div class="acts"><button class="link" data-a="edit" data-id="${esc(p.id)}" type="button">編輯</button><button class="link" data-a="${p.stock > 0 ? 'sold' : 'edit'}" data-id="${esc(p.id)}" type="button">${p.stock > 0 ? '標為售完' : '補庫存'}</button><button class="link" data-a="del" data-id="${esc(p.id)}" type="button">刪除</button></div></li>`).join('') || `<li>${buddy('#e8a9bb', 'sleepy')}<p>還沒有商品，按「上架新手串」放上第一串吧。</p></li>`}</ul>`;
  $('#new').onclick = () => editor();
  if ($('#clear')) $('#clear').onclick = async e => { if (confirm(plain(`刪除 ${samples} 件示意商品？`)) && await busy(e.target, '刪除中…', () => publish('刪除示意商品', { 'data/products.json': a => a.filter(p => !p.sample) }))) { toast(DONE); listView(); } };
  $('.rows').onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; const p = products.find(x => x.id === b.dataset.id); if (!p) return;
    if (b.dataset.a === 'edit') return editor(p);
    if (b.dataset.a === 'del' && !confirm(plain(`刪除「${p.name}」？照片也會一起刪掉。`))) return;
    const fn = b.dataset.a === 'del' ? a => a.filter(x => x.id !== p.id) : a => a.map(x => x.id === p.id ? { ...x, stock: 0 } : x);
    if (await busy(b, '處理中…', () => publish(`${b.dataset.a === 'del' ? '刪除' : '售完'}：${p.name}`, { 'data/products.json': fn }))) { toast(DONE); listView(); } };
}
/** 縮圖並轉成 JPEG；重新編碼也會去掉照片內的拍攝地點資訊 */
async function shrink(f) {
  const url = URL.createObjectURL(f), im = new Image(); im.src = url;
  try { await im.decode(); } catch { URL.revokeObjectURL(url); throw Object.assign(new Error('decode'), { say: `「${f.name}」打不開，請改用 JPG 或 PNG 照片` }); }
  const make = (max, q) => { const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  const big = make(1600, .86), small = make(760, .82);
  // 取照片中央較鮮明的顏色，作為推車珠子的顏色
  const c = document.createElement('canvas'); c.width = c.height = 40; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 40, 40); const d = x.getImageData(0, 0, 40, 40).data; let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), s = ((hi - lo) / (hi || 1)) ** 2 + .001; r += d[i] * s; g += d[i + 1] * s; b += d[i + 2] * s; w += s; }
  URL.revokeObjectURL(url);
  return { big, small, color: '#' + [r, g, b].map(v => Math.round(v / w).toString(16).padStart(2, '0')).join('') };
}
function editor(p) {
  const v = p ? structuredClone(p) : { name: '', stone: '', price: '', bead: '', sizes: [], stock: 1, desc: '', images: [], color: '#8a7d8c', el: '', topics: [] }, shots = v.images.map(i => ({ ...i, view: imgUrl(i.thumb) }));
  let touched = !!p, dirty = false;
  const en = async n => { try { const d = (await import('./en.js')).default; if (d[n] && $('#p-nameEn') && !$('#p-nameEn').value) $('#p-nameEn').value = `${d[n]} bracelet`; } catch { /* 選填，讀不到就算了 */ } };
  dlg.innerHTML = `<form id="pf"><div class="bar"><h2 id="edh" style="margin:0">${p ? '編輯手串' : '上架新手串'}</h2><button type="button" class="x" id="cx" aria-label="關閉">✕</button></div>
    <label class="drop" id="drop"><input type="file" id="files" accept="image/*" multiple><span>選照片或拍照<br><small>可一次選多張，第一張是封面</small></span></label><div class="shots" id="shots"></div>
    <label for="p-name"><span>名稱</span><input id="p-name" required maxlength="60" value="${esc(v.name)}" placeholder="例：紫水晶手串"></label>
    <div class="two"><label for="p-price"><span>售價（美金 US$）</span><input id="p-price" type="number" inputmode="decimal" min="0.01" max="999999" step="0.01" required value="${esc(v.price)}"></label><label for="p-stock"><span>庫存數量</span><input id="p-stock" type="number" inputmode="numeric" min="0" max="9999" step="1" required value="${esc(v.stock)}"></label></div>
    <div class="two"><label for="p-stone"><span>寶石種類</span><input id="p-stone" list="stones" required maxlength="30" value="${esc(v.stone)}" placeholder="選擇或自行輸入"><datalist id="stones">${Object.keys(STONES).map(s => `<option>${s}</option>`).join('')}</datalist></label><label for="p-bead"><span>珠徑（選填）</span><input id="p-bead" maxlength="20" value="${esc(v.bead)}" placeholder="例：8 mm"></label></div>
    <label for="p-sizes"><span>可選手圍（選填）</span><input id="p-sizes" value="${esc((v.sizes || []).join('、'))}" placeholder="例：15 cm、16 cm、17 cm"><small>用頓號分開。留空就不讓買家選。</small></label>
    <label for="p-desc"><span>說明（選填）</span><textarea id="p-desc" rows="4" maxlength="800">${esc(v.desc)}</textarea><small>繁體、簡體都可以打，買家會看到自己選的字體。</small></label>
    <label for="p-nameEn"><span>英文名稱（選填）</span><input id="p-nameEn" maxlength="80" value="${esc(v.nameEn)}" placeholder="Amethyst bracelet"></label>
    <label for="p-descEn"><span>英文說明（選填）</span><textarea id="p-descEn" rows="3" maxlength="1200">${esc(v.descEn)}</textarea><small>沒填的話，英文版會顯示中文。</small></label>
    <fieldset style="margin:0"><legend>占卜推薦</legend><small>選了常見寶石會自動帶入，也可以自己改。</small><div class="ticks">${Object.entries(TOPICS).map(([k, t]) => `<label><input type="checkbox" name="tp" value="${k}" ${v.topics?.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>
    <div class="two"><label for="p-el"><span>五行</span><select id="p-el"><option value="">不指定</option>${ELEMENTS.map(x => `<option ${x === v.el ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label for="p-color"><span>推車珠子的顏色</span><input id="p-color" type="color" value="${safeColor(v.color)}"></label></div>
    <label class="tick"><input type="checkbox" id="p-hidden" ${v.hidden ? 'checked' : ''}> 先隱藏，不顯示在商店</label>
    <p class="err" id="perr" role="alert"></p><div class="foot2"><button class="btn" id="psave">${p ? '儲存' : '上架'}</button><button type="button" class="btn ghost" id="cx2">取消</button></div></form>`;
  const paint = () => { $('#shots').innerHTML = shots.map((s, i) => `<figure><img src="${esc(s.view)}" alt="第 ${i + 1} 張"><div class="acts">${i ? `<button type="button" class="link" data-first="${i}">設封面</button>` : '<small>封面</small>'}<button type="button" class="link" data-rm="${i}">移除</button></div></figure>`).join(''); };
  const take = async files => { for (const f of files) { if (shots.length >= 8) { toast('最多 8 張照片'); break; } try { const s = await shrink(f); shots.push({ ...s, view: s.small }); dirty = true; if (!touched && shots.length === 1) $('#p-color').value = s.color; paint(); } catch (e) { toast(e.say || '這張照片讀不到'); } } };
  $('#files').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; take(fs); };
  $('#drop').ondragover = e => { e.preventDefault(); $('#drop').classList.add('over'); }; $('#drop').ondragleave = () => $('#drop').classList.remove('over');
  $('#drop').ondrop = e => { e.preventDefault(); $('#drop').classList.remove('over'); take([...e.dataTransfer.files].filter(f => f.type.startsWith('image/'))); };
  $('#shots').onclick = e => { const b = e.target.closest('button'); if (!b) return; dirty = true; if (b.dataset.rm) shots.splice(+b.dataset.rm, 1); else shots.unshift(shots.splice(+b.dataset.first, 1)[0]); paint(); };
  const stoneOf = async x => STONES[x] ? x : (await toHant([x]))[0]; // 簡體輸入也認得
  $('#p-stone').onchange = async e => { const box = e.target, x = box.value.trim(), n = await stoneOf(x), s = STONES[n]; if (!s || !box.isConnected || box.value.trim() !== x) return; box.value = n; if (!$('#p-nameEn').value) en(n); $('#p-el').value = s.el; $('#p-color').value = s.color; touched = true; $$('[name=tp]').forEach(c => { c.checked = s.topics.includes(c.value); }); };
  $('#pf').oninput = () => { dirty = true; };
  const close = () => { if (!dirty || confirm(plain('還沒儲存，要放棄修改嗎？'))) dlg.close(); };
  $('#cx').onclick = $('#cx2').onclick = close; dlg.oncancel = e => { e.preventDefault(); close(); };
  $('#pf').onsubmit = async e => {
    e.preventDefault(); const err = m => { $('#perr').textContent = m; }; err('');
    if (!shots.length) return err('請至少放一張照片');
    const id = p?.id || 'p' + Date.now().toString(36), up = [], images = shots.map(s => { if (s.src) return { src: s.src, thumb: s.thumb };
      const k = `images/p/${id}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`; up.push({ path: k + '.jpg', b64: s.big.split(',')[1] }, { path: k + '-s.jpg', b64: s.small.split(',')[1] }); return { src: k + '.jpg', thumb: k + '-s.jpg' }; });
    const now = new Date(), item = { id, name: $('#p-name').value.trim(), stone: $('#p-stone').value.trim(), price: +$('#p-price').value, bead: $('#p-bead').value.trim(), sizes: [...new Set($('#p-sizes').value.split(/[、,，;；\n]+/).map(s => s.trim()).filter(Boolean))], stock: +$('#p-stock').value, desc: $('#p-desc').value.trim(), images, color: $('#p-color').value, el: $('#p-el').value, topics: $$('[name=tp]:checked').map(c => c.value), created: p?.created || now.toISOString() };
    if (!item.name) return err('請填名稱');
    for (const k of ['nameEn', 'descEn']) { const x = $('#p-' + k).value.trim(); if (x) item[k] = x; }
    [item.name, item.stone, item.bead, item.desc, ...item.sizes] = await toHant([item.name, item.stone, item.bead, item.desc, ...item.sizes]); if ($('#p-hidden').checked) item.hidden = true;
    // 示意商品換上自己的照片後，就不再標示為示意
    if (p?.sample && images.some(i => i.src.startsWith('images/sample/'))) item.sample = true;
    if (await busy($('#psave'), up.length ? '上傳照片中…' : '儲存中…', () => publish(`${p ? '更新' : '上架'}：${item.name}`, { 'data/products.json': a => a.some(x => x.id === id) ? a.map(x => x.id === id ? item : x) : [item, ...a] }, up))) { dlg.close(); toast(DONE); listView(); }
  };
  paint(); dlg.showModal();
}

/* ---------- 收單 ---------- */
const CARD_STATE = { '': '還沒開通刷卡，結帳頁不會出現信用卡。', error: 'PayPal 的金鑰不能用，結帳頁先不顯示信用卡。請檢查 Client ID、Secret，以及 PAYPAL_ENV 是否對應 sandbox 或 live。', sandbox: '測試模式：結帳頁會出現信用卡，但不會真的扣款。', live: '正式收款中：買家可以刷信用卡付款。' };
/** 問收單程式目前的狀態 */
async function probe(u) {
  let j; try { j = await (await fetch(u)).json(); } catch { /* 下面統一處理 */ }
  if (j?.service !== 'jade-orders') throw Object.assign(new Error('endpoint'), { say: '這個網址沒有回應。請確認存取權是「所有人」，並且用的是最新部署的網址。' });
  return j.card in CARD_STATE ? j.card : '';
}
function ordersView() {
  const on = !!store.orderEndpoint;
  main.innerHTML = `<h1>收單</h1><div class="state"><p>${on ? '已開通。訂單會寫進你的 Google 試算表，並寄信通知你。' : '還沒開通自動收單。完成下面步驟後，買家送出的訂單會自動寫進你的 Google 試算表，並寄信通知你。'}</p></div>
  <ol class="steps"><li>用你的 Google 帳號<a href="https://sheets.new" target="_blank" rel="noopener">開一份新的試算表</a>，取名「Jade 訂單」。</li><li>點上方選單「擴充功能」→「Apps Script」，把原本的內容全刪掉。</li><li><button class="link" type="button" id="code">複製收單程式</button>，貼進去後按儲存。</li><li>右上角「部署」→「新增部署作業」，類型選「網頁應用程式」；執行身分選「我」，誰可以存取選「所有人」，再按部署。</li><li>Google 會請你授權。出現「未經驗證」畫面時，點「進階」再繼續，這是你自己的程式。</li><li>複製「網頁應用程式網址」，貼到下面。</li></ol>
  <form id="of"><label for="ep"><span>網頁應用程式網址</span><input id="ep" type="url" value="${esc(store.orderEndpoint)}" placeholder="https://script.google.com/macros/s/…/exec"></label><p class="err" id="oerr" role="alert"></p><button class="btn">測試並儲存</button></form>
  <h2 id="card">刷信用卡（PayPal）</h2><div class="state"><p>${CARD_STATE[store.card || ''] || CARD_STATE['']}</p></div>
  <p>先完成上面的收單，再做這一段。買家會到 PayPal 的頁面刷卡，錢進你的 PayPal。台灣的 PayPal 帳戶收不到台灣買家的付款。</p>
  <ol class="steps"><li>到 <a href="https://www.paypal.com/tw/business" target="_blank" rel="noopener">PayPal 申請商業帳戶</a>，完成身分驗證。</li><li>到 <a href="https://developer.paypal.com/dashboard/applications/sandbox" target="_blank" rel="noopener">PayPal Developer</a> 用同一個帳號登入，在 Sandbox 建立一個 App，會得到 Client ID 和 Secret。</li><li>回到 Apps Script，左邊齒輪「專案設定」→「指令碼屬性」，新增三個：<b data-raw>PAYPAL_CLIENT_ID</b>、<b data-raw>PAYPAL_SECRET</b>，還有 <b data-raw>PAYPAL_ENV</b> 填 <b data-raw>sandbox</b>。</li><li>按下面的「檢查刷卡設定」，再用 PayPal 給的測試帳號下一筆單，確認試算表的狀態變成「已刷卡付款」。</li><li>測試成功後，在 PayPal Developer 切到 Live 再建一個 App，把前兩個屬性換成 Live 的，<b data-raw>PAYPAL_ENV</b> 改成 <b data-raw>live</b>，再檢查一次，就會正式收款。</li></ol>
  <p class="fine">Secret 等同收款帳戶的鑰匙，只能放在指令碼屬性，不要貼到這個網站、GitHub 或傳給別人。改過收單程式的話，要到「管理部署作業」選新版本再部署一次。</p>
  <p style="margin-top:18px"><button class="btn" type="button" id="cc" ${on ? '' : 'disabled'}>檢查刷卡設定</button></p>
  <h2>還不想設定 Google？</h2><p>到「設定」填 LINE 連結或 Email，買家下單時會把訂單內容傳給你。買家的地址不會存在網站或 GitHub 上。</p>`;
  $('#code').onclick = async () => { try { const t = await (await fetch('apps-script/Code.gs')).text(); toast(await copyText(t) ? '已複製收單程式' : '無法自動複製，請到 GitHub 開啟 apps-script/Code.gs'); } catch { toast('讀不到程式，請重新整理再試'); } };
  $('#of').onsubmit = async e => { e.preventDefault(); const u = $('#ep').value.trim(); $('#oerr').textContent = '';
    if (u && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { $('#oerr').textContent = '網址應該是 https://script.google.com/macros/s/ 開頭、/exec 結尾'; return; }
    if (await busy($('#of .btn'), '測試中…', async () => {
      const card = u ? await probe(u) : '';
      await publish(u ? '開通收單' : '關閉收單', { 'data/store.json': s => ({ ...s, orderEndpoint: u, card }) }); })) { toast(DONE); ordersView(); } };
  $('#cc').onclick = async e => { if (await busy(e.target, '檢查中…', async () => { const card = await probe(store.orderEndpoint); await publish('更新刷卡設定', { 'data/store.json': s => ({ ...s, card }) }); })) { toast(DONE); ordersView(); $('#card').scrollIntoView(); } };
}

/* ---------- 設定 ---------- */
function settingsView() {
  const f = (k, l, a = '', h = '') => `<label for="s-${k}"><span>${l}</span><input id="s-${k}" value="${esc(store[k])}" ${a}>${h ? `<small>${h}</small>` : ''}</label>`;
  main.innerHTML = `<h1>設定</h1><form id="sf"><div class="two">${f('name', '店名', 'required maxlength="20"')}${f('heading', '首頁大標', 'required maxlength="6"', '直排顯示，最多 6 個字')}</div>
  ${f('headingEn', '首頁大標（英文）', 'maxlength="40"')}
  <label for="s-intro"><span>首頁介紹</span><textarea id="s-intro" rows="3" maxlength="160">${esc(store.intro)}</textarea></label>
  <label for="s-introEn"><span>首頁介紹（英文）</span><textarea id="s-introEn" rows="3" maxlength="320">${esc(store.introEn)}</textarea></label>
  <div class="two">${f('shippingFee', '海外運費（美金 US$）', 'type="number" inputmode="decimal" min="0" step="0.01" required', '所有國家同一個價格')}${f('freeShippingOver', '滿多少免運（美金 US$）', 'type="number" inputmode="decimal" min="0" step="0.01" required', '填 0 代表不提供免運')}</div>
  <label for="s-pay"><span>付款方式</span><input id="s-pay" required value="${esc(store.payments.join('、'))}"><small>用頓號分開，由你和買家自行完成付款。信用卡不用填在這裡，到「收單」開通。</small></label>
  <label for="s-bankInfo"><span>匯款資料（選填）</span><textarea id="s-bankInfo" rows="3" placeholder="銀行、分行、帳號、戶名">${esc(store.bankInfo)}</textarea><small>買家選銀行轉帳並完成下單後會看到。這段文字存在公開的 GitHub，任何人都查得到；不想公開就留空，改為個別通知。</small></label>
  <div class="two">${f('lineUrl', 'LINE 連結（選填）', 'type="url" placeholder="https://line.me/ti/p/…"', '會公開顯示在頁尾')}${f('email', 'Email（選填）', 'type="email"', '會公開顯示在頁尾')}</div>
  <button class="btn">儲存設定</button></form><p style="margin-top:36px"><button class="link" type="button" id="out">在這台裝置登出</button></p>`;
  $('#sf').onsubmit = async e => { e.preventDefault(); const g = k => $('#s-' + k).value.trim(), pay = g('pay').split(/[、,，]+/).map(s => s.trim()).filter(Boolean);
    if (g('lineUrl') && !g('lineUrl').startsWith('https://')) return toast('LINE 連結要以 https:// 開頭');
    if (!pay.length) return toast('請至少填一種付款方式');
    const nv = { name: g('name'), heading: g('heading'), intro: g('intro'), headingEn: g('headingEn'), introEn: g('introEn'), shippingFee: +g('shippingFee'), freeShippingOver: +g('freeShippingOver'), payments: pay, bankInfo: g('bankInfo'), lineUrl: g('lineUrl'), email: g('email') };
    [nv.name, nv.heading, nv.intro, ...nv.payments] = await toHant([nv.name, nv.heading, nv.intro, ...pay]);
    if (await busy($('#sf .btn'), '儲存中…', () => publish('更新商店設定', { 'data/store.json': s => ({ ...s, ...nv }) }))) toast(DONE); };
  $('#out').onclick = () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); token = ''; connect(); };
}
addEventListener('hashchange', view);
await initLang(['hant', 'hans']);
$('#langbox').innerHTML = picker(['hant', 'hans']);
$('#lang').onchange = async e => { try { await setLang(e.target.value); } catch { toast('語言檔沒有載入成功，請再試一次'); } view(); };
if (token) start().catch(e => { if (e.status === 401) { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); token = ''; } connect(explain(e)); }); else connect();
