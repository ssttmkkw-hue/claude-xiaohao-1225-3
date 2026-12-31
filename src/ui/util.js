import { icon, res, flag } from './icons.js';
import { TECH, BLD, WON, COMPANIES, WORKS, FOCI, TERRAIN_NAME, IMPROVEMENTS, RES_NAME, RESOURCES } from '../core/data.js';
import { LANDMARKS } from '../core/worldgen.js';
export { icon, res, flag };
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const num = v => { const a = Math.abs(v); return a >= 10000 ? (v / 1000).toFixed(1) + 'k' : a >= 10 || Number.isInteger(v) ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString(); };
export const sgn = v => (v > 0 ? '+' : '') + num(v);
/** A number with its Chinese measure word. */
const UNIT = { turn: '回合', tile: '格', citizen: '人口', company: '支部队', building: '座建筑', tradition: '项传统', people: '个文明', save: '个存档' };
export const plural = (n, w) => `${n} ${UNIT[w] || w}`;
export const turns = n => (n > 98 ? '很久' : plural(Math.max(1, Math.ceil(n)), 'turn'));
/** A row of yields, skipping zeros. */
export const yields = (y, plus = true) => RESOURCES.map((k, i) => (y[i] ? res(k, num(y[i]), plus) : '')).join('');
export const btn = (act, label, o = {}) => `<button class="btn ${o.cls || ''}" data-a="${act}"${o.off ? ' disabled' : ''}${o.tip ? ` data-tip="${esc(o.tip)}"` : ''}>${o.icon ? icon(o.icon) : ''}<span>${label}</span></button>`;
export const ibtn = (act, ic, label, cls = '') => `<button class="ib ${cls}" data-a="${act}" aria-label="${esc(label)}" data-tip="${esc(label)}">${icon(ic)}</button>`;
export const bar = (v, cls = '') => `<span class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%"></i></span>`;
export const stage = p => (p < 3 ? '小村' : p < 6 ? '村庄' : p < 10 ? '城镇' : p < 16 ? '城市' : '都会');
export const landName = t => { const w = t.t === 'coast' || t.t === 'ocean'; if (t.w) return WON[t.w].name; if (t.lm) return LANDMARKS[t.lm].name; if (t.v && t.o < 0) return '自由村落'; if (w) return TERRAIN_NAME[t.t]; if (t.e === 2) return '山脉'; if (t.f === 'oasis') return '绿洲'; const n = TERRAIN_NAME[t.t]; return t.f ? (t.f === 'jungle' ? '丛林' : t.t === 'snow' || t.t === 'tundra' ? '北方森林' : '森林') + (t.e ? ' hills' : '') : t.e ? `${n}丘陵` : n; };
export const projInfo = p => p.k === 'b' ? { name: BLD[p.id].name, desc: BLD[p.id].desc, y: BLD[p.id].y, m: p.id === 'power' || p.id === 'lab' ? p.id : p.id } : p.k === 'w' ? { name: WON[p.id].name, desc: WON[p.id].desc, y: WON[p.id].y, m: p.id } : p.k === 'u' ? { name: COMPANIES[p.id].name, desc: COMPANIES[p.id].desc, y: [0, 0, 0, 0, 0], m: { inf: 'inf0', arc: 'arc0', cav: 'cav0', sie: 'sie0', nav: 'nav1', mec: 'mec0' }[p.id] } : p.k === 's' ? { name: '开拓者', desc: '在你选的地方再建一座城。花掉 1 个人口。', y: [0, 0, 0, 0, 0], m: 'settler' } : { name: WORKS[p.id].name, desc: WORKS[p.id].desc, y: [0, 0, 0, 0, 0], m: WORKS[p.id].m };
export { TECH, BLD, WON, COMPANIES, FOCI, IMPROVEMENTS, RES_NAME, RESOURCES, LANDMARKS };
