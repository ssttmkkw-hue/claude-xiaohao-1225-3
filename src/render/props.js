// Instanced models. Props are placed once and animated on the GPU; Actors are rewritten every frame.
import * as THREE from '../../vendor/three.min.js';
import { propMaterial, propDepth, U } from './shaders.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), cols = new Map();
export const color = h => { if (h && h.isColor) return h; let c = cols.get(h); if (!c) cols.set(h, (c = new THREE.Color(h || '#ffffff'))); return c; };
const DOUBLE = new Set(['bird', 'glasshouse', 'glass', 'station', 'factory', 'airport']), NOSHADOW = new Set(['tuft', 'flower', 'puff', 'spark', 'bird', 'cloud', 'fishes']);

class Batch {
  constructor(owner, name, geo) { this.o = owner; this.name = name; this.geo = geo; this.cap = 0; this.mesh = null; this.n = 0; }
  grow(n) {
    if (n <= this.cap) return; const cap = Math.max(16, Math.ceil(n * 1.35)), old = this.mesh, g = this.geo; if (old) { this.o.group.remove(old); old.dispose(); } const mt = this.o.mat(this.name), m = new THREE.InstancedMesh(g, mt, cap); m.frustumCulled = false; m.castShadow = !NOSHADOW.has(this.name) && !this.o.fade; m.receiveShadow = !this.o.fade; m.customDepthMaterial = this.o.depth; m.instanceMatrix.setUsage(this.o.usage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(this.o.usage);
    g.setAttribute('iFx', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(this.o.usage)); this.fx = g.attributes.iFx.array; this.mx = m.instanceMatrix.array; this.cl = m.instanceColor.array; if (this.o.order) m.renderOrder = this.o.order; this.mesh = m; this.cap = cap; this.o.group.add(m);
  }
  put(i, x, y, z, rx, ry, rz, sx, sy, sz, c, birth, seed, mode, br) { E.set(rx, ry, rz, 'YXZ'); M.compose(P.set(x, y, z), Q.setFromEuler(E), S.set(sx, sy, sz)); M.toArray(this.mx, i * 16); this.cl[i * 3] = c.r; this.cl[i * 3 + 1] = c.g; this.cl[i * 3 + 2] = c.b; const k = i * 4; this.fx[k] = birth; this.fx[k + 1] = seed; this.fx[k + 2] = mode; this.fx[k + 3] = br; }
  done(n) { const m = this.mesh; if (!m) return; m.count = n; m.visible = n > 0; for (const [a, z] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [this.geo.attributes.iFx, 4]]) { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * z); a.needsUpdate = true; } } }
}
class Layer {
  constructor(scene, models, usage, opt = {}) { this.models = models; this.usage = usage; this.group = new THREE.Group(); this.fade = opt.fade; this.order = opt.order; scene.add(this.group); this.mats = [propMaterial(opt), propMaterial({ ...opt, double: 1 })]; this.depth = propDepth(); this.b = {}; }
  mat(n) { return this.mats[DOUBLE.has(n) ? 1 : 0]; }
  batch(n) {
    if (this.b[n]) return this.b[n]; const src = this.models[n], g = new THREE.BufferGeometry(); if (!src) throw new Error('No model ' + n);
    for (const a in src.attributes) if (a !== 'iFx') g.setAttribute(a, src.attributes[a]); return (this.b[n] = new Batch(this, n, g));
  }
  dispose() { for (const k in this.b) { this.b[k].geo.dispose(); if (this.b[k].mesh) this.b[k].mesh.dispose(); } this.group.removeFromParent(); this.mats.forEach(m => m.dispose()); }
}

/** Static scenery, grouped by owner so one town or tile can be rebuilt on its own. New pieces grow into place. */
export class Props extends Layer {
  constructor(scene, models) { super(scene, models, THREE.DynamicDrawUsage); this.own = new Map(); this.by = {}; this.dirty = new Set(); }
  set(key, items, instant) {
    const old = this.own.get(key), prev = new Map(), now = U.uTime.value; if (old) for (const it of old) { prev.set(it.n + it.x.toFixed(2) + it.z.toFixed(2), it.b); this.dirty.add(it.n); } let k = 0; const names = new Set();
    for (const it of items) { const b = prev.get(it.n + it.x.toFixed(2) + it.z.toFixed(2)); it.b = b !== undefined ? b : instant ? -99 : now + 0.05 + (k++ % 40) * 0.035; names.add(it.n); this.dirty.add(it.n); } if (old) for (const it of old) this.by[it.n]?.delete(key); for (const n of names) (this.by[n] ||= new Map()).set(key, items); if (items.length) this.own.set(key, items); else this.own.delete(key);
  }
  commit() {
    for (const n of this.dirty) {
      const m = this.by[n], b = this.batch(n); let c = 0; if (m) for (const l of m.values()) for (const it of l) if (it.n === n) c++; if (!c) { b.all = null; b.done(0); continue; }
      // the full list lives in plain arrays; only what the camera can see is copied to the GPU
      const A = (b.all = { n: c, mx: new Float32Array(c * 16), cl: new Float32Array(c * 3), fx: new Float32Array(c * 4) }); let i = 0, keep = [b.mx, b.cl, b.fx]; b.mx = A.mx; b.cl = A.cl; b.fx = A.fx;
      for (const l of m.values()) for (const it of l) if (it.n === n) { const s = it.s ?? 1; b.put(i++, it.x, it.y, it.z, it.rx || 0, it.r || 0, it.rz || 0, s * (it.sx || 1), s * (it.sy || 1), s * (it.sz || it.sx || 1), color(it.c), it.b, it.q ?? ((it.x * 7.3 + it.z * 3.1) % 1 + 1) % 1, it.m || 0, it.v ?? 1); } [b.mx, b.cl, b.fx] = keep; b.grow(c); this.stale = this.stale || new Set(); this.stale.add(n);
    } this.dirty.clear();
  }
  /** Keep on the GPU only the pieces standing in or near the visible ground. Runs when the camera has moved a little or something was built. */
  cull(stage) {
    const v = stage.v, at = stage.cam.position, l = (this.last ||= { x: 1e9, z: 0, d: 1, yaw: 0, w: 0, t: 0 }), moved = Math.abs(at.x - l.x) + Math.abs(at.z - l.z) > 0.7 || Math.abs(v.d / l.d - 1) > 0.05 || Math.abs(v.yaw - l.yaw) > 0.05 || Math.abs(stage.tilt - l.t) > 0.05 || l.w !== stage.w; if (!moved && !(this.stale && this.stale.size)) return;
    if (moved) { Object.assign(l, { x: at.x, z: at.z, d: v.d, yaw: v.yaw, w: stage.w, t: stage.tilt }); const q = [[0, 0], [stage.w, 0], [stage.w, stage.hh], [0, stage.hh]].map(c => stage.pick(...c)); this.ed = null; if (q.every(Boolean)) { const cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2; this.ed = q.map((a, i) => { const b = q[(i + 1) % 4], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; let nx = -dz / L, nz = dx / L, o = -(a[0] * nx + a[1] * nz); if (cx * nx + cz * nz + o < 0) { nx = -nx; nz = -nz; o = -o; } return [nx, nz, o + 2.6 + v.d * 0.05]; }); } }
    const E = this.ed, names = moved ? Object.keys(this.b) : this.stale; for (const n of names) {
      const b = this.b[n], A = b.all; if (!A || !b.mesh) continue; if (v.d > (FAR[n] || 1e9)) { b.done(0); continue; } let k = 0; const { mx, cl, fx } = A; for (let i = 0; i < A.n; i++) { const o = i * 16, x = mx[o + 12], z = mx[o + 14]; if (E && (x * E[0][0] + z * E[0][1] + E[0][2] < 0 || x * E[1][0] + z * E[1][1] + E[1][2] < 0 || x * E[2][0] + z * E[2][1] + E[2][2] < 0 || x * E[3][0] + z * E[3][1] + E[3][2] < 0)) continue; const p = k * 16; for (let j = 0; j < 16; j++) b.mx[p + j] = mx[o + j]; b.cl[k * 3] = cl[i * 3]; b.cl[k * 3 + 1] = cl[i * 3 + 1]; b.cl[k * 3 + 2] = cl[i * 3 + 2]; for (let j = 0; j < 4; j++) b.fx[k * 4 + j] = fx[i * 4 + j]; k++; } b.done(k);
    } if (this.stale) this.stale.clear();
  }
}
/** Tiny things that vanish into the painting from far away. */
const FAR = { tuft: 19, flower: 19, reed: 22, fence: 32, hay: 32, pebble: 22 };
/** Everything that moves. Call begin(), add() each model, end(). */
export class Actors extends Layer {
  constructor(scene, models, opt) { super(scene, models, THREE.StreamDrawUsage, opt); }
  begin() { for (const k in this.b) this.b[k].n = 0; }
  add(n, x, y, z, ry = 0, s = 1, c = '#ffffff', o) { const b = this.batch(n); if (b.n >= b.cap) { const keep = b.mesh ? [b.mx.slice(0, b.n * 16), b.cl.slice(0, b.n * 3), b.fx.slice(0, b.n * 4)] : null; b.grow(b.n + 24); if (keep) { b.mx.set(keep[0]); b.cl.set(keep[1]); b.fx.set(keep[2]); } } b.put(b.n++, x, y, z, o?.rx || 0, ry, o?.rz || 0, s * (o?.sx || 1), s * (o?.sy || 1), s * (o?.sz || 1), color(c), -99, o?.q ?? 0.5, o?.m ?? 1, o?.a ?? 1); }
  end() { for (const k in this.b) this.b[k].done(this.b[k].n); }
}
