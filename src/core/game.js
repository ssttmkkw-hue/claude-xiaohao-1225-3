// The game itself: creating a world, passing turns, and every command the player can give.
import { makeGrid, makeRng, clamp, hashStr } from './util.js';
import { generateWorld, LANDMARKS } from './worldgen.js';
import { TECH, TECHS, PEOPLES, PLAYER_CITIES, PLAYER_COLORS, MODES, GOV, TRAD, VICTORIES, VICTORY_GOALS, RULES, ERAS, DIFFICULTY, FOCI, BLD, TRAD_MAX } from './data.js';
import * as E from './economy.js';
import * as M from './military.js';
import * as D from './diplomacy.js';
import * as A from './ai.js';
import * as V from './villages.js';
import * as St from './story.js';
import { drawEvent, dueLetters, cardOf } from './events.js';

const dist3 = (a, b) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

/** The kinds of news that belong in the chronicle for good. */
const KEEP = new Set(['found', 'wonder', 'era', 'sight', 'heart', 'victory', 'aim', 'folk', 'war']);

export class Game {
  constructor(state) {
    // worlds saved by an earlier version simply have no villages or old stories in them
    state.villages ||= []; state.later ||= []; state.sights ||= {}; state.folk ||= []; state.names ||= []; state.story ||= [];
    this.s = state; this.grid = makeGrid(state.W, state.H); this.fx = {}; this.out = []; this.contact = state.contact || {}; this.stamp = 1; this.mapVer = 1; this.routeVer = 1; this.routeDirty = 0;
    this.dip = D.dip; this.peace = D.peace; this.raise = M.raise; this.aiProject = A.aiProject;
  }
  static create(cfg) {
    const mode = MODES[cfg.mode] || MODES.standard, seed = typeof cfg.seed === 'number' ? cfg.seed >>> 0 : hashStr(String(cfg.seed || 'mini')), sb = cfg.mode === 'sandbox' ? cfg.sandbox || {} : {};
    const rivals = clamp(cfg.rivals ?? mode.rivals, 0, 5), W = cfg.W || mode.W, H = cfg.H || mode.H, w = generateWorld({ W, H, type: cfg.world || 'continent', seed, players: rivals + 1, region: cfg.region || 'any', villages: V.villageCount(cfg) });
    const rng = makeRng(seed ^ 0x77aa), order = rng.shuffle([...PEOPLES]).slice(0, Math.min(rivals, w.starts.length - 1));
    const s = { v: 1, seed, seedText: String(cfg.seed ?? seed), world: cfg.world || 'continent', mode: cfg.mode || 'standard', diff: cfg.diff || 'relaxed', turn: 1, W, H, tiles: w.tiles, rivers: w.rivers, civs: [], cities: {}, armies: {}, nid: 1, dip: {}, routes: [], inbox: [], log: [], seen: [], wonders: {}, sandbox: sb, player: 0, lastEvent: 0, rs: seed ^ 0x1234567, vict: {}, tips: {}, done: 0, later: [], sights: {}, villages: [], folk: [], names: [], story: [], ...(cfg.winter ? { winter: 1 } : {}), ...(cfg.tale ? { tale: { id: cfg.tale, n: 0 } } : {}) };
    const civ = o => ({ alive: true, gold: 40, sci: 0, cul: 0, culT: 0, goldT: 0, tech: {}, res: '', trad: [], picks: 0, gov: 'council', govT: -20, wonders: [], op: {}, mem: {}, names: [], charters: 0, rq: [], roadsDirty: 1, hist: [], friendT: 0, stat: { built: 0, wonders: 0, battles: 0, won: 0, captured: 0, raised: 0 }, ...o });
    const pc = cfg.color || PLAYER_COLORS[0]; s.civs.push(civ({ id: 'player', ai: false, name: cfg.name || 'Alderreach', color: pc, color2: cfg.color2 || '#fff6df', emblem: cfg.emblem || 'tree', adv: cfg.adv || 'fertile', names: rng.shuffle([...PLAYER_CITIES]) }));
    const used = [pc]; order.forEach(p => { const col = [p.color, '#8a7a3f', '#5b4a9e', '#c06a86', '#3d7f9c', '#5f8a3a', '#a0522d'].find(q => used.every(u => dist3(u, q) >= 70)) || p.color; used.push(col); s.civs.push(civ({ id: p.id, ai: true, name: p.name, color: col, color2: p.color2, emblem: p.emblem, leader: p.leader, trait: p.trait, desc: p.desc, w: p.w, p: { war: p.war, expand: p.expand, trade: p.trade, army: p.army }, base: p.base, govs: p.gov, tw: p.tech, fc: p.focus, names: [...p.cities] })); });
    s.dip = D.initDip(s.civs.length); V.plantVillages(s, w.villages, rng); const g = new Game(s);
    s.civs.forEach((c, i) => {
      const at = w.starts[i]; if (i === 0) { ({ fertile: () => { c.tech.farming = 1; }, sailors: () => { c.tech.sailing = 1; }, scholars: () => { c.tech.writing = 1; }, treasury: () => { c.gold += 120; }, veterans: () => { c.tech.archery = 1; } })[c.adv]?.(); c.charters = 1; } else c.tech[['farming', 'mining', 'writing', 'herding'][g.rnd() * 4 | 0]] = 1;
      const city = E.foundCity(g, i, at, { cap: true, pop: i === 0 && c.adv === 'fertile' ? 4 : 2, focus: 'balanced' }); g.reveal(g, i, at, c.adv === 'wayfarers' ? 6 : i === 0 ? 4 : 3);
      const spots = g.grid.ring(at, 1).slice(1).filter(j => E.isLand(s.tiles[j]) && s.tiles[j].e < 2); const ex = M.newUnit(g, i, 'explorer', spots[0] ?? at); if (i) ex.auto = 1; if (c.adv === 'wayfarers') M.newUnit(g, i, 'explorer', spots[1] ?? at);
      const a = M.newUnit(g, i, 'army', at, [{ t: 'inf', hp: 100, xp: 0 }]); a.fort = 1; if (c.adv === 'veterans') { const b = M.newUnit(g, i, 'army', spots[2] ?? spots[0] ?? at, [{ t: 'inf', hp: 100, xp: 2 }, { t: 'arc', hp: 100, xp: 1 }]); b.fort = 1; } city.wk = 1;
    });
    if (+(sb.era || cfg.era)) { const lim = +(sb.era || cfg.era); s.civs.forEach(c => { TECHS.forEach(t => { if (t.era < lim) c.tech[t.id] = 1; }); c.picks += lim; c.charters += lim; }); E.cityList(g).forEach(c => { c.pop += lim * 3; for (let k = 0; k < lim * 4; k++) { const p = E.suggestBuilding(g, c); if (p) c.b[p.id] = 1; } for (let k = 0; k < lim * 4; k++) E.growBorder(g, c); }); }
    if (sb.reveal) { for (const t of s.tiles) { t.ex |= 1; if (t.lm) s.sights[t.lm] = { 0: 1 }; } for (const v of s.villages) v.met = 1; for (let i = 1; i < s.civs.length; i++) g.dip(g, 0, i).met = 1; } if (sb.rich) { s.civs[0].gold = 5000; }
    E.updateRoutes(g); D.dipTurn(g); g.out = []; return g;
  }
  rnd() { let t = (this.s.rs = (this.s.rs + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  get me() { return this.s.civs[this.s.player]; }

  note(g, ci, kind, text, at, data) { if (ci !== g.s.player || !text) return; const n = { k: kind, x: text, at, turn: g.s.turn, d: data }; g.s.log.push(n); if (g.s.log.length > 80) g.s.log.shift(); if (KEEP.has(kind)) { g.s.story.push({ x: text, at, turn: g.s.turn, k: kind, e: E.eraOf(g.me) }); if (g.s.story.length > 260) g.s.story.shift(); } E.emit(g, 'note', { n }); }
  reveal(g, ci, at, r) {
    const T = g.s.tiles, bit = 1 << ci; let fresh = 0; for (const i of r ? g.grid.ring(at, r) : [at]) { const t = T[i]; if (!(t.ex & bit)) { t.ex |= bit; fresh++; if (t.lm) g.sight(ci, i); if (t.v) V.meetVillage(g, ci, g.s.villages[t.v - 1]); } if (t.o >= 0 && t.o !== ci) g.meet(ci, t.o, i); } if (fresh && ci === g.s.player) { g.mapVer++; g.fogVer = (g.fogVer || 0) + 1; }
    for (const a of E.armyList(g)) if (a.civ !== ci && g.grid.dist(a.at, at) <= r) g.meet(ci, a.civ, a.at);
  }
  /** A natural wonder comes into view. The first people to see it are remembered for it. */
  sight(ci, at) {
    const S = this.s, id = S.tiles[at].lm, s = (S.sights[id] ||= {}), first = !Object.keys(s).length; if (s[ci] !== undefined) return; s[ci] = S.turn; const c = S.civs[ci], n = Math.round((first ? 14 : 7) * (1 + E.eraOf(c)) * Math.sqrt(E.pace(this))); c.cul += n; c.culT += n; if (ci !== S.player) return;
    this.note(this, ci, 'sight', `${first ? 'First to see' : 'You have found'} ${LANDMARKS[id].name.replace(/^The/, 'the')}. +${n} culture.`, at); E.emit(this, 'sight', { id, at, n, first });
  }
  meet(a, b, at) {
    const d = D.dip(this, a, b); if (d.met) return; d.met = 1; const pl = this.s.player; if (a !== pl && b !== pl) return; const o = this.s.civs[a === pl ? b : a]; this.note(this, pl, 'dip', `You have met ${o.name}, led by ${o.leader}.`, at); E.emit(this, 'meet', { civ: a === pl ? b : a, at });
  }
  arrive(g, a) {
    const t = g.s.tiles[a.at]; if (t.ruin && a.k !== 'settlers') { t.ruin = 0; g.mapVer++; if (a.civ === g.s.player && !g.me.steward) g.s.inbox.push({ id: 'ruins', at: a.at }); else { const c = g.s.civs[a.civ]; c.gold += 30; c.sci += 12; } E.emit(g, 'ruin', { at: a.at }); }
    if (a.k === 'settlers' && a.at === a.goal) { const why = E.canSettle(g, a.at, a.civ); M.removeUnit(g, a); if (why) { g.s.civs[a.civ].charters++; g.note(g, a.civ, 'info', 'The settlers turned back. ' + why, a.at); } else { const c = E.foundCity(g, a.civ, a.at); g.reveal(g, a.civ, a.at, 3); g.note(g, a.civ, 'found', `${c.name} has been founded.`, a.at); } }
  }

  /* ---------- Player commands ---------- */
  research(id) { if (!E.techOpen(this.me, id)) return false; this.me.res = id; return true; }
  settle(ci, at) {
    const c = this.s.civs[ci], why = E.canSettle(this, at, ci); if (why) return { ok: false, why }; const cost = E.settleCost(this, ci), free = !c.ai && (this.s.sandbox.free || this.s.sandbox.rich);
    if (!free && !c.charters && c.gold < cost) return { ok: false, why: `Needs ${cost} gold or outfitted settlers.` }; 
    if (free && this.s.sandbox.free) { const x = E.foundCity(this, ci, at); this.reveal(this, ci, at, 3); return { ok: true, city: x }; }
    const from = E.citiesOf(this, ci).map(x => ({ x, d: this.grid.dist(x.at, at) })).sort((p, q) => p.d - q.d); 
    for (const { x } of from.slice(0, 3)) { const u = { id: -1, civ: ci, k: 'settlers', at: x.at, co: [], mp: 0 }, p = M.pathFor(this, u, at); if (!p) continue; if (c.charters) c.charters--; else if (!free) c.gold -= cost; const a = M.newUnit(this, ci, 'settlers', x.at); a.goal = at; a.path = p; M.advance(this, a); return { ok: true, unit: a, turns: this.s.armies[a.id] ? M.turnsFor(this, a, a.path) : 0 }; }
    return { ok: false, why: 'No route for settlers. You may need Sailing.' };
  }
  setFocus(city, f) { city.focus = f; if (city.q[0] && city.q[0].auto) city.q = []; this.stamp++; }
  setProject(city, p) { city.q = [{ ...p }]; this.stamp++; }
  queueProject(city, p) { if (city.q[0] && city.q[0].auto) city.q = []; city.q.push({ ...p }); }
  buy(city) { const p = E.currentProject(city), c = this.s.civs[city.civ]; if (!p || p.k === 'fair') return false; const k = E.buyCost(this, city, p); if (c.gold < k) return false; if (!E.canProject(this, city, p)) { city.q.shift(); return false; } c.gold -= k; city.ps = 0; city.q.shift(); E.completeProject(this, city, p); return true; }
  adopt(id) { const c = this.me; if (c.picks <= 0 || c.trad.includes(id)) return false; c.trad.push(id); c.picks--; E.dirty(this, 0); this.stamp++; E.emit(this, 'adopt', { id }); return true; }
  govern(id) { const c = this.me, G = GOV[id]; if (G.tech && !c.tech[G.tech]) return false; if (this.s.turn - c.govT < 6) return false; c.gov = id; c.govT = this.s.turn; E.dirty(this, 0); this.stamp++; E.emit(this, 'adopt', { id }); return true; }
  order(a, to) { if (a.at === to) { a.path = []; return { ok: true, steps: 0 }; } const p = M.pathFor(this, a, to); if (!p) return { ok: false, why: M.naval(a) ? 'Fleets need water.' : 'No way through. Check borders, mountains and sea.' }; a.path = p; a.auto = 0; a.fort = 0; const w = M.advance(this, a); this.stamp++; return { ok: true, steps: w.length, left: a.path.length }; }
  improve(i) { const t = this.s.tiles[i], k = E.bestImprovement(this, i, this.me), cost = this.improveCost(); if (!k || t.o !== 0 || this.me.gold < cost) return false; this.me.gold -= cost; t.imp = k; if (k !== 'lumber' && k !== 'plantation') t.f = ''; this.mapVer++; this.stamp++; E.emit(this, 'improve', { at: i, imp: k, civ: 0 }); return true; }
  gift(v) { return V.befriend(this, 0, v, V.giftCost(this)); }
  invite(v) { return !V.whyNotJoin(this, 0, v) && V.join(this, 0, v, V.joinCost(this)); }
  improveCost() { return Math.round((14 + E.eraOf(this.me) * 14) * Math.sqrt(E.pace(this))); }
  cost(t) { return E.techCost(this, t); }
  resolve(n) { const e = this.s.inbox.shift(); if (!e) return ''; const ch = cardOf(e).choices(this, e)[n]; const say = ch.f(); this.stamp++; if (this.routeDirty) { this.routeDirty = 0; E.updateRoutes(this); } return say; }
  tradNeed() { return E.tradCost(this, this.me); }

  /** Whether the player knows of at least one place where a city could stand. */
  anySite() { const T = this.s.tiles, k = this.stamp + ':' + this.s.turn; if (this._sk !== k) { this._sk = k; this._sv = T.some((t, i) => t.ex & 1 && !E.canSettle(this, i, 0)); } return this._sv; }
  /** Decisions worth the player's attention, most important first. */
  pending() {
    const S = this.s, c = this.me, out = []; if (c.steward) return out; if (S.inbox.length) out.push({ k: 'event', x: 'Read the message' });
    if (!c.res && TECHS.some(t => E.techOpen(c, t.id))) out.push({ k: 'research', x: 'Choose research' }); if (c.picks > 0 && c.trad.length < TRAD_MAX) out.push({ k: 'tradition', x: 'Adopt a tradition' });
    if (c.charters > 0 && !E.armiesOf(this, 0).some(a => a.k === 'settlers') && !c.waitSettle && this.anySite()) out.push({ k: 'settle', x: 'Place your settlers' });
    for (const a of E.armiesOf(this, 0)) { if (a.k === 'explorer' && !a.auto && !a.path.length && a.mp > 0.5 && !a.done) out.push({ k: 'unit', id: a.id, x: 'Send your explorer' }); else if (a.k === 'army' && !a.fort && !a.path.length && a.mp > 0.5 && !a.atk) out.push({ k: 'unit', id: a.id, x: 'Army awaits orders' }); } return out;
  }

  /* ---------- Turn ---------- */
  endTurn() {
    const S = this.s, n = S.civs.length; this.stamp++;
    for (let i = 0; i < n; i++) { const c = S.civs[i]; if (!c.alive) continue; if (!c.ai) { this.playerAuto(i); if (c.steward) A.aiTurn(this, i); } else A.aiTurn(this, i); }
    if (S.turn % 5 === 0 || this.routeDirty) { this.routeDirty = 0; E.updateRoutes(this); }
    for (let i = 0; i < n; i++) if (S.civs[i].alive) this.civTurn(i);
    D.dipTurn(this); S.turn++; this.stamp++;
    for (const a of E.armyList(this)) { M.heal(this, a); a.mp = M.maxMp(this, a); }
    St.storyTurn(this); dueLetters(this); if (!this.me.steward) drawEvent(this); else S.inbox = S.inbox.filter(e => { const l = cardOf(e).choices(this, e); (l.find(x => x.ok !== false) || l[0]).f(); return false; });
    this.victoryCheck(); E.emit(this, 'turn', { turn: S.turn });
  }
  playerAuto(ci) {
    for (const a of E.armiesOf(this, ci)) { if (!this.s.armies[a.id]) continue; if (a.k === 'explorer' && a.auto) A.autoExplore(this, a); else if (a.path.length) M.advance(this, a); }
    // Fortified armies strike at raiders within reach when it is clearly safe
    for (const a of E.armiesOf(this, ci)) if (this.s.armies[a.id] && a.k === 'army' && a.guard && !a.atk && a.mp > 0) for (let d = 0; d < 6; d++) { const b = this.grid.nb[a.at * 6 + d], f = b >= 0 && M.enemyAt(this, ci, b); if (f && !f.city) { const p = M.preview(this, a, b); if (p.r > 1.15) { M.battle(this, a, b); break; } } }
  }
  civTurn(ci) {
    const c = this.s.civs[ci], y = E.empireYield(this, ci).y; for (const city of E.citiesOf(this, ci)) E.cityTurn(this, city); E.roadsTurn(this, ci);
    c.gold += y[2]; c.goldT += Math.min(y[2], 400); c.sci += y[3]; c.cul += y[4]; c.culT += y[4];
    let guard = 6; while (c.res && c.sci >= E.techCost(this, c.res) && guard--) { c.sci -= E.techCost(this, c.res); this.learn(ci, c.res); c.res = c.ai || c.steward ? A.pickResearch(this, ci) : (c.plan || []).find(t => E.techOpen(c, t)) || ''; if (c.plan) c.plan = c.plan.filter(t => t !== c.res && !c.tech[t]); }
    const need = E.tradCost(this, c); if (c.cul >= need) { c.cul -= need; c.picks++; if (!c.ai) { this.note(this, ci, 'culture', 'Your people are ready to embrace a new tradition.'); E.emit(this, 'pick', {}); } }
    if (this.s.turn % 2 === 0 || c.hist.length < 2) c.hist.push(E.score(this, ci));
  }
  learn(ci, id) {
    const c = this.s.civs[ci], before = E.eraOf(c); c.tech[id] = 1; E.dirty(this, ci); this.stamp++; if (id === 'engineering' || id === 'railways') c.roadsDirty = 1;
    if (id === 'cartography') { const T = this.s.tiles; for (let i = 0; i < T.length; i++) if (T[i].t === 'coast' && this.grid.ring(i, 2).some(j => T[j].ex >> ci & 1)) this.reveal(this, ci, i, 1); } if (ci === 0) { this.note(this, 0, 'tech', `Discovered ${TECH[id].name}. ${TECH[id].world}`); E.emit(this, 'tech', { id }); }
    const now = E.eraOf(c); if (now > before) { E.emit(this, 'era', { civ: ci, era: now }); if (ci === 0) { this.note(this, 0, 'era', `Your civilization enters the ${ERAS[now]}.`); St.newAge(this); } }
  }

  /* ---------- Victory: always optional, never the end ---------- */
  progress(ci) {
    const S = this.s, c = S.civs[ci], G = VICTORY_GOALS, k = E.pace(this) < 0.7 ? 0.62 : E.pace(this) < 1 ? 0.8 : 1, others = S.civs.map((o, i) => i).filter(i => i !== ci && S.civs[i].alive), met = others.filter(i => D.dip(this, ci, i).met), fr = met.filter(i => { const d = D.dip(this, ci, i); return !d.war && (d.friend || d.ally); });
    const caps = E.cityList(this).filter(x => x.orig >= 0), mine = caps.filter(x => x.civ === ci).length, needCap = Math.max(2, Math.ceil(S.civs.length * 2 / 3)), sci = TECHS.filter(t => c.tech[t.id]).length / TECHS.length, pop = E.totalPop(this, ci), popG = Math.round(G.pop * (k < 0.7 ? 0.8 : 1)), gG = Math.round(G.gold * k), cG = Math.round(G.culture * k);
    return {
      science: { v: c.wonders.includes('voyage') ? 1 : Math.min(0.95, sci * 0.85), x: c.tech.spaceflight ? 'Build the Voyage to the Stars' : `${TECHS.filter(t => c.tech[t.id]).length} of ${TECHS.length} technologies` },
      economy: { v: Math.min(1, c.goldT / gG), x: `${Math.round(c.goldT)} of ${gG} gold earned` }, culture: { v: Math.min(c.culT / cG, 1) * 0.7 + Math.min(1, c.wonders.length / G.wonders) * 0.3, x: `${Math.round(c.culT)} of ${cG} culture, ${Math.min(c.wonders.length, G.wonders)} of ${G.wonders} wonders` },
      diplomacy: { v: others.length < 2 || met.length < Math.min(2, others.length) ? 0 : (fr.length / met.length) * 0.6 + Math.min(1, c.friendT / G.friendTurns) * 0.4, x: met.length < Math.min(2, others.length) ? 'Meet at least two peoples' : `Friends with ${fr.length} of ${met.length} · ${Math.min(c.friendT, 10)} of 10 turns`, all: met.length >= Math.min(2, others.length) && others.length >= 1 && fr.length === met.length },
      military: { v: Math.min(1, mine / needCap), x: `${mine} of ${needCap} original capitals` }, growth: { v: Math.min(1, pop / popG), x: `${pop} of ${popG} citizens` },
    };
  }
  victoryCheck() {
    const S = this.s; S.civs.forEach((c, i) => { if (!c.alive || (c.ai && S.turn % 4)) return; const pr = this.progress(i); c.friendT = pr.diplomacy.all ? c.friendT + (c.ai ? 4 : 1) : Math.max(0, c.friendT - 1); if (S.mode === 'sandbox') return;
      for (const v of VICTORIES) if (pr[v.id].v >= 1 && !S.vict[v.id]) { if (c.ai && (S.diff === 'relaxed' || v.id === 'diplomacy')) continue; S.vict[v.id] = { civ: i, turn: S.turn }; if (i === S.player) { E.emit(this, 'victory', { id: v.id }); this.note(this, 0, 'victory', `Victory: ${v.name}.`); } else this.note(this, 0, 'info', `${c.name} has achieved “${v.name}”. Your own story continues.`); } });
    if (MODES[S.mode].turns && S.turn === MODES[S.mode].turns && !S.done) { S.done = 1; const r = this.ranking(); E.emit(this, 'chronicle', { rank: r.findIndex(x => x.i === 0) + 1 }); }
  }
  ranking() { return this.s.civs.map((c, i) => ({ i, c, score: c.alive ? E.score(this, i) : 0 })).sort((a, b) => b.score - a.score); }

  /** A phrase describing what this people has become, drawn from what they actually did. */
  identity(ci = 0) {
    const c = this.s.civs[ci], cs = E.citiesOf(this, ci), y = E.empireYield(this, ci).y, n = cs.length; if (!n) return 'A people without a home'; const tot = y[1] + y[2] + y[3] * 1.1 + y[4] * 1.2 || 1, K = { ind: ['ind', 'ind', 0.26], com: ['com', 'com', 0.42], sci: ['sci', 'sci', 0.2], cul: ['cul', 'cul', 0.25] }, amt = { ind: y[1], com: y[2], sci: y[3], cul: y[4] }, sh = Object.fromEntries(Object.entries(K).map(([k, [f, t, typ]]) => [k, amt[k] / tot / typ + 0.6 * cs.filter(x => x.focus === f).length / n + 0.16 * c.trad.filter(q => TRAD[q].kind === t).length + (k === 'cul' ? c.wonders.length * 0.09 : 0) + ({ league: 'com', republic: 'sci', temple: 'cul', union: 'ind' }[c.gov] === k ? 0.25 : 0)])), top = Object.entries(sh).sort((a, b) => b[1] - a[1])[0][0];
    const sea = cs.filter(x => x.b.port).length / n > 0.45, hills = this.s.tiles.filter(t => t.o === ci && t.e === 2).length > n * 2, war = c.stat.captured > 0 || c.stat.won > 5, pals = this.s.civs.filter((o, i) => i !== ci && D.dip(this, ci, i).ally).length;
    const adj = war ? 'conquering' : pals >= 2 ? 'much-loved' : sea ? 'seafaring' : hills ? 'mountain' : n >= 7 ? 'far-reaching' : n <= 2 && this.s.turn > 40 ? 'small but shining' : c.trad.includes('woods') ? 'forest-dwelling' : c.stat.battles === 0 ? 'peaceful' : 'steadfast';
    const noun = { ind: ['band of builders', 'guild of craftspeople', 'nation of makers', 'industrial power'], com: ['camp of traders', 'merchant realm', 'trading empire', 'commercial powerhouse'], sci: ['circle of stargazers', 'realm of scholars', 'nation of inventors', 'republic of science'], cul: ['tribe of storytellers', 'realm of poets', 'nation of artists', 'cultural paradise'] }[top][E.eraOf(c)]; return `${/^[aeiou]/.test(adj) ? 'An' : 'A'} ${adj} ${noun}`;
  }
  save() { return JSON.stringify(this.s, (k, v) => (k === '_y' || k === '_t' ? undefined : v)); }
  static load(text) { const s = typeof text === 'string' ? JSON.parse(text) : text; if (!s || s.v !== 1 || !s.tiles || s.tiles.length !== s.W * s.H) throw new Error('This is not a Mini Civilization save.'); return new Game(s); }
}
export { E as Eco, M as Mil, D as Dip, A as Ai, V as Vil, St as Story, cardOf, TRAD, RULES, DIFFICULTY, FOCI, BLD };
