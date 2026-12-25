// Renderer, light, camera and the final image: ambient occlusion, bloom, atmospheric haze and a gentle miniature lens.
import * as THREE from '../../vendor/three.min.js';
import { U } from './shaders.js';
import { clamp, lerp, smooth } from '../core/util.js';

export const QUALITY = {
  low: { name: 'Light', dpr: 1, shadow: 1024, step: 0.17, paint: 1024, trees: 0.55, ao: 0, dof: 0, msaa: 0, bloom: 0, every: 6 },
  medium: { name: 'Balanced', dpr: 1.5, shadow: 2048, step: 0.125, paint: 2048, trees: 0.8, ao: 1, dof: 0, msaa: 4, bloom: 1, every: 3 },
  high: { name: 'Beautiful', dpr: 2, shadow: 3072, step: 0.1, paint: 2048, trees: 1, ao: 1, dof: 1, msaa: 4, bloom: 1, every: 2 },
};
const FSQ = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const C = h => new THREE.Color(h), GREY = C('#b9c6cd');
// time of day, 0 = midnight, .5 = noon
const SKY = [
  { t: 0, sun: '#7f9fdc', si: 0.95, sky: '#5470ac', gr: '#28314a', hi: 1.35, bg: '#1c2947', night: 1, el: 0.85, ex: 1.12 }, { t: 0.2, sun: '#7f9fdc', si: 0.9, sky: '#5470ac', gr: '#2c3247', hi: 1.3, bg: '#22304f', night: 1, el: 0.75, ex: 1.12 },
  { t: 0.27, sun: '#ffb27a', si: 2.1, sky: '#c9b3c4', gr: '#6b5a50', hi: 1.55, bg: '#d9a893', night: 0.45, el: 0.34, ex: 1.04 }, { t: 0.36, sun: '#ffe2b8', si: 3.3, sky: '#c4dcec', gr: '#8b7c5c', hi: 1.75, bg: '#a9c6c9', night: 0, el: 0.62, ex: 1 },
  { t: 0.5, sun: '#fff1da', si: 3.6, sky: '#c6e0f2', gr: '#948760', hi: 1.8, bg: '#9cc0c6', night: 0, el: 0.86, ex: 1 }, { t: 0.66, sun: '#ffe3b4', si: 3.4, sky: '#c9dcea', gr: '#8f7c58', hi: 1.7, bg: '#a9c4c2', night: 0, el: 0.6, ex: 1 },
  { t: 0.76, sun: '#ff9f5e', si: 2.5, sky: '#d0a9b4', gr: '#6d5349', hi: 1.55, bg: '#d99a7c', night: 0.35, el: 0.3, ex: 1.04 }, { t: 0.83, sun: '#8a93d0', si: 1.15, sky: '#7479ae', gr: '#363752', hi: 1.4, bg: '#4a4a74', night: 0.92, el: 0.5, ex: 1.08 }, { t: 1, sun: '#7f9fdc', si: 0.95, sky: '#5470ac', gr: '#28314a', hi: 1.35, bg: '#1c2947', night: 1, el: 0.85, ex: 1.12 },
].map(k => ({ ...k, sun: C(k.sun), sky: C(k.sky), gr: C(k.gr), bg: C(k.bg) }));

export class Stage {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas; this.qn = quality; this.q = QUALITY[quality]; const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#9cc0c6'); this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 260); this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.normalBias = 0.018; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 2.4; this.hemi = new THREE.HemisphereLight('#cde', '#876', 1.5); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.tod = 0.4; this.cycle = 'cycle'; this.dayLen = 300; this.frame = 0; this.shake = 0; this.post = new Post(r); this.setQuality(quality);
    // camera state: current and goal
    this.v = { x: 10, z: 10, d: 14, yaw: 0 }; this.goal = { ...this.v }; this.bounds = [0, 40, 0, 30]; this.maxD = 48;
  }
  setQuality(n) { this.qn = n; this.q = QUALITY[n]; const s = this.sun.shadow; if (s.map) { s.map.dispose(); s.map = null; } s.mapSize.set(this.q.shadow, this.q.shadow); this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.q.dpr)); this.resize(true); }
  resize(force) { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; if (!force && w === this.w && h === this.hh) return; this.w = w; this.hh = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 0.8 ? 40 : 30; this.cam.updateProjectionMatrix(); this.post.size(Math.round(w * this.r.getPixelRatio()), Math.round(h * this.r.getPixelRatio()), this.q); }
  /** Angle needed to look over whatever stands between the camera and the point it is looking at. */
  rise(v, yaw) { if (!this.ground || v.d > 30) return 0; const y = this.ground(v.x, v.z) + 0.15, sx = Math.sin(yaw), cz = Math.cos(yaw), far = v.d * 0.8; let m = 0; for (let s = 1.3; s < far; s += 0.55) { const h = this.ground(v.x + sx * s, v.z + cz * s) - y; if (h > 0) m = Math.max(m, Math.atan(h / s)); } return m; }
  /** The most open of several viewing directions around a place, preferring north up. */
  openYaw(x, z, d) { let b = 0, bv = 9; for (const yaw of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const q = Math.max(0, Math.max(this.rise({ x, z, d }, yaw), this.rise({ x, z, d }, yaw + 0.16), this.rise({ x, z, d }, yaw - 0.16)) - 0.45) + Math.abs(yaw) * 0.12; if (q < bv) { bv = q; b = yaw; } } return b; }
  pitch(d) { return lerp(0.6, 1.02, smooth(4, 34, d)); }
  place(dt) {
    const v = this.v, g = this.goal, [a, b, c, d] = this.bounds; g.x = clamp(g.x, a, b); g.z = clamp(g.z, c, d); g.d = clamp(g.d, 3.2, this.maxD); const k = 1 - Math.exp(-dt * 7.5); v.x += (g.x - v.x) * k; v.z += (g.z - v.z) * k; v.d += (g.d - v.d) * k; v.yaw += (g.yaw - v.yaw) * k;
    const y0 = this.ground ? this.ground(v.x, v.z) * smooth(16, 6, v.d) : 0, want = Math.max(this.pitch(v.d), Math.min(1.18, this.rise(v, v.yaw) + 0.1)); this.tilt = this.tilt === undefined || this.jump ? want : this.tilt + (want - this.tilt) * (1 - Math.exp(-dt * 3.2)); this.jump = 0; const p = this.tilt, cp = Math.cos(p), s = this.shake; this.shake *= Math.exp(-dt * 5); this.cam.position.set(v.x + Math.sin(v.yaw) * cp * v.d + (Math.random() - 0.5) * s, y0 + Math.sin(p) * v.d + (Math.random() - 0.5) * s, v.z + Math.cos(v.yaw) * cp * v.d); this.cam.lookAt(v.x, y0 + 0.1, v.z); this.cam.near = Math.max(0.3, v.d * 0.12); this.cam.far = v.d * 6 + 90; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
  }
  /** Screen point to a spot on the ground. */
  pick(px, py, heightAt) { const n = new THREE.Vector3((px / this.w) * 2 - 1, -(py / this.hh) * 2 + 1, 0.5).unproject(this.cam), o = this.cam.position, d = n.sub(o).normalize(); if (d.y > -0.02) return null; if (!heightAt) { const t = -o.y / d.y; return [o.x + d.x * t, o.z + d.z * t]; } let t = Math.max(0, (2.6 - o.y) / d.y), step = 0.12; for (let i = 0; i < 900; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y <= Math.max(0, heightAt(x, z))) return [x, z]; t += Math.max(0.03, (y - Math.max(0, heightAt(x, z))) * 0.35); if (y < -1) break; } return null; }
  toScreen(x, y, z, out) { const p = (this._p ||= new THREE.Vector3()); p.set(x, y, z).project(this.cam); out.x = (p.x * 0.5 + 0.5) * this.w; out.y = (-p.y * 0.5 + 0.5) * this.hh; out.v = p.z < 1 && p.x > -1.15 && p.x < 1.15 && p.y > -1.2 && p.y < 1.2; return out; }
  look(x, z, d) { this.goal.x = x; this.goal.z = z; if (d) this.goal.d = d; }

  light(dt) {
    if (this.cycle === 'cycle') this.tod = (this.tod + dt / this.dayLen * (this.tod > 0.8 || this.tod < 0.24 ? 1.9 : 1)) % 1; else { const g = { day: 0.42, golden: 0.735, night: 0.95 }[this.cycle]; this.tod = lerp(this.tod, g, 1 - Math.exp(-dt * 1.4)); }
    let i = 0; while (SKY[i + 1].t < this.tod) i++; const a = SKY[i], b = SKY[i + 1], u = smooth(0, 1, (this.tod - a.t) / (b.t - a.t)), L = k => lerp(a[k], b[k], u); this.sun.color.copy(a.sun).lerp(b.sun, u); this.sun.intensity = L('si'); this.hemi.color.copy(a.sky).lerp(b.sky, u); this.hemi.groundColor.copy(a.gr).lerp(b.gr, u); this.hemi.intensity = L('hi'); const night = (this.night = L('night')); this.scene.background.copy(a.bg).lerp(b.bg, u); this.ex = L('ex'); const gl = this.gloom || 0; if (gl > 0.001) { const day = 1 - night; this.sun.intensity *= 1 - 0.5 * gl; this.hemi.intensity *= 1 - 0.1 * gl; this.sun.color.lerp(GREY, 0.45 * gl * day); this.scene.background.lerp(GREY, 0.4 * gl * day); }
    const az = lerp(-0.95, 0.75, smooth(0.24, 0.78, this.tod)) + (this.tod > 0.79 || this.tod < 0.25 ? 0.2 : 0), el = L('el'), dir = U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * -0.55).normalize(); U.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / 3.4); U.uSky.value.copy(this.hemi.color).multiplyScalar(0.55 + 0.25 * this.hemi.intensity * (1 - night)); U.uNight.value = smooth(0.25, 0.85, night);
    // fit the shadow box to what the camera sees, snapped to texels so edges never crawl
    const v = this.v, R = clamp(v.d * 0.72 * Math.max(1, this.cam.aspect * 0.72) + 2, 5, 46), sh = this.sun.shadow, cam = sh.camera, tex = (2 * R) / this.q.shadow; const f = this.frame; if (this.moved(R) || f % this.q.every === 0) { const cx = v.x - Math.sin(v.yaw) * v.d * 0.1, cz = v.z - Math.cos(v.yaw) * v.d * 0.1, X = (this._x ||= new THREE.Vector3()), Y = (this._y ||= new THREE.Vector3()); X.set(0, 1, 0).cross(dir).normalize(); Y.copy(dir).cross(X).normalize(); let px = cx * X.x + cz * X.z, py = cx * Y.x + cz * Y.z; const dx = Math.round(px / tex) * tex - px, dy = Math.round(py / tex) * tex - py; this.sun.target.position.set(cx + X.x * dx + Y.x * dy, X.y * dx + Y.y * dy, cz + X.z * dx + Y.z * dy); this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 60); cam.left = cam.bottom = -R; cam.right = cam.top = R; cam.near = 60 - R * 1.4 - 4; cam.far = 60 + R * 1.4 + 4; cam.updateProjectionMatrix(); this.sun.target.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true; }
  }
  moved(R) { const k = `${this.v.x.toFixed(1)},${this.v.z.toFixed(1)},${R.toFixed(1)}`; if (k !== this._k) { this._k = k; return true; } return false; }
  render(dt) { this.frame++; this.resize(); this.place(dt); this.light(dt); U.uTime.value += dt; this.r.info.reset(); this.post.render(this.scene, this.cam, { d: this.v.d, night: this.night, ex: this.ex, bg: this.scene.background, q: this.q, lens: this.lens !== false }); }
}

class Post {
  constructor(r) {
    this.r = r; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const M = (f, u, d = {}) => new THREE.ShaderMaterial({ vertexShader: FSQ, fragmentShader: f, uniforms: u, defines: d, depthTest: false, depthWrite: false }), v = x => ({ value: x });
    this.ao = M(`varying vec2 vUv; uniform sampler2D tD; uniform vec2 px; uniform mat4 iP; uniform float rad,sc; 
      vec3 vp(vec2 u){ float d=texture2D(tD,u).r; vec4 p=iP*vec4(u*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
      void main(){ float d0=texture2D(tD,vUv).r; if(d0>.9999){ gl_FragColor=vec4(1.); return; } vec3 p=vp(vUv); vec3 a=vp(vUv+vec2(px.x,0.))-p, b=p-vp(vUv-vec2(px.x,0.)), c=vp(vUv+vec2(0.,px.y))-p, e=p-vp(vUv-vec2(0.,px.y)); vec3 dx=abs(a.z)<abs(b.z)?a:b, dy=abs(c.z)<abs(e.z)?c:e; vec3 n=normalize(cross(dx,dy)); float rr=rad*sc/-p.z; float ph=6.2831*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float o=0.;
        for(int i=0;i<12;i++){ float t=(float(i)+.5)/12.; float r=rr*t; float g=ph+float(i)*2.39996; vec3 q=vp(vUv+vec2(cos(g)*px.x/px.y,sin(g))*r)-p; float l=length(q); o+=max(0.,dot(q,n)/(l+1e-4)-.12)*smoothstep(rad*1.6,rad*.3,l); }
        gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.5,0.,1.)),1.); }`, { tD: v(null), px: v(new THREE.Vector2()), iP: v(new THREE.Matrix4()), rad: v(0.4), sc: v(1) });
    this.blur = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s=texture2D(t,vUv)*.227; s+=(texture2D(t,vUv+d*1.385)+texture2D(t,vUv-d*1.385))*.3162; s+=(texture2D(t,vUv+d*3.231)+texture2D(t,vUv-d*3.231))*.0703; gl_FragColor=s; }', { t: v(null), d: v(new THREE.Vector2()) });
    this.down = M('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=(texture2D(t,vUv+px*vec2(.5,.5)).rgb+texture2D(t,vUv+px*vec2(-.5,.5)).rgb+texture2D(t,vUv+px*vec2(.5,-.5)).rgb+texture2D(t,vUv+px*vec2(-.5,-.5)).rgb)*.25; c=min(c,vec3(12.)); if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(th,th+.7,l); } gl_FragColor=vec4(c,1.); }', { t: v(null), px: v(new THREE.Vector2()), th: v(0) });
    this.fin = M(`varying vec2 vUv; uniform sampler2D tC,tD,tA,tB,tG; uniform mat4 iP; uniform float focus,ex,night,dof,bl,aoOn; uniform vec3 fogC; uniform vec2 res;
      vec3 film(vec3 x){ return clamp((x*(2.35*x+.05))/(x*(2.28*x+.62)+.13),0.,1.); }
      void main(){ vec3 c=texture2D(tC,vUv).rgb; float d=texture2D(tD,vUv).r; vec4 p=iP*vec4(vUv*2.-1.,d*2.-1.,1.); float z=length(p.xyz/p.w); float ao=aoOn>.5?texture2D(tA,vUv).r:1.; c*=mix(vec3(.33,.36,.44),vec3(1.),ao);
        if(dof>.5){ float k=abs(z-focus)/focus; float co=smoothstep(.28,1.,k)*.8+smoothstep(.4,.52,abs(vUv.y-.48))*.35; vec3 b=texture2D(tB,vUv).rgb; c=mix(c,b,clamp(co,0.,1.)*.95); }
        float hz=1.-exp(-max(z-focus*1.12,0.)/(focus*2.1+9.)); c=mix(c,fogC,clamp(hz,0.,.8)*.8); if(bl>.5) c+=texture2D(tG,vUv).rgb*(.22+.75*night);
        c*=ex; float l=dot(c,vec3(.2126,.7152,.0722)); vec3 a=film(c), h=c*(film(vec3(l)).r/max(l,1e-4)); c=mix(a,clamp(h,0.,1.),.35); l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.03-.05*night); c=mix(c,c*vec3(1.035,1.0,.955),(1.-night)*smoothstep(.2,.9,l)); c=mix(c,c*vec3(.93,.99,1.07),(1.-smoothstep(0.,.35,l))*.7);
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=pow(max(c,0.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }`, { tC: v(null), tD: v(null), tA: v(null), tB: v(null), tG: v(null), iP: v(new THREE.Matrix4()), focus: v(10), ex: v(1), night: v(0), dof: v(0), bl: v(0), aoOn: v(0), fogC: v(new THREE.Color()), res: v(new THREE.Vector2()) });
  }
  size(w, h, q) {
    for (const k of ['A', 'a1', 'a2', 'b1', 'b2', 'g1', 'g2']) if (this[k]) { if (this[k].depthTexture) this[k].depthTexture.dispose(); this[k].dispose(); this[k] = null; } this.W = w; this.H = h; const T = (x, y, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, x | 0), Math.max(2, y | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.A = T(w, h, { depthBuffer: true, samples: q.msaa }); this.A.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); if (q.ao) { this.a1 = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.a2 = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); } this.b1 = T(w / 2, h / 2); this.b2 = T(w / 2, h / 2); if (q.bloom) { this.g1 = T(w / 6, h / 6); this.g2 = T(w / 6, h / 6); }
  }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
  gauss(a, b, n, s) { const m = this.blur; for (let i = 0; i < n; i++) { m.uniforms.t.value = a.texture; m.uniforms.d.value.set((s * (i + 1)) / a.width, 0); this.pass(m, b); m.uniforms.t.value = b.texture; m.uniforms.d.value.set(0, (s * (i + 1)) / a.height); this.pass(m, a); } }
  render(scene, cam, o) {
    const r = this.r, q = o.q, A = this.A; r.setRenderTarget(A); r.clear(); r.render(scene, cam); const u = this.fin.uniforms; this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    if (q.ao) { const a = this.ao.uniforms; a.tD.value = A.depthTexture; a.px.value.set(1 / this.W, 1 / this.H).multiplyScalar(1.5); a.iP.value.copy(cam.projectionMatrixInverse); a.rad.value = clamp(o.d * 0.035, 0.16, 0.7); a.sc.value = cam.projectionMatrix.elements[5] * 0.5; this.pass(this.ao, this.a1); this.gauss(this.a1, this.a2, 1, 1); u.tA.value = this.a1.texture; }
    const dn = this.down.uniforms, lens = q.dof && o.lens; if (lens || q.bloom) { dn.t.value = A.texture; dn.px.value.set(1 / this.W, 1 / this.H); dn.th.value = 0; this.pass(this.down, this.b1); if (q.bloom) { dn.t.value = this.b1.texture; dn.px.value.set(3 / this.W, 3 / this.H); dn.th.value = o.night > 0.3 ? 0.75 : 1.5; this.pass(this.down, this.g1); this.gauss(this.g1, this.g2, 2, 1); u.tG.value = this.g1.texture; } if (lens) { this.gauss(this.b1, this.b2, 2, 1); u.tB.value = this.b1.texture; } }
    u.tC.value = A.texture; u.tD.value = A.depthTexture; u.iP.value.copy(cam.projectionMatrixInverse); u.focus.value = o.d; u.ex.value = o.ex; u.night.value = o.night; u.dof.value = lens ? 1 : 0; u.bl.value = q.bloom; u.aoOn.value = q.ao; u.fogC.value.copy(o.bg); this.pass(this.fin, null);
  }
}
