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

/** Seats at one screen. */
export const SEATS_MAX = 4;
/** The kinds of news that belong in the chronicle for good. */
const KEEP = new Set(['found', 'wonder', 'era', 'sight', 'heart', 'victory', 'aim', 'folk', 'war']);

/** What belongs to one person at the table rather than to the world: their letters, their diary, what they have been told. */
const DESK = ['inbox', 'log', 'seen', 'later', 'story', 'tips', 'lastEvent', 'lastAsk', 'asked', 'news'];
const newDesk = () => ({ inbox: [], log: [], seen: [], later: [], story: [], tips: {}, lastEvent: 0, news: [] });

export class Game {
  constructor(state) {
    // worlds saved by an earlier version simply have no villages or old stories in them
    state.villages ||= []; state.later ||= []; state.sights ||= {}; state.folk ||= []; state.names ||= []; state.story ||= [];
    this.s = state; this.grid = makeGrid(state.W, state.H); this.fx = {}; this.out = []; this.contact = state.contact || {}; this.stamp = 1; this.mapVer = 1; this.routeVer = 1; this.routeDirty = 0;
    this.dip = D.dip; this.peace = D.peace; this.raise = M.raise; this.aiProject = A.aiProject; this.councilWonder = A.councilWonder;
  }
  static create(cfg) {
    const mode = MODES[cfg.mode] || MODES.standard, seed = typeof cfg.seed === 'number' ? cfg.seed >>> 0 : hashStr(String(cfg.seed || 'mini')), sb = cfg.mode === 'sandbox' ? cfg.sandbox || {} : {};
    const people = [cfg, ...(cfg.tale ? [] : cfg.others || []).slice(0, SEATS_MAX - 1)], N = people.length, rivals = clamp(cfg.rivals ?? mode.rivals, 0, 6 - N), W = cfg.W || mode.W, H = cfg.H || mode.H, w = generateWorld({ W, H, type: cfg.world || 'continent', seed, players: rivals + N, region: cfg.region || 'any', villages: V.villageCount(cfg) });
    const rng = makeRng(seed ^ 0x77aa), order = rng.shuffle([...PEOPLES]).slice(0, Math.min(rivals, w.starts.length - N));
    const s = { v: 1, seed, seedText: String(cfg.seed ?? seed), world: cfg.world || 'continent', mode: cfg.mode || 'standard', diff: cfg.diff || 'relaxed', turn: 1, W, H, tiles: w.tiles, rivers: w.rivers, civs: [], cities: {}, armies: {}, nid: 1, dip: {}, routes: [], inbox: [], log: [], seen: [], wonders: {}, sandbox: sb, player: 0, lastEvent: 0, rs: seed ^ 0x1234567, vict: {}, tips: {}, done: 0, later: [], sights: {}, villages: [], folk: [], names: [], story: [], ...(cfg.winter ? { winter: 1 } : {}), ...(cfg.tale ? { tale: { id: cfg.tale, n: 0 } } : {}) };
    const civ = o => ({ alive: true, gold: 40, sci: 0, cul: 0, culT: 0, goldT: 0, tech: {}, res: '', trad: [], picks: 0, gov: 'council', govT: -20, wonders: [], op: {}, mem: {}, names: [], charters: 0, rq: [], roadsDirty: 1, hist: [], friendT: 0, stat: { built: 0, wonders: 0, battles: 0, won: 0, captured: 0, raised: 0 }, ...o });
    if (w.starts.length < N) throw new Error('这张地图住不下这么多玩家，请换一个地图种子。');
    const used = [], towns = rng.shuffle([...PLAYER_CITIES]); people.forEach((p, k) => { const color = [p.color, ...PLAYER_COLORS].find(q => q && !used.includes(q)); used.push(color); s.civs.push(civ({ id: k ? 'player' + (k + 1) : 'player', ai: false, name: p.name || (k ? `玩家${k + 1}` : '桤木原'), color, color2: p.color2 || '#fff6df', emblem: p.emblem || 'tree', adv: p.adv || cfg.adv || 'fertile', names: N > 1 ? towns.filter((_, q) => q % N === k) : towns, spend: s.diff === 'relaxed' ? 1 : 0 })); });
    if (N > 1) { s.seats = N; s.news = []; s.desks = {}; for (let k = 1; k < N; k++) s.desks[k] = newDesk(); } order.forEach(p => { const col = [p.color, '#8a7a3f', '#5b4a9e', '#c06a86', '#3d7f9c', '#5f8a3a', '#a0522d'].find(q => used.every(u => dist3(u, q) >= 70)) || p.color; used.push(col); s.civs.push(civ({ id: p.id, ai: true, name: p.name, color: col, color2: p.color2, emblem: p.emblem, leader: p.leader, trait: p.trait, desc: p.desc, w: p.w, p: { war: p.war, expand: p.expand, trade: p.trade, army: p.army }, base: p.base, govs: p.gov, tw: p.tech, fc: p.focus, names: [...p.cities] })); });
    s.dip = D.initDip(s.civs.length); V.plantVillages(s, w.villages, rng); const g = new Game(s);
    s.civs.forEach((c, i) => {
      const at = w.starts[i]; if (!c.ai) { ({ fertile: () => { c.tech.farming = 1; }, sailors: () => { c.tech.sailing = 1; }, scholars: () => { c.tech.writing = 1; }, treasury: () => { c.gold += 120; }, veterans: () => { c.tech.archery = 1; } })[c.adv]?.(); c.charters = 1; } else c.tech[['farming', 'mining', 'writing', 'herding'][g.rnd() * 4 | 0]] = 1;
      const city = E.foundCity(g, i, at, { cap: true, pop: !c.ai && c.adv === 'fertile' ? 4 : 2, focus: 'balanced' }); g.reveal(g, i, at, c.adv === 'wayfarers' ? 6 : !c.ai ? 4 : 3);
      const spots = g.grid.ring(at, 1).slice(1).filter(j => E.isLand(s.tiles[j]) && s.tiles[j].e < 2); const ex = M.newUnit(g, i, 'explorer', spots[0] ?? at); if (c.ai) ex.auto = 1; if (c.adv === 'wayfarers') M.newUnit(g, i, 'explorer', spots[1] ?? at);
      const a = M.newUnit(g, i, 'army', at, [{ t: 'inf', hp: 100, xp: 0 }]); a.fort = 1; if (c.adv === 'veterans') { const b = M.newUnit(g, i, 'army', spots[2] ?? spots[0] ?? at, [{ t: 'inf', hp: 100, xp: 2 }, { t: 'arc', hp: 100, xp: 1 }]); b.fort = 1; } city.wk = 1;
    });
    if (+(sb.era || cfg.era)) { const lim = +(sb.era || cfg.era); s.civs.forEach(c => { TECHS.forEach(t => { if (t.era < lim) c.tech[t.id] = 1; }); c.picks += lim; c.charters += lim; }); E.cityList(g).forEach(c => { c.pop += lim * 3; for (let k = 0; k < lim * 4; k++) { const p = E.suggestBuilding(g, c); if (p) c.b[p.id] = 1; } for (let k = 0; k < lim * 4; k++) E.growBorder(g, c); }); }
    if (sb.reveal) { const all = (1 << N) - 1; for (const t of s.tiles) { t.ex |= all; if (t.lm) s.sights[t.lm] = Object.fromEntries(people.map((_, k) => [k, 1])); } for (const v of s.villages) v.met = all; for (let k = 0; k < N; k++) for (let i = k + 1; i < s.civs.length; i++) g.dip(g, k, i).met = 1; } if (sb.rich) for (let k = 0; k < N; k++) s.civs[k].gold = 5000;
    E.updateRoutes(g); D.dipTurn(g); g.out = []; return g;
  }
  rnd() { let t = (this.s.rs = (this.s.rs + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  /** The people whose turn it is at this screen, and their number. */
  get me() { return this.s.civs[this.s.player]; }
  get pl() { return this.s.player; }

  /* ---------- Sharing one screen ----------
     The state always holds the papers of whoever is playing now; the others' lie folded in `desks`.
     Everything else in the game can therefore speak of "the player" without knowing how many there are. */
  get humans() { return (this._hum ||= this.s.civs.map((c, i) => i).filter(i => !this.s.civs[i].ai)); }
  desk(ci) { return ci === this.s.player ? this.s : this.s.desks[ci]; }
  seat(ci) { const S = this.s; if (ci === S.player) return; const mine = {}, d = S.desks[ci]; for (const k of DESK) { mine[k] = S[k]; S[k] = d[k]; } S.desks[S.player] = mine; delete S.desks[ci]; S.player = ci; this.stamp++; this.fogVer = (this.fogVer || 0) + 1; }
  as(ci, fn) { const was = this.s.player; this.seat(ci); fn(); this.seat(was); }
  /** Something only one player should hear about. If they are not at the screen, it waits for them. */
  tell(ci, t, d = {}) { if (this.s.civs[ci].ai) return; if (this.busy || ci !== this.s.player) { const n = this.desk(ci).news; n.push({ t, ...d }); if (n.length > 40) n.shift(); } else E.emit(this, t, d); }
  /** News for everyone at the table. */
  herald(kind, text, at) { for (const p of this.humans) this.note(this, p, kind, text, at); }
  /** Finish this player's turn in a shared game: the next one sits down, and after the last the world moves on. True when the round ended. */
  pass() { const n = this.humans.length, last = this.s.player === n - 1; if (last) this.endTurn(); this.seat(last ? 0 : this.s.player + 1); this.s.wait = 1; return last; }
  /** The player at the screen reads what happened since their last turn; what matters most comes last, where it stays in view longest. */
  readNews() { const S = this.s, l = S.news || [], w = e => (e.t !== 'note' ? 2 : e.n.k === 'war' ? 1 : e.n.k === 'dip' ? 0.5 : 0); S.wait = 0; S.news = []; l.map((e, i) => [w(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, , e]) => this.out.push(e)); }

  note(g, ci, kind, text, at, data) { const c = g.s.civs[ci]; if (!c || c.ai || !text) return; const B = g.desk(ci), away = g.busy || ci !== g.s.player, n = { k: kind, x: text, at, turn: g.s.turn, d: away ? undefined : data }; B.log.push(n); if (B.log.length > 80) B.log.shift(); if (KEEP.has(kind)) { B.story.push({ x: text, at, turn: g.s.turn, k: kind, e: E.eraOf(c) }); if (B.story.length > 260) B.story.shift(); } g.tell(ci, 'note', { n }); }
  reveal(g, ci, at, r) {
    const T = g.s.tiles, bit = 1 << ci; let fresh = 0; for (const i of r ? g.grid.ring(at, r) : [at]) { const t = T[i]; if (!(t.ex & bit)) { t.ex |= bit; fresh++; if (t.lm) g.sight(ci, i); if (t.v) V.meetVillage(g, ci, g.s.villages[t.v - 1]); } if (t.o >= 0 && t.o !== ci) g.meet(ci, t.o, i); } if (fresh && ci === g.s.player) { g.mapVer++; g.fogVer = (g.fogVer || 0) + 1; }
    for (const a of E.armyList(g)) if (a.civ !== ci && g.grid.dist(a.at, at) <= r) g.meet(ci, a.civ, a.at);
  }
  /** A natural wonder comes into view. The first people to see it are remembered for it. */
  sight(ci, at) {
    const S = this.s, id = S.tiles[at].lm, s = (S.sights[id] ||= {}), first = !Object.keys(s).length; if (s[ci] !== undefined) return; s[ci] = S.turn; const c = S.civs[ci], n = Math.round((first ? 14 : 7) * (1 + E.eraOf(c)) * Math.sqrt(E.pace(this))); c.cul += n; c.culT += n; if (c.ai) return;
    this.note(this, ci, 'sight', `${first ? '最先发现了' : '你发现了'}${LANDMARKS[id].name}。文化 +${n}。`, at); this.tell(ci, 'sight', { id, at, n, first });
  }
  meet(a, b, at) {
    const d = D.dip(this, a, b); if (d.met) return; d.met = 1; for (const [p, q] of [[a, b], [b, a]]) { if (this.s.civs[p].ai) continue; const o = this.s.civs[q]; this.note(this, p, 'dip', o.ai ? `你遇见了${o.name}，领袖是${o.leader}。` : `你遇见了同桌玩家的文明：${o.name}。`, at); this.tell(p, 'meet', { civ: q, at }); }
  }
  arrive(g, a) {
    const t = g.s.tiles[a.at]; if (t.ruin && a.k !== 'settlers') { t.ruin = 0; g.mapVer++; const c = g.s.civs[a.civ]; if (!c.ai && !c.steward) g.desk(a.civ).inbox.push({ id: 'ruins', at: a.at }); else { c.gold += 30; c.sci += 12; } E.emit(g, 'ruin', { at: a.at }); }
    if (a.k === 'settlers' && a.at === a.goal) { const why = E.canSettle(g, a.at, a.civ); M.removeUnit(g, a); if (why) { g.s.civs[a.civ].charters++; g.note(g, a.civ, 'info', '开拓者掉头返回了。 ' + why, a.at); } else { const c = E.foundCity(g, a.civ, a.at); g.reveal(g, a.civ, a.at, 3); g.note(g, a.civ, 'found', `${c.name}建立了。`, a.at); } }
  }

  /* ---------- Player commands ---------- */
  research(id) { if (!E.techOpen(this.me, id)) return false; this.me.res = id; return true; }
  settle(ci, at) {
    const c = this.s.civs[ci], why = E.canSettle(this, at, ci); if (why) return { ok: false, why }; const cost = E.settleCost(this, ci), free = !c.ai && (this.s.sandbox.free || this.s.sandbox.rich);
    if (!free && !c.charters && c.gold < cost) return { ok: false, why: `需要 ${cost} 金币，或者一队开拓者。` }; 
    if (free && this.s.sandbox.free) { const x = E.foundCity(this, ci, at); this.reveal(this, ci, at, 3); return { ok: true, city: x }; }
    const from = E.citiesOf(this, ci).map(x => ({ x, d: this.grid.dist(x.at, at) })).sort((p, q) => p.d - q.d); 
    for (const { x } of from) { const u = { id: -1, civ: ci, k: 'settlers', at: x.at, co: [], mp: 0 }, p = M.pathFor(this, u, at); if (!p) continue; if (c.charters) c.charters--; else if (!free) c.gold -= cost; const a = M.newUnit(this, ci, 'settlers', x.at); a.goal = at; a.path = p; M.advance(this, a); return { ok: true, unit: a, turns: this.s.armies[a.id] ? M.turnsFor(this, a, a.path) : 0 }; }
    return { ok: false, why: '开拓者找不到路，可能需要先研究航海。' };
  }
  setFocus(city, f) { city.focus = f; if (city.q[0] && city.q[0].auto) city.q = []; this.stamp++; }
  setProject(city, p) { city.q = [{ ...p }]; this.stamp++; }
  queueProject(city, p) { if (city.q[0] && city.q[0].auto) city.q = []; city.q.push({ ...p }); }
  buy(city) { const p = E.currentProject(city), c = this.s.civs[city.civ]; if (!p || p.k === 'fair') return false; const k = E.buyCost(this, city, p); if (c.gold < k) return false; if (!E.canProject(this, city, p)) { city.q.shift(); return false; } c.gold -= k; city.ps = 0; city.q.shift(); E.completeProject(this, city, p); return true; }
  adopt(id) { const c = this.me; if (c.picks <= 0 || c.trad.includes(id)) return false; c.trad.push(id); c.picks--; E.dirty(this, this.pl); this.stamp++; E.emit(this, 'adopt', { id }); return true; }
  govern(id) { const c = this.me, G = GOV[id]; if (G.tech && !c.tech[G.tech]) return false; if (this.s.turn - c.govT < 6) return false; c.gov = id; c.govT = this.s.turn; E.dirty(this, this.pl); this.stamp++; E.emit(this, 'adopt', { id }); return true; }
  order(a, to) { if (a.at === to) { a.path = []; return { ok: true, steps: 0 }; } const p = M.pathFor(this, a, to); if (!p) return { ok: false, why: M.naval(a) ? '舰队只能走水路。' : '过不去。看看是不是有边界、山脉或海洋挡着。' }; a.path = p; a.auto = 0; a.fort = 0; const w = M.advance(this, a); this.stamp++; return { ok: true, steps: w.length, left: a.path.length }; }
  improve(i) { const t = this.s.tiles[i], k = E.bestImprovement(this, i, this.me), cost = this.improveCost(); if (!k || t.o !== this.pl || this.me.gold < cost) return false; this.me.gold -= cost; t.imp = k; if (k !== 'lumber' && k !== 'plantation') t.f = ''; this.mapVer++; this.stamp++; E.emit(this, 'improve', { at: i, imp: k, civ: this.pl }); return true; }
  gift(v) { return V.befriend(this, this.pl, v, V.giftCost(this)); }
  invite(v) { return !V.whyNotJoin(this, this.pl, v) && V.join(this, this.pl, v, V.joinCost(this)); }
  improveCost() { return Math.round((14 + E.eraOf(this.me) * 14) * Math.sqrt(E.pace(this))); }
  cost(t) { return E.techCost(this, t); }
  resolve(n) { const e = this.s.inbox.shift(); if (!e) return ''; const ch = cardOf(e).choices(this, e)[n]; const say = ch.f(); this.stamp++; if (this.routeDirty) { this.routeDirty = 0; E.updateRoutes(this); } return say; }
  tradNeed() { return E.tradCost(this, this.me); }

  /** Every tile that settlers from any of this people's cities could walk or sail to. */
  settleReach(ci) {
    const k = this.stamp + ':' + this.s.turn + ':' + ci; if (this._rk === k) return this._rv; const seen = new Set(), todo = [], u = { id: -1, civ: ci, k: 'settlers', at: 0, co: [], mp: 0 }; for (const c of E.citiesOf(this, ci)) { seen.add(c.at); todo.push(c.at); }
    while (todo.length) { const a = todo.pop(); for (let d = 0; d < 6; d++) { const b = this.grid.nb[a * 6 + d]; if (b < 0 || seen.has(b) || !(M.stepCost(this, u, a, b, d, false) < 1e6)) continue; seen.add(b); todo.push(b); } } this._rk = k; return (this._rv = seen);
  }
  /** Whether the player knows of at least one place where a city could stand. */
  anySite() { const T = this.s.tiles, p = this.pl, k = this.stamp + ':' + this.s.turn + ':' + p; if (this._sk !== k) { this._sk = k; this._sv = (R => T.some((t, i) => t.ex >> p & 1 && (this.s.sandbox.free || R.has(i)) && !E.canSettle(this, i, p)))(this.settleReach(p)); } return this._sv; }
  /** A newcomer may not notice that gold can found cities: true when it is plainly a good idea. */
  canGrow() { const c = this.me, p = this.pl, k = this.stamp + ':' + this.s.turn + ':' + p; if (this._gk !== k) { this._gk = k; const n = E.citiesOf(this, p).length; this._gv = this.s.turn > 5 && n > 0 && n < 5 && c.gold >= E.settleCost(this, p) * 1.25 && A.bestSite(this, p) >= 0; } return this._gv; }
  /** Decisions worth the player's attention, most important first. */
  pending() {
    const S = this.s, c = this.me, out = []; if (c.steward) return out; if (S.inbox.length) out.push({ k: 'event', x: '阅读来信' });
    if (!c.res && TECHS.some(t => E.techOpen(c, t.id))) out.push({ k: 'research', x: '选择科技' }); if (c.picks > 0 && c.trad.length < TRAD_MAX) out.push({ k: 'tradition', x: '选一项传统' });
    if (!E.armiesOf(this, this.pl).some(a => a.k === 'settlers')) { const wait = S.turn - (c.waitSettle || -99); if (c.charters > 0) { if (wait >= 5 && this.anySite()) out.push({ k: 'settle', x: '安置开拓者' }); } else if (wait >= 12 && this.canGrow()) out.push({ k: 'settle', soft: 1, x: '可以建新城了' }); }
    for (const a of E.armiesOf(this, this.pl)) { if (a.k === 'explorer' && !a.auto && !a.path.length && a.mp > 0.5 && !a.done) out.push({ k: 'unit', id: a.id, x: '派出探险者' }); else if (a.k === 'army' && !a.fort && !a.path.length && a.mp > 0.5 && !a.atk) out.push({ k: 'unit', id: a.id, x: '军队待命' }); } return out;
  }

  /* ---------- Turn ---------- */
  endTurn() {
    const S = this.s, n = S.civs.length; this.stamp++; this.busy = this.humans.length > 1;
    for (let i = 0; i < n; i++) { const c = S.civs[i]; if (!c.alive) continue; if (!c.ai) { this.playerAuto(i); if (c.steward) A.aiTurn(this, i); else if (c.spend) A.councilSpend(this, i); } else A.aiTurn(this, i); }
    if (S.turn % 5 === 0 || this.routeDirty) { this.routeDirty = 0; E.updateRoutes(this); }
    for (let i = 0; i < n; i++) if (S.civs[i].alive) this.civTurn(i);
    D.dipTurn(this); S.turn++; this.stamp++;
    for (const a of E.armyList(this)) { M.heal(this, a); a.mp = M.maxMp(this, a); }
    for (const p of this.humans) this.as(p, () => { St.storyTurn(this); dueLetters(this); if (!this.me.steward) drawEvent(this); else S.inbox = S.inbox.filter(e => { const l = cardOf(e).choices(this, e); (l.find(x => x.ok !== false) || l[0]).f(); return false; }); });
    this.victoryCheck(); this.busy = false; E.emit(this, 'turn', { turn: S.turn });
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
    const need = E.tradCost(this, c); if (c.cul >= need) { c.cul -= need; c.picks++; if (!c.ai) { this.note(this, ci, 'culture', '你的人民准备好接受一项新传统了。'); this.tell(ci, 'pick'); } }
    if (this.s.turn % 2 === 0 || c.hist.length < 2) c.hist.push(E.score(this, ci));
  }
  learn(ci, id) {
    const c = this.s.civs[ci], before = E.eraOf(c); c.tech[id] = 1; E.dirty(this, ci); this.stamp++; if (id === 'engineering' || id === 'railways') c.roadsDirty = 1;
    if (id === 'cartography') { const T = this.s.tiles; for (let i = 0; i < T.length; i++) if (T[i].t === 'coast' && this.grid.ring(i, 2).some(j => T[j].ex >> ci & 1)) this.reveal(this, ci, i, 1); } if (!c.ai) { this.note(this, ci, 'tech', `研究完成：${TECH[id].name}。${TECH[id].world}`); this.tell(ci, 'tech', { id }); }
    const now = E.eraOf(c); if (now > before) { if (c.ai) E.emit(this, 'era', { civ: ci, era: now }); else { this.tell(ci, 'era', { civ: ci, era: now }); this.note(this, ci, 'era', `你的文明进入了${ERAS[now]}。`); this.as(ci, () => St.newAge(this)); } }
  }

  /* ---------- Victory: always optional, never the end ---------- */
  progress(ci) {
    const S = this.s, c = S.civs[ci], G = VICTORY_GOALS, k = E.pace(this) < 0.7 ? 0.62 : E.pace(this) < 1 ? 0.8 : 1, others = S.civs.map((o, i) => i).filter(i => i !== ci && S.civs[i].alive), met = others.filter(i => D.dip(this, ci, i).met), fr = met.filter(i => { const d = D.dip(this, ci, i); return !d.war && (d.friend || d.ally); });
    const caps = E.cityList(this).filter(x => x.orig >= 0), mine = caps.filter(x => x.civ === ci).length, needCap = Math.max(2, Math.ceil(S.civs.length * 2 / 3)), sci = TECHS.filter(t => c.tech[t.id]).length / TECHS.length, pop = E.totalPop(this, ci), popG = Math.round(G.pop * (k < 0.7 ? 0.8 : 1)), gG = Math.round(G.gold * k), cG = Math.round(G.culture * k);
    return {
      science: { v: c.wonders.includes('voyage') ? 1 : Math.min(0.95, sci * 0.85), x: c.tech.spaceflight ? '建造“星际远航”' : `已掌握 ${TECHS.filter(t => c.tech[t.id]).length} / ${TECHS.length} 项科技` },
      economy: { v: Math.min(1, c.goldT / gG), x: `累计赚得 ${Math.round(c.goldT)} / ${gG} 金币` }, culture: { v: Math.min(c.culT / cG, 1) * 0.7 + Math.min(1, c.wonders.length / G.wonders) * 0.3, x: `累计 ${Math.round(c.culT)} / ${cG} 文化，${Math.min(c.wonders.length, G.wonders)} / ${G.wonders} 座奇观` },
      diplomacy: { v: others.length < 2 || met.length < Math.min(2, others.length) ? 0 : (fr.length / met.length) * 0.6 + Math.min(1, c.friendT / G.friendTurns) * 0.4, x: met.length < Math.min(2, others.length) ? '至少认识两个文明' : `${met.length} 个已知文明中有 ${fr.length} 个朋友 · ${Math.min(c.friendT, 10)} / 10 回合`, all: met.length >= Math.min(2, others.length) && others.length >= 1 && fr.length === met.length },
      military: { v: Math.min(1, mine / needCap), x: `${mine} / ${needCap} 座原始首都` }, growth: { v: Math.min(1, pop / popG), x: `${pop} / ${popG} 人口` },
    };
  }
  victoryCheck() {
    const S = this.s; S.civs.forEach((c, i) => { if (!c.alive || (c.ai && S.turn % 4)) return; const pr = this.progress(i); c.friendT = pr.diplomacy.all ? c.friendT + (c.ai ? 4 : 1) : Math.max(0, c.friendT - 1); if (S.mode === 'sandbox') return;
      for (const v of VICTORIES) if (pr[v.id].v >= 1 && !S.vict[v.id]) { if (c.ai && (S.diff === 'relaxed' || v.id === 'diplomacy')) continue; S.vict[v.id] = { civ: i, turn: S.turn }; for (const p of this.humans) if (i === p) { this.tell(p, 'victory', { id: v.id }); this.note(this, p, 'victory', `胜利：${v.name}。`); } else this.note(this, p, 'info', `${c.name}达成了“${v.name}”。你的故事仍在继续。`); } });
    if (MODES[S.mode].turns && S.turn === MODES[S.mode].turns && !S.done) { S.done = 1; const r = this.ranking(); for (const p of this.humans) this.tell(p, 'chronicle', { rank: r.findIndex(x => x.i === p) + 1 }); }
  }
  ranking() { return this.s.civs.map((c, i) => ({ i, c, score: c.alive ? E.score(this, i) : 0 })).sort((a, b) => b.score - a.score); }

  /** A phrase describing what this people has become, drawn from what they actually did. */
  identity(ci = this.pl) {
    const c = this.s.civs[ci], cs = E.citiesOf(this, ci), y = E.empireYield(this, ci).y, n = cs.length; if (!n) return '无家可归的人民'; const tot = y[1] + y[2] + y[3] * 1.1 + y[4] * 1.2 || 1, K = { ind: ['ind', 'ind', 0.26], com: ['com', 'com', 0.42], sci: ['sci', 'sci', 0.2], cul: ['cul', 'cul', 0.25] }, amt = { ind: y[1], com: y[2], sci: y[3], cul: y[4] }, sh = Object.fromEntries(Object.entries(K).map(([k, [f, t, typ]]) => [k, amt[k] / tot / typ + 0.6 * cs.filter(x => x.focus === f).length / n + 0.16 * c.trad.filter(q => TRAD[q].kind === t).length + (k === 'cul' ? c.wonders.length * 0.09 : 0) + ({ league: 'com', republic: 'sci', temple: 'cul', union: 'ind' }[c.gov] === k ? 0.25 : 0)])), top = Object.entries(sh).sort((a, b) => b[1] - a[1])[0][0];
    const sea = cs.filter(x => x.b.port).length / n > 0.45, hills = this.s.tiles.filter(t => t.o === ci && t.e === 2).length > n * 2, war = c.stat.captured > 0 || c.stat.won > 5, pals = this.s.civs.filter((o, i) => i !== ci && D.dip(this, ci, i).ally).length;
    const adj = war ? '征服四方' : pals >= 2 ? '广受爱戴' : sea ? '航海' : hills ? '山地' : n >= 7 ? '疆域辽阔' : n <= 2 && this.s.turn > 40 ? '小而耀眼' : c.trad.includes('woods') ? '林居' : c.stat.battles === 0 ? '热爱和平' : '坚定不移';
    const noun = { ind: ['建造者部族', '工匠行会', '制造者之国', '工业强国'], com: ['商人营地', '商业王国', '贸易帝国', '商业巨头'], sci: ['观星者部族', '学者王国', '发明家之国', '科学共和国'], cul: ['说书人部落', '诗人王国', '艺术家之国', '文化乐土'] }[top][E.eraOf(c)]; return `${adj}的${noun}`;
  }
  save() { return JSON.stringify(this.s, (k, v) => (k === '_y' || k === '_t' ? undefined : v)); }
  static load(text) { const s = typeof text === 'string' ? JSON.parse(text) : text; if (!s || s.v !== 1 || !s.tiles || s.tiles.length !== s.W * s.H) throw new Error('这不是 Mini Civilization 的存档。'); return new Game(s); }
}
export { E as Eco, M as Mil, D as Dip, A as Ai, V as Vil, St as Story, cardOf, TRAD, RULES, DIFFICULTY, FOCI, BLD };
