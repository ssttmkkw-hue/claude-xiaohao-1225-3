// Shared maths for the simulation: seeded randomness, value noise and hex-grid helpers.
// Nothing in src/core touches the DOM or three.js, so it can run headless in Node.

export const SQ3 = Math.sqrt(3);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Small, fast, seedable generator (mulberry32). */
export function makeRng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.int = n => Math.floor(f() * n);
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.chance = p => f() < p;
  f.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  f.state = () => a;
  return f;
}

/** Cheap positional hash in [0,1). */
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0,1]. */
export function makeNoise(seed) {
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, y, oct = 4) => {
    let s = 0, a = 0.5, t = 0;
    for (let i = 0; i < oct; i++) { s += a * n2(x, y); t += a; a *= 0.5; const nx = x * 1.62 - y * 1.18 + 17.3, ny = x * 1.18 + y * 1.62 + 9.1; x = nx; y = ny; }
    return s / t;
  };
  const ridge = (x, y, oct = 4) => {
    let s = 0, a = 0.5, t = 0, w = 1;
    for (let i = 0; i < oct; i++) {
      let r = 1 - Math.abs(n2(x, y) * 2 - 1); r = r * r * w; w = clamp(r * 1.6, 0.25, 1);
      s += a * r; t += a; a *= 0.5; const nx = x * 1.62 - y * 1.18 + 5.7, ny = x * 1.18 + y * 1.62 + 3.3; x = nx; y = ny;
    }
    return s / t;
  };
  return { n2, fbm, ridge };
}

/**
 * Pointy-top hexagons, odd rows shifted right. Hex "size" (centre to corner) is 1 world unit.
 * Directions run clockwise from east: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE. Edge d lies between corners d-1 and d.
 */
export function makeGrid(W, H) {
  const n = W * H, nb = new Int16Array(n * 6).fill(-1), x = new Float32Array(n), z = new Float32Array(n);
  const even = [[1, 0], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]], odd = [[1, 0], [1, 1], [0, 1], [-1, 0], [0, -1], [1, -1]];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const i = r * W + c, off = r & 1 ? odd : even;
    x[i] = SQ3 * (c + 0.5 * (r & 1)); z[i] = 1.5 * r;
    for (let d = 0; d < 6; d++) { const nc = c + off[d][0], nr = r + off[d][1]; if (nc >= 0 && nc < W && nr >= 0 && nr < H) nb[i * 6 + d] = nr * W + nc; }
  }
  const cube = i => { const r = (i / W) | 0, c = i % W, q = c - ((r - (r & 1)) >> 1); return [q, r]; };
  const dist = (a, b) => { const [q1, r1] = cube(a), [q2, r2] = cube(b), dq = q1 - q2, dr = r1 - r2; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };
  const at = (px, pz) => {
    const q = (SQ3 / 3) * px - pz / 3, r = (2 / 3) * pz;
    let rx = Math.round(q), rz = Math.round(r); const s = -q - r, ry = Math.round(s);
    const dx = Math.abs(rx - q), dy = Math.abs(ry - s), dz = Math.abs(rz - r);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry;
    const c = rx + ((rz - (rz & 1)) >> 1);
    return c >= 0 && c < W && rz >= 0 && rz < H ? rz * W + c : -1;
  };
  const ring = (i, rad) => { // every tile within rad, nearest first
    const seen = new Set([i]), out = [i]; let front = [i];
    for (let k = 0; k < rad; k++) { const next = []; for (const a of front) for (let d = 0; d < 6; d++) { const b = nb[a * 6 + d]; if (b >= 0 && !seen.has(b)) { seen.add(b); next.push(b); out.push(b); } } front = next; }
    return out;
  };
  const dirTo = (a, b) => { for (let d = 0; d < 6; d++) if (nb[a * 6 + d] === b) return d; return -1; };
  const corner = (i, k) => { const a = (Math.PI / 180) * (30 + 60 * k); return [x[i] + Math.cos(a), z[i] + Math.sin(a)]; };
  return { W, H, n, nb, x, z, dist, at, ring, dirTo, corner, width: SQ3 * W, depth: 1.5 * (H - 1) };
}

/** Binary min-heap keyed by number. */
export class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) { const { k, v } = this; let i = k.length; k.push(key); v.push(val); while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop() {
    const { k, v } = this, top = v[0], key = k.pop(), val = v.pop(), n = k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= key) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = key; v[i] = val; }
    return top;
  }
}
