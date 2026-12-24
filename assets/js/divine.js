import { $, $$, esc, load, save, buddy } from './util.js';
import { t, lang, script } from './i18n.js';
import { TOPICS, STONES, ELEMENTS } from './stones.js';
import { DECK, QUESTIONS, PERIODS, MOODS, PACE } from './tarot-data.js';
import { TRI } from './iching-data.js';
import { readBirth, relation } from './iching.js';

const E = (s, ...a) => esc(t(s, ...a));
const list = a => a.map(x => t(x)).join(t('、'));

/* ---------- 牌面：線條圖案，全部以 SVG 繪製 ---------- */
const star = (x, y, r, n = 8, k = .38) => 'M' + Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
const gem = 'M50 14L72 34 64 82H36L28 34ZM28 34H72M50 14L42 34 46 82M50 14L58 34 54 82';
const rays = (x, y, a, b, n) => Array.from({ length: n }, (_, i) => { const t = i * 2 * Math.PI / n; return `M${(x + a * Math.cos(t)).toFixed(1)} ${(y + a * Math.sin(t)).toFixed(1)}L${(x + b * Math.cos(t)).toFixed(1)} ${(y + b * Math.sin(t)).toFixed(1)}`; }).join('');
const ci = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const moon = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 0 ${r} ${r * 1.35}a${r * .82} ${r * .82} 0 1 1 ${-r} ${-r * 1.35}Z`;
const inf = 'M50 24c6-9 20-9 20 0s-14 9-20 0-20-9-20 0 14 9 20 0Z';
const EMBLEM = [
  `M10 88H52L60 70M60 70L66 96M${''}${ci(74, 24, 9).slice(1)}M30 88L44 44 58 88M44 44${''}m-7 -8a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M58 60L72 48`, // 愚者：崖邊的旅人與太陽
  `${inf}M20 58H80M26 58V90M74 58V90M50 58V36M34 58l4-10 4 10M60 48h8v6h-8ZM50 36l-3-4 3-4 3 4Z`, // 魔術師
  `M22 20V90M78 20V90M16 20H28M72 20H84M16 90H28M72 90H84${moon(50, 46, 15)}M38 74H62M38 80H62`, // 女祭司
  `M50 88V52M50 70C38 70 34 60 34 54 44 54 50 60 50 70M50 64C62 64 66 54 66 48 56 48 50 54 50 64${ci(50, 34, 12)}M36 20l6 6 8-10 8 10 6-6`, // 皇后
  `M26 90V40H74V90M26 60H74M34 40V22l8 8 8-12 8 12 8-8V40M40 90V72H60V90`, // 皇帝
  `M50 12V90M38 24H62M32 36H68M28 48H72M30 90H70${ci(32, 74, 6)}${ci(68, 74, 6)}`, // 教皇
  `M50 84C20 62 24 40 38 40c8 0 12 8 12 12 0-4 4-12 12-12 14 0 18 22-12 44Z${star(50, 22, 11)}`, // 戀人
  `M24 42H76V68H24ZM24 42L50 18 76 42${ci(32, 80, 11)}${ci(68, 80, 11)}${star(50, 55, 8)}`, // 戰車
  `${inf}${ci(50, 62, 17)}${rays(50, 62, 20, 29, 16)}M43 60h1M56 60h1M46 69q4 4 8 0`, // 力量
  `M50 14L66 34V66H34V34ZM34 34H66M42 14H58M40 66L36 74H64L60 66${star(50, 50, 10)}M50 74V94`, // 隱者
  `${ci(50, 52, 34)}${ci(50, 52, 24)}${ci(50, 52, 7)}${rays(50, 52, 7, 34, 8)}`, // 命運之輪
  `M50 14V88M34 88H66M20 32H80M20 32L10 58H30ZM80 32L70 58H90ZM10 58q10 10 20 0M70 58q10 10 20 0`, // 正義
  `M18 16H82M50 16V44M50 44L42 62H58ZM50 62V70${ci(50, 79, 9)}${rays(50, 79, 12, 17, 12)}`, // 倒吊人
  `M12 74H88M50 74a20 20 0 0 1 0 0M28 74a22 22 0 0 1 44 0${rays(50, 74, 27, 37, 1)}M50 44V32M30 52l-8-8M70 52l8-8M34 90q16-8 32 0M50 20c-6 6-6 6 0 12 6-6 6-6 0-12`, // 死神：日出與種子
  `M24 20H44L40 42H28ZM56 60H76L72 84H60ZM40 34C56 38 58 48 62 60M36 38C50 44 54 50 58 60M34 42V48M26 48H42`, // 節制
  `M26 20q4 22 24 22t24-22M50 42V56${ci(36, 72, 10)}${ci(64, 72, 10)}M46 72H54M50 50${''}l-8 8M50 50l8 8`, // 惡魔
  `M36 90V36L50 22 64 36V90M30 90H70M36 52H64M46 66h8v10h-8ZM78 10L64 26H74L60 44M22 40l4 6M18 60l6 4`, // 高塔
  `${star(50, 38, 24)}${star(22, 22, 6)}${star(80, 24, 6)}${star(18, 58, 6)}${star(82, 58, 6)}M20 78q10-8 20 0t20 0 20 0M28 88q8-6 16 0t16 0 14 0`, // 星星
  `${moon(50, 32, 18)}M24 90V64H36V90M64 90V64H76V90M50 90q-8-10 0-18t0-14M22 64h16M62 64h16`, // 月亮
  `${ci(50, 50, 18)}${rays(50, 50, 23, 38, 16)}${ci(50, 50, 12)}`, // 太陽
  `M20 40L66 26V54L20 46ZM66 26q10 14 0 28M20 40v6${rays(78, 40, 6, 13, 6)}M30 90V74M50 90V68M70 90V74M26 78h8M46 72h8M66 78h8`, // 審判
  `M50 14C78 14 80 86 50 86S22 14 50 14ZM50 20C72 20 74 80 50 80S28 20 50 20Z${star(50, 50, 13)}${star(16, 18, 5, 4)}${star(84, 18, 5, 4)}${star(16, 84, 5, 4)}${star(84, 84, 5, 4)}`, // 世界
];
const PIP = {
  wands: 'M0 -9V9M0 -4L5 -8M0 1L-5 -3', cups: 'M-6 -7H6C6 1 3 3 0 3S-6 1 -6 -7ZM0 3V8M-4 8H4',
  swords: 'M0 -10V6M-5 2H5M0 6V9M0 -10L-2 -6M0 -10L2 -6', coins: `${ci(0, 0, 7)}M0 -4.5L4.5 0 0 4.5 -4.5 0Z` };
const POS = { 1: [[50, 50]], 2: [[50, 30], [50, 70]], 3: [[50, 26], [32, 66], [68, 66]], 4: [[32, 30], [68, 30], [32, 70], [68, 70]], 5: [[30, 26], [70, 26], [50, 50], [30, 74], [70, 74]], 6: [[34, 24], [66, 24], [34, 50], [66, 50], [34, 76], [66, 76]],
  7: [[32, 22], [68, 22], [50, 36], [32, 52], [68, 52], [32, 80], [68, 80]], 8: [[32, 18], [68, 18], [32, 39], [68, 39], [32, 60], [68, 60], [32, 81], [68, 81]], 9: [[28, 24], [50, 24], [72, 24], [28, 50], [50, 50], [72, 50], [28, 76], [50, 76], [72, 76]], 10: [[32, 16], [68, 16], [50, 27], [32, 39], [68, 39], [32, 61], [68, 61], [50, 73], [32, 84], [68, 84]] };
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const COURT = { 11: 'M38 26q12-14 24 0L58 32H42Z', 12: 'M36 32C36 14 64 14 64 32M36 32H64M50 18V8', 13: 'M34 32L32 16 42 24 50 12 58 24 68 16 66 32Z', 14: 'M32 32V14l9 9 9-13 9 13 9-9V32ZM32 27H68' };
export function face(c) {
  let art;
  if (c.major != null) art = `<g transform="translate(10 39)"><path d="${EMBLEM[c.major]}"/></g>`;
  else if (c.rank > 10) art = `<g transform="translate(10 39)"><path d="${COURT[c.rank]}"/><g transform="translate(50 62) scale(2.7)" stroke-width=".55"><path d="${PIP[c.suit]}"/></g></g>`;
  else art = POS[c.rank].map(([x, y]) => `<g transform="translate(${x + 10} ${y * 1.02 + 38}) scale(${c.rank === 1 ? 3 : c.rank < 4 ? 1.7 : c.rank < 7 ? 1.3 : 1})" stroke-width="${c.rank === 1 ? .5 : c.rank < 4 ? .85 : 1.1}"><path d="${PIP[c.suit]}"/></g>`).join('');
  const num = c.major != null ? ROMAN[c.major] : t(['侍者', '騎士', '王后', '國王'][c.rank - 11] || String(c.rank));
  return `<svg viewBox="0 0 120 190" class="face" role="img" aria-label="${E(c.name)}"><rect x=".5" y=".5" width="119" height="189" rx="7" fill="#f3eff4"/><path d="M14 152V74a46 46 0 0 1 92 0V152Z" fill="#dccfe5"/><g fill="none" stroke="#3b2342" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><rect x="6" y="6" width="108" height="178" rx="3" stroke-width=".6"/>${art}</g><text x="60" y="20" class="num">${num}</text><text x="60" y="171" class="nm">${E(c.name)}</text></svg>`;
}
const BACK = `<svg viewBox="0 0 120 190" aria-hidden="true"><rect x=".5" y=".5" width="119" height="189" rx="7" fill="#4a2b56" stroke="#a78fb6" stroke-width=".8"/><g fill="none" stroke="#d9cbe2" stroke-width=".8"><rect x="6" y="6" width="108" height="178" rx="3" stroke-opacity=".6"/><g transform="translate(10 45)"><path d="${gem}"/><path d="${rays(50, 48, 46, 52, 24)}" stroke-opacity=".55"/></g></g></svg>`;
export const tarotArt = () => `<div class="trio"><i>${face(DECK[18])}</i><i>${face(DECK[17])}</i><i>${face(DECK[19])}</i></div>`;

/* 先天八卦圖 */
const triG = (k, x, y, rot, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${[...TRI[k].b].map((b, i) => { const yy = 9 - i * 9; return b === '1' ? `<path d="M-15 ${yy}H15"/>` : `<path d="M-15 ${yy}H-3.5M3.5 ${yy}H15"/>`; }).join('')}</g>`;
export function trigramRing() {
  const o = ['乾', '巽', '坎', '艮', '坤', '震', '離', '兌'];
  return `<svg class="ringart" viewBox="0 0 300 300" role="img" aria-label="${E('先天八卦圖')}"><g fill="none" stroke="currentColor" stroke-width="5">${o.map((k, i) => { const a = i * Math.PI / 4 - Math.PI / 2; return triG(k, 150 + 112 * Math.cos(a), 150 + 112 * Math.sin(a), i * 45); }).join('')}</g>
  <g transform="translate(150 150)"><circle r="54" fill="#f3eff4"/><path d="M0 -54A54 54 0 0 1 0 54A27 27 0 0 1 0 0A27 27 0 0 0 0 -54Z" fill="#7a4a9c"/><circle cy="-27" r="7.5" fill="#7a4a9c"/><circle cy="27" r="7.5" fill="#f3eff4"/></g></svg>`;
}

/* ---------- 推薦 ---------- */
// score: {寶石名: 分數}；沒有對應材質時改看商品的五行或寓意
const shelf = (ctx, score, extra) => ctx.products.map(p => ({ p, s: (score[p.stone] || 0) * 2 + extra(p) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3).map(x => x.p);
const stoneTile = (n, why, i) => `<div class="stone">${buddy(STONES[n].color, i ? 'wink' : 'happy')}<div><h3>${E(n)}</h3><p>${E(STONES[n].nick)}${lang === 'en' ? '. ' : '。'}${E(STONES[n].say)}</p><p class="why">${esc(why)}</p></div></div>`;
function recHtml(ctx, tops, items, why) {
  const exact = items.some(p => tops.includes(p.stone));
  return `<section class="rec"><h2>${E('跟你最合拍的寶石')}</h2><div class="stones">${tops.map((n, i) => stoneTile(n, why(n), i)).join('')}</div>
  ${items.length ? `<h2>${exact ? E('店裡剛好有它們') : E('店裡有相似的小夥伴')}</h2>${exact ? '' : `<p>${E('這幾種寶石現在沒有現貨，先看看寓意接近的吧。')}</p>`}<div class="grid small">${items.map(p => ctx.card(p)).join('')}</div>` : `<p>${E('店裡現在沒有對應的現貨，可以先把寶石名字記下來。')}</p>`}</section>`;
}
const rnd = n => { const m = Math.floor(2 ** 32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= m); return a[0] % n; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 塔羅 ---------- */
const ANSWER = ['牌面是笑著的，往前走的阻力不大。', '大致順利，只是需要你主動照顧它。', '條件還在慢慢累積，先別急著要答案。', '眼前有點小阻礙，處理好再前進會更穩。'];
const ALL = { all: '整體運勢', ...TOPICS };
let redraw; // 切換語言時，用同一組牌重畫目前的畫面
export function tarotView(ctx, again) {
  if (again && redraw) return redraw(ctx);
  const st = { topic: 'all', period: 'month', q: QUESTIONS.all[0], ...load('jade.tarot', {}) };
  if (!ALL[st.topic]) st.topic = 'all'; if (!PERIODS[st.period]) st.period = 'month'; if (!st.q) st.q = QUESTIONS[st.topic][0];
  ask(ctx, st);
}
const stage = (fn, ...a) => { redraw = ctx => fn(ctx, ...a); };
const pos = st => st.topic === 'all' ? ['感情與人際', '工作與財運', '身心狀態'] : ['現在的樣子', '關鍵的小線索', '給你的悄悄話'];
function ask(ctx, st) {
  stage(ask, st);
  const preset = QUESTIONS[st.topic].includes(st.q), chips = (o, k, on) => Object.entries(o).map(([v, n]) => `<button type="button" data-${k}="${v}" aria-pressed="${v === on}">${E(n)}</button>`).join('');
  ctx.main.innerHTML = `<section class="band ask"><div class="askart">${tarotArt()}</div><form id="ask"><h1>${E('塔羅小占卜')}</h1><p>${E('深呼吸，心裡想著一件事。選好主題和時間，再憑感覺抽三張牌。')}</p>
    <fieldset><legend>${E('想聊哪方面？')}</legend><div class="chips">${chips(ALL, 't', st.topic)}</div></fieldset>
    <fieldset><legend>${E('想問什麼呢？')}</legend><div class="chips">${QUESTIONS[st.topic].map((q, i) => `<button type="button" data-q="${i}" aria-pressed="${q === st.q}">${E(q)}</button>`).join('')}</div>
    <label for="own"><span>${E('或是自己寫')}</span><input id="own" maxlength="60" placeholder="${E('例：下個月搬家會順利嗎？')}" value="${preset ? '' : esc(st.q)}"></label></fieldset>
    <fieldset><legend>${E('想看多久的運勢？')}</legend><div class="chips">${chips(PERIODS, 'p', st.period)}</div></fieldset>
    <button class="btn">${E('開始洗牌')}</button></form></section>`;
  $('#ask').onclick = e => { const b = e.target.closest('.chips button'); if (!b) return;
    if (b.dataset.t) { st.topic = b.dataset.t; st.q = QUESTIONS[st.topic][0]; ask(ctx, st); $(`[data-t=${st.topic}]`).focus(); return; }
    if (b.dataset.p) st.period = b.dataset.p; else { st.q = QUESTIONS[st.topic][b.dataset.q]; $('#own').value = ''; }
    $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#own').oninput = e => { const v = e.target.value.trim(); st.q = v || QUESTIONS[st.topic][0]; $$('[data-q]').forEach(x => x.setAttribute('aria-pressed', !v && x.dataset.q === '0')); };
  $('#ask').onsubmit = e => { e.preventDefault(); save('jade.tarot', st); draw(ctx, st, shuffle(DECK).slice(0, 21).map(c => ({ c, rev: rnd(100) < 35 })), []); scrollTo(0, 0); };
}
function draw(ctx, st, fan, got) {
  stage(draw, st, fan, got);
  ctx.main.innerHTML = `<section class="band draw"><h1>${E(st.q)}</h1><p>${E(PERIODS[st.period])}　<span id="left"></span></p>
    <div class="fan">${fan.map((_, i) => `<button type="button" data-i="${i}" style="--i:${i - 10}" aria-label="${E('第 {0} 張牌', i + 1)}">${BACK}</button>`).join('')}</div>
    <div class="slots">${pos(st).map(n => `<div><span class="slot"></span><b>${E(n)}</b></div>`).join('')}</div>
    <p class="cta"><button class="btn ghost" type="button" id="auto">${E('幫我抽')}</button><button class="link" type="button" id="back">${E('換個問題')}</button></p></section>`;
  const root = $('.draw'), show = () => {
    got.forEach((g, k) => { const b = $(`.fan [data-i="${g}"]`); b.classList.add('gone'); b.disabled = true; if (!$$('.slot')[k].innerHTML) $$('.slot')[k].innerHTML = BACK; });
    $('#left').textContent = got.length === 0 ? t('憑感覺選三張') : got.length < 3 ? t('再選 {0} 張', 3 - got.length) : t('正在翻牌…');
    if (got.length === 3) { $('#auto').disabled = $('#back').disabled = true; setTimeout(() => { if (!root.isConnected) return;
      const lens = st.topic === 'all' ? [['love', 'people'][rnd(2)], ['work', 'wealth'][rnd(2)], 'mind'] : Array(3).fill(st.topic);
      read(ctx, st, got.map(g => fan[g]), lens); scrollTo(0, 0); $('h1', ctx.main).focus({ preventScroll: true }); }, 700); } };
  const pick = i => { if (got.length < 3 && !got.includes(i)) { got.push(i); show(); } };
  $('.fan').onclick = e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); };
  $('#auto').onclick = () => { while (got.length < 3) pick(rnd(21)); }; $('#back').onclick = () => ask(ctx, st);
  show();
}
function read(ctx, st, cards, lens) {
  stage(read, st, cards, lens);
  const names = pos(st), general = st.topic === 'all', tones = cards.map(x => x.c.tone[x.rev ? 1 : 0]), sum = tones.reduce((a, b) => a + b, 0) + (general ? 0 : tones[2] * .5);
  const mood = sum >= 3 ? 0 : sum >= 0.5 ? 1 : sum >= -1.5 ? 2 : 3, revs = cards.filter(x => x.rev).length, majors = cards.filter(x => x.c.major != null).length;
  const line = ({ c, rev }, k) => rev ? (c.linesRev ? t(c.linesRev[k]) : t('先照顧好逆位提醒的事：') + t(c.lines[k])) : t(c.lines[k]);
  const score = {}, src = {}, put = (n, v, w) => { score[n] = (score[n] || 0) + v; (src[n] ||= []).push(w); };
  cards.forEach((x, i) => x.c.stones.forEach((n, k) => put(n, (general ? 2 : 1.5 + i * .5) - k * .3, x.c.name)));
  if (!general) for (const n in STONES) if (score[n] && STONES[n].topics.includes(st.topic)) score[n] += 2;
  const tops = Object.keys(score).sort((a, b) => score[b] - score[a]).slice(0, 2);
  const why = n => t('因為你抽到了{0}。', [...new Set(src[n])].map(x => t('「{0}」', t(x))).join(lang === 'en' ? ' and ' : '')) + (!general && STONES[n].topics.includes(st.topic) ? t('大家也常把它和{0}連在一起。', lang === 'en' ? t(TOPICS[st.topic]).toLowerCase() : TOPICS[st.topic]) : '');
  const items = shelf(ctx, score, p => general ? 0 : p.topics?.includes(st.topic) ? 1 : 0), gap = lang === 'en' ? ' ' : '';
  const extra = [majors >= 2 ? '大牌來了好幾張，這件事對你的影響會比想像中久。' : majors === 0 ? '三張都是小牌，走向多半由日常的小決定推動，你有很大的調整空間。' : '', revs >= 2 ? '逆位比較多，先整理心情或收拾舊事，會比往外衝有用。' : revs === 0 ? '三張都是正位，能量很順，想做就去做吧。' : ''].filter(Boolean).map(x => t(x)).join(gap);
  ctx.main.innerHTML = `<section class="band read"><h1 tabindex="-1">${E(st.q)}</h1><p class="mood">${E('{0}的運勢', t(PERIODS[st.period]))}<b>${E(MOODS[mood])}</b></p>
    <div class="cards">${cards.map((x, i) => `<article style="--d:${i * .18}s"><div class="cardbox${x.rev ? ' rev' : ''}">${face(x.c)}</div><h2><small>${E(names[i])}</small>${E(x.c.name)}<em>${x.rev ? E('逆位') : E('正位')}</em></h2><p>${E(x.rev ? x.c.rev : x.c.up)}</p><p class="tip">${esc(line(x, lens[i]))}</p></article>`).join('')}</div>
    <div class="verdict">${buddy('#e8c1dd', ['happy', 'open', 'sleepy', 'sleepy'][mood])}<div><h2>${E('{0}可以這樣過', t(PERIODS[st.period]))}</h2><p>${E(ANSWER[mood])}${gap}${E(PACE[st.period][mood])}</p>${extra ? `<p>${esc(extra)}</p>` : ''}</div></div>
    ${recHtml(ctx, tops, items, why)}
    <p class="cta"><button class="btn ghost" type="button" id="again">${E('再問一題')}</button><a class="btn ghost" href="#/iching">${E('用生日找寶石')}</a></p></section>`;
  $('#again').onclick = () => { ask(ctx, st); scrollTo(0, 0); };
}

/* ---------- 易經 ---------- */
let lib, born; // born：最近一次的生日，只留在記憶體，供切換語言時重畫
const loadLunar = () => window.Solar ? Promise.resolve() : (lib ||= script('assets/vendor/lunar.js').catch(e => { lib = null; throw e; }));
const HOURS = '子丑寅卯辰巳午未申酉戌亥';
const hexSvg = (bits, move) => `<svg class="hex" viewBox="0 0 200 178" aria-hidden="true">${[...bits].map((b, i) => { const y = 160 - i * 29, m = move === i + 1; return `<g class="${m ? 'mv' : ''}" style="--d:${i * .12}s">${b === '1' ? `<rect x="10" y="${y}" width="180" height="13" rx="6.5"/>` : `<rect x="10" y="${y}" width="78" height="13" rx="6.5"/><rect x="112" y="${y}" width="78" height="13" rx="6.5"/>`}</g>`; }).join('')}</svg>`;
export function ichingView(ctx, again) {
  if (!again) born = null;
  const now = new Date(), Y = now.getFullYear(), en = lang === 'en', months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), two = n => String(n % 24).padStart(2, '0');
  loadLunar().catch(() => {});
  ctx.main.innerHTML = `<section class="band ask"><div class="askart">${trigramRing()}</div><form id="born"><h1>${E('易經八卦')}</h1><p>${E('告訴我你的生日，我來起一個專屬於你的本命卦，看看你的五行，再找出最疼你的寶石。')}</p>
    <fieldset><legend>${E('你的國曆生日')}</legend><div class="three"><label for="by"><span>${E('年')}</span><select id="by" required><option value="">${E('西元年')}</option>${Array.from({ length: Y - 1919 }, (_, i) => `<option value="${Y - i}">${Y - i}${!en && Y - i > 1911 ? `（民國 ${Y - i - 1911}）` : ''}</option>`).join('')}</select></label>
    <label for="bm"><span>${E('月')}</span><select id="bm" required><option value="">${E('月')}</option>${months.map((m, i) => `<option value="${i + 1}">${en ? m : `${i + 1} 月`}</option>`).join('')}</select></label><label for="bd"><span>${E('日')}</span><select id="bd" required><option value="">${E('日')}</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}${en ? '' : ' 日'}</option>`).join('')}</select></label></div></fieldset>
    <label for="bh"><span>${E('幾點出生的？（不知道可以跳過）')}</span><select id="bh"><option value="">${E('不清楚')}</option>${[...HOURS].map((h, i) => `<option value="${i}">${en ? '' : `${h}時　`}${two(i * 2 + 23)}:00–${two(i * 2 + 1)}:00</option>`).join('')}</select></label>
    <p id="berr" class="err" role="alert"></p><button class="btn">${E('幫我起卦')}</button><p class="fine">${E('生日只在你的裝置上計算，不會傳出去，也不會儲存。')}</p></form></section><div id="gua" aria-live="polite"></div>`;
  $('#born').onsubmit = async e => {
    e.preventDefault(); const y = +$('#by').value, m = +$('#bm').value, d = +$('#bd').value, h = $('#bh').value === '' ? null : +$('#bh').value, err = $('#berr'); err.textContent = '';
    if (!y || !m || !d) { err.textContent = t('年、月、日都要選喔'); return; }
    const day = new Date(y, m - 1, d);
    if (day.getMonth() !== m - 1) { err.textContent = t('這個月沒有 {0} 日喔，再看一下', d); return; }
    if (day > now) { err.textContent = t('這天還沒到呢，再確認一次生日吧'); return; }
    try { await loadLunar(); } catch { err.textContent = t('曆法資料沒有載入成功，請再按一次'); return; }
    if (!$('#gua')) return;
    born = [y, m, d, h]; result(ctx, readBirth(...born), h);
    $('.gname').focus({ preventScroll: true }); $('#gua').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };
  if (born) result(ctx, readBirth(...born), born[3]);
}
function result(ctx, r, h) {
  const en = lang === 'en', [rel, relSay] = relation(r.bodyEl, r.useEl), max = Math.max(...Object.values(r.count)), els = [...new Set([r.primary, r.secondary])];
  const of = el => Object.keys(STONES).filter(n => STONES[n].el === el), has = n => ctx.products.some(p => p.stone === n);
  const best = el => { const a = of(el); return a.find(has) || a[0]; }; // 同五行內優先列店裡有的
  const tops = els.length > 1 ? els.map(best) : [best(els[0]), of(els[0]).find(n => n !== best(els[0]))];
  const why = n => { const el = STONES[n].el; return el === r.primary ? t('它屬{0}，{0}生{1}，會一直滋養你。', t(el), t(r.bodyEl)) : t(r.min ? '它屬{0}，補上你比較少的{0}。' : '它屬{0}，補上你缺少的{0}。', t(el)); };
  const score = {}; for (const n in STONES) score[n] = STONES[n].el === r.primary ? 2 : STONES[n].el === r.secondary ? 1.5 : 0;
  const items = shelf(ctx, score, p => p.el === r.primary ? 2 : p.el === r.secondary ? 1 : 0);
  const hexName = x => en ? `${x.no}. ${t(x.full)}` : x.full, ZH = { 年: 'Year', 月: 'Month', 日: 'Day', 時: 'Hour' };
  $('#gua').innerHTML = `<section class="band gua"><div class="guahead"><div>${hexSvg(r.hex.bits, r.move)}<p class="fine">${E('亮亮的是動爻，第 {0} 爻', r.move)}</p></div>
    <div><p>${en ? `Lunar birthday: ${r.lunar.leap ? 'leap ' : ''}month ${r.lunar.month}, day ${r.lunar.day}` : r.lunarText}</p><h2 class="gname" tabindex="-1">${esc(hexName(r.hex))}</h2><p class="xiang">${E(r.hex.xiang)}</p><p>${E(r.hex.say)}</p><p>${E('動爻變化之後是')}<b>${en ? ' ' : ''}${esc(hexName(r.changed))}</b>${en ? '. ' : '，'}${E('這是你往後可以慢慢靠近的方向。')}${en ? ' ' : ''}${E(r.changed.say)}</p></div></div>
    <div class="wx"><div><h2>${E('你的五行小份量')}</h2><p>${r.pillars.map(([k, p]) => en ? `${ZH[k]}: ${t(p[0])}-${t(p[1])}` : `${k}柱${p}`).join('　')}</p><ul class="bars">${ELEMENTS.map(x => `<li class="${els.includes(x) ? 'need' : ''}"><b>${E(x)}</b><span><i style="width:${r.count[x] / max * 100}%"></i></span><em>${r.count[x]}</em></li>`).join('')}</ul></div>
    <div><h2>${E('你和世界的相處：{0}', t(rel))}</h2><p>${E('「{0}」屬{1}，代表你自己；「{2}」屬{3}，代表身邊的環境。', t(r.body), t(r.bodyEl), t(r.use), t(r.useEl))}${en ? ' ' : ''}${E(relSay)}</p><p>${E('{0}生{1}，所以屬{0}的寶石最疼你。', t(r.primary), t(r.bodyEl))}${en ? ' ' : ''}${els.length > 1 ? E(r.min ? '{0}的份量最少，可以當作第二選擇。' : '你剛好缺少{0}，可以當作第二選擇。', t(r.secondary)) : ''}</p></div></div>
    ${recHtml(ctx, tops, items, why)}
    <p class="also">${E('其他也很適合你的寶石：')}${els.map(el => E('{0}有{1}', t(el), list(of(el)))).join(en ? '; ' : '；')}${en ? '.' : '。'}</p>
    <details><summary>${E('這個卦是怎麼算的？')}</summary><p>${E('採梅花易數的年月日時起卦法：以農曆年的地支數、月數、日數相加除以 8 取上卦，再加時辰數取下卦，總和除以 6 取動爻。')}${en ? ' ' : ''}${h == null ? E('你沒有填時辰，下卦改用月與日之和，動爻用年月日之和，這是本站的簡化做法；知道時辰的話補上再算一次會更完整。') : ''}${en ? ' ' : ''}${E('五行份量取自八字各柱的天干與地支，依節氣換月、立春換年，不計藏干。')}</p></details></section>`;
}
