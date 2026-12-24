// 可寄送的國家與地區（ISO 3166 代碼）。增減寄送範圍只要改這裡，名稱由瀏覽器依語言顯示
const CODES = 'US CA MX GB IE FR DE NL BE LU CH AT IT ES PT DK SE NO FI IS PL CZ SK HU RO BG GR HR SI EE LV LT JP KR CN HK MO SG MY TH VN PH ID IN AE SA IL TR AU NZ ZA BR AR CL'.split(' ');
/** 地址一定要有州／省和郵遞區號才寄得到的國家 */
export const NEED_STATE = ['US', 'CA', 'AU'];
export const countryName = (code, lang) => { try { return new Intl.DisplayNames([lang === 'en' ? 'en' : 'zh-Hant-TW'], { type: 'region', style: lang === 'en' ? 'long' : 'short' }).of(code); } catch { return code; } };
export const countries = lang => CODES.map(c => [c, countryName(c, lang)]).sort((a, b) => a[1].localeCompare(b[1], lang === 'en' ? 'en' : 'zh-Hant-TW'));
