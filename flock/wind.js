// Rivers of wind. A long bright current swoops over the country; fly into it and it carries you.
import { T, share, AIR } from './kit.js';
import { land, places, river } from './land.js';
const N = 240, STEP = 4, STR = 18, cl = (x, a, b) => (x < a ? a : x > b ? b : x), rr = (a, b) => a + (b - a) * Math.random(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const LONG = (N - 1) * STEP;
export class Wind {
  constructor(scene) {
    this.P = new Float64Array(N * 3); this.on = false; this.a = 0; this.i = 0; this.d = 999; this.riding = false; this.rode = 0; this.t = 0; this.wait = 24; this.f = 0; this.o = new T.Vector3(); this.u = { uA: { value: 0 }, uIn: { value: 0 } };
    const g = new T.BufferGeometry(), n = N * 2 * STR, idx = []; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); const e = new Float32Array(n * 2), r = new Float32Array(n * 4);
    for (let s = 0; s < STR; s++) { const a = [Math.random(), Math.random(), Math.random(), Math.random()]; for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const v = (s * N + i) * 2 + k; e[v * 2] = k * 2 - 1; e[v * 2 + 1] = i * STEP; r.set(a, v * 4); if (k && i < N - 1) { const b = v - 1; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } }
    g.setAttribute('position', (this.ap = new T.BufferAttribute(this.p, 3))); g.setAttribute('aT', (this.at = new T.BufferAttribute(this.q, 3))); g.setAttribute('aE', new T.BufferAttribute(e, 2)); g.setAttribute('aR', new T.BufferAttribute(r, 4)); g.setIndex(new T.Uint32BufferAttribute(idx, 1));
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: share({ ...this.u }), vertexShader: `attribute vec3 aT; attribute vec2 aE; attribute vec4 aR; uniform float uTime,uIn; varying vec3 vHz; varying float vS,vX; varying vec4 vR; varying float vF;
      void main(){ vS=aE.y; vX=aE.x; vR=aR; vec3 rt=normalize(vec3(-aT.z,0.,aT.x)), up=cross(rt,aT); float a=aR.x*6.283+vS*.012*(aR.y-.35)+uTime*.25, rad=(1.2+6.8*sqrt(aR.z))*(.75+.25*sin(vS*.021+aR.w*6.3)); vec4 m=viewMatrix*modelMatrix*vec4(position+rt*cos(a)*rad+up*sin(a)*rad*.62,1.); vec3 d=(viewMatrix*vec4(aT,0.)).xyz; float z=length(m.xyz); m.xyz+=normalize(cross(d,m.xyz))*aE.x*(.030+.055*aR.w+z*.0011); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vF=smoothstep(3.,14.,z)*smoothstep(1000.,420.,z); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float uA,uIn; varying vec3 vHz; varying float vS,vX,vF; varying vec4 vR; ${AIR} void main(){ float v=fract(vS*.0052*(.8+vR.y*.5)-uTime*(.20+.16*vR.x+.22*uIn)+vR.z*7.3), a=smoothstep(0.,.42,v)*smoothstep(.66,.60,v); a=(.13+.87*a)*(1.-vX*vX)*smoothstep(0.,60.,vS)*smoothstep(${LONG.toFixed(1)},${(LONG - 90).toFixed(1)},vS)*vF*uA*(.50+.35*vR.w+.20*uIn); if(a<.004) discard; gl_FragColor=vec4(uHor*.55+uGlow*.95,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.visible = false; scene.add(this.mesh);
  }
  clear() { this.on = this.riding = false; this.a = 0; this.wait = 24; this.mesh.visible = false; }
  // lay one across the country ahead: valleys and shores, never a crowded street
  lay(L) {
    let best = null, top = -1e9; for (let k = 0; k < 9; k++) { const a = L.yaw + rr(-0.5, 0.5), d = rr(120, 210), c = { x: L.x - Math.sin(a) * d, z: L.z - Math.cos(a) * d, yaw: L.yaw + rr(-0.45, 0.45), p: [rr(0, 6.3), rr(0, 6.3), rr(0, 6.3)] }; let x = c.x, z = c.z, y = c.yaw, s = Math.random() * 0.4; for (let i = 0; i < N; i += 10) { y += this.curve(c, i) * 10; x -= Math.sin(y) * STEP * 10; z -= Math.cos(y) * STEP * 10; const w = places(x, z); s += -w[2] * 0.5 + w[3] * 0.10 + w[5] * 0.08 + (river(x, z) < 60 ? 0.05 : 0); } if (s > top) { top = s; best = c; } } if (top < -1.6) return false;
    const P = this.P, H = new Float64Array(N); let { x, z, yaw: y } = best; for (let i = 0; i < N; i++) { P[i * 3] = x; P[i * 3 + 2] = z; const w = places(x, z); H[i] = Math.max(0, land(x, z)) + w[1] * 5 + w[2] * 70; y += this.curve(best, i); x -= Math.sin(y) * STEP; z -= Math.cos(y) * STEP; }
    let Y = new Float64Array(N); for (let i = 0; i < N; i++) { let m = 0; for (let k = -5; k < 9; k++) m = Math.max(m, H[cl(i + k, 0, N - 1)]); Y[i] = m + 9 + 20 * (0.5 + 0.5 * Math.sin(i * STEP * 0.0165 + best.p[2])) ** 1.6; } for (let q = 0; q < 3; q++) { const A = new Float64Array(N); for (let i = 0; i < N; i++) { let s = 0; for (let k = -7; k <= 7; k++) s += Y[cl(i + k, 0, N - 1)]; A[i] = s / 15; } Y = A; } for (let i = 0; i < N; i++) P[i * 3 + 1] = Math.max(Y[i], H[i] + 6.5);
    this.o.set(Math.round(P[0] / 512) * 512, 0, Math.round(P[2] / 512) * 512); this.mesh.position.copy(this.o); const t = [0, 0, 0]; for (let i = 0; i < N; i++) { this.way(i, t); for (let s = 0; s < STR; s++) for (let k = 0; k < 2; k++) { const v = ((s * N + i) * 2 + k) * 3; this.p[v] = P[i * 3] - this.o.x; this.p[v + 1] = P[i * 3 + 1]; this.p[v + 2] = P[i * 3 + 2] - this.o.z; this.q[v] = t[0]; this.q[v + 1] = t[1]; this.q[v + 2] = t[2]; } } this.ap.needsUpdate = this.at.needsUpdate = true;
    this.on = true; this.t = 0; this.i = 0; this.rode = 0; this.done = false; return true;
  }
  curve(c, i) { const s = i * STEP; return (0.0080 * Math.sin(s * 0.0105 + c.p[0]) + 0.0058 * Math.sin(s * 0.0235 + c.p[1])) * STEP; }
  way(i, o) { const P = this.P, a = Math.max(0, i - 1) * 3, b = Math.min(N - 1, i + 1) * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.hypot(x, y, z) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; }
  // the place s metres along
  spot(s, o) { const f = cl(s / STEP, 0, N - 1.001), i = f | 0, k = f - i, P = this.P; o[0] = P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * k; o[1] = P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * k; o[2] = P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * k; return o; }
  // returns 'in', 'end' or 'out' the moment one of those happens
  update(dt, L, steer) {
    let news = null; this.u.uIn.value += ((this.riding ? 1 : 0) - this.u.uIn.value) * Math.min(1, dt * 3); this.a += ((this.on ? 1 : 0) - this.a) * Math.min(1, dt * (this.on ? 0.9 : 1.6)); this.u.uA.value = this.a; this.mesh.visible = this.a > 0.01; if (!this.on) { this.wait -= dt; return null; } this.t += dt;
    const P = this.P, far = (i) => (P[i * 3] - L.x) ** 2 + (P[i * 3 + 1] - L.y) ** 2 + (P[i * 3 + 2] - L.z) ** 2; if (this.riding || this.f++ % 6 === 0) { let b = this.i, m = 1e18; const lo = this.riding ? Math.max(0, this.i - 3) : 0, hi = this.riding ? Math.min(N, this.i + 14) : N; for (let i = lo; i < hi; i++) { const d = far(i); if (d < m) { m = d; b = i; } } this.i = b; this.d = Math.sqrt(m); }
    if (!this.riding) { if (this.d < 11 && this.i < N - 25) { this.riding = true; news = 'in'; } else if (this.d > 520 || this.t > 75) { this.on = false; this.wait = 26; } return news; }
    // carried: it pulls you along and gently to the middle, and lets go if you insist
    const j = Math.min(N - 1, this.i + 3 + ((L.v * 0.42 / STEP) | 0)) * 3, dx = P[j] - L.x, dy = P[j + 1] - L.y, dz = P[j + 2] - L.z, h = Math.hypot(dx, dz), hold = 1 - 0.75 * Math.min(1, Math.abs(steer.mx)); L.yaw += cl(wrap(Math.atan2(-dx, -dz) - L.yaw), -0.8, 0.8) * Math.min(1, dt * 3.4 * hold); L.pitch += cl(Math.atan2(dy, h) - L.pitch, -0.7, 0.7) * Math.min(1, dt * 5 * (1 - 0.75 * Math.min(1, Math.abs(steer.my)))); L.v += (72 - L.v) * Math.min(1, dt * 1.5); this.rode += L.v * dt;
    if (this.i > N - 8) { this.riding = this.on = false; this.wait = 40; return 'end'; } if (this.d > 24) { this.riding = false; return 'out'; } return news;
  }
}
