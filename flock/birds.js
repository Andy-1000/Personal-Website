// Flight. The flock moves the way starlings do. The leader's path is remembered,
// so a turn runs back through it like a wave. Each bird keeps a loose place in a
// shape that is always stretching, bending and pinching, and inside that it minds
// its seven nearest neighbours: match them, don't touch them. Alarms ripple out
// from wherever something happened. Squeezing pours the whole thing into a rope.
import { T, build, loft, bend, rgb } from './kit.js';

export const CAP = 1300, DRAW = 2100;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// fixed character for each bird: two random numbers, and a place in a unit ball
const R1 = new Float32Array(CAP), R2 = new Float32Array(CAP), BX = new Float32Array(CAP), BY = new Float32Array(CAP), BZ = new Float32Array(CAP);
{ let a = 7; const rn = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < CAP; i++) { R1[i] = rn(); R2[i] = rn(); const z = rn() * 2 - 1, h = rn() * 6.2832, q = Math.sqrt(1 - z * z), k = Math.pow(rn(), 0.42) * (rn() < 0.05 ? 1.3 : 1); BX[i] = Math.cos(h) * q * k; BY[i] = Math.sin(h) * q * k; BZ[i] = z * k; } }
// the neighbour grid
const CS = 2.2, GX = 26, GY = 16, GZ = 22, head = new Int16Array(GX * GY * GZ), next = new Int16Array(CAP);

// a starling: compact body, short square tail, wings like two sharp triangles
function birdGeo() {
  const parts = [], back = (x, y, z, i, nx, ny) => (ny > 0.05 ? '#ffffff' : '#efe6d6');
  const body = loft([[-0.70, 0.02, 0.004, 0.004], [-0.57, 0.03, 0.028, 0.026], [-0.53, 0.035, 0.062, 0.058], [-0.42, 0.045, 0.092, 0.090], [-0.28, 0.03, 0.105, 0.102], [-0.06, 0, 0.142, 0.128], [0.16, -0.005, 0.120, 0.106], [0.38, 0.01, 0.070, 0.054], [0.54, 0.02, 0.040, 0.018]], 8);
  const n = body.attributes.normal.array, pos = body.attributes.position.array; parts.push([body, back, { tint: 0 }]);
  const base = build(parts, ['tint', 'wing']), bn = base.attributes.normal.array, bp = base.attributes.position.array, bt = base.attributes.tint.array;
  for (let i = 0; i < bt.length; i++) bt[i] = bp[i * 3 + 2] < -0.56 ? 0.35 : Math.max(0.10, Math.min(1, 0.62 + bn[i * 3 + 1] * 1.3));
  const P = [], N = [], K = [], W = [], Q = [];
  // each wing: a curved leading edge, the wrist held forward, the hand swept back to a point
  const ST = [[0, -0.22, 0.24], [0.20, -0.30, 0.22], [0.42, -0.33, 0.17], [0.64, -0.24, 0.17], [0.86, -0.06, 0.22], [1.04, 0.13, 0.30], [1.18, 0.33, 0.38]];
  const tri = (v, up, dark) => { for (const [x, z] of up > 0 ? v : [v[0], v[2], v[1]]) { P.push(Math.sign(x) * 0.07 + x, 0.055 + up * 0.004, z); N.push(0, up, -0.12); W.push(x); const e = Math.abs(x) / 1.18, d = up > 0 ? 1 - 0.30 * e : 0.95 - 0.35 * e; K.push(d, d * 0.985, d * 0.95); Q.push(up > 0 ? 1 : 0.42); } };
  for (const sg of [1, -1]) for (let i = 0; i < ST.length - 1; i++) { const [a, l, t] = ST[i], [b, l2, t2] = ST[i + 1], A = [a * sg || 1e-4 * sg, l], B = [b * sg, l2], C = [b * sg, t2], D = [a * sg || 1e-4 * sg, t]; for (const up of [1, -1]) { const v = sg > 0 ? [[A, C, B], [A, D, C]] : [[A, B, C], [A, C, D]]; for (const t3 of v) tri(t3, up); } }
  for (const sg of [1, -1]) for (const up of [1, -1]) { const v = [[0.03 * sg, 0.40], [0.13 * sg, 0.84], [0.0, 0.79]], o = sg > 0 === up > 0 ? [v[0], v[2], v[1]] : v; for (const [x, z] of o) { P.push(x, 0.02, z); N.push(0, up, 0); W.push(0); const d = up > 0 ? 0.9 : 0.8; K.push(d, d, d); Q.push(up > 0 ? 1 : 0.5); } }
  const g = new T.BufferGeometry(), cat = (nm, add, k) => { const o = base.attributes[nm].array, a = new Float32Array(o.length + add.length); a.set(o); a.set(add, o.length); g.setAttribute(nm, new T.BufferAttribute(a, k)); };
  cat('position', P, 3); cat('normal', N, 3); cat('color', K, 3); cat('wing', W, 1); cat('tint', Q, 1);
  return g;
}

const mat = bend(new T.MeshLambertMaterial({ vertexColors: true }), (s) => {
  s.vertexShader = s.vertexShader
    .replace('void main() {', 'attribute float wing,tint; attribute vec2 flap;\nvoid main() {')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float w=abs(wing), sg=sign(wing);
      if(w>.001){ // flap.x is the beat, flap.y folds the wing back for a dive
        float a=flap.x, f=flap.y, u=w/1.18, bendy=a*(.72+.50*u)+.10*u*(1.-f);
        transformed.x=sg*(.07+w*mix(cos(bendy),.30,f)); transformed.y+=w*sin(bendy)*(1.-f*.7); transformed.z+=w*f*.80+abs(a)*u*u*.10;
      }`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      if(abs(wing)>.001){ float b=flap.x*(.72+.5*abs(wing)/1.18); objectNormal=normalize(vec3(-sign(wing)*sin(b)*objectNormal.y,objectNormal.y*cos(b),objectNormal.z)); }`)
    .replace('#include <color_vertex>', `vColor=color*mix(vec3(1.),instanceColor.xyz,tint);`);
  s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `{ float nd=length(vHz); if(nd<9.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(3.,9.,nd)) discard; }
#include <color_fragment>`).replace('/*add*/', `
      { vec3 V=normalize(vHz); float tr=pow(max(dot(V,uSun),0.),3.); float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
        outgoingLight+=diffuseColor.rgb*uHor*.16+uGlow*(rim*.16+tr*.05)*(.35+diffuseColor.rgb);
        // dark feathers carry an oily sheen, green sliding into violet
        float dk=1.-smoothstep(.03,.22,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))); vec3 Nn=normalize(vNormal), Vn=normalize(vViewPosition), Hn=normalize(Vn+normalize((viewMatrix*vec4(uSun,0.)).xyz)); float fr=1.-abs(dot(Nn,Vn));
        outgoingLight+=dk*mix(vec3(.05,.16,.15),vec3(.17,.09,.24),smoothstep(.15,.75,fr))*(.25+1.6*pow(max(abs(dot(Nn,Hn)),0.),14.)); }`);
});

export class Flock {
  constructor(scene) {
    const f = () => new Float32Array(CAP);
    this.x = f(); this.y = f(); this.s = f(); this.vx = f(); this.vy = f(); this.vs = f(); this.j = f(); this.m = f(); this.c = new Float32Array(CAP * 3);
    this.id = new Int16Array(CAP); this.rl = f(); this.wv = f(); this.nid = 0; this.waves = []; this.calm = 2; this.qh = new Float32Array(64); this.qk = 0;
    this.tx = f(); this.ty = f();            // text slots, when the birds are writing
    this.n = 0; this.ns = 0; this.q = 0; this.word = 0; this.wordOn = false;
    this.lead = { x: 0, y: 9, s: 0, vx: 0, vy: 0, tx: 0, ty: 9 };
    this.hist = new Float32Array(600 * 3); this.hi = 0; this.hx = new Float32Array(90); this.hy = new Float32Array(90);
    this.loose = []; this.wild = []; this.hawks = [];
    this.mesh = new T.InstancedMesh(birdGeo(), mat, DRAW);
    this.mesh.setColorAt(0, new T.Color(1, 1, 1)); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.flap = new T.InstancedBufferAttribute(new Float32Array(DRAW * 2), 2); this.flap.setUsage(T.DynamicDrawUsage);
    this.mesh.geometry.setAttribute('flap', this.flap); this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(this.mesh); this.t = 0; this.scale = 1; this.wildC = [1, 1, 1];
  }
  reset(n, colors, s = 0) {
    this.n = 0; this.loose.length = 0; this.wild.length = 0; this.waves.length = 0; this.q = 0; this.qh.fill(0); const L = this.lead; L.s = s; L.vx = L.vy = 0; this.hi = 0;
    for (let i = 0; i < 600; i++) { this.hist[i * 3] = s - 60 + i * 0.1; this.hist[i * 3 + 1] = L.x; this.hist[i * 3 + 2] = L.y; }
    this.hi = 0; for (let i = 0; i < n; i++) this.add(L.x + (R1[i] - 0.5) * 8, L.y + (R2[i] - 0.5) * 6, s - 6 - R1[i] * 6, colors[i % colors.length]);
    this.ns = n;
  }
  add(x, y, s, hex, fresh = false) {
    if (this.n >= CAP) return false; const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.s[i] = s; this.vx[i] = this.vy[i] = 0; this.vs[i] = 20; this.m[i] = 0; this.j[i] = fresh ? 0 : 1; this.id[i] = this.nid = (this.nid + 1) % CAP; this.rl[i] = this.wv[i] = 0;
    this.c.set(typeof hex === 'string' ? rgb(hex) : hex, i * 3); return true;
  }
  // a knocked bird tumbles off, dizzy, and is gone
  lose(i, kick = 1, dir = 0) {
    const n = --this.n;
    if (this.loose.length < 300) this.loose.push({ x: this.x[i], y: this.y[i], s: this.s[i], vx: (this.x[i] - this.lead.x + (Math.random() - 0.5) * 9) * 1.5 * kick + dir * 14, vy: -3 + Math.random() * 11, vs: 13 + Math.random() * 12, a: Math.random() * 6, w: (Math.random() - 0.5) * 7, t: 0, life: 1.7, g: 7, c: this.c.slice(i * 3, i * 3 + 3), k: 1 });
    for (const a of [this.x, this.y, this.s, this.vx, this.vy, this.vs, this.j, this.m, this.tx, this.ty, this.id, this.rl, this.wv]) a[i] = a[n];
    this.c.copyWithin(i * 3, n * 3, n * 3 + 3);
  }
  // something happened here: the alarm runs outwards through the birds
  ripple(x, y, k = 1) { if (this.waves.length < 4) this.waves.push({ x: x - this.lead.x, y: y - this.lead.y, r: 0, k, sg: Math.random() < 0.5 ? -1 : 1 }); }
  // sizes the rest of the game asks about
  get wideR() { return 1.5 + 8.2 * (1 - Math.exp(-Math.sqrt(this.ns) / 15)); }
  get tightR() { return 0.65 + 0.85 * (1 - Math.exp(-this.ns / 320)); }
  get deep() { return 0.8 + this.wideR * 0.5; }
  get rope() { return 1.5 + 15 * (1 - Math.exp(-this.ns / 420)); }
  get reachX() { return (this.wideR * 1.25 + 1.3) * (1 - this.q) + (this.tightR + 1.1) * this.q; }
  get reachY() { return (this.wideR * 0.72 + 1.6) * (1 - this.q) + (this.tightR + 1.1) * this.q; }
  get tail() { return (1.5 + this.deep * 2.2) * (1 - this.q) + (1.5 + this.rope) * this.q; }
  // is any bird within r of this spot?
  touch(x, y, s, r) {
    const gx = ((x + 28.6) / CS) | 0, gy = ((y + 2) / CS) | 0, gz = ((this.lead.s - s + 6) / CS) | 0, r2 = r * r;
    for (let c = Math.max(0, gz - 1); c <= Math.min(GZ - 1, gz + 1); c++) for (let b = Math.max(0, gy - 1); b <= Math.min(GY - 1, gy + 1); b++) for (let a = Math.max(0, gx - 1); a <= Math.min(GX - 1, gx + 1); a++) for (let j = head[(c * GY + b) * GX + a]; j >= 0; j = next[j]) if (j < this.n && (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2 + (this.s[j] - s) ** 2 < r2) return true;
    return false;
  }

  write(pts) { // give every bird a point of the lettering
    const n = this.n, m = pts.length / 2, P = Array.from({ length: m }, (_, i) => i).sort((a, b) => pts[a * 2] - pts[b * 2]), B = Array.from({ length: n }, (_, i) => i).sort((a, b) => this.x[a] - this.x[b]);   // left to right, so nobody crosses the page
    for (let i = 0; i < n; i++) { const k = P[Math.floor((i / n) * m)] * 2; this.tx[B[i]] = pts[k]; this.ty[B[i]] = pts[k + 1]; } this.wordOn = true; this.wordScale = cl((pts.gap || 1) * 1.02, 0.34, 1.05);
  }

  update(dt, speed, hold, things) {
    this.t += dt; const L = this.lead, t = this.t;
    this.ns += (this.n - this.ns) * (1 - Math.exp(-dt * 5));
    this.q += ((hold ? 1 : 0) - this.q) * (1 - Math.exp(-dt * (hold ? 11 : 7)));
    this.word += ((this.wordOn ? 1 : 0) - this.word) * (1 - Math.exp(-dt * (this.wordOn ? 4 : 6)));
    const w = 10.5; L.vx += ((L.tx - L.x) * w * w - 2 * 0.92 * w * L.vx) * dt; L.vy += ((L.ty - L.y) * w * w - 2 * 0.92 * w * L.vy) * dt;
    L.vx = cl(L.vx, -46, 46); L.vy = cl(L.vy, -38, 38); L.x += L.vx * dt; L.y += L.vy * dt; L.s += speed * dt;
    this.hi = (this.hi + 1) % 600; this.hist.set([L.s, L.x, L.y], this.hi * 3);
    // where the leader was, every half metre back
    { let k = this.hi, steps = 0; for (let i = 0; i < 90; i++) { const want = L.s - i * 0.5; while (this.hist[k * 3] > want && steps < 598) { k = (k + 599) % 600; steps++; } this.hx[i] = this.hist[k * 3 + 1]; this.hy[i] = this.hist[k * 3 + 2]; } }
    this.qk = (this.qk + 1) & 63; this.qh[this.qk] = this.q;
    const n = this.n, ns = Math.max(1, this.ns), W = this.wideR, Rt = this.tightR, Lt = this.rope, wd = this.word, m = sm(10, 130, ns), dp = this.deep;   // m: from a loose handful to a murmuration
    const near = []; for (const o of things) if (o.dodge && o.s > L.s - 14 && o.s < L.s + 22) near.push(o);

    // the shape, slowly changing its mind
    const st = 0.5 + 0.5 * Math.sin(t * 0.43), A = W * (1.02 + 0.36 * m * st), B = W * (0.70 - 0.24 * m * st), psi = m * (0.42 * Math.sin(t * 0.31 + 1) + 0.22 * Math.sin(t * 0.53)), cp = Math.cos(psi), sp = Math.sin(psi);
    const u0 = 0.75 * Math.sin(t * 0.29 + 2), bend1 = 0.46 * Math.sin(t * 0.37 + 0.6), taper = 0.42 * Math.sin(t * 0.23 + 4), tw = 0.55 * Math.sin(t * 0.26), c1 = Math.cos(t * 0.24), s1 = Math.sin(t * 0.24), c2 = Math.cos(t * 0.17), s2 = Math.sin(t * 0.17);

    // ripples: now and then for the joy of it, and whenever a hawk comes close
    this.calm -= dt; if (this.calm < 0 && m > 0.3) { this.calm = 1.8 + Math.random() * 3; const a = Math.random() * 6.28; this.ripple(L.x + Math.cos(a) * W, L.y + Math.sin(a) * W * 0.7, 0.55 + Math.random() * 0.35); }
    for (let k = this.waves.length - 1; k >= 0; k--) { const v = this.waves[k]; v.r += dt * 17; if (v.r > W * 3.2) this.waves.splice(k, 1); }
    const hk = []; for (const h of this.hawks) if (Math.abs(h.s - L.s + 5) < 24 && Math.hypot(h.x - L.x, h.y - L.y) < W * 1.6 + 8) { hk.push(h); if (!h.seen) { h.seen = true; this.ripple(h.x, h.y, 1.1); } }

    // who is near whom
    head.fill(-1); for (let i = 0; i < n; i++) { const gx = ((this.x[i] + 28.6) / CS) | 0, gy = ((this.y[i] + 2) / CS) | 0, gz = ((L.s - this.s[i] + 6) / CS) | 0; if (gx < 0 || gy < 0 || gz < 0 || gx >= GX || gy >= GY || gz >= GZ) continue; const c = (gz * GY + gy) * GX + gx; next[i] = head[c]; head[c] = i; }
    const sepR = 0.85 + 1.1 * this.scale, sep2 = sepR * sepR;

    for (let i = 0; i < n; i++) {
      const id = this.id[i], r1 = R1[id], r2 = R2[id];
      // drift round inside the ball
      const ax = BX[id], ay = BY[id], az = BZ[id], bx = ax * c1 - ay * s1, by = ax * s1 + ay * c1; let u = bx * c2 - az * s2, w = bx * s2 + az * c2, v = by;
      u += 0.10 * Math.sin(v * 3.1 + t * 0.9 + w * 2) * (0.4 + m); v += 0.13 * Math.sin(w * 3.3 + t * 0.8 + u * 2.4); w += 0.12 * Math.sin(u * 2.9 + t * 0.7 + v * 2);
      u += m * 0.12 * Math.sin(u * 5.6 - t * 1.25);                                          // thick and thin bands, travelling
      const e = (u - u0) / 0.34, th = (1 + m * taper * u * 1.4) * (1 - m * 0.46 * Math.exp(-e * e)), off = m * W * (bend1 * (u * u - 0.3) + 0.17 * Math.sin(u * 3.1 - t * 1.05));
      const pu = u * A, pv = v * B * th + off;
      const oxw = pu * cp - pv * sp, oyw = pu * sp + pv * cp, odw = 0.9 + dp * (1 + 0.92 * (w + m * tw * u * 0.6));
      const q = this.qh[(this.qk + 64 - Math.min(62, (Math.max(0, L.s - this.s[i]) * 0.55) | 0)) & 63], soft = (1 - q) * (1 - wd);
      const tr = Rt * Math.sqrt(r2), td = 1.1 + r1 * Lt, sw = t * 5 - td * 0.55 + az * 9;       // the rope twists as it runs
      const ox = oxw + (Math.cos(sw) * tr - oxw) * q, oy = oyw + (Math.sin(sw) * tr - oyw) * q; let od = Math.max(0.6, odw + (td - odw) * q);
      const h = Math.min(87.9, od * 2), hi = h | 0, hf = h - hi, x0 = this.hx[hi], y0 = this.hy[hi], x1 = this.hx[hi + 1], y1 = this.hy[hi + 1];
      let X = x0 + (x1 - x0) * hf + ox, Y = y0 + (y1 - y0) * hf + oy, pvx = (x0 - x1) * 2 * speed * (1 - wd), pvy = (y0 - y1) * 2 * speed * (1 - wd);
      if (wd > 0.01) { X += (this.wx + this.tx[i] - X) * wd; Y += (this.wy + this.ty[i] - Y) * wd; od += (this.wd + r1 * 0.5 - od) * wd; X += Math.sin(t * 2 + r1 * 9) * 0.10 * wd; Y += Math.sin(t * 2.6 + r2 * 9) * 0.10 * wd; }
      if (Y < 4 && wd < 0.5) Y = 1.4 + 2.6 * Math.exp((Y - 4) / 2.6);                         // skim the ground, don't pile up on it
      if (wd < 0.5) { const ex = Math.abs(X) - 11, ey = Y - 16; if (ex > 0) X = Math.sign(X) * (11 + 7 * (1 - Math.exp(-ex / 7))); if (ey > 0) Y = 16 + 5 * (1 - Math.exp(-ey / 5)); }   // and lean back in from the edges
      const x = this.x[i], y = this.y[i], s = this.s[i], j = (this.j[i] = Math.min(1, this.j[i] + dt * 0.9)), g = 0.3 + 0.7 * j;
      const kk = (9 + (30 + 26 * r2) * wd + (30 + 26 * r2 + 78 * q) * q) * g, dm = 4.6 * soft + 1.75 * Math.sqrt(kk) * (1 - soft);
      let fx = (X - x) * kk + (pvx - this.vx[i]) * dm, fy = (Y - y) * kk + (pvy - this.vy[i]) * dm, fs = (L.s - od - s) * kk - (this.vs[i] - speed) * dm;
      if (soft > 0.25) {
        // seven neighbours
        const gx = ((x + 28.6) / CS) | 0, gy = ((y + 2) / CS) | 0, gz = ((L.s - s + 6) / CS) | 0; let k = 0, seen = 0, mx = 0, my = 0, ms = 0, px = 0, py = 0, ps = 0;
        if (gx > 0 && gy > 0 && gz > 0 && gx < GX - 1 && gy < GY - 1 && gz < GZ - 1) look: for (let c = gz - 1; c <= gz + 1; c++) for (let b = gy - 1; b <= gy + 1; b++) for (let a = gx - 1; a <= gx + 1; a++) for (let o = head[(c * GY + b) * GX + a]; o >= 0; o = next[o]) {
          if (o === i) continue; const dx = x - this.x[o], dy = y - this.y[o], ds = s - this.s[o], d2 = dx * dx + dy * dy + ds * ds; if (++seen > 60) break look;
          if (d2 < 4.4 && k < 7) { k++; mx += this.vx[o]; my += this.vy[o]; ms += this.vs[o]; } if (d2 < sep2) { const d = Math.sqrt(d2) + 1e-3, f = (1 - d / sepR) / d; px += dx * f; py += dy * f; ps += ds * f; }
        }
        if (k) { const a = 4.2 * soft; fx += (mx / k - this.vx[i]) * a; fy += (my / k - this.vy[i]) * a; fs += (ms / k - this.vs[i]) * a; } const a = 26 * soft; fx += px * a; fy += py * a; fs += ps * a;
        // part around a tree
        for (const o of near) { const d = o.s - s; if (d < -o.dodge - 1 || d > 20 || (o.top !== undefined && y > o.top + 0.6)) continue; const dx = x - o.x, mm = o.dodge + 1.3, ad = Math.abs(dx); if (ad < mm) { const T1 = Math.max(0.16, d / speed); fx += (dx < 0 ? -1 : 1) * Math.min(150, (2.6 * (mm - ad)) / (T1 * T1)) * soft; } }
      }
      let al = 0; for (const v2 of this.waves) { const d = (Math.hypot(x - L.x - v2.x, y - L.y - v2.y) - v2.r) / 1.7; if (d < 2.4 && d > -2.4) al += Math.exp(-d * d) * v2.k * v2.sg; }
      for (const o of hk) { const dx = x - o.x, dy = y - o.y, ds = s - o.s, d = Math.sqrt(dx * dx + dy * dy + ds * ds * 0.5) + 0.1; if (d < 8.5) { const f = (1 - d / 8.5) ** 2 * 120 / d * soft; fx += dx * f; fy += dy * f; al += (1 - d / 8.5) * (dx < 0 ? 1 : -1); } }
      al *= soft; fy -= Math.abs(al) * 9; this.wv[i] = al;
      this.rl[i] += (cl(-fx * 0.034 - this.vx[i] * 0.016, -1.25, 1.25) - this.rl[i]) * Math.min(1, dt * 7);
      this.vx[i] += fx * dt; this.vy[i] += fy * dt; this.vs[i] += fs * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.s[i] += this.vs[i] * dt; if (this.y[i] < 1.1) { this.y[i] = 1.1; if (this.vy[i] < 0) this.vy[i] = 0; }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const b = this.loose[i]; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt; b.vy -= (b.g ?? 26) * dt; b.a += b.w * dt;
      if (b.y < 0.6) { b.y = 0.6; b.vy = Math.abs(b.vy) * 0.4; }
      if (b.t > b.life) this.loose.splice(i, 1);
    }
  }

  // slide everything back towards zero, so a long flight never runs out of numbers
  rebase(d) { this.lead.s -= d; for (let i = 0; i < this.n; i++) this.s[i] -= d; for (let i = 0; i < 600; i++) this.hist[i * 3] -= d; for (const b of this.loose) b.s -= d; this.wild.length = 0; }

  draw(speed) {
    const M = this.mesh.instanceMatrix.array, K = this.mesh.instanceColor.array, F = this.flap.array, t = this.t, L = this.lead, q = this.q; let k = 0;
    const put = (x, y, s, yaw, pit, rol, z, r, g, b, fl, tk) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), cr = Math.cos(rol), sr = Math.sin(rol), o = k * 16;
      // R = Ry * Rx * Rz
      M[o] = (cy * cr + sy * sp * sr) * z; M[o + 1] = cp * sr * z; M[o + 2] = (-sy * cr + cy * sp * sr) * z; M[o + 3] = 0;
      M[o + 4] = (-cy * sr + sy * sp * cr) * z; M[o + 5] = cp * cr * z; M[o + 6] = (sy * sr + cy * sp * cr) * z; M[o + 7] = 0;
      M[o + 8] = sy * cp * z; M[o + 9] = -sp * z; M[o + 10] = cy * cp * z; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = -s; M[o + 15] = 1;
      K[k * 3] = r; K[k * 3 + 1] = g; K[k * 3 + 2] = b; F[k * 2] = fl; F[k * 2 + 1] = tk; k++;
    };
    if (this.showLead !== false) put(L.x, L.y, L.s, cl(-L.vx * 0.016, -0.7, 0.7), cl(L.vy * 0.018, -0.6, 0.6) + 0.34, cl(-L.vx * 0.028, -1, 1), 1.85, 1.14, 1.12, 1.06, Math.sin(t * (10 + L.vy * 0.2)) * 0.62 * (1 - q * 0.8) + 0.12, q);
    const z0 = this.scale, wd = this.word, dark = 0.70 * sm(16, 220, this.ns) * (1 - wd * 0.7), w0 = this.wildC;   // the more they are, the more they are one thing
    for (let i = 0; i < this.n; i++) {
      const id = this.id[i], r1 = R1[id], r2 = R2[id], c = i * 3, vx = this.vx[i], vy = this.vy[i], al = this.wv[i], gl = cl(0.55 + vy * 0.05, 0.2, 1);
      const gd = cl(0.65 + 1.5 * Math.sin(t * (0.9 + r2 * 0.7) + r1 * 30) + Math.abs(al), 0.10, 1), fl = Math.sin(t * (19 + r1 * 5) + r2 * 40) * (1.25 * gl * gd) * (1 - q * 0.8) + 0.14;
      const j = this.j[i], pop = j < 1 ? 1 + 0.5 * (1 - j) : 1, wob = Math.sin(t * (0.9 + r2) + r1 * 50) * (0.24 - q * 0.16), lean = wd * (r1 - 0.5) * 0.7, dk = dark * (0.75 + 0.35 * r2), jj = 1 - j * j, sh = 0.85 + 0.3 * r1, cc = (o, d) => { const b = this.c[c + o] * sh; return (b + (d - b) * dk) * (1 - jj) + w0[o] * jj; };
      put(this.x[i], this.y[i], this.s[i], -Math.atan2(vx, Math.max(8, this.vs[i])) * 1.15 + wob * 0.4 + lean, Math.atan2(vy, Math.max(8, this.vs[i])) * 0.9 + 0.27 * (1 - q * 0.6) + wd * 0.64 + Math.abs(al) * 0.35, cl(this.rl[i] + al * 1.1, -1.5, 1.5) * (1 - wd * 0.7) + wob, (1.24 + r1 * 0.22) * z0 * pop * (1 - wd * 0.30), cc(0, 0.030), cc(1, 0.034), cc(2, 0.046), fl, Math.max(q * (1 - wd), wd * 0.24));
    }
    for (const h of this.hawks) put(h.x, h.y, h.s, h.yaw, h.pit, h.rol, h.k, 0.062, 0.066, 0.078, h.flap, h.tuck);
    for (const b of this.wild) {
      if (b.s > L.s + 185 || k >= DRAW - 310) continue; const e = cl((L.s + 185 - b.s) / 40, 0, 1);
      const w = this.wildC; put(b.x, b.y + Math.sin(t * 2.4 + b.p) * 0.25, b.s, 0, 0.12, Math.sin(t * 1.3 + b.p) * 0.12, 1.22 * e, w[0], w[1], w[2], Math.sin(t * 15 + b.p * 3) * 0.62 * cl(0.7 + Math.sin(t * 1.4 + b.p), 0.15, 1) + 0.12, 0);
    }
    for (const b of this.loose) { if (k >= DRAW) break; const e = Math.min(1, (b.life - b.t) * 4) * cl(1.9 - (L.s - b.s) * 0.105, 0, 1); put(b.x, b.y, b.s, cl(-b.vx * 0.05, -1.3, 1.3), cl(b.vy * 0.03, -0.5, 0.5) + 0.35, b.g ? Math.sin(b.a) * 0.7 : 0, 1.24 * Math.max(0.42, z0) * b.k * e, b.c[0], b.c[1], b.c[2], Math.sin(t * 19 + b.a) * 0.75, 0); }
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.flap.needsUpdate = true;
  }
}

// lettering, sampled into points that birds can perch on
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
export function lettering(text, n, width, font = "600 200px 'Jost', 'Futura', 'Century Gothic', sans-serif") {
  cx.font = font; const w = Math.ceil(cx.measureText(text).width) + 20; cv.width = w; cv.height = 260; cx.font = font; cx.textBaseline = 'middle'; cx.fillStyle = '#fff'; cx.fillText(text, 10, 135);
  const d = cx.getImageData(0, 0, w, 260).data; let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) area++;
  let g = Math.sqrt(area / n), best = [];
  for (let pass = 0; pass < 7; pass++) { // settle the grid until the count fits
    const pts = []; let row = 0; for (let y = g / 2; y < 260; y += g, row++) for (let x = g / 2 + (row % 2) * g / 2; x < w; x += g) if (d[((y | 0) * w + (x | 0)) * 4 + 3] > 128) pts.push(x, y);
    best = pts; const m = pts.length / 2; if (Math.abs(m - n) / n < 0.02) break; g *= Math.sqrt(m / n);
  }
  const k = width / w, out = new Float32Array(best.length); for (let i = 0; i < best.length; i += 2) { out[i] = (best[i] - w / 2) * k; out[i + 1] = (130 - best[i + 1]) * k; } out.gap = g * k; return out;
}
