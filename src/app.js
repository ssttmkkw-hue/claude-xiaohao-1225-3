// The conductor: owns the current game, turns input into commands, and keeps world, interface and sound in step.
import { Game, Eco, Mil, Dip } from './core/game.js';
import { Heap } from './core/util.js';
import { View } from './render/view.js';
import { Hud } from './ui/hud.js';
import { Title } from './ui/title.js';
import { installInput } from './input.js';

const KEY = 'minicivilization.';
export const store = { get(k) { try { return localStorage.getItem(KEY + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(KEY + k, v); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(KEY + k); } catch { /* storage may be unavailable */ } } };

export class App {
  constructor(o) {
    Object.assign(this, o); this.sel = null; this.mode = null; this.auto = 0; this.autoT = 0; this.reach = null; this.menu = true; this.settings = { quality: 'auto', cycle: 'cycle', season: 'turning', weather: true, music: 0.55, ambience: 0.6, effects: 0.7, lens: true, grid: false, tips: true, focusBattles: true, ...JSON.parse(store.get('settings') || '{}') };
    this.hud = new Hud(this); this.title = new Title(this); installInput(this); this.apply();
  }
  get me() { return this.g.me; }
  saveSettings() { store.set('settings', JSON.stringify(this.settings)); this.apply(); }
  apply() { const s = this.settings; this.stage.cycle = this.menu ? 'golden' : s.cycle; this.stage.lens = s.lens; this.stage.yearFix = this.menu ? 'summer' : s.season; this.stage.weather = s.weather; this.U.uHex.value = s.grid ? 0.42 : 0.1; if (s.quality !== 'auto' && s.quality !== this.stage.qn) this.stage.setQuality(s.quality); this.audio.volumes(s.music, s.ambience, s.effects); }

  /* ---------------- Games ---------------- */
  /** `again`: the same world seen by the next player at the table, so the camera goes back to where they left it. */
  mount(g, attract, again) {
    if (this.view) this.view.dispose(); this.g = g; this.menu = !!attract; this.sel = null; this.mode = null; this.reach = null; this.auto = 0; this.view = new View(this.stage, this.models, g); this.view.life.sound = (k, e) => this.audio.cue(k, e); this.view.life.done = e => this.battleDone(e); g.out.length = 0;
    const c = Eco.capitalOf(g, g.pl), at = c ? c.at : 0, G = g.grid; Object.assign(this.stage.goal, { x: G.x[at], z: G.z[at], d: attract ? 15 : 9.5, yaw: attract ? 0 : this.stage.openYaw(G.x[at], G.z[at], 9.5) }, again); this.stage.jump = 1; Object.assign(this.stage.v, this.stage.goal, attract || again ? {} : { d: 30 }); this.apply(); if (!again) this.cams = {}; if (!attract) { this.stage.tod = again ? this.stage.tod : this.settings.cycle === 'cycle' ? 0.36 : this.stage.tod; this.hud.start(); } document.body.classList.toggle('menu', !!attract);
  }
  newGame(cfg) { const g = Game.create(cfg); this.mount(g); if (g.humans.length > 1) this.changeSeats(); this.autosave(); this.audio.cue('begin'); }
  load(text) { const g = Game.load(text); this.mount(g); if (g.humans.length > 1) this.changeSeats(); }
  /* ---------------- Several players at one screen ---------------- */
  /** Draw the curtain. Nothing of the next player's world is shown until they say they are ready. */
  changeSeats() { this.waiting = true; this.sel = null; this.mode = null; this.view.highlight(null); this.hud.closeModal(); this.hud.panel = null; this.hud.arg = null; this.hud.curtain(true); }
  seated() {
    if (!this.waiting) return; const g = this.g; this.waiting = false; this.mount(g, false, this.cams[g.pl] || {}); g.readNews(); this.drain(); this.hud.curtain(false); this.refresh(); this.autosave(); this.audio.cue('turn'); const q = g.pending()[0]; if (q && q.k === 'event' && this.hud.modal.dataset.k !== 'win') this.attend(q);
  }
  autosave() { if (this.g && !this.menu) store.set('auto', this.pack()); }
  pack() { const g = this.g; return JSON.stringify({ name: g.humans.map(i => g.s.civs[i].name).join('、'), turn: g.s.turn, era: Eco.eraOf(g.me), color: g.me.color, color2: g.me.color2, emblem: g.me.emblem, when: Date.now(), data: g.save() }); }
  toTitle() { this.autosave(); this.waiting = false; this.hud.curtain(false); this.auto = 0; this.title.open(); }

  /* ---------------- Commands ---------------- */
  /** Run a command, then play out everything it caused. */
  act(fn) { const r = fn(this.g); this.drain(); this.refresh(); return r; }
  drain() {
    const g = this.g, out = g.out.splice(0); for (const e of out) { this.view.event(e); this.hud.event(e); if (e.t === 'battle' && !this.menu) { const mine = e.civ === g.pl || e.dciv === g.pl; if (mine && this.settings.focusBattles) { const i = e.at, v = this.stage.v; if (Math.hypot(g.grid.x[i] - v.x, g.grid.z[i] - v.z) > v.d * 0.4 || v.d > 14) this.stage.look(g.grid.x[i], g.grid.z[i], Math.min(9, v.d)); } } } this.view.sync();
  }
  refresh() { if (this.sel && this.sel.k === 'army' && !this.g.s.armies[this.sel.id]) { const was = this.sel.at, a = Mil.armyAt(this.g, was, x => x.civ === this.g.pl && x.k === 'army'); this.sel = a ? { k: 'army', id: a.id } : null; } if (this.sel && this.sel.k === 'city' && !this.g.s.cities[this.sel.id]) this.sel = null; this.marks(); this.hud.refresh(); }
  battleDone(e) { if (this.menu) return; this.hud.battleDone(e); this.refresh(); }

  endTurn(force) {
    if (this.waiting) return this.seated(); if (this.menu || this.view.life.active) return; const g = this.g, n = force ? null : this.nextUp(); if (n) return this.attend(n); this.view.life.hurry();
    if (g.humans.length > 1) { const { x, z, d, yaw } = this.stage.goal; this.cams[g.pl] = { x, z, d, yaw }; g.pass(); g.out.length = 0; this.changeSeats(); this.autosave(); return; }
    this.audio.cue('turn'); this.hud.closeModal(); g.endTurn(); this.drain(); this.autosave(); if (this.sel && this.sel.k !== 'city') { const a = this.sel.k === 'army' && g.s.armies[this.sel.id]; if (!a || !(a.mp > 0) || a.path.length) this.sel = null; } this.refresh(); this.hud.turn(); const q = g.pending()[0]; if (q && q.k === 'event' && this.hud.modal.dataset.k !== 'win') this.attend(q);
  }
  /** The decision to show next. One that is already open in front of the player steps back in the queue. */
  nextUp() { const p = this.g.pending(), here = x => x.k === 'unit' && this.sel && this.sel.k === 'army' && this.sel.id === x.id; return p.find(x => !here(x)) || null; }
  /** Take the player to a decision that needs them. */
  attend(p) {
    const g = this.g, hud = this.hud; if (p.k === 'event') return hud.showEvent(); if (p.k === 'research') return hud.open('tech'); if (p.k === 'tradition') return hud.open('culture'); if (p.k === 'settle') return this.startSettle(); if (p.k === 'unit') { const a = g.s.armies[p.id]; if (a) { this.select({ k: 'army', id: a.id }); this.focus(a.at); } }
  }
  focus(i, d) { const G = this.g.grid; if (i >= 0) this.stage.look(G.x[i], G.z[i], d || Math.min(this.stage.goal.d, 13)); }

  /* ---------------- Selection ---------------- */
  select(s) { this.mode = null; this.sel = s; if (s && s.k === 'army' && this.g.s.armies[s.id]) s.at = this.g.s.armies[s.id].at; this.hover = -1; this.marks(); this.hud.refresh(); if (s) this.audio.cue('select'); }
  cancel() { if (this.mode) { this.mode = null; this.site = null; this.marks(); this.hud.refresh(); return true; } if (this.hud.closeTop()) return true; if (this.sel) { this.select(null); return true; } return false; }
  reachable(a) {
    const g = this.g, R = new Map(), h = new Heap(), best = new Map([[a.at, 0]]); if (a.civ !== g.pl || a.atk) return R; h.push(0, a.at); while (h.size) { const i = h.pop(), c = best.get(i); if (c >= a.mp - 0.01) continue; for (let d = 0; d < 6; d++) { const j = g.grid.nb[i * 6 + d]; if (j < 0) continue; if (a.k === 'army') { const e = Mil.enemyAt(g, g.pl, j); if (e && g.s.tiles[j].ex >> g.pl & 1) { if (Mil.stepCost(g, a, i, j, d, true) < 1e6) R.set(j, 2); continue; } } const k = Mil.stepCost(g, a, i, j, d, false), o = Mil.armyAt(g, j, x => x.k === 'army' && x.id !== a.id); if (k > 1e6) continue; const n = c + k; if (best.has(j) && best.get(j) <= n) continue; best.set(j, n); if (!(o && a.k === 'army') || (o.civ === g.pl && o.co.length + a.co.length <= 4 && Mil.naval(o) === Mil.naval(a))) R.set(j, 1); h.push(n, j); } } R.delete(a.at); return R;
  }
  marks() {
    const g = this.g, M = new Map(); this.reach = null; if (this.menu) return this.view.highlight(null); if (this.mode === 'settle') { const S = this.sites; for (const i of S.ok) M.set(i, 4); for (const i of S.best) M.set(i, 3); if (this.site >= 0 && this.site !== null) M.set(this.site, 3); }
    else if (this.sel) { if (this.sel.k === 'army') { const a = g.s.armies[this.sel.id]; if (a) { if (a.civ === g.pl) { this.reach = this.reachable(a); for (const [i, c] of this.reach) M.set(i, c); for (const i of a.path) M.set(i, 5); if (this.hoverPath) for (const i of this.hoverPath) M.set(i, M.get(i) === 2 ? 2 : 5); } M.set(a.at, 3); } } else if (this.sel.k === 'tile') M.set(this.sel.i, 3); else if (this.sel.k === 'city') { const c = g.s.cities[this.sel.id]; if (c && c.civ === g.pl && this.hud.showWork) for (const i of Eco.cityYield(g, c).worked) M.set(i, 5); } } this.view.highlight(M.size ? M : null);
  }
  startSettle() {
    const g = this.g, T = g.s.tiles, ok = [], sc = [], R = g.settleReach(g.pl); for (let i = 0; i < T.length; i++) if (T[i].ex >> g.pl & 1 && (g.s.sandbox.free || R.has(i)) && !Eco.canSettle(g, i, g.pl)) { const near = Eco.citiesOf(g, g.pl).some(c => g.grid.dist(c.at, i) <= 10); if (!near && !g.s.sandbox.free) continue; ok.push(i); sc.push([Eco.siteScore(g, i, g.pl) - 0.55 * Math.min(...Eco.citiesOf(g, g.pl).map(c => g.grid.dist(c.at, i)), 20), i]); }
    sc.sort((a, b) => b[0] - a[0]); const best = []; for (const [, i] of sc) { if (best.length >= 3) break; if (best.every(j => g.grid.dist(i, j) > 3)) best.push(i); } this.sites = { ok, best }; this.sel = null; this.mode = 'settle'; this.site = null; this.hud.close(); if (best.length) { this.focus(best[0], 12); this.site = best[0]; } this.marks(); this.hud.refresh();
  }

  /* ---------------- World clicks ---------------- */
  hoverAt(i) {
    if (i === this.hover) return; this.hover = i; const g = this.g, U = this.U.uHover.value; if (i < 0 || this.menu) U.set(-1, -1); else U.set(i % g.s.W, Math.floor(i / g.s.W)); this.hoverPath = null; let info = null;
    if (i >= 0 && this.sel && this.sel.k === 'army') { const a = g.s.armies[this.sel.id]; if (a && a.civ === g.pl && i !== a.at) { const e = a.k === 'army' && g.s.tiles[i].ex >> g.pl & 1 && Mil.enemyAt(g, g.pl, i); if (e && this.reach && this.reach.get(i) === 2) info = { attack: i }; else { const p = Mil.pathFor(g, a, i); if (p) { this.hoverPath = p; info = { turns: this.reach && this.reach.has(i) ? 1 : Mil.turnsFor(g, a, p) }; } else info = { no: 1 }; } } this.marks(); } this.hud.hover(i, info);
  }
  tap(i, alt) {
    if (this.menu || this.waiting || i < 0) return; const g = this.g, t = g.s.tiles[i], seen = t.ex >> g.pl & 1; if (this.mode === 'settle') { const why = Eco.canSettle(g, i, g.pl); if (!seen) return this.hud.toast({ k: 'info', x: '那里还没有人探明过。' }); if (why) return this.hud.toast({ k: 'info', x: why }); this.site = i; this.marks(); this.hud.refresh(); this.audio.cue('select'); return; }
    const own = Object.values(g.s.armies).filter(a => a.at === i && a.civ === g.pl), cur = this.sel && this.sel.k === 'army' && g.s.armies[this.sel.id];
    if (cur && cur.civ === g.pl && cur.at !== i) { const e = cur.k === 'army' && seen && Mil.enemyAt(g, g.pl, i); if (e) return this.hud.askBattle(cur, i, e); const mate = own.find(a => a.k === 'army' && cur.k === 'army' && a.co.length + cur.co.length <= 4 && Mil.naval(a) === Mil.naval(cur)); const c = seen && Mil.cityAt(g, i); if ((alt || !own.length || mate) && !(c && c.civ !== g.pl)) { if (!alt && !this.reach.has(i) && c && c.civ === g.pl) return this.select({ k: 'city', id: c.id }); return this.order(cur, i); } }
    if (alt) return this.cancel(); if (!seen) return this.select({ k: 'tile', i });
    const c = t.c >= 0 && g.s.cities[t.c] && (g.s.cities[t.c].at === i || t.u >= 0) ? g.s.cities[t.c] : null, opts = [...own.map(a => ({ k: 'army', id: a.id })), ...Object.values(g.s.armies).filter(a => a.at === i && a.civ !== g.pl).map(a => ({ k: 'army', id: a.id })), ...(c ? [{ k: 'city', id: c.id }] : []), { k: 'tile', i }]; const ix = this.sel ? opts.findIndex(o => o.k === this.sel.k && o.id === this.sel.id && o.i === this.sel.i) : -1; const city = opts.findIndex(o => o.k === 'city'); this.select(opts[ix < 0 ? (city >= 0 ? city : 0) : (ix + 1) % opts.length]);
  }
  order(a, to) { const at = to; const r = this.act(g => g.order(a, to)); if (!r.ok) { this.hud.toast({ k: 'info', x: r.why }); return; } this.audio.cue('move'); if (this.sel) this.sel.at = this.g.s.armies[a.id] ? this.g.s.armies[a.id].at : at; const b = this.g.s.armies[a.id]; if (b && !(b.mp > 0.01) && b.k !== 'explorer') { /* stay selected so the player can see where it stands */ } this.hover = -1; this.hoverPath = null; this.refresh(); }
  attack(a, i) { const adj = this.g.grid.dist(a.at, i) === 1; if (adj) this.act(g => Mil.battle(g, a, i)); else this.act(g => g.order(a, i)); }

  /* ---------------- Frame ---------------- */
  frame(dt) {
    if (this.waiting) return; // nothing to see behind the curtain
    if (this.view) { this.view.update(dt); if (this.menu) { this.stage.goal.yaw += dt * 0.025; } this.stage.render(dt); this.hud.frame(dt); this.audio.listen(this.view, dt);
      if (this.auto && !this.menu && !this.view.life.active && !document.hidden) { this.autoT += dt; if (this.autoT > [0, 4, 2, 0.9][this.auto]) { this.autoT = 0; const p = this.g.pending().filter(q => q.k !== 'unit' && !q.soft); if (p.length) { this.setAuto(0); this.attend(p[0]); } else this.endTurn(true); } } }
  }
  setAuto(n) { this.auto = n; this.autoT = 0; this.hud.refresh(); }
}
