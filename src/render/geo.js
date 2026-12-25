// A tiny modelling kit. Every building, tree and figure in the game is assembled from these calls.
// Vertices carry colour plus aFx = (surface pattern, team tint, night glow, wind sway).
import * as THREE from '../../vendor/three.min.js';

export const MAT = { plain: 0, thatch: 1, tile: 2, stone: 3, plank: 4, brick: 5, plaster: 6, glass: 7, metal: 8, leaf: 9, crop: 10, window: 11, cloth: 12, slate: 13, turning: 14 };
const cache = new Map();
export const col = h => { let c = cache.get(h); if (!c) cache.set(h, (c = new THREE.Color(h))); return c; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), tmpA = V(), tmpB = V(), tmpC = V();

const ico = {};
function icosphere(d) { if (ico[d]) return ico[d]; const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push(V(p.getX(i), p.getY(i), p.getZ(i))); return (ico[d] = out); }
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

export class Geo {
  constructor() { this.P = []; this.N = []; this.C = []; this.F = []; this.m = new THREE.Matrix4(); this.st = []; this.ao = 0.1; }
  push() { this.st.push(this.m.clone()); return this; }
  pop() { this.m = this.st.pop(); return this; }
  /** Run fn inside a local transform. */
  at(x, y, z, ry, fn, s = 1) { this.push(); this.m.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), V(s, s, s))); fn(this); return this.pop(); }
  tilt(x, y, z, rx, ry, rz, fn) { this.push(); this.m.multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); fn(this); return this.pop(); }
  v(p, n, o, shade = 1) { const q = tmpA.copy(p).applyMatrix4(this.m), k = tmpB.copy(n).transformDirection(this.m), c = col(o.c || '#ffffff'); this.P.push(q.x, q.y, q.z); this.N.push(k.x, k.y, k.z); this.C.push(c.r * shade, c.g * shade, c.b * shade); this.F.push(o.m || 0, o.t || 0, o.g || 0, o.s || 0); }
  tri(a, b, c, o, na, nb, nc) { if (!na) { na = nb = nc = V().subVectors(b, a).cross(tmpC.subVectors(c, a)).normalize(); } this.v(a, na, o); this.v(b, nb, o); this.v(c, nc, o); return this; }
  quad(a, b, c, d, o) { this.tri(a, b, c, o); return this.tri(a, c, d, o); }
  /** Box standing on y, optionally tapered towards the top (tw, td). */
  box(w, h, d, x, y, z, o, tw = w, td = d) {
    const a = w / 2, b = d / 2, e = tw / 2, f = td / 2, p = [V(x - a, y, z + b), V(x + a, y, z + b), V(x + a, y, z - b), V(x - a, y, z - b), V(x - e, y + h, z + f), V(x + e, y + h, z + f), V(x + e, y + h, z - f), V(x - e, y + h, z - f)];
    this.quad(p[0], p[1], p[5], p[4], o).quad(p[1], p[2], p[6], p[5], o).quad(p[2], p[3], p[7], p[6], o).quad(p[3], p[0], p[4], p[7], o); if (e > 0.0005 && f > 0.0005) this.quad(p[4], p[5], p[6], p[7], o); return this;
  }
  /** Pitched roof with ridge along x and overhanging eaves. */
  gable(w, h, d, x, y, z, o, wall, over = 0.018) {
    const a = w / 2, b = d / 2, A = a + over, B = b + over, dy = (over * h) / b, t = 0.012, r1 = V(x - A, y + h, z), r2 = V(x + A, y + h, z), f1 = V(x - A, y - dy, z + B), f2 = V(x + A, y - dy, z + B), k1 = V(x - A, y - dy, z - B), k2 = V(x + A, y - dy, z - B), u = q => V(q.x, q.y + t, q.z);
    this.quad(u(f1), u(f2), u(r2), u(r1), o).quad(u(k2), u(k1), u(r1), u(r2), o); const e = { ...o, m: 0 };
    this.quad(f1, f2, u(f2), u(f1), e).quad(k2, k1, u(k1), u(k2), e).quad(f2, r2, u(r2), u(f2), e).quad(r2, k2, u(k2), u(r2), e).quad(r1, f1, u(f1), u(r1), e).quad(k1, r1, u(r1), u(k1), e);
    if (wall) { this.tri(V(x + a, y, z + b), V(x + a, y, z - b), V(x + a, y + h, z), wall); this.tri(V(x - a, y, z - b), V(x - a, y, z + b), V(x - a, y + h, z), wall); } return this;
  }
  hip(w, h, d, x, y, z, o, over = 0.018, ridge = 0.4) {
    const a = w / 2 + over, b = d / 2 + over, r = (w / 2) * ridge, p = [V(x - a, y, z + b), V(x + a, y, z + b), V(x + a, y, z - b), V(x - a, y, z - b)], q = [V(x - r, y + h, z), V(x + r, y + h, z)];
    this.quad(p[0], p[1], q[1], q[0], o).quad(p[2], p[3], q[0], q[1], o).tri(p[1], p[2], q[1], o).tri(p[3], p[0], q[0], o); return this;
  }
  cyl(r0, r1, h, n, x, y, z, o, cap = true, flat = false) {
    const sl = (r0 - r1) / (h || 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), p0 = V(x + ca * r0, y, z + sa * r0), p1 = V(x + cb * r0, y, z + sb * r0), q0 = V(x + ca * r1, y + h, z + sa * r1), q1 = V(x + cb * r1, y + h, z + sb * r1);
      const na = V(ca, sl, sa).normalize(), nb = V(cb, sl, sb).normalize(); if (flat) { const m = V(ca + cb, sl * 2, sa + sb).normalize(); na.copy(m); nb.copy(m); }
      if (r0 > 1e-4) { this.tri(p0, q0, p1, o, na, na, nb); } if (r1 > 1e-4) this.tri(q0, q1, p1, o, na, nb, nb); else if (r0 <= 1e-4) continue;
      if (cap && r1 > 1e-4) this.tri(q0, V(x, y + h, z), q1, o, V(0, 1, 0), V(0, 1, 0), V(0, 1, 0));
    } return this;
  }
  cone(r, h, n, x, y, z, o, flat) { return this.cyl(r, 0, h, n, x, y, z, o, false, flat); }
  dome(r, h, n, x, y, z, o, rows = 4) {
    for (let j = 0; j < rows; j++) { const a0 = (j / rows) * Math.PI / 2, a1 = ((j + 1) / rows) * Math.PI / 2, R0 = Math.cos(a0) * r, R1 = Math.cos(a1) * r, y0 = Math.sin(a0) * h, y1 = Math.sin(a1) * h; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, P = (R, Y, t) => V(x + Math.cos(t) * R, y + Y, z + Math.sin(t) * R), Nn = (al, t) => V(Math.cos(t) * Math.cos(al), Math.sin(al) * r / h, Math.sin(t) * Math.cos(al)).normalize(); this.tri(P(R0, y0, a), P(R1, y1, a), P(R0, y0, b), o, Nn(a0, a), Nn(a1, a), Nn(a0, b)); if (R1 > 1e-3) this.tri(P(R1, y1, a), P(R1, y1, b), P(R0, y0, b), o, Nn(a1, a), Nn(a1, b), Nn(a0, b)); } } return this;
  }
  /** Lumpy sphere: foliage, rocks, smoke, animals. `soft` bends normals upward for leafy shading; `lo` darkens the underside. */
  blob(r, x, y, z, o, { d = 1, j = 0.16, sx = 1, sy = 1, sz = 1, soft = 0, lo = 0.62, seed = 1, flat = false } = {}) {
    const S = icosphere(d), ps = S.map(q => { const k = 1 + (h3(Math.round(q.x * 50) + seed, Math.round(q.y * 50), Math.round(q.z * 50)) - 0.5) * 2 * j; return V(x + q.x * r * sx * k, y + q.y * r * sy * k, z + q.z * r * sz * k); });
    for (let i = 0; i < S.length; i += 3) {
      const n = [0, 1, 2].map(k => V(S[i + k].x / sx, S[i + k].y / sy + soft, S[i + k].z / sz).normalize()); if (flat) { const f = V().subVectors(ps[i + 1], ps[i]).cross(V().subVectors(ps[i + 2], ps[i])).normalize(); n[0] = n[1] = n[2] = f; }
      for (let k = 0; k < 3; k++) this.v(ps[i + k], n[k], o, lo + (1 - lo) * (S[i + k].y * 0.5 + 0.5));
    } return this;
  }
  /** Flat window or door panel facing +z at depth z. */
  panel(w, h, x, y, z, o) { return this.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), o); }
  build() {
    const g = new THREE.BufferGeometry(), n = this.P.length / 3, C = new Float32Array(this.C); if (this.ao) for (let i = 0; i < n; i++) { const y = this.P[i * 3 + 1], k = 0.72 + 0.28 * Math.min(1, Math.max(0, y / this.ao)); C[i * 3] *= k; C[i * 3 + 1] *= k; C[i * 3 + 2] *= k; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(new Float32Array(this.F), 4)); g.computeBoundingSphere(); return g;
  }
}
export { V as vec };
