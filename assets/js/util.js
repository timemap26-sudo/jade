export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** 金額一律是美金；四捨五入到分，避免小數相加的誤差 */
export const cents = n => Math.round((Number(n) || 0) * 100) / 100;
export const money = n => { const v = cents(n); return 'US$' + v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
export const safeColor = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#8a7d8c';
export const safeUrl = u => /^(https:\/\/|images\/)/.test(u || '') ? u : '';
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式可能不能寫入 */ } };
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}
let timer;
export function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3200);
}

/* 小珠子：每顆寶石都有一張臉 */
const FACE = {
  happy: '<path d="M30 52q5-7 10 0M60 52q5-7 10 0"/><path d="M43 60q7 8 14 0"/>',
  open: '<circle cx="35" cy="51" r="3.4" fill="currentColor"/><circle cx="65" cy="51" r="3.4" fill="currentColor"/><path d="M44 60q6 6 12 0"/>',
  sleepy: '<path d="M30 50q5 6 10 0M60 50q5 6 10 0"/><path d="M47 62h6"/>',
  wink: '<circle cx="35" cy="51" r="3.4" fill="currentColor"/><path d="M60 52q5-7 10 0M43 60q7 8 14 0"/>',
  sad: '<circle cx="35" cy="51" r="3.4" fill="currentColor"/><circle cx="65" cy="51" r="3.4" fill="currentColor"/><path d="M44 65q6-6 12 0"/>',
};
export const buddy = (color, mood = 'open') => { const c = safeColor(color), n = parseInt(c.slice(1), 16), dark = (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 105;
  return `<span class="orb" style="--c:${c};color:${dark ? '#fff4f8' : '#3a2142'}" aria-hidden="true"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">${FACE[mood]}<g fill="#ff8fab" stroke="none" opacity=".55"><ellipse cx="26" cy="61" rx="6" ry="3.6"/><ellipse cx="74" cy="61" rx="6" ry="3.6"/></g></svg></span>`; };
/* 珠鍊花邊 */
const HUES = ['#a679c4', '#efb6c8', '#d9cbe6', '#f0c987', '#a5cbe3', '#8fbf9f', '#c65a72', '#d6dff2'];
export const strand = () => { let o = ''; const step = 22, W = 1760; for (let i = 0; i * step <= W; i++) { const x = i * step, u = (x % 440) / 440, y = 10 + 34 * 4 * u * (1 - u), big = i % 20 === 10, r = big ? 14 : 10; o += `<circle cx="${x}" cy="${y.toFixed(1)}" r="${r}" fill="${HUES[i % 8]}"/><circle cx="${x - r * .3}" cy="${(y - r * .35).toFixed(1)}" r="${r * .24}" fill="#fff" opacity=".85"/>`; }
  return `<svg class="strand" viewBox="0 0 1760 62" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${o}</svg>`; };
/* 閃閃發光的小星星 */
export const sparkles = () => `<span class="sparkles" aria-hidden="true">${[[56, 20, 26], [72, 9, 34], [81, 24, 20], [49, 50, 18], [66, 78, 22], [90, 44, 16]].map(([x, y, s], i) => `<svg viewBox="0 0 24 24" style="left:${x}%;top:${y}%;width:${s}px;--d:${i * .7}s"><path d="M12 0c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12Z" fill="#fff"/></svg>`).join('')}</span>`;
