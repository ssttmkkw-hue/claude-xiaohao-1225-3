// Relationships between peoples. Every opinion is a visible sum of reasons.
import { clamp } from './util.js';
import { citiesOf, civFx, emit, score } from './economy.js';
import { militaryPower } from './military.js';

export const mood = v => (v < -40 ? 'Hostile' : v < -8 ? 'Wary' : v < 18 ? 'Neutral' : v < 45 ? 'Friendly' : 'Devoted');
export function initDip(n) { const d = {}; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) d[a + '_' + b] = { met: 0, war: 0, since: 0, trade: 0, borders: 0, ally: 0, friend: 0, truce: 0, ws: 0, ask: 0 }; return d; }
export const dip = (g, a, b) => g.s.dip[a < b ? a + '_' + b : b + '_' + a];

export function borderContact(g, a, b) { let n = 0; const T = g.s.tiles; for (let i = 0; i < T.length; i++) if (T[i].o === a) for (let d = 0; d < 6; d++) { const j = g.grid.nb[i * 6 + d]; if (j >= 0 && T[j].o === b) { n++; break; } } return n; }

/** Reasons why `ai` feels as they do about `other`. */
export function reasons(g, ai, other) {
  const S = g.s, A = S.civs[ai], O = S.civs[other], d = dip(g, ai, other), out = [], add = (t, v) => { v = Math.round(v); if (v) out.push({ t, v }); };
  add(`${A.trait || 'Their'} temperament`, (A.base || 0) + (O.ai ? 0 : S.diff === 'relaxed' ? 14 : S.diff === 'strategic' ? -6 : 2));
  if (d.friend) add('Declared friendship', 10); if (d.trade) add('Trade agreement', 12 + (A.id === 'vellmar' ? 8 : 0)); if (d.borders) add('Open borders', 5); if (d.ally) add('Sworn alliance', 22); if (d.war) add('At war', -60);
  const m = A.mem[other] || {}; add('Gifts and kindness', m.good || 0); add('Old grievances', -(m.bad || 0));
  if (!d.war) { for (let k = 0; k < S.civs.length; k++) if (k !== ai && k !== other && S.civs[k].alive && dip(g, ai, k).war && dip(g, other, k).war) { add(`Common enemy: ${S.civs[k].name}`, 15); break; } }
  const contact = g.contact[ai + '_' + other] || 0; if (contact && !d.ally) add('Crowded borders', -Math.min(15, contact * 0.9) * (A.id === 'highfold' ? 1.7 : A.id === 'korrund' ? 1.2 : 0.8));
  if (A.gov === O.gov && A.gov !== 'council') add('Same form of government', 6); add('Your reputation', civFx(g, other).rel || 0);
  if (A.id === 'korrund') add('Your military strength', militaryPower(g, other) > militaryPower(g, ai) ? 12 : -6); if (A.id === 'sunmere') add('Your standing in the world', score(g, other) > score(g, ai) ? 8 : -4);
  if (A.id === 'ilmara') add('Your love of learning', Object.keys(O.tech).length >= Object.keys(A.tech).length ? 8 : 0); return out;
}
export const opinion = (g, ai, other) => { const c = g.s.civs[ai]; if (c.op[other] === undefined) c.op[other] = clamp(reasons(g, ai, other).reduce((s, r) => s + r.v, 0), -100, 100); return c.op[other]; };
export function remember(g, ai, other, good, bad = 0) { const m = (g.s.civs[ai].mem[other] ||= { good: 0, bad: 0 }); m.good = clamp((m.good || 0) + good, 0, 45); m.bad = clamp((m.bad || 0) + bad, 0, 70); g.s.civs[ai].op[other] = clamp(opinion(g, ai, other) + good - bad, -100, 100); }

export function declareWar(g, a, b, silent) {
  const d = dip(g, a, b), S = g.s; if (d.war) return; const broke = d.ally || d.friend; Object.assign(d, { war: 1, since: S.turn, trade: 0, borders: 0, ally: 0, friend: 0, ws: 0, met: 1 });
  remember(g, b, a, 0, 25 + (broke ? 25 : 0)); S.civs.forEach((c, i) => { if (i !== a && i !== b && c.alive && dip(g, i, b).friend) remember(g, i, a, 0, 12); });
  // units caught inside closed borders are shown home by the movement rules
  emit(g, 'war', { a, b }); g.note(g, S.player, 'war', `${S.civs[a].name} has declared war on ${S.civs[b].name}.`, (citiesOf(g, b)[0] || {}).at);
  if (silent) return; S.civs.forEach((c, i) => { if (i === a || i === b || !c.alive || !dip(g, i, b).ally || dip(g, i, a).war) return; if (c.ai) { if (g.rnd() < 0.75 && !dip(g, i, a).ally) declareWar(g, i, a, true); else remember(g, b, i, 0, 8); } else S.inbox.push({ id: 'allyCall', from: b, foe: a }); });
  g.routeDirty = 1;
}
export function peace(g, a, b, truce = 12) { const d = dip(g, a, b); if (!d.war) return; d.war = 0; d.truce = g.s.turn + truce; d.ws = 0; emit(g, 'peace', { a, b }); if (a === g.s.player || b === g.s.player || (dip(g, g.s.player, a).met && dip(g, g.s.player, b).met)) g.note(g, g.s.player, 'dip', `${g.s.civs[a].name} and ${g.s.civs[b].name} have made peace.`); }

/** Actions the player can take. `ok` tells the interface how the other side would answer, so proposals are never a gamble. */
export function actions(g, me, ai) {
  const d = dip(g, me, ai), S = g.s, A = S.civs[ai], op = opinion(g, ai, me), P = S.civs[me], t = S.turn, out = []; if (!d.met || !A.alive) return out;
  const add = (id, label, desc, ok, why = '') => out.push({ id, label, desc, ok, why });
  const gift = giftSize(g, me); add('gift', `Send a gift (${gift} gold)`, 'A generous gesture. They will remember it.', P.gold >= gift, `Needs ${gift} gold.`);
  if (d.war) { const ws = d.ws * (me < ai ? 1 : -1), long = t - d.since, will = long > 3 && (ws > 4 || long > 14 || op > -45); add('peace', 'Offer peace', 'End the fighting where the borders stand.', will, long <= 3 ? 'Tempers are too hot. Try again in a few turns.' : 'They believe they are winning. Hold firm, or offer reparations.'); const pay = 60 + S.turn * 3; if (!will) add('repay', `Offer reparations (${pay} gold)`, 'Buy an honourable peace.', P.gold >= pay, `Needs ${pay} gold.`); return out; }
  if (!d.friend) add('friend', 'Declare friendship', 'A public promise of goodwill. +10 relations.', op >= 8, 'They would like to know you better first.');
  if (!d.trade) add('trade', 'Trade agreement', 'Opens trade routes that enrich you both.', op >= (A.id === 'vellmar' ? -10 : A.id === 'highfold' ? 12 : 0), 'They do not trust you enough yet.');
  if (!d.borders) add('borders', 'Open borders', 'Your armies may cross each other’s land.', op >= 12, 'They want friendlier relations first.');
  if (!d.ally) add('ally', 'Form an alliance', 'You defend each other if attacked.', d.friend && op >= 36, d.friend ? 'They need to be more devoted to you.' : 'Declare friendship first.');
  if (d.ally || (d.friend && op >= 30)) { const ready = t - (d.ask || -99) >= 10; add('assist', 'Request assistance', 'Ask for gold and knowledge, or for help in a war.', ready, 'You asked recently. Give them time.'); }
  const sw = swapTiles(g, me, ai); if (sw.mine.length + sw.theirs.length) add('exchange', 'Settle the border', `Exchange border land so each city keeps what lies nearest: you gain ${sw.theirs.length}, give ${sw.mine.length}.`, op >= 15, 'They want friendlier relations first.');
  add('war', 'Declare war', d.friend || d.ally ? 'Breaks your promise. Others will remember.' : d.truce > t ? 'Breaks the truce.' : 'Opens their land to your armies.', d.truce <= t && !S.sandbox.peaceful, S.sandbox.peaceful ? 'This is a peaceful world.' : `Truce for ${d.truce - t} more turns.`); return out;
}
export const giftSize = (g, me) => Math.round(30 + g.s.turn * 1.2);
export function swapTiles(g, a, b) {
  const mine = [], theirs = [], T = g.s.tiles, near = (i, ci) => Math.min(99, ...citiesOf(g, ci).map(c => g.grid.dist(c.at, i)));
  for (let i = 0; i < T.length; i++) { const t = T[i]; if (t.o !== a && t.o !== b || t.w || t.u >= 0) continue; const ct = g.s.cities[t.c]; if (!ct || g.grid.dist(ct.at, i) < 2) continue; const na = near(i, a), nb = near(i, b); if (t.o === a && nb < na && nb <= 3) mine.push(i); if (t.o === b && na < nb && na <= 3) theirs.push(i); } return { mine: mine.slice(0, 4), theirs: theirs.slice(0, 4) };
}
export function act(g, me, ai, id) {
  const S = g.s, d = dip(g, me, ai), A = S.civs[ai], P = S.civs[me], o = actions(g, me, ai).find(x => x.id === id); if (!o) return { ok: false, say: '' }; if (!o.ok) return { ok: false, say: o.why };
  g.stamp++; emit(g, 'dip', { a: me, b: ai, id });
  switch (id) {
    case 'gift': { const n = giftSize(g, me); P.gold -= n; A.gold += n; remember(g, ai, me, 12); return { ok: true, say: 'Your generosity will be remembered in our songs.' }; }
    case 'friend': d.friend = 1; remember(g, ai, me, 4); return { ok: true, say: 'Then let it be known: we are friends.' };
    case 'trade': d.trade = 1; g.routeDirty = 1; S.civs[me].roadsDirty = 1; return { ok: true, say: 'Our caravans leave at dawn.' };
    case 'borders': d.borders = 1; return { ok: true, say: 'Our roads are your roads.' };
    case 'ally': d.ally = 1; d.borders = 1; return { ok: true, say: 'Your fight is our fight.' };
    case 'peace': peace(g, me, ai); return { ok: true, say: 'Enough. Let the fields grow back.' };
    case 'repay': { const n = 60 + S.turn * 3; P.gold -= n; A.gold += n; peace(g, me, ai); return { ok: true, say: 'We accept. Go in peace.' }; }
    case 'exchange': { const s = swapTiles(g, me, ai), give = (i, ci) => { const c = citiesOf(g, ci).sort((x, y) => g.grid.dist(x.at, i) - g.grid.dist(y.at, i))[0], t = S.tiles[i], old = S.cities[t.c]; if (old) old.nt--; t.c = c.id; t.o = ci; c.nt++; }; s.mine.forEach(i => give(i, ai)); s.theirs.forEach(i => give(i, me)); g.mapVer++; remember(g, ai, me, 5); return { ok: true, say: 'Good fences, good neighbours.' }; }
    case 'assist': {
      d.ask = S.turn; const foe = S.civs.findIndex((c, i) => i !== me && i !== ai && c.alive && dip(g, me, i).war && !dip(g, ai, i).war && !dip(g, ai, i).ally);
      if (foe >= 0 && d.ally) { declareWar(g, ai, foe, true); return { ok: true, say: `We march against ${S.civs[foe].name}.` }; }
      const n = Math.round(40 + S.turn * 1.5), s = Math.round(20 + S.turn); P.gold += n; P.sci += s; return { ok: true, say: `Take ${n} gold and what our scholars know.` };
    }
    case 'war': declareWar(g, me, ai); return { ok: true, say: 'So be it. You will regret this day.' };
  } return { ok: false, say: '' };
}

export function dipTurn(g) {
  const S = g.s, n = S.civs.length, T = S.tiles; S.contact = g.contact = {};
  for (let i = 0; i < T.length; i++) if (T[i].o >= 0) { const seen = new Set(); for (let d = 0; d < 6; d++) { const j = g.grid.nb[i * 6 + d]; if (j >= 0 && T[j].o >= 0 && T[j].o !== T[i].o) seen.add(T[j].o); } for (const o of seen) { const k = T[i].o + '_' + o; g.contact[k] = (g.contact[k] || 0) + 1; } }
  for (let a = 0; a < n; a++) { const A = S.civs[a]; if (!A.alive || !A.ai) continue; for (let b = 0; b < n; b++) { if (a === b || !S.civs[b].alive || !dip(g, a, b).met) continue; const m = A.mem[b]; if (m) { m.good *= 0.985; m.bad *= 0.97; } const goal = clamp(reasons(g, a, b).reduce((s, r) => s + r.v, 0), -100, 100), cur = opinion(g, a, b); A.op[b] = cur + clamp(goal - cur, -3, 3); } }
  // Treaties lapse when goodwill is gone
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = dip(g, a, b), oa = S.civs[a].ai ? opinion(g, a, b) : 99, ob = S.civs[b].ai ? opinion(g, b, a) : 99, low = Math.min(oa, ob); if (d.met && low < -22 && (d.trade || d.friend || d.ally || d.borders)) { d.trade = d.friend = d.ally = d.borders = 0; g.routeDirty = 1; if (a === S.player || b === S.player) g.note(g, S.player, 'dip', `${S.civs[a === S.player ? b : a].name} has let your agreements lapse.`); } }
}
export const warPossible = (g, a, b) => { const S = g.s; if (S.sandbox.peaceful) return false; const d = dip(g, a, b); return d.met && !d.war && !d.ally && d.truce <= S.turn && S.turn > (S.mode === 'quick' ? 18 : 28); };
