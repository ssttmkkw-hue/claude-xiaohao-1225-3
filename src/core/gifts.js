// Small ways a story can touch the world. Shared by event cards, aims, notable people and tales.
import { citiesOf, pace } from './economy.js';
import { dip } from './diplomacy.js';

export const P = g => g.s.civs[g.s.player];
/** An amount that keeps its worth as the game goes on. */
export const amt = (g, k) => Math.round(k * (0.7 + g.s.turn * 0.022) / (pace(g) < 0.7 ? 0.85 : 1));
export const giveSci = (g, n) => { P(g).sci += n; };
export const giveCul = (g, n) => { P(g).cul += n; P(g).culT += n; };
export const giveGold = (g, n) => { P(g).gold += n; if (n > 0) P(g).goldT += n; };
/** A lasting gift: this city yields a little more for the rest of the story. */
export const lasting = (g, c, y) => { c.ex = (c.ex || [0, 0, 0, 0, 0]).map((v, k) => v + y[k]); g.stamp++; };
/** Something set in motion now that will come back in `n` turns (fewer in a quick game). */
export const later = (g, n, e) => g.s.later.push({ t: g.s.turn + Math.max(5, Math.round(n * Math.max(0.65, pace(g)))), e });
/** Peoples the player has met and is at peace with. */
export const known = (g, f = () => true) => g.s.civs.map((c, i) => i).filter(i => i !== g.s.player && g.s.civs[i].alive && dip(g, g.s.player, i).met && !dip(g, g.s.player, i).war && f(i));
export const pickCity = (g, f = () => true) => { const l = citiesOf(g, g.s.player).filter(f); return l.length ? l[Math.floor(g.rnd() * l.length)] : null; };
