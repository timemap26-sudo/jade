import { TRI, HEX, byBits, ZHI, GAN_EL, ZHI_EL, MOTHER } from './iching-data.js';
import { ELEMENTS } from './stones.js';
const byNum = n => Object.keys(TRI).find(k => TRI[k].n === (n % 8 || 8));

/** 梅花易數年月日時起卦。lunar: {yearZhi, month, day}（農曆），hour: 0–11 時辰索引或 null */
export function castHex({ yearZhi, month, day }, hour) {
  const y = ZHI.indexOf(yearZhi) + 1, m = Math.abs(month), sum = y + m + day;
  // 有時辰：上卦＝年月日，下卦與動爻＝年月日時。無時辰：下卦改取月日之和，動爻取年月日之和
  const lowSum = hour == null ? m + day : sum + hour + 1;
  const up = byNum(sum), lo = byNum(lowSum), move = (hour == null ? sum : lowSum) % 6 || 6;
  const hex = HEX.find(h => h.up === up && h.lo === lo);
  const b = [...hex.bits]; b[move - 1] = b[move - 1] === '1' ? '0' : '1';
  const body = move <= 3 ? up : lo, use = move <= 3 ? lo : up; // 動爻所在為用，另一為體
  return { hex, move, changed: byBits(b.join('')), body, use, bodyEl: TRI[body].el, useEl: TRI[use].el };
}
export function relation(body, use) {
  if (body === use) return ['很合拍', '你和環境頻率一樣，做什麼都容易得到回應。'];
  if (MOTHER[body] === use) return ['被疼愛著', '身邊的人事物會來疼你，放心接受幫忙吧。'];
  if (MOTHER[use] === body) return ['很愛付出', '你習慣一直付出，記得也幫自己充充電。'];
  const ke = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  return ke[body] === use ? ['掌握得住', '你抓得住局面，只是會累一點，要記得休息。'] : ['有點壓力', '外面的壓力比較大，先抱抱自己、站穩腳步。'];
}
/** 需要 window.Solar（lunar-javascript） */
export function readBirth(y, mo, d, hour) {
  // 子時以 0 點計，其餘取時辰中點；未填時辰用正午，只取年月日三柱
  const s = window.Solar.fromYmdHms(y, mo, d, hour == null ? 12 : hour * 2, 0, 0), l = s.getLunar(), e = l.getEightChar();
  const pillars = [['年', e.getYear()], ['月', e.getMonth()], ['日', e.getDay()]];
  if (hour != null) pillars.push(['時', e.getTime()]);
  const count = Object.fromEntries(ELEMENTS.map(x => [x, 0]));
  pillars.forEach(([, p]) => { count[GAN_EL[p[0]]]++; count[ZHI_EL[p[1]]]++; });
  const cast = castHex({ yearZhi: l.getYearZhi(), month: l.getMonth(), day: l.getDay() }, hour);
  const primary = MOTHER[cast.bodyEl];
  const min = Math.min(...Object.values(count));
  const weak = ELEMENTS.filter(x => count[x] === min);
  const secondary = weak.includes(primary) ? primary : weak.find(x => x !== cast.bodyEl) || weak[0];
  return { lunar: { month: Math.abs(l.getMonth()), day: l.getDay(), leap: l.getMonth() < 0 }, lunarText: `農曆${l.getYearInGanZhi()}年${l.getMonthInChinese()}月${l.getDayInChinese()}`, pillars, count, min, weak, primary, secondary, ...cast };
}
