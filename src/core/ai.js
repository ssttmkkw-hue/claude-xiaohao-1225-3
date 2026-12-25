// Rule-based minds for the neighbouring peoples — and for the player's own council when they choose to just watch.
import { TECHS, WONDERS, GOVERNMENTS, TRADITIONS, DIFFICULTY } from './data.js';
import { citiesOf, armiesOf, armyList, cityList, canProject, suggestBuilding, buyCost, techOpen, techCost, settleCost, canSettle, siteScore, armyCap, companyCount, currentProject, isLand, dirty, coastal } from './economy.js';
import { pathFor, advance, preview, enemyAt, naval, avgHp, militaryPower, cityPower, armyPower, armyAt } from './military.js';
import { dip, opinion, declareWar, peace, warPossible } from './diplomacy.js';
import { villagesTurn } from './villages.js';

const FLAVOR = { agri: [1.5, 0.3, 0.1, 0, 0], eng: [0.1, 1.5, 0.2, 0, 0.1], mil: [0, 0.5, 0, 0, 0], com: [0.1, 0.1, 1.6, 0, 0], sci: [0, 0, 0, 1.4, 0.8] };
export function pickResearch(g, ci) {
  const c = g.s.civs[ci], w = c.w || { food: 1, prod: 1, gold: 1, sci: 1, cul: 1 }, W = [w.food, w.prod, w.gold, w.sci, w.cul]; let best = '', bv = -1; const war = g.s.civs.some((o, i) => i !== ci && o.alive && dip(g, ci, i).war);
  for (const t of TECHS) { if (!techOpen(c, t.id)) continue; let v = 0.6; FLAVOR[t.branch].forEach((f, k) => { v += f * W[k]; }); v *= (c.tw && c.tw[t.branch]) || 1; if (t.branch === 'mil') v *= war ? 2 : 0.8; if (t.id === 'sailing' && !citiesOf(g, ci).some(x => coastal(g, x.at))) v *= 0.4; if (['farming', 'mining', 'writing'].includes(t.id)) v *= 1.8; v *= 0.85 + g.rnd() * 0.3; v /= Math.pow(techCost(g, t.id), 0.75); if (v > bv) { bv = v; best = t.id; } } return best;
}
/** What a self-governing city would like to build next. */
export function aiProject(g, city) {
  const c = g.s.civs[city.civ], ci = city.civ, cs = citiesOf(g, ci), war = g.s.civs.some((o, i) => i !== ci && o.alive && dip(g, ci, i).war), P = c.p || { expand: 1, army: 0.8 };
  const mine = companyCount(g, ci), cap = armyCap(g, ci), want = Math.min(cap, Math.round((1 + cs.length * (war ? 1.5 : 0.6)) * (P.army || 1)));
  if (city.pop >= 2 && !c.charters && !armiesOf(g, ci).some(a => a.k === 'settlers') && cs.length < 2 + g.s.turn / 14 * (P.expand || 1) && bestSite(g, ci) >= 0 && g.rnd() < 0.6) return { k: 's', id: 's' };
  if (mine < want && (war || g.rnd() < 0.5)) { const k = ['mec', 'cav', 'sie', 'arc', 'inf', 'nav'].filter(id => canProject(g, city, { k: 'u', id })); if (k.length) { const id = k.includes('mec') ? 'mec' : war && k.includes('sie') && g.rnd() < 0.35 ? 'sie' : g.rnd() < 0.12 && k.includes('nav') ? 'nav' : g.rnd() < 0.4 && k.includes('arc') ? 'arc' : k.includes('cav') && g.rnd() < 0.5 ? 'cav' : 'inf'; return { k: 'u', id }; } }
  if (city.pop >= 4 && (city.cap || city.focus === 'cul' || city.focus === 'ind') && g.rnd() < 0.3 && !cs.some(x => currentProject(x) && currentProject(x).k === 'w')) { const o = WONDERS.filter(w => w.id !== 'voyage' && canProject(g, city, { k: 'w', id: w.id })); if (o.length) return { k: 'w', id: o[Math.floor(g.rnd() * o.length)].id }; if (canProject(g, city, { k: 'w', id: 'voyage' }) && (g.s.diff === 'strategic' || c.steward)) return { k: 'w', id: 'voyage' }; }
  return suggestBuilding(g, city);
}
export function bestSite(g, ci) {
  const cs = citiesOf(g, ci), T = g.s.tiles; let best = -1, bv = 13;
  for (let i = 0; i < T.length; i++) { if (!(T[i].ex >> ci & 1) || !isLand(T[i]) || T[i].e === 2) continue; let d = 99; for (const c of cs) d = Math.min(d, g.grid.dist(c.at, i)); if (d > 9 || canSettle(g, i, ci)) continue; const v = siteScore(g, i, ci) - d * 1.1; if (v > bv) { bv = v; best = i; } } return best;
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
  while (c.picks > 0) { const o = TRADITIONS.filter(t => !c.trad.includes(t.id)); if (!o.length) break; const w = c.w || {}; const like = { agri: w.food || 1, com: w.gold || 1, ind: w.prod || 1, cul: w.cul || 1, sci: w.sci || 1, mil: (c.p && c.p.war ? c.p.war * 1.6 : 0.4), dip: 0.8, wide: (c.p && c.p.expand) || 1, tall: citiesOf(g, ci).length < 3 && turn > 30 ? 1.4 : 0.5 }; o.sort((a, b) => like[b.kind] * (0.7 + g.rnd() * 0.6) - like[a.kind] * (0.7 + g.rnd() * 0.6)); c.trad.push(o[0].id); c.picks--; dirty(g, ci); }
  if (turn - (c.govT || -20) > 18) { const list = (c.govs || ['league', 'republic', 'democracy']).filter(id => { const G = GOVERNMENTS.find(x => x.id === id); return !G.tech || c.tech[G.tech]; }); const best = list[list.length - 1]; if (best && best !== c.gov) { c.gov = best; c.govT = turn; dirty(g, ci); } }
}

export function warTurn(g, ci) {
  const S = g.s, c = S.civs[ci], foes = S.civs.map((o, i) => i).filter(i => i !== ci && S.civs[i].alive && dip(g, ci, i).war), mine = armiesOf(g, ci).filter(a => a.k === 'army'); let target = null, bd = 1e9; const cs = citiesOf(g, ci);
  if (foes.length) for (const t of cityList(g)) if (foes.includes(t.civ)) { const d = Math.min(...cs.map(x => g.grid.dist(x.at, t.at))) + cityPower(g, t) * 0.05; if (d < bd) { bd = d; target = t; } }
  const shy = c.steward ? 1.05 : 0.95 - ((c.p && c.p.war) || 0.4) * 0.2;
  for (const a of mine) {
    if (!S.armies[a.id]) continue; const nav = naval(a);
    // Strike anything adjacent when the odds are good
    let hit = -1, hv = shy; for (let d = 0; d < 6; d++) { const b = g.grid.nb[a.at * 6 + d]; if (b < 0 || !enemyAt(g, ci, b)) continue; const p = preview(g, a, b); if (!p) continue; const v = p.r * (p.foe.city ? (p.give >= p.hp ? 2 : 0.95) : p.give >= p.hp ? 1.4 : 1); if (v > hv) { hv = v; hit = b; } }
    if (hit >= 0 && !a.atk) { a.path = [hit]; advance(g, a); continue; }
    if (avgHp(a) < 40) { const home = cs.sort((x, y) => g.grid.dist(x.at, a.at) - g.grid.dist(y.at, a.at))[0]; if (home && S.tiles[a.at].o !== ci) go(g, a, home.at); else a.fort = 1; continue; }
    if (foes.length && target) {
      const threat = cs.find(x => armyList(g).some(e => foes.includes(e.civ) && e.k === 'army' && g.grid.dist(e.at, x.at) <= 2)); const guard = threat && g.grid.dist(threat.at, a.at) < 8 && g.rnd() < 0.7 ? threat.at : -1;
      const strong = mine.reduce((s, q) => s + (g.grid.dist(q.at, a.at) < 5 ? armyPower(g, q, { attack: 1, city: 1 }) : 0), 0) > cityPower(g, target) * 0.75;
      if (guard >= 0) go(g, a, guard); else if (strong || nav) go(g, a, target.at); else if (cs[0]) { const m = mine.find(q => q !== a && S.armies[q.id] && q.co.length + a.co.length <= 4 && naval(q) === nav && g.grid.dist(q.at, a.at) < 6); if (m) go(g, a, m.at); else a.fort = 1; }
    } else { // peace: stand watch at the least guarded city
      if (S.tiles[a.at].o === ci && a.fort) { const crowd = cs.some(x => x.at === a.at) || g.rnd() < 0.96; if (crowd) continue; } const open = cs.filter(x => !armyAt(g, x.at, q => q.k === 'army' && q !== a) && (!nav || coastal(g, x.at))).sort((x, y) => g.grid.dist(x.at, a.at) - g.grid.dist(y.at, a.at))[0]; if (open && open.at !== a.at) go(g, a, open.at); else a.fort = 1;
    }
  }
}
const go = (g, a, to) => { if (a.at === to) { a.fort = 1; return; } const p = pathFor(g, a, to); if (!p) { a.fort = 1; return; } const last = p[p.length - 1], foe = enemyAt(g, a.civ, last), occ = armyAt(g, last, q => q.k === 'army' && q.id !== a.id); if (foe || (occ && (occ.civ !== a.civ || occ.co.length + a.co.length > 4))) p.pop(); a.path = p; advance(g, a); a.path = []; };

function diplomacyTurn(g, ci) {
  const S = g.s, c = S.civs[ci], P = c.p, D = DIFFICULTY[S.diff], pl = S.player;
  for (let o = 0; o < S.civs.length; o++) {
    const O = S.civs[o]; if (o === ci || !O.alive) continue; const d = dip(g, ci, o); if (!d.met) continue; const op = opinion(g, ci, o), human = o === pl && !O.steward, them = O.ai || O.steward ? opinion(g, o, ci) : 0;
    if (d.war) {
      const t = S.turn - d.since, ws = d.ws * (ci < o ? 1 : -1), tired = t > 8 && (ws < -14 || t > 14 || Math.abs(ws) > 34 || g.rnd() < 0.06); if (tired && g.rnd() < 0.5) { if (human) { if (!S.inbox.some(x => x.id === 'peaceOffer' && x.from === ci)) S.inbox.push({ id: 'peaceOffer', from: ci, gold: ws < -10 ? Math.min(Math.round(c.gold * 0.3), 150) : 0 }); } else peace(g, ci, o); } continue;
    }
    if (warPossible(g, ci, o)) {
      const ratio = militaryPower(g, ci) / (militaryPower(g, o) + 6), near = (g.contact[ci + '_' + o] || 0) > 0 || Math.min(...citiesOf(g, ci).flatMap(a => citiesOf(g, o).map(b => g.grid.dist(a.at, b.at)))) < 9, angry = op < -16, prey = P.war > 0.5 && ratio > 1.7 && op < 12;
      let p = near && ratio > 1.1 && (angry || prey) ? P.war * 0.055 * (angry ? 1.4 : 0.8) : 0; if (o === pl) p *= S.sandbox.calm ? 0 : D.war; else p *= S.sandbox.calm ? 0.2 : S.diff === 'relaxed' ? 0.4 : 1; if (S.civs.some((x, i) => i !== ci && dip(g, ci, i).war)) p *= 0.2;
      if (g.rnd() < p) { declareWar(g, ci, o); if (human) S.inbox.push({ id: 'warned', from: ci }); continue; }
    }
    if (human) {
      if (S.turn - (S.lastAsk || -9) < 4 || S.inbox.length || g.rnd() > 0.22) continue; const ask = !d.trade && op >= 2 && P.trade > 0.6 ? 'trade' : !d.friend && op >= 14 ? 'friend' : !d.borders && op >= 20 ? 'borders' : !d.ally && d.friend && op >= 48 ? 'ally' : null; const key = ci + ask; if (ask && S.turn - ((S.asked ||= {})[key] || -40) > 18) { S.asked[key] = S.turn; S.lastAsk = S.turn; S.inbox.push({ id: 'proposal', from: ci, what: ask }); }
    } else if (ci < o) { const m = Math.min(op, them), r = g.rnd(); if (!d.trade && m >= 0 && r < 0.2 * P.trade) { d.trade = 1; g.routeDirty = 1; } else if (!d.friend && m >= 10 && r < 0.14) d.friend = 1; else if (!d.borders && m >= 16 && r < 0.1) d.borders = 1; else if (!d.ally && d.friend && m >= 40 && r < 0.08) { d.ally = 1; if (dip(g, pl, ci).met && dip(g, pl, o).met) g.note(g, pl, 'dip', `${c.name} and ${O.name} are now allies.`); } }
  }
}

const warNow = (g, ci) => g.s.civs.some((o, i) => i !== ci && o.alive && dip(g, ci, i).war);
export function aiTurn(g, ci) {
  const S = g.s, c = S.civs[ci]; if (!c.alive) return; if (!c.res) c.res = pickResearch(g, ci); policyTurn(g, ci);
  const cs = citiesOf(g, ci); cs.forEach((x, n) => { if (c.fc && x.focus === 'balanced' && x.pop >= 3) x.focus = c.fc[n % c.fc.length]; else if (!c.fc && x.focus === 'balanced' && x.pop >= 4) x.focus = ['balanced', 'sci', 'com', 'cul', 'agri', 'ind'][n % 6]; });
  // Expansion
  const cost = settleCost(g, ci); if ((c.charters || (c.gold > cost * 1.2 && cs.length < 2 + S.turn / 12 * (c.p ? c.p.expand : 1))) && armiesOf(g, ci).filter(a => a.k === 'settlers').length < 1) { const i = bestSite(g, ci); if (i >= 0) g.settle(ci, i); }
  // Spend idle gold on whatever is nearly finished
  const poor = warNow(g, ci) && companyCount(g, ci) < armyCap(g, ci) * 0.7;
  if (poor && c.gold > 80 && cs[0]) { const x = cs[Math.floor(g.rnd() * cs.length)], p = aiProject(g, x); if (p && p.k === 'u' && (!x.q[0] || x.q[0].auto)) x.q = [{ ...p, auto: 1 }]; }
  for (let r = 0; r < 3 && c.gold > 90 + r * 160; r++) { let best = null, bv = 1e9; for (const x of cs) { const p = currentProject(x); if (!p || p.k === 'fair') continue; const k = buyCost(g, x, p); if (k < c.gold * 0.7 && k < bv) { bv = k; best = x; } } if (best) g.buy(best); else break; if (best && !best.q[0]) { const p = aiProject(g, best); if (p) best.q = [{ ...p, auto: 1 }]; } }
  for (const a of armiesOf(g, ci)) {
    if (!S.armies[a.id]) continue;
    if (a.k === 'explorer') { if (!a.done) autoExplore(g, a); }
    else if (a.k === 'settlers' && c.ai) { if (!a.path.length || canSettle(g, a.goal, ci)) { const i = bestSite(g, ci), p = i >= 0 && pathFor(g, a, i); if (p) { a.goal = i; a.path = p; } else { a.path = []; a.goal = -1; if (!canSettle(g, a.at, ci)) { a.goal = a.at; g.arrive(g, a); } else { c.charters++; delete S.armies[a.id]; g.out.push({ t: 'gone', id: a.id, at: a.at }); } continue; } } advance(g, a); }
  }
  villagesTurn(g, ci); warTurn(g, ci); if (c.ai) diplomacyTurn(g, ci);
}
