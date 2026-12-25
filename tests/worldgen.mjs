import { generateWorld, WORLD_TYPES } from '../src/core/worldgen.js';
const G = { ocean: '~', coast: '-', grass: '"', plains: '.', desert: ':', tundra: ',', snow: '*' };
let fail = 0;
for (const type in WORLD_TYPES) for (let s = 1; s <= 25; s++) {
  const w = generateWorld({ W: 28, H: 21, type, seed: s * 77, players: 5 });
  const land = w.tiles.filter(t => t.t !== 'ocean' && t.t !== 'coast');
  if (w.starts.length < 5 || w.rivers.length < 2) { fail++; console.log('weak', type, s, 'starts', w.starts.length, 'rivers', w.rivers.length); }
  if (s === 1) {
    console.log(`\n${type}: land ${land.length}, rivers ${w.rivers.length}, mountains ${land.filter(t => t.e === 2).length}, forest ${land.filter(t => t.f).length}, res ${w.tiles.filter(t => t.res).length}`);
    for (let r = 0; r < 21; r++) console.log((r & 1 ? ' ' : '') + w.tiles.slice(r * 28, r * 28 + 28).map((t, c) => w.starts.includes(r * 28 + c) ? '@' : t.e === 2 ? 'M' : t.f === 'forest' ? 'f' : t.f === 'jungle' ? 'j' : t.lm ? '!' : t.ruin ? '?' : t.e === 1 ? 'h' : G[t.t]).join(' '));
  }
}
console.log('weak worlds:', fail);
