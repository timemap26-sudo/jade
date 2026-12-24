// 三種語言：原文寫在程式裡（繁體），簡體在畫面上即時轉換，英文查字典
export const LANGS = { hant: ['繁體中文', '繁', 'zh-Hant-TW'], hans: ['简体中文', '简', 'zh-Hans'], en: ['English', 'EN', 'en'] };
const KEY = 'jade.lang', get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const guess = () => { const n = (navigator.language || 'zh-TW').toLowerCase(); return /^zh.*(cn|sg|my|hans)|^zh$/.test(n) ? 'hans' : n.startsWith('zh') ? 'hant' : 'en'; };
const q = new URLSearchParams(location.search).get('lang');
export let lang = LANGS[q] ? q : LANGS[get()] ? get() : guess();
let dict = {}, toHans = s => s, watching;

/** 取得目前語言的文字；{0} {1} 會換成參數 */
export const t = (s, ...a) => String(lang === 'en' ? dict[s] ?? s : s ?? '').replace(/\{(\d)\}/g, (_, i) => a[i] ?? '');
export const has = s => lang !== 'en' || s in dict;
/** 給不在畫面節點上的字串用（分頁標題、確認視窗） */
export const plain = s => lang === 'hans' ? toHans(s) : s;
export const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.append(s); });

const ATTR = ['placeholder', 'aria-label', 'alt', 'title'];
function hansify(root) {
  if (root.nodeType === 3) { if (!root.parentElement?.closest('[data-raw],script,style,textarea')) { const v = toHans(root.data); if (v !== root.data) root.data = v; } return; }
  if (root.nodeType !== 1 || root.closest('[data-raw]')) return;
  for (const e of [root, ...root.querySelectorAll(ATTR.map(a => `[${a}]`).join())]) for (const a of ATTR) { const v = e.getAttribute(a); if (v) { const w = toHans(v); if (w !== v) e.setAttribute(a, w); } }
  const w = document.createTreeWalker(root, 4), list = []; while (w.nextNode()) list.push(w.currentNode); list.forEach(hansify);
}
const eye = new MutationObserver(ms => { if (lang === 'hans') for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(hansify); else hansify(m.target); } });

async function prepare(l) {
  if (l === 'en' && !dict.ready) dict = { ...(await import('./en.js')).default, ready: 'ready' };
  if (l === 'hans' && !window.OpenCC) await script('assets/vendor/opencc-t2cn.js');
  if (l === 'hans') { const c = window.OpenCC.Converter({ from: 'twp', to: 'cn' });
    // 「乾」作卦名時不能變成「干」；宅配改成大陸慣用說法
    toHans = s => /[\u4e00-\u9fff]/.test(s) ? c(s.replace(/宅配到府/g, '快遞到家').replace(/宅配/g, '快遞').replace(/([擦燒晾])乾/g, '$1干').replace(/乾([淨燥])/g, '干$1').replace(/乾/g, '\uE000')).replace(/\uE000/g, '乾') : s; }
}
export async function setLang(l, remember = true) {
  await prepare(l); lang = l; if (remember) try { localStorage.setItem(KEY, l); } catch { /* 無痕模式 */ }
  document.documentElement.lang = LANGS[l][2];
  if (!watching) { eye.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR }); watching = true; }
  if (l === 'hans') hansify(document.body);
}
/** 首次載入；語言檔讀不到時退回繁體，商店照樣能用 */
export const initLang = allow => setLang(allow && !allow.includes(lang) ? 'hant' : lang, false).catch(() => setLang('hant', false));
export const picker = (allow = Object.keys(LANGS)) => `<select id="lang" aria-label="語言 Language" data-raw>${allow.map(k => `<option value="${k}" ${k === lang ? 'selected' : ''}>${LANGS[k][1]}</option>`).join('')}</select>`;
/** 店主若用簡體輸入，統一存成繁體，之後才能正確轉換 */
export async function toHant(list) {
  const cjk = s => /[\u4e00-\u9fff]/.test(s);
  if (!list.some(cjk)) return list;
  if (!window.OpenCC) await script('assets/vendor/opencc-t2cn.js').catch(() => {});
  if (!window.OpenCC) return list;
  const s = window.OpenCC.Converter({ from: 'tw', to: 'cn' }), need = list.map(x => cjk(x) && s(x) === x);
  if (!need.some(Boolean)) return list;
  try { if (!toHant.c) { const keep = window.OpenCC; window.OpenCC = undefined; await script('assets/vendor/opencc-cn2t.js'); toHant.c = window.OpenCC.Converter({ from: 'cn', to: 'tw' }); window.OpenCC = keep; } } catch { return list; }
  return list.map((x, i) => need[i] ? toHant.c(x) : x);
}
