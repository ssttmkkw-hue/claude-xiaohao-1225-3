// Armies, movement orders, combat previews and battles.
import { clamp } from './util.js';
import { COMPANIES, DIFFICULTY, RULES } from './data.js';
import { civFx, isLand, armyList, armiesOf, citiesOf, findPath, emit, eraOf, dirty, capitalOf } from './economy.js';

export const tierOf = (c, t) => { const h = k => (c.tech[k] ? 1 : 0); return t === 'inf' ? (h('mechanization') ? 3 : h('gunpowder') ? 2 : h('bronze')) : t === 'arc' ? (h('mechanization') ? 3 : h('gunpowder') ? 2 : h('siegecraft')) : t === 'cav' ? (h('gunpowder') ? 2 : h('architecture')) : t === 'sie' ? (h('mechanization') ? 3 : h('gunpowder') ? 2 : 0) : t === 'nav' ? (h('mechanization') ? 3 : h('steamships') ? 2 : h('cartography')) : 0; };
export const naval = a => a.k === 'army' && a.co.every(c => c.t === 'nav');
export const maxMp = (g, a) => a.k === 'explorer' ? 3 : a.k === 'settlers' ? 3 : Math.min(...a.co.map(c => COMPANIES[c.t].mp));
export const companyPower = (g, ci, t) => COMPANIES[t].power + (civFx(g, ci)[t] || 0);
export const armyAt = (g, i, pred) => armyList(g).find(a => a.at === i && (!pred || pred(a)));
export const cityAt = (g, i) => { const t = g.s.tiles[i]; if (t.c < 0) return null; const c = g.s.cities[t.c]; return c && c.at === i ? c : null; };
export const avgHp = a => (a.co && a.co.length ? a.co.reduce((s, c) => s + c.hp, 0) / a.co.length : 100);

export function newUnit(g, ci, k, at, co) {
  const a = { id: g.s.nid++, civ: ci, k, at, co: co || [], mp: 0, path: [], goal: -1, fort: 0, auto: 0, atk: 0, name: '' }; g.s.armies[a.id] = a;
  if (k === 'army') { const cap = capitalOf(g, ci), n = ++g.s.civs[ci].stat.raised; a.name = `${cap ? cap.name : g.s.civs[ci].name} ${['Guard', 'Lances', 'Company', 'Vanguard', 'Watch', 'Banner', 'Wardens', 'Column'][n % 8]}`; }
  a.mp = maxMp(g, a); emit(g, 'spawn', { id: a.id, at }); return a;
}
export function raise(g, city, type) {
  const xp = city.b.barracks ? 2 : 0, co = { t: type, hp: 100, xp }, nav = !!COMPANIES[type].naval; let at = city.at;
  const mine = armyList(g).find(a => a.civ === city.civ && a.k === 'army' && a.at === city.at && naval(a) === nav && a.co.length < RULES.maxCompanies);
  if (mine) { mine.co.push(co); emit(g, 'spawn', { id: mine.id }); return mine; }
  if (armyAt(g, at, a => a.k === 'army')) for (let d = 0; d < 6; d++) { const b = g.grid.nb[city.at * 6 + d]; if (b >= 0 && isLand(g.s.tiles[b]) !== nav && g.s.tiles[b].e < 2 && !armyAt(g, b, a => a.k === 'army')) { at = b; break; } }
  return newUnit(g, city.civ, 'army', at, [co]);
}
export const removeUnit = (g, a) => { delete g.s.armies[a.id]; emit(g, 'gone', { id: a.id, at: a.at }); };

/** Movement cost for one step; Infinity-like values are impassable. */
export function stepCost(g, a, from, to, d, end) {
  const T = g.s.tiles, t = T[to], s = T[from], c = g.s.civs[a.civ], nav = naval(a), fog = !c.ai && !(t.ex >> a.civ & 1);
  if (fog) return 1.6;
  const foe = armyAt(g, to, x => x.k === 'army' && x.civ !== a.civ); if (foe && a.k === 'army' && !end) return 1e9; if (foe && a.k !== 'army' && g.dip(g, a.civ, foe.civ).war) return 1e9;
  if (t.o >= 0 && t.o !== a.civ && a.k === 'army') { const r = g.dip(g, a.civ, t.o); if (!r.war && !r.borders && !r.ally) return 1e9; }
  if (!isLand(t)) { if (nav) return 1; if (!c.tech.sailing) return 1e9; if (t.t === 'ocean' && !c.tech.cartography) return 1e9; return isLand(s) ? 2 : 1; }
  if (nav) { const ct = cityAt(g, to); return ct && (ct.civ === a.civ || end) ? 1 : 1e9; }
  if (t.e === 2) return 1e9; const ct = cityAt(g, to); if (ct && ct.civ !== a.civ && a.k === 'army' && !end) return 1e9;
  if (s.rd && t.rd && (!(s.rv >> d & 1) || t.rd > 1 || c.tech.engineering)) return t.rd === 3 ? 0.34 : 0.5;
  return (t.e ? 2 : 1) + (t.f && t.f !== 'oasis' ? (a.k === 'explorer' ? 0.5 : 1) : 0) + (s.rv >> d & 1 && !c.tech.engineering ? 1 : 0) + (isLand(s) ? 0 : 1);
}
export const pathFor = (g, a, to) => findPath(g, a.at, to, (x, y, d, e) => stepCost(g, a, x, y, d, e));
export const turnsFor = (g, a, path) => { let k = 0, p = a.at; for (const i of path) { k += Math.min(stepCost(g, a, p, i, g.grid.dirTo(p, i), false), 3); p = i; } return Math.max(1, Math.ceil(k / maxMp(g, a))); };

export function enemyAt(g, ci, i) {
  const ct = cityAt(g, i); if (ct && ct.civ !== ci && g.dip(g, ci, ct.civ).war) return { city: ct, army: armyAt(g, i, a => a.k === 'army' && a.civ === ct.civ) };
  const a = armyAt(g, i, x => x.civ !== ci && x.k === 'army' && g.dip(g, ci, x.civ).war); return a ? { army: a } : null;
}

/** Spend movement along the stored path. Returns the tiles walked. */
export function advance(g, a) {
  const walked = []; let guard = 40;
  while (a.path.length && a.mp > 0.01 && guard--) {
    const to = a.path[0], d = g.grid.dirTo(a.at, to); if (d < 0) { a.path = []; break; }
    const foe = a.k === 'army' && enemyAt(g, a.civ, to); if (foe) { if (a.path.length === 1 && !a.atk) { a.path = []; flush(); battle(g, a, to); return walked; } a.path = []; break; }
    g.reveal(g, a.civ, to, 0); let k = stepCost(g, a, a.at, to, d, a.path.length === 1);
    const block = a.k === 'army' && armyAt(g, to, x => x.k === 'army' && x.id !== a.id);
    if (block) { if (block.civ === a.civ && a.path.length === 1 && naval(block) === naval(a) && block.co.length + a.co.length <= RULES.maxCompanies) { flush(); mergeInto(g, a, block); return walked; } if (a.path.length === 1 || block.civ !== a.civ) { a.path = []; break; } }
    if (k >= 1e6) { const goal = a.path[a.path.length - 1], alt = goal !== to && pathFor(g, a, goal); if (alt && alt[0] !== to && guard > 2) { a.path = alt; guard -= 6; continue; } a.path = []; break; }
    a.mp -= k; a.at = to; a.path.shift(); a.fort = 0; walked.push(to); g.reveal(g, a.civ, to, a.k === 'explorer' ? 3 : 2); g.arrive(g, a);
    if (!g.s.armies[a.id]) break;
  }
  flush(); return walked;
  function flush() { if (walked.length) emit(g, 'move', { id: a.id, path: [...walked] }); }
}
export function mergeInto(g, a, b) { b.co.push(...a.co); b.co.sort((x, y) => 'infcavarcsiemecnav'.indexOf(x.t) - 'infcavarcsiemecnav'.indexOf(y.t)); b.mp = Math.min(b.mp, a.mp); removeUnit(g, a); emit(g, 'spawn', { id: b.id, merge: 1 }); return b; }
export function splitArmy(g, a) {
  if (a.co.length < 2) return null; for (let d = 0; d < 6; d++) { const b = g.grid.nb[a.at * 6 + d]; if (b < 0 || armyAt(g, b, x => x.k === 'army') || stepCost(g, a, a.at, b, d, false) > 4 || (cityAt(g, b) && cityAt(g, b).civ !== a.civ)) continue; const half = a.co.splice(Math.ceil(a.co.length / 2)), n = newUnit(g, a.civ, 'army', b, half); n.mp = 0; emit(g, 'spawn', { id: a.id }); return n; } return null;
}

/* ---------- Combat ---------- */
export function armyPower(g, a, o = {}) {
  const c = g.s.civs[a.civ], fx = civFx(g, a.civ), at = o.tile === undefined ? a.at : o.tile, t = g.s.tiles[at], kinds = new Set(); let p = 0;
  for (const u of a.co) { kinds.add(u.t); let v = companyPower(g, a.civ, u.t) * (0.35 + 0.65 * u.hp / 100) * (1 + u.xp * 0.05); if (o.city) v *= u.t === 'sie' ? 3 : u.t === 'cav' ? 0.75 : 1; else if (u.t === 'cav' && !t.e && !t.f) v *= 1.15; if (u.t === 'nav' && isLand(t)) v *= 0.85; if (u.t !== 'nav' && !isLand(g.s.tiles[a.at])) v *= 0.4; p += v; }
  p *= 1 + (kinds.size - 1) * 0.08; p *= 1 + ((o.attack ? fx.atk : fx.def) || 0) / 100;
  if (!o.attack) { if (t.e === 1) p *= 1.2; if (t.f && t.f !== 'oasis') p *= 1.12; if (a.fort) p *= 1.2; if (o.river) p *= 1.15; }
  if (!c.ai) p *= o.attack ? 1 : DIFFICULTY[g.s.diff].defend; return p;
}
export function cityPower(g, city, withArmy = true) {
  const c = g.s.civs[city.civ], fx = civFx(g, city.civ); let p = 9 + city.pop * 0.9 + eraOf(c) * 8 + (city.b.walls ? 12 : 0) + (city.b.castle ? 16 : 0) + (g.s.tiles[city.at].rv ? 2 : 0);
  p *= (1 + (fx.def || 0) / 100) * (city.focus === 'mil' ? 1.5 : 1) * (0.55 + 0.45 * city.hp / 100); if (!c.ai) p *= DIFFICULTY[g.s.diff].defend;
  if (withArmy) { const a = armyAt(g, city.at, x => x.k === 'army' && x.civ === city.civ); if (a) p += armyPower(g, a) * 0.6; } return p;
}
/** What would happen if `a` attacked tile `i`? The same numbers drive the real battle (± a little luck). */
export function preview(g, a, i) {
  const foe = enemyAt(g, a.civ, i); if (!foe) return null; const river = !!(g.s.tiles[a.at].rv >> g.grid.dirTo(a.at, i) & 1);
  const A = armyPower(g, a, { attack: 1, tile: i, city: !!foe.city }), D = foe.city ? cityPower(g, foe.city) : armyPower(g, foe.army, { river }), r = A / Math.max(1, D);
  const arc = a.co.filter(c => c.t === 'arc' || c.t === 'sie').length / a.co.length, give = clamp((foe.city ? 27 : 36) * Math.pow(r, 0.9), 5, 100), take = clamp((foe.city ? 24 : 30) / Math.pow(r, 0.9) * (1 - arc * 0.33), 3, 100);
  const hp = foe.city ? foe.city.hp : avgHp(foe.army), my = avgHp(a), notes = [];
  if (foe.city) { if (foe.city.b.walls) notes.push('City walls'); if (a.co.some(c => c.t === 'sie')) notes.push('Your siege engines ×3'); } else { const t = g.s.tiles[i]; if (t.e === 1) notes.push('They hold a hill'); if (t.f && t.f !== 'oasis') notes.push('They hold a forest'); if (foe.army.fort) notes.push('They are dug in'); if (river) notes.push('Attack across a river'); }
  if (new Set(a.co.map(c => c.t)).size > 1) notes.push('Combined arms');
  const verdict = give >= hp && take < my ? 'Decisive victory' : r > 1.25 ? 'In your favour' : r > 0.85 ? 'Even fight' : take >= my ? 'Likely disaster' : 'Costly attack';
  return { A: Math.round(A), D: Math.round(D), give: Math.round(give), take: Math.round(take), hp: Math.round(hp), my: Math.round(my), r, verdict, notes, foe };
}
const hurt = (g, a, dmg) => { for (const c of a.co) c.hp -= dmg * (0.85 + g.rnd() * 0.3); a.co = a.co.filter(c => c.hp > 1); if (!a.co.length) { removeUnit(g, a); return true; } return false; };

export function battle(g, a, i) {
  const p = preview(g, a, i); if (!p || a.atk || a.mp <= 0) return null; const S = g.s, foe = p.foe, luck = () => 0.88 + g.rnd() * 0.24; const dci = foe.city ? foe.city.civ : foe.army.civ;
  a.atk = 1; a.mp = 0; a.fort = 0; a.path = []; const give = p.give * luck(), take = p.take * luck();
  const ev = { id: a.id, foe: foe.army ? foe.army.id : 0, city: foe.city ? foe.city.id : 0, from: a.at, at: i, civ: a.civ, dciv: dci, co: a.co.map(c => c.t), dco: foe.army ? foe.army.co.map(c => c.t) : [] };
  g.out.push({ t: 'battle', ...ev }); const rec = g.out[g.out.length - 1];
  S.civs[a.civ].stat.battles++; let won = false, dead = false;
  if (foe.city) {
    const ct = foe.city; ct.last = S.turn; ct.threat = 6; ct.hp -= give; if (foe.army) hurt(g, foe.army, give * 0.45); const lost = hurt(g, a, take); dead = lost;
    if (ct.hp <= 0) { if (!lost && !naval(a)) { won = true; capture(g, a, ct); } else ct.hp = 1; }
  } else { won = hurt(g, foe.army, give); dead = hurt(g, a, take); if (!dead) for (const c of a.co) c.xp = Math.min(6, c.xp + (won ? 1 : 0.5)); if (won && !dead && !naval(a) && isLand(S.tiles[i])) { a.at = i; g.reveal(g, a.civ, i, 2); g.arrive(g, a); } if (won) S.civs[a.civ].stat.won++; }
  rec.won = won; rec.dead = dead; const D = g.dip(g, a.civ, dci); D.ws = D.ws || 0; const s = a.civ < dci ? 1 : -1; D.ws += s * ((won ? 8 : 0) - (dead ? 8 : 0) + (give - take) * 0.08 + (won && foe.city ? 20 : 0));
  const pl = S.player; if (dci === pl) g.note(g, pl, 'war', foe.city ? `${S.civs[a.civ].name} attacked ${foe.city.name}!` : `${S.civs[a.civ].name} attacked your army.`, i); else if (a.civ === pl) g.note(g, pl, 'war', dead ? 'Your army was lost in the attack.' : won ? (foe.city ? '' : 'Victory! The enemy army is broken.') : 'The enemy holds, but is weakened.', i);
  g.stamp++; return { ...p, won, dead };
}

export function capture(g, a, city) {
  const S = g.s, from = city.civ, to = a.civ, V = S.civs[from], pl = S.player;
  const mercy = from === pl && (S.diff === 'relaxed' || citiesOf(g, pl).length === 1);
  if (mercy) { // the player always gets to rebuild
    const pay = Math.round(V.gold * 0.35); V.gold -= pay; S.civs[to].gold += pay; city.hp = 35; g.peace(g, from, to, 18); g.note(g, pl, 'war', `${city.name} was overrun, but the enemy accepted ${pay} gold and went home. You can rebuild.`, city.at); return;
  }
  for (const x of armyList(g)) if (x.at === city.at && x.civ === from) removeUnit(g, x);
  if (to === pl) S.inbox.push({ id: 'captured', city: city.id, from });
  transferCity(g, city, to); city.hp = 40; city.pop = Math.max(1, city.pop - 1); a.at = city.at; emit(g, 'move', { id: a.id, path: [city.at] });
  g.note(g, pl, 'war', to === pl ? `You have taken ${city.name}.` : `${S.civs[to].name} captured ${city.name} from ${V.name}.`, city.at); S.civs[to].stat.captured++;
  // Wars are fought over something, not to extinction: on gentler settings a captured city usually settles the matter
  if (S.civs[to].ai && S.civs[from].alive && g.rnd() < (S.diff === 'strategic' ? 0.45 : 0.85)) g.peace(g, from, to, 20);
}
export function transferCity(g, city, to) {
  const S = g.s, from = city.civ; city.civ = to; city.q = []; city.ps = 0; if (city.cap) city.cap = false;
  for (const i of g.grid.ring(city.at, RULES.borderRadius + 1)) if (S.tiles[i].c === city.id) S.tiles[i].o = to;
  for (const w of city.w) { S.wonders[w] = to; S.civs[from].wonders = S.civs[from].wonders.filter(x => x !== w); S.civs[to].wonders.push(w); }
  g.reveal(g, to, city.at, 3); dirty(g); g.stamp++; g.mapVer++; S.civs[to].roadsDirty = 1; const left = citiesOf(g, from);
  if (!left.length) { S.civs[from].alive = false; for (const x of armiesOf(g, from)) removeUnit(g, x); g.note(g, S.player, 'dip', `${S.civs[from].name} is no more.`, city.at); } else if (!left.some(c => c.cap)) left.sort((a, b) => b.pop - a.pop)[0].cap = true;
}
export function heal(g, a) { if (a.k !== 'army') return; const t = g.s.tiles[a.at], r = cityAt(g, a.at) ? 22 : t.o === a.civ ? 14 : 7; if (!a.atk) for (const c of a.co) c.hp = Math.min(100, c.hp + r); a.atk = 0; }
export const militaryPower = (g, ci) => armiesOf(g, ci).reduce((s, a) => s + (a.k === 'army' ? armyPower(g, a) : 0), 0) + citiesOf(g, ci).length * 4;
