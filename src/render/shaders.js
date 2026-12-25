// Shader fragments shared by terrain, water and every instanced model, patched into three's Lambert material
// so shadows, fog and lights keep working.
import * as THREE from '../../vendor/three.min.js';

export const PAPER = 0.1; // height of the unexplored parchment
export const U = {
  uTime: { value: 0 }, uFog: { value: null }, uWorld: { value: new THREE.Vector4() }, uNight: { value: 0 }, uTile: { value: null }, uGrid: { value: new THREE.Vector2(1, 1) },
  uPal: { value: Array.from({ length: 8 }, () => new THREE.Color('#888')) }, uNoise: { value: null }, uPaint: { value: null }, uMap: { value: null }, uHeight: { value: null },
  uSun: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color('#bcd8ea') }, uHex: { value: 0.12 }, uHover: { value: new THREE.Vector2(-1, -1) }, uWind: { value: 1 }, uLit: { value: 0 }, uBorder: { value: 1 },
  uSeason: { value: new THREE.Vector4(0, 1, 0, 0) }, uSnow: { value: 0 }, // spring, summer, autumn, winter; how much snow lies
};
const COMMON = `
uniform float uTime; uniform sampler2D uFog; uniform vec4 uWorld;
float revealAt(vec2 p){ return smoothstep(.3,.7,texture2D(uFog,(p-uWorld.xy)*uWorld.zw).r); }
`;
// The turning year reaches the cold and temperate lands; the far south stays green.
const YEAR = `
uniform vec4 uSeason; uniform float uSnow; float mild(vec2 p){ return 1.-smoothstep(.6,.88,(p.y-uWorld.y)*uWorld.w); }
`;
export const HEXGL = `
uniform sampler2D uTile; uniform vec2 uGrid; uniform vec3 uPal[8]; uniform float uHex; uniform vec2 uHover; uniform float uBorder;
vec2 hexAt(vec2 p){ float q=.57735027*p.x-p.y/3., r=p.y*2./3., s=-q-r; float a=floor(q+.5), b=floor(r+.5), c=floor(s+.5); vec3 d=abs(vec3(a-q,c-s,b-r)); if(d.x>d.y&&d.x>d.z) a=-c-b; else if(d.y<=d.z) b=-a-c; return vec2(a+floor((b-mod(b,2.))*.5+.001), b); }
vec2 hexPos(vec2 h){ return vec2(1.7320508*(h.x+.5*mod(h.y,2.)), 1.5*h.y); }
vec4 tileAt(vec2 h){ if(h.x<0.||h.y<0.||h.x>=uGrid.x||h.y>=uGrid.y) return vec4(0.); return texture2D(uTile,(h+.5)/uGrid); }
// Draws borders, the hex grid and move highlights onto any surface, sharp at every zoom level.
vec3 overlay(vec3 col, vec2 p, float water, float shown){
  vec2 q=p+.05*vec2(sin(p.y*3.1+p.x*1.3),cos(p.x*2.7-p.y*1.1)); vec2 h=hexAt(q); vec2 l=q-hexPos(h); vec4 t=tileAt(h); float own=floor(t.r*255.+.5), hi=floor(t.g*255.+.5);
  float edge=9., same=9.; float px=max(fwidth(p.x),fwidth(p.y));
  for(int i=0;i<6;i++){ float a=float(i)*1.0471976; vec2 d=vec2(cos(a),sin(a)); float e=.8660254-dot(l,d); if(e<.45){ vec2 nh=hexAt(q+d*(e+.12)); vec4 n=tileAt(nh); if(floor(n.r*255.+.5)!=own) edge=min(edge,e); if(floor(n.g*255.+.5)!=hi) same=min(same,e); } }
  float m=9.; for(int i=0;i<6;i++){ float a=float(i)*1.0471976; m=min(m,.8660254-dot(l,vec2(cos(a),sin(a)))); }
  col=mix(col,col*.62,(1.-smoothstep(.006,.012+px*1.4,m))*uHex*shown);
  if(own>0.5&&uBorder>0.){ vec3 c=uPal[int(own)-1]*.72; float line=1.-smoothstep(.013+px*.5,.018+px*1.5,abs(edge-.04)); float glow=exp(-max(edge-.03,0.)*10.)*step(edge,2.); float dash=1.; col=mix(col,c,glow*.36*shown*uBorder); col=mix(col,mix(c,vec3(1.),.18),line*dash*.95*shown*uBorder); }
  if(hi>0.5){ vec3 c= hi<1.5?vec3(.98,.96,.85): hi<2.5?vec3(.93,.25,.16): hi<3.5?vec3(1.,.82,.3): hi<4.5?vec3(.45,.85,.55): vec3(.55,.8,1.); float pulse=.82+.18*sin(uTime*3.); float rim=1.-smoothstep(.025,.04+px,abs(same-.05)); col=mix(col,c,(.16+.1*(1.-smoothstep(0.,.5,same)))*pulse); col=mix(col,c,rim*.9); }
  if(uHover.x>=0.&&distance(h,uHover)<.1){ float r=1.-smoothstep(.014,.024+px,abs(m-.045)); col=mix(col,vec3(1.,.98,.9),r*.8+.06); }
  return col;
}`;
const patch = (mat, key, v, f, uniforms = {}) => {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, uniforms); for (const [a, b] of v) { if (!sh.vertexShader.includes(a)) console.warn('missing vertex chunk', a); sh.vertexShader = sh.vertexShader.replace(a, b); }
    for (const [a, b] of f) { if (!sh.fragmentShader.includes(a)) console.warn('missing fragment chunk', a); sh.fragmentShader = sh.fragmentShader.replace(a, b); }
  }; mat.customProgramCacheKey = () => key; return mat;
};
const WORLDPOS = ['#include <worldpos_vertex>', 'vec4 worldPosition = wp;'];

/* ---------------- Terrain ---------------- */
const TV = COMMON + `attribute vec4 aT; varying vec4 vT; varying vec3 vW; varying vec3 vWN; varying float vR;`;
const TPROJ = `vR=revealAt(position.xz); vec4 wp=vec4(transformed,1.); wp.y=mix(${PAPER.toFixed(2)},wp.y,vR); vT=aT; vW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`;
export function terrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  return patch(m, 'terrain', [['#include <common>', '#include <common>\n' + TV], ['#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mix(vec3(0.,1.,0.),normal,revealAt(position.xz))); vWN=objectNormal;'], ['#include <project_vertex>', TPROJ], WORLDPOS], [
    ['#include <common>', '#include <common>\n' + COMMON + YEAR + HEXGL + `uniform sampler2D uNoise,uPaint,uMap; uniform float uNight,uLit; varying vec4 vT; varying vec3 vW; varying vec3 vWN; varying float vR;`],
    ['#include <color_fragment>', `
      vec2 p=vW.xz, uvw=(p-uWorld.xy)*uWorld.zw; vec4 n1=texture2D(uNoise,p*.09), n2=texture2D(uNoise,p*.41+.37), n3=texture2D(uNoise,p*1.9+.11), n4=texture2D(uNoise,p*5.3);
      vec3 c=vColor.rgb; float slope=1.-normalize(vWN).y, y=vW.y;
      c*=.84+.32*n1.r; c=mix(c,c*vec3(1.13,1.03,.84),(n2.g)*.42*(1.-vT.x)); c*=.8+.24*n3.g+.16*n4.b;
      c=mix(c,c*1.25+vec3(.02,.02,0.),smoothstep(.62,.8,n3.r)*.35*(1.-vT.x));
      // sand ripples in the desert
      float rip=sin((p.x*.9+p.y*1.7+n2.r*1.6)*26.); c*=1.+rip*.035*vT.w;
      // rock on steep ground, with tilted strata
      float strata=texture2D(uNoise,vec2(y*.9+n2.r*.12+(p.x-p.y)*.03,(p.x+p.y)*.05)).g; vec3 rock=mix(vec3(.235,.2,.175),vec3(.5,.44,.375),strata*.75+n3.g*.4); rock=mix(rock,rock*vec3(1.12,.97,.82),n1.g); rock=mix(rock,vec3(.62,.38,.2)*(.6+.6*strata),vT.w*.75);
      float rk=smoothstep(.17,.36,slope+(n2.r-.5)*.26+vT.y*.13)*smoothstep(.03,.12,y); c=mix(c,rock,rk);
      // snow caps settle on flatter ledges
      float line=1.12-vT.x*.95; float sn=smoothstep(line,line+.22,y+(n2.r-.5)*.5-slope*.55)*(1.-vT.w); c=mix(c,vec3(.86,.9,.95)*(.92+.1*n3.g),sn);
      // fresh green in spring, gold in autumn
      float mi=mild(p)*(1.-vT.w), veg=mi*(1.-rk)*(1.-sn)*(1.-vT.x*.6); c=mix(c,c*vec3(.86,1.09,.72),uSeason.x*.55*veg); c=mix(c,c*vec3(1.2,.98,.62),uSeason.z*veg*(.35+.75*n2.r));
      // beach, wet sand and seabed
      float shore=1.-smoothstep(.045,.115,y+(n2.g-.5)*.07); vec3 sand=vec3(.76,.61,.38)*(.86+.24*n3.g); c=mix(c,sand,shore*(1.-rk*.7)*(1.-vT.x*.6)); c=mix(c,c*.7,(1.-smoothstep(-.02,.028,y))*.6);
      c=mix(c,mix(vec3(.2,.34,.3),vec3(.05,.13,.17),smoothstep(-.35,-.8,y)),smoothstep(-.06,-.42,y)); c=mix(c,c*vec3(.72,.8,.62),vT.z*.5);
      // roads, fields, town ground and contact shade come from the paint layer
      vec4 g=texture2D(uPaint,uvw); vec2 hx=hexAt(p); vec4 ti=tileAt(hx); float lvl=floor(ti.b*255.+.5), use=floor(ti.a*255.+.5);
      float soil=smoothstep(.3,.62,g.g+(n3.r-.5)*.22); vec3 earth=use>1.5?vec3(.33,.21,.115):use>.5?vec3(.56,.45,.31):vec3(.47,.37,.24); c=mix(c,earth*(.8+.35*n3.g),soil*.88);
      // winter snow lies in drifts, thinner on steep ground, ploughland and beaches
      float lie=uSnow*mi; if(lie>.01){ float dr=smoothstep(1.02-lie,1.3-lie,n2.r*.42+n3.g*.3+n1.g*.28+.3-slope*1.1-soil*.16-shore*.7); c=mix(c,vec3(.8,.85,.93)*(.9+.14*n3.g),dr*.88); }
      float rd=smoothstep(.34,.56,g.r+(n3.r-.5)*.12); vec3 way=lvl>2.5?vec3(.3,.285,.27):lvl>1.5?vec3(.55,.51,.445):vec3(.55,.42,.27); if(lvl>1.5&&lvl<2.5){ vec4 cb=texture2D(uNoise,p*9.); way*=.75+.5*cb.b; } c=mix(c,way*(.85+.28*n4.g),rd*.92);
      c*=1.-.62*g.b;
      float cloud=smoothstep(.5,.72,texture2D(uNoise,p*.022+uTime*.0035).r*.75+texture2D(uNoise,p*.06-uTime*.002).g*.25); c*=1.-.2*cloud;
      c=overlay(c,p,0.,1.);
      // the unexplored world is a parchment map; its edge is inked where the paint has just dried
      float rv=smoothstep(.25,.85,vR+(n3.r-.5)*.5*(1.-abs(vR*2.-1.))); vec3 pr=texture2D(uMap,uvw).rgb*(.93+.12*n3.g); float ink=smoothstep(0.,.3,vR)*(1.-smoothstep(.3,.95,vR)); pr*=1.-.42*ink;
      { vec2 h=hexAt(p), l=p-hexPos(h); float m=9.; for(int i=0;i<6;i++){ float a=float(i)*1.0471976; m=min(m,.8660254-dot(l,vec2(cos(a),sin(a)))); } pr*=1.-.13*(1.-smoothstep(.008,.02,m)); vec4 t=tileAt(h); float hi=floor(t.g*255.+.5); if(hi>.5&&hi<1.5) pr=mix(pr,vec3(1.,.9,.6),.35); if(uHover.x>=0.&&distance(h,uHover)<.1) pr=mix(pr,vec3(.75,.5,.2),.25); }
      float town=(use>.5&&use<1.5)?smoothstep(.12,.95,g.g)*rv:0.; c=mix(pr,c,rv); diffuseColor.rgb=c;`],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=c*mix(vec3(1.,.52,.18),vec3(1.,.74,.46),uLit)*town*uNight*(1.1+.9*n2.g);'],
  ]);
}
export function skirtMaterial() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  return patch(m, 'skirt', [['#include <common>', '#include <common>\n' + COMMON + 'attribute float aTop; varying vec3 vW; varying float vTopY;'], ['#include <project_vertex>', `vec4 wp=vec4(transformed,1.); float rr=revealAt(position.xz); if(aTop>.5) wp.y=mix(${PAPER.toFixed(2)},wp.y,rr); vTopY=wp.y; vW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`], WORLDPOS],
    [['#include <common>', '#include <common>\nuniform sampler2D uNoise; varying vec3 vW;'], ['#include <color_fragment>', `float s=vW.x+vW.z; vec4 n=texture2D(uNoise,vec2(s*.12,vW.y*.5)); float y=vW.y+(n.r-.5)*.28; vec3 c=mix(vec3(.20,.125,.075),vec3(.33,.215,.13),smoothstep(-.3,.15,y)); c=mix(vec3(.42,.33,.24),c,smoothstep(-.62,-.5,y)); c=mix(vec3(.27,.25,.24),c,smoothstep(-1.02,-.9,y)); vec4 k=texture2D(uNoise,vec2(s*.7,vW.y*2.2)); c*=.72+.5*k.g; c=mix(c,vec3(.55,.5,.44),smoothstep(.7,.8,k.b)*.6); diffuseColor.rgb=c;`]]);
}

/* ---------------- Water ---------------- */
const WCOMMON = COMMON + HEXGL + `uniform sampler2D uNoise,uHeight; uniform vec3 uSun,uSunCol,uSky; uniform float uNight; varying vec3 vW; varying float vR; varying vec4 vF;`;
const WLIGHT = `vec3 V=normalize(cameraPosition-vW); vec3 Hh=normalize(V+uSun); float sp=pow(max(dot(wn,Hh),0.),190.)*1.6+pow(max(dot(wn,Hh),0.),36.)*.12; float fr=pow(1.-max(dot(wn,V),0.),3.6); outgoingLight=mix(outgoingLight,uSky*.95,fr*.55)+uSunCol*sp*.55;`;
export function waterMaterial() {
  const m = new THREE.MeshLambertMaterial({ transparent: true, side: THREE.DoubleSide });
  return patch(m, 'water', [['#include <common>', '#include <common>\n' + COMMON + 'attribute float aSide; varying vec3 vW; varying float vR; varying vec4 vF;'], ['#include <project_vertex>', 'vec4 wp=vec4(transformed,1.); vR=revealAt(position.xz); if(aSide<.5) wp.y+=.008*sin(position.x*2.2+uTime*1.1)+.007*sin(position.z*2.9-uTime*.9); if(aSide>.5) wp.y=mix(-.1,wp.y,step(.4,vR)); vW=wp.xyz; vF=vec4(aSide); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;'], WORLDPOS], [
    ['#include <common>', '#include <common>\n' + WCOMMON],
    ['#include <color_fragment>', `
      vec2 p=vW.xz, uvw=(p-uWorld.xy)*uWorld.zw; float depth=max(0.,-texture2D(uHeight,uvw).r); float t=uTime; vec4 a=texture2D(uNoise,p*.16+vec2(t*.008,t*.005)), b=texture2D(uNoise,p*.37-vec2(t*.011,-t*.007)), d=texture2D(uNoise,p*1.3+vec2(-t*.02,t*.015));
      vec3 wn=normalize(vec3((a.r-.5)*.16+(b.g-.5)*.2+(d.r-.5)*.14,1.,(a.g-.5)*.16+(b.r-.5)*.2+(d.g-.5)*.14));
      vec3 c=mix(vec3(.19,.5,.48),vec3(.04,.27,.36),smoothstep(.02,.3,depth)); c=mix(c,vec3(.013,.13,.22),smoothstep(.28,.78,depth)); c*=.9+.24*b.r; c=mix(c,c*1.2,smoothstep(.6,.75,a.r)*.4);
      float al=mix(.42,.95,smoothstep(0.,.36,depth));
      float w=depth+(b.r-.5)*.05; float f1=smoothstep(.036,.012,w)*smoothstep(-.02,.004,depth); float band=sin(w*62.+t*1.15+a.r*5.); float f2=smoothstep(.75,.98,band)*smoothstep(.17,.03,w)*smoothstep(.35,.62,d.g+.16); float foam=clamp(f1*.85+f2*.6,0.,1.); vec4 wc=texture2D(uNoise,vec2(p.x*.5+p.y*.2-t*.012,p.y*1.6-p.x*.5+t*.02)); foam+=smoothstep(.7,.8,wc.r)*smoothstep(.55,.7,a.g)*.3*smoothstep(.3,.6,depth)*mix(1.,.16,smoothstep(12.,27.,distance(cameraPosition,vW)));
      c=mix(c,vec3(.93,.97,.96),foam*.85); al=max(al,foam*.9);
      float cloud=smoothstep(.5,.72,texture2D(uNoise,p*.022+t*.0035).r*.75+texture2D(uNoise,p*.06-t*.002).g*.25); c*=1.-.16*cloud;
      if(vF.x<.5) c=overlay(c,p,1.,.85); else { c=mix(vec3(.10,.42,.46),vec3(.02,.16,.24),smoothstep(0.,-.7,vW.y)); al=.9; wn=vec3(0.,1.,0.); }
      diffuseColor=vec4(c,al);`],
    ['#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'], ['#include <opaque_fragment>', `if(vF.x<.5){ ${WLIGHT} }\n#include <opaque_fragment>`],
  ]);
}
export function riverMaterial() {
  const m = new THREE.MeshLambertMaterial({ transparent: true });
  return patch(m, 'river', [['#include <common>', '#include <common>\n' + COMMON + 'attribute vec4 aFlow; varying vec3 vW; varying float vR; varying vec4 vF;'], ['#include <project_vertex>', `vec4 wp=vec4(transformed,1.); vR=revealAt(position.xz); wp.y=mix(${(PAPER - 0.12).toFixed(2)},wp.y,smoothstep(.55,1.,vR)); vW=wp.xyz; vF=aFlow; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`], WORLDPOS], [
    ['#include <common>', '#include <common>\n' + WCOMMON + YEAR],
    ['#include <color_fragment>', `
      float t=uTime; float sl=vF.z; float sp=.1+sl*.5; vec2 uv=vec2(vF.x*.09,vF.y*.24-t*sp*.5); vec4 a=texture2D(uNoise,uv), b=texture2D(uNoise,vec2(vF.x*.2+.4,vF.y*.62-t*sp)); vec3 wn=normalize(vec3((a.r-.5)*.4+(b.g-.5)*.3,1.,(a.g-.5)*.4+(b.r-.5)*.3));
      vec3 c=mix(vec3(.03,.19,.25),vec3(.085,.33,.36),a.r*.75+abs(vF.x)*.15); float fall=smoothstep(.35,1.1,sl); float foam=fall*(.45+.75*smoothstep(.35,.65,b.r)); foam+=smoothstep(.68,.82,b.g)*.16; foam+=smoothstep(.72,1.,abs(vF.x)+b.r*.18-.08)*.16; c=mix(c,vec3(.93,.98,.98),clamp(foam,0.,.95)); float ice=uSnow*mild(vW.xz)*smoothstep(.25,.75,abs(vF.x)*.8+a.g*.55-.1-fall); c=mix(c,vec3(.72,.82,.88)*(.88+.2*b.r),ice*.85); diffuseColor=vec4(c,.94*vF.w);`],
    ['#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'], ['#include <opaque_fragment>', `{ ${WLIGHT} }\n#include <opaque_fragment>`],
  ]);
}

/* ---------------- Models ---------------- */
// aFx: pattern, tint, glow, sway. iFx: birth time, random seed, mode (0 grounded and revealed with the map, 1 always visible), brightness.
const PV = COMMON + `attribute vec4 aFx; attribute vec4 iFx; uniform float uWind; varying vec4 vFx; varying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying vec4 vI;`;
const PPROJ = `
  vec4 wp=vec4(transformed,1.); vec3 org=vec3(0.); float sc=1.;
  #ifdef USE_INSTANCING
    org=instanceMatrix[3].xyz; wp=instanceMatrix*wp; sc=length(instanceMatrix[1].xyz);
    vec2 fg=texture2D(uFog,(org.xz-uWorld.xy)*uWorld.zw).rg; float rr=iFx.z>.5?1.:smoothstep(.3,.7,fg.r); float age=uTime-iFx.x; float gk=clamp(age*1.5,0.,1.); gk=gk>=1.?1.:1.-pow(2.,-9.*gk)*cos(gk*9.5); float grow=max(gk,0.)*smoothstep(.55,1.,rr); if(iFx.z>.2&&iFx.z<.5) grow*=1.-smoothstep(.35,.6,fg.g); wp.xyz=org+(wp.xyz-org)*vec3(mix(.6,1.,grow),grow,mix(.6,1.,grow))*step(.001,grow);
    if(iFx.z<.5) wp.y+=(mix(${PAPER.toFixed(2)},org.y,rr)-org.y);
  #endif
  if(aFx.w>0.&&aFx.w<2.9){ float ph=org.x*1.7+org.z*2.3+iFx.y*6.; float hh=max(transformed.y,0.); float g=sin(uTime*1.3+ph)*.55+sin(uTime*2.9+ph*1.7+wp.x*3.)*.3; if(aFx.x>11.5&&aFx.x<12.5){ float u=aFx.w-1.; wp.x+=sin(uTime*5.-u*3.4+ph)*.006*u*sc; wp.z+=cos(uTime*4.4-u*3.8+ph)*.013*u*sc; } else { wp.x+=g*.055*hh*aFx.w*sc*uWind; wp.z+=g*.03*hh*aFx.w*sc*uWind; } }
  if(aFx.w>2.9){ wp.y+=abs(transformed.x)*sin(uTime*11.+iFx.y*20.)*.9*sc; }
  vFx=aFx; vI=iFx; vWP=wp.xyz; vOP=transformed*sc; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`;
const PF = `uniform vec4 uWorld;` + YEAR + `uniform float uTime,uNight,uLit; uniform sampler2D uNoise; uniform vec3 uSun,uSunCol,uSky; varying vec4 vFx; varying vec3 vOP; varying vec3 vON; varying vec3 vWP; varying vec4 vI;
float h21(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
float lines(float x,float w){ float f=fract(x); float d=min(f,1.-f); float px=fwidth(x); return (1.-smoothstep(w,w+px*1.5,d))*clamp(1.4-px*2.6,0.,1.); }`;
export function propMaterial(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: opts.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!opts.fade, depthWrite: !opts.fade });
  return patch(m, 'prop' + (opts.fade ? 'F' : '') + (opts.double ? 'D' : ''), [['#include <common>', '#include <common>\n' + PV], ['#include <color_vertex>', 'vColor=vec4(color.rgb,1.); \n#ifdef USE_INSTANCING_COLOR\n vColor.rgb=mix(vColor.rgb,vColor.rgb*instanceColor.rgb,aFx.y);\n#endif\n'], ['#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vON=normal;'], ['#include <project_vertex>', PPROJ], WORLDPOS], [
    ['#include <common>', '#include <common>\n' + PF],
    ['#include <color_fragment>', `
      vec3 c=vColor.rgb; int mt=int(vFx.x+.5); float glow=0.; vec3 an=abs(vON); float u=an.x>an.z?vOP.z:vOP.x; float v=vOP.y; float side=1.-smoothstep(.75,.95,an.y);
      if(mt==1){ float n=texture2D(uNoise,vec2(u*5.,v*1.1)).b; c*=.72+.5*n; c*=1.-.28*lines(v*52.,.12)*side; }
      else if(mt==2){ float row=v*74.; float r=floor(row); float s=lines(u*46.+mod(r,2.)*.5,.1); c*=1.-.32*lines(row,.13); c*=1.-.2*s; c*=.86+.28*h21(vec2(floor(u*46.+mod(r,2.)*.5),r)); }
      else if(mt==13){ float row=v*88.; float r=floor(row); c*=1.-.25*lines(row,.1); c*=1.-.13*lines(u*50.+mod(r,2.)*.5,.08); c*=.88+.22*h21(vec2(floor(u*50.+mod(r,2.)*.5),r)); }
      else if(mt==3){ vec2 q=an.y>.8?vec2(vOP.x,vOP.z):vec2(u,v); float row=q.y*62.; float r=floor(row); float cx=q.x*34.+mod(r,2.)*.5+h21(vec2(r,3.))*.3; c*=1.-.24*max(lines(row,.07),lines(cx,.05)); c*=.88+.22*h21(vec2(floor(cx),r)); }
      else if(mt==4){ float q=an.y>.8?vOP.z:u; c*=1.-.3*lines(q*62.,.09); c*=.84+.26*texture2D(uNoise,vec2(floor(q*62.)*.13,v*1.6+q)).g+.06; }
      else if(mt==5){ float row=v*115.; float r=floor(row); c*=1.-.2*max(lines(row,.09),lines(u*56.+mod(r,2.)*.5,.06)); c*=.9+.2*h21(vec2(floor(u*56.+mod(r,2.)*.5),r)); }
      else if(mt==6){ c*=.9+.18*texture2D(uNoise,vec2(u,v)*3.+vI.y).g; }
      else if(mt==7){ vec2 q=vec2(u*38.,v*30.); vec2 cell=floor(q); vec2 f=fract(q); float w=step(.16,f.x)*step(.2,f.y)*side; float r=h21(cell+floor(vI.y*91.)); vec3 gl=mix(c*.5,uSky*.62,.35+.3*r); c=mix(c,gl,w*.8); glow=w*step(.42,r)*vFx.z*.95; }
      else if(mt==8){ float s=pow(max(dot(normalize(vON),normalize(uSun+vec3(0.,.4,0.))),0.),6.); c=c*(.85+.2*texture2D(uNoise,vOP.xy*2.).g)+uSunCol*s*.1; glow=vFx.z*.25; }
      else if(mt==9||mt==14){ float n=texture2D(uNoise,vWP.xz*2.3+vWP.y*1.7).b, n2=texture2D(uNoise,vWP.xy*4.1+vWP.z).g; c*=.64+.42*n+.36*n2; c+=c*uSunCol*.1*max(dot(vON,uSun),0.); }
      else if(mt==10){ c*=.76+.45*texture2D(uNoise,vWP.xz*3.7+vWP.y).b; }
      else if(mt==11){ vec3 day=mix(c,uSky*.7,.25); c=day; glow=vFx.z*step(.25,fract(vI.y*7.3+floor(vOP.x*31.)*.37+floor(vOP.y*17.)*.61)); }
      else if(mt==12){ c*=.93+.1*texture2D(uNoise,vOP.xy*4.).g; }
      if(mt==0) glow=vFx.z;
      // the year: blossom, turning leaves, bare twigs, and snow on whatever faces the sky
      if(vI.z<.9){ float mi=mild(vWP.xz), q=vI.y, lum=dot(c,vec3(.3,.55,.15));
        if(mt==14){ vec3 ac=q<.28?vec3(1.02,.62,.1):q<.52?vec3(1.02,.36,.07):q<.7?vec3(.78,.15,.07):vec3(.84,.74,.2); c=mix(c,ac*lum*2.3,uSeason.z*mi*.92); c=mix(c,vec3(1.,.72,.8)*min(1.15,lum*3.4+.12),uSeason.x*mi*step(.8,q)*.92); c=mix(c,vec3(.52,.42,.35)*lum*1.9,uSeason.w*mi*.72); }
        else if(mt==10) c=mix(c,c*vec3(.68,1.04,.5),uSeason.x*mi*.75);
        float up=smoothstep(.22,.6,normalize(vON).y); if(uSnow>.01&&mt!=8&&vFx.z<1.3){ bool roof=mt==1||mt==2||mt==13; float k=texture2D(uNoise,vWP.xz*(roof?.95:.6)+vWP.y*.4).r*.6+texture2D(uNoise,vWP.xz*3.3+.3).g*.4; c=mix(c,vec3(.82,.87,.95),up*mi*.94*smoothstep(.0,.1,k-(roof?.92:.74)+uSnow*.5)); } }
      diffuseColor.rgb=c*vI.w;
      vec3 warm=mix(vec3(1.,.6,.24),vec3(1.,.83,.58),uLit); float ng=glow*(vFx.z>1.2?.35+.65*uNight:uNight); if(vFx.z>2.9) ng=glow*(.6+.4*sin(uTime*5.+vI.y*9.)); ${opts.fade ? 'diffuseColor.a=clamp(vI.w,0.,1.); diffuseColor.rgb=c;' : ''}`],
    ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(mt==0||mt==8?c:warm)*ng*1.5;'],
  ]);
}
export function propDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  return patch(m, 'propdepth', [['#include <common>', '#include <common>\n' + PV], ['#include <project_vertex>', PPROJ]], []);
}
export function terrainDepth() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  return patch(m, 'terraindepth', [['#include <common>', '#include <common>\n' + COMMON], ['#include <project_vertex>', `vec4 wp=vec4(transformed,1.); wp.y=mix(${PAPER.toFixed(2)},wp.y,revealAt(position.xz)); vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`]], []);
}
