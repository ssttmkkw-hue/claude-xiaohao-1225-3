// Opens every event card and letter at several stages of a game and tries every choice, then plays on for a few turns.
// Also checks that saving, loading and playing on gives exactly the same world as playing on without saving.
import { Game, Eco, Dip } from '../src/core/game.js';
import { EVENTS, LETTERS, cardOf } from '../src/core/events.js';
import { STORY, FOLK, AIMS, TALES } from '../src/core/story.js';
let bad = 0, tried = 0; const seen = new Set(), fail = (w, e) => { bad++; console.log('FAIL', w, (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); };
const sane = g => { for (const c of g.s.civs) for (const k of ['gold', 'sci', 'cul']) if (!Number.isFinite(c[k])) throw Error(`${c.name} ${k} is ${c[k]}`); for (const c of Eco.cityList(g)) if (!(c.pop >= 1) || !Number.isFinite(c.fs) || !Number.isFinite(c.ps)) throw Error('bad city ' + c.name); };
for (const [turns, seed] of [[6, 'a'], [24, 'b'], [48, 'c'], [80, 'd']]) {
  const g0 = Game.create({ mode: 'quick', world: 'continents', diff: 'balanced', seed, name: 'Test', rivals: 4 }); g0.me.steward = 1; for (let i = 0; i < turns; i++) { g0.endTurn(); g0.out.length = 0; } g0.me.steward = 0; g0.s.inbox.length = 0;
  const base = g0.save(), fresh = () => Game.load(base), g = fresh(), list = [];
  for (const id in EVENTS) { const d = EVENTS[id].when(g); if (d) list.push({ id, ...d }); }
  const met = g.s.civs.map((c, i) => i).filter(i => i && g.s.civs[i].alive && Dip.dip(g, 0, i).met), mine = Eco.citiesOf(g, 0)[0], land = g.s.tiles.findIndex(t => t.ex & 1 && t.t === 'grass');
  list.push({ id: 'ruins', at: land }); for (const v of g.s.villages) v.met = 1; const fv = g.s.villages.findIndex(v => v.join < 0); if (fv >= 0) for (const id of ['metvillage', 'village', 'dryspring', 'longnight']) list.push({ id, v: fv, at: g.s.villages[fv].at }); for (const id of ['tree', 'inventor', 'found', 'cometback', 'famous', 'woodgift', 'oldwood', 'child', 'blossom', 'heat', 'harvestmoon', 'frostfair', 'snowedin']) list.push({ id, city: mine.id }); if (met.length) { for (const ask of ['trade', 'friend', 'borders', 'ally']) list.push({ id: 'proposal', from: met[0], what: ask }); list.push({ id: 'peaceOffer', from: met[0], gold: 0 }, { id: 'peaceOffer', from: met[0], gold: 20 }, { id: 'warned', from: met[0] }, { id: 'captured', city: mine.id, from: met[0] }); if (met[1]) list.push({ id: 'allyCall', from: met[0], foe: met[1], against: met[1], target: met[1] }); }
  for (const k in FOLK) FOLK[k].forEach((_, v) => list.push({ id: 'person', k, v, who: 'Test Person', city: mine.id })); const ids = Object.keys(AIMS); for (let i = 0; i < ids.length; i += 3) list.push({ id: 'aim', era: i % 4, l: ids.slice(i, i + 3).map(id => [id, AIMS[id].up(AIMS[id].v(g, {}), i % 4, g)]) });
  for (const e of list) {
    let n = 1; for (let k = 0; k < n; k++) try {
      const q = fresh(), card = cardOf(e); q.s.inbox.push({ ...e }); const title = typeof card.title === 'function' ? card.title(q, e) : card.title, text = card.text(q, e), ch = card.choices(q, e); n = ch.length; if (!title || !text || /undefined|NaN|\[object/.test(title + text + ch.map(c => c.l + (c.d || '')).join())) throw Error('bad wording: ' + title + ' / ' + text + ' / ' + ch.map(c => c.l + ' ' + c.d).join(' ; ')); if (n < 1 || n > 3) throw Error(n + ' choices'); if (ch.every(c => c.ok === false)) throw Error('no choice is possible');
      if (ch[k].ok === false) continue; const say = q.resolve(k); if (/undefined|NaN/.test(String(say))) throw Error('bad outcome: ' + say); sane(q); q.me.steward = 1; for (let i = 0; i < 3; i++) q.endTurn(); sane(q); tried++; seen.add(e.id);
    } catch (err) { fail(`${e.id} choice ${k} turn ${turns}`, err); }
  }
  const a = fresh(), b = Game.load(fresh().save()); a.me.steward = b.me.steward = 1; for (let i = 0; i < 8; i++) { a.endTurn(); b.endTurn(); if (i === 3) { const c = Game.load(b.save()); b.s = c.s; } } if (a.save() !== b.save()) { const x = a.save(), y = b.save(); let i = 0; while (x[i] === y[i]) i++; fail('save and load at turn ' + turns, `differs near ${x.slice(Math.max(0, i - 60), i + 30)}`); }
}
// Every tale can be opened, read and finished: each part is granted in turn until the last page
for (const T of TALES) try {
  const g = Game.create({ ...T.cfg, tale: T.id, seed: 'tale', name: 'Test' }); let parts = 0; for (let i = 0; i < 60 && !g.s.tale.over; i++) { g.endTurn(); for (let k = 0; k < 9 && g.s.inbox.length; k++) { const e = g.s.inbox[0], card = cardOf(e), ch = card.choices(g, e), text = card.title(g, e) + card.text(g, e) + (card.over ? card.over(g, e) : '') + ch.map(c => c.l + c.d).join(); if (/undefined|NaN|\[object/.test(text)) throw Error('bad wording: ' + text); if (e.id === 'chapter') parts++; g.resolve(Math.max(0, ch.findIndex(c => c.ok !== false))); seen.add(e.id); } const a = g.me.aim; if (a) { a.goal = 0; } sane(g); }
  if (!g.s.tale.over || parts !== T.ch.length + 1) throw Error(`ended after ${parts} parts`); if (T.id === 'winter' && (g.s.winter || Eco.season(g).id !== 'spring' && g.s.turn < 12)) throw Error('spring never came'); if (Eco.techCount(g.me) < (T.cfg.era ? 20 : 0)) throw Error('wrong start');
} catch (err) { fail('tale ' + T.id, err); }
const never = [...Object.keys(EVENTS), ...Object.keys(LETTERS), ...Object.keys(STORY)].filter(i => !seen.has(i)); console.log(`${tried} choices tried on ${seen.size} cards${never.length ? '; not reached: ' + never.join(', ') : ''}`); console.log(bad ? bad + ' FAILED' : 'all events passed'); process.exit(bad ? 1 : 0);
