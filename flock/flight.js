// How birds fly: one by one, and together.
import { SPECIES, FLOCKERS } from './species.js';
import { land } from './land.js';
export const KINDS = [...FLOCKERS, 'white', 'falcon', 'eagle'], SP = KINDS.map((k) => SPECIES[k]), OF = FLOCKERS.length, K = Object.fromEntries(KINDS.map((k, i) => [k, i])), LONE = new Set([K.kingfisher, K.owl]);   // these two are met singly
// kinds met are kept as bits in one whole number, so every kind you can win has to stand in the first 31 of the list
const PI2 = Math.PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// small birds really beat their wings faster than a screen can show: slowed a little, so that it reads as flying and not as a shiver
export const BEAT = SP.map((s) => Math.min(s.freq, 2.6 + s.freq * 0.24)), HEFT = SP.map((s) => 1 / (0.55 + 0.55 * Math.max(0.8, s.size)));   // and the heavy ones take longer to begin and to leave off
const F = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'ux', 'uy', 'uz', 'ph', 'am', 'sh', 'tl', 'tn', 'sd', 'dk', 'j', 'g', 'gs', 'a', 'b', 'c', 'd', 'al', 'sx', 'sy', 'sz', 'hx', 'hy', 'hz', 'px', 'py', 'pz', 'fd', 'go', 'nk', 'nx', 'ny', 'nz', 'sh1', 'sh2', 'sh3', 'bh1', 'bh2', 'bh3'];   // fd: how far gone from sight, 0 to 1. go: on its way out of sight, or back into it. n: how many are near and which way they fly. sh, bh: the push from those too near, and from the wide wings

export class Birds {
  constructor(cap) { this.cap = cap; this.n = 0; for (const f of F) this[f] = new Float32Array(cap); this.x = new Float64Array(cap); this.z = new Float64Array(cap); this.k = new Uint8Array(cap); this.gr = new Int16Array(cap); this.id = new Int16Array(cap); this.lod = new Uint8Array(cap); this.nid = 0; this.t = 0; }
  add(k, x, y, z, vx = 0, vy = 0, vz = 0) { if (this.n >= this.cap) return -1; const i = this.n++; for (const f of F) this[f][i] = 0; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.hx[i] = vx; this.hy[i] = vy; this.hz[i] = vz; this.uy[i] = 1; this.k[i] = k; this.sd[i] = Math.random(); this.ph[i] = Math.random() * PI2; this.am[i] = 0.6; this.tl[i] = 0.4; this.g[i] = -99; this.gr[i] = 0; this.lod[i] = 3; this.id[i] = this.nid = (this.nid + 1) % HOME; return i; }
  // take a bird over from another company, mid-beat
  from(o, i) { const n = this.add(o.k[i], o.x[i], o.y[i], o.z[i], o.vx[i], o.vy[i], o.vz[i]); if (n < 0) return n; for (const f of ['ux', 'uy', 'uz', 'ph', 'am', 'sh', 'tl', 'tn', 'sd', 'g', 'gs', 'sx', 'sy', 'sz', 'hx', 'hy', 'hz']) this[f][n] = o[f][i]; this.lod[n] = o.lod[i]; return n; }
  drop(i) { const n = --this.n; if (i === n) return; for (const f of F) this[f][i] = this[f][n]; this.k[i] = this.k[n]; this.gr[i] = this.gr[n]; this.id[i] = this.id[n]; this.lod[i] = this.lod[n]; }
  // wings, tail and lean, from what the bird is actually doing. push: extra effort, tuck: wings drawn in
  // beat: how quickly it flaps. wave: where it stands in the glide that passes through a big flock
  wing(i, dt, ax, ay, az, push = 0, tuck = 0, beat = 1, wave = null) {
    // a bird leans into the steady pull of a turn, not into every nudge from a neighbour
    { const e = Math.min(1, dt * 3.4), h = Math.min(1, dt * 8); ax = this.sx[i] += (ax - this.sx[i]) * e; ay = this.sy[i] += (ay - this.sy[i]) * e; az = this.sz[i] += (az - this.sz[i]) * e; this.hx[i] += (this.vx[i] - this.hx[i]) * h; this.hy[i] += (this.vy[i] - this.hy[i]) * h; this.hz[i] += (this.vz[i] - this.hz[i]) * h; }
    const s = SP[this.k[i]], vx = this.hx[i], vy = this.hy[i], vz = this.hz[i], v = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-3, fx = vx / v, fy = vy / v, fz = vz / v, sd = this.sd[i], t = this.t; const am0 = Math.sqrt(ax * ax + ay * ay + az * az); if (am0 > 46) { const q = 46 / am0; ax *= q; ay *= q; az *= q; }
    let lx = ax, ly = Math.max(6, ay + 15), lz = az; const q = lx * fx + ly * fy + lz * fz; lx -= q * fx; ly -= q * fy; lz -= q * fz; const l = Math.sqrt(lx * lx + ly * ly + lz * lz) + 1e-3, e = Math.min(1, dt * 4); let ux = this.ux[i] + (lx / l - this.ux[i]) * e, uy = this.uy[i] + (ly / l - this.uy[i]) * e, uz = this.uz[i] + (lz / l - this.uz[i]) * e; const m = Math.sqrt(ux * ux + uy * uy + uz * uz) + 1e-3; this.ux[i] = ux / m; this.uy[i] = uy / m; this.uz[i] = uz / m;
    const rx = fy * this.uz[i] - fz * this.uy[i], rz = fx * this.uy[i] - fy * this.ux[i], lat = cl((ax * rx + az * rz) * 0.035, -1, 1);
    // work when climbing or hurrying, rest on open wings when not
    const work = fy * 2.3 + push + q * 0.030 + am0 * 0.010, r = wave === null ? Math.sin(t * (1.1 + s.freq * 0.13) + sd * 90) * 0.6 + Math.sin(t * 0.47 + sd * 41) * 0.4 : Math.sin(t * 1.25 + wave) * 0.78 + Math.sin(t * 0.47 + sd * 41) * 0.22, rest = r * 0.5 + 0.5 < s.glide - work * 0.9 || fy < -0.36;
    const am = rest ? 0 : cl(0.62 + work * 0.55, 0.5, 1.08), dive = sm(0.22, 0.80, -fy), sh = Math.max(dive * 0.80, tuck * 0.30, rest && s.bound > 0.5 && !dive ? 0.34 * sm(0.3, 1, sd + 0.35) : 0);
    this.am[i] += (am - this.am[i]) * Math.min(1, dt * (am > this.am[i] ? 9 : 6) * HEFT[this.k[i]]); this.sh[i] += (sh - this.sh[i]) * Math.min(1, dt * 6); this.tl[i] += (cl(0.28 + Math.abs(lat) * 0.6 - q * 0.02 - tuck * 0.15, 0.10, 1) - this.tl[i]) * Math.min(1, dt * 7); this.tn[i] += (lat - this.tn[i]) * Math.min(1, dt * 7);
    this.flap(i, dt, beat);
  }
  flap(i, dt, beat) { const p = this.ph[i] + PI2 * BEAT[this.k[i]] * beat * (0.86 + 0.26 * this.sd[i]) * (0.55 + 0.48 * this.am[i]) * dt; this.ph[i] = p > 1e4 ? p - PI2 * 1000 : p; }
  draw(av) {
    for (let i = 0; i < this.n; i++) { const s = SP[this.k[i]], see = 1 - this.fd[i]; if (see < 0.04) continue; this.lod[i] = put(av, KINDS[this.k[i]], this.x[i], this.y[i], this.z[i], s.size * (0.93 + 0.14 * this.sd[i]) * see, this.hx[i], this.hy[i], this.hz[i], this.ux[i], this.uy[i], this.uz[i], this.ph[i], this.am[i], this.sh[i], this.tl[i], this.tn[i], this.dk[i], this.sd[i], this.lod[i]); }
  }
}
// stand a bird along its path, back upwards
export function put(av, id, x, y, z, size, vx, vy, vz, ux, uy, uz, ph, am, sh, tl, tn, dk, sd, was = 3) {
  const v = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-4, fx = vx / v, fy = vy / v, fz = vz / v; let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux; const l = Math.sqrt(rx * rx + ry * ry + rz * rz) + 1e-4; rx /= l; ry /= l; rz /= l; const wx = ry * fz - rz * fy, wy = rz * fx - rx * fz, wz = rx * fy - ry * fx;
  // columns: right, up, back
  const a = rx, b = wx, c = -fx, d = ry, e = wy, f = -fy, g = rz, h = wz, k = -fz, tr = a + e + k; let qx, qy, qz, qw; if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); qw = 0.25 / s; qx = (h - f) * s; qy = (c - g) * s; qz = (d - b) * s; } else if (a > e && a > k) { const s = 2 * Math.sqrt(1 + a - e - k); qw = (h - f) / s; qx = 0.25 * s; qy = (b + d) / s; qz = (c + g) / s; } else if (e > k) { const s = 2 * Math.sqrt(1 + e - a - k); qw = (c - g) / s; qx = (b + d) / s; qy = 0.25 * s; qz = (f + h) / s; } else { const s = 2 * Math.sqrt(1 + k - a - e); qw = (d - b) / s; qx = (c + g) / s; qy = (f + h) / s; qz = 0.25 * s; }
  return av.put(id, x, y, z, size, qx, qy, qz, qw, ph, am, sh, tl, tn, dk, sd, -0.04 - (1 - am) * 0.03, was);
}

// each bird's own place in a ball of birds
export const HOME = 3200, BX = new Float32Array(HOME), BY = new Float32Array(HOME), BZ = new Float32Array(HOME), R1 = new Float32Array(HOME), R2 = new Float32Array(HOME);
const SPAN = SP.map((s) => s.size * (s.arm + s.hand + s.pLen[1]) * 2);   // wide wings want more room
const BULK = SP.map((s, i) => Math.max(s.size, SPAN[i] / 2));   // and the camera stands off from the wings of an albatross, not from its body
const RS = SP.map((s) => Math.min(2.4, 0.95 + s.size * 1.0)), WING = SP.map((s) => (s.size > 1.25 ? Math.min(7, s.size * 2.05) : 0));   // the widest wings keep clear of one another over a longer way
// the first so many of these always fill the ball evenly, however many there are, so nobody is born on top of a neighbour
{ let s = 20477, m = 0; const R = () => { s = (s * 48271) % 2147483647; return s / 2147483647; }, q = (n, a) => (0.5 + n * a) % 1; for (let i = 0; i < HOME; i++) { let x, y, z; do { m++; x = q(m, 0.8191725134) * 2 - 1; y = q(m, 0.6710436067) * 2 - 1; z = q(m, 0.5497004779) * 2 - 1; } while (x * x + y * y + z * z > 1); BX[i] = x + (R() - 0.5) * 0.03; BY[i] = y + (R() - 0.5) * 0.03; BZ[i] = z + (R() - 0.5) * 0.03; R1[i] = R(); R2[i] = R(); } }
const HN = 1024, LAG = 130;
/* Who is near whom. The birds are sorted into boxes as wide as the longest look, and every pair is
   taken once: a push on one is the same push back on the other, however crowded it gets.          */
const MOST = 4096, NX = 64, NY = 40, NZ = 64, from_ = new Int32Array(NX * NY * NZ + 1), cell = new Int32Array(MOST), who = new Int32Array(MOST), QX = new Float32Array(MOST), QY = new Float32Array(MOST), QZ = new Float32Array(MOST), QR = new Float32Array(MOST), AHEAD = new Int32Array(13);
function pairs(f, size, rad, tall, each) {
  const n = Math.min(f.n, MOST), cx = f.cx, cy = f.cy, cz = f.cz, hx = size * (NX / 2 - 2), hy = size * (NY / 2 - 2); let x0 = hx, x1 = -hx, y0 = hy, y1 = -hy, z0 = hx, z1 = -hx, m = 0;
  for (let i = 0; i < n; i++) { const r = rad[f.k[i]]; cell[i] = -1; if (!r) continue; const x = f.x[i] - cx, y = (f.y[i] - cy) * tall, z = f.z[i] - cz; if (x > hx || x < -hx || y > hy || y < -hy || z > hx || z < -hx) continue; cell[i] = 0; m++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  if (m < 2) return; const gx = ((x1 - x0) / size | 0) + 3, gy = ((y1 - y0) / size | 0) + 3, gz = ((z1 - z0) / size | 0) + 3, all = gx * gy * gz; from_.fill(0, 0, all + 1);   // an empty box all round, so that nobody has to ask where the edge is
  for (let i = 0; i < n; i++) if (cell[i] === 0) { const c = (((f.z[i] - cz - z0) / size | 0) + 1) * gy * gx + ((((f.y[i] - cy) * tall - y0) / size | 0) + 1) * gx + ((f.x[i] - cx - x0) / size | 0) + 1; cell[i] = c; from_[c]++; }
  let s = 0; for (let c = 0; c <= all; c++) { s += from_[c]; from_[c] = s; } for (let i = n - 1; i >= 0; i--) { const c = cell[i]; if (c < 0) continue; const o = --from_[c]; who[o] = i; QX[o] = f.x[i] - cx; QY[o] = (f.y[i] - cy) * tall; QZ[o] = f.z[i] - cz; QR[o] = rad[f.k[i]]; }
  let a = 0; for (let k = 0; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = (k * gy + j) * gx + i; if (d > 0) AHEAD[a++] = d; }
  each(m, a);
}
const SEE2 = 2.4 * 2.4;
// neighbours: how they fly, and who is closer than is comfortable
function close(f) { const c = cell; return (m, a) => { const vx = f.vx, vy = f.vy, vz = f.vz, nk = f.nk, nx = f.nx, ny = f.ny, nz = f.nz, sx = f.sh1, sy = f.sh2, sz = f.sh3; for (let p = 0; p < m; p++) { const i = who[p], x = QX[p], y = QY[p], z = QZ[p], r = QR[p], c0 = c[i], vxi = vx[i], vyi = vy[i], vzi = vz[i]; let k = 0, ax = 0, ay = 0, az = 0, px = 0, py = 0, pz = 0; for (let b = -1; b < a; b++) { const q0 = b < 0 ? p + 1 : from_[c0 + AHEAD[b]], q1 = from_[c0 + (b < 0 ? 0 : AHEAD[b]) + 1]; for (let q = q0; q < q1; q++) { const ex = x - QX[q], ey = y - QY[q], ez = z - QZ[q], d2 = ex * ex + ey * ey + ez * ez; if (d2 >= SEE2) continue; const o = who[q], w = 1 - d2 / SEE2; k += w; ax += vx[o] * w; ay += vy[o] * w; az += vz[o] * w; nk[o] += w; nx[o] += vxi * w; ny[o] += vyi * w; nz[o] += vzi * w; const R = (r + QR[q]) * 0.5; if (d2 < R * R) { const d = Math.sqrt(d2) + 1e-3, g = (1 - d / R) / d, gx = ex * g, gy = ey * g, gz = ez * g; px += gx; py += gy; pz += gz; sx[o] -= gx; sy[o] -= gy; sz[o] -= gz; } } } nk[i] += k; nx[i] += ax; ny[i] += ay; nz[i] += az; sx[i] += px; sy[i] += py; sz[i] += pz; } }; }
// and the wide wings, which need more air between them
function apart(f) { return (m, a) => { const sx = f.bh1, sy = f.bh2, sz = f.bh3; for (let p = 0; p < m; p++) { const i = who[p], x = QX[p], y = QY[p], z = QZ[p], r = QR[p], c0 = cell[i]; let px = 0, py = 0, pz = 0; for (let b = -1; b < a; b++) { const q0 = b < 0 ? p + 1 : from_[c0 + AHEAD[b]], q1 = from_[c0 + (b < 0 ? 0 : AHEAD[b]) + 1]; for (let q = q0; q < q1; q++) { const ex = x - QX[q], ey = y - QY[q], ez = z - QZ[q], d2 = ex * ex + ey * ey + ez * ez, R = (r + QR[q]) * 0.5; if (d2 < R * R) { const d = Math.sqrt(d2) + 1e-3, g = (1 - d / R) / d, o = who[q], gx = ex * g, gy = ey * g, gz = ez * g; px += gx; py += gy; pz += gz; sx[o] -= gx; sy[o] -= gy; sz[o] -= gz; } } } sx[i] += px; sy[i] += py; sz[i] += pz; } }; }
const CROW = K.crow;
export class Flock extends Birds {
  constructor(cap) { super(cap); this.close = close(this); this.apart = apart(this); this.lot = new Uint16Array(KINDS.length); this.lead = { x: 0, y: 30, z: 0, vx: 0, vy: 0, vz: -27, yaw: 0, pitch: 0, roll: 0, v: 27 }; this.hist = new Float64Array(HN * 3); this.hi = 0; this.P = new Float64Array(LAG * 3); this.R = new Float64Array(LAG * 2); this.q = 0; this.qh = new Float32Array(LAG); this.ns = 0; this.waves = []; this.calm = 2; this.hawks = []; this.f = 0; this.extra = 0; this.eye = null; this.cx = 0; this.cy = 0; this.cz = 0; this.bloom = 0; this.held = 0; this.used = new Uint8Array(HOME); this.lo = 0; this.hf = new Float64Array(HN); this.fr = 0; this.lift = 0; this.gl = 0; this.off = [0, 0, 0]; this.gift = new Float32Array(KINDS.length); this.trust = 1; this.foe = null; this.room = this.bulk = 1; this.most = cap; this.moving = 0; }
  // each takes the lowest place going free, so the company stays evenly filled
  add(...v) { const i = super.add(...v); if (i >= 0) { while (this.used[this.lo]) this.lo++; this.used[this.id[i] = this.lo] = 1; } return i; }
  drop(i) { const id = this.id[i]; this.used[id] = 0; if (id < this.lo) this.lo = id; super.drop(i); }
  get count() { return this.n + this.extra + 1; }   // and you
  // no room to draw another? then the one furthest off slips away for it, never one of the last few of its kind
  make() { const e = this.eye || this.lead; let far = -1, j = -1; for (let i = 0; i < this.n; i++) { if (this.lot[this.k[i]] < 9 && !(this.go[i] > 0)) continue; const d = (this.x[i] - e.x) ** 2 + (this.y[i] - e.y) ** 2 + (this.z[i] - e.z) ** 2; if (d > far) { far = d; j = i; } } if (j < 0) return false; if (!(this.go[j] > 0)) this.lot[this.k[j]]--; this.drop(j); this.extra++; return true; }
  get full() { return this.n >= Math.min(this.cap, this.most); }
  // where the machine cannot keep so many moving smoothly, some fade from sight, still counted, and come back when it can. the small ones far off go first, and never the last few of a kind
  crowd(dt) {
    const over = this.n - this.moving - Math.min(this.cap, this.most);
    if (over > 0) { for (let t = 0, k = Math.min(over, 4 + (over >> 5)); t < 90 && k > 0; t++) { const i = (Math.random() * this.n) | 0, c = this.k[i]; if (this.go[i] || this.lod[i] < 2 || this.lot[c] < 9) continue; this.go[i] = 1; this.lot[c]--; this.moving++; k--; } }
    else if (this.extra > 0 && this.n > 1 && this.n < Math.min(this.cap, this.most) * 0.96) for (let k = Math.min(this.extra, 3); k > 0; k--) { const i = (Math.random() * this.n) | 0, j = this.add(this.k[i], this.x[i], this.y[i] + 0.6, this.z[i], this.vx[i], this.vy[i], this.vz[i]); if (j < 0) break; this.fd[j] = 1; this.go[j] = -1; this.j[j] = 1; this.g[j] = this.g[i]; this.lot[this.k[j]]++; this.extra--; }
    let m = 0; for (let i = this.n - 1; i >= 0; i--) { const g = this.go[i]; if (!g) continue; const f = (this.fd[i] += g * dt * 1.1); if (g > 0) { if (f >= 1) { this.drop(i); this.extra++; } else m++; } else if (f <= 0) { this.fd[i] = 0; this.go[i] = 0; } } this.moving = m;
  }
  // every kind brings something, and more of them bring more of it, up to half a dozen or so
  tally() { const g = this.gift, c = this.lot.fill(0); for (let i = 0; i < this.n; i++) if (!(this.go[i] > 0)) c[this.k[i]]++; for (let k = 0; k < g.length; k++) g[k] = 1 - Math.exp(-c[k] * (LONE.has(k) ? 3 : 1) / 3); let w = 0; for (let k = 0; k < g.length; k++) w += c[k] * SPAN[k]; this.room = Math.min(1.9, Math.max(1, (w / Math.max(1, this.n) / 1.5) ** 0.75)); this.wary = c[K.starling] / Math.max(1, this.n); }
  // sizes the rest of the game asks about
  get wide() { return (0.5 + 1.04 * Math.max(1, this.ns) ** 0.385) * this.bulk; }
  get deep() { return 0.8 + this.wide * 0.72; }
  get tight() { return 0.7 + 0.27 * Math.cbrt(Math.max(1, this.ns)); }
  get rope() { return 2 + 3.0 * Math.cbrt(Math.max(1, this.ns)); }
  reset(x, y, z, yaw) { const L = this.lead; this.n = 0; this.extra = this.moving = 0; this.large = 0.62; Object.assign(L, { x, y, z, yaw, pitch: 0, roll: 0, v: 27, vx: -Math.sin(yaw) * 27, vy: 0, vz: -Math.cos(yaw) * 27 }); this.hi = HN - 1; for (let i = 0; i < HN; i++) { const d = (HN - 1 - i) * 0.4; this.hist[i * 3] = x + Math.sin(yaw) * d; this.hist[i * 3 + 1] = y; this.hist[i * 3 + 2] = z + Math.cos(yaw) * d; } this.waves.length = 0; this.used.fill(0); this.lo = 0; this.hf.fill(yaw); this.fr = yaw; this.lift = 0; this.gl = 0; }
  ripple(x, y, z, k = 1) { if (this.waves.length < 4) this.waves.push({ x: x - this.cx, y: y - this.cy, z: z - this.cz, r: 0, k, sg: Math.random() < 0.5 ? -1 : 1 }); }
  // is this spot within the flock's reach?
  near(x, y, z, pad = 0) { const L = this.lead, q = this.q; const i = Math.min(LAG - 1, Math.round((0.9 + this.deep) * (1 - q) + 2 * q)) * 3, dx = x - this.P[i], dy = y - this.P[i + 1] - this.lift * (1 - q), dz = z - this.P[i + 2], rx = this.R[(i / 3) * 2], rz = this.R[(i / 3) * 2 + 1], s = dx * rx + dz * rz, f = dx * rz - dz * rx, W = this.wide / this.bulk, a = (W * 1.3 + 3.2) * (1 - q) + (this.tight + 2.8) * q + pad, b = (W * 0.85 + 3.0) * (1 - q) + (this.tight + 2.6) * q + pad, c = (this.deep * 1.9 + 3) * (1 - q) + (this.rope * 0.6 + 3) * q + pad; if ((s / a) ** 2 + (dy / b) ** 2 + (f / c) ** 2 < 1) return true; const lx = x - L.x, ly = y - L.y, lz = z - L.z, r = 3.4 + pad; return lx * lx + ly * ly + lz * lz < r * r; }

  update(dt, hold, solids) {
    this.crowd(dt); this.t += dt; this.f++; this.tt = (this.tt || 0) + dt * Math.min(1, Math.sqrt(6 / this.wide)); const L = this.lead, t = this.tt, H = this.hist; if (hold) this.held += dt; else { if (this.held > 0.45) { this.bloom = Math.min(1, 0.4 + this.held * 0.5); this.ripple(this.cx, this.cy, this.cz, 0.9); this.onBloom?.(this.bloom); } this.held = 0; } this.bulk += (this.room - this.bulk) * (1 - Math.exp(-dt * 0.8)); this.bloom *= Math.exp(-dt * 1.7); if (this.bloom < 0.02) this.bloom = 0; this.ns += (Math.min(this.count, this.n * 1.6 + 9) - this.ns) * (1 - Math.exp(-dt * 2.2)); this.q += ((hold ? 1 : 0) - this.q) * (1 - Math.exp(-dt * (hold ? 8 : 5)));
    this.hi = (this.hi + 1) % HN; H[this.hi * 3] = L.x; H[this.hi * 3 + 1] = L.y; H[this.hi * 3 + 2] = L.z;
    // a big flock does not swing round like a plank: each keeps its own line and the shape comes round after
    { const e = Math.atan2(Math.sin(L.yaw - this.fr), Math.cos(L.yaw - this.fr)), most = 8.5 / this.wide; this.fr += cl(e * 3.5, -most, most) * dt; this.hf[this.hi] = this.fr; }
    // the path behind the leader, a point every metre, and which way is across
    { const P = this.P; let k = this.hi, ax = L.x, ay = L.y, az = L.z, acc = 0, i = 0; P[0] = ax; P[1] = ay; P[2] = az; i = 1; let ha = this.fr; const R = this.R; R[0] = Math.cos(ha); R[1] = -Math.sin(ha); for (let s = 0; s < HN - 2 && i < LAG; s++) { const j = (k + HN - 1) % HN, bx = H[j * 3], by = H[j * 3 + 1], bz = H[j * 3 + 2], d = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2); while (acc + d >= i && i < LAG && d > 1e-6) { const f = (i - acc) / d; P[i * 3] = ax + (bx - ax) * f; P[i * 3 + 1] = ay + (by - ay) * f; P[i * 3 + 2] = az + (bz - az) * f; const h = ha + (this.hf[j] - ha) * f; R[i * 2] = Math.cos(h); R[i * 2 + 1] = -Math.sin(h); i++; } acc += d; ax = bx; ay = by; az = bz; ha = this.hf[j]; k = j; } for (; i < LAG; i++) { R[i * 2] = Math.cos(ha); R[i * 2 + 1] = -Math.sin(ha); P[i * 3] = ax; P[i * 3 + 1] = ay; P[i * 3 + 2] = az; } }
    for (let i = Math.min(LAG - 1, 110); i > 0; i--) this.qh[i] = this.qh[i - 1] + (this.qh[i] - this.qh[i - 1]) * Math.max(0, 1 - L.v * dt); this.qh[0] = this.q;
    const n = this.n, ns = Math.max(1, this.ns), W = this.wide * (1 + this.bloom * 0.9), Rt = this.tight, Lt = this.rope, m = sm(10, 130, ns), dp = this.deep, P = this.P, R = this.R, speed = L.v;
    // the shape, slowly changing its mind
    const st = 0.5 + 0.5 * Math.sin(t * 0.43), cl0 = 1 - 0.24 * (this.fear || 0) * (this.wary ?? 1), A = W * (1.02 + 0.40 * m * st) * cl0, B = W * (0.66 - 0.16 * m * st) * cl0, psi = m * (0.46 * Math.sin(t * 0.31 + 1) + 0.24 * Math.sin(t * 0.53)) - L.roll * 0.45, cp = Math.cos(psi), sp = Math.sin(psi);
    const u0 = 0.75 * Math.sin(t * 0.29 + 2), bend = 0.50 * Math.sin(t * 0.37 + 0.6), taper = 0.44 * Math.sin(t * 0.23 + 4), tw = 0.6 * Math.sin(t * 0.26), c1 = Math.cos(t * 0.24), s1 = Math.sin(t * 0.24), c2 = Math.cos(t * 0.17), s2 = Math.sin(t * 0.17);
    { const i = Math.min(LAG - 1, Math.round(1 + dp)) * 3; this.cx = P[i]; this.cy = P[i + 1]; this.cz = P[i + 2]; }
    this.calm -= dt; if (this.calm < 0 && m > 0.25) { this.calm = 5 + Math.random() * 6; const a = Math.random() * PI2; this.ripple(this.cx + Math.cos(a) * W, this.cy, this.cz + Math.sin(a) * W, 0.55 + Math.random() * 0.4); }
    for (let k = this.waves.length - 1; k >= 0; k--) { const v = this.waves[k]; v.r += dt * (12 + W * 0.8); if (v.r > W * 3.4) this.waves.splice(k, 1); }
    // skimming: the leader brushes the ground and the rest stream over it
    this.gl += (Math.max(0, land(this.cx, this.cz)) - this.gl) * Math.min(1, dt * 3); this.lift += (Math.max(0, this.gl + B * 0.9 + 2 - this.cy) * (1 - this.q) - this.lift) * Math.min(1, dt * 2.2);
    const many = sm(40, 700, ns), beat = 1 - 0.36 * many, wd = 1.4 + W * 0.20;
    const hk = []; for (const h of this.hawks) if (Math.hypot(h.x - this.cx, h.y - this.cy, h.z - this.cz) < W * 2.2 + 14) { hk.push(h); if (!h.seen) { h.seen = true; this.ripple(h.x, h.y, h.z, 1.2); } }
    // who is near whom
    // in a big flock that is asked every other time: what each bird does about it is smoothed over far longer than that
    let loose = 1; for (let i = 0; i < 109; i += 4) loose = Math.min(loose, this.qh[i]);   // drawn in for a dive nobody minds the neighbours
    if (loose < 0.75 && (n < 500 || this.f & 1)) { for (const k of ['nk', 'nx', 'ny', 'nz', 'sh1', 'sh2', 'sh3', 'bh1', 'bh2', 'bh3']) this[k].fill(0, 0, n); pairs(this, 2.4, RS, 1, this.close); pairs(this, 7, WING, 1.5, this.apart); }
    { const f = this.hawks.length || (this.foe && this.foe.kind !== 'eagle') ? 1 : 0; this.fear = (this.fear || 0) + (f - (this.fear || 0)) * Math.min(1, dt * (f ? 1.6 : 0.6)); }
    let sx = 0, sy = 0, sz = 0, g2 = 0, g3 = 0; const often = n > 700 ? 11 : 6, foe = this.foe && Math.hypot(this.foe.x - L.x, this.foe.z - L.z) < 130 ? this.foe : null;
    for (let i = 0; i < n; i++) {
      const id = this.id[i], r1 = R1[id], r2 = R2[id], x = this.x[i], y = this.y[i], z = this.z[i], big = BULK[this.k[i]]; g2 += big * big; g3 += big * big * big;
      const ax = BX[id], ay = BY[id], az = BZ[id], bx = ax * c1 - ay * s1, by = ax * s1 + ay * c1; let u = bx * c2 - az * s2, w = bx * s2 + az * c2, v = by; if (big > 1) { const f = (0.90 + 0.10 * Math.min(2.2, big - 1)) / Math.sqrt(u * u + v * v + w * w + 0.02); u *= f; v *= f * 0.8; w *= f; }   // the large ones keep to the outside
      u += 0.10 * Math.sin(v * 3.1 + t * 0.9 + w * 2) * (0.4 + m); v += 0.13 * Math.sin(w * 3.3 + t * 0.8 + u * 2.4); w += 0.12 * Math.sin(u * 2.9 + t * 0.7 + v * 2); u += m * 0.12 * Math.sin(u * 5.6 - t * 1.25);
      const e = (u - u0) / 0.34, th = (1 + m * taper * u * 1.4) * (1 - m * 0.30 * Math.exp(-e * e)), off = m * W * (bend * (u * u - 0.3) + 0.17 * Math.sin(u * 3.1 - t * 1.05)), pu = u * A, pv = v * B * th + off, oxw = pu * cp - pv * sp, oyw = pu * sp + pv * cp, odw = 1.0 + dp * (1 + 0.94 * (w + m * tw * u * 0.6));
      let bk = -((x - L.x) * L.vx + (y - L.y) * L.vy + (z - L.z) * L.vz) / speed; const q = this.qh[bk < 0 ? 0 : bk > 108 ? 108 : bk | 0], soft = 1 - q, tr = Rt * Math.sqrt(r2) * (big > 1 ? 1.5 : 1), td = 1.2 + r1 * Lt, sw = this.t * 5 - td * 0.5 + az * 9, ox = oxw + (Math.cos(sw) * tr - oxw) * q, oy = oyw + (Math.sin(sw) * tr - oyw) * q, od = Math.max(0.8, odw + (td - odw) * q);
      // the place it is making for, and how fast that place is moving
      const lifted = this.lift * soft, h = Math.min(LAG - 3.01, od), a = h | 0, f = h - a, a3 = a * 3, a2 = a * 2, X0 = P[a3] + R[a2] * ox, Z0 = P[a3 + 2] + R[a2 + 1] * ox, X1 = P[a3 + 3] + R[a2 + 2] * ox, Z1 = P[a3 + 5] + R[a2 + 3] * ox; let X = X0 + (X1 - X0) * f, Z = Z0 + (Z1 - Z0) * f; let Y = P[a3 + 1] + (P[a3 + 4] - P[a3 + 1]) * f + oy + lifted; let pvx = (X0 - X1) * speed, pvy = (P[a3 + 1] - P[a3 + 4]) * speed, pvz = (Z0 - Z1) * speed;
      const crow = foe && this.k[i] === CROW; if (crow) { const a = this.t * (2.1 + r1) + r2 * 6.3, r = 2.2 + r1 * 3.4; X = foe.x + Math.cos(a) * r; Y = foe.y + 1.2 + Math.sin(a * 1.7) * 1.8; Z = foe.z + Math.sin(a) * r; pvx = foe.vx; pvy = foe.vy; pvz = foe.vz; }
      if ((i + this.f) % often === 0 || this.g[i] < -90) { this.gs[i] = Math.max(0, land(x + this.vx[i] * 0.22, z + this.vz[i] * 0.22)); if (this.g[i] < -90) this.g[i] = this.gs[i]; } this.g[i] += (this.gs[i] - this.g[i]) * Math.min(1, dt * 8); const fl = this.g[i] + 1.0; if (Y < fl + 3) Y = fl + 0.4 + 2.6 * Math.exp((Y - fl - 3) / 2.6);
      const j = (this.j[i] = Math.min(1, this.j[i] + dt * 0.55)), g = 0.10 + 0.90 * j * j, kk = (6.5 + (26 + 24 * r2 + 60 * q) * q) * g, dm = (4.6 * soft + 1.75 * Math.sqrt(kk) * q) * (0.45 + 0.55 * j);
      let dx = X - x, dy = Y - y, dz = Z - z; const dl = Math.sqrt(dx * dx + dy * dy + dz * dz), lim = 9 + 9 * j; if (dl > lim) { const c = lim / dl; dx *= c; dy *= c; dz *= c; } let fx = dx * kk + (pvx - this.vx[i]) * dm, fy = dy * kk + (pvy - this.vy[i]) * dm, fz = dz * kk + (pvz - this.vz[i]) * dm;
      if (soft > 0.25) { // seven neighbours
        const k = this.nk[i]; if (k > 0) { const c = 2.6 * soft * Math.min(1, k) / k; fx += (this.nx[i] - this.vx[i] * k) * c; fy += (this.ny[i] - this.vy[i] * k) * c; fz += (this.nz[i] - this.vz[i] * k) * c; } const c = 17 * soft; fx += this.sh1[i] * c; fy += this.sh2[i] * c; fz += this.sh3[i] * c;
        if (WING[this.k[i]]) { const e = 13 * soft; fx += this.bh1[i] * e; fy += this.bh2[i] * e; fz += this.bh3[i] * e; } }
      let al = 0; for (const v2 of this.waves) { const ex = x - this.cx - v2.x, ey = y - this.cy - v2.y, ez = z - this.cz - v2.z, d = (Math.sqrt(ex * ex + ey * ey + ez * ez) - v2.r) / wd; if (d < 2.4 && d > -2.4) al += Math.exp(-d * d) * v2.k * v2.sg; }
      for (const o of hk) { const ex = x - o.x, ey = y - o.y, ez = z - o.z, d = Math.sqrt(ex * ex + ey * ey + ez * ez) + 0.1, rr = 9 + W * 0.35; if (d < rr) { const ff = ((1 - d / rr) ** 2) * 150 / d * (0.35 + 0.65 * soft); fx += ex * ff; fy += ey * ff; fz += ez * ff; al += 1 - d / rr; } }
      al *= soft; if (al) { const b = al * 7; fx += R[a2] * b; fz += R[a2 + 1] * b; fy -= Math.abs(al) * 3; } this.al[i] = al;
      if (this.eye) { const ex = x - this.eye.x, ey = y - this.eye.y, ez = z - this.eye.z, d2 = ex * ex + ey * ey + ez * ez, rr = 2.9 + big * 3.9; if (d2 < rr * rr) { const d = Math.sqrt(d2) + 0.1, ff = (1 - d / rr) * (130 + 65 * big) / d; fx += ex * ff; fy += ey * ff; fz += ez * ff; } }   // never in the way of the view
      if (y < fl + 1.5) fy += (fl + 1.5 - y) * 40;
      const fm = Math.sqrt(fx * fx + fy * fy + fz * fz), mxA = 70 + 175 * q; if (fm > mxA) { const c = mxA / fm; fx *= c; fy *= c; fz *= c; } { const e = Math.min(1, dt * (14 + 90 * q)); fx = this.px[i] += (fx - this.px[i]) * e; fy = this.py[i] += (fy - this.py[i]) * e; fz = this.pz[i] += (fz - this.pz[i]) * e; }
      let nx = this.vx[i] + fx * dt, ny = this.vy[i] + fy * dt, nz = this.vz[i] + fz * dt; const vv = Math.sqrt(nx * nx + ny * ny + nz * nz), top = speed * 1.45 + 14 + (1 - j) * 12 + (crow ? 16 : 0); if (vv > top) { const c = top / vv; nx *= c; ny *= c; nz *= c; } this.vx[i] = nx; this.vy[i] = ny; this.vz[i] = nz; this.x[i] += nx * dt; this.y[i] += ny * dt; this.z[i] += nz * dt;
      if (this.y[i] < fl - 0.3) { this.y[i] = fl - 0.3; if (this.vy[i] < 0) this.vy[i] = 0; }
      if (solids) solids(this, i);
      const easy = n > 700 && this.lod[i] > 1; if (easy && (id + this.f) & 1) this.flap(i, dt, beat);   // the small ones far off think about their wings every other time, but they beat them all the same
      else this.wing(i, easy ? dt * 2 : dt, fx - 0, fy, fz, 0.10 + q * 0.5 + (1 - j) * 0.35 + (speed > 32 ? 0.15 * (1 - many) : 0) - 0.10 * many, q, easy ? beat * 0.5 : beat, many > 0.02 ? (this.sd[i] * 6.3 + 90) * (1 - many) + (u * 1.7 + w * 2.6 + v) * many * 1.5 + this.sd[i] * 0.9 : null); this.dk[i] = 0.12 * m; sx += x; sy += y; sz += z;
    }
    if (g2) this.large += (g3 / g2 - this.large) * Math.min(1, dt * 0.7);   // how large the birds mostly are: the camera stands further off for swans than for swallows
    // where the middle of them really is, for the camera
    if (n) { const e = Math.min(1, dt * 1.6), o = this.off; o[0] += (sx / n - this.cx - o[0]) * e; o[1] += (sy / n - this.cy - o[1]) * e; o[2] += (sz / n - this.cz - o[2]) * e; }
  }
}
