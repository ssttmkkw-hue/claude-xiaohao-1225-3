// Cities, yields, growth, automatic improvements, roads and trade. Everything routine happens here without the player.
import { hash2, Heap } from './util.js';
import { TECHS, TECH, BLD, BUILDINGS, WON, WONDERS, FOCI, GOV, TRAD, COMPANIES, YIELD, RESOURCE_TILE, IMPROVEMENTS, RULES, DIFFICULTY, MODES, WORKS, TRAD_MAX, SEASONS, PATRONAGE, PATRON_WAIT } from './data.js';
import { LANDMARKS } from './worldgen.js';
import { villageFx } from './villages.js';

export const tilesOf = g => g.s.tiles;
export const isLand = t => t.t !== 'ocean' && t.t !== 'coast';
export const has = (c, tech) => !!c.tech[tech];
export const cityList = g => Object.values(g.s.cities);
export const citiesOf = (g, ci) => cityList(g).filter(c => c.civ === ci);
export const armyList = g => Object.values(g.s.armies);
export const armiesOf = (g, ci) => armyList(g).filter(a => a.civ === ci);
export const capitalOf = (g, ci) => citiesOf(g, ci).find(c => c.cap) || citiesOf(g, ci)[0];
export const pace = g => MODES[g.s.mode].pace * (g.s.sandbox.fast ? 0.5 : 1);
/** Which quarter of the year it is, and how far through it, from the turn number alone. */
export const yearPhase = (g, turn = g.s.turn) => ((turn - 1) / MODES[g.s.mode].season + 0.3 + (g.s.shift || 0)) % 4;
export const season = g => SEASONS[g.s.winter ? 3 : Math.floor(yearPhase(g))];
export const eraOf = c => { const n = [0, 0, 0, 0]; for (const t of TECHS) if (c.tech[t.id]) n[t.era]++; return n[3] >= 2 ? 3 : n[2] >= 2 ? 2 : n[1] >= 2 ? 1 : 0; };
export const techCount = c => Object.keys(c.tech).length;
export const emit = (g, t, d = {}) => { g.out.push({ t, ...d }); };
export const coastal = (g, i) => { for (let d = 0; d < 6; d++) { const b = g.grid.nb[i * 6 + d]; if (b >= 0 && !isLand(g.s.tiles[b])) return true; } return false; };

/** Sum of every standing bonus a civilization enjoys. Cached until something changes. */
export function civFx(g, ci) {
  if (g.fx[ci]) return g.fx[ci];
  const c = g.s.civs[ci], f = {}, add = o => { for (const k in o) f[k] = (f[k] || 0) + o[k]; };
  for (const id in c.tech) add(TECH[id].fx); add(GOV[c.gov].fx); for (const id of c.trad) add(TRAD[id].fx);
  for (const id of c.wonders) add(WON[id].fx);
  for (const x of villageFx(g, ci)) add(x); for (const x of c.gains || []) add(x.fx);
  if (c.adv === 'sailors') add({ seaG: 1 }); if (c.adv === 'scholars') add({ capS: 2 });
  return (g.fx[ci] = f);
}
export const dirty = (g, ci) => { if (ci === undefined) g.fx = {}; else g.fx[ci] = null; };

export function hasResource(g, ci, res) { const T = g.s.tiles; for (let i = 0; i < T.length; i++) if (T[i].res === res && T[i].o === ci && T[i].imp) return true; return false; }

/** [food, production, gold, science, culture] for one tile. */
export function tileYield(g, i, ci) {
  const t = g.s.tiles[i], fx = ci >= 0 ? civFx(g, ci) : {}, c = g.s.civs[ci];
  if (t.u >= 0) return [1, 1, 1, 1, 1];
  if (t.w) return [0, 0, 0, 0, 0];
  if (t.e === 2) return [0, 0, 0, fx.mountS || 0, 0];
  const y = [...YIELD[t.t]];
  if (t.f === 'oasis') { y[0] = 3; y[1] = 0; y[2] = 1; }
  if (t.e === 1) y[1]++; if (t.f === 'forest') { y[1]++; y[4] += fx.forC || 0; } if (t.f === 'jungle') { y[0]++; y[4] += fx.forC || 0; }
  if (t.rv) y[2]++; if (!isLand(t)) y[2] += fx.seaG || 0;
  const add = a => { for (let k = 0; k < 5; k++) y[k] += a[k]; };
  if (t.res && (t.res !== 'oil' || (c && c.tech.industry))) add(RESOURCE_TILE[t.res].y); if (t.lm) add(LANDMARKS[t.lm].y);
  if (t.imp) {
    add(IMPROVEMENTS[t.imp].y);
    if (t.imp === 'farm') { y[0] += fx.farmF || 0; y[1] += fx.farmP || 0; } else if (t.imp === 'pasture') y[1] += fx.pastP || 0; else if (t.imp === 'mine') y[1] += fx.mineP || 0;
  }
  return y;
}

export function cityTiles(g, city) { const out = []; for (const i of g.grid.ring(city.at, RULES.borderRadius + 1)) if (g.s.tiles[i].c === city.id) out.push(i); return out; }
export const EAT = 2;

/** Full yield breakdown for a city. The interface shows exactly these numbers, so nothing is hidden. */
export function cityYield(g, city) {
  if (city._y && city._t === g.stamp) return city._y;
  const ci = city.civ, c = g.s.civs[ci], fx = civFx(g, ci), F = FOCI[city.focus], src = { land: [0, 0, 0, 0, 0], people: [0, 0, 0, 0, 0], buildings: [0, 0, 0, 0, 0], policy: [0, 0, 0, 0, 0] };
  const add = (a, b) => { for (let k = 0; k < 5; k++) a[k] += b[k]; };
  add(src.land, [3, 2, 1, 1, 1]);
  const opts = []; let urban = 0;
  for (const i of cityTiles(g, city)) { if (i === city.at) continue; const y = tileYield(g, i, ci); if (g.s.tiles[i].u >= 0) { add(src.land, y); urban++; continue; } const sc = y[0] * F.w[0] * 1.15 + y[1] * F.w[1] + y[2] * F.w[2] * 0.8 + y[3] * F.w[3] + y[4] * F.w[4]; if (sc > 0) opts.push([sc, i, y]); }
  opts.sort((a, b) => b[0] - a[0]);
  const worked = []; for (const o of opts) { if (worked.length >= city.pop) break; worked.push(o[1]); add(src.land, o[2]); }
  add(src.people, [0, 0, city.pop * 0.5, city.pop * 0.5, city.pop * 0.25]);
  for (const id in city.b) add(src.buildings, BLD[id].y); if (city.b.university) src.buildings[3] += fx.uniS || 0; if (city.ex) add(src.buildings, city.ex);
  for (const id of city.w) add(src.buildings, WON[id].y);
  add(src.policy, [fx.cF || 0, fx.cP || 0, fx.cG || 0, (fx.cS || 0) + (city.cap ? fx.capS || 0 : 0), fx.cC || 0]);
  const y = [0, 0, 0, 0, 0], keys = ['food', 'prod', 'gold', 'sci', 'cul'], lvl = DIFFICULTY[g.s.diff], hand = c.ai ? lvl.ai : lvl.player, year = season(g).fx;
  const pct = keys.map((k, n) => (fx[k] || 0) + F.boost[n] + year[n] + (city.cap ? fx.capAll || 0 : 0));
  for (let k = 0; k < 5; k++) { const base = src.land[k] + src.people[k] + src.buildings[k] + src.policy[k], b = base * (pct[k] / 100); src.policy[k] += b; y[k] = Math.round((base + b) * (k ? hand : 1) * 10) / 10; }
  city._t = g.stamp; return (city._y = { y, src, worked, pct, urban, surplus: Math.round((y[0] - city.pop * EAT) * 10) / 10 });
}
export const growNeed = (g, city) => Math.round((10 + 4.4 * Math.pow(city.pop, 1.6)) * pace(g) / (1 + (civFx(g, city.civ).growth || 0) / 100));
export const borderNeed = (g, city) => Math.round((8 + 4.2 * Math.pow(Math.max(0, city.nt - 7), 1.12)) * pace(g));

export function empireYield(g, ci) {
  const y = [0, 0, 0, 0, 0]; let surplus = 0;
  for (const c of citiesOf(g, ci)) { const r = cityYield(g, c); for (let k = 0; k < 5; k++) y[k] += r.y[k]; surplus += r.surplus; }
  const trade = g.s.routes.reduce((s, r) => s + (r.civ === ci ? r.gold : 0) + (r.to === ci ? r.share : 0), 0);
  y[2] += trade; if (!g.s.civs[ci].ai && g.s.sandbox.rich) { y[2] += 500; y[3] += 60 / pace(g); y[4] += 40; }
  return { y: y.map(v => Math.round(v * 10) / 10), surplus: Math.round(surplus * 10) / 10, trade };
}

/* ---------- Patronage: gold spent on everybody ---------- */
/** What each kind of patronage would cost and bring right now, and how many turns until the next one may be held. */
export function patronage(g, ci) {
  const c = g.s.civs[ci], y = empireYield(g, ci).y, wait = Math.max(0, PATRON_WAIT - (g.s.turn - (c.fundT ?? -99)));
  return PATRONAGE.map(p => { const n = Math.max(10, Math.round(y[p.to] * p.turns)), cost = Math.round(n * p.rate / 5) * 5 + 10; return { ...p, n, cost, wait, ok: !wait && c.gold >= cost && citiesOf(g, ci).length > 0 }; });
}
export function fund(g, ci, id) {
  const p = patronage(g, ci).find(x => x.id === id), c = g.s.civs[ci]; if (!p || !p.ok) return false; c.gold -= p.cost; c.fundT = g.s.turn;
  if (p.to === 3) c.sci += p.n; else if (p.to === 4) { c.cul += p.n; c.culT += p.n; } else { const cs = citiesOf(g, ci), all = cs.reduce((s, x) => s + cityYield(g, x).y[1], 0) || 1; for (const x of cs) x.ps += p.n * cityYield(g, x).y[1] / all; }
  g.stamp++; return p;
}

/* ---------- Projects ---------- */
/** Culture needed for the next tradition. */
export const tradCost = (g, c) => { const n = c.trad.length + c.picks; return n >= TRAD_MAX ? Infinity : Math.round((30 + 24 * Math.pow(n, 1.85)) * pace(g)); };
const LATE = [1, 1, 1.2, 1.45];
const ERA_COST = [1.15, 1.9, 2.7, 3.3];
export const techCost = (g, id) => Math.round(TECH[id].cost * ERA_COST[TECH[id].era] * pace(g));
export const techOpen = (c, id) => !c.tech[id] && (!TECH[id].any.length || TECH[id].any.some(a => c.tech[a]));
export function projectCost(g, city, p) {
  const c = g.s.civs[city.civ], fx = civFx(g, city.civ), P = pace(g);
  if (p.k === 'b') return Math.round(BLD[p.id].cost * LATE[TECH[BLD[p.id].tech].era] * P * (1 - Math.min(45, fx.build || 0) / 100));
  if (p.k === 'w') return Math.round(WON[p.id].cost * LATE[TECH[WON[p.id].tech].era] * P * (1 - Math.min(50, (fx.wonder || 0) + (hasResource(g, city.civ, 'stone') ? 10 : 0)) / 100));
  if (p.k === 's') return Math.round((24 + citiesOf(g, city.civ).length * 8 + Math.pow(citiesOf(g, city.civ).length, 2) * 2) * P * (1 - (fx.settle || 0) / 100));
  if (p.k === 'u') {
    let k = COMPANIES[p.id].cost * (1 + eraOf(c) * 0.35) * (p.id === 'mec' ? 0.6 : 1); if (city.b.barracks) k *= 0.75; if (city.focus === 'mil') k *= 0.75; k *= 1 - (fx.army || 0) / 100;
    if (p.id === 'cav' && hasResource(g, city.civ, 'horses')) k *= 0.75; if ((p.id === 'inf' || p.id === 'sie') && hasResource(g, city.civ, 'iron')) k *= 0.85; if (p.id === 'mec' && hasResource(g, city.civ, 'oil')) k *= 0.75;
    return Math.round(k * P);
  }
  return 0;
}
export const buyCost = (g, city, p) => Math.round(Math.max(0, projectCost(g, city, p) - city.ps) * 2.8 + 12);
export const projName = p => p.k === 'b' ? BLD[p.id].name : p.k === 'w' ? WON[p.id].name : p.k === 'u' ? COMPANIES[p.id].name : p.k === 's' ? '开拓者' : WORKS[p.id].name;
export const armyCap = (g, ci) => 3 + citiesOf(g, ci).length * 2 + citiesOf(g, ci).filter(c => c.b.barracks).length;
export const companyCount = (g, ci) => armiesOf(g, ci).reduce((s, a) => s + (a.k === 'army' ? a.co.length : 0), 0);

export function wonderSite(g, city, coast) {
  let best = -1, bv = -1;
  for (const i of g.grid.ring(city.at, 3)) {
    const t = g.s.tiles[i]; if (i === city.at || t.c !== city.id || !isLand(t) || t.e === 2 || t.w || t.lm || t.f === 'oasis') continue; if (coast && !coastal(g, i)) continue;
    const v = 10 - g.grid.dist(i, city.at) * 3 - (t.res ? 4 : 0) - (t.u >= 0 ? 3 : 0) - t.e * 1.5 + hash2(i, city.id, 5); if (v > bv) { bv = v; best = i; }
  } return best;
}
export function canProject(g, city, p) {
  const c = g.s.civs[city.civ];
  if (p.k === 'b') { const b = BLD[p.id]; return !city.b[p.id] && !!c.tech[b.tech] && (!b.coast || coastal(g, city.at)); }
  if (p.k === 'w') { const w = WON[p.id]; return !!c.tech[w.tech] && !(p.id in g.s.wonders) && city.w.length < RULES.wondersPerCity && (!w.coast || coastal(g, city.at)) && wonderSite(g, city, w.coast) >= 0; }
  if (p.k === 'u') { const u = COMPANIES[p.id]; return (!u.tech || !!c.tech[u.tech]) && (!u.naval || coastal(g, city.at)) && companyCount(g, city.civ) < armyCap(g, city.civ); }
  if (p.k === 's') return city.pop >= 2 || g.s.sandbox.rich;
  return true;
}
export function projectOptions(g, city) {
  const out = [];
  for (const b of BUILDINGS) if (canProject(g, city, { k: 'b', id: b.id })) out.push({ k: 'b', id: b.id });
  for (const w of WONDERS) if (canProject(g, city, { k: 'w', id: w.id })) out.push({ k: 'w', id: w.id });
  if (canProject(g, city, { k: 's' })) out.push({ k: 's', id: 's' });
  for (const id in COMPANIES) if (canProject(g, city, { k: 'u', id })) out.push({ k: 'u', id });
  for (const id in WORKS) out.push({ k: 'fair', id });
  return out;
}
export function suggestBuilding(g, city) {
  const F = FOCI[city.focus]; let best = null, bv = 0;
  for (const b of BUILDINGS) {
    if (!canProject(g, city, { k: 'b', id: b.id })) continue;
    let v = 0; for (let k = 0; k < 5; k++) v += b.y[k] * F.w[k] * (k ? 1 : 0.9); for (const t of b.tags) v *= F.tags[t] ? Math.sqrt(F.tags[t]) : 1;
    if (b.id === 'walls' || b.id === 'castle') v = city.focus === 'mil' ? 7 : city.threat ? 9 : 1.1; if (b.id === 'barracks') v = city.focus === 'mil' ? 9 : 0.7;
    v = (v + 0.5) / Math.pow(projectCost(g, city, { k: 'b', id: b.id }), 0.85); if (v > bv) { bv = v; best = { k: 'b', id: b.id }; }
  } return best;
}
export const currentProject = city => city.q[0] || null;

/* ---------- Cities ---------- */
export function claim(g, i, city) { const t = g.s.tiles[i]; if (t.c >= 0 && g.s.cities[t.c]) g.s.cities[t.c].nt--; t.c = city.id; t.o = city.civ; city.nt++; g.mapVer++; }
export function clearFor(g, i) { const t = g.s.tiles[i]; t.f = ''; t.imp = ''; if (t.ruin) t.ruin = 0; g.mapVer++; }

export function foundCity(g, ci, at, opts = {}) {
  const c = g.s.civs[ci], id = g.s.nid++, names = c.names; const used = new Set(cityList(g).map(x => x.name));
  let name = opts.name || names.find(n => !used.has(n)) || c.name + ' ' + (citiesOf(g, ci).length + 1);
  const city = { id, civ: ci, name, at, pop: opts.pop || 1 + (civFx(g, ci).newPop || 0), fs: 0, ps: 0, cb: 0, wk: 0, focus: opts.focus || 'balanced', b: {}, w: [], q: [], cap: !!opts.cap, orig: opts.cap ? ci : -1, hp: 100, nt: 0, born: g.s.turn, urb: [], threat: 0, last: 0 };
  g.s.cities[id] = city; clearFor(g, at); const t = g.s.tiles[at]; t.res = ''; if (t.e === 1) t.e = 0;
  t.rd = Math.max(1, t.rd);
  for (const i of g.grid.ring(at, 1)) if (g.s.tiles[i].c < 0 && !(g.s.tiles[i].v && i !== at)) claim(g, i, city); if (g.s.tiles[at].c !== id) claim(g, at, city);
  g.stamp++; dirty(g, ci); c.roadsDirty = 1; emit(g, 'found', { city: id, at, civ: ci }); return city;
}

const IMP_GAIN = (g, i, imp, ci) => { const t = g.s.tiles[i], old = t.imp; const a = tileYield(g, i, ci); t.imp = imp; const b = tileYield(g, i, ci); t.imp = old; return b.map((v, k) => v - a[k]); };
export function bestImprovement(g, i, c) {
  const t = g.s.tiles[i]; if (t.imp || t.u >= 0 || t.w || t.e === 2 || t.ruin || t.f === 'oasis') return '';
  const ok = k => (c.tech[IMPROVEMENTS[k].tech] ? k : '');
  if (!isLand(t)) return t.res === 'oil' ? ok('well') : t.res === 'fish' ? ok('boats') : ''; if (t.lm) return '';
  switch (t.res) { case 'oil': return ok('well'); case 'iron': case 'stone': case 'gems': return ok('mine'); case 'cattle': case 'horses': return ok('pasture'); case 'spice': case 'wine': return ok('plantation'); case 'wheat': return ok('farm'); }
  if (t.f) return ok('lumber'); if (t.e === 1) return ok('mine');
  if (t.t === 'grass' || t.t === 'plains' || (t.t === 'desert' && t.rv)) return hash2(i, g.s.seed, 8) < 0.16 ? ok('pasture') || ok('farm') : ok('farm') || ok('pasture');
  return t.t === 'tundra' ? ok('pasture') : '';
}

export function growBorder(g, city, free) {
  const F = FOCI[city.focus], opts = []; let best = -1, bv = -1e9;
  for (const i of g.grid.ring(city.at, RULES.borderRadius)) {
    const t = g.s.tiles[i]; if (t.c >= 0 || t.v) continue; let touch = 0; for (let d = 0; d < 6; d++) { const b = g.grid.nb[i * 6 + d]; if (b >= 0 && g.s.tiles[b].c === city.id) touch++; } if (!touch) continue;
    const y = tileYield(g, i, city.civ); let v = touch * 0.5 - g.grid.dist(i, city.at) * 2.4 + (t.res ? 3 : 0) + (t.lm ? 5 : 0) - (t.t === 'ocean' ? 2 : 0); for (let k = 0; k < 5; k++) v += y[k] * F.w[k];
    if (v > bv) { bv = v; best = i; } opts.push(i);
  }
  if (best >= 0) { claim(g, best, city); emit(g, 'border', { at: best, civ: city.civ }); } return best;
}
const URBAN = [6, 10, 14, 19, 25, 31];
function growUrban(g, city) {
  const want = URBAN.filter(n => city.pop >= n).length; if (city.urb.length >= want) return;
  let best = -1, bv = -1e9;
  for (const i of g.grid.ring(city.at, 2)) { const t = g.s.tiles[i]; if (i === city.at || t.c !== city.id || !isLand(t) || t.e === 2 || t.w || t.lm || t.u >= 0) continue; const v = -g.grid.dist(i, city.at) * 6 - t.e * 2 - (t.res ? 3 : 0) + hash2(i, 3, city.id) * 2 + (coastal(g, i) ? 1 : 0); if (v > bv) { bv = v; best = i; } }
  if (best >= 0 && bv > -13) { clearFor(g, best); g.s.tiles[best].u = city.id; city.urb.push(best); emit(g, 'urban', { city: city.id, at: best }); }
}

export function completeProject(g, city, p) {
  const c = g.s.civs[city.civ];
  if (p.k === 'b') { city.b[p.id] = g.s.turn; c.stat.built++; }
  else if (p.k === 'w') { const at = wonderSite(g, city, WON[p.id].coast); clearFor(g, at); g.s.tiles[at].w = p.id; if (g.s.tiles[at].u >= 0) { g.s.tiles[at].u = -1; city.urb = city.urb.filter(x => x !== at); } city.w.push(p.id); c.wonders.push(p.id); g.s.wonders[p.id] = city.civ; c.stat.wonders++; }
  else if (p.k === 's') { c.charters++; c.waitSettle = 0; if (city.pop > 1) city.pop--; }
  else if (p.k === 'u') g.raise(g, city, p.id);
  dirty(g, city.civ); g.stamp++; emit(g, 'built', { city: city.id, p, civ: city.civ }); g.note(g, city.civ, p.k === 'w' ? 'wonder' : p.k === 'u' ? 'army' : 'build', p.k === 's' ? `${city.name}的开拓者整装待发，选个地方建城吧。` : p.k === 'u' ? `${city.name}组建了一支${COMPANIES[p.id].name}。` : `${city.name}建成了${projName(p)}。`, city.at, p);
}

export function cityTurn(g, city) {
  const c = g.s.civs[city.civ], r = cityYield(g, city);
  // Growth: never starves, only pauses
  city.fs += Math.max(0, r.surplus); const need = growNeed(g, city);
  if (city.fs >= need && r.surplus > 0) { city.fs -= need; city.pop++; g.stamp++; growUrban(g, city); emit(g, 'grow', { city: city.id, pop: city.pop }); }
  // Borders
  city.cb += r.y[4] * (1 + (civFx(g, city.civ).border || 0) / 100) * (city.focus === 'cul' ? 1.3 : 1);
  if (city.cb >= borderNeed(g, city)) { const bn = borderNeed(g, city); if (growBorder(g, city) >= 0) city.cb -= bn; else city.cb = bn * 0.5; }
  // Improvements build themselves
  city.wk += (1 + (civFx(g, city.civ).works || 0) * 0.5 + city.pop * 0.05) / pace(g);
  if (city.wk >= 2.4) {
    const F = FOCI[city.focus]; let best = null, bv = 0.2; const w = new Set(r.worked);
    for (const i of cityTiles(g, city)) { if (i === city.at) continue; const k = bestImprovement(g, i, c); if (!k) continue; const gain = IMP_GAIN(g, i, k, city.civ); let v = (w.has(i) ? 1.5 : 0) + (g.s.tiles[i].res ? 1 : 0); for (let q = 0; q < 5; q++) v += gain[q] * F.w[q]; v -= g.grid.dist(i, city.at) * 0.3; if (v > bv) { bv = v; best = [i, k]; } }
    if (best) { city.wk -= 2.4; g.s.tiles[best[0]].imp = best[1]; if (best[1] !== 'lumber' && best[1] !== 'plantation') g.s.tiles[best[0]].f = ''; g.mapVer++; g.stamp++; emit(g, 'improve', { at: best[0], imp: best[1], civ: city.civ }); } else city.wk = 2.4;
  }
  // Construction
  let p = currentProject(city); while (p && !canProject(g, city, p) && p.k !== 'fair') { city.q.shift(); p = currentProject(city); }
  if (!p) { const s = c.ai || c.steward ? g.aiProject(g, city) : suggestBuilding(g, city) || (c.spend ? g.councilWonder(g, city) : null); p = s || { k: 'fair', id: { agri: 'kitchens', sci: 'study', cul: 'festival' }[city.focus] || 'fair' }; p.auto = 1; city.q = [p]; }
  if (p.k === 'fair') { const w = WORKS[p.id] || WORKS.fair, n = r.y[1] * w.f; if (w.to === 2) { c.gold += n; c.goldT += n; } else if (w.to === 3) c.sci += n; else if (w.to === 4) { c.cul += n; c.culT += n; } else city.fs += n; if (p.auto) city.q = []; }
  else { city.ps += r.y[1]; const cost = projectCost(g, city, p); if (city.ps >= cost) { city.ps = Math.min(city.ps - cost, cost * 0.5); city.q.shift(); completeProject(g, city, p); } }
  if (city.hp < 100 && g.s.turn - city.last > 1) city.hp = Math.min(100, city.hp + 12);
  city.threat = Math.max(0, city.threat - 1);
}

/* ---------- Pathfinding ---------- */
export function findPath(g, from, to, cost, max = 90) {
  if (from === to) return []; const n = g.grid.n, D = new Float32Array(n).fill(1e9), P = new Int16Array(n).fill(-1), h = new Heap(); D[from] = 0; h.push(0, from);
  while (h.size) { const a = h.pop(); if (a === to) break; if (D[a] > max) break; for (let d = 0; d < 6; d++) { const b = g.grid.nb[a * 6 + d]; if (b < 0) continue; const k = cost(a, b, d, b === to); if (!(k < 1e6)) continue; const nd = D[a] + k; if (nd < D[b]) { D[b] = nd; P[b] = a; h.push(nd + g.grid.dist(b, to) * 0.33, b); } } }
  if (P[to] < 0) return null; const out = []; let k = to; while (k !== from) { out.push(k); k = P[k]; } return out.reverse();
}
export const roadCost = (g, ci) => (a, b, d) => { const t = g.s.tiles[b], s = g.s.tiles[a]; if (!isLand(t) || t.e === 2 || t.w) return 1e9; if (t.o >= 0 && t.o !== ci && ci >= 0) return t.rd ? 1.5 : 6; return (t.rd ? 0.45 : 1.2) + (t.e ? 0.7 : 0) + (t.f ? 0.4 : 0) + (s.rv >> d & 1 ? 1.4 : 0); };

/** Roads lay themselves between neighbouring cities, a tile or two each turn. */
export function roadsTurn(g, ci) {
  const c = g.s.civs[ci], T = g.s.tiles, lvl = c.tech.railways ? 3 : c.tech.engineering ? 2 : 1;
  if (c.roadsDirty || g.s.turn % 8 === 0) {
    c.roadsDirty = 0; const cs = citiesOf(g, ci); c.rq = [];
    const done = new Set(); if (cs[0]) { const cap = capitalOf(g, ci); done.add(cap.id); let left = cs.filter(x => x !== cap); while (left.length) { let bi = null, bj = null, bd = 99; for (const a of left) for (const id of done) { const d = g.grid.dist(a.at, g.s.cities[id].at); if (d < bd) { bd = d; bi = a; bj = g.s.cities[id]; } } const p = findPath(g, bj.at, bi.at, roadCost(g, ci), 40); if (p) for (const i of p) if (!T[i].rd) c.rq.push(i); done.add(bi.id); left = left.filter(x => x !== bi); } }
    if (!c.ai || g.s.turn % 16 === 0) for (const [b, on] of partners(g, ci)) if (on && cs[0]) { let bi, bj, bd = 13; for (const a of cs) for (const o of citiesOf(g, b)) { const d = g.grid.dist(a.at, o.at); if (d < bd) { bd = d; bi = a; bj = o; } } if (bi) { const p = findPath(g, bi.at, bj.at, roadCost(g, -1), 40); if (p) for (const i of p) if (!T[i].rd) c.rq.push(i); } }
  }
  let n = 1 + (civFx(g, ci).works || 0); while (n-- > 0 && c.rq.length) { const i = c.rq.shift(); if (!T[i].rd) { T[i].rd = lvl; g.mapVer++; } }
  if (lvl > 1) { let k = 2; for (let i = 0; i < T.length && k; i++) if (T[i].rd && T[i].rd < lvl && T[i].o === ci) { T[i].rd = lvl; k--; g.mapVer++; } }
}
const partners = (g, ci) => g.s.civs.map((c, i) => [i, i !== ci && c.alive && g.dip(g, ci, i).trade]);

/** Trade routes pick themselves: distant foreign partners first, then your own cities. */
export function updateRoutes(g) {
  const S = g.s, old = new Map(S.routes.map(r => [r.a + '-' + r.b, r])); S.routes = [];
  S.civs.forEach((c, ci) => {
    if (!c.alive) return; const fx = civFx(g, ci), cap = 1 + (fx.routes || 0), cs = citiesOf(g, ci), cand = [];
    for (let x = 0; x < cs.length; x++) for (let y = x + 1; y < cs.length; y++) cand.push([cs[x], cs[y], 0]);
    S.civs.forEach((o, oi) => { if (oi === ci || !o.alive || !g.dip(g, ci, oi).trade) return; for (const a of cs) for (const b of citiesOf(g, oi)) cand.push([a, b, 1]); });
    const scored = cand.map(([a, b, f]) => { const d = g.grid.dist(a.at, b.at), sea = a.b.port && b.b.port, air = a.b.airport && b.b.airport; return { a, b, f, d, sea, air, v: (2 + Math.min(d, 16) * 0.3) * (f ? 1.7 : 1) + (sea ? 2 : 0) + (air ? 5 : 0) }; }).filter(q => q.d < 24).sort((p, q) => q.v - p.v);
    let n = 0; const uses = {};
    for (const q of scored) {
      if (n >= cap) break; if ((uses[q.a.id] || 0) >= 2) continue; const key = q.a.id + '-' + q.b.id, prev = old.get(key); let path = prev && prev.path, kind = prev ? prev.kind : 'land';
      if (!path || g.s.turn % 9 === 0) {
        path = findPath(g, q.a.at, q.b.at, roadCost(g, -1), 34); kind = 'land';
        if (q.sea || !path) { const w = findPath(g, q.a.at, q.b.at, (a, b, d, end) => { const t = S.tiles[b], s = S.tiles[a]; if (end) return isLand(s) ? 1e9 : 1; return isLand(t) ? 1e9 : 1; }, 50); if (w && w.length > 1 && (c.tech.sailing || S.civs[q.b.civ].tech.sailing)) { path = w; kind = 'sea'; } }
        if (!path && q.air) { path = [q.b.at]; kind = 'air'; } if (!path) continue;
      }
      const gold = Math.round(q.v + (fx.tradeG || 0)); S.routes.push({ a: q.a.id, b: q.b.id, civ: ci, to: q.f ? q.b.civ : -1, gold, share: q.f ? Math.round(gold * 0.6) : 0, path, kind }); uses[q.a.id] = (uses[q.a.id] || 0) + 1; n++;
    }
  });
  g.routeVer++;
}
export const settleCost = (g, ci) => Math.round((50 + citiesOf(g, ci).length * 18 + Math.pow(citiesOf(g, ci).length, 2) * 5) * Math.sqrt(pace(g)) * (1 - (civFx(g, ci).settle || 0) / 100));
export function canSettle(g, i, ci) {
  const t = g.s.tiles[i]; if (!isLand(t)) return '开拓者需要陆地。'; if (t.e === 2) return '太陡了，没法建城。'; if (t.w || t.lm) return '这个地方已经另有用途。'; if (t.v) return '这里住着一个自由村落。'; if (t.o >= 0 && t.o !== ci) return '这片土地属于别的文明。';
  const gap = !g.s.civs[ci].ai && g.s.sandbox.free ? 2 : RULES.cityGap; for (const c of cityList(g)) if (g.grid.dist(c.at, i) < gap) return `离${c.name}太近（至少隔 4 格）。`; for (const v of g.s.villages) if (v.join < 0 && g.grid.dist(v.at, i) < 3) return `离${v.name}太近（至少隔 3 格）。`; for (const a of armyList(g)) if (a.k === 'settlers' && a.civ !== ci && a.goal === i) return '别人已经在来的路上了。'; return '';
}
export function siteScore(g, i, ci) {
  let v = 0; for (const j of g.grid.ring(i, 2)) { const t = g.s.tiles[j]; if (t.o >= 0 && t.o !== ci) { v -= 1; continue; } if (t.o === ci) continue; const y = tileYield(g, j, ci), w = g.grid.dist(i, j) < 2 ? 1 : 0.6; v += (y[0] * 1.1 + y[1] + y[2] * 0.6 + y[3] + y[4]) * w + (t.res ? 1 : 0) + (t.lm ? 2 : 0); } if (coastal(g, i)) v += 3; if (g.s.tiles[i].rv) v += 2; return v;
}
export function score(g, ci) {
  const c = g.s.civs[ci], cs = citiesOf(g, ci); let pop = 0, b = 0, nt = 0; for (const x of cs) { pop += x.pop; b += Object.keys(x.b).length; nt += x.nt; }
  return Math.round(pop * 3 + cs.length * 6 + nt * 0.6 + b * 2 + c.wonders.length * 18 + techCount(c) * 6 + c.trad.length * 5);
}
export const totalPop = (g, ci) => citiesOf(g, ci).reduce((s, c) => s + c.pop, 0);
