// Rule-based minds for the neighbouring peoples — and for the player's own council when they choose to just watch.
import { TECHS, WONDERS, BUILDINGS, COMPANIES, GOVERNMENTS, TRADITIONS, DIFFICULTY, FOCI } from './data.js';
import { citiesOf, armiesOf, armyList, cityList, canProject, suggestBuilding, buyCost, techOpen, techCost, settleCost, canSettle, siteScore, armyCap, companyCount, currentProject, projectCost, cityYield, empireYield, isLand, dirty, coastal, patronage, fund, pace, eraOf } from './economy.js';
import { pathFor, advance, preview, enemyAt, naval, avgHp, militaryPower, cityPower, armyPower, armyAt } from './military.js';
import { dip, opinion, declareWar, peace, remember, warPossible } from './diplomacy.js';
import { villagesTurn } from './villages.js';

const FLAVOR = { agri: [1.5, 0.3, 0.1, 0, 0], eng: [0.1, 1.5, 0.2, 0, 0.1], mil: [0, 0.5, 0, 0, 0], com: [0.1, 0.1, 1.6, 0, 0], sci: [0, 0, 0, 1.4, 0.8] };
const KEYS = ['food', 'prod', 'gold', 'sci', 'cul'], FLAT = { cF: 0, cP: 1, cG: 2, cS: 3, cC: 4 };
/** What this people values. Gold matters less when the treasury is already full. */
const weights = c => { const w = c.w || {}, full = Math.max(0.35, Math.min(1, 600 / Math.max(1, c.gold))), G = GOAL[c.goal] || {}; return KEYS.map(k => (w[k] || 1) * (G[k] || 1) * (k === 'gold' ? full : k === 'sci' ? 1.2 : 1)); };
/** What each great path asks for more of. */
const GOAL = { culture: { cul: 1.4, prod: 1.1 }, science: { sci: 1.4, prod: 1.1 }, economy: { gold: 1.4 }, growth: { food: 1.4 } };
/** Now and then a people looks at the great paths still open and leans towards the one it is furthest along. On gentle difficulty they just live their lives. */
function ambition(g, ci) {
  const S = g.s, c = S.civs[ci]; if (S.diff === 'relaxed' || S.mode === 'sandbox' || (S.turn + ci) % 8 || eraOf(c) < 1) return; const pr = g.progress(ci); let best = '', bv = 0;
  for (const k in GOAL) { if (S.vict[k]) continue; const v = pr[k].v * (k === c.goal ? 1.15 : 1); if (v > bv) { bv = v; best = k; } } c.goal = best;
}
const atWarNow = (g, ci) => g.s.civs.some((o, i) => i !== ci && o.alive && dip(g, ci, i).war);
/** Roughly what a set of standing bonuses is worth to this people each turn, in weighted yields. Used for governments, traditions, wonders and research alike. */
export function fxValue(g, ci, fx) {
  const c = g.s.civs[ci], W = weights(c), n = citiesOf(g, ci).length, y = empireYield(g, ci).y, war = atWarNow(g, ci), P = c.p || { war: 0.4, expand: 1, trade: 1, army: 0.8 }, T = g.s.tiles, mil = (war ? 0.5 : 0.12) * (0.5 + P.army); let v = 0;
  const count = f => T.reduce((k, t) => k + (t.o === ci && f(t) ? 1 : 0), 0);
  for (const k in fx) { const a = fx[k], pc = KEYS.indexOf(k);
    if (pc >= 0) v += y[pc] * a / 100 * W[pc]; else if (k in FLAT) v += a * n * W[FLAT[k]];
    else if (k === 'capAll') { const cap = citiesOf(g, ci).find(x => x.cap); if (cap) cityYield(g, cap).y.forEach((q, m) => { v += q * a / 100 * W[m]; }); }
    else if (k === 'farmF') v += count(t => t.imp === 'farm') * 0.7 * a * W[0]; else if (k === 'farmP') v += count(t => t.imp === 'farm') * 0.7 * a * W[1]; else if (k === 'pastP') v += count(t => t.imp === 'pasture') * 0.7 * a * W[1]; else if (k === 'mineP') v += count(t => t.imp === 'mine') * 0.7 * a * W[1];
    else if (k === 'forC') v += count(t => t.f === 'forest' || t.f === 'jungle') * 0.35 * a * W[4]; else if (k === 'seaG') v += count(t => !isLand(t)) * 0.35 * a * W[2]; else if (k === 'mountS') v += count(t => t.e === 2) * 0.3 * a * W[3];
    else if (k === 'uniS') v += citiesOf(g, ci).filter(x => x.b.university).length * a * W[3]; else if (k === 'build') v += y[1] * a / 100 * 0.6 * W[1]; else if (k === 'wonder') v += y[1] * a / 100 * 0.2 * W[4]; else if (k === 'growth') v += y[0] * a / 100 * 0.5 * W[0];
    else if (k === 'routes') v += a * 6 * W[2] * P.trade; else if (k === 'tradeG') v += a * g.s.routes.filter(q => q.civ === ci).length * W[2]; else if (k === 'settle') v += a * 0.08 * P.expand * (n < 5 ? 1 : 0.2); else if (k === 'border') v += a * 0.05; else if (k === 'works' || k === 'newPop') v += a * 1.5; else if (k === 'rel') v += a * 0.18;
    else if (k === 'atk' || k === 'def' || k === 'army') v += a * mil * 0.4; else if (k in COMPANIES) v += a * mil * 0.6;
  } return v;
}
/** What knowing a technology would bring: its own bonuses, the buildings it opens, and a little of whatever lies behind it. */
function techValue(g, ci, t, war, deep) {
  const c = g.s.civs[ci], W = weights(c), cs = citiesOf(g, ci), sea = cs.filter(x => coastal(g, x.at)).length; let v = 0.6 + fxValue(g, ci, t.fx);
  FLAVOR[t.branch].forEach((f, k) => { v += f * W[k] * (1 + t.era * 0.6); });
  for (const b of BUILDINGS) if (b.tech === t.id) v += b.y.reduce((s, q, k) => s + q * W[k], 0) * (b.coast ? sea : cs.length) * 0.45;
  if (WONDERS.some(w => w.tech === t.id && !(w.id in g.s.wonders))) v += 3 + t.era * 2; if (t.branch === 'mil') v += war ? 10 + t.era * 8 : 1 + t.era * 2;
  if (t.id === 'sailing' || t.id === 'cartography') v *= sea ? 1 : 0.4; if (['farming', 'mining', 'writing'].includes(t.id)) v *= 1.8; v *= (c.tw && c.tw[t.branch]) || 1; if (!deep) return v;
  let next = 0; for (const u of TECHS) if (u.any.includes(t.id) && !c.tech[u.id] && !u.any.some(a => c.tech[a])) next = Math.max(next, techValue(g, ci, u, war, false) * techCost(g, t.id) / (techCost(g, t.id) + techCost(g, u.id))); return v + next * 0.6;
}
export function pickResearch(g, ci) {
  const c = g.s.civs[ci], war = atWarNow(g, ci); let best = '', bv = -1;
  for (const t of TECHS) { if (!techOpen(c, t.id)) continue; const v = techValue(g, ci, t, war, true) * (0.85 + g.rnd() * 0.3) / Math.pow(techCost(g, t.id), 0.85); if (v > bv) { bv = v; best = t.id; } } return best;
}
/** The company this people is missing most: a mix fights better, sieges need engines, and nobody needs five kinds of the same. */
function pickCompany(g, city, war) {
  const ci = city.civ, have = {}; let n = 0; for (const a of armiesOf(g, ci)) if (a.k === 'army') for (const u of a.co) { have[u.t] = (have[u.t] || 0) + 1; n++; }
  const share = { inf: 0.34, arc: 0.24, cav: 0.18, sie: war ? 0.26 : 0.12, mec: 0.6, nav: 0.08 }; let best = null, bv = -1e9;
  for (const id in COMPANIES) { if (!canProject(g, city, { k: 'u', id })) continue; const v = share[id] - (have[id] || 0) / Math.max(1, n) + g.rnd() * 0.12 - projectCost(g, city, { k: 'u', id }) * 0.0006; if (v > bv) { bv = v; best = { k: 'u', id }; } } return best;
}
/** The wonder that does most for this people for the work it takes. */
function pickWonder(g, city) {
  const W = weights(g.s.civs[city.civ]), prod = Math.max(1, cityYield(g, city).y[1]); let best = null, bv = 0;
  for (const w of WONDERS) { if (w.id === 'voyage' || !canProject(g, city, { k: 'w', id: w.id })) continue; const cost = projectCost(g, city, { k: 'w', id: w.id }); if (cost / prod > 22) continue; const v = (w.y.reduce((s, q, k) => s + q * W[k], 0) + fxValue(g, city.civ, w.fx) + 2) / Math.pow(cost, 0.8) * (0.8 + g.rnd() * 0.4); if (v > bv) { bv = v; best = { k: 'w', id: w.id }; } } return best;
}
/** What a self-governing city would like to build next. */
export function aiProject(g, city) {
  const c = g.s.civs[city.civ], ci = city.civ, cs = citiesOf(g, ci), war = atWarNow(g, ci) || !!c.eye, P = c.p || { expand: 1, army: 0.8 };
  const mine = companyCount(g, ci), cap = armyCap(g, ci), want = Math.min(cap, Math.round((1 + cs.length * (war ? 1.5 : 0.6)) * (P.army || 1)));
  if (city.pop >= 2 && !c.charters && !armiesOf(g, ci).some(a => a.k === 'settlers') && cs.length < 2 + g.s.turn / 14 * (P.expand || 1) && bestSite(g, ci) >= 0 && g.rnd() < 0.6) return { k: 's', id: 's' };
  if (mine < want && (war || g.rnd() < 0.5)) { const p = pickCompany(g, city, war); if (p) return p; }
  const strongest = cs.every(x => x === city || cityYield(g, x).y[1] <= cityYield(g, city).y[1] * 1.15);
  if (city.pop >= 4 && !cs.some(x => currentProject(x) && currentProject(x).k === 'w')) {
    if ((strongest || city.cap || city.focus === 'cul' || city.focus === 'ind') && g.rnd() < (g.s.diff === 'relaxed' && c.ai ? 0.28 : c.goal === 'culture' && c.wonders.length < 3 ? 0.7 : 0.4)) { const p = pickWonder(g, city); if (p) return p; }
    if (strongest && canProject(g, city, { k: 'w', id: 'voyage' }) && (g.s.diff === 'strategic' || c.steward || c.goal === 'science')) return { k: 'w', id: 'voyage' };
  }
  return suggestBuilding(g, city);
}
/** What the player's council keeps in the treasury before it spends anything: enough for the next city. */
export const reserve = (g, ci) => Math.round((settleCost(g, ci) * 1.25 + 60) / 10) * 10;
/** If the player allows it, spare gold finishes what is nearly done: never more than two projects a turn, and never the last coins. */
export function councilSpend(g, ci) {
  const c = g.s.civs[ci], keep = reserve(g, ci); for (let k = 0; k < 2; k++) { const l = citiesOf(g, ci).map(x => [x, currentProject(x)]).filter(([x, p]) => p && p.k !== 'fair' && canProject(g, x, p)).map(([x, p]) => [buyCost(g, x, p), x]).filter(([n]) => c.gold - n >= keep).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id)[0]; if (!l || !g.buy(l[1])) break; }
  if (c.gold > keep * 4) fund(g, ci, TECHS.some(t => !c.tech[t.id]) ? 'scholars' : 'festival');
}
/** With every ordinary building standing, the council turns to a wonder rather than leave hands idle. One at a time. */
export const councilWonder = (g, city) => (city.pop >= 4 && !citiesOf(g, city.civ).some(x => currentProject(x) && currentProject(x).k === 'w') ? pickWonder(g, city) : null);
export function bestSite(g, ci) {
  const cs = citiesOf(g, ci), T = g.s.tiles; const R = g.settleReach(ci); let best = -1, bv = 13;
  for (let i = 0; i < T.length; i++) { if (!(T[i].ex >> ci & 1) || !isLand(T[i]) || T[i].e === 2 || !R.has(i)) continue; let d = 99; for (const c of cs) d = Math.min(d, g.grid.dist(c.at, i)); if (d > 9 || canSettle(g, i, ci)) continue; const v = siteScore(g, i, ci) - d * 1.1; if (v > bv) { bv = v; best = i; } } return best;
}
export function chooseExplore(g, a) {
  const T = g.s.tiles, ci = a.civ, sea = !!g.s.civs[ci].tech.sailing; let best = -1, bv = -1e9;
  for (let i = 0; i < T.length; i++) { const t = T[i]; if (!(t.ex >> ci & 1) || t.e === 2 || (!isLand(t) && !(sea && t.t === 'coast'))) continue; const d = g.grid.dist(a.at, i); if (!d || d > 16) continue; let un = 0; for (const j of g.grid.ring(i, 2)) if (!(T[j].ex >> ci & 1)) un++; if (!un && !t.ruin) continue; const v = un * 1.1 + (t.ruin ? 14 : 0) - d * 1.7 + (isLand(t) ? 0 : -3); if (v > bv) { bv = v; best = i; } } return best;
}
export function autoExplore(g, a) {
  for (let k = 0; k < 3 && a.mp > 0.01; k++) { if (!a.path.length) { const i = chooseExplore(g, a); if (i < 0) { a.auto = 0; a.done = 1; return; } const p = pathFor(g, a, i); if (!p) { a.mp = 0; return; } a.path = p.slice(0, 5); } const w = advance(g, a); if (!g.s.armies[a.id] || !w.length) { a.path = []; return; } }
}

export function policyTurn(g, ci) {
  const c = g.s.civs[ci], turn = g.s.turn;
  while (c.picks > 0) { const o = TRADITIONS.filter(t => !c.trad.includes(t.id)).map(t => [fxValue(g, ci, t.fx) * (0.8 + g.rnd() * 0.4), t.id]).sort((a, b) => b[0] - a[0]); if (!o.length) break; c.trad.push(o[0][1]); c.picks--; dirty(g, ci); }
  // A people keeps its favourite forms of government in mind, but changes only for something clearly better
  if (turn - (c.govT || -20) > 18) { const like = c.govs || [], val = G => fxValue(g, ci, G.fx) * (like.includes(G.id) ? 1.25 : 1); let best = null, bv = 0; for (const G of GOVERNMENTS) { if (G.tech && !c.tech[G.tech]) continue; const v = val(G); if (v > bv) { bv = v; best = G; } } if (best && best.id !== c.gov && bv > val(GOVERNMENTS.find(x => x.id === c.gov)) * 1.12) { c.gov = best.id; c.govT = turn; dirty(g, ci); } }
}

export function warTurn(g, ci) {
  const S = g.s, c = S.civs[ci], foes = S.civs.map((o, i) => i).filter(i => i !== ci && S.civs[i].alive && dip(g, ci, i).war), mine = armiesOf(g, ci).filter(a => a.k === 'army'); let target = null, bd = 1e9; const cs = citiesOf(g, ci);
  if (foes.length) for (const t of cityList(g)) if (foes.includes(t.civ)) { const d = Math.min(...cs.map(x => g.grid.dist(x.at, t.at))) + cityPower(g, t) * 0.05 - (100 - t.hp) * 0.04 - (t.orig >= 0 ? 1.5 : 0) - t.w.length * 0.5; if (d < bd) { bd = d; target = t; } }
  const shy = c.steward ? 1.05 : 0.95 - ((c.p && c.p.war) || 0.4) * 0.2;
  for (const a of mine) {
    if (!S.armies[a.id]) continue; const nav = naval(a);
    // Strike anything adjacent when the odds are good
    let hit = -1, hv = shy; for (let d = 0; d < 6; d++) { const b = g.grid.nb[a.at * 6 + d]; if (b < 0 || !enemyAt(g, ci, b)) continue; const p = preview(g, a, b); if (!p) continue; const help = p.foe.city ? 1 + 0.3 * Math.min(2, mine.filter(q => q !== a && S.armies[q.id] && avgHp(q) > 45 && g.grid.dist(q.at, b) <= 2).length) : 1, v = p.r * help * (p.foe.city ? (p.give >= p.hp ? 2 : 0.95) : p.give >= p.hp ? 1.4 : 1); if (v > hv) { hv = v; hit = b; } }
    if (hit >= 0 && !a.atk) { a.path = [hit]; advance(g, a); continue; }
    const near = foes.length ? armyList(g).filter(e => foes.includes(e.civ) && e.k === 'army' && g.grid.dist(e.at, a.at) <= 2) : [], outmatched = near.length && S.tiles[a.at].o !== ci && near.reduce((q, e) => q + armyPower(g, e), 0) > 1.8 * mine.reduce((q, e) => q + (S.armies[e.id] && g.grid.dist(e.at, a.at) <= 2 ? armyPower(g, e) : 0), 0);
    if (avgHp(a) < 40 || outmatched) { const home = cs.sort((x, y) => g.grid.dist(x.at, a.at) - g.grid.dist(y.at, a.at))[0]; if (home && S.tiles[a.at].o !== ci) go(g, a, home.at); else a.fort = 1; continue; }
    if (foes.length && target) {
      const threat = cs.find(x => armyList(g).some(e => foes.includes(e.civ) && e.k === 'army' && g.grid.dist(e.at, x.at) <= 2)); const guard = threat && g.grid.dist(threat.at, a.at) < 8 && g.rnd() < 0.7 ? threat.at : -1;
      const strong = mine.reduce((s, q) => s + (g.grid.dist(q.at, a.at) < 5 ? armyPower(g, q, { attack: 1, city: 1 }) : 0), 0) > cityPower(g, target) * 0.75;
      if (guard >= 0) go(g, a, guard); else if (strong || nav) go(g, a, target.at); else if (cs[0]) { const m = mine.find(q => q !== a && S.armies[q.id] && q.co.length + a.co.length <= 4 && naval(q) === nav && g.grid.dist(q.at, a.at) < 6); if (m) go(g, a, m.at); else a.fort = 1; }
    } else if (c.eye && !nav && S.civs[c.eye.o].alive) { const m = stage(g, ci, c.eye.o); if (m && g.grid.dist(a.at, m.at) > 1) go(g, a, m.at); else a.fort = 1;
    } else { // peace: stand watch at the least guarded city
      if (S.tiles[a.at].o === ci && a.fort) { const crowd = cs.some(x => x.at === a.at) || g.rnd() < 0.96; if (crowd) continue; } const open = cs.filter(x => !armyAt(g, x.at, q => q.k === 'army' && q !== a) && (!nav || coastal(g, x.at))).sort((x, y) => g.grid.dist(x.at, a.at) - g.grid.dist(y.at, a.at))[0]; if (open && open.at !== a.at) go(g, a, open.at); else a.fort = 1;
    }
  }
}
const go = (g, a, to) => { if (a.at === to) { a.fort = 1; return; } const p = pathFor(g, a, to); if (!p) { a.fort = 1; return; } const last = p[p.length - 1], foe = enemyAt(g, a.civ, last), occ = armyAt(g, last, q => q.k === 'army' && q.id !== a.id); if (foe || (occ && (occ.civ !== a.civ || occ.co.length + a.co.length > 4))) p.pop(); a.path = p; advance(g, a); a.path = []; };

/** Armies that would come to the aid of `o` if `by` attacked. */
const friendsOf = (g, o, by) => g.s.civs.reduce((s, c, i) => s + (i !== o && i !== by && c.alive && dip(g, i, o).ally && !dip(g, i, by).ally ? militaryPower(g, i) : 0), 0);
/** The city of theirs that lies nearest to `o`: where troops gather before a campaign. */
function stage(g, ci, o) { let best = null, bd = 99; for (const a of citiesOf(g, ci)) for (const b of citiesOf(g, o)) { const d = g.grid.dist(a.at, b.at); if (d < bd) { bd = d; best = a; } } return best; }
/** Ready to march: enough of them stand together to take the nearest city on the other side. */
const mustered = (g, ci, o) => { const c = stage(g, ci, o); if (!c) return false; const goal = citiesOf(g, o).sort((a, b) => g.grid.dist(a.at, c.at) - g.grid.dist(b.at, c.at))[0]; return !!goal && armiesOf(g, ci).reduce((s, a) => s + (a.k === 'army' && !naval(a) && g.grid.dist(a.at, c.at) <= 2 ? armyPower(g, a, { attack: 1, city: 1 }) : 0), 0) > cityPower(g, goal) * 0.8; };
function diplomacyTurn(g, ci) {
  const S = g.s, c = S.civs[ci], P = c.p, D = DIFFICULTY[S.diff]; if (c.eye && !S.civs[c.eye.o].alive) c.eye = null;
  for (let o = 0; o < S.civs.length; o++) {
    const O = S.civs[o]; if (o === ci || !O.alive) continue; const d = dip(g, ci, o); if (!d.met) continue; const op = opinion(g, ci, o), human = !O.ai && !O.steward, B = human && g.desk(o), them = O.ai || O.steward ? opinion(g, o, ci) : 0;
    if (d.war) {
      const t = S.turn - d.since, ws = d.ws * (ci < o ? 1 : -1), losing = t > 4 && ws < -6 && militaryPower(g, ci) < militaryPower(g, o) * 0.6, tired = losing || t > 8 && (ws < -14 || t > 14 || Math.abs(ws) > 34 || g.rnd() < 0.06); if (tired && g.rnd() < 0.5) { if (human) { if (!B.inbox.some(x => x.id === 'peaceOffer' && x.from === ci)) B.inbox.push({ id: 'peaceOffer', from: ci, gold: ws < -10 ? Math.min(Math.round(c.gold * 0.3), 150) : 0 }); } else peace(g, ci, o); } continue;
    }
    if (warPossible(g, ci, o)) {
      const ratio = militaryPower(g, ci) / (militaryPower(g, o) + friendsOf(g, o, ci) * 0.3 + 6), near = (g.contact[ci + '_' + o] || 0) > 0 || Math.min(...citiesOf(g, ci).flatMap(a => citiesOf(g, o).map(b => g.grid.dist(a.at, b.at)))) < 9, angry = op < -16, bold = S.diff === 'strategic', prey = P.war > (bold ? 0.35 : 0.5) && ratio > (bold ? 1.35 : 1.7) && op < (bold ? 18 : 12);
      // War is never a whim: troops gather first, the neighbour can see it coming, and a gift or a stronger guard may still change their mind
      if (c.eye && c.eye.o === o) {
        const calm = !near || ratio < 1 || (op > -10 && !prey); if (calm) { c.eye = null; if (human) g.note(g, o, 'dip', `${c.name}边境上的军队散去了。`); }
        else if (S.turn >= c.eye.t + 9) { c.eye = null; c.eyeT = S.turn; if (human) g.note(g, o, 'dip', `${c.name}边境上的军队散去了。`); }
        else if (S.turn >= c.eye.t && mustered(g, ci, o)) { c.eye = null; declareWar(g, ci, o); if (human) B.inbox.push({ id: 'warned', from: ci }); } continue;
      }
      if (c.eye || S.turn - (c.eyeT ?? -99) < 8) continue; let p = near && ratio > 1.1 && (angry || prey) ? P.war * 0.055 * (angry ? 1.4 : 0.8) / Math.min(1, pace(g)) : 0; if (!O.ai) p *= S.sandbox.calm ? 0 : D.war; else p *= S.sandbox.calm ? 0.2 : S.diff === 'relaxed' ? 0.4 : 1; if (S.civs.some((x, i) => i !== ci && dip(g, ci, i).war)) p *= 0.2;
      if (g.rnd() < p) { c.eye = { o, t: S.turn + 3 }; if (human) g.note(g, o, 'war', `${c.name}正在边境集结军队。送礼、求和好或多派守军，也许能让他们改主意。`, (stage(g, ci, o) || {}).at); continue; }
    }
    else if (c.eye && c.eye.o === o) c.eye = null;
    // A small gift now and then keeps a strong or useful neighbour friendly
    if (!human && P.war < 0.5 && op > -20 && them < 0 && !d.ally && militaryPower(g, o) > militaryPower(g, ci) && c.gold > 150 + S.turn * 2 && g.rnd() < 0.06 * P.trade) { const n = Math.round(20 + S.turn * 0.5); c.gold -= n; O.gold += n; remember(g, o, ci, 8); }
    if (human) {
      if (S.turn - (B.lastAsk || -9) < 4 || B.inbox.length || g.rnd() > 0.22) continue; const ask = !d.trade && op >= 2 && P.trade > 0.6 ? 'trade' : !d.friend && op >= 14 ? 'friend' : !d.borders && op >= 20 ? 'borders' : !d.ally && d.friend && op >= 48 ? 'ally' : null; const key = ci + ask; if (ask && S.turn - ((B.asked ||= {})[key] || -40) > 18) { B.asked[key] = S.turn; B.lastAsk = S.turn; B.inbox.push({ id: 'proposal', from: ci, what: ask }); }
    } else if (ci < o) { const m = Math.min(op, them), r = g.rnd(); if (!d.trade && m >= 0 && r < 0.2 * P.trade) { d.trade = 1; g.routeDirty = 1; } else if (!d.friend && m >= 10 && r < 0.14) d.friend = 1; else if (!d.borders && m >= 16 && r < 0.1) d.borders = 1; else if (!d.ally && d.friend && m >= 40 && r < 0.08) { d.ally = 1; g.humans.forEach(p => { if (p !== ci && p !== o && dip(g, p, ci).met && dip(g, p, o).met) g.note(g, p, 'dip', `${c.name}和${O.name}结成了同盟。`); }); } }
  }
}

/** Give each city the work its land is best at, in the order this people cares about, without making them all alike. */
function pickFocus(g, city, cs) {
  const c = g.s.civs[city.civ], W = weights(c), y = cityYield(g, city).y, K = { agri: 0, ind: 1, com: 2, sci: 3, cul: 4 }, list = c.fc ? [...new Set(c.fc)] : Object.keys(K), norm = [1.6, 1.1, 1, 0.8, 0.8]; let best = 'balanced', bv = 0;
  for (const f of list) { const k = K[f], used = cs.filter(x => x !== city && x.focus === f).length, want = c.fc ? c.fc.filter(q => q === f).length : 1, v = (f === 'mil' ? 1.1 : y[k] / norm[k] / Math.max(1, city.pop) * 1.2 * W[k] + 0.8) / (1 + used / want * 0.7); if (v > bv) { bv = v; best = f; } } return FOCI[best] ? best : 'balanced';
}
export function aiTurn(g, ci) {
  const S = g.s, c = S.civs[ci]; if (!c.alive) return; if (c.ai) ambition(g, ci); if (!c.res) c.res = pickResearch(g, ci); policyTurn(g, ci);
  const cs = citiesOf(g, ci); for (const x of cs) if (x.focus === 'balanced' && x.pop >= (c.fc ? 3 : 4)) x.focus = pickFocus(g, x, cs);
  // Expansion
  const cost = settleCost(g, ci); if ((c.charters || (c.gold > cost * 1.2 && cs.length < 2 + S.turn / 12 * (c.p ? c.p.expand : 1) + (c.gold > 600 ? 2 : 0))) && armiesOf(g, ci).filter(a => a.k === 'settlers').length < 1) { const i = bestSite(g, ci); if (i >= 0) g.settle(ci, i); }
  // Spend idle gold on whatever is nearly finished
  const poor = atWarNow(g, ci) && companyCount(g, ci) < armyCap(g, ci) * 0.7;
  if (poor && c.gold > 80 && cs[0]) { const x = cs[Math.floor(g.rnd() * cs.length)], p = aiProject(g, x); if (p && p.k === 'u' && (!x.q[0] || x.q[0].auto)) x.q = [{ ...p, auto: 1 }]; }
  // An enemy at the gates of an empty city: pay for defenders at once
  if (atWarNow(g, ci)) for (const x of cs) { if (armyAt(g, x.at, a => a.k === 'army') || !armyList(g).some(e => e.k === 'army' && e.civ !== ci && dip(g, ci, e.civ).war && g.grid.dist(e.at, x.at) <= 3)) continue; const p = ['mec', 'inf'].map(id => ({ k: 'u', id })).find(q => canProject(g, x, q) && buyCost(g, x, q) <= c.gold); if (p && !(currentProject(x) && currentProject(x).k === 'w')) { x.q = [{ ...p, auto: 1 }]; g.buy(x); } }
  for (let r = 0; r < cs.length + 2 && c.gold > 90 + Math.min(r, 3) * 160; r++) { let best = null, bv = 1e9; for (const x of cs) { const p = currentProject(x); if (!p || p.k === 'fair') { if (c.gold > 400) { const q = aiProject(g, x); if (q) x.q = [{ ...q, auto: 1 }]; } continue; } const k = buyCost(g, x, p); if (k < c.gold * 0.7 && k < bv) { bv = k; best = x; } } if (best) g.buy(best); else break; if (best && !best.q[0]) { const p = aiProject(g, best); if (p) best.q = [{ ...p, auto: 1 }]; } }
  // A full treasury does more good among the people than in the cellar
  if (c.gold > 260) { const W = weights(c), best = patronage(g, ci).filter(p => p.ok && c.gold - p.cost > 160).sort((a, b) => b.n * W[b.to] / b.cost - a.n * W[a.to] / a.cost)[0]; if (best) fund(g, ci, best.id); }
  for (const a of armiesOf(g, ci)) {
    if (!S.armies[a.id]) continue;
    if (a.k === 'explorer') { if (!a.done) autoExplore(g, a); }
    else if (a.k === 'settlers' && c.ai) { if (!a.path.length || canSettle(g, a.goal, ci)) { const i = bestSite(g, ci), p = i >= 0 && pathFor(g, a, i); if (p) { a.goal = i; a.path = p; } else { a.path = []; a.goal = -1; if (!canSettle(g, a.at, ci)) { a.goal = a.at; g.arrive(g, a); } else { c.charters++; delete S.armies[a.id]; g.out.push({ t: 'gone', id: a.id, at: a.at }); } continue; } } advance(g, a); }
  }
  villagesTurn(g, ci); warTurn(g, ci); if (c.ai) diplomacyTurn(g, ci);
}
