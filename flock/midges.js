// Something to eat: little dancing clouds of midges, strung out as a trail that always
// leads somewhere. After dark the fireflies take over.
import { T, share } from './kit.js';
import { land, at } from './land.js';
const CAP = 64, PER = 18, cl = (x, a, b) => (x < a ? a : x > b ? b : x), rr = (a, b) => a + (b - a) * Math.random(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class Midges {
  constructor(scene) {
    const n = CAP * PER, g = new T.BufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = i % 4 === 3 ? Math.random() * 0.94 : Math.random(); for (let i = 0; i < n; i += PER) s[i * 4 + 3] = 0.99;   /* one in each cloud is its glow */ this.p = new Float32Array(n * 3).fill(-9e3); this.e = new Float32Array(n * 2).fill(-99); this.o = new T.Vector3(); this.u = { uPx: { value: 900 } };
    g.setAttribute('position', (this.ap = new T.BufferAttribute(this.p, 3))); g.setAttribute('aE', (this.ae = new T.BufferAttribute(this.e, 2))); g.setAttribute('aS', new T.BufferAttribute(s, 4)); for (const a of [this.ap, this.ae]) a.setUsage(T.DynamicDrawUsage);
    this.mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: share({ ...this.u }), vertexShader: `attribute vec2 aE; attribute vec4 aS; uniform float uTime,uPx,uNight; varying float vA,vB,vH;
      void main(){ float t=uTime,age=t-aE.x,gone=aE.y>0.?t-aE.y:0.; vec3 m=(aS.xyz-.5)*vec3(2.0,2.9,2.0)+vec3(sin(t*(1.7+aS.x*2.1)+aS.y*40.),sin(t*(1.4+aS.z*2.4)+aS.w*40.)*1.3,cos(t*(1.6+aS.y*2.2)+aS.z*40.))*mix(.62,1.1,uNight); m*=1.+gone*4.; m.y+=gone*3.;
        float halo=step(.944,aS.w); m*=1.-halo*.85; vec4 q=viewMatrix*modelMatrix*vec4(position+m,1.); float d=-q.z; vB=aS.w; vH=halo; vA=smoothstep(0.,1.4,age)*(1.-smoothstep(.05,.5,gone))*smoothstep(420.,250.,d)*smoothstep(1.2,4.,d)*mix(1.,.25+.75*pow(.5+.5*sin(t*(1.6+aS.w*1.8)+aS.x*40.),2.),uNight); gl_Position=projectionMatrix*q; gl_PointSize=mix(clamp(uPx*mix(.24,.34,uNight)*(.6+.7*aS.w)/max(d,1.),2.4,34.),clamp(uPx*5.2/max(d,1.),7.,190.),halo)*(1.+gone*2.); if(vA<.01||age<0.) gl_Position=vec4(2.); }`,
      fragmentShader: `varying float vA,vB,vH; uniform float uNight; uniform vec3 uGlow; void main(){ float r=length(gl_PointCoord-.5)*2., a=pow(max(0.,1.-r),1.5+vH*.6)*vA*(1.-vH*.62); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(1.,.74,.30)*(.55+.75*uGlow)*(1.25+.3*vB),vec3(.80,1.,.42)*1.5,uNight),min(1.,a*1.9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
    this.s = Array.from({ length: CAP }, (_, i) => ({ i, on: false, x: 0, y: 0, z: 0, tr: null })); this.trails = []; this.wait = 3; this.t = 0; this.row = 0; this.rowT = 0;
  }
  clear() { for (const s of this.s) this.off(s); this.trails.length = 0; this.wait = 2.5; this.row = 0; }
  off(s) { s.on = false; for (let k = 0; k < PER; k++) this.p[(s.i * PER + k) * 3 + 1] = -9e3; this.ap.needsUpdate = true; }
  write(s) { for (let k = 0; k < PER; k++) { const i = (s.i * PER + k) * 3; this.p[i] = s.x - this.o.x; this.p[i + 1] = s.y; this.p[i + 2] = s.z - this.o.z; } this.ap.needsUpdate = true; }
  put(x, y, z, now, tr) { const s = this.s.find((q) => !q.on && !(q.e > now - 0.6)); if (!s) return null; Object.assign(s, { on: true, x, y, z, tr, e: 0 }); this.write(s); for (let k = 0; k < PER; k++) { const i = (s.i * PER + k) * 2; this.e[i] = now + (tr ? tr.n * 0.09 : 0); this.e[i + 1] = 0; } this.ae.needsUpdate = true; if (tr) tr.n++; return s; }
  // a trail from just ahead of you to whatever is worth finding
  lay(L, to, now, solid) {
    let h = L.yaw, x = L.x - Math.sin(h) * (22 + L.v * 1.5), z = L.z - Math.cos(h) * (22 + L.v * 1.5), y = L.y, tr = { n: 0, got: 0, x, z }; const ph = rr(0, 6), low = Math.random() < 0.45, base = low ? 3.4 : rr(9, 17), n = 10;
    for (let i = 0; i < n; i++) {
      const g = Math.max(0, land(x, z), land(x - Math.sin(h) * 9, z - Math.cos(h) * 9)), sea = at.h < 0; let up = sea && low ? 2.8 : base + (low ? 0 : 7 * Math.sin(i * 0.75 + ph)) + at.w[2] * 26 + (sea ? 0 : at.w[1] * 7); const k = i / n; if (to) up += (cl(to.y - g, 3, 46) - up) * k * k; y += cl(g + up - y, i ? -7.5 : -14, i ? 7 : 10); if (y < g + 2.4) y = g + 2.4;
      if (!solid || !solid(x, y, z, 2.5)) this.put(x, y, z, now, tr); if (to && Math.hypot(to.x - x, to.z - z) < 24) break;
      h += to ? cl(wrap(Math.atan2(x - to.x, z - to.z) - h), -0.30, 0.30) * 0.8 : 0; h += Math.sin(i * 0.8 + ph) * 0.13; x -= Math.sin(h) * 14; z -= Math.cos(h) * 14; tr.x = x; tr.z = z; }
    tr.all = tr.n; if (tr.n > 3) this.trails.push(tr); return tr;
  }
  // how many were caught in this instant
  update(dt, L, reach, now, cam, px) {
    this.u.uPx.value = px; const X = Math.round(cam.x / 1024) * 1024, Z = Math.round(cam.z / 1024) * 1024; if (X !== this.o.x || Z !== this.o.z) { this.o.set(X, 0, Z); this.mesh.position.copy(this.o); for (const s of this.s) if (s.on) this.write(s); } let got = 0; this.rowT -= dt; if (this.rowT < 0) this.row = 0; this.full = false;
    const fx = L.vx / L.v, fz = L.vz / L.v; for (const s of this.s) { if (!s.on) continue; const dx = s.x - L.x, dy = s.y - L.y, dz = s.z - L.z, d = dx * dx + dy * dy + dz * dz; if (d < reach * reach) { s.on = false; s.e = now; for (let k = 0; k < PER; k++) this.e[(s.i * PER + k) * 2 + 1] = now; this.ae.needsUpdate = true; got++; this.row++; this.rowT = 2.6; if (s.tr) { s.tr.n--; s.tr.got++; if (s.tr.got === s.tr.all) this.full = true; } } else if (d > 1.5e5 || (d > 4900 && dx * fx + dz * fz < -40)) { this.off(s); if (s.tr) s.tr.n--; } }
    for (let i = this.trails.length - 1; i >= 0; i--) if (this.trails[i].n < 1) this.trails.splice(i, 1); this.wait -= dt; return got;
  }
}
