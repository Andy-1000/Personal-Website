// Something to try, one thing at a time, for ever. What it asks for depends on where you
// are, how many you are and what is going on.
import { places } from './land.js';
const rr = (a, b) => a + (b - a) * Math.random(), ri = (a, b) => Math.floor(rr(a, b + 1)), PLACE = ['the farmland', 'the forest', 'the city', 'the canyon', 'the sea', 'the mountains', 'the wetland'], STEPS = [5, 10, 15, 25, 40, 60, 80, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 1e9];
// how a thing is told: what happened, how many times, what to call it, when it can be asked
const LIST = [
  { e: 'midge', n: () => ri(5, 9), text: (n) => `Catch ${n} clouds of midges`, dark: (n) => `Catch ${n} clouds of fireflies`, w: () => 2.4 },
  { e: 'join', n: (c) => Math.min(60, Math.round(3 + c.n * 0.14)), text: (n) => `Win over ${n} birds`, w: () => 2 },
  { e: 'reach', n: (c) => STEPS.find((s) => s > c.n * 1.12), text: (n) => `Reach ${n.toLocaleString('en-US')} birds`, w: (c) => (c.n < 5 ? 40 : 1.2), set: 1 },
  { e: 'kind', n: () => 1, text: (n, c, a) => `Find ${c.named[a.k]}`, w: (c) => (c.local().length ? 2.6 : 0), pick: (c) => ({ k: c.local()[Math.floor(Math.random() * c.local().length)] }) },
  { e: 'skim', n: () => 4, text: () => 'Skim the water for 4 seconds', w: (c) => (c.water ? 2 : 0), secs: 1 },
  { e: 'low', n: () => 6, text: () => 'Fly just above the ground', w: (c) => (c.water || c.w[2] > 0.3 || c.w[1] > 0.5 || c.w[5] > 0.5 ? 0 : 1.2), secs: 1 },
  { e: 'arch', n: () => 1, text: () => 'Fly through an arch', w: (c) => (c.arch ? 3 : 0) },
  { e: 'bridge', n: () => 1, text: () => 'Fly under a bridge', w: (c) => (c.w[2] > 0.6 ? 1.6 : 0) },
  { e: 'tree', n: () => 12, text: (n) => `Brush past ${n} trees`, w: (c) => (c.w[1] > 0.5 ? 2 : 0) },
  { e: 'plunge', n: () => 1, text: () => 'Climb high, then dive to the ground', w: () => 1.4 },
  { e: 'escape', n: () => 1, text: () => 'Escape a falcon', w: (c) => (c.n > 14 && !c.night ? 1.3 : 0) },
  { e: 'beat', n: () => 1, text: () => 'Drive off a falcon', w: (c) => (c.n > 20 && !c.night && c.done > 4 ? 1.2 : 0) },
  { e: 'blades', n: () => 1, text: () => 'Fly through a wind turbine', w: (c) => (c.turbine ? 3 : 0) },
  { e: 'land', n: () => 1, text: (n, c, a) => `Reach ${PLACE[a.k]}`, w: (c) => (c.done > 1 ? 1.2 : 0), pick: (c) => somewhere(c), go: 1 },
];
// the nearest of another kind of country
function somewhere(c) { const L = c.L, near = {}; for (let d = 500; d < 2400; d += 230) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, x = L.x + Math.cos(a) * d, z = L.z + Math.sin(a) * d, w = places(x, z); for (let k = 0; k < 7; k++) if (w[k] > 0.93 && k !== c.land && !near[k]) near[k] = { k, x, z }; } const v = Object.values(near), fresh = v.filter((q) => !c.seen.has(q.k)); return (fresh.length ? fresh : v)[Math.floor(Math.random() * (fresh.length || v.length))] || null; }
export class Aims {
  constructor() { this.now = this.aside = null; this.wait = 7; this.last = []; this.done = 0; this.on = () => {}; }
  clear() { this.now = this.aside = null; this.wait = 7; this.last.length = 0; this.done = 0; this.on('none'); }
  // something great has begun: that is the thing to do
  offer(e, n, text, extra = {}) { const a = this.now; if (a && a.ev) return; if (a && !a.won) this.aside = a; this.now = { e, goal: n, n: 0, text, t: 0, ev: true, ...extra }; this.on('new', this.now); }
  over(e) { if (this.now && this.now.ev && this.now.e === e) { this.now = null; this.wait = this.aside ? 6 : rr(16, 26); this.on('none'); } }
  tell(e, v = 1, arg) { const s = this.aside; if (s && s.e === e && !s.secs && (s.k === undefined || s.k === arg)) s.n = s.set ? Math.max(s.n, v) : s.n + v; const a = this.now; if (!a || a.e !== e || a.won || (a.k !== undefined && a.k !== arg)) return; if (a.set) a.n = Math.max(a.n, v); else a.n += v; a.t = Math.min(a.t, 30); if (a.n >= a.goal - 1e-6) { a.won = true; this.done++; this.wait = rr(18, 28); this.on('won', a); } else this.on('more', a); }
  update(dt, c) {
    const a = this.now; if (a && !a.won) { a.t += dt; if (a.secs && a.n > 0 && !(c.held === a.e)) { a.n = Math.max(0, a.n - dt * 2); this.on('more', a); } if (!a.ev && a.t > (a.go ? 110 : 60)) { this.now = null; this.wait = rr(16, 26); this.on('none'); } return; }
    this.wait -= dt; if (this.wait > 0) return; const s0 = this.aside; if (s0) { this.aside = null; this.now = s0; s0.t = Math.min(s0.t, 35); this.on('new', s0); if (s0.n >= s0.goal - 1e-6) { s0.won = true; this.done++; this.wait = rr(18, 28); this.on('won', s0); } return; } c.done = this.done; const L = LIST.filter((q) => !this.last.includes(q.e)).map((q) => [q, q.w(c)]).filter((q) => q[1] > 0); let s = 0; for (const q of L) s += q[1]; if (!s) { this.last.shift(); this.wait = 1; return; } let r = Math.random() * s, q = L[0][0]; for (const [k, w] of L) if ((r -= w) <= 0) { q = k; break; }
    const x = q.pick ? q.pick(c) : {}; if (!x) { this.wait = 0.5; this.last.push(q.e); return; } const n = q.n(c), t = (c.night && q.dark ? q.dark : q.text)(n, c, x); this.last.push(q.e); if (this.last.length > 5) this.last.shift(); this.now = { e: q.e, goal: n, n: q.set ? c.n : 0, from: q.set ? c.n : 0, text: t, t: 0, set: q.set, secs: q.secs, go: q.go, ...x }; this.on('new', this.now);
  }
}
