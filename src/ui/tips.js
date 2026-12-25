// Gentle advice. Each tip appears once, only when it is useful, and never blocks play.
import { Eco, Dip } from '../core/game.js';
const touch = () => matchMedia('(pointer: coarse)').matches;
const TIPS = [
  { id: 'hello', when: g => g.s.turn <= 2 && !g.me.res, t: 'Your first settlement', x: () => (touch() ? 'Drag to look around, pinch to zoom, twist two fingers to turn the table.' : 'Drag to look around, scroll to zoom, right-drag to turn the table.') + ' Everything runs itself unless you want a say.' },
  { id: 'research', when: g => !g.me.res && g.s.turn <= 3, t: 'Pick something to study', x: 'Each discovery changes how your towns look and what they can do. There is no wrong first choice.', go: 'open:tech', l: 'Choose research' },
  { id: 'explore', when: (g, a) => a.sel && a.sel.k === 'army' && g.s.armies[a.sel.id] && g.s.armies[a.sel.id].k === 'explorer', t: 'Paint the map', x: 'The parchment is land nobody has seen. Pick any tile and your explorer finds the way, or let them wander on their own.' },
  { id: 'settle', when: g => g.me.charters > 0 && g.s.turn >= 2 && g.anySite(), t: 'You have settlers ready', x: 'A second town early on makes everything easier. Your council marks good places in gold.', go: 'startsettle', l: 'Choose a place' },
  { id: 'endturn', when: g => g.s.turn === 1 && g.pending().length === 0, t: 'That is all for now', x: 'End the turn when you are ready. The button always shows the next thing that needs you.' },
  { id: 'focus', when: (g, a) => a.sel && a.sel.k === 'city' && g.s.turn > 2, t: 'Give a city its character', x: 'The seven small symbols set what a city works towards. Buildings and farmland follow from there.' },
  { id: 'village', when: g => g.s.villages.some(v => v.met && v.join < 0 && v.fr[0] === undefined) && g.s.turn > 5, t: 'A free village nearby', x: 'Select it on the map to send gifts. Friends share their craft with every city you have, and old friends may join you one day.' },
  { id: 'aim', when: g => g.me.aim && g.s.turn - g.me.aim.from > 1, t: 'Something to aim for', x: 'The small card under your flag shows how far you have come. An aim never runs out, and its reward stays with you for good.' },
  { id: 'season', when: g => g.s.turn > 3 && !g.s.villages.some(v => v.met && !v.fr[0] && v.join < 0), t: 'The year turns', x: 'Each season brings one small gift. The little symbol beside your resources says which. In the menu you can stop the year at the season you love best.' },
  { id: 'trad', when: g => g.me.picks > 0, t: 'A tradition takes root', x: 'Traditions are permanent and need no upkeep. Choose what sounds like your people.', go: 'open:culture', l: 'Choose a tradition' },
  { id: 'gov', when: g => g.me.gov === 'council' && g.s.turn > 14 && (g.me.tech.masonry || g.me.tech.mysticism || g.me.tech.currency), t: 'New ways to govern', x: 'You know enough now to leave the village council behind. You can change your mind later.', go: 'open:culture', l: 'See governments' },
  { id: 'met', when: g => g.s.civs.some((c, i) => i && Dip.dip(g, 0, i).met) && g.s.turn > 4, t: 'You have neighbours', x: 'The diplomacy panel shows exactly why they like or dislike you, and which proposals they would accept.', go: 'open:diplomacy', l: 'Say hello' },
  { id: 'gold', when: g => g.me.gold > 160 && g.s.turn > 10, t: 'Gold is for spending', x: 'Open a city and finish its project at once, or send out more settlers.' },
  { id: 'wonder', when: g => Eco.citiesOf(g, 0).some(c => c.pop > 5) && !g.me.wonders.length && (g.me.tech.masonry || g.me.tech.mysticism), t: 'Think bigger', x: 'Wonders stand on their own piece of land and can be built only once in the world. Choose one from a city’s project list.' },
  { id: 'war', when: g => g.s.civs.some((c, i) => i && c.alive && Dip.dip(g, 0, i).war), t: 'War has come', x: 'Your cities defend themselves. Raise two or three kinds of company, combine them into one army, and look at the odds before you strike.' },
  { id: 'auto', when: g => g.s.turn > 24, t: 'Sit back for a while', x: 'The Auto button lets turns pass by themselves and stops when something needs you. Press H to hide the interface and just look.' },
];
export function tipFor(g, app) { for (const t of TIPS) if (!g.s.tips[t.id] && t.when(g, app)) return { ...t, x: typeof t.x === 'function' ? t.x() : t.x }; return null; }
