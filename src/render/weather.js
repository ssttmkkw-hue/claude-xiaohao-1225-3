// The turning year: which season colours the land, and the passing rain, snow, petals and leaves. One draw call, moved on the GPU.
import * as THREE from '../../vendor/three.min.js';
import { U } from './shaders.js';
import { yearPhase } from '../core/economy.js';
import { clamp, smooth, lerp } from '../core/util.js';

const N = 3600, KINDS = {
  // fall speed, sideways drift, sway, width, length (all relative to the box), opacity, most pieces used, how much the light dims
  rain: { v: 1.15, w: 0.2, s: 0, a: 0.0009, b: 0.02, o: 0.26, n: 1, dim: 1, col: ['#dfeaf2', '#dfeaf2'] },
  snow: { v: 0.075, w: 0.03, s: 0.02, a: 0.0021, b: 0.0021, o: 0.95, n: 1, dim: 0.42, col: ['#ffffff', '#f1f6ff'] },
  petals: { v: 0.05, w: 0.07, s: 0.035, a: 0.0036, b: 0.0026, o: 0.95, n: 0.05, dim: 0, col: ['#ffd3de', '#fff4f4'] },
  leaves: { v: 0.075, w: 0.09, s: 0.045, a: 0.0044, b: 0.003, o: 1, n: 0.045, dim: 0, col: ['#d9762c', '#e5b13a'] },
};
const V = `attribute vec4 seed; uniform vec3 uC; uniform vec2 uBox; uniform float uTime,uAmt,uGo; uniform vec4 uMove; uniform vec2 uSize; uniform vec4 uWorld; uniform sampler2D uFog; varying vec2 vQ; varying float vA; varying float vS;
void main(){ float B=uBox.x,H=uBox.y; vec3 p=vec3(seed.x*B,seed.y*H,seed.z*B); float k=.75+.5*seed.w; float ph=seed.w*44.; p.y=mod(p.y-uGo*uMove.x*k,H); p.x+=uGo*uMove.y+sin(uTime*1.3*k+ph)*uMove.z*B; p.z+=cos(uTime*1.05*k+ph*1.7)*uMove.z*B*.8+uGo*uMove.y*.35; p.xz=mod(p.xz-uC.xz+B*.5,B)-B*.5+uC.xz;
  vec3 vel=normalize(vec3(uMove.y,-uMove.x*k,uMove.y*.35)); vec3 to=normalize(cameraPosition-p); vec3 a,b; if(uSize.y>uSize.x*3.){ b=vel; a=normalize(cross(vel,to)); } else { vec3 r=normalize(cross(vec3(0.,1.,0.),to)), u=cross(to,r); float t=uTime*(1.4+seed.w*2.)*step(.0001,abs(uSize.x-uSize.y))+ph; a=r*cos(t)+u*sin(t); b=(u*cos(t)-r*sin(t))*(uSize.x==uSize.y?1.:.35+.65*abs(sin(uTime*2.1*k+ph))); }
  float d=distance(cameraPosition,p); vec2 uv=(p.xz-uWorld.xy)*uWorld.zw; vec2 e=step(vec2(0.),uv)*step(uv,vec2(1.)); float shown=smoothstep(.35,.7,texture2D(uFog,uv).r)*e.x*e.y; vec2 rim=abs(p.xz-uC.xz)/(B*.5); vA=step(fract(seed.x*37.1+seed.z*91.7),uAmt)*shown*smoothstep(.12,.3,d/B)*(1.-smoothstep(.8,1.,max(rim.x,rim.y)))*smoothstep(H,H*.86,p.y);
  vS=seed.w; vQ=position.xy*2.; vec3 w=p+(a*position.x*uSize.x+b*position.y*uSize.y)*2.*B*min(1.,d/B*1.5)*step(.001,vA); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const F = `uniform vec3 uA,uB; uniform float uO,uRound,uDay; varying vec2 vQ; varying float vA; varying float vS; void main(){ if(vA<.01) discard; float r=uRound>.5?1.-smoothstep(.55,1.,length(vQ)):(1.-abs(vQ.x))*(1.-vQ.y*vQ.y); gl_FragColor=vec4(mix(uA,uB,fract(vS*17.))*uDay,r*vA*uO); }`;

export class Weather {
  constructor(view) {
    this.v = view; const g = (this.geo = new THREE.InstancedBufferGeometry()), s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4));
    const v = x => ({ value: x }), u = (this.u = { uC: v(new THREE.Vector3()), uBox: v(new THREE.Vector2(20, 8)), uTime: U.uTime, uAmt: v(0), uGo: v(0), uMove: v(new THREE.Vector4()), uSize: v(new THREE.Vector2()), uWorld: U.uWorld, uFog: U.uFog, uA: v(new THREE.Color()), uB: v(new THREE.Color()), uO: v(1), uRound: v(0), uDay: v(1) }); this.mat = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false; view.stage.scene.add(this.mesh); this.kind = ''; this.amt = 0; this.want = 0; this.left = 14 + Math.random() * 20; this.ph = this.goal(); this.season();
  }
  /** Where the year stands: follows the turns, or stays where the player likes it best. */
  goal() { const k = ['spring', 'summer', 'autumn', 'winter'].indexOf(this.v.stage.yearFix); return k >= 0 ? k + 0.5 : this.v.g.s.winter ? 3.5 : yearPhase(this.v.g); }
  season() { const w = [0, 1, 2, 3].map(k => { let d = Math.abs(this.ph - k - 0.5); d = Math.min(d, 4 - d); return clamp(0.5 + (0.5 - d) * 2.5, 0, 1); }); U.uSeason.value.set(...w); this.w = w; U.uSnow.value = smooth(0.1, 1, w[3]) * (0.8 + 0.2 * (this.kind === 'snow' ? this.amt : 0)); }
  /** What the sky does next. */
  next() {
    const w = this.w, r = Math.random(), south = smooth(0.6, 0.88, (this.v.stage.v.z - U.uWorld.value.y) * U.uWorld.value.w), l = [['snow', w[3] * 0.85 * (1 - south)], ['petals', w[0] * 0.38], ['leaves', w[2] * 0.42 * (1 - south)], ['rain', w[0] * 0.3 + w[1] * 0.2 + w[2] * 0.3 + w[3] * south * 0.3]]; let q = 0; for (const [k, p] of l) if (r < (q += p)) return k; return '';
  }
  set(kind) { this.kind = kind; const K = KINDS[kind], u = this.u; if (!K) return; u.uA.value.set(K.col[0]); u.uB.value.set(K.col[1]); u.uSize.value.set(K.a, K.b); u.uO.value = K.o; u.uRound.value = kind === 'rain' ? 0 : 1; }
  update(dt) {
    const st = this.v.stage, v = st.v; let d = this.goal() - this.ph; d -= Math.round(d / 4) * 4; const k = this.fresh ? 1 - Math.exp(-dt * 0.9) : 1; this.ph = (this.ph + d * k + 4) % 4; this.fresh = 1; this.season();
    if (st.weather === false) this.want = 0; else if ((this.left -= dt) < 0) { if (this.want) { this.want = 0; this.left = 40 + Math.random() * 60; } else if (this.amt < 0.02) { const n = this.next(); this.left = 28 + Math.random() * 34; if (n) { this.set(n); this.want = 0.6 + Math.random() * 0.4; } } }
    this.amt = this.want > this.amt ? Math.min(this.want, this.amt + dt * 0.16) : Math.max(this.want, this.amt - dt * 0.13); const K = KINDS[this.kind], on = !!K && this.amt > 0.005; this.mesh.visible = on; st.gloom = on ? this.amt * K.dim : 0; this.rain = on && this.kind === 'rain' ? this.amt : 0; if (!on) return;
    const u = this.u, B = Math.pow(2, Math.round(Math.log2(clamp(v.d * 1.9, 9, 72)))); u.uBox.value.set(B, B * 0.42); u.uC.value.set(v.x - Math.sin(v.yaw) * v.d * 0.12, 0, v.z - Math.cos(v.yaw) * v.d * 0.12); u.uMove.value.set(K.v * B * 0.42, K.w * B * 0.42, K.s, 0); u.uGo.value = (u.uGo.value + dt) % 4000; u.uAmt.value = this.amt * K.n; u.uDay.value = lerp(this.kind === 'rain' ? 0.85 : 1.25, 0.32, U.uNight.value);
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mat.dispose(); st0(this); }
}
const st0 = w => { w.v.stage.gloom = 0; U.uSnow.value = 0; U.uSeason.value.set(0, 1, 0, 0); };
