// The look. One light, one air: everything is lit by the same low sun and fades
// into the same haze, which is also the colour of the sky behind it.
import * as T from './lib/three.module.min.js';

const col = new T.Color();
export const rgb = (h) => { col.set(h); return [col.r, col.g, col.b]; };
export const SUN = new T.Vector3(0.52, 0.50, -0.66).normalize();

// tiling noise, four kinds, looked up instead of computed: soft, softer, fine, grain
const [noise, bump] = (() => {
  const n = 256, d = new Uint8Array(n * n * 4), oct = (cells, seed) => { const g = new Float32Array(cells * cells); let r = seed; for (let i = 0; i < g.length; i++) { r = (r * 16807) % 2147483647; g[i] = r / 2147483647; } return (x, y) => { x *= cells / n; y *= cells / n; const i = x | 0, j = y | 0; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (j % cells) * cells, b = ((j + 1) % cells) * cells, c = i % cells, e = (i + 1) % cells; return (g[a + c] * (1 - u) + g[a + e] * u) * (1 - v) + (g[b + c] * (1 - u) + g[b + e] * u) * v; }; };
  const set = (seed, base, count, fall) => { const o = []; let w = 0; for (let i = 0; i < count; i++) { const k = fall ** i; o.push([oct(base << i, seed + i * 977), k]); w += k; } return (x, y) => { let s = 0; for (const [f, k] of o) s += f(x, y) * k; return s / w; }; };
  const A = set(1234, 4, 6, 0.55), B = set(9871, 4, 4, 0.5), C = set(5551, 16, 4, 0.7), D = set(777, 128, 1, 1), st = (v, k) => Math.max(0, Math.min(255, (0.5 + (v - 0.5) * k) * 255));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = st(A(x, y), 1.7); d[i + 1] = st(B(x, y), 1.8); d[i + 2] = st(C(x, y), 1.8); d[i + 3] = st(D(x, y), 1); }
  // and the slopes of the fine and the soft one, for light to catch on
  const b = new Uint8Array(n * n * 4), at = (x, y, c) => (c ? A(x, y) : C(x, y)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, w = (v) => (v + n) % n; for (let c = 0; c < 2; c++) { b[i + c * 2] = st(0.5 + (at(w(x + 1), y, c) - at(w(x - 1), y, c)) * (c ? 7 : 2.4), 1); b[i + c * 2 + 1] = st(0.5 + (at(x, w(y + 1), c) - at(x, w(y - 1), c)) * (c ? 7 : 2.4), 1); } }
  return [d, b].map((k) => { const t = new T.DataTexture(k, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
})();

export const U = {
  time: { value: 0 }, noise: { value: noise }, bump: { value: bump }, sun: { value: SUN }, top: { value: new T.Color() }, hor: { value: new T.Color() }, glow: { value: new T.Color() }, gnd: { value: new T.Color() },
  haze: { value: 0.0009 }, fall: { value: 1 / 170 }, near: { value: 0 }, night: { value: 0 }, year: { value: new T.Vector4(1, 0, 0, 0) }, shade: { value: 0.5 }, wind: { value: new T.Vector2(0.8, 0.6) },
};
const SHARED = { uTime: U.time, uNoise: U.noise, uBump: U.bump, uSun: U.sun, uTop: U.top, uHor: U.hor, uGlow: U.glow, uGnd: U.gnd, uHaze: U.haze, uFall: U.fall, uNear: U.near, uNight: U.night, uYear: U.year, uShade: U.shade, uWind: U.wind };
export const share = (o) => Object.assign(o, SHARED);

export const AIR = `
  uniform float uTime,uHaze,uFall,uNear,uNight,uShade; uniform sampler2D uNoise,uBump; uniform vec3 uSun,uTop,uHor,uGlow,uGnd; uniform vec2 uWind; uniform vec4 uYear;   // spring, summer, autumn, winter
  vec3 airCol(vec3 d){ float g=max(dot(d,uSun),0.); return mix(uHor,uGlow,clamp(pow(g,5.)*.42+pow(g,36.)*.34,0.,1.)*smoothstep(-.35,.1,uSun.y)); }
  float veil(vec3 to){ float d=length(to), q=clamp(to.y*uFall,-6.,6.), den=exp(-max(cameraPosition.y,0.)*uFall)*(abs(q)>.001?(1.-exp(-q))/q:1.); return 1.-exp(-pow(d*uHaze*den,1.35)); }
  vec3 air(vec3 c,vec3 to){ float lm=dot(c,vec3(.25,.62,.13)); c=mix(c,lm*vec3(.74,.94,1.30),uNight*.50*(1.-smoothstep(.16,.55,lm))); return mix(c,airCol(normalize(to)),veil(to)); }
  vec3 around(vec3 r){ return r.y>0.?mix(airCol(r),uTop,pow(clamp(r.y,0.,1.),.55)):mix(airCol(r),uGnd,smoothstep(0.,-.35,r.y)); }
  float cloudShade(vec2 p){ return mix(1.,smoothstep(.36,.56,texture2D(uNoise,p/2048.+uTime*uWind*.0011).g),uShade); }`;

// every lit thing shares this: the same air, the same drifting cloud shadows
const SUNLIT = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;');
export function bend(mat, tweak) {
  mat.fog = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, SHARED);
    s.vertexShader = 'uniform float uTime; uniform vec2 uWind; varying vec3 vHz; varying vec2 vWp;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vHz=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
      { vec4 wp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp;
      #endif
      vWp=(mat3(modelMatrix)*wp.xyz).xz+mod(modelMatrix[3].xz,4096.); }`);
    s.fragmentShader = 'varying vec3 vHz; varying vec2 vWp; float gSun=1.;\n' + AIR + '\n' + s.fragmentShader
      .replace('#include <lights_fragment_begin>', 'gSun=cloudShade(vWp);\n' + SUNLIT)
      .replace('#include <opaque_fragment>', '/*add*/ outgoingLight=air(outgoingLight,vHz);\n#include <opaque_fragment>');
    if (tweak) tweak(s);
  };
  return mat;
}

/* surfaces: 0 matte, 1 masonry and windows, 2 layered rock, 3 clipped hedge, 4 ice, 5 metal, 6 lit,
   7 leaves, 8 wood, 9 dressed stone, 10 cloth, 11 whirling water, 12 glass tower, 13 snow */
// whatever drifts between you and the flock thins away
export const THIN = `{ float nd=length(vHz); if(nd<uNear){ float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(ig>smoothstep(uNear*.45,uNear,nd)) discard; } }`;
export const surf = bend(new T.MeshLambertMaterial({ vertexColors: true, shadowSide: T.FrontSide }), (s) => {
  s.vertexShader = s.vertexShader
    .replace('void main() {', 'attribute float pat; varying float vPat; varying vec3 vO,vN2; varying float vR;\nvoid main() {')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPat=pat;
      #ifdef USE_INSTANCING
        vec3 org=instanceMatrix[3].xyz; vR=fract(org.x*.371+org.z*.0131);
        if(pat>6.5&&pat<7.5){ float sw=sin(uTime*1.7+position.y*.6+org.z)*.05+sin(uTime*2.9+position.x*2.+org.x)*.03; transformed.xz+=sw*vec2(1.,.6)*min(1.,position.y*.15); }
        vO=mat3(instanceMatrix)*transformed; vN2=normalize(mat3(instanceMatrix)*normal);
      #else
        vR=.3; vO=(modelMatrix*vec4(transformed,1.)).xyz; vN2=normalize(mat3(modelMatrix)*normal);
      #endif`);
  s.fragmentShader = s.fragmentShader
    .replace('void main() {', `varying float vPat; varying vec3 vO,vN2; varying float vR; float gS=0.,gGlow=0.,gLeaf=0.; vec2 gN=vec2(0.); vec3 gRef=vec3(0.);
      vec2 F(vec2 p){return texture2D(uBump,p).rg*2.-1.;} vec2 S(vec2 p){return texture2D(uBump,p).ba*2.-1.;}
      void main() {`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      ${THIN}
      int pt=int(vPat+.5); vec3 c=diffuseColor.rgb, an=abs(vN2); vec2 q=an.y>.7?vO.xz:(an.x>an.z?vO.zy:vO.xy);
      if(pt==1||pt==12){
        if(an.y<.5){
          vec2 cell=pt==1?vec2(1.35,1.75):vec2(1.1,1.9),g=vec2(q.x,vO.y)/cell,id=floor(g);vec2 f=fract(g)-.5;
          float r=texture2D(uNoise,(id+floor(vR*90.))/128.).a, fade=1.-smoothstep(60.,170.,length(vHz));
          vec2 e=fwidth(g)*.75; float w=pt==1?smoothstep(.26+e.x,.26-e.x,abs(f.x))*smoothstep(.34+e.y,.34-e.y,abs(f.y)):smoothstep(.46+e.x,.46-e.x,abs(f.x))*smoothstep(.44+e.y,.44-e.y,abs(f.y));
          w*=step(1.,g.y); c*=.90+.18*texture2D(uNoise,q*.035).r; if(pt==1){ float band=smoothstep(.40,.5,abs(f.y)); c*=1.-.10*band; }
          gRef=vec3(w*(pt==1?.62:.85)); c=mix(c,vec3(.045,.06,.075),w*.88); float lit=step(.86,r)*w*(.35+.65*fade); gGlow=lit*.55; c=mix(c,vec3(1.,.72,.40),lit*.75);
        } else c*=.8;
      } else if(pt==2){
        float n=texture2D(uNoise,q*.03+vR).r, y=vO.y*.9+n*3.2; float b=texture2D(uNoise,vec2(.21,y*.035+vR)).b, b2=texture2D(uNoise,vec2(.7,y*.13)).b;
        c*=.62+.62*b; c=mix(c,c*vec3(1.22,1.12,1.0),smoothstep(.5,.75,b2)*.6); float fine=texture2D(uNoise,q*vec2(.16,.10)).b; c*=.82+.36*fine; gN=vec2(F(q*vec2(.10,.07)).x*.40,(texture2D(uNoise,vec2(.7,y*.13+.012)).b-b2)*2.2+F(q*.12).y*.25);
      } else if(pt==3){
        float a=texture2D(uNoise,q*.20).b,b=texture2D(uNoise,q*.55+.3).a; c*=.42+.75*a+.35*b; c*=.85+.3*texture2D(uNoise,q*.02).r; gN=F(q*.20)*.55; gLeaf=.35;
      } else if(pt==4){
        float n=texture2D(uNoise,q*vec2(.05,.016)+vR).r,f2=texture2D(uNoise,q*vec2(.10,.03)).b; c=mix(c,vec3(.14,.34,.45),smoothstep(.40,.85,n)*.55); c=mix(c,vec3(.90,.94,.97),smoothstep(.55,.80,f2)*.55); gN=F(q*vec2(.07,.022))*vec2(.75,.28)+S(q*.03)*.35; gRef=vec3(.24); gS=.35;
      } else if(pt==5){ gRef=c*.95; c*=.22; gS=1.6; }
      else if(pt==6) gGlow=1.;
      else if(pt==7){ gLeaf=1.; c*=.82+.36*vR; c=mix(c,c.grb*vec3(1.05,.9,1.),(vR-.5)*.18); }
      else if(pt==8){ c*=.70+.55*texture2D(uNoise,q*vec2(.5,.06)+vR).b; }
      else if(pt==9){ vec2 g=q/vec2(1.5,.75); g.x+=.5*mod(floor(g.y),2.); vec2 f=abs(fract(g)-.5); float j=smoothstep(.5,.465,max(f.x*1.,f.y)); c*=.76+.42*texture2D(uNoise,q*.07+vR).r; c*=mix(.80,1.,j); gN=F(q*.12)*.10; }
      else if(pt==10) gLeaf=.8;
      else if(pt==11){ float n=texture2D(uNoise,vec2(atan(vO.x,vO.z)*.318+uTime*.35+vO.y*.028,vO.y*.012-uTime*.10)).b; c=mix(vec3(.42,.52,.56),vec3(.86,.90,.91),smoothstep(.2,.8,n)); gLeaf=.4; }
      else if(pt==13){ c*=.93+.1*texture2D(uNoise,q*.1).r; gN=F(q*.06)*.22; }
      diffuseColor.rgb=c;`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(gN!=vec2(0.)){ vec3 w=abs(vN2); vec3 o=w.y>.7?vec3(gN.x,0.,gN.y):(w.x>w.z?vec3(0.,gN.y,gN.x):vec3(gN.x,gN.y,0.)); normal=normalize(normal-(viewMatrix*vec4(o,0.)).xyz*(1.-.7*smoothstep(50.,150.,length(vHz)))); }`)
    .replace('/*add*/', `{
      vec3 V=normalize(vHz), Nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float fr=pow(1.-abs(dot(V,Nw)),4.);
      if(gRef.r>0.){ vec3 R=reflect(V,Nw); float sh=pow(max(dot(R,uSun),0.),60.)*gS; outgoingLight+=gRef*around(R)*(.55+.9*fr)+uGlow*sh; }
      if(gLeaf>0.){ float tr=pow(max(dot(V,uSun),0.),2.5); outgoingLight+=diffuseColor.rgb*uGlow*(tr*1.5+.10)*gLeaf; }
      outgoingLight+=diffuseColor.rgb*gGlow*1.7+uHor*fr*.05; }
      `);
});

/* clouds are soft sprites, lit from the sun's side */
export const cloudMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: share({ }), defines: {},
  vertexShader: `varying vec2 vQ; varying vec3 vHz; varying float vR; varying vec3 vT;
    void main(){ vec4 o=modelMatrix*vec4(instanceMatrix[3].xyz,1.); vec2 k=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); vR=fract(o.x*.37+o.z*.017); vQ=position.xy;
      vec4 m=viewMatrix*o; m.xy+=position.xy*k*vec2(5.6,3.3); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vT=instanceColor; gl_Position=projectionMatrix*m; }`,
  fragmentShader: `${AIR}
    varying vec2 vQ; varying vec3 vHz; varying float vR; varying vec3 vT;
    float body(vec2 q){ float n=texture2D(uNoise,q*.17+vR*7.).r*.62+texture2D(uNoise,q*.43+vR*3.+uTime*.002).r*.38; float r=length(q*vec2(1.,q.y<0.?1.7:1.)); return n*1.25-r*.98; }
    void main(){ vec2 q=vQ*2.; float a=body(q); float al=smoothstep(-.12,.38,a)*smoothstep(1.,.72,length(q)); if(al<.01) discard;
      float d=body(q+vec2(.24,.26)); float li=clamp(.62+(a-d)*1.5+q.y*.22,0.,1.); vec3 c=mix(mix(uTop,uHor,.55)*.86,mix(vec3(1.),uGlow,.25)*1.12,li)*vT;
      float near=smoothstep(4.,16.,length(vHz))*smoothstep(0.,4.5,vHz.y+cameraPosition.y); gl_FragColor=vec4(air(c,vHz),al*.92*near);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/* ---------- geometry: small parts, merged, coloured per vertex */
const G = {};
export const prim = {
  box: (w = 1, h = 1, d = 1) => (G[`b${w},${h},${d}`] ??= new T.BoxGeometry(w, h, d)),
  ball: (r = 1, a = 14, b = 10) => (G[`s${r},${a},${b}`] ??= new T.SphereGeometry(r, a, b)),
  ico: (r = 1, d = 1) => (G[`i${r},${d}`] ??= new T.IcosahedronGeometry(r, d)),
  cyl: (a = 1, b = 1, h = 1, n = 12, m = 1, open = false) => (G[`c${a},${b},${h},${n},${m},${open}`] ??= new T.CylinderGeometry(a, b, h, n, m, open)),
  cone: (r = 1, h = 1, n = 12) => (G[`k${r},${h},${n}`] ??= new T.ConeGeometry(r, h, n)),
  ring: (r = 1, t = 0.2, a = 8, b = 28, arc = Math.PI * 2) => (G[`t${r},${t},${a},${b},${arc}`] ??= new T.TorusGeometry(r, t, a, b, arc)),
  lathe: (pts, n = 20) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), n),
};
export const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const hh = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function n3d(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(hh(i, j, k), hh(i + 1, j, k), u), l(hh(i, j + 1, k), hh(i + 1, j + 1, k), u), v), l(l(hh(i, j, k + 1), hh(i + 1, j, k + 1), u), l(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), u), v), w); }
// push a shape about, then work out its light again
export function warp(geo, fn) {
  const g = geo.clone(), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
  // stitch the normals where a round shape joins itself
  const n = g.attributes.normal, m = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, a = m.get(k) || [0, 0, 0, []]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); a[3].push(i); m.set(k, a); } for (const a of m.values()) { const l = Math.hypot(a[0], a[1], a[2]) || 1; for (const i of a[3]) n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g;
}
export const rough = (geo, amp, f, seed = 0, flat = 0) => warp(geo, (v) => { const n = n3d(v.x * f + seed, v.y * f * 0.8, v.z * f + 9) * 0.65 + n3d(v.x * f * 2.6, v.y * f * 2.4 + seed, v.z * f * 2.6) * 0.35, l = Math.hypot(v.x, v.z) || 1, k = 1 + (n - 0.5) * 2 * amp; v.x *= k; v.z *= k; if (!flat) v.y += (n - 0.5) * amp * 1.4; });

// a crown of leaves: small blades laid over soft shapes, lit as one mass.
// blobs: [x,y,z,rx,ry,rz]; up > 0 stands the blades upright, down < 0 lets them hang
export function leaves(blobs, count, size, dark, light, { up = 0, seed = 7, long = 1.7, cap = null, core = 0.80 } = {}) {
  const R = seeded(seed), P = [], N = [], C = [], a = rgb(dark), b = rgb(light), cp = cap && rgb(cap), vol = blobs.map((q) => q[3] * q[4] + q[4] * (q[5] ?? q[3])), tot = vol.reduce((x, y) => x + y, 0); let y0 = 1e9, y1 = -1e9; for (const q of blobs) { y0 = Math.min(y0, q[1] - q[4]); y1 = Math.max(y1, q[1] + q[4]); }
  const n = new T.Vector3(), t = new T.Vector3(), s = new T.Vector3(), p = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  blobs.forEach((q, bi) => {
    const m = Math.round(count * vol[bi] / tot), [x, y, z, rx, ry] = q, rz = q[5] ?? rx;
    for (let i = 0; i < m; i++) {
      const h = 1 - 2 * (i + R()) / m, ph = i * 2.39996 + R() * 0.6, r = Math.sqrt(1 - h * h), k = 0.80 + R() * 0.30; n.set(Math.cos(ph) * r, h, Math.sin(ph) * r); p.set(x + n.x * rx * k, y + n.y * ry * k, z + n.z * rz * k);
      if (blobs.some((o, j) => j !== bi && ((p.x - o[0]) / o[3]) ** 2 + ((p.y - o[1]) / o[4]) ** 2 + ((p.z - o[2]) / (o[5] ?? o[3])) ** 2 < 0.55)) continue;   // hidden inside a neighbour
      s.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9).add(n).normalize(); t.crossVectors(s, Y); if (t.lengthSq() < 0.01) t.set(1, 0, 0); t.normalize(); t.applyAxisAngle(s, up ? Math.PI / 2 + (R() - 0.5) * 0.7 : R() * 6.28);
      const w = new T.Vector3().crossVectors(s, t), L = size * (0.6 + R() * 0.8), W = L / long, sh = 0.30 + 0.70 * Math.max(0, Math.min(1, (p.y - y0) / (y1 - y0))) ** 0.8 * (0.75 + 0.25 * k), mx = Math.min(1, R() ** 1.4 * 0.8 + 0.25 * sh), sn = cp ? Math.max(0, Math.min(1, (n.y - 0.05) * 1.6 + R() * 0.5)) : 0, c = [0, 1, 2].map((e) => { const v = (a[e] + (b[e] - a[e]) * mx) * (0.42 + 0.72 * sh); return cp ? v + (cp[e] - v) * sn : v; });
      const v = [[t, L], [w, W], [t, -L], [w, -W]].map(([d, k2]) => [p.x + d.x * k2, p.y + d.y * k2, p.z + d.z * k2]), nn = [n.x + s.x * 0.45, n.y + s.y * 0.45 + 0.12, n.z + s.z * 0.45], l = Math.hypot(...nn);
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...v[j]); N.push(nn[0] / l, nn[1] / l, nn[2] / l); C.push(...c); }
    }
  });
  const g = new T.BufferGeometry(), f = (x, k) => new T.Float32BufferAttribute(x, k); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3));
  const cd = new T.Color().setRGB(a[0] * 0.8, a[1] * 0.8, a[2] * 0.8); return [[g, null, { pat: 7 }], ...(core ? blobs.map((q) => [prim.ico(1, 2), () => '#' + cd.getHexString(), { p: [q[0], q[1], q[2]], s: [q[3] * core, q[4] * core, (q[5] ?? q[3]) * core], pat: 7 }]) : [])];
}

const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(), n3 = new T.Matrix3();
// part: [geometry, colour | (x,y,z,i)=>hex | null for its own, {p,r,s,pat}]
export function build(parts, extra) {
  const P = [], N = [], C = [], A = [], X = {};
  if (extra) for (const k of extra) X[k] = [];
  for (const [geo, color, o = {}] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal, own = color === null ? g.attributes.color.array : null;
    e3.set(...(o.r || [0, 0, 0])); q4.setFromEuler(e3); const s = o.s ?? 1;
    m4.compose(v3.set(...(o.p || [0, 0, 0])), q4, Array.isArray(s) ? s3.set(...s) : s3.set(s, s, s)); n3.getNormalMatrix(m4);
    const fn = typeof color === 'function', c0 = fn || own ? null : rgb(color);
    for (let i = 0; i < p.count; i++) {
      v3.fromBufferAttribute(p, i); const c = own ? [own[i * 3], own[i * 3 + 1], own[i * 3 + 2]] : fn ? rgb(color(v3.x, v3.y, v3.z, i, n.getX(i), n.getY(i), n.getZ(i))) : c0;
      v3.applyMatrix4(m4); P.push(v3.x, v3.y, v3.z);
      if (extra) for (const k of extra) X[k].push(typeof o[k] === 'function' ? o[k](v3.x, v3.y, v3.z) : o[k] ?? 0);
      v3.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); N.push(v3.x, v3.y, v3.z); C.push(...c); A.push(o.pat || 0);
    }
    if (g !== geo) g.dispose();
  }
  const b = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k);
  b.setAttribute('position', f(P, 3)); b.setAttribute('normal', f(N, 3)); b.setAttribute('color', f(C, 3)); b.setAttribute('pat', f(A, 1));
  for (const k in X) b.setAttribute(k, f(X[k], 1));
  return b;
}
// a smooth skin over a row of ovals: [z, y, half width, half height]
export function loft(rows, n = 10) {
  const P = [], I = []; for (const [z, y, w, h] of rows) for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; P.push(Math.cos(a) * w, y + Math.sin(a) * h, z); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); return warp(g, () => {});
}

/* ---------- pools: every kind of prop is one instanced draw */
const mm = new T.Matrix4(), mq = new T.Quaternion(), me = new T.Euler(), mp = new T.Vector3(), ms = new T.Vector3();
export class Pool {
  constructor(scene, geo, cap = 90, shadow = true, mat = surf) {
    this.mesh = new T.InstancedMesh(geo, mat, cap); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.setColorAt(0, new T.Color(1, 1, 1)); this.mesh.instanceColor.array.fill(1);
    this.list = []; this.cap = cap; scene.add(this.mesh); this.mesh.visible = false;
  }
  add(x, y, s, o = {}) {
    if (this.list.length >= this.cap) return null;
    const h = { pool: this, i: this.list.length, x, y, s, rx: o.rx || 0, ry: o.ry || 0, rz: o.rz || 0, k: o.k ?? 1, kx: o.kx ?? 1, ky: o.ky ?? 1, kz: o.kz ?? 1, tint: o.tint };
    this.list.push(h); this.mesh.count = this.list.length; this.mesh.visible = true; this.put(h); this.tint(h); return h;
  }
  tint(h) { const a = this.mesh.instanceColor.array, c = h.tint ? rgb(h.tint) : [1, 1, 1]; a.set(c, h.i * 3); this.mesh.instanceColor.needsUpdate = true; }
  put(h) {
    me.set(h.rx, h.ry, h.rz); mq.setFromEuler(me);
    mm.compose(mp.set(h.x, h.y, -h.s), mq, ms.set(h.k * h.kx, h.k * h.ky, h.k * h.kz));
    mm.toArray(this.mesh.instanceMatrix.array, h.i * 16); this.mesh.instanceMatrix.needsUpdate = true;
  }
  drop(h) {
    if (h.i < 0) return; const last = this.list.pop();
    if (last !== h) { last.i = h.i; this.list[h.i] = last; this.put(last); this.tint(last); }
    h.i = -1; this.mesh.count = this.list.length; if (!this.list.length) this.mesh.visible = false;
  }
}
export { T };
