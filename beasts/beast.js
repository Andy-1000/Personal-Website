// A beast on the move. The body is one stiff shape with weight and balance; legs
// hold it up like springs and plant their feet; everything else swings and lags.
// What it can do comes only from what was drawn.
import { NODES } from './rig.js';
import { DRUM, SNOW, THORN } from './land.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2, GR = 1500, hyp = Math.hypot;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export class Beast {
  constructor(rig, x, feet) {
    this.x = x; this.a = 0; this.vx = 0; this.vy = 0; this.va = 0; this.t = Math.random() * 9; this.ev = []; this.squash = 0; this.sv = 0; this.st = 1; this.flap = 0; this.fly = false; this.air = 0; this.sub = 0; this.fallen = 0; this.cool = 0; this.climb = 0; this.gait = Math.random(); this.boost = 0; this.awake = 1; this.touch = 0; this.hopT = 0; this.best = x; this.stuck = 0; this.pace = 1;
    this.fit(rig); this.y = feet - rig.bottom; if (this.snake) this.layOut(feet); else this.plant();
  }

  /* what this drawing is good at */
  fit(r) {
    const old = this.r; this.r = r; const n = r.legs.length, L = n ? r.legs.reduce((s, l) => s + l.len, 0) / n : 0, tint = r.inkLen || 1;
    this.red = r.pigment[1] / tint; this.blue = r.pigment[2] / tint; this.gold = r.pigment[3] / tint;
    const load = r.mass / (0.25 + 0.3 * n), strong = clamp(1.12 - 0.12 * load, 0.62, 1.12), crowd = n === 1 ? 0.66 : n === 2 ? 0.95 : n === 3 ? 0.98 : n < 7 ? 1.05 : 1;
    this.vLeg = n ? 34 * Math.sqrt(clamp(L, 14, 260)) * crowd * strong : 0;
    this.sup = []; for (const l of r.legs) this.sup.push({ leg: l, x: l.chain[0][0], y: l.chain[0][1], reach: l.reach, ph: 0, fx: 0, fy: 0, lx: 0, ly: 0, down: false, on: false, px: 0, py: 0 });
    for (const w of r.wheels) this.sup.push({ wheel: w, x: w.x, y: w.y, reach: w.r, on: false, a: 0 });
    const nw = r.wheels.length; let rough = 0, wr = 0; for (const w of r.wheels) { let m = 0, v = 0; for (const s of w.sup) m += s / 48; for (const s of w.sup) v += (s - m) ** 2 / 48; rough += Math.sqrt(v) / m / nw; wr += w.r / nw; }
    this.vWheel = nw ? (360 + clamp(wr, 8, 90) * 1.6) * (nw === 1 ? 0.84 : 1) * clamp(1 - rough * 1.6, 0.5, 1) * clamp(1.1 - r.mass * 0.08, 0.7, 1.05) : 0;
    this.snake = r.move === 'slither'; this.rolls = r.move === 'roll'; this.hops = r.move === 'hop' || (n === 1 && !nw);
    this.v0 = Math.max(this.vLeg, this.vWheel, this.snake ? 215 + clamp(r.spine.len, 40, 500) * 0.26 : 0, this.rolls ? (275 + clamp(r.rad, 10, 120) * 0.6) * clamp(1.05 - r.round * 1.1, 0.6, 1.05) : 0, this.hops ? 205 + clamp(r.h, 20, 260) * 0.35 : 0);
    this.v0 *= 1 + this.red * 0.75;
    this.up = this.snake ? 0.5 : this.rolls ? 0.72 : this.vWheel > this.vLeg ? 0.95 : clamp(1.0 - 0.06 * n, 0.5, 1); this.dn = this.rolls || this.vWheel > this.vLeg ? 1.35 : 0.3;
    const tail = r.limbs.filter((l) => l.kind === 'tail').reduce((s, l) => s + Math.min(130, l.len * 0.8 + Math.sqrt(l.area) * 0.8), 0), long = r.float > 0.5 ? clamp((r.asp - 1) * 45, 0, 90) : 0;
    this.vSwim = (64 + Math.min(150, tail) + 15 * Math.min(n, 8) + long + (this.snake ? 170 : 0) + 9 * nw + (this.hops && !n && r.w > r.h * 1.3 && r.float > 0.5 ? 70 : 0)) * (1 + this.red * 0.5); this.vSwim *= clamp(0.55 + (this.vSwim - 150) / 90 * 0.7, 0.55, 1.25); // a good swimmer is much better than a poor one
    this.buoy = (r.float > 0.15 ? 1.12 + 0.75 * Math.min(1, r.float) : this.snake ? 1.25 : 0.72) + this.blue * 0.8;
    this.g = GR * (1 - clamp(this.blue * 0.95, 0, 0.62));
    this.lift = r.sail / (r.mass * 5200) * (1 + this.blue);
    this.hJump = clamp((n ? 26 + L * 0.72 * strong : this.hops ? 46 + r.h * 0.3 : this.rolls ? 20 : 14) * (1 + this.gold * 1.7), 12, 340);
    this.stepMax = n ? clamp(L * 0.5, 10, 120) : nw ? wr * 0.7 : this.rolls ? r.rad * 0.35 : this.hops ? 26 : 40;
    this.climbV = (70 + 16 * Math.min(n, 8) + (this.snake ? 80 : 0) + clamp(L, 0, 160) * 0.35) * (1 + this.red * 0.4);
    const fr = n || nw ? Math.max(...this.sup.map((s) => s.x + (s.wheel ? s.reach : s.reach * 0.15))) : r.right * 0.8; this.front = clamp(fr, 6, 400);
    // gait: two legs take turns, four trot, many ripple
    const legs = this.sup.filter((s) => s.leg); legs.forEach((s, i) => { s.off = legs.length === 1 ? 0 : legs.length === 3 ? i / 3 : legs.length === 4 ? [0, 0.5, 0.5, 0][i] + (i > 1 ? 0.06 : 0) : (i % 2) * 0.5 + (i >> 1) * 0.17; s.ph = (this.gait + s.off) % 1; });
    this.legs = legs; this.L = L || r.h * 0.4; this.sway = r.limbs.map(() => ({ p: 0, v: 0, q: 0, w: 0 })); this.fresh = 0.3;
    this.hw = r.size * 0.12 + 10; this.hip = this.sup.length ? Math.max(0, this.sup.reduce((q, t) => q + t.y, 0) / this.sup.length) : 0; const hx = this.sup.length ? [Math.min(...this.sup.map((s) => s.x)), Math.max(...this.sup.map((s) => s.x))] : [0, 0]; this.base = hx;
    this.nodes = r.limbs.map(() => new Float32Array(NODES * 4)); this.out = r.strokes.map((s) => new Float32Array(s.p.length * 2)); this.vout = new Float32Array(r.verts.length * 2); this.eye = { x: this.x, y: this.y || 0 };
    if (old && this.snake) { this.layOut(this.y + r.bottom); } if (!this.snake) this.N = null;
    this.P = this.snake ? new Float32Array(r.spine.chain.length * 4) : null; this.plant();
  }
  plant() { for (const s of this.legs) { s.fx = this.x + s.leg.chain[NODES - 1][0]; s.fy = this.y + s.leg.chain[NODES - 1][1]; s.lx = s.fx; s.ly = s.fy; s.px = s.fx; s.py = s.fy; s.down = false; } }
  layOut(feet) { const r = this.r, c = r.spine.chain; this.N = c.map(([x, y]) => ({ x: this.x + x, y: this.y !== undefined && this.y === this.y ? this.y + y : feet - r.bottom + y, ox: 0, oy: 0, g: false })); for (const p of this.N) { p.ox = p.x; p.oy = p.y; } }
  say(t, x, y, f = 1, i = 0) { if (this.ev.length < 40) this.ev.push({ t, x, y, f, i }); }
  get feet() { return this.y + this.r.bottom; }

  step(dt, land, things) { this.t += dt; if (this.fresh > 0) this.fresh -= dt; if (this.boost > 0) this.boost -= dt; const k = 2, h = dt / k; for (let i = 0; i < k; i++) this.snake ? this.wriggle(h, land) : this.body(h, land, things); this.springs(dt, land); this.best = Math.max(this.best, this.x); }

  /* ---- everything that is not a snake ---- */
  body(dt, land, things) {
    const r = this.r, ca = Math.cos(this.a), sa = Math.sin(this.a), feet = this.y + r.bottom, here = land.at(this.x, feet - this.stepMax - 30), gy = here.y, slope = here.m, kind = here.k, ang = Math.atan(slope);
    const wl = land.water_(this.x), wet = wl === wl ? clamp((feet - wl - land.wave(this.x, this.t)) / Math.max(20, r.h), 0, 1) : 0, cl = land.cloud(this.x);
    if (wet > 0.05 && this.sub <= 0.05 && this.vy > 90) { this.say('splash', this.x, wl, clamp(this.vy / 500, 0.3, 1.5)); } this.sub = wet;
    let ay = this.g, ax = 0, al = 0, on = 0, n = this.sup.length, lead = 0; const k0 = 250, c0 = 25;
    /* legs and wheels push up */
    const live = Math.max(1, this.nOn || n), bob = this.legs.length ? Math.sin(this.gait * TAU * 2) * 0.028 : 0; let wob = 0;
    for (const s of this.sup) {
      const rx = s.x * ca - s.y * sa, ry = s.x * sa + s.y * ca, hx = this.x + rx, hy = this.y + ry, vy = this.vy + this.va * rx; let R = s.reach;
      if (s.wheel) { const i = (((-s.a + Math.PI / 2) / TAU * 48 % 48) + 48) % 48, u = s.wheel.sup, j = i | 0; R = u[j] + (u[(j + 1) % 48] - u[j]) * (i - j); wob = Math.max(wob, Math.abs(R - s.reach) / s.reach); } else R *= 1 + bob;
      const g = land.at(hx + (s.leg ? R * 0.1 * Math.sign(this.vx) : 0), hy - 12), pen = R - (g.y - hy); s.gy = g.y; s.k = g.k;
      if (pen > -2 && Math.abs(this.a) < 1.35) { on++; s.on = true; const p = clamp(pen, 0, R * 0.55), f = clamp((k0 * p + c0 * Math.max(-400, vy)) / live, 0, GR * 4 / live); ay -= f; al -= f * rx / r.gyr2; if (s.k === DRUM && vy > 30) this.drum(vy); }
      else s.on = false;
      if (s.wheel) { const roll = s.on ? this.vx / s.reach : clamp(this.v0 / s.reach, 0, 16); s.a += (s.on ? roll : s.spin = (s.spin || roll) + (roll - (s.spin || roll)) * dt * 2) * dt; }
    }
    this.nOn = on;
    /* the outline bumps the ground */
    let hit = 0, e = 0.08 + this.gold * 0.5; const mu = this.rolls ? 0.95 : this.hops ? 0.5 : 0.3;
    for (let it = 0; it < 2; it++) for (const p of r.hull) {
      const rx = p[0] * ca - p[1] * sa, ry = p[0] * sa + p[1] * ca, px = this.x + rx, py = this.y + ry, g = land.at(px, py - 30), pen = py - g.y; if (pen <= 0) continue;
      const m = clamp(g.m, -4, 4), il = 1 / hyp(1, m), nx = m * il, ny = -il, tx = il, ty = m * il, vpx = this.vx - this.va * ry, vpy = this.vy + this.va * rx, vn = vpx * nx + vpy * ny; hit++; if (g.k === DRUM && vpy > 60) { this.drum(vpy); continue; }
      const rn = rx * ny - ry * nx, rt = rx * ty - ry * tx;
      if (vn < 0) { const j = -(1 + (vn < -140 ? e : 0)) * vn / (1 + rn * rn / r.gyr2); this.vx += j * nx; this.vy += j * ny; this.va += j * rn / r.gyr2; const vt = (this.vx - this.va * ry) * tx + (this.vy + this.va * rx) * ty, f = clamp(-vt / (1 + rt * rt / r.gyr2), -mu * j, mu * j); this.vx += f * tx; this.vy += f * ty; this.va += f * rt / r.gyr2; if (it === 0 && vn < -170) this.land_(-vn, px, g.y); }
      const fix = Math.min(pen * il * 0.25, 1.6); this.x += nx * fix * 0.6; this.y += ny * fix;
    }
    const ground = on || hit; if (ground) { if (this.air > 0.16 && on) this.land_(this.vy + 200, this.x, gy); this.air = 0; } else this.air += dt; this.touch = ground ? 1 : Math.max(0, this.touch - dt * 8);

    /* look ahead: walls to climb, gaps to leap */
    const want0 = this.v0 * this.pace * (this.boost > 0 ? 1.45 : 1), under = gy, fx = this.x + this.front; this.climb = 0; let want = want0, CL = 0; // a tall cliff is slow going with nothing to walk up
    let wall = this.wallAt(land, fx, feet, 10); const low = this.stepMax; let over = low; if (wall <= low && ((ground && this.vx < 50) || this.nose > 0)) { const w = this.wallAt(land, this.x, feet, r.right + 12); if (w > (this.nose > 0 ? 6 : low)) { wall = w; over = 5; this.nose = 0.5; } else if (this.nose > 0) { this.nose = 0; this.vx = Math.max(this.vx, 120); } } this.nose = Math.max(0, (this.nose || 0) - dt); // stopped by its nose, or already leaning on it
    if (wall > over && !this.fly) {
      if (ground && this.cool <= 0 && wall < this.hJump + low * 0.8) this.jump(wall - low * 0.4 + 26);
      else if (this.vy > -(CL = Math.max(44, this.climbV * (1 - 0.66 * smooth((wall - 30) / 110)))) * 1.05 && (ground || this.touch > 0 || this.sub > 0.1 || this.vy > -40)) { this.climb = 1; this.vx += (Math.min(6, this.vx) - this.vx) * Math.min(1, dt * 14); ay = (-CL - this.vy) * 12; this.touch = 1; }
      else if (this.vx > 30) this.vx *= 1 - Math.min(1, dt * 10);
    } else if (ground && this.cool <= 0 && !this.hops) {
      const see = this.vx * 0.3 + 12, w2 = this.wallAt(land, fx + see * 0.6, feet, see * 0.4); const gapHere = land.at(fx + 6, feet - 40).y - feet, hole = gapHere > 80 || (land.cloud(fx + 6) === land.cloud(fx + 6) && gapHere > 30);
      if (w2 > low && w2 < this.hJump + low * 0.8) this.jump(w2 - low * 0.4 + 30); else if (hole) this.jump(this.hJump);
    }
    this.cool -= dt;

    /* go */
    const sn = Math.sin(ang), f = ground ? (sn < 0 ? clamp(1 + sn * this.up * 1.25, 0.2, 1) : 1 + sn * this.dn) : 1; want *= f * (1 - 0.5 * wet); const snag = kind === THORN && feet > gy - 50; if (snag) { want *= 0.2 + 0.5 * clamp((this.L - 90) / 130, 0, 1) * (this.legs.length ? 1 : 0); if (this.vx > want) this.vx += (want - this.vx) * Math.min(1, dt * 5); } this.snag = snag; if (cl === cl && feet > cl - 130) { want *= 0.26 + this.gold * 0.8; if (!this.fly && this.vx > want) this.vx += (want - this.vx) * Math.min(1, dt * 2.6); } if (wob) want *= 1 - wob * 0.25; const ice = kind === SNOW ? 0.34 : 1, lean = this.rolls ? 0 : clamp((Math.abs(this.a - ang * 0.6) - 0.3) * 1.2, 0, 0.6); want *= 1 - lean;
    if (this.hops) this.hop(dt, ground, want, on);
    else if (this.rolls) { if (ground && !this.climb) { const w = want / Math.max(8, r.rad); al += clamp((w - this.va) * 14, -110, 110); ax += clamp((want - this.vx) * 3, -260, 900) * ice; if (sn < 0) ax -= sn * GR * 0.66; else if (kind === SNOW) ax += 200 * sn; } else ax += clamp((want - this.vx), 0, 90); }
    else if (on && !this.climb) { const w = this.vWheel > this.vLeg; ax += clamp((want - this.vx) * (w ? 1.5 : 4.2), -700, w ? 420 : 950) * ice * Math.min(1, on / n * 1.8); if (kind === SNOW) ax += GR * 0.16 * sn; }
    else if (hit && !this.climb) ax += clamp((want * 0.3 - this.vx) * 3, -500, 260);
    else if (!ground) ax += clamp((want * 0.95 - this.vx) * 0.8, -40, 160);

    /* keep the right way up */
    if (!this.rolls) { const aim = clamp(ang * (n > 1 ? 0.6 : 0.35), -0.6, 0.6) + (this.climb ? -0.35 : 0); let d = aim - this.a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (ground || this.climb) { const cap = GR * (this.hw + this.hip * Math.min(1, Math.abs(this.a)) * 1.5) / r.gyr2; /* hips below the middle tip a tall thing over, so it pushes back harder */ al += clamp(d * 130, -cap, cap) - this.va * 16; } else al += d * 16 - this.va * 3.2; }
    /* fallen right over: kick, hop, and land on your feet */
    if (!this.rolls && Math.abs(this.a) > 1.15 && hit) { this.fallen += dt; if (this.fallen > 0.5) { this.fallen = 0; this.a = Math.atan2(Math.sin(this.a), Math.cos(this.a)); this.vy = -470; this.va = -this.a / 0.55; this.cool = 0.7; this.say('hop', this.x, gy); } } else this.fallen = Math.max(0, this.fallen - dt);

    /* water */
    if (wet > 0) { const stand = on > 0; ay -= this.g * this.buoy * wet * (stand && this.buoy < 1 ? 0.6 : 1); const d = 1 - Math.min(1, dt * 2.6 * wet); this.vy *= d; this.va *= d; if (!stand) { ax += clamp((this.vSwim - this.vx) * 2.6, -400, 420) * smooth(wet * 4); al += (-0.05 - this.a) * 22; } else this.vx *= 1 - dt * 0.5 * wet; }
    /* clouds throw you back up */
    if (cl === cl && feet > cl + 18 && this.vy > 0) { this.say('puff', this.x, cl, clamp(this.vy / 400, 0.5, 1.5)); this.vy = -clamp(390 + this.gold * 520 - r.mass * 16, 310, 900) * Math.sqrt(this.g / GR); this.vx = Math.max(50, this.vx * (0.25 + this.gold * 0.6)); this.sv -= 5; this.cool = 0.25; if (this.lift > 0.3) this.st = Math.max(this.st, 0.35); }
    /* wings */
    this.wings(dt, land, ground, feet, want0, wet); if (this.fly) ay = this.ayFly;
    else if (this.lift > 0.12 && this.vy > 0 && !ground && !wet) { const vg = 330 / (0.35 + this.lift * 1.7); if (this.vy > vg) ay -= (this.vy - vg) * 9 * Math.min(1, this.lift * 1.6); }
    if (this.red > 0.05 && this.climb === 0) ax += this.red * 60;

    this.vx += ax * dt; this.vy += ay * dt; this.va = clamp(this.va + al * dt, -16, 16); this.vx = clamp(this.vx, -300, 980); this.vy = clamp(this.vy, -950, 1100); this.x += this.vx * dt; this.y += this.vy * dt; this.a += this.va * dt; if (!this.rolls) this.a = Math.atan2(Math.sin(this.a), Math.cos(this.a));
    // never inside the land
    const deep = this.y + Math.min(r.bottom, 30) - land.at(this.x, this.y - 40).y; if (deep > 40 && !this.climb) this.y -= Math.min(deep - 40, 340 * dt);
    this.walk(dt, land, want);
    // no dead ends: anything that stops for long gets a friendly shove
    if (this.vx < 18 && !this.climb) { this.stuck += dt; if (this.stuck > 1.1) { this.stuck = 0; this.vy = -430; this.vx = 190; this.say('hop', this.x, feet); } } else this.stuck = Math.max(0, this.stuck - dt * 2);
  }
  // a wall is ground that goes up steeply; a slope, however high, is not
  wallAt(land, x, feet, w) { let wall = 0, run = 0, p = land.at(x - 10, feet - this.stepMax - 26).y; for (let d = -2; d <= w + 8; d += 8) { const b = land.at(x + d, feet - this.stepMax - 26).y, r = p - b; run = r > 8.5 ? run + r : 0; if (run > 12) wall = Math.max(wall, Math.min(run, feet - b)); p = b; } return wall; }
  jump(h) { h = clamp(h, 18, this.hJump); this.vy = -Math.sqrt(2 * this.g * h) ; this.y -= 2; this.cool = 0.45; this.air = 0.05; this.sv += 4; this.say('jump', this.x, this.feet, h / 120); }
  land_(v, x, y) { if (this.cool > 0.3) return; const f = clamp(v / 520, 0, 1.6); if (f > 0.35) { this.sv -= f * 7; this.say('land', x, y, f); } }
  drum(v) { if (this.cool > 0.2) return; this.vy = -clamp(Math.max(620, Math.abs(v) * 1.02) * (1 + this.gold * 0.25), 0, 860); this.y -= 3; this.cool = 0.3; this.sv -= 7; this.vx = Math.max(this.vx, this.v0 * 0.8); this.say('drum', this.x, this.feet, clamp(v / 500, 0.5, 1.4)); }

  hop(dt, ground, want, on) {
    if (ground && this.cool <= 0 && !this.climb) { this.hopT += dt; this.vx *= 1 - Math.min(1, dt * 7); if (this.hopT < 0.1) this.sv -= dt * 46; if (this.hopT > 0.13) { this.hopT = 0; const h = this.hJump * (0.62 + 0.2 * Math.sin(this.t * 3)); this.vy = -Math.sqrt(2 * this.g * h); this.vx = want * 1.16; this.cool = 0.16; this.y -= 2; this.sv += 9; this.say('hop', this.x, this.feet, 0.8); } }
  }

  /* wings tire, so flying is a series of climbs and long glides */
  wings(dt, land, ground, feet, want, wet) {
    if (this.lift < 0.3) { this.fly = false; return; } const r = this.r;
    if (ground || wet > 0.3) this.st = Math.min(1, this.st + dt / 2.1);
    const h = land.at(this.x + 60, -1e9).y - feet, go = ground && this.st > 0.92 && this.cool <= 0 && this.awake >= 1 && Math.abs(this.a) < 0.9, need = !ground && this.st > 0.12 && (land.cloud(this.x + 40) === land.cloud(this.x + 40) || land.water_(this.x + 40) === land.water_(this.x + 40)) && h < 120 && this.vy > 60;
    if (!this.fly && (go || need || (wet > 0.1 && this.st > 0.6))) { this.fly = true; this.vy = Math.min(this.vy, -250 * Math.min(1.2, this.lift + 0.3)); this.y -= 2; this.cool = 0.3; this.say('flap', this.x, this.y, 1); }
    if (this.fly) { this.st -= dt / (1.3 + 2.3 * Math.min(1.5, this.lift)); const top = 130 + 130 * Math.min(1.4, this.lift), c = Math.cos(this.flap), pow = Math.min(1.5, this.lift * 1.25) * (0.75 + 0.55 * Math.max(0, c)), hold = h > top ? 0.72 : 1; this.ayFly = this.g - GR * pow * hold - this.vy * 1.3; const w = want * 1.05; this.vx += clamp((w - this.vx) * 1.4, -60, 320) * dt; if (this.st <= 0 || (ground && this.cool <= 0)) this.fly = false; }
  }

  /* feet: planted while they carry, swinging while they do not */
  walk(dt, land, want) {
    const ca = Math.cos(this.a), sa = Math.sin(this.a), on = this.nOn > 0, v = this.climb ? 150 : on ? this.vx : this.sub > 0.2 ? 130 : 60, S = Math.max(12, this.L * 0.95), duty = clamp(0.64 - Math.abs(v) / 1500, 0.36, 0.62);
    const rate = clamp(Math.abs(v) * duty / S, 0.25, 6.5); this.gait = (this.gait + rate * dt * Math.sign(v || 1) + 1) % 1;
    for (const s of this.legs) {
      const l = s.leg, hx = this.x + s.x * ca - s.y * sa, hy = this.y + s.x * sa + s.y * ca, restX = (l.chain[NODES - 1][0] - l.chain[0][0]) * 0.55, was = s.ph; s.ph = (this.gait + s.off) % 1; const planted = s.ph < duty && (s.on || this.climb);
      if (!on && !this.climb) { // dangling, or paddling
        const w = this.sub > 0.15 ? 0.75 : this.fly ? 0.18 : 0.32, c = Math.sin(s.ph * TAU) * w, tuck = this.sub > 0.15 ? 0.95 : this.vy < 0 ? 0.86 : 1.0, ang = l.ang + this.a + c + (this.vy < 0 ? 0.35 : -0.12) * (this.sub > 0.1 ? 0 : 1), tx = hx + Math.cos(ang) * l.span * tuck, ty = hy + Math.sin(ang) * l.span * tuck, k = Math.min(1, dt * 16); s.px += (tx - s.px) * k + this.vx * dt * (1 - k); s.py += (ty - s.py) * k + this.vy * dt * (1 - k); s.down = false; s.lx = s.px; s.ly = s.py; continue;
      }
      if (planted) {
        if (!s.down) { s.down = true; s.fx = hx + restX + S * 0.5 * Math.sign(v || 1); const g = land.at(s.fx, hy - 10); s.fy = clamp(g.y - l.drop, hy - l.reach * 0.3, hy + l.reach * 1.35); s.gk = g.k; this.say('step', s.fx, g.y, clamp(l.len / 110, 0.3, 1.5), this.legs.indexOf(s)); }
        if (this.climb) s.fy += 90 * dt; const far = hyp(s.fx - hx, s.fy - hy); if (far > l.total * 1.3) { const q = l.total * 1.3 / far; s.fx = hx + (s.fx - hx) * q; s.fy = hy + (s.fy - hy) * q; }
        const k = Math.min(1, dt * 40); s.px += (s.fx - s.px) * k; s.py += (s.fy - s.py) * k; s.lx = s.px; s.ly = s.py;
      } else {
        if (s.down) { s.down = false; s.lx = s.px; s.ly = s.py; } const t = clamp((s.ph - duty) / (1 - duty), 0, 1), e = smooth(t), nx = hx + restX + S * 0.5 * Math.sign(v || 1), g = land.at(nx, hy - 10).y - l.drop, ny = clamp(g, hy - l.reach * 0.3, hy + l.reach * 1.2), up = Math.sin(t * Math.PI) * Math.min(l.len * 0.3, 54);
        s.px = s.lx + (nx - s.lx) * e; s.py = s.ly + (ny - s.ly) * e - up; }
    }
  }

  /* ---- snakes: a rope that wants to go somewhere ---- */
  wriggle(dt, land) {
    const r = this.r, N = this.N, n = N.length, th = Math.min(r.spine.thick * 0.5, 14), seg = r.spine.len / (n - 1); let on = 0, wet = 0; for (const p of N) { if (p.g) on++; }
    const held = on / n, hd = N[0], g0 = land.at(hd.x, hd.y - 40), snag = g0.k === THORN, want0 = this.v0 * this.pace * (this.boost > 0 ? 1.45 : 1), sn = Math.sin(Math.atan(clamp(land.at(this.x, this.y - 60).m, -2, 2))); let want = want0 * (sn < 0 ? 1 + sn * this.up * 1.2 : 1 + sn * this.dn);
    if (snag) want *= 0.34; const wl0 = land.water_(this.x), swim = wl0 === wl0 && this.y > wl0 - 20; if (swim) want = this.vSwim; this.gait = (this.gait + Math.max(60, this.vx) / (seg * 9) * dt) % 1; this.climb = 0;
    const ahead = land.at(hd.x + 14, hd.y - 30).y, wall = hd.y + th - ahead; let vhx = this.vx + clamp((want - this.vx) * 3.2, -600, 620) * dt * (held > 0.2 || swim ? 1 : 0.12), vhy;
    const reach = held > 0.42 ? 1 : held / 0.42; // enough body on the bank holds the head up over a gap
    if (wall > 26) { vhx = Math.min(vhx, 8); vhy = -this.climbV * 1.5; this.climb = 1; } else { vhy = clamp((hd.y - hd.oy) / dt, -900, 900) + this.g * dt * (1 - 0.97 * reach * (g0.y - hd.y > 30 ? 1 : 0)); if (reach > 0.9 && g0.y - hd.y > 30) vhy *= 1 - dt * 6; }
    const cl = land.cloud(hd.x); if (cl === cl && hd.y > cl + 8 && vhy > 0) { this.say('puff', hd.x, cl, 0.8); vhy = -430; vhx = Math.max(80, vhx * 0.45); }
    const grip = this.climb ? 0.06 : 1; /* the rest of it holds on to the wall */ hd.ox = hd.x; hd.oy = hd.y; hd.x += vhx * dt; hd.y += vhy * dt;
    for (let i = 1; i < n; i++) { const p = N[i], hold = this.climb ? 0.86 : 1, vx = (p.x - p.ox) * (p.g ? 0.94 : 0.998) * hold, vy = (p.y - p.oy) * 0.998 * hold; p.ox = p.x; p.oy = p.y; p.x += vx; p.y += vy + this.g * grip * dt * dt; }
    for (let it = 0; it < 3; it++) { for (let i = 1; i < n; i++) { const a = N[i - 1], b = N[i], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1e-3, q = (d - seg) / d, w = i === 1 ? (this.climb ? 0 : 0.06) : 0.28; a.x += dx * q * w; a.y += dy * q * w; b.x -= dx * q * (1 - w); b.y -= dy * q * (1 - w); } for (let i = 2; i < n; i++) { const a = N[i - 2], b = N[i], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1e-3; if (d < seg * 1.72) { const q = (d - seg * 1.72) / d * 0.25; a.x += dx * q; a.y += dy * q; b.x -= dx * q; b.y -= dy * q; } } }
    let sx = 0, sy = 0; for (let i = 0; i < n; i++) {
      const p = N[i], g = land.at(p.x, p.y - 34), w = land.water_(p.x); p.g = false; if (w === w && p.y > w) { wet++; p.y -= Math.min((p.y - w) * 0.10, 3) * (this.buoy > 1 ? 1 : 0.4); p.g = p.g || i > 2; }
      const d = p.y + th - g.y; if (d > 0) { if (g.k === DRUM && p.y - p.oy > 1.2 && i === 0) { p.y = g.y - th; p.oy = p.y + 620 * dt; this.say('drum', p.x, g.y, 0.7); } else { if (i === 0 && p.y - p.oy > 2.4) { this.say('land', p.x, g.y, 0.4); } p.y -= Math.min(d, i ? 20 : 12); if (p.y - p.oy > 0) p.oy = p.y; p.g = true; } } sx += p.x; sy += p.y;
    }
    const ox = this.x; if (this.sub <= 0 && wet / n > 0.1) this.say('splash', hd.x, wl0 || hd.y, 0.5); this.sub = wet / n; this.x = sx / n; this.y = sy / n; this.vx = clamp((hd.x - hd.ox) / dt, -200, 900); this.vy = (hd.y - hd.oy) / dt; this.nOn = on; this.air = on ? 0 : this.air + dt;
    this.slip = (this.slip || 0) + Math.abs(this.x - ox); if (this.slip > 46) { this.slip = 0; if (on > n * 0.3 && !wet) this.say('step', hd.x, hd.y + th, 0.5, (this.sc = ((this.sc || 0) + 1) % 5)); }
    if (this.vx < 15 && !this.climb) { this.stuck += dt; if (this.stuck > 1) { this.stuck = 0; hd.oy = hd.y + 480 * dt; this.vx = 200; } } else this.stuck = 0;
  }

  /* ---- soft parts: tails, heads, wings, ears ---- */
  springs(dt, land) {
    const r = this.r, acc = clamp((this.vx - (this.pvx || 0)) / dt, -2400, 2400), acy = clamp((this.vy - (this.pvy || 0)) / dt, -5200, 5200); this.pvx = this.vx; this.pvy = this.vy;
    this.sv += (-this.squash * 420 - this.sv * 17) * dt; this.squash = clamp(this.squash + this.sv * dt, -0.34, 0.3);
    const beat = this.fly ? 17 : this.lift > 0.3 && this.air > 0.1 ? 3 : 5; this.flap += dt * beat * clamp(1.2 - r.size / 900, 0.6, 1.15); const g2 = this.gait * TAU;
    r.limbs.forEach((l, i) => {
      if (l.kind === 'leg') return; const s = this.sway[i]; let aim = 0, k = 170, c = 13, push = 1; const dir = Math.cos(l.ang) < 0 ? -1 : 1;
      if (l.kind === 'tail') aim = Math.sin(this.t * (this.sub > 0.2 ? 13 : 7) + i) * (this.sub > 0.2 ? 0.5 : 0.24);
      else if (l.kind === 'head') { aim = Math.sin(g2 * 2 + 0.8) * 0.055 - clamp(this.a, -0.5, 0.5) * 0.35; k = 260; c = 20; }
      else if (l.kind === 'wing') { const c2 = Math.cos(this.flap), p = this.fly ? (l.inner ? 1.05 : 0.85) : this.air > 0.12 ? (this.lift > 0.3 ? 0.12 : 0.6) : 0.07; aim = (this.fly ? -0.1 + c2 * p : Math.sin(this.flap * (this.air > 0.12 && this.lift <= 0.3 ? 3 : 1)) * p - (this.air > 0.12 ? 0.25 : 0)) * -dir; k = this.fly ? 900 : 260; c = this.fly ? 44 : 22; push = 0.3; }
      else if (l.kind === 'arm') aim = Math.sin(g2 + (i % 2) * Math.PI) * 0.55; else { k = 230; c = 11; }
      const len = Math.max(20, l.len), ca = Math.cos(l.ang + this.a), sa = Math.sin(l.ang + this.a), tq = (-acc * -sa * -1 + (acy) * -ca) / len * 0.20 * push; s.v += ((aim - s.p) * k - s.v * c + clamp(tq, -60, 60)) * dt; s.p = clamp(s.p + s.v * dt, -1.5, 1.5); s.w += ((-s.v * 0.085 - s.q) * 190 - s.w * 14) * dt; s.q = clamp(s.q + s.w * dt, -1.1, 1.1);
    });
  }

  /* ---- where every drop of ink is right now ---- */
  pose() {
    const r = this.r, ca = Math.cos(this.a), sa = Math.sin(this.a), sq = this.squash, sx = 1 - sq * 0.75, sy = 1 + sq, lift = this.rolls || this.snake ? 0 : -sq * r.bottom * 0; this.ca = ca; this.sa = sa; this.sx = sx; this.sy = sy;
    const T = (x, y, o, k) => { x *= sx; y = y * sy + lift; o[k] = this.x + x * ca - y * sa; o[k + 1] = this.y + x * sa + y * ca; };
    if (this.snake) { const P = this.P, N = this.N, n = N.length, amp = Math.min(15, r.spine.len * 0.055) * clamp(this.vx / 160, 0.25, 1.1); for (let i = 0; i < n; i++) { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1, w = Math.sin(i * 0.95 - this.gait * TAU) * amp * (i === 0 ? 0.35 : 1), up = this.sub > 0.3 ? w : w - amp * 0.8, sgn = dx < 0 ? -1 : 1; P[i * 4] = N[i].x - dy / d * up * sgn; P[i * 4 + 1] = N[i].y + dx / d * up * sgn; } tangents(P, n); }
    else r.limbs.forEach((l, i) => {
      const P = this.nodes[i], o = [0, 0]; T(l.chain[0][0], l.chain[0][1], o, 0);
      if (l.kind === 'leg') {
        const s = this.legs.find((q) => q.leg === l); let ex = s.px - o[0], ey = s.py - o[1], d = hyp(ex, ey) || 1e-3; const mx = l.total * 1.25; if (d > mx) { ex *= mx / d; ey *= mx / d; d = mx; }
        const ratio = d / l.span, bulge = Math.sqrt(Math.max(0, (l.span * 1.0) ** 2 - d * d)) * 0.42, side = Math.abs(l.bow) > 0.04 ? Math.sign(l.bow) : (l.chain[0][0] > (this.base[0] + this.base[1]) / 2 && this.legs.length > 2 ? 1 : -1), ux = ex / d, uy = ey / d;
        for (let k = 0; k < NODES; k++) { const u = l.uv[k][0], v = l.uv[k][1] * l.span * clamp(1.5 - ratio * 0.5, 0.6, 1.25) + side * bulge * 4 * u * (1 - u) * 0.8; P[k * 4] = o[0] + ux * d * u - uy * v; P[k * 4 + 1] = o[1] + uy * d * u + ux * v; }
      } else {
        const s = this.sway[i]; let px = o[0], py = o[1]; P[0] = px; P[1] = py; for (let k = 1; k < NODES; k++) { const u = k / (NODES - 1), a = this.a + s.p * smooth(u * 2.2) + s.q * u * u, c = Math.cos(a), q = Math.sin(a), dx = l.chain[k][0] - l.chain[k - 1][0], dy = l.chain[k][1] - l.chain[k - 1][1]; px += dx * c - dy * q; py += dx * q + dy * c; P[k * 4] = px; P[k * 4 + 1] = py; }
      }
      tangents(P, NODES);
    });
    const wh = r.wheels.map((w) => { const s = this.sup.find((q) => q.wheel === w), o = [0, 0]; T(w.x, w.y, o, 0); return [o[0], o[1], Math.cos(s.a), Math.sin(s.a), w]; });
    const put = (x, y, b, o, k) => {
      if (b.l <= -2) { const w = wh[-2 - b.l], dx = x - w[4].x, dy = y - w[4].y; o[k] = w[0] + dx * w[2] - dy * w[3]; o[k + 1] = w[1] + dx * w[3] + dy * w[2]; return; }
      if (b.l < 0) return T(x, y, o, k);
      const P = this.snake ? this.P : this.nodes[b.l], n = this.snake ? this.N.length : NODES, f = (this.snake ? b.s : b.s) * (n - 1), i = Math.min(n - 2, f | 0), t = f - i, q = i * 4, tx = P[q + 2] + (P[q + 6] - P[q + 2]) * t, ty = P[q + 3] + (P[q + 7] - P[q + 3]) * t, d = hyp(tx, ty) || 1; const X = P[q] + (P[q + 4] - P[q]) * t + (tx * b.a - ty * b.n) / d, Y = P[q + 1] + (P[q + 5] - P[q + 1]) * t + (ty * b.a + tx * b.n) / d;
      if (b.w >= 1) { o[k] = X; o[k + 1] = Y; } else { T(x, y, o, k); o[k] += (X - o[k]) * b.w; o[k + 1] += (Y - o[k + 1]) * b.w; }
    };
    r.strokes.forEach((s, i) => { const o = this.out[i]; for (let k = 0; k < s.p.length; k++) put(s.p[k][0], s.p[k][1], s.b[k], o, k * 2); });
    for (let k = 0; k < r.verts.length; k++) { const v = r.verts[k]; put(v.x, v.y, v.b, this.vout, k * 2); }
    const e = [0, 0]; put(r.eye.x, r.eye.y, r.eyeB, e, 0); this.eye.x = e[0]; this.eye.y = e[1]; return this;
  }
}
function tangents(P, n) { for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 4, b = Math.min(n - 1, i + 1) * 4, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], d = hyp(dx, dy) || 1; P[i * 4 + 2] = dx / d; P[i * 4 + 3] = dy / d; } }
