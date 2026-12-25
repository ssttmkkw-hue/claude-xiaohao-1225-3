// Seeded world generation: landmasses, climate, rivers, resources, landmarks and fair starting places.
import { makeGrid, makeNoise, makeRng, clamp, smooth, Heap } from './util.js';

export const WORLD_TYPES = {
  continent: { name: 'Great continent', desc: 'One broad landmass ringed by sea', land: 0.6, freq: 0.1, blobs: 1, mount: 0.09, wet: 0, rivers: 26 },
  continents: { name: 'Sister continents', desc: 'Two or three lands divided by straits', land: 0.52, freq: 0.11, blobs: 3, mount: 0.09, wet: 0, rivers: 26 },
  islands: { name: 'Archipelago', desc: 'Scattered islands and warm shallows', land: 0.42, freq: 0.2, blobs: 0, mount: 0.06, wet: 0.08, rivers: 34 },
  mountains: { name: 'Mountain kingdoms', desc: 'High ranges, hidden valleys, few passes', land: 0.66, freq: 0.12, blobs: 1, mount: 0.19, wet: 0, rivers: 20 },
  rivers: { name: 'River valleys', desc: 'Lush lowlands threaded with rivers', land: 0.66, freq: 0.1, blobs: 1, mount: 0.07, wet: 0.12, rivers: 13 },
  mixed: { name: 'Surprise me', desc: 'A little of everything', land: 0.55, freq: 0.13, blobs: 2, mount: 0.1, wet: 0.03, rivers: 22 },
};
/** Natural wonders. `on` says where one can stand; those without it arrive only through a story. */
const dry = t => t.t !== 'ocean' && t.t !== 'coast' && t.e !== 2 && t.f !== 'oasis', cold = t => t.t === 'snow' || t.t === 'tundra';
export const LANDMARKS = {
  eldertree: { name: 'The Elder Tree', y: [1, 0, 0, 0, 3], desc: 'A tree older than every calendar.', on: t => dry(t) && !cold(t) && t.t !== 'desert' },
  arch: { name: 'The Sky Arch', y: [0, 1, 0, 1, 2], desc: 'Wind has carved a doorway in the rock.', on: dry },
  springs: { name: 'The Painted Springs', y: [2, 0, 1, 0, 1], desc: 'Warm terraces of coloured water.', on: dry },
  crystals: { name: 'The Singing Crystals', y: [0, 0, 1, 3, 0], desc: 'They hum when the wind turns north.', on: dry },
  volcano: { name: 'The Sleeping Mountain', y: [1, 2, 0, 2, 0], desc: 'It mutters, smokes, and turns over in its sleep.', on: t => dry(t) && t.t !== 'snow' },
  lilies: { name: 'The Lily Mere', y: [2, 0, 0, 0, 3], desc: 'Leaves broad enough to carry a child across the water.', on: t => dry(t) && (t.t === 'grass' || t.f === 'jungle') },
  giant: { name: 'The Old Giant', y: [0, 0, 1, 2, 2], desc: 'Ribs like a cathedral. Nobody agrees on what it was.', on: t => dry(t) && !t.f },
  caps: { name: 'The Lantern Caps', y: [1, 0, 0, 2, 1], desc: 'Mushrooms taller than a house. They glow after dark.', on: t => dry(t) && !cold(t) && (t.f || t.t === 'grass') },
  icefall: { name: 'The Blue Cathedral', y: [0, 0, 0, 2, 3], desc: 'Spires of old ice, blue all the way through.', on: t => dry(t) && cold(t) },
  reef: { name: 'The Coral Garden', y: [2, 0, 2, 0, 2], desc: 'Every colour there is, just under the surface.', on: t => t.t === 'coast' && !t.res, sea: 1 },
  gifttree: { name: 'The Gift Tree', y: [1, 0, 1, 0, 2], desc: 'It grew from a stranger’s seed, and nobody can name the fruit.' },
};
const RES = {
  wheat: { on: t => (t.t === 'grass' || t.t === 'plains') && !t.e && !t.f, w: 9 },
  cattle: { on: t => (t.t === 'grass' || t.t === 'plains') && !t.e && !t.f, w: 7 },
  horses: { on: t => (t.t === 'plains' || t.t === 'grass' || t.t === 'tundra') && !t.e && !t.f, w: 6 },
  stone: { on: t => t.e === 1 || (t.t === 'plains' && !t.f), w: 5 },
  iron: { on: t => t.e === 1 || t.t === 'tundra' || t.t === 'snow', w: 6 },
  gems: { on: t => t.e === 1 || t.f === 'jungle', w: 4 },
  spice: { on: t => t.f === 'jungle' || t.t === 'desert' || (t.f === 'forest' && t.t === 'plains'), w: 5 },
  wine: { on: t => (t.t === 'plains' || t.t === 'grass') && !t.f, w: 5 },
  oil: { on: t => t.t === 'desert' || t.t === 'tundra' || t.t === 'snow' || t.t === 'coast', w: 4 },
  fish: { on: t => t.t === 'coast', w: 12 },
};

export function isWater(t) { return t.t === 'ocean' || t.t === 'coast'; }

export function generateWorld({ W, H, type = 'continent', seed = 1, players = 5, region = 'any', villages = 0 }) {
  const g = makeGrid(W, H), rng = makeRng(seed ^ 0x51ab), N = makeNoise(seed), M = makeNoise(seed + 911), P0 = WORLD_TYPES[type] || WORLD_TYPES.mixed;
  const P = { ...P0 };
  if (type === 'mixed') { P.land = rng.range(0.45, 0.66); P.blobs = rng.int(4); P.freq = rng.range(0.1, 0.17); P.mount = rng.range(0.07, 0.16); P.wet = rng.range(-0.05, 0.1); P.rivers = rng.range(15, 28); }
  const midX = g.width / 2 - 0.4, midZ = g.depth / 2, blobs = [];
  if (P.blobs > 1) {
    const base = rng() * Math.PI * 2;
    for (let i = 0; i < P.blobs; i++) { const a = base + (i / P.blobs) * Math.PI * 2 + rng.range(-0.3, 0.3); blobs.push([midX + Math.cos(a) * midX * 0.55, midZ + Math.sin(a) * midZ * 0.52, rng.range(0.85, 1.15)]); }
  }
  const elev = new Float32Array(g.n), ridge = new Float32Array(g.n);
  for (let i = 0; i < g.n; i++) {
    const x = g.x[i], z = g.z[i], ex = Math.abs(x - midX) / midX, ez = Math.abs(z - midZ) / midZ, edge = Math.max(ex, ez);
    let v = N.fbm(x * P.freq + 3, z * P.freq + 7, 4) * 1.1;
    if (P.blobs === 1) v += 0.42 * (1 - Math.pow(Math.hypot(ex, ez), 1.7));
    else if (P.blobs > 1) { let b = -1; for (const [bx, bz, s] of blobs) b = Math.max(b, 1 - Math.hypot(x - bx, (z - bz) * 1.1) / (Math.min(midX, midZ * 1.4) * 0.78 * s)); v += b * 0.55; }
    v -= smooth(0.8, 1.02, edge) * 0.55;
    elev[i] = v; ridge[i] = M.ridge(x * 0.13 + 40, z * 0.13 + 12, 3) + v * 0.35 + rng() * 0.07;
  }
  const sorted = [...elev].sort((a, b) => b - a), sea = sorted[Math.floor(g.n * P.land)];
  const tiles = [];
  for (let i = 0; i < g.n; i++) tiles.push({ t: elev[i] > sea ? 'grass' : 'ocean', e: 0, f: '', res: '', imp: '', rv: 0, o: -1, c: -1, rd: 0, w: '', ex: 0, ruin: 0, lm: '', u: -1 });
  const land = i => tiles[i].t !== 'ocean' && tiles[i].t !== 'coast';
  const flood = pred => { // connected components
    const id = new Int16Array(g.n).fill(-1), sizes = [];
    for (let i = 0; i < g.n; i++) if (id[i] < 0 && pred(i)) { const s = [i]; id[i] = sizes.length; let k = 0; while (s.length) { const a = s.pop(); k++; for (let d = 0; d < 6; d++) { const b = g.nb[a * 6 + d]; if (b >= 0 && id[b] < 0 && pred(b)) { id[b] = sizes.length; s.push(b); } } } sizes.push(k); }
    return { id, sizes };
  };
  const seaC = flood(i => !land(i));
  for (let i = 0; i < g.n; i++) if (!land(i) && seaC.sizes[seaC.id[i]] < 4) tiles[i].t = 'grass';

  // Relief
  const landIdx = []; for (let i = 0; i < g.n; i++) if (land(i)) landIdx.push(i);
  const byRidge = [...landIdx].sort((a, b) => ridge[b] - ridge[a]);
  byRidge.forEach((i, k) => { const f = k / byRidge.length; tiles[i].e = f < P.mount ? 2 : f < P.mount + 0.2 ? 1 : 0; });
  // Open the odd mountain wall so no valley is sealed shut
  for (const i of landIdx) if (tiles[i].e === 2) { let m = 0; for (let d = 0; d < 6; d++) { const b = g.nb[i * 6 + d]; if (b >= 0 && tiles[b].e === 2) m++; } if (m >= 4 && rng() < 0.75) tiles[i].e = 1; }

  // Climate: cold north, warm south
  for (const i of landIdx) {
    const t = tiles[i], x = g.x[i], z = g.z[i], temp = z / g.depth + (M.n2(x * 0.16, z * 0.16) - 0.5) * 0.28 - (t.e === 2 ? 0.08 : 0);
    const wet = N.fbm(x * 0.13 + 60, z * 0.13 + 90, 3) + P.wet;
    t.t = temp < 0.13 ? 'snow' : temp < 0.25 ? 'tundra' : temp > 0.6 && wet < 0.45 ? 'desert' : wet > 0.5 ? 'grass' : 'plains';
    const grove = N.fbm(x * 0.24 + 11, z * 0.24 + 31, 3) + P.wet * 0.5;
    if (t.e < 2) {
      if (t.t === 'desert') { if (!t.e && rng() < 0.09) t.f = 'oasis'; }
      else if (t.t !== 'snow' ? grove > 0.53 : grove > 0.62) t.f = temp > 0.76 && wet > 0.52 ? 'jungle' : 'forest';
    }
  }
  const hasLand = i => { for (let d = 0; d < 6; d++) { const b = g.nb[i * 6 + d]; if (b >= 0 && land(b)) return true; } return false; };
  for (let i = 0; i < g.n; i++) if (!land(i) && hasLand(i)) tiles[i].t = 'coast';

  // Rivers follow hex edges; a priority flood from the sea guarantees every one of them reaches it.
  const cid = new Map(), corners = [], tileCorner = new Int32Array(g.n * 6);
  for (let i = 0; i < g.n; i++) for (let k = 0; k < 6; k++) {
    const [cx, cz] = g.corner(i, k), key = Math.round(cx * 16) + ',' + Math.round(cz * 16);
    let id = cid.get(key); if (id === undefined) { id = corners.length; cid.set(key, id); corners.push({ x: cx, z: cz, t: [], n: [] }); }
    corners[id].t.push(i); tileCorner[i * 6 + k] = id;
  }
  for (let i = 0; i < g.n; i++) for (let k = 0; k < 6; k++) { const a = tileCorner[i * 6 + k], b = tileCorner[i * 6 + ((k + 1) % 6)]; if (!corners[a].n.includes(b)) corners[a].n.push(b); if (!corners[b].n.includes(a)) corners[b].n.push(a); }
  for (const c of corners) { let h = 0; for (const i of c.t) h += land(i) ? 0.3 + tiles[i].e * 0.8 + ridge[i] : -1; c.h = h / c.t.length + rng() * 0.25; c.sea = c.t.some(i => !land(i)); c.par = -1; c.len = 0; c.seen = c.sea; c.riv = false; }
  const heap = new Heap(); corners.forEach((c, k) => { if (c.sea) heap.push(c.h, k); });
  while (heap.size) { const k = heap.pop(), c = corners[k]; for (const m of c.n) { const o = corners[m]; if (o.seen || o.t.length < 3) continue; o.seen = true; o.par = k; o.len = c.len + 1; o.lvl = Math.max(o.h, c.lvl || c.h); heap.push(o.lvl + 0.01, m); } }
  const want = Math.max(2, Math.round(landIdx.length / P.rivers)), src = corners.map((c, k) => k).filter(k => corners[k].len >= 4 && corners[k].t.some(i => tiles[i].e > 0));
  src.sort((a, b) => corners[b].h * 0.6 + corners[b].len * 0.16 - corners[a].h * 0.6 - corners[a].len * 0.16);
  const rivers = [];
  for (const s of src) {
    if (rivers.length >= want) break;
    const c0 = corners[s]; if (rivers.some(r => r.src.some(p => Math.hypot(p.x - c0.x, p.z - c0.z) < 3.4))) continue;
    const path = []; let k = s; while (k >= 0) { path.push(k); if (corners[k].riv || corners[k].sea) break; k = corners[k].par; }
    let own = 0; for (const p of path) if (!corners[p].riv) own++; if (own < 4) continue;
    const join = corners[path[path.length - 1]].riv;
    for (let q = 0; q + 1 < path.length; q++) { const A = corners[path[q]], B = corners[path[q + 1]], sh = A.t.filter(i => B.t.includes(i)); if (sh.length === 2) { const d = g.dirTo(sh[0], sh[1]); if (d >= 0) { tiles[sh[0]].rv |= 1 << d; tiles[sh[1]].rv |= 1 << ((d + 3) % 6); } } }
    path.forEach(p => { corners[p].riv = true; });
    const pts = path.map(p => [corners[p].x, corners[p].z]);
    if (!join) { const e = corners[path[path.length - 1]], w = e.t.find(i => !land(i)); pts.push([e.x + (g.x[w] - e.x) * 0.55, e.z + (g.z[w] - e.z) * 0.55]); }
    rivers.push({ pts, join, src: path.map(p => corners[p]) });
  }

  // Resources
  const bag = []; for (const k in RES) for (let q = 0; q < RES[k].w; q++) bag.push(k);
  const order = rng.shuffle([...Array(g.n).keys()]);
  let budget = Math.round(landIdx.length * 0.2 + 8);
  for (const i of order) {
    if (budget <= 0) break; const t = tiles[i]; if (t.e === 2 || t.t === 'ocean' || t.f === 'oasis') continue;
    let near = false; for (let d = 0; d < 6; d++) { const b = g.nb[i * 6 + d]; if (b >= 0 && tiles[b].res) near = true; } if (near && rng() < 0.8) continue;
    const r = rng.pick(bag); if (RES[r].on(t)) { t.res = r; if (r === 'wheat' || r === 'cattle' || r === 'wine') t.f = ''; budget--; }
  }

  // Starting places: fertile, well apart
  const comp = flood(land), nY = { grass: 2.2, plains: 2, desert: 0.3, tundra: 0.7, snow: 0, coast: 1.1, ocean: 0.2 };
  const score = new Float32Array(g.n);
  for (const i of landIdx) {
    const t = tiles[i]; if (t.e === 2 || t.f === 'oasis') { score[i] = -9; continue; }
    let s = 0, landN = 0; for (const j of g.ring(i, 2)) { const q = tiles[j]; s += nY[q.t] * (q.e === 2 ? 0.1 : 1) + (q.res ? 0.9 : 0) + (q.f === 'forest' ? 0.3 : 0) + (q.e === 1 ? 0.3 : 0); if (land(j) && q.e < 2) landN++; }
    if (t.rv) s += 4; if ([0, 1, 2, 3, 4, 5].some(d => { const b = g.nb[i * 6 + d]; return b >= 0 && tiles[b].t === 'coast'; })) s += 3;
    if (landN < 9) s -= 12; if (comp.sizes[comp.id[i]] < 12) s -= 14; const r = (i / W) | 0, c = i % W; if (r < 2 || c < 2 || r > H - 3 || c > W - 3) s -= 14; score[i] = s;
  }
  const pool = landIdx.filter(i => score[i] > 0).sort((a, b) => score[b] - score[a]).slice(0, Math.max(40, landIdx.length * 0.55));
  let best = null, bestV = -1e9;
  for (let a = 0; a < 160 && pool.length; a++) {
    const set = [pool[rng.int(pool.length)]];
    while (set.length < players) { let bi = -1, bv = -1; for (let q = 0; q < 26; q++) { const c = pool[rng.int(pool.length)]; let m = 99; for (const s of set) m = Math.min(m, g.dist(s, c)); const v = Math.min(m, 11) * 2.2 + score[c] * 0.22; if (m >= 5 && v > bv) { bv = v; bi = c; } } if (bi < 0) break; set.push(bi); }
    let m = 99, s = 0; for (let x = 0; x < set.length; x++) { s += score[set[x]]; for (let y = 0; y < x; y++) m = Math.min(m, g.dist(set[x], set[y])); }
    const v = set.length * 60 + Math.min(m, 10) * 5 + (s / set.length) * 0.8; if (v > bestV) { bestV = v; best = set; }
  }
  const starts = best || [landIdx[0]];
  const near = (i, rad, fn) => g.ring(i, rad).filter(j => fn(tiles[j])).length;
  const fit = { any: i => score[i] * 0.05, river: i => (tiles[i].rv ? 4 : 0) + near(i, 2, t => t.rv) * 0.3, coast: i => near(i, 1, t => t.t === 'coast') * 1.5 + near(i, 2, t => t.t === 'coast') * 0.3, mountain: i => near(i, 3, t => t.e === 2) + near(i, 2, t => t.e === 1) * 0.5, forest: i => near(i, 3, t => t.f === 'forest' || t.f === 'jungle') * 0.6 }[region] || (() => 0);
  starts.sort((a, b) => fit(b) - fit(a));
  if (region !== 'any') { // slide the player's start to the nearest place that truly suits the wish
    let b = starts[0], bv = fit(b); for (const j of g.ring(starts[0], 3)) if (score[j] > 5 && fit(j) > bv + 0.5 && starts.slice(1).every(s => g.dist(s, j) >= 5)) { bv = fit(j); b = j; } starts[0] = b;
  }
  starts.forEach(i => {
    const t = tiles[i]; t.e = 0; t.f = ''; t.res = ''; if (t.t !== 'grass') t.t = 'plains';
    const ring = g.ring(i, 1).slice(1).filter(j => land(j)); let food = 0, hill = 0;
    for (const j of ring) { const q = tiles[j]; if ((q.t === 'grass' || q.t === 'plains') && q.e < 2) food++; if (q.e === 1) hill++; }
    for (const j of rng.shuffle([...ring])) { const q = tiles[j]; if (food < 3 && q.e < 2 && q.t !== 'grass') { q.t = 'grass'; q.f = ''; food++; } else if (!hill && q.e === 0 && !q.res) { q.e = 1; hill++; } }
    const two = g.ring(i, 2).slice(1).filter(j => land(j)); if (!two.some(j => tiles[j].res === 'wheat' || tiles[j].res === 'cattle')) { const j = two.find(j => !tiles[j].e && !tiles[j].res); if (j !== undefined) { tiles[j].t = 'grass'; tiles[j].f = ''; tiles[j].res = 'wheat'; } }
  });

  // Ruins to discover, natural wonders worth settling beside, and villages that belong to nobody
  const far = (i, r) => starts.every(s => g.dist(s, i) >= r), placed = [], clear = (i, r = 3) => !placed.some(p => g.dist(p, i) < r), spots = rng.shuffle([...landIdx]);
  let left = clamp(Math.round(landIdx.length / 42), 4, 7); const shoal = rng.shuffle(tiles.map((t, i) => i).filter(i => tiles[i].t === 'coast'));
  for (const id of rng.shuffle(Object.keys(LANDMARKS).filter(k => LANDMARKS[k].on))) {
    if (!left) break; const L = LANDMARKS[id], i = (L.sea ? shoal : spots).find(j => !tiles[j].res && far(j, 4) && clear(j, 4) && L.on(tiles[j]) && (!L.sea || near(j, 1, t => t.t === 'coast') >= 4)); if (i === undefined) continue;
    const t = tiles[i]; t.lm = id; if (!L.sea) { t.f = ''; t.e = 0; } placed.push(i); left--;
  }
  const homes = []; if (villages) for (const i of spots) { const t = tiles[i]; if (homes.length >= villages) break; if (!dry(t) || t.res || t.lm || t.t === 'snow' || !far(i, 5) || !clear(i) || homes.some(h => g.dist(h, i) < 5)) continue; t.f = ''; t.e = 0; placed.push(i); homes.push(i); }
  let ruins = Math.max(4, Math.round(landIdx.length / 42)); for (const i of spots) { const t = tiles[i]; if (!ruins) break; if (t.e === 2 || t.res || t.lm || t.f === 'oasis' || !far(i, 3) || !clear(i)) continue; t.ruin = 1; ruins--; placed.push(i); }
  return { tiles, rivers: rivers.map(r => ({ pts: r.pts, join: r.join })), starts, villages: homes };
}
