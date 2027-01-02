// The great and the dangerous, one at a time. When something is over there is a stretch of
// plain flying before the next, and nothing ever begins on top of something else.
import { T, U } from './kit.js';
import { land, places, at, river, ih } from './land.js';
import { K, SP, KINDS } from './flight.js';
import { WHERE, YEAR, about, draw, ONE } from './life.js';
import { Lot } from './fauna.js';
import { THINGS, TURBINE } from './things.js';
import { Column, Storm, Rings, Shade } from './weather.js';
const PI = Math.PI, TAU = PI * 2, cl = (x, a, b) => (x < a ? a : x > b ? b : x), rr = (a, b) => a + (b - a) * Math.random(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, pick = (a) => a[(Math.random() * a.length) | 0], ground = (x, z) => Math.max(0, land(x, z));
const deep = (x, z, d = -5, r = 16) => land(x, z) < d && land(x + r, z) < d * 0.5 && land(x - r, z) < d * 0.5 && land(x, z + r) < d * 0.5 && land(x, z - r) < d * 0.5;

export class Wonders {
  constructor(scene, c) {
    this.c = c; this.warm = new Column(scene); this.whirl = new Column(scene); this.storm = new Storm(scene); this.rings = new Rings(scene); this.shade = new Shade(scene); this.lot = {}; for (const [k, n] of [['tower', 36], ['rotor', 36], ['plane', 1], ['prop', 1], ['whale', 2], ['fluke', 2], ['orca', 2], ['fish', 44]]) this.lot[k] = new Lot(scene, THINGS[k](), n);
    this.farms = new Map(); this.near = []; this.o = new T.Vector3(); this.clear();
  }
  clear() { this.t = 0; this.big = null; this.side = null; this.rest = 48; this.rest2 = 84; this.seen = {}; this.before = ''; this.orca = null; this.dare = 0; this.orcaRest = 0; this.bow = 0; this.roosted = false; this.whale = null; this.smoke = []; if (this.c.sky) this.c.sky.storm = this.c.sky.hue = 0; }
  // somewhere out ahead that will do
  find(d0, d1, ok, spread = 0.75, tries = 18) { const L = this.c.L; for (let i = 0; i < tries; i++) { const a = L.yaw + rr(-spread, spread), d = rr(d0, d1), x = L.x - Math.sin(a) * d, z = L.z - Math.cos(a) * d, h = land(x, z); if (ok(h, x, z, at.w)) return { x, z, h: Math.max(0, h) }; } return null; }

  update(dt) {
    const c = this.c, L = c.L, S = this; this.t += dt; if (this.bow > 0) this.bow -= dt; c.sky.hue = this.bow > 0 ? 1 : 0;
    if (this.big) { if (EV[this.big.e].step(this, c, this.big, dt) === false) { c.aims.over(EV[this.big.e].aim); this.big = null; this.rest = rr(40, 62); } }
    else { if (!c.sky.falling) this.roosted = false; const dusk = c.sky.falling && c.sky.high < 0.5 && c.sky.high > 0.05 && !this.roosted; if (dusk) this.rest = Math.min(this.rest, 2.5); if ((this.rest -= dt) < 0 && (c.G.quiet > c.G.lull || (dusk && !this.side))) this.big = this.choose(dusk ? ['roost'] : BIG) || ((this.rest = dusk ? 1.5 : 4), null); }
    if (this.side) { if (EV[this.side.e].step(this, c, this.side, dt) === false) { c.aims.over(EV[this.side.e].aim); this.side = null; this.rest2 = rr(46, 72); } }
    else if ((this.rest2 -= dt) < 0 && !this.big && c.G.quiet > c.G.lull) this.side = this.choose(SIDE) || ((this.rest2 = 4), null);
    this.hunt(dt); this.mills(dt); if (this.whale && EV.whale.swim(this, c, this.whale, dt) === false) this.whale = null; for (let i = this.smoke.length - 1; i >= 0; i--) if ((this.smoke[i].t += dt) > this.smoke[i].life) this.smoke.splice(i, 1);
  }
  choose(list) { const c = this.c, o = []; let s = 0; for (const e of list) { if (e === this.before && list.length > 2) continue; const w = EV[e].w(c, this) / (1 + (this.seen[e] || 0) * 1.7); if (w > 0) { o.push([e, w]); s += w; } } while (o.length) { let r = Math.random() * s, i = 0; while (i < o.length - 1 && (r -= o[i][1]) > 0) i++; const [e, w] = o[i], q = this.start(e); if (q) return q; o.splice(i, 1); s -= w; } return null; }
  start(e) { const q = EV[e].go(this.c, this); if (!q) return null; q.e = e; q.t = 0; this.seen[e] = (this.seen[e] || 0) + 1; this.before = e; return q; }

  /* in the sea: skim it too long and it notices */
  hunt(dt) {
    const c = this.c, L = c.L; this.orcaRest -= dt; const o = this.orca; if (!o) { const wet = c.clear < 9 && c.size > 8 && this.orcaRest < 0 && deep(L.x, L.z, -6) && deep(L.x + L.vx * 1.6, L.z + L.vz * 1.6, -5); this.dare = wet ? this.dare + dt : Math.max(0, this.dare - dt); if (this.dare > this.nerve) { this.orca = { t: 0, x: L.x, z: L.z, y: -6, yaw: L.yaw + pick([-1, 1]) * rr(1.0, 2.0) }; c.sound.sfx('deep'); c.warn(1.5); } if (!(this.dare > 0)) this.nerve = rr(2.2, 6); return; }
    o.t += dt; const T0 = 1.55; if (o.t < 0.9) { const f = T0 + 0.72 - o.t; o.x = L.x + L.vx * f; o.z = L.z + L.vz * f; if (land(o.x, o.z) > -3) { this.orca = null; this.orcaRest = 8; this.dare = 0; return; } }
    if (o.t < T0) { for (let i = 0; i < 2; i++) if (Math.random() < 0.6) { const a = rr(0, TAU), r = rr(0.5, 5.5); c.fx.put(0, o.x + Math.cos(a) * r, 0.2, o.z + Math.sin(a) * r, Math.cos(a) * 1.5, rr(1.5, 4.5), Math.sin(a) * 1.5, rr(0.5, 0.9), rr(0.2, 0.5), 0.6); } return; }
    const u = o.t - T0, y0 = o.y; if (!o.up) { o.up = true; this.splash(o.x, o.z, 46, 11); c.sound.sfx('breach'); } o.y = -4.5 + 22.5 * u - 9.8 * u * u; o.pitch = cl(1.35 - u * 1.12, -1.3, 1.35); const px = o.x - Math.sin(o.yaw) * u * 3, pz = o.z - Math.cos(o.yaw) * u * 3; o.px = px; o.pz = pz; if (Math.random() < 0.5 && o.y > 0) c.fx.put(0, px + rr(-1, 1), o.y - 2, pz + rr(-1, 1), rr(-2, 2), rr(-2, 1), rr(-2, 2), 0.8, 0.3, 0.6);
    if (!o.hit && Math.hypot(px - L.x, o.y - L.y, pz - L.z) < 4.6 + c.flock.wide * 0.35) { o.hit = true; c.hurt(Math.max(2, c.flock.n * rr(0.08, 0.13)), px, o.y, pz); }
    if (o.y < 0 && y0 >= 0) { this.splash(px, pz, 54, 13); c.sound.sfx('splash'); if (!o.hit && Math.hypot(px - L.x, pz - L.z) < 62) { c.cheer(0.16, 4); c.bump(1); c.tell('orca'); } } if (o.y < -7 && u > 1) { this.orca = null; this.orcaRest = rr(22, 40); this.dare = 0; }
  }
  splash(x, z, n, v) { const f = this.c.fx; for (let i = 0; i < n; i++) { const a = rr(0, TAU), k = Math.random(); f.put(0, x + Math.cos(a) * 2, 0.2, z + Math.sin(a) * 2, Math.cos(a) * v * 0.45 * k, v * (1.1 - k * 0.6) * rr(0.6, 1), Math.sin(a) * v * 0.45 * k, rr(0.9, 1.7), rr(0.4, 1.0), 0.75); } for (let i = 0; i < 3; i++) f.put(1, x + rr(-1, 1), 0.08, z + rr(-1, 1), 0, 0, 0, 2.4 + i * 0.6, 4 + i * 2.4, 0.5); }

  /* wind turbines belong to the country */
  farm(i, j) { const R = (k) => ih(i, j, 900 + k), S = 640, a = R(3) * TAU, x0 = (i + 0.2 + R(1) * 0.6) * S, z0 = (j + 0.2 + R(2) * 0.6) * S, o = []; if (R(0) > 0.50) return o; const n = 3 + Math.floor(R(4) * 3); for (let k = 0; k < n; k++) { const d = (k - (n - 1) / 2) * 84, x = x0 + Math.cos(a) * d, z = z0 - Math.sin(a) * d, h = land(x, z), w = at.w; if ((w[0] < 0.55 && w[4] < 0.62) || h < -12.5 || h > 46 || (h > -1.5 && h < 1.5) || at.r < 26 || Math.abs(land(x + 7, z) - h) > 3 || Math.abs(land(x, z + 7) - h) > 3) continue; o.push({ x, z, y: Math.max(-12, h), yaw: a, r: ih(i * 9 + k, j, 77) * TAU, v: 0.80 + 0.22 * ih(i * 9 + k, j, 78), was: 0 }); } return o; }
  mills(dt) {
    const c = this.c, L = c.L, S = 640, a = Math.floor(L.x / S), b = Math.floor(L.z / S); if (this.fa !== a || this.fb !== b || !this.farms.size) { this.fa = a; this.fb = b; const m = new Map(); this.near.length = 0; for (let j = b - 2; j <= b + 2; j++) for (let i = a - 2; i <= a + 2; i++) { const k = i + ',' + j, f = this.farms.get(k) || this.farm(i, j); m.set(k, f); this.near.push(...f); } this.farms = m; }
    let best = null, bd = 1e9; for (const m of this.near) { m.r += m.v * dt * m.v; const dx = L.x - m.x, dz = L.z - m.z, d = Math.hypot(dx, dz); if (d < bd) { bd = d; best = m; } if (d > 60) { m.was = 0; continue; } const hub = m.y + TURBINE.hub; if (d < 3.4 && L.y < hub + 2) { L.x += dx / d * (3.4 - d); L.z += dz / d * (3.4 - d); }
      const s = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw) + 2.6, u = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw), v = L.y - hub, r = Math.hypot(u, v); if (m.was * s < 0 && r < TURBINE.blade + 0.5 && Math.abs(s) < 5) { const th = Math.atan2(v, u); let hit = false; for (let k = 0; k < 3; k++) { const e = wrap(th - m.r - k * TAU / 3); if (Math.abs(e) < 1.3 && r * Math.abs(Math.sin(e)) < 1.5) hit = true; } if (hit) { c.hurt(Math.max(1, 1 + c.flock.n * 0.05), L.x, L.y, L.z); c.sound.sfx('bonk'); } else { c.cheer(0.24, 5); c.bump(1.2); c.sound.sfx('stoop'); c.tell('blades'); } } m.was = Math.abs(s) < 9 ? s : 0; }
    this.mill = bd < 420 ? best : null;
  }

  // what is worth a marker: where it is and what it is called
  marks() { const o = []; for (const q of [this.big, this.side]) { if (!q) continue; const m = EV[q.e].mark?.(q, this.c, this); if (m) o.push(m); } if (this.whale && !(this.big && this.big.e === 'whale')) o.push({ x: this.whale.x, y: 6, z: this.whale.z, name: 'whale' }); if (this.mill && this.c.aims.now?.e === 'blades') o.push({ x: this.mill.x, y: this.mill.y + TURBINE.hub, z: this.mill.z, name: '' }); return o; }

  draw(dt, cam) {
    const c = this.c, o = this.o.set(Math.round(cam.x / 512) * 512, 0, Math.round(cam.z / 512) * 512), lot = this.lot; for (const k in lot) lot[k].begin(o);
    for (const m of this.near) { if ((m.x - cam.x) ** 2 + (m.z - cam.z) ** 2 > 2.2e6) continue; lot.tower.put(m.x, m.y, m.z, m.yaw, 0, 0, 1); lot.rotor.put(m.x - Math.sin(m.yaw) * 2.4, m.y + TURBINE.hub, m.z - Math.cos(m.yaw) * 2.4, m.yaw, 0, m.r, 1); }
    for (const q of [this.big, this.side]) if (q) EV[q.e].draw?.(this, c, q, dt, cam, lot); if (!this.side || !['warm', 'whirl'].includes(this.side.e)) { this.warm.at(0, 0, 0, 0); this.whirl.at(0, 0, 0, 0); } if (!this.big || this.big.e !== 'storm') { this.storm.at(0, 0, 1, 0, 0, cam); this.storm.light(0, 0); c.life.rain = false; c.sky.storm = Math.max(0, c.sky.storm - dt * 0.2); c.sound.rain?.(0); }
    if (this.whale) EV.whale.show(this.whale, lot); { const q = this.orca; if (q) { if (q.up) lot.orca.put(q.px, q.y, q.pz, q.yaw, q.pitch, Math.sin(q.t * 1.4) * 0.5, 1.45); const k = cl(q.t / 1.5, 0, 1); this.shade.at(q.x, q.z, 7 + 6 * k, q.up ? cl(1 - (q.t - 1.55) * 0.9, 0, 1) : sm(0, 0.5, q.t), k); } else this.shade.at(0, 0, 1, 0, 0); }
    this.rings.show(this.smoke.map((r) => ({ ...r, r: r.r * (0.75 + 0.35 * (1 - Math.exp(-r.t * 0.6)) + r.t * 0.004), a: sm(0, 0.7, r.t) * sm(r.life, r.life - 5, r.t) * (r.got ? Math.max(0, 1 - (r.t - r.got) * 2) : 1) })), cam); for (const k in lot) lot[k].end();
  }
}

// where a bird of a company is, for those that travel alone
const one = (life, g) => { const b = life.b, id = g.id & 32767; for (let i = 0; i < b.n; i++) if (b.gr[i] === id) return i; return -1; };
const BIG = ['migration', 'roost', 'white', 'rare', 'storm', 'frenzy', 'whale', 'plane', 'tug'], SIDE = ['warm', 'whirl'];
const FARFLUNG = ['beeeater', 'flamingo', 'crane', 'stork', 'parakeet', 'puffin', 'gannet', 'chough', 'swan', 'swift', 'lapwing', 'albatross', 'pelican', 'budgerigar', 'blackcockatoo'];
const EV = {
  /* ---- a bird blown a long way off its road, in a country where it does not belong */
  rare: {
    aim: 'rare', w: (c) => (c.night < 0.5 ? 1.0 + 0.6 * (YEAR.w[0] + YEAR.w[2]) : 0.2),
    go(c, S) {
      const here = new Set(WHERE[c.land].map((e) => e[0])), k = K[pick(FARFLUNG.filter((q) => !here.has(q)))], p = S.find(180, 290, (h) => h > -30 && h < 90, 0.6); if (!p) return null; const L = c.L, big = SP[k].size;
      const g = c.life.group({ form: 'solo', kind: k, x: p.x, z: p.z, v: 11, up: 15, yaw: L.yaw + pick([-1, 1]) * 1.2, solo: true, rare: true, need: 1.7, wide: 1.6 + big * 0.5, left: 1e9, far: 1100, tag: 'rare' }); g.y = p.h + 15; c.life.fill(g, k, 1); g.n0 = 1;
      // lost, and wary: it lets you come so far, then slips away to one side until it tires
      g.mind = (q, dt, d) => { const away = Math.atan2(L.x - q.x, L.z - q.z) + PI, near = d < 46 && (q.puffed || 0) < 1; q.puffed = cl((q.puffed || 0) + dt * (near ? 0.15 : -0.04), 0, 1.3); const e = (near ? away + Math.sin(q.t * 1.3 + q.id) * 1.1 : d > 260 ? away : q.yaw + Math.sin(q.t * 0.4) * 0.8) - q.yaw; return { turn: cl(wrap(e) * 1.8, -1.2, 1.2), v: near ? 23 : 11.5, y: (q.gh ?? 0) + 13 + 5 * Math.sin(q.t * 0.33) }; };
      c.aims.offer('rare', 1, 'Find the rare bird'); return { g };
    },
    step(S, c, s, dt) { s.t += dt; const g = s.g; if (g.joined > 0 || g.gone) return false; if (s.t > 95 && !s.off) { s.off = true; g.mind = null; g.solo = g.rare = false; g.left = 0; g.v = 24; return false; } },
  },
  /* ---- hundreds, high up, going somewhere */
  migration: {
    aim: 'migrate', w: (c) => (c.night < 0.4 ? 1.1 : 0.3) * (0.15 + 1.5 * YEAR.w[0] + 2.4 * YEAR.w[2] + 0.5 * YEAR.w[3]),   // spring and autumn are the time for it
    go(c) {
      const L = c.L, yaw = L.yaw + rr(-0.3, 0.3), s = { yaw, turn: 0, v: 20.5, pot: { n: Math.round(Math.min(90, 4 + c.size * 0.28)) }, g: [], x: L.x - Math.sin(yaw) * 210, z: L.z - Math.cos(yaw) * 210, k: (draw([['goose'], ['crane'], ['goose'], ['swan']]) || ['goose'])[0] }; if (c.life.b.cap - c.life.b.n < 260) return null; s.y = ground(s.x, s.z) + 84; s.all = s.pot.n;
      for (let i = 0; i < 9; i++) { const row = Math.floor(i / 3), a = (i % 3 - 1) * 44 + rr(-9, 9) + (row % 2) * 20, b = row * 46 + rr(-9, 9), g = c.life.group({ form: 'vee', kind: K[i % 4 === 3 ? (draw([['goose'], ['crane'], ['swan']]) || [s.k])[0] : s.k], x: s.x + Math.cos(yaw) * a + Math.sin(yaw) * b, z: s.z - Math.sin(yaw) * a + Math.cos(yaw) * b, yaw, v: s.v, up: 80, y: s.y, left: 1e9, far: 1300, need: 1.15, wide: 2.5, pot: s.pot, tag: 'migrate' }); g.dy = rr(-9, 9); g.y += g.dy; g.mind = (q) => ({ turn: cl(wrap(s.yaw - q.yaw) * 2, -0.4, 0.4), v: s.v, y: s.y + q.dy }); c.life.fill(g, g.kind, Math.round(rr(9, 13))); g.n0 = g.n; s.g.push(g); }
      c.aims.offer('migrate', Math.max(2, Math.ceil(s.all * 0.6)), 'Climb up and join the migration'); c.sound.sfx('honks', s.k); return s;
    },
    step(S, c, s, dt) { s.t += dt; const L = c.L; if (Math.random() < dt * 0.05) s.turn = rr(-0.06, 0.06); s.yaw += s.turn * dt; s.x -= Math.sin(s.yaw) * s.v * dt; s.z -= Math.cos(s.yaw) * s.v * dt; let h = 0; for (const d of [0, 60, 130]) h = Math.max(h, ground(s.x - Math.sin(s.yaw) * d, s.z - Math.cos(s.yaw) * d)); s.y += cl((h + 84 + (s.off ? 60 : 0) - s.y) * 0.4, -5, 7) * dt; const d = Math.hypot(s.x - L.x, s.z - L.z); s.d = d; if (Math.random() < dt * 0.8) c.sound.bird(s.k, 0.9, rr(-0.7, 0.7), Math.min(200, 50 + d * 0.5)); if (!s.off && (s.t > 78 || s.pot.n < 1 || d > 640)) { s.off = s.t; s.pot.shut = true; c.aims.over('migrate'); } if (s.off && s.t - s.off > 14) { for (const g of s.g) { g.off = true; g.far = 420; } return false; } },
    mark: (s) => (s.off ? null : { x: s.x, y: s.y + 6, z: s.z, name: 'migration', far: 1 }),
  },
  /* ---- the evening gathering */
  roost: {
    aim: 'roost', w: (c, S) => (c.sky.falling && c.sky.high < 0.5 && c.sky.high > 0.05 && !S.roosted ? 9 : 0),
    go(c, S) {
      const p = S.find(150, 330, (h, x, z, w) => h > -4 && h < 70 && w[2] < 0.35); if (!p) return null; const n = Math.min(c.small ? 210 : 430, Math.round((130 + c.size * 0.9) * (0.75 + 0.35 * YEAR.w[2] + 0.5 * YEAR.w[3])), c.life.b.cap - c.life.b.n - 60); if (n < 80) return null; S.roosted = true;
      const s = { ...p, a: rr(0, TAU), pot: { n: Math.round(Math.min(170, 5 + c.size * 0.26)) }, sink: 0 }; s.all = s.pot.n; const g = (s.g = c.life.group({ form: 'roost', kind: 0, x: p.x, z: p.z, v: 10, up: 38, puff: 1.75, left: 1e9, far: 1200, need: 0.95, pot: s.pot, tag: 'roost' })); g.y = p.h + 38; g.mind = (q) => { s.a += 10 / 46 / 60; const X = s.x + Math.cos(s.a) * 40 * (1 - s.sink), Z = s.z + Math.sin(s.a) * 40 * (1 - s.sink), a = Math.atan2(q.x - X, q.z - Z); return { turn: cl(wrap(a - q.yaw) * 1.5, -0.8, 0.8), v: 10.5 * (1 - s.sink * 0.7), y: s.h + 38 * (1 - s.sink) + 9 * Math.sin(q.t * 0.35) * (1 - s.sink) + 3 }; }; c.life.fill(g, 0, n); g.n0 = g.n;
      c.aims.offer('roost', Math.max(3, Math.ceil(s.all * 0.6)), 'Fly through the evening roost'); return s;
    },
    step(S, c, s, dt) { s.t += dt; const g = s.g; if (Math.random() < dt * 3) c.sound.sfx('call', rr(-0.6, 0.6)); if (g.gone) return false; if (!s.down && (c.sky.high < -0.03 || s.t > 95 || s.pot.n < 1)) { s.down = true; s.pot.shut = true; c.aims.over('roost'); } if (s.down) { s.sink = Math.min(1, s.sink + dt / 7); g.puff = 1.75 * (1 - 0.72 * s.sink); if (s.sink > 0.6 && Math.random() < dt * 40) c.fx.put(2, g.x + rr(-6, 6), s.h + 1, g.z + rr(-6, 6), rr(-3, 3), rr(1, 4), rr(-3, 3), 1.6, 0.06, 0.9, 0.3, 0.27, 0.1); if (s.sink >= 1) { const i = c.life.groups.indexOf(g); if (i >= 0) c.life.groups.splice(i, 1); g.gone = true; return false; } } },
    mark: (s) => (s.down ? null : { x: s.g.x, y: s.g.y + 14, z: s.g.z, name: 'roost' }),
  },
  /* ---- one in ten thousand */
  white: {
    aim: 'white', w: (c) => (c.size > 5 ? 1 : 0),
    go(c, S) { const p = S.find(80, 130, (h, x, z, w) => w[2] < 0.5, 0.4); if (!p) return null; const g = c.life.group({ form: 'solo', kind: K.white, x: p.x, z: p.z, yaw: c.L.yaw, v: 20, up: 13, left: 1e9, far: 700, need: 1.7, wide: 1.2, tag: 'white' }); g.y = p.h + 13; const s = { g }; g.mind = (q, dt, d) => { const L = c.L, away = Math.atan2(L.x - q.x, L.z - q.z), base = d > 150 ? away : away + PI + Math.sin(q.t * 0.85 + q.id) * 1.05 + Math.sin(q.t * 2.1) * 0.35; return { turn: cl(wrap(base - q.yaw) * 2.4, -1.45, 1.45), v: d < 34 ? 28.5 : d > 110 ? 15 : 22, y: (q.gh ?? 0) + 11 + 8 * Math.sin(q.t * 0.55) + at.w[2] * 12 }; }; c.life.fill(g, K.white, 1); g.n0 = 1; c.aims.offer('white', 1, 'Catch the white starling'); c.sound.sfx('tick', 1); return s; },
    step(S, c, s, dt) { s.t += dt; const g = s.g; if (g.joined) { c.life.thank(c.flock, Math.round(Math.min(90, 5 + c.size * 0.11)), 0); c.cheer(0.2, 5); return false; } if (g.gone) return false; if (s.t > 55) { g.mind = null; g.off = true; g.far = 300; return false; } if (g.d < 200 && Math.random() < dt * 16) { const i = one(c.life, g), b = c.life.b; if (i >= 0) c.fx.put(4, b.x[i] + rr(-0.3, 0.3), b.y[i] + rr(-0.3, 0.3), b.z[i] + rr(-0.3, 0.3), 0, 0.2, 0, rr(0.8, 1.5), rr(0.10, 0.24), 0.75); } },
    mark: (s) => ({ x: s.g.x, y: s.g.y + 3, z: s.g.z, name: 'white starling' }),
  },
  /* ---- rain, and what comes out of it */
  storm: {
    aim: 'storm', w: (c, S) => (c.size > 7 && c.W[2] < 0.5 && c.night < 0.4 && !(S.bow > 0) && !(c.sky.falling && c.sky.high < 0.45) ? 0.9 : 0),
    go(c, S) { const p = S.find(330, 420, () => true, 0.3); const a = rr(0, TAU), s = { ...p, r: 205, a: 0, next: 5, bolt: null, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4 }; const here = { x: s.x, z: s.z, yaw: rr(0, TAU) }; for (let i = 0; i < 3; i++) c.life.spawn(here, rr(20, 150)); { const n = Math.round(Math.min(24, 3 + c.size * 0.08)); c.aims.offer('storm', n, `Win over ${n} birds in the storm`); } c.sound.sfx('thunder', 0.35); return s; },
    step(S, c, s, dt) {
      const L = c.L; s.t += dt; s.x += s.vx * dt; s.z += s.vz * dt; const d = Math.hypot(L.x - s.x, L.z - s.z), life = 62; s.a = sm(0, 7, s.t) * sm(life + 9, life, s.t); s.in = sm(s.r * 1.12, s.r * 0.72, d) * s.a; c.sky.storm = s.in * 0.92 + 0.10 * s.a * sm(700, 300, d); c.life.rain = s.t < life && s.in < 0.5; c.sound.rain?.(s.in); if (Math.random() < dt * 3) for (const g of c.life.groups) g.wet = s.a > 0.4 && g.form !== 'rival' && Math.hypot(g.x - s.x, g.z - s.z) < s.r; if (d > 900 || s.t > life + 9) { for (const g of c.life.groups) g.wet = false; if (s.met) S.bow = 48; return false; } if (s.in > 0.4) s.met = true;
      const b = s.bolt; if (!b) { if (s.a > 0.6 && (s.next -= dt) < 0) { const on = s.in > 0.5 && Math.random() < 0.72, a = rr(0, TAU), r = Math.sqrt(Math.random()) * s.r * 0.85, f = 1.45, x = on ? L.x + L.vx * f + rr(-9, 9) : s.x + Math.cos(a) * r, z = on ? L.z + L.vz * f + rr(-9, 9) : s.z + Math.sin(a) * r; S.storm.aim(x, z); s.bolt = { x, z, t: 0, on }; if (on) { c.sound.sfx('crackle'); c.warn(1.1); } } }
      else { b.t += dt; const F = 1.35; if (b.t < F) { if (Math.random() < dt * 34) c.fx.put(4, b.x + rr(-5, 5), S.storm.bh + rr(0.3, 2), b.z + rr(-5, 5), 0, rr(5, 12), 0, 0.7, 0.05, 0.8, 0, 1, 0, rr(0.8, 1.8)); } else if (!b.hit) { b.hit = true; const q = Math.hypot(b.x - L.x, b.z - L.z); c.sound.sfx('thunder', cl(1.1 - q / 420, 0.2, 1), Math.min(1.4, q / 340)); for (let i = 0; i < 22; i++) { const a = rr(0, TAU); c.fx.put(3, b.x, S.storm.bh + 0.6, b.z, Math.cos(a) * rr(2, 9), rr(1, 6), Math.sin(a) * rr(2, 9), rr(0.7, 1.5), rr(0.5, 1.2), 0.5, 0.8, 0.8, 0.86); } if (q < 7 + c.flock.wide * 0.5) c.hurt(Math.max(2, c.flock.n * rr(0.08, 0.12)) * (1 - 0.5 * c.flock.gift[K.albatross]), b.x, L.y, b.z); else if (q < 34 && b.on) { c.cheer(0.14, 4); c.bump(1); } } if (b.t > F + 0.55) { s.bolt = null; s.next = s.in > 0.5 ? rr(1.6, 3.6) : rr(2.5, 5); } }
    },
    draw(S, c, s, dt, cam) { S.storm.at(s.x, s.z, s.r, s.a, s.in, cam); const b = s.bolt; if (!b) return S.storm.light(0, 0); const u = b.t - 1.35; S.storm.light(u < 0 ? cl(b.t / 1.2, 0.05, 1) : 1, u < 0 ? 0 : Math.max(0, 1 - u / 0.5) ** 1.6 * (u > 0.08 && u < 0.13 ? 0.45 : 1)); },
    mark: (s) => (s.in > 0.3 || s.t > 55 ? null : { x: s.x, y: 60, z: s.z, name: 'storm', far: 1 }),
  },
  /* ---- the sea boils with fish */
  frenzy: {
    aim: 'fish', w: (c) => (c.W[4] > 0.25 || c.W[6] > 0.5 || c.W[0] > 0.6 ? 1.7 : 0.5),
    go(c, S) { const p = S.find(110, 300, (h, x, z) => deep(x, z, -4.2, 15), 0.9, 30); if (!p) return null; const s = { ...p, bites: 0, cool: 0, a: 0, f: Array.from({ length: 40 }, () => [rr(0, TAU), Math.sqrt(Math.random()) * 12, Math.random(), rr(0.55, 0.95), rr(0, TAU)]) }; const g = c.life.group({ form: 'swoop', kind: K[(draw([['gull'], ['gannet'], ['gannet'], ['puffin'], ['albatross']]) || ['gull'])[0]], x: p.x, z: p.z, v: 0, up: 15, left: 60, wet: true }); g.y = 15; g.mind = () => ({ turn: 0.3, v: 2, y: 15 }); c.life.fill(g, g.kind, Math.round(Math.min(26, 4 + Math.sqrt(c.size) * 0.9))); g.n0 = g.n; g.pot = { n: Math.round(2 + c.size * 0.02) }; s.g = g; c.aims.offer('fish', 2, 'Dive into the fish'); return s; },
    step(S, c, s, dt) {
      const L = c.L, f = c.fx; s.t += dt; s.cool -= dt; const d = Math.hypot(L.x - s.x, L.z - s.z), end = s.t > 48 || s.bites > 3 || d > 620; s.a += ((end ? 0 : 1) - s.a) * Math.min(1, dt * (end ? 0.9 : 1.2)); if (s.a > 0.1 && d < 420) for (let i = 0; i < 3; i++) if (Math.random() < s.a * 0.75) { const a = rr(0, TAU), r = Math.sqrt(Math.random()) * 13; f.put(0, s.x + Math.cos(a) * r, 0.15, s.z + Math.sin(a) * r, rr(-1, 1), rr(1.5, 5), rr(-1, 1), rr(0.4, 0.9), rr(0.14, 0.42), 0.7); if (i === 0 && Math.random() < 0.3) f.put(1, s.x + Math.cos(a) * r, 0.07, s.z + Math.sin(a) * r, 0, 0, 0, 1.6, rr(0.9, 1.8), 0.4); } if (Math.random() < dt * 1.6 && d < 200) c.sound.sfx('gull', rr(-0.6, 0.6));
      s.fall = Math.max(L.vy < -7 ? 1 : 0, (s.fall || 0) - dt * 1.6); if (!end && s.cool < 0 && d < 15 && L.y < 4.2 && s.fall > 0) { s.bites++; s.cool = 2.4; S.splash(L.x + L.vx * 0.12, L.z + L.vz * 0.12, 26, 9); c.sound.sfx('splash'); c.sound.sfx('new'); c.bump(1.3); c.cheer(0.16, 5); c.tell('fish'); c.life.thank(c.flock, Math.round(2 + c.size * 0.025), s.g.kind); }
      if (end && s.a < 0.06) { s.g.mind = null; s.g.wet = false; if (deep(s.x, s.z, -9, 22) && !S.whale && d < 260 && Math.random() < 0.8) { S.whale = EV.whale.make(s.x, s.z, rr(0, TAU), true); c.sound.sfx('deep'); } return false; }
    },
    draw(S, c, s, dt, cam, lot) { if (s.a < 0.05) return; for (const [a, r, p, v, y] of s.f) { const u = (s.t * v + p) % 1, on = u < 0.55, q = u / 0.55; if (!on || Math.random() > 1.5 * s.a) continue; const h = Math.sin(q * PI) * (0.7 + 1.5 * p), x = s.x + Math.cos(a + Math.floor(s.t * v + p) * 2.4) * r, z = s.z + Math.sin(a + Math.floor(s.t * v + p) * 2.4) * r; lot.fish.put(x - Math.sin(y) * q * 1.3, h, z - Math.cos(y) * q * 1.3, y, Math.cos(q * PI) * 0.9, 0, 1.7); } },
    mark: (s) => (s.t > 48 || s.bites > 3 ? null : { x: s.x, y: 5, z: s.z, name: 'fish' }),
  },
  /* ---- a humpback, up for air */
  whale: {
    aim: 'breath', w: (c) => (c.W[4] > 0.35 ? 1.6 : 0),
    make: (x, z, yaw, leap) => ({ x, z, yaw, k: leap ? 2 : 0, u: 0, n: 0, y: -8, p: 0, r: 0, blow: 0, bx: x, bz: z }),
    go(c, S) { if (S.whale) return null; const p = S.find(130, 290, (h, x, z) => deep(x, z, -9, 26), 0.8, 26); if (!p) return null; S.whale = EV.whale.make(p.x, p.z, c.L.yaw + rr(-0.7, 0.7), false); c.aims.offer('breath', 1, 'Fly through the whale\u2019s breath'); c.sound.sfx('whale'); return {}; },
    step(S, c, s, dt) { s.t += dt; return S.whale ? undefined : false; },
    // one long breath: two slow rolls, then all thirty tons out of the water
    swim(S, c, w, dt) {
      const L = c.L, f = c.fx, len = [5.6, 2.6, 3.0, 5.0][w.k]; w.u += dt / len; const u = w.u, v = w.k === 2 ? 4.5 : 3.6; if (land(w.x - Math.sin(w.yaw) * 26, w.z - Math.cos(w.yaw) * 26) > -7) w.yaw += dt * 0.5; w.x -= Math.sin(w.yaw) * v * dt; w.z -= Math.cos(w.yaw) * v * dt; const y0 = w.y;
      if (w.k === 0) { w.y = -3.6 + Math.sin(u * PI) * 3.5; w.p = Math.cos(u * PI) * 0.26; w.r = 0; w.f = -Math.cos(u * PI) * 0.5; if (u > 0.24 && !w.blew) { w.blew = true; w.blow = 3.2; c.sound.sfx('blow', cl(1.2 - Math.hypot(w.x - L.x, w.z - L.z) / 260, 0.1, 1)); } }
      else if (w.k === 2) { const t = u * 3.0; w.y = -9 + 18.6 * t - 6.9 * t * t; w.p = cl(1.12 - t * 0.62, -0.7, 1.12); w.r = sm(0.25, 1, u) * 2.3; w.f = 0.3; if (w.y > 0 && y0 <= 0) { S.splash(w.x, w.z, 60, 13); c.sound.sfx('breach'); } if (w.y < 0.5 && y0 >= 0.5) { S.splash(w.x, w.z, 110, 17); c.sound.sfx('breach'); c.sound.sfx('splash'); if (Math.hypot(w.x - L.x, w.z - L.z) < 90) c.cheer(0.12, 3); } if (w.y > 0 && Math.random() < 0.7) f.put(0, w.x + rr(-2, 2), w.y, w.z + rr(-2, 2), rr(-2, 2), rr(-3, 0), rr(-2, 2), 1, rr(0.2, 0.5), 0.6); }
      else { w.y += (-8 - w.y) * Math.min(1, dt * 1.6); w.p *= 1 - dt; w.f = -0.4; }
      if (w.blow > 0) { w.blow -= dt; const hx = w.x - Math.sin(w.yaw) * 4.2, hz = w.z - Math.cos(w.yaw) * 4.2; if (w.blow > 1.7) for (let i = 0; i < 4; i++) f.put(0, hx + rr(-0.3, 0.3), 1.2, hz + rr(-0.3, 0.3), rr(-1.3, 1.3), rr(9, 15), rr(-1.3, 1.3), rr(1.1, 1.7), rr(0.3, 0.8), 0.6); if (Math.random() < 0.7) f.put(3, hx + rr(-1, 1), rr(3, 9), hz + rr(-1, 1), rr(-0.6, 0.6), rr(0.2, 1.4), rr(-0.6, 0.6), rr(1.4, 2.6), rr(1.0, 2.0), 0.24, 1.05, 1.08, 1.1); w.bx = hx; w.bz = hz; if (!w.met && Math.hypot(hx - L.x, hz - L.z) < 7.5 && L.y < 19) { w.met = true; c.cheer(0.26, 5); c.bump(1.6); c.tell('breath'); c.sound.sfx('new'); } }
      if (u >= 1) { w.u = 0; w.blew = false; w.n++; w.k = w.n > 9 ? 3 : w.k === 0 ? 1 : w.k === 1 ? (w.n % 4 === 3 ? 2 : 0) : 1; if (w.n > 10 || Math.hypot(w.x - L.x, w.z - L.z) > 620) return false; }
    },
    show(w, lot) { if (w.y < -7.5) return; const s = 1.15; lot.whale.put(w.x, w.y, w.z, w.yaw, w.p, w.r, s); const cp = Math.cos(w.p), d = 6.1 * s; lot.fluke.put(w.x + Math.sin(w.yaw) * cp * d, w.y - Math.sin(w.p) * d + 0.16 * Math.cos(w.r), w.z + Math.cos(w.yaw) * cp * d, w.yaw, w.p + w.f, w.r, s); },
    mark: (s, c, S) => (S.whale ? { x: S.whale.x, y: 6, z: S.whale.z, name: 'whale' } : null),
  },
  /* ---- a biplane showing off */
  plane: {
    aim: 'ring', w: (c) => (c.night < 0.3 ? 1.5 : 0),
    go(c) { const L = c.L, yaw = L.yaw, s = { yaw, x: L.x + Math.sin(yaw) * 70 + Math.cos(yaw) * 11, z: L.z + Math.cos(yaw) * 70 - Math.sin(yaw) * 11, y: L.y + 9, v: 54, pitch: 0, roll: 0, ph: rr(0, 6), r: 0, k: 0, next: 175, went: 0, hits: 0, rings: [], prop: 0 }; c.aims.offer('ring', 5, 'Fly through the smoke rings'); return s; },
    step(S, c, s, dt) {
      const L = c.L; s.t += dt; s.prop += dt * 47; const show = s.k < 8; if (show || s.t < 60) {
        const turn = show ? 0.17 * Math.sin(s.t * 0.42 + s.ph) + 0.10 * Math.sin(s.t * 0.93) : 0.22; s.yaw += turn * dt; let h = 0; for (const d of [0, 55, 120]) { const x = s.x - Math.sin(s.yaw) * d, z = s.z - Math.cos(s.yaw) * d; h = Math.max(h, ground(x, z) + at.w[2] * 40); } const want = show ? h + 23 + 9 * Math.sin(s.t * 0.55 + s.ph) : s.y + 40, p = cl((want - s.y) * 0.035, -0.4, 0.5); s.pitch += (p - s.pitch) * Math.min(1, dt * 1.8); s.roll += ((show ? -turn * 3.4 : -0.5 - (s.out = (s.out || 0) + dt * 2.6)) - s.roll) * Math.min(1, dt * 3); const v = s.v * Math.cos(s.pitch); s.x -= Math.sin(s.yaw) * v * dt; s.z -= Math.cos(s.yaw) * v * dt; s.y += Math.sin(s.pitch) * s.v * dt; s.went += s.v * dt;
        if (show && s.went > s.next) { s.next += 58; s.k++; const r = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, p: s.pitch, r: 8.5, t: 0, life: 40, s: Math.random() * 9, was: 0 }; S.smoke.push(r); s.rings.push(r); } if (Math.random() < 0.8) c.fx.put(3, s.x + Math.sin(s.yaw) * 4, s.y, s.z + Math.cos(s.yaw) * 4, rr(-0.4, 0.4), rr(-0.2, 0.3), rr(-0.4, 0.4), rr(2, 3.4), rr(0.5, 0.9), 0.30, 1.0, 1.0, 1.0); }
      const d = Math.hypot(s.x - L.x, s.y - L.y, s.z - L.z); c.sound.motor?.(s.t < 60 ? cl(1.15 - d / 330, 0, 1) : 0, cl(1 + ((s.last ?? d) - d) / Math.max(dt, 0.004) * 0.001, 0.8, 1.2)); s.last = d; let left = 0;
      for (const r of s.rings) { if (r.t > r.life - 3 || r.got) continue; const dx = L.x - r.x, dz = L.z - r.z, a = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), u = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw), v = L.y - r.y; if (r.was * a < 0 && Math.abs(a) < 5) { if (Math.hypot(u, v) < r.r * 1.06) { r.got = r.t; s.hits++; c.sound.sfx('hoop', 1 + s.hits); c.bump(0.8); c.tell('ring'); L.v = Math.min(60, L.v + 5); c.flock.ripple(L.x, L.y, L.z, 0.6); if (s.hits === 6) { c.cheer(0.3, 5); c.life.thank(c.flock, Math.round(Math.min(60, 4 + c.size * 0.06))); } } else r.past = true; } r.was = Math.abs(a) < 10 ? a : 0; if (!r.past && !r.got && (a > -4 || Math.hypot(dx, dz) < 400)) left++; }
      if (s.k >= 8 && (!left || s.t > 62) && s.t > 20) { c.sound.motor?.(0, 1); return false; }
    },
    draw(S, c, s, dt, cam, lot) { if (s.k >= 8 && s.y > cam.y + 420) return; lot.plane.put(s.x, s.y, s.z, s.yaw, s.pitch, s.roll, 1.1); const cp = Math.cos(s.pitch); lot.prop.put(s.x - Math.sin(s.yaw) * cp * 3.5, s.y + Math.sin(s.pitch) * 3.5, s.z - Math.cos(s.yaw) * cp * 3.5, s.yaw, s.pitch, s.prop, 1.1); },
    mark(s, c) { const L = c.L, r = s.rings.find((q) => !q.got && !q.past && q.t > 0.4); return r ? { x: r.x, y: r.y, z: r.z, name: '', mid: 1 } : null; },
  },
  /* ---- one wild flock, and somebody else wants it too */
  tug: {
    aim: 'tug', w: (c) => (c.size > 14 ? 1.7 : 0),
    go(c, S) {
      const p = S.find(170, 290, (h, x, z, w) => h < 90 && w[2] < 0.5, 0.6), room = c.life.b.cap - c.life.b.n - 80; if (!p || room < 90) return null; const n = Math.round(Math.min(c.small ? 60 : 130, room * 0.4, 10 + c.size * 0.2)), m = Math.round(Math.min(c.small ? 90 : 240, room * 0.5, 8 + c.size * rr(0.45, 0.75))), e = draw(WHERE[c.land].filter((q) => q[1] !== 'soar')) || ['starling'], a = c.L.yaw + pick([-1, 1]) * rr(0.9, 1.6), s = { got: 0, bite: 0, n };
      const g = (s.g = c.life.group({ form: 'cloud', kind: K[e[0]], x: p.x, z: p.z, yaw: c.L.yaw + rr(-1, 1), v: 10, up: 26, left: 1e9, far: 900, tag: 'tug' })); g.y = p.h + 26; g.mind = (q) => ({ turn: 0.22 * Math.sin(q.t * 0.4), v: 10, y: (q.gh ?? 0) + 25 + 5 * Math.sin(q.t * 0.3) }); c.life.fill(g, g.kind, n); g.n0 = g.n;
      const r = (s.r = c.life.group({ form: 'rival', kind: 0, x: p.x - Math.sin(a) * 215, z: p.z - Math.cos(a) * 215, v: 17, up: 30, left: 130, far: 900 })); r.y = p.h + 34; r.yaw = Math.atan2(r.x - g.x, r.z - g.z); r.mind = (q) => { const dx = q.x - g.x, dz = q.z - g.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz) + (d < 26 ? 1.3 : 0); return { turn: cl(wrap(to - q.yaw) * 1.8, -1, 1), v: d > 40 ? 17 : 12, y: g.y + 4 }; }; c.life.fill(r, 0, m); r.n0 = r.n; c.aims.offer('tug', Math.max(3, Math.ceil(n * 0.4)), 'Win these birds before the other flock does'); return s;
    },
    step(S, c, s, dt) {
      s.t += dt; const g = s.g, r = s.r, b = c.life.b; if (!g.gone && !r.gone && g.n > 0 && Math.hypot(g.x - r.x, g.z - r.z) < 34) { s.bite += dt * Math.max(0.9, s.n / 22); while (s.bite > 1) { s.bite -= 1; let k = -1, bd = 1e9; const id = g.id & 32767; for (let i = 0; i < b.n; i++) if (b.gr[i] === id) { const d = (b.x[i] - r.x) ** 2 + (b.z[i] - r.z) ** 2 + (b.d[i] > 0 ? 900 : 0); if (d < bd) { bd = d; k = i; } } if (k < 0) break; b.gr[k] = r.id & 32767; b.d[k] = 0; r.n0++; if (Math.random() < 0.5) c.sound.sfx('call', rr(-0.5, 0.5)); } }
      if (g.gone || g.n < 1 || s.t > 75) { if (!r.gone) r.mind = null; if (!g.gone) { g.mind = null; } if (g.joined > s.n * 0.5) { c.cheer(0.24, 5); c.bump(1.5); } return false; }
    },
    mark: (s) => ({ x: s.g.x, y: s.g.y + 7, z: s.g.z, name: String(s.g.n) }),
  },
  /* ---- warm air going up */
  warm: {
    aim: 'warm', w: (c) => (c.night < 0.2 && c.W[4] < 0.6 && c.size > 4 ? 1.2 : 0),
    go(c, S) { const p = S.find(130, 260, (h, x, z, w) => h > 3 && h < 90 && w[2] < 0.4, 0.6); if (!p) return null; const s = { ...p, a: 0, best: 0 }; S.warm.look('warm'); const k = K[(draw((c.W[5] > 0.4 ? ['crane', 'chough'] : c.W[2] + c.W[4] > 0.4 ? ['gull', 'gull'] : c.W[6] > 0.4 ? ['pelican', 'pelican', 'stork', 'crane'] : ['stork', 'stork', 'crane', 'crow', 'gull']).map((q) => [q])) || ['gull'])[0]], g = c.life.group({ form: 'soar', kind: k, x: p.x, z: p.z, up: 84, v: 0, left: 80, wet: true }); g.y = p.h + 84; g.mind = () => ({ turn: 0, v: 0, y: p.h + 88 }); c.life.fill(g, k, Math.round(Math.min(14, 2 + Math.sqrt(c.size) * 0.5))); g.n0 = g.n; s.g = g; c.aims.offer('warm', 1, 'Circle up the rising air'); return s; },
    step(S, c, s, dt) { const L = c.L; s.t += dt; const end = s.t > 70; s.a += ((end ? 0 : 1) - s.a) * Math.min(1, dt * 0.8); const d = Math.hypot(L.x - s.x, L.z - s.z), up = L.y - s.h, R = 23; if (d < R + 6 && up < 172 && s.a > 0.3) { const k = sm(R + 6, R - 7, d) * sm(174, 140, up) * s.a; L.y += 13.5 * k * dt * (1 + 0.45 * c.flock.gift[K.pelican]); L.v += (Math.max(L.v, 25) - L.v) * dt; s.in = (s.in || 0) + dt; const n = Math.floor(up / 11); if (k > 0.3 && n > s.best) { s.best = n; c.sound.sfx('skim', Math.min(15, n)); } if (up > 138 && !s.won) { s.won = true; c.cheer(0.24, 5); c.bump(1.4); c.tell('warm'); c.life.thank(c.flock, Math.round(Math.min(60, 4 + c.size * 0.05)), null, { up: 70 }); } } if (Math.random() < dt * 26 * s.a) { const a = rr(0, TAU), r = rr(5, 20); c.fx.put(4, s.x + Math.cos(a) * r, s.h + rr(0, 130), s.z + Math.sin(a) * r, -Math.sin(a) * 5, rr(9, 15), Math.cos(a) * 5, rr(1.4, 2.4), 0.035, 0.34, -Math.sin(a) * 0.3, 1, Math.cos(a) * 0.3, rr(1.6, 3.2)); } if ((end && s.a < 0.03) || d > 700) { s.g.mind = null; s.g.wet = false; return false; } },
    draw(S, c, s) { S.warm.at(s.x, s.h - 2, s.z, s.a * 0.30); }, mark: (s) => (s.t > 66 || s.won ? null : { x: s.x, y: s.h + 60, z: s.z, name: 'rising air' }),
  },
  /* ---- a twist of dust, or of the sea itself */
  whirl: {
    aim: 'whirl', w: (c) => ((c.W[3] > 0.4 || c.W[0] > 0.6 || c.W[4] > 0.4) && c.night < 0.5 && c.size > 5 ? 1 : 0),
    go(c, S) { const p = S.find(150, 270, (h, x, z, w) => (deep(x, z, -4) || (h > 3 && h < 80 && w[1] + w[2] + w[5] < 0.4)), 0.6); if (!p) return null; const sea = land(p.x, p.z) < -2, a = rr(0, TAU), s = { ...p, sea, a: 0, vx: Math.cos(a) * 4, vz: Math.sin(a) * 4, tick: 0, top: sea ? 104 : 82 }; S.whirl.look(sea ? 'spout' : 'dust'); c.aims.offer('whirl', 1, sea ? 'Ride the waterspout to the top' : 'Ride the whirlwind to the top'); return s; },
    step(S, c, s, dt) {
      const L = c.L; s.t += dt; const end = s.t > 56; s.a += ((end ? 0 : 1) - s.a) * Math.min(1, dt * 0.7); s.vx += (Math.sin(s.t * 0.3) * 4 - s.vx) * dt * 0.2; const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt, h = land(nx, nz); if (s.sea ? h < -2 : h > 1) { s.x = nx; s.z = nz; s.h += (Math.max(0, h) - s.h) * Math.min(1, dt * 2); } else { s.vx *= -1; s.vz *= -1; }
      const dx = L.x - s.x, dz = L.z - s.z, d = Math.hypot(dx, dz), up = L.y - s.h, R = 9 + up * 0.10; s.d = d; s.hold = Math.max(0, (s.hold || 0) - dt);
      if (s.a > 0.4 && d < R + 9 && up < s.top + 6 && !s.flung) { const k = sm(R + 9, R - 1, d), a = Math.atan2(dz, dx) + 1.6 / Math.max(5, d) * 3, tx = s.x + Math.cos(a) * (R * 0.8 + 3), tz = s.z + Math.sin(a) * (R * 0.8 + 3), e = wrap(Math.atan2(L.x - tx, L.z - tz) - L.yaw); L.yaw += cl(e, -1, 1) * dt * 5.5 * k * (1 - 0.6 * Math.min(1, Math.abs(c.G.mx))); L.y += 21 * k * dt; L.v += (44 - L.v) * dt * 1.6 * k; s.hold = 0.5; s.ride = (s.ride || 0) + dt; if (Math.floor(up / 10) > (s.n || 0)) { s.n = Math.floor(up / 10); c.sound.sfx('skim', Math.min(15, s.n + 2)); } if (d < 5 && s.t - (s.bit || -9) > 1.4) { s.bit = s.t; c.hurt(Math.max(1, c.flock.n * 0.035), L.x, L.y, L.z); } if (up > s.top - 8 && s.ride > 1.5) { s.flung = true; L.v = 66; L.pitch = Math.max(L.pitch, 0.25); c.cheer(0.3, 5); c.bump(1.6); c.tell('whirl'); c.sound.sfx('land'); } }
      if (d < 420) { const n = s.sea ? 3 : 2; for (let i = 0; i < n; i++) if (Math.random() < 0.7 * s.a) { const a = rr(0, TAU), r = rr(2, 9); s.sea ? c.fx.put(0, s.x + Math.cos(a) * r, 0.3, s.z + Math.sin(a) * r, -Math.sin(a) * 9, rr(3, 9), Math.cos(a) * 9, rr(0.6, 1.2), rr(0.3, 0.8), 0.6) : c.fx.put(3, s.x + Math.cos(a) * r, s.h + 0.6, s.z + Math.sin(a) * r, -Math.sin(a) * 11, rr(1, 7), Math.cos(a) * 11, rr(1, 2), rr(0.8, 1.8), 0.26, 0.82, 0.64, 0.44); } } c.sound.whirl?.(cl(1 - d / 150, 0, 1) * s.a); if ((end && s.a < 0.04) || d > 680) { c.sound.whirl?.(0); return false; }
    },
    draw(S, c, s) { S.whirl.at(s.x, s.h - 1, s.z, s.a * (s.sea ? 0.72 : 0.60)); }, mark: (s) => (s.t > 54 || s.flung ? null : { x: s.x, y: s.h + 40, z: s.z, name: s.sea ? 'waterspout' : 'whirlwind' }),
  },
};
export { EV };
