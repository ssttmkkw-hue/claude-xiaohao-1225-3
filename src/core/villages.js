// Free villages: small peoples who belong to nobody. Meet them, befriend them, and perhaps one day share a roof.
import { VILLAGES, VILLAGE_NAMES, MODES } from './data.js';
import { citiesOf, foundCity, pace, eraOf, emit, dirty, tileYield } from './economy.js';

export function plantVillages(s, homes, rng) {
  const kinds = rng.shuffle(Object.keys(VILLAGES)), names = rng.shuffle([...VILLAGE_NAMES]); s.villages = homes.map((at, k) => ({ at, name: names[k % names.length], kind: kinds[k % kinds.length], fr: {}, met: 0, join: -1, asked: 0 })); s.villages.forEach((v, k) => { s.tiles[v.at].v = k + 1; });
}
export const free = v => v.join < 0;
export const villageAt = (g, i) => { const k = g.s.tiles[i].v; return k ? g.s.villages[k - 1] : null; };
export const isFriend = (v, ci) => v.fr[ci] !== undefined;
/** What a village shares with a people: friends of a free village, and whoever it has joined. */
export const villageFx = (g, ci) => g.s.villages.filter(v => (free(v) ? isFriend(v, ci) : v.join === ci)).map(v => VILLAGES[v.kind].fx);
export const giftCost = (g, ci = 0) => Math.round((34 + eraOf(g.s.civs[ci]) * 26 + g.s.villages.filter(v => isFriend(v, ci)).length * 12) * Math.sqrt(pace(g)));
export const joinCost = (g, ci = 0) => Math.round((55 + citiesOf(g, ci).length * 16 + eraOf(g.s.civs[ci]) * 40) * pace(g));
const reach = (g, ci, v) => Math.min(99, ...citiesOf(g, ci).map(c => g.grid.dist(c.at, v.at)));
export const WAIT = 8;
/** Why a village would not join yet, or '' if it is ready to. */
export function whyNotJoin(g, ci, v) {
  if (!free(v)) return 'They have already joined a people.'; if (!isFriend(v, ci)) return 'They hardly know you yet.'; const t = v.fr[ci] + Math.round(WAIT * Math.max(0.7, pace(g))) - g.s.turn; if (t > 0) return `Friendship needs time: ${t} more ${t === 1 ? 'turn' : 'turns'}.`; if (reach(g, ci, v) > 7) return 'They live too far from your cities.'; return '';
}
export function befriend(g, ci, v, cost = 0) {
  const c = g.s.civs[ci]; if (!free(v) || isFriend(v, ci) || c.gold < cost) return false; c.gold -= cost; v.fr[ci] = g.s.turn; dirty(g, ci); g.stamp++; emit(g, 'friends', { at: v.at, civ: ci }); g.note(g, ci, 'heart', `${v.name} are your friends. ${VILLAGES[v.kind].gift}.`, v.at); return true;
}
export function join(g, ci, v, cost = 0) {
  const c = g.s.civs[ci]; if (!free(v) || c.cul < cost) return null; c.cul -= cost; v.join = ci; const city = foundCity(g, ci, v.at, { pop: 3, name: v.name }); for (let i = 0; i < g.s.civs.length; i++) dirty(g, i); g.reveal(g, ci, v.at, 3); g.stamp++; if (ci) { if (v.met) g.note(g, 0, 'heart', `${v.name} has joined ${c.name}.`, v.at); } else g.note(g, 0, 'found', `${v.name} has joined your civilization.`, v.at); return city;
}
/** Called when a people first sees a village. */
export function meetVillage(g, ci, v) { if (ci === g.s.player) { if (v.met) return; v.met = 1; if (!g.me.steward && free(v)) g.s.inbox.push({ id: 'metvillage', v: g.s.villages.indexOf(v), at: v.at }); else if (free(v)) g.note(g, 0, 'heart', `You have found the village of ${v.name}.`, v.at); } }
/** Neighbouring peoples make friends too, a little slower than a thoughtful player would. */
export function villagesTurn(g, ci) {
  const c = g.s.civs[ci]; for (const v of g.s.villages) { if (!free(v) || !(g.s.tiles[v.at].ex >> ci & 1)) continue; const d = reach(g, ci, v); if (!isFriend(v, ci)) { const k = giftCost(g, ci); if (d < 10 && c.gold > k * 1.8 && g.rnd() < 0.07) befriend(g, ci, v, k); } else if (d <= 6 && g.s.turn - v.fr[ci] > 30 * Math.max(0.7, pace(g)) && c.cul > joinCost(g, ci) && g.rnd() < 0.016) join(g, ci, v, joinCost(g, ci)); }
}
export const villageCount = cfg => (cfg.villages === 'many' ? 8 : cfg.villages === 'none' ? 0 : (MODES[cfg.mode] || MODES.standard).villages);
void tileYield;
