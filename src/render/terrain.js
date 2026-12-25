// The ground itself: one continuous heightfield grown from the hex tiles, carved by rivers and painted by its climate.
import * as THREE from '../../vendor/three.min.js';
import { makeNoise, smooth, clamp, lerp, hash2, SQ3 } from '../core/util.js';
import { U, PAPER, terrainMaterial, skirtMaterial, waterMaterial, riverMaterial, terrainDepth } from './shaders.js';

const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const COL = { grass: lin('#7c9f55'), plains: lin('#b9a765'), desert: lin('#dcb883'), tundra: lin('#a09f82'), snow: lin('#edf2f5'), coast: lin('#d9c48e'), ocean: lin('#5f8f86'), forest: lin('#5c7f45'), jungle: lin('#4a7a44'), oasis: lin('#7ba256'), hill: lin('#929a5e'), rock: lin('#8f867a') };
const land = t => t.t !== 'ocean' && t.t !== 'coast';

export function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4), per = (x, y, f, s) => { const X = x * f / S, Y = y * f / S, xi = Math.floor(X), yi = Math.floor(Y), fx = X - xi, fy = Y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => hash2(((a % f) + f) % f, ((b % f) + f) % f, s); return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; let a = 0, b = 0, w = 0.5; for (let o = 0; o < 5; o++) { a += w * per(x, y, 4 << o, 11 + o); b += w * per(x, y, 6 << o, 41 + o); w *= 0.5; } const k = v => clamp((v - 0.5) * 1.75 + 0.5, 0, 1) * 255; d[i] = k(a); d[i + 1] = k(b); d[i + 2] = clamp(per(x, y, 128, 71) * 0.6 + per(x, y, 64, 72) * 0.4, 0, 1) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export class Terrain {
  constructor(state, grid, quality) {
    this.s = state; this.g = grid; this.group = new THREE.Group(); this.q = quality; this.falls = [];
    const step = (this.step = quality.step); this.x0 = -0.62; this.x1 = SQ3 * (grid.W - 0.5) + 0.62; this.z0 = -0.8; this.z1 = 1.5 * (grid.H - 1) + 0.8;
    this.nx = Math.round((this.x1 - this.x0) / step) + 1; this.nz = Math.round((this.z1 - this.z0) / step) + 1; this.dx = (this.x1 - this.x0) / (this.nx - 1); this.dz = (this.z1 - this.z0) / (this.nz - 1);
    this.w = this.x1 - this.x0; this.d = this.z1 - this.z0; this.cx = (this.x0 + this.x1) / 2; this.cz = (this.z0 + this.z1) / 2; U.uWorld.value.set(this.x0, this.z0, 1 / this.w, 1 / this.d); U.uGrid.value.set(grid.W, grid.H);
    this.noise = makeNoise(state.seed + 5); this.noise2 = makeNoise(state.seed + 77); this.h = new Float32Array(this.nx * this.nz); this.col = new Float32Array(this.nx * this.nz * 3); this.aT = new Float32Array(this.nx * this.nz * 4); this.riv = new Float32Array(this.nx * this.nz).fill(9);
    this.field(); this.rivers(); this.mesh(); this.water(); this.base(); this.fogInit(); this.tileInit(); this.paintInit();
  }
  tileNear(x, z) { const g = this.g, i = g.at(x, z); if (i >= 0) return i; const r = clamp(Math.round(z / 1.5), 0, g.H - 1), c = clamp(Math.round(x / SQ3 - 0.5 * (r & 1)), 0, g.W - 1); return r * g.W + c; }

  /** Blend the seven nearest tiles into height, colour and surface character. */
  field() {
    const { nx, nz, g, noise: N, noise2: M } = this, T = this.s.tiles, R2 = 1.72 * 1.72;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = this.x0 + i * this.dx, z = this.z0 + j * this.dz, n1 = N.fbm(x * 1.05, z * 1.05, 3), n2 = N.fbm(x * 1.05 + 31, z * 1.05 + 57, 3), wx = x + (n1 - 0.5) * 1.05, wz = z + (n2 - 0.5) * 1.05, c = this.tileNear(wx, wz);
      let W = 0, L = 0, hl = 0, dp = 0, mt = 0, hi = 0, r = 0, gg = 0, b = 0, sn = 0, ds = 0, fo = 0, lw = 0;
      for (let q = -1; q < 6; q++) {
        const a = q < 0 ? c : g.nb[c * 6 + q]; if (a < 0) continue; const ddx = wx - g.x[a], ddz = wz - g.z[a]; let w = 1 - (ddx * ddx + ddz * ddz) / R2; if (q < 0 && w < 0.001) w = 0.001; if (w <= 0) continue; w *= w; const t = T[a]; W += w;
        if (land(t)) { L += w; hl += w * (t.e === 2 ? 0.62 : t.e === 1 ? 0.36 : 0.17); if (t.e === 2) mt += w; if (t.e === 1) hi += w; const base = COL[t.t], f = t.f ? COL[t.f] : null, m = t.f === 'forest' && t.t === 'snow' ? 0.25 : f ? 0.62 : 0, hc = t.e === 1 && t.t !== 'desert' && t.t !== 'snow' ? 0.35 : 0; for (let e = 0; e < 3; e++) { let v = base[e]; if (hc) v = lerp(v, COL.hill[e], hc); if (m) v = lerp(v, f[e], m); if (e === 0) r += w * v; else if (e === 1) gg += w * v; else b += w * v; } if (t.t === 'snow') sn += w; else if (t.t === 'tundra') sn += w * 0.3; if (t.t === 'desert') ds += w; if (f) fo += w; lw += w; } else dp += w * (t.t === 'ocean' ? 0.85 : t.lm ? 0.05 : 0.34);
      }
      L /= W; const n3 = N.fbm(x * 2.6 + 9, z * 2.6, 3) - 0.5; let h; const s = L - 0.5 + n3 * 0.13;
      if (lw > 0) { hl /= lw; mt /= lw; hi /= lw; r /= lw; gg /= lw; b /= lw; sn /= lw; ds /= lw; fo /= lw; } else { r = COL.coast[0]; gg = COL.coast[1]; b = COL.coast[2]; }
      if (s > 0) {
        const up = smooth(0, 0.34, s); h = 0.02 + hl * up + n3 * 0.055 * up; if (hi > 0) h += hi * up * (0.05 + 0.34 * Math.pow(M.fbm(x * 0.95 + 3, z * 0.95 + 8, 3), 1.6)); if (ds > 0) h += ds * up * 0.05 * Math.sin((x * 0.8 + z * 1.4 + n1 * 3) * 3.1) * (1 - mt);
        if (mt > 0.02) { const e = Math.pow(smooth(0.05, 0.95, mt), 1.35), rg = M.ridge(x * 0.62 + 20, z * 0.62 + 40, 4), rg2 = M.ridge(x * 1.9, z * 1.9 + 7, 3); h += e * up * (0.34 + rg * 1.35 + (rg2 - 0.4) * 0.3 * (0.4 + e)); }
      } else h = 0.02 - (0.02 + dp / Math.max(1e-6, W - lw) * smooth(0, 0.42, -s) + 0.05 * smooth(0, 0.12, -s)) + n3 * 0.05 * smooth(0, 0.3, -s);
      this.h[k] = h; const v = 0.94 + n1 * 0.12, o = k * 3; this.col[o] = r * v; this.col[o + 1] = gg * v; this.col[o + 2] = b * v; const a = k * 4; this.aT[a] = sn; this.aT[a + 1] = clamp(mt * 1.2, 0, 1); this.aT[a + 2] = 0; this.aT[a + 3] = ds;
    }
  }

  rivers() {
    const N = this.noise, pos = [], nor = [], flow = [], idx = [], list = [...this.s.rivers].sort((a, b) => a.join - b.join || b.pts.length - a.pts.length); this.riverPts = [];
    for (const R of list) {
      const P = R.pts, C = []; const n = P.length; if (n < 2) continue;
      // wander a little between the hex corners
      const ctl = [P[0]]; for (let i = 0; i + 1 < n; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], k = (hash2(ax * 90, az * 90, 3) - 0.5) * 0.34; ctl.push([(ax + bx) / 2 - (bz - az) * k, (az + bz) / 2 + (bx - ax) * k]); if (i + 2 < n) ctl.push([lerp(bx, (ax + P[i + 2][0]) / 2, 0.24), lerp(bz, (az + P[i + 2][1]) / 2, 0.24)]); else ctl.push(P[i + 1]); }
      for (let i = 0; i + 1 < ctl.length; i++) { const p0 = ctl[Math.max(0, i - 1)], p1 = ctl[i], p2 = ctl[i + 1], p3 = ctl[Math.min(ctl.length - 1, i + 2)], m = 9; for (let q = 0; q < m; q++) { const t = q / m, t2 = t * t, t3 = t2 * t, f = e => 0.5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t2 + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t3); C.push([f(0), f(1)]); } } C.push(ctl[ctl.length - 1]);
      const H = []; let floor = 0.004; if (R.join && this.riverPts.length) { const e = C[C.length - 1]; let bd = 9; for (const q of this.riverPts) { const d = Math.hypot(q[0] - e[0], q[1] - e[1]); if (d < bd) { bd = d; floor = q[2]; } } }
      let hv = this.heightAt(C[0][0], C[0][1]) - 0.045; for (let i = 0; i < C.length; i++) { hv = Math.min(hv, Math.max(floor, this.heightAt(C[i][0], C[i][1]) - 0.05)); H.push(Math.max(hv, floor)); }
      for (let r = 0; r < 2; r++) for (let i = 1; i + 1 < H.length; i++) H[i] = Math.min(H[i - 1], (H[i - 1] + H[i] * 2 + H[i + 1]) / 4);
      const base = pos.length / 3; let len = 0; const L = C.length;
      for (let i = 0; i < L; i++) {
        const [x, z] = C[i], a = C[Math.max(0, i - 1)], b = C[Math.min(L - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const u = i / (L - 1), hw = lerp(0.045, R.join ? 0.072 : 0.098, Math.min(1, u * 1.3 + 0.05)), wid = hw + 0.075; if (i) len += Math.hypot(x - C[i - 1][0], z - C[i - 1][1]);
        const drop = i ? (H[i - 1] - H[i]) / Math.max(0.02, Math.hypot(x - C[i - 1][0], z - C[i - 1][1])) : 0, y = H[i], end = R.join ? 1 : smooth(L - 1, L - 8, i); this.riverPts.push([x, z, y, hw]);
        for (const s of [-1, 1]) { pos.push(x - tz * s * wid, y, z + tx * s * wid); nor.push(0, 1, 0); flow.push(s * wid / hw, len, clamp(drop, 0, 3), end); }
        if (i) { const q = base + i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } if (drop > 0.9 && y > 0.1 && !this.falls.some(f => Math.hypot(f[0] - x, f[2] - z) < 0.5)) this.falls.push([x, y, z, tx, tz]);
        // carve the bed and slope the banks
        const rad = 0.46, i0 = Math.max(0, Math.floor((x - rad - this.x0) / this.dx)), i1 = Math.min(this.nx - 1, Math.ceil((x + rad - this.x0) / this.dx)), j0 = Math.max(0, Math.floor((z - rad - this.z0) / this.dz)), j1 = Math.min(this.nz - 1, Math.ceil((z + rad - this.z0) / this.dz));
        for (let jj = j0; jj <= j1; jj++) for (let ii = i0; ii <= i1; ii++) { const gx = this.x0 + ii * this.dx, gz = this.z0 + jj * this.dz, d = Math.hypot(gx - x, gz - z), k = jj * this.nx + ii; if (d < this.riv[k]) this.riv[k] = d; if (d > rad) continue; const bk = smooth(hw * 0.75, hw + 0.24, d), tg = lerp(y - 0.075, Math.max(this.h[k], y + 0.012 * smooth(hw, hw + 0.05, d)), bk); if (tg < this.h[k] || d < hw * 1.1) this.h[k] = Math.min(this.h[k], tg); }
      }
    }
    for (let k = 0; k < this.riv.length; k++) if (this.riv[k] < 0.5) this.aT[k * 4 + 2] = smooth(0.42, 0.1, this.riv[k]);
    if (!pos.length) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4)); geo.setIndex(idx); const m = (this.riverMesh = new THREE.Mesh(geo, riverMaterial())); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 2; this.group.add(m);
  }

  heightAt(x, z) { const { nx, nz, h } = this, u = clamp((x - this.x0) / this.dx, 0, nx - 1.001), v = clamp((z - this.z0) / this.dz, 0, nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b; }
  riverDist(x, z) { const i = clamp(Math.round((x - this.x0) / this.dx), 0, this.nx - 1), j = clamp(Math.round((z - this.z0) / this.dz), 0, this.nz - 1); return this.riv[j * this.nx + i]; }
  slopeAt(x, z) { const e = 0.09; return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e); }

  mesh() {
    const { nx, nz } = this, n = nx * nz, pos = new Float32Array(n * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; pos[k * 3] = this.x0 + i * this.dx; pos[k * 3 + 1] = this.h[k]; pos[k * 3 + 2] = this.z0 + j * this.dz; if (i < nx - 1 && j < nz - 1) { const a = k, b = k + 1, c = k + nx, d = c + 1; if ((i + j) & 1) { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; } else { idx[q++] = a; idx[q++] = c; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = b; } } }
    const geo = (this.geo = new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aT', new THREE.BufferAttribute(this.aT, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); this.shade(0, 0, nx - 1, nz - 1);
    const m = (this.ground = new THREE.Mesh(geo, terrainMaterial())); m.customDepthMaterial = terrainDepth(); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; this.group.add(m);
    // cut sides
    const P = [], A = [], N = [], I = [], side = (list, nrm) => { const b = P.length / 3; list.forEach(k => { P.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2], pos[k * 3], -1.3, pos[k * 3 + 2]); A.push(1, 0); N.push(...nrm, ...nrm); }); for (let i = 0; i + 1 < list.length; i++) { const v = b + i * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }, rx = [...Array(nx).keys()], rz = [...Array(nz).keys()];
    side(rx.map(i => (nz - 1) * nx + i), [0, 0, 1]); side(rx.map(i => i).reverse(), [0, 0, -1]); side(rz.map(j => j * nx + nx - 1).reverse(), [1, 0, 0]); side(rz.map(j => j * nx), [-1, 0, 0]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); sg.setAttribute('aTop', new THREE.Float32BufferAttribute(A, 1)); sg.setIndex(I); const sm = new THREE.Mesh(sg, skirtMaterial()); sm.receiveShadow = true; sm.frustumCulled = false; this.group.add(sm);
  }
  /** Recompute normals, baked ambient occlusion and colour for a region of the grid. */
  shade(i0, j0, i1, j1) {
    const { nx, nz, h, geo } = this, nor = geo.attributes.normal.array, col = geo.attributes.color.array, at = (i, j) => h[clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)], r1 = Math.max(1, Math.round(0.16 / this.step)), r2 = Math.max(2, Math.round(0.42 / this.step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * nx + i, nxv = at(i - 1, j) - at(i + 1, j), nzv = at(i, j - 1) - at(i, j + 1), ny = 2 * this.dx, l = Math.hypot(nxv, ny, nzv); nor[k * 3] = nxv / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nzv / l; const c = h[k]; let o1 = 0, o2 = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { o1 += Math.max(0, at(i + Math.round(a * r1), j + Math.round(b * r1)) - c); o2 += Math.max(0, at(i + Math.round(a * r2), j + Math.round(b * r2)) - c); }
      const ao = clamp(1 - (o1 / 8) * 1.5 - (o2 / 8) * 0.85, 0.42, 1); col[k * 3] = this.col[k * 3] * ao; col[k * 3 + 1] = this.col[k * 3 + 1] * ao; col[k * 3 + 2] = this.col[k * 3 + 2] * lerp(1, ao, 0.88);
    }
  }
  /** Level the ground for a town square or a wonder. */
  flatten(x, z, rad, y) {
    if (y === undefined) { let s = 0, n = 0; for (let a = 0; a < 6.28; a += 0.6) { s += this.heightAt(x + Math.cos(a) * rad * 0.5, z + Math.sin(a) * rad * 0.5); n++; } y = Math.max(0.09, s / n); }
    const e = rad * 1.55, i0 = clamp(Math.floor((x - e - this.x0) / this.dx), 0, this.nx - 1), i1 = clamp(Math.ceil((x + e - this.x0) / this.dx), 0, this.nx - 1), j0 = clamp(Math.floor((z - e - this.z0) / this.dz), 0, this.nz - 1), j1 = clamp(Math.ceil((z + e - this.z0) / this.dz), 0, this.nz - 1), pos = this.geo.attributes.position.array;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i, d = Math.hypot(this.x0 + i * this.dx - x, this.z0 + j * this.dz - z); if (d > e || this.riv[k] < 0.24 || this.h[k] < 0.03) continue; const w = smooth(e, rad * 0.75, d) * smooth(0.24, 0.42, this.riv[k]); this.h[k] = lerp(this.h[k], y, w * 0.94); pos[k * 3 + 1] = this.h[k]; }
    this.shade(Math.max(0, i0 - 4), Math.max(0, j0 - 4), Math.min(this.nx - 1, i1 + 4), Math.min(this.nz - 1, j1 + 4)); for (const a of ['position', 'normal', 'color']) this.geo.attributes[a].needsUpdate = true; this.dirtyH = true;
  }

  water() {
    const nx = Math.round(this.w / 0.5), nz = Math.round(this.d / 0.5), g = new THREE.PlaneGeometry(this.w, this.d, nx, nz); g.rotateX(-Math.PI / 2); g.translate(this.cx, 0, this.cz); const n = g.attributes.position.count, P = [...g.attributes.position.array], N = [...g.attributes.normal.array], A = Array(n).fill(0), I = [...g.index.array];
    const side = (ax, az, bx, bz, nr) => { const len = Math.hypot(bx - ax, bz - az), m = Math.ceil(len / 0.35); for (let i = 0; i <= m; i++) { const x = lerp(ax, bx, i / m), z = lerp(az, bz, i / m), hb = Math.min(0, this.heightAt(x, z)), b = P.length / 3; P.push(x, 0, z, x, hb, z); N.push(...nr, ...nr); A.push(1, 1); if (i) I.push(b - 2, b - 1, b, b - 1, b + 1, b); } }, e = 0.004;
    side(this.x0, this.z1 + e, this.x1, this.z1 + e, [0, 0, 1]); side(this.x1, this.z0 - e, this.x0, this.z0 - e, [0, 0, -1]); side(this.x1 + e, this.z1, this.x1 + e, this.z0, [1, 0, 0]); side(this.x0 - e, this.z0, this.x0 - e, this.z1, [-1, 0, 0]);
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); w.setAttribute('aSide', new THREE.Float32BufferAttribute(A, 1)); w.setIndex(I);
    const hd = (this.hd = new Uint16Array(this.nx * this.nz)), t = (this.hTex = new THREE.DataTexture(hd, this.nx, this.nz, THREE.RedFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; this.pushHeights(); U.uHeight.value = t; const m = new THREE.Mesh(w, waterMaterial()); m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 1; this.group.add(m); this.sea = m;
  }
  pushHeights() { for (let k = 0; k < this.h.length; k++) this.hd[k] = THREE.DataUtils.toHalfFloat(this.h[k]); this.hTex.needsUpdate = true; this.dirtyH = false; }

  /** Walnut tray and brass trim: this is a model on a table, after all. */
  base() {
    const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#6b4630' }); wood.onBeforeCompile = sh => { sh.uniforms.uNoise = U.uNoise; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*vec4(position,1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; varying vec3 vQ;').replace('#include <color_fragment>', 'float gx=abs(fract(vQ.x*.001)-.5); vec4 a=texture2D(uNoise,vec2(vQ.x*.05+vQ.z*.012,(vQ.z+vQ.y)*.9)), b=texture2D(uNoise,vec2((vQ.x+vQ.y)*.9,vQ.z*.05)); diffuseColor.rgb*=.62+.75*mix(a.g,b.g,step(.5,fract(gx)));'); };
    const brass = new THREE.MeshLambertMaterial({ color: '#c79a4b' }), bar = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.receiveShadow = true; q.castShadow = true; g.add(q); }, W = this.w, D = this.d, t = 0.55, y = -1.18;
    bar(W + t * 2, 0.62, t, this.cx, y, this.z1 + t / 2 + 0.01, wood); bar(W + t * 2, 0.62, t, this.cx, y, this.z0 - t / 2 - 0.01, wood); bar(t, 0.62, D, this.x1 + t / 2 + 0.01, y, this.cz, wood); bar(t, 0.62, D, this.x0 - t / 2 - 0.01, y, this.cz, wood); bar(W + 0.12, 0.05, 0.07, this.cx, y + 0.325, this.z1 + 0.05, brass); bar(W + 0.12, 0.05, 0.07, this.cx, y + 0.325, this.z0 - 0.05, brass); bar(0.07, 0.05, D + 0.12, this.x1 + 0.05, y + 0.325, this.cz, brass); bar(0.07, 0.05, D + 0.12, this.x0 - 0.05, y + 0.325, this.cz, brass);
    const table = new THREE.Mesh(new THREE.CircleGeometry(170, 64), (this.tableMat = new THREE.MeshLambertMaterial({ color: '#7d9aa0' }))); table.rotation.x = -Math.PI / 2; table.position.set(this.cx, -1.5, this.cz); table.receiveShadow = true; g.add(table); this.group.add(g);
  }

  /* ---------------- Exploration map ---------------- */
  fogInit() {
    const w = (this.fw = Math.min(256, Math.round(this.w * 4.5))), h = (this.fh = Math.min(256, Math.round(this.d * 4.5))); this.fIdx = new Int16Array(w * h); this.fCur = new Float32Array(w * h); this.fTo = new Float32Array(w * h); this.fTmp = new Float32Array(w * h); this.fData = new Uint8Array(w * h * 2); this.cCur = new Float32Array(w * h); this.cTo = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = this.x0 + ((i + 0.5) / w) * this.w, z = this.z0 + ((j + 0.5) / h) * this.d; this.fIdx[j * w + i] = this.tileNear(x + (this.noise.n2(x * 1.4, z * 1.4) - 0.5) * 0.8, z + (this.noise.n2(x * 1.4 + 50, z * 1.4) - 0.5) * 0.8); }
    const t = (this.fogTex = new THREE.DataTexture(this.fData, w, h, THREE.RGFormat)); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uFog.value = t; this.fogMoving = false;
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = Math.round((2048 * this.d) / this.w); drawMap(cv, this.s.seed); const mt = new THREE.CanvasTexture(cv); mt.colorSpace = THREE.SRGBColorSpace; mt.flipY = false; mt.anisotropy = 4; U.uMap.value = mt; this.mapTex = mt;
  }
  setExplored(bit, instant) {
    const { fw: w, fh: h, fIdx, fTo, fTmp } = this, T = this.s.tiles; for (let k = 0; k < fTo.length; k++) fTo[k] = T[fIdx[k]].ex & bit ? 1 : 0;
    for (let r = 0; r < 2; r++) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let d = -2; d <= 2; d++) { const q = i + d; if (q >= 0 && q < w) { s += fTo[j * w + q]; n++; } } fTmp[j * w + i] = s / n; } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let s = 0, n = 0; for (let d = -2; d <= 2; d++) { const q = j + d; if (q >= 0 && q < h) { s += fTmp[q * w + i]; n++; } } fTo[j * w + i] = s / n; } }
    this.fogMoving = true; if (instant) { this.fCur.set(fTo); this.update(0.001); }
  }
  update(dt) {
    if (this.fogMoving) { let mv = false; const k = 1 - Math.exp(-dt * 2.6); for (let i = 0; i < this.fCur.length; i++) { const d = this.fTo[i] - this.fCur[i]; if (Math.abs(d) > 0.004) { this.fCur[i] += d * k; mv = true; } else this.fCur[i] = this.fTo[i]; this.fData[i * 2] = this.fCur[i] * 255; } this.fogTex.needsUpdate = true; this.fogMoving = mv; }
    if (this.clearing) { let mv = false; const k = 1 - Math.exp(-dt * 7); for (let i = 0; i < this.cCur.length; i++) { const d = this.cTo[i] - this.cCur[i]; if (d) { if (Math.abs(d) > 0.01) { this.cCur[i] += d * k; mv = true; } else this.cCur[i] = this.cTo[i]; this.fData[i * 2 + 1] = this.cCur[i] * 255; } } this.fogTex.needsUpdate = true; this.clearing = mv; }
    if (this.dirtyH) this.pushHeights();
  }
  /** Undergrowth folds away beneath these circles [x, z, r], so armies are never lost among the trees. */
  setClear(list) {
    const { fw: w, fh: h, cTo } = this, sx = this.w / w, sz = this.d / h; cTo.fill(0); for (const [x, z, r] of list) { const R = r + 0.16, i0 = Math.max(0, Math.floor((x - R - this.x0) / sx)), i1 = Math.min(w - 1, Math.ceil((x + R - this.x0) / sx)), j0 = Math.max(0, Math.floor((z - R - this.z0) / sz)), j1 = Math.min(h - 1, Math.ceil((z + R - this.z0) / sz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(this.x0 + (i + 0.5) * sx - x, this.z0 + (j + 0.5) * sz - z), v = smooth(R + 0.08, R - 0.16, d); if (v > cTo[j * w + i]) cTo[j * w + i] = v; } } this.clearing = true;
  }
  shown(x, z) { const i = clamp(((x - this.x0) / this.w) * this.fw | 0, 0, this.fw - 1), j = clamp(((z - this.z0) / this.d) * this.fh | 0, 0, this.fh - 1); return this.fCur[j * this.fw + i] > 0.55; }

  /* ---------------- Per-tile data and painted ground ---------------- */
  tileInit() { const { W, H } = this.g; this.td = new Uint8Array(W * H * 4); const t = (this.tTex = new THREE.DataTexture(this.td, W, H, THREE.RGBAFormat)); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; U.uTile.value = t; }
  setTiles(ci) { const T = this.s.tiles; for (let i = 0; i < T.length; i++) { const t = T[i], k = i * 4; this.td[k] = t.ex & (1 << ci) ? t.o + 1 : 0; this.td[k + 2] = t.rd; this.td[k + 3] = t.imp === 'farm' || t.imp === 'plantation' ? 2 : t.u >= 0 || (t.c >= 0 && this.s.cities[t.c] && this.s.cities[t.c].at === i) || t.w ? 1 : 0; } this.tTex.needsUpdate = true; }
  highlight(map) { for (let i = 0; i < this.s.tiles.length; i++) this.td[i * 4 + 1] = (map && map.get(i)) || 0; this.tTex.needsUpdate = true; }
  paintInit() {
    const S = this.q.paint, w = S, h = Math.round((S * this.d) / this.w), mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }; this.pc = mk(); this.p2 = this.pc.getContext('2d'); this.pk = w / this.w; const t = (this.pTex = new THREE.CanvasTexture(this.pc)); t.flipY = false; t.anisotropy = 4; U.uPaint.value = t;
    const dot = (r, g, b) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${r},${g},${b},1)`); q.addColorStop(0.45, `rgba(${r},${g},${b},.62)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return c; }; this.dots = { ao: dot(0, 0, 255), soil: dot(0, 255, 0), road: dot(255, 0, 0) };
  }
  /** shadows: [x,z,r,a]; soils: [x,z,r]; roads: arrays of points with a width. */
  paint({ shadows, soils, roads, fields }) {
    const c = this.p2, k = this.pk, X = x => (x - this.x0) * k, Z = z => (z - this.z0) * k; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = '#000'; c.fillRect(0, 0, this.pc.width, this.pc.height); c.globalCompositeOperation = 'lighter';
    for (const [x, z, r, a = 1] of soils) { c.globalAlpha = a; c.drawImage(this.dots.soil, X(x - r), Z(z - r), r * 2 * k, r * 2 * k); }
    c.globalAlpha = 0.75; c.fillStyle = 'rgb(0,255,0)'; for (const [x, z, w, d, a] of fields) { c.save(); c.translate(X(x), Z(z)); c.rotate(-a); c.fillRect((-w / 2) * k, (-d / 2) * k, w * k, d * k); c.restore(); }
    c.lineCap = c.lineJoin = 'round'; for (const { p, w } of roads) for (const [m, a] of [[2.1, 0.28], [1.35, 0.4], [0.8, 0.6]]) { c.globalAlpha = a; c.strokeStyle = 'rgb(255,0,0)'; c.lineWidth = w * m * k; c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); }
    for (const [x, z, r, a = 0.5] of shadows) { c.globalAlpha = a; c.drawImage(this.dots.ao, X(x - r), Z(z - r), r * 2 * k, r * 2 * k); } c.globalAlpha = 1; this.pTex.needsUpdate = true;
  }
  dispose() { this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); for (const t of [this.fogTex, this.mapTex, this.tTex, this.pTex, this.hTex]) t.dispose(); }
}

/** An old chart: stained paper, rhumb lines, a compass rose and a ruled border. It never hints at the real land. */
function drawMap(cv, seed) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height, r = i => hash2(i, seed, 9); c.fillStyle = '#e4d2a6'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const x = r(i) * W, y = r(i + 100) * H, s = 60 + r(i + 200) * 260, g = c.createRadialGradient(x, y, 0, x, y, s), d = r(i + 300) < 0.55; g.addColorStop(0, d ? 'rgba(173,132,74,.13)' : 'rgba(255,245,214,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); }
  c.strokeStyle = 'rgba(120,84,48,.2)'; c.lineWidth = 1.2; const hubs = [[0.24, 0.3], [0.76, 0.66], [0.55, 0.12], [0.3, 0.86]]; for (const [hx, hy] of hubs) for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2; c.beginPath(); c.moveTo(hx * W, hy * H); c.lineTo(hx * W + Math.cos(t) * W * 1.5, hy * H + Math.sin(t) * W * 1.5); c.stroke(); }
  const rose = (x, y, R) => { c.save(); c.translate(x, y); c.strokeStyle = 'rgba(106,70,40,.55)'; c.lineWidth = 2; for (const k of [1, 0.93, 0.42]) { c.beginPath(); c.arc(0, 0, R * k, 0, 7); c.stroke(); } for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * Math.PI * 2); const L = R * (i % 4 === 0 ? 1.16 : i % 2 === 0 ? 0.86 : 0.6), w = R * (i % 4 === 0 ? 0.13 : 0.08); c.beginPath(); c.moveTo(0, -L); c.lineTo(w, -w * 1.6); c.lineTo(0, 0); c.fillStyle = 'rgba(106,70,40,.72)'; c.fill(); c.beginPath(); c.moveTo(0, -L); c.lineTo(-w, -w * 1.6); c.lineTo(0, 0); c.fillStyle = 'rgba(246,232,196,.9)'; c.fill(); c.stroke(); c.restore(); } c.restore(); }; rose(hubs[0][0] * W, hubs[0][1] * H, H * 0.1); rose(hubs[1][0] * W, hubs[1][1] * H, H * 0.075);
  c.strokeStyle = 'rgba(106,70,40,.34)'; c.lineWidth = 2; for (let i = 0; i < 64; i++) { const x = r(i + 500) * W, y = r(i + 600) * H, s = 9 + r(i + 700) * 9; if (r(i + 800) < 0.5) for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + k * s * 1.5, y, s * 0.75, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else { c.beginPath(); c.moveTo(x - s, y + s * 0.7); c.quadraticCurveTo(x - s * 0.2, y - s, x, y - s); c.quadraticCurveTo(x + s * 0.3, y - s * 0.7, x + s, y + s * 0.7); c.stroke(); for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + k * s * 0.18, y - s + k * s * 0.35); c.lineTo(x + k * s * 0.26 + 2, y + s * 0.5); c.stroke(); } } }
  const m = 20; c.strokeStyle = 'rgba(106,70,40,.65)'; c.lineWidth = 3; c.strokeRect(m, m, W - 2 * m, H - 2 * m); c.lineWidth = 1.5; c.strokeRect(m + 15, m + 15, W - 2 * m - 30, H - 2 * m - 30); c.fillStyle = 'rgba(106,70,40,.6)'; for (let i = 0; i * 64 < W - 2 * m; i++) if (i % 2) { c.fillRect(m + i * 64, m, 64, 15); c.fillRect(m + i * 64, H - m - 15, 64, 15); } for (let i = 0; i * 64 < H - 2 * m; i++) if (i % 2) { c.fillRect(m, m + i * 64, 15, 64); c.fillRect(W - m - 15, m + i * 64, 15, 64); }
}
export { PAPER };
