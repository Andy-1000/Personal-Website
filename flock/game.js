// Flock. Start alone, fly anywhere, win over the birds you meet.
import { T, U, SUN } from './kit.js';
import { land, places, at, ih, river } from './land.js';
import { Ground, Jobs } from './ground.js';
import { Sky } from './sky.js';
import { Flora } from './flora.js';
import { Town } from './town.js';
import { Aviary, readied } from './birds.js';
import { Flock, KINDS, SP, K, OF, put } from './flight.js';
import { Life, NAMED, ONE, WHERE, LONE, YEAR, SEASONS, about } from './life.js';
import { Fx } from './fx.js';
import { Fauna } from './fauna.js';
import { Wind } from './wind.js';
import { Aims } from './aims.js';
import { Wonders } from './wonders.js';
import { Sound } from './audio.js';
import { Album } from './album.js';

const $ = (id) => document.getElementById(id), root = document.documentElement, view = $('view'), PI = Math.PI;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = (r, dt) => 1 - Math.exp(-r * dt), rnd = (a, b) => a + (b - a) * Math.random(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, small = touch || Math.min(innerWidth, innerHeight) < 600;
const store = { get: (k) => { try { return +localStorage.getItem('flock-' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('flock-' + k, v); } catch {} } };

/* ---------- the stage */
let renderer; try { renderer = new T.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }); } catch { root.classList.add('nogl'); throw new Error('no WebGL'); }
renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, 0.25, 6000), sky = new Sky(scene); let ground, flora, town;
const jobs = new Jobs({ tile: (d) => ground.take(d), cell: (d) => flora.cell(d), turf: (d) => flora.patch(d) }, small ? 2 : 3);
ground = new Ground(scene, renderer, jobs, { reach: small ? 2400 : 3400 }); flora = new Flora(scene, renderer, jobs, small ? { reach: 760, mid: 44, far: 120, turf: 50, px: 256 } : {}); town = new Town(scene);
const av = new Aviary(scene), flock = new Flock(small ? 1100 : 2600), life = new Life(small ? 1300 : 2300), fx = new Fx(scene), fauna = new Fauna(scene, { few: small }), wind = new Wind(scene), sound = new Sound(), aims = new Aims(), album = new Album(renderer); album.calm = calm;
let gates = []; const cellAt = new Map(), ck = (i, j) => (i + 40000) * 80001 + j; let fresh = false;
flora.onCell = (c) => { town.solid(c); cellAt.set(ck(c.i, c.j), c); c.gate = []; for (let i = 0; i < c.gates.length; i += 5) c.gate.push({ x: c.gates[i], y: c.gates[i + 1], z: c.gates[i + 2], r: c.gates[i + 3], a: c.gates[i + 4], was: 0 }); fresh = true; };
flora.offCell = (c) => { cellAt.delete(ck(c.i, c.j)); fresh = true; };

const G = (window.G_ = { state: 'title', paused: false, hold: false, sx: 0, sy: 0, mx: 0, my: 0, t: 0, combo: 0, comboT: 0, kinds: store.get('kinds'), best: store.get('top'), peak: 0, flown: 0, land: 0, flock, manual: false, fov: 62, back: 9, skim: 0, landT: 0, shake: 0, slow: 1, flow: 0, flowT: 0, hi: -99, f: 0, odd: false, quiet: 0, lull: 20, told: new Set(), known: 1, shown: [], season: -1 });
const L = flock.lead, P = new T.Vector3(), Q = new T.Vector3(), camP = new T.Vector3(), camL = new T.Vector3();

/* ---------- solid things */
let last = null, lk = NaN;
function boxesAt(x, z) { const i = Math.floor(x / 128), j = Math.floor(z / 128), k = ck(i, j); if (k !== lk) { lk = k; last = cellAt.get(k) || null; } if (!last || !last.solid || !last.solid.size) return null; return last.solid.get((Math.floor((z - last.z) / 16) + 8) * 32 + Math.floor((x - last.x) / 16) + 8) || null; }
// slide a bird out of a wall by the nearest way
function wall(b, i) { const x = b.x[i], z = b.z[i], q = boxesAt(x, z); if (!q) return; const y = b.y[i]; for (const o of q) { if (y > o[1] + o[4] + 0.6 || y < o[1] - 0.8) continue; const dx = x - o[0], dz = z - o[2], u = dx * o[6] - dz * o[7], v = dx * o[7] + dz * o[6], a = o[3] + 0.7 - Math.abs(u), c = o[5] + 0.7 - Math.abs(v); if (a < 0 || c < 0) continue; const up = o[1] + o[4] + 0.6 - y; if (up < Math.min(a, c) && up < 3) { b.y[i] += up; if (b.vy[i] < 0) b.vy[i] = 1; } else if (o[8] && y < o[1] + 0.5) { b.y[i] = o[1] - 0.8; if (b.vy[i] > 0) b.vy[i] = -1; } else { let nx, nz; if (a < c) { const s = Math.sign(u) || 1; nx = s * o[6]; nz = -s * o[7]; b.x[i] += nx * a; b.z[i] += nz * a; } else { const s = Math.sign(v) || 1; nx = s * o[7]; nz = s * o[6]; b.x[i] += nx * c; b.z[i] += nz * c; } const d = b.vx[i] * nx + b.vz[i] * nz; if (d < 0) { b.vx[i] -= nx * d * 1.3; b.vz[i] -= nz * d * 1.3; } } return; } }
const inside = (x, y, z, m) => { const q = boxesAt(x, z); if (q) for (const o of q) { if (y > o[1] + o[4] + m || y < o[1] - m) continue; const dx = x - o[0], dz = z - o[2]; if (Math.abs(dx * o[6] - dz * o[7]) < o[3] + m && Math.abs(dx * o[7] + dz * o[6]) < o[5] + m) return o; } return null; };

/* ---------- words on the screen */
const queue = []; let qT = 0; function big(html, cls = 'big', ms = 2300) { if (queue.length < 4) queue.push([html, cls, ms]); }
function say(html, cls = '', ms = 1100) { const d = document.createElement('div'); d.className = 'say ink ' + cls; d.innerHTML = html; $('says').append(d); setTimeout(() => d.remove(), ms); return d; }
let hintT = 0; function hint(text, s = 4) { $('hint').textContent = text; $('hint').classList.add('on'); hintT = s; }
const nice = (n) => Math.round(n).toLocaleString('en-US');
const STEPS = [5, 10, 25, 50, 100, 250, 500, 1000, 2000, 3500, 5000, 7500, 10000, 15000, 20000];
// praise without words: a chime, a shiver through the flock and a push of speed
const pulse = (id, k) => { const e = $(id); e.classList.remove(k); void e.offsetWidth; e.classList.add(k); };
const cheer = (v, note) => { L.v = Math.min(68, L.v + 4 + v * 26); sound.sfx('clean', note); flock.ripple(flock.cx, flock.cy, flock.cz, 0.5); };

/* ---------- what happens */
let run = 0, runT = 0, runEl = null;
life.on = (e, a, g, x, y, z) => {
  if (e === 'join') { G.combo++; G.comboT = 1.6; run++; runT = 0.9; sound.sfx('join', G.combo); bump(0.07); aims.tell('join'); aims.tell('kind', 1, a); if (g) { if (g.tag) aims.tell(g.tag); if (g.wet && wonders.big?.e === 'storm') aims.tell('storm'); } G.known |= 1 << a; const fresh = !(G.kinds >> a & 1); if (fresh || G.t - (G.sang || -9) > 1.8) { G.sang = G.t; sound.bird(KINDS[a], fresh ? 1 : 0.55, rnd(-0.4, 0.4), 10); }   // it says so itself
    if (fresh) { G.kinds |= 1 << a; $('kinds').textContent = bits(G.kinds & ALL); pulse('score', 'pop'); flock.tally(); } if (g?.rare) { bump(2); cheer(0.24, 5); life.thank(flock, Math.round(Math.min(90, 7 + flock.count * 0.08))); } if (fresh || g?.rare) { big(cap(fresh && !g?.rare ? NAMED[a] : ONE[a]) + (g?.rare ? '<small>far from home</small>' : GIFT[a] ? `<small>${GIFT[a]}</small>` : ''), 'big kind', 2300); sound.sfx('new'); } }
  else if (e === 'plunge') { const k = cl(1 - g.d / 260, 0, 1); for (let i = 0; i < 9; i++) fx.put(0, x + rnd(-0.3, 0.3), 0.15, z + rnd(-0.3, 0.3), rnd(-1.6, 1.6), rnd(3, 8.5), rnd(-1.6, 1.6), rnd(0.5, 1.0), rnd(0.14, 0.34), 0.7); fx.put(1, x, 0.07, z, 0, 0, 0, 2.2, 2.6, 0.42); if (k > 0.3) sound.sfx('plop', k, side(g)); }
  else if (e === 'stolen') { G.down = 0.5; sound.sfx('lost'); }
  else if (e === 'hawk') { if (!G.told.has('hawk')) { G.told.add('hawk'); hint(touch ? 'Hold Dive when the falcon attacks' : 'Hold the mouse button or Space when the falcon attacks', 6.5); } }
  else if (e === 'cry') sound.sfx('cry', side(a)); else if (e === 'stoop') { sound.sfx('stoop'); G.warn = 1.6; }
  else if (e === 'missed') { cheer(0.22, 4); bump(1.2); aims.tell('escape'); flock.ripple(a.x, a.y, a.z, 1); if (!G.told.has('weak')) G.weak = a; }
  else if (e === 'driven') { sound.sfx('caw'); setTimeout(() => sound.sfx('caw'), 260); bump(0.6); aims.tell('escape'); }
  else if (e === 'beaten') { for (let i = 0; i < 22; i++) fx.put(5, a.x + rnd(-1, 1), a.y + rnd(-1, 1), a.z + rnd(-1, 1), L.vx * 0.6 + rnd(-7, 7), rnd(-1, 6), L.vz * 0.6 + rnd(-7, 7), rnd(2, 4), rnd(0.14, 0.26), 0.95, 0.42, 0.38, 0.34); sound.sfx('cry'); sound.sfx('bonk'); sound.sfx('fanfare'); cheer(0.3, 5); bump(2); aims.tell('beat'); life.thank(flock, Math.round(Math.min(60, 3 + flock.count * 0.05))); G.shake = 0.25; }
  else if (e === 'eagle') { sound.sfx('deep'); aims.offer('eagle', 1, 'Shake off the eagle'); if (!G.told.has('eagle')) { G.told.add('eagle'); hint('The eagle is fast. Turn hard or fly low', 6); } }
  else if (e === 'scream') { sound.sfx('scream'); G.warn = 2.2; }
  else if (e === 'grab') { const n = lose(Math.max(2, Math.min(60, flock.n * rnd(0.05, 0.08))), a.x, a.y, a.z); if (n) { for (let i = 0; i < 12; i++) fx.put(5, a.x + rnd(-1, 1), a.y + rnd(-1, 1), a.z + rnd(-1, 1), a.vx * 0.3 + rnd(-5, 5), rnd(-1, 5), a.vz * 0.3 + rnd(-5, 5), rnd(2, 4), rnd(0.12, 0.22), 0.95, 0.26, 0.24, 0.24); sound.sfx('bonk'); sound.sfx('scream'); G.shake = 0.4; G.warn = 1.4; } }
  else if (e === 'shaken') { cheer(0.3, 5); bump(2); aims.tell('eagle'); life.thank(flock, Math.round(Math.min(60, 3 + flock.count * 0.05))); } else if (e === 'left') aims.over('eagle');
  else if (e === 'struck') { const n = lose(Math.max(2, Math.min(70, flock.n * rnd(0.12, 0.18))), a.x, a.y, a.z); if (n) { for (let i = 0; i < 16; i++) fx.put(5, a.x + rnd(-1, 1), a.y + rnd(-1, 1), a.z + rnd(-1, 1), a.vx * 0.2 + rnd(-5, 5), rnd(-1, 5), a.vz * 0.2 + rnd(-5, 5), rnd(2, 4), rnd(0.12, 0.22), 0.95, 0.26, 0.24, 0.24); sound.sfx('bonk'); G.shake = 0.5; } }
};
fauna.on = (e) => { if (e === 'dolphins') cheer(0.12, 3); };
// the nearest few are scattered; fly back for them if you are quick
function lose(n, x, y, z) { n = Math.min(flock.n, Math.max(1, Math.round(n * (1 - 0.4 * flock.gift[K.swan])))); G.flow *= 0.5; if (n < 1) return 0; const dg = flock.gift[K.dove], away = life.splinter(flock, Array.from({ length: flock.n }, (_, i) => [(flock.x[i] - x) ** 2 + (flock.y[i] - y) ** 2 + (flock.z[i] - z) ** 2, i]).sort((p, q) => p[0] - q[0]).slice(0, n).map((q) => q[1]), x, y, z); if (dg > 0.2) away.called = 3 + 9 * dg; say(`\u2212${n}`, 'minus'); G.down = 0.8; return n; }
flock.onBloom = (k) => { sound.sfx('spread'); if (!calm) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; fx.put(4, L.x + Math.cos(a) * 3 * Math.cos(L.yaw), L.y + Math.sin(a) * 3, L.z - Math.cos(a) * 3 * Math.sin(L.yaw), L.vx * 0.9 + Math.cos(a) * 14 * Math.cos(L.yaw), L.vy + Math.sin(a) * 14, L.vz * 0.9 - Math.cos(a) * 14 * Math.sin(L.yaw), 0.5, 0.02, 0.22 * k, Math.cos(a) * Math.cos(L.yaw), Math.sin(a), -Math.cos(a) * Math.sin(L.yaw), 1.2); } };
// what each kind brings to the flock. the more of them, the more of it
const GIFT = []; { const g = { starling: 'your own kind', swallow: 'quicker turns', dove: 'lost birds come back', beeeater: 'streaks build faster', gull: 'faster over water', goose: 'faster cruising', flamingo: 'birds trust you sooner', crane: 'easier climbing', crow: 'chase falcons away', puffin: 'skimming builds streaks', swan: 'fewer birds lost', parakeet: 'streaks last longer', kingfisher: 'faster dives', owl: 'spot birds from further off', swift: 'hold your speed for longer', lapwing: 'more warning of falcons', gannet: 'dives win birds sooner', goldfinch: 'wild birds are less shy', stork: 'wild birds tire sooner', chough: 'tighter turns at speed', galah: 'big dives build streaks', cockatoo: 'birds remember you longer', blackcockatoo: 'brushing trees builds streaks', lorikeet: 'quicker back up to speed', budgerigar: 'wild flocks are bigger', kookaburra: 'rivals take fewer birds', magpie: 'eagles give up sooner', fairywren: 'falcons come less often', pelican: 'rising air lifts you faster', albatross: 'storms scatter fewer birds' }; for (const k in g) GIFT[K[k]] = g[k]; }
const ALL = (1 << OF) - 1;
// a streak: keep things happening and wild birds make up their minds sooner
function bump(v) { G.flow = Math.min(5.99, G.flow + v * 0.5 * (1 + 0.4 * flock.gift[K.beeeater])); G.flowT = 7 * (1 + 0.6 * flock.gift[K.parakeet]); }
function hurt(n, x, y, z) { n = lose(n, x, y, z); if (n) { sound.sfx('bonk'); G.shake = 0.45; for (let i = 0; i < 12; i++) fx.put(5, x + rnd(-1, 1), y + rnd(-1, 1), z + rnd(-1, 1), L.vx * 0.3 + rnd(-5, 5), rnd(-1, 5), L.vz * 0.3 + rnd(-5, 5), rnd(2, 4), rnd(0.12, 0.22), 0.95, 0.26, 0.24, 0.24); } return n; }
const bits = (n) => { let c = 0; for (; n; n >>= 1) c += n & 1; return c; }, cap = (s) => s[0].toUpperCase() + s.slice(1);
// now and then one is startled up out of the leaves or the grass, and away with you
function flush(x, y, z, k) { if (!(!flock.full || flock.make()) || flock.add(k, x, y, z, L.vx * 0.35 + rnd(-5, 5), rnd(5, 12), L.vz * 0.35 + rnd(-5, 5)) < 0) flock.extra++; life.on('join', k, null, x, y, z); }
const HIDE = [[0, 2], [0, 0], [2, 2], [3, 3], [4, 4], [0, 0], [0, 6]];

/* ---------- flying */
function fly(dt) {
  const q = flock.q, big = Math.min(1, flock.count / 2200); G.sx += (G.mx - G.sx) * ease(9, dt); G.sy += (G.my - G.sy) * ease(7, dt);
  const gf = flock.gift, most = lerp(1.32, 0.86, q) * (1 + 0.22 * gf[K.swallow]) * (1 - 0.22 * big) * cl(34 / L.v, 0.62 + 0.26 * gf[K.chough], 1.25); L.yr = (L.yr || 0) + (-G.sx * most - (L.yr || 0)) * ease(5.5, dt); L.yaw += L.yr * dt;
  let want = G.sy * (G.sy > 0 ? 0.88 : 1.12); if (touch) want = lerp(want, Math.min(want, -0.72), q * (1 - Math.max(0, G.sy)));   // the button is a dive: down she goes, unless you are pulling up
  const cv = Math.cos(L.yaw), sv = Math.sin(L.yaw);
  // read the ground ahead and lift over it
  let g0 = Math.max(0, land(L.x, L.z)), need = -9; G.g0 = g0; for (const t of [0.28, 0.6, 1.0, 1.5]) { const d = L.v * t * 0.9, g = Math.max(0, land(L.x - sv * d, L.z - cv * d)) + 1.5; need = Math.max(need, Math.atan2(g - L.y, d)); } if (want < need) want = need; const soft = L.y - 235 - g0 * 0.4; if (soft > 0) want = Math.min(want, 0.5 - soft * 0.02);
  L.pitch += (want - L.pitch) * ease(want === need ? 9 : 3.6, dt); L.roll += (cl(-L.yr * L.v / 21, -1.2, 1.2) - L.roll) * ease(6, dt);
  const cruise = lerp(26, 41, q) + 3.2 * gf[K.goose] + Math.floor(G.flow) * 0.5 + (L.y < 14 && land(L.x, L.z) < 0 ? 5 * gf[K.gull] : 0), sp = Math.sin(L.pitch); L.v += ((cruise - L.v) * (L.v > cruise ? 0.42 * (1 - 0.42 * gf[K.swift]) : 1.1 * (1 + 0.6 * gf[K.lorikeet])) - sp * (sp > 0 ? 11 * (1 - 0.6 * gf[K.crane]) : 25 * (1 + 0.4 * gf[K.kingfisher]))) * dt; L.v = cl(L.v, 15, 78 + 10 * gf[K.kingfisher]); const cp = Math.cos(L.pitch); L.vx = -sv * cp * L.v; L.vy = sp * L.v; L.vz = -cv * cp * L.v; L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt; if (L.y < g0 + 1.0) L.y = g0 + 1.0; G.flown += L.v * dt;
  // walls: turn along them, never stop
  for (const t of [0.55, 0.3, 0.1]) { const o = inside(L.x + L.vx * t, L.y + L.vy * t, L.z + L.vz * t, 2.2); if (o) { const dx = L.x - o[0], dz = L.z - o[2], a = Math.atan2(-dx, -dz), side = Math.sign(wrap(L.yaw - Math.atan2(o[0] - L.x, o[2] - L.z) - PI)) || 1; L.yaw += side * dt * (2.6 - t * 2.2); void a; break; } }
  for (const b of fauna.balloons) { const dx = L.x - b.x, dy = (L.y - b.y) * 0.8, dz = L.z - b.z, d = Math.hypot(dx, dy, dz), r = b.r + 1.5; if (d < r) { L.x += dx / d * (r - d); L.y += dy / d * (r - d); L.z += dz / d * (r - d); } }
  { const o = inside(L.x, L.y, L.z, 1.2); if (o) { const f = { x: [L.x], y: [L.y], z: [L.z], vx: [L.vx], vy: [L.vy], vz: [L.vz] }; wall(f, 0); L.x = f.x[0]; L.y = f.y[0]; L.z = f.z[0]; if (!G.bonk || G.t - G.bonk > 0.8) { G.bonk = G.t; if (L.v > 24) { sound.sfx('bonk'); flock.ripple(L.x, L.y, L.z, 1.2); G.shake = 0.25; if (flock.count > 5) lose(1 + flock.n * 0.03, L.x, L.y, L.z); } } L.v *= 1 - dt * 1.4; } }
  gusts(dt); thrills(dt, g0);
}
// rivers of wind: one ahead now and then, never while the sky is already full
function gusts(dt) {
  if (!wind.on && wind.wait < 0 && G.quiet > 8) { if (wind.lay(L)) { const o = [[K.starling], [K.starling], [K.dove, K.lorikeet], [K.beeeater, K.budgerigar], [K.gull], [K.chough], [K.starling]][G.land], k = o[Math.random() * o.length | 0]; life.ride(wind, about(KINDS[k]) ? k : K.starling); } else wind.wait = 5; }
  const e = wind.update(dt, L, G); if (e === 'in') { sound.sfx('land'); G.gust = 0; } else if (e === 'end') { if (wind.rode > 420) { cheer(0.2, 5); bump(1); sound.sfx('mile'); flock.bloom = 0.8; } }
  if (wind.riding) { const g = G.gust; G.gust += dt; if (Math.floor(G.gust * 1.5) !== Math.floor(g * 1.5)) sound.sfx('skim', Math.floor(G.gust * 1.5) % 15 + 1); if (!calm && Math.random() < dt * 20) { const q = wind.P, i = Math.min(238, wind.i + 6 + (Math.random() * 9 | 0)) * 3; fx.put(Math.random() < 0.3 ? 5 : 2, q[i] + rnd(-7, 7), q[i + 1] + rnd(-4, 4), q[i + 2] + rnd(-7, 7), L.vx * 0.7, L.vy * 0.7, L.vz * 0.7, rnd(1.2, 2.2), rnd(0.07, 0.14), 0.9, 0.34, 0.30, 0.10); } }
}
// close to the ground, close to the trees, through the gaps, straight down
function thrills(dt, g0) {
  const clear = L.y - g0, over = land(L.x, L.z) < 0 ? 1 : 0, low = clear < 5.2 && L.v > 20; G.low = low; G.doing = low ? (over ? 'skim' : 'low') : ''; if (clear > 70) G.hi = G.t; else if (clear < 13 && G.t - G.hi < 5.5) { G.hi = -99; aims.tell('plunge'); bump(0.8 * (1 + 1.2 * flock.gift[K.galah])); } if (low) { aims.tell(G.doing, dt); if (over && G.skim > 0.6) bump(dt * 0.4 * flock.gift[K.puffin]); G.skim += dt; if (G.skim > 1.2 && Math.floor(G.skim * 1.6) !== Math.floor((G.skim - dt) * 1.6)) { sound.sfx('skim', Math.floor(G.skim * 1.6) % 15 + 1); if (Math.random() < 0.012) { const d = rnd(12, 20), s = rnd(-7, 7), x = L.x + L.vx / L.v * d + s * Math.cos(L.yaw), z = L.z + L.vz / L.v * d - s * Math.sin(L.yaw); flush(x, Math.max(0, land(x, z)) + 0.5, z, HIDE[G.land][+(Math.random() < 0.25)]); } } if (!calm) { const r = Math.random; if (over && r() < dt * 80) { const s = flock.wide * (r() - 0.5) * 1.6; fx.put(0, L.x + s * Math.cos(L.yaw) + rnd(-1, 1), 0.15, L.z - s * Math.sin(L.yaw) + rnd(-1, 1), L.vx * 0.35 + rnd(-2, 2), rnd(2, 6) * (1.2 - clear / 6), L.vz * 0.35 + rnd(-2, 2), rnd(0.5, 1.0), rnd(0.15, 0.4), 0.5); } if (over && r() < dt * 14) fx.put(1, L.x + rnd(-2, 2), 0.06, L.z + rnd(-2, 2), 0, 0, 0, rnd(1.6, 2.6), rnd(1.4, 2.8), 0.42); if (!over && r() < dt * 34) { const w = at.w, s = w[3] + w[4] > 0.5; s ? fx.put(3, L.x + rnd(-3, 3), g0 + 0.3, L.z + rnd(-3, 3), L.vx * 0.2, rnd(0.5, 2), L.vz * 0.2, rnd(0.8, 1.6), rnd(0.4, 0.9), 0.22, 0.8, 0.6, 0.42) : fx.put(2, L.x + rnd(-3, 3), g0 + 0.3, L.z + rnd(-3, 3), L.vx * 0.25 + rnd(-2, 2), rnd(1, 4), L.vz * 0.25 + rnd(-2, 2), rnd(1.2, 2.4), rnd(0.04, 0.075), 0.9, 0.24, 0.28, 0.08); } } } else G.skim = 0;
  if (L.v > 50) { G.dive = (G.dive || 0) + dt; } else { if (G.dive > 1.1 && clear < 26 && !wind.riding) cheer(0.08, 3); G.dive = 0; }
  const c = cellAt.get(ck(Math.floor(L.x / 128), Math.floor(L.z / 128))); if (!c) return;
  // brushing past trees
  if (clear < 17) { const t = c.trees; let hit = 0; for (let i = 0; i < t.length; i += 8) { if (t[i + 5] > 8) continue; const dx = t[i] + c.x - L.x, dz = t[i + 2] + c.z - L.z, d = dx * dx + dz * dz; if (d < 20 && L.y < t[i + 1] + 11 * t[i + 3] && t[i + 7] !== run0) { t[i + 7] = run0; hit++; if (!calm) for (let k = 0; k < 7; k++) fx.put(2, t[i] + c.x + rnd(-1.5, 1.5), L.y + rnd(-1.5, 1.5), t[i + 2] + c.z + rnd(-1.5, 1.5), L.vx * 0.25 + rnd(-3, 3), rnd(-1, 3), L.vz * 0.25 + rnd(-3, 3), rnd(1.5, 3), rnd(0.045, 0.085), 0.95, 0.15 + t[i + 6] * 0.22, 0.26, 0.06); } } if (hit) { sound.sfx('leaves'); aims.tell('tree', hit); bump(0.05 * hit * (1 + 1.4 * flock.gift[K.blackcockatoo])); if (Math.random() < 0.010) { const d = 9; flush(L.x + L.vx / L.v * d + rnd(-4, 4), L.y - 1, L.z + L.vz / L.v * d + rnd(-4, 4), HIDE[G.land][0]); } G.weave = (G.weave || 0) + hit; G.weaveT = 1.4; if (G.weave === 8) cheer(0.08, 4); } } G.weaveT = (G.weaveT || 0) - dt; if (G.weaveT < 0) G.weave = 0;
  // under an arch
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const e = cellAt.get(ck(c.i + i, c.j + j)); if (e) for (const g of e.gate) { const dx = L.x - g.x, dz = L.z - g.z, s = dx * Math.sin(g.a) + dz * Math.cos(g.a), u = dx * Math.cos(g.a) - dz * Math.sin(g.a); if (g.was * s < 0 && Math.abs(u) < g.r * 0.85 && Math.abs(s) < 6 && L.y < g.y + g.r * 0.55) { cheer(0.24, 5); bump(1.2); aims.tell('arch'); flock.ripple(L.x, L.y, L.z, 0.8); } g.was = Math.abs(s) < 9 ? s : 0; } }
  // beneath a bridge
  const q = boxesAt(L.x, L.z); let br = false; if (q) for (const o of q) if (o[8] && L.y < o[1]) br = true; if (br && !G.under) { cheer(0.2, 5); bump(1); aims.tell('bridge'); } G.under = br;
}
const run0 = 1 + Math.random();

/* ---------- the camera: close when you are few, further back as you grow */
const C = { yaw: 0, pitch: 0, roll: 0, back: 8, blend: 1, d: 1 };
function shoot(dt) {
  if (G.state === 'title') { const g = G.word; if (!g) return; const s = Math.sin(g.yaw), c = Math.cos(g.yaw), port = innerWidth / innerHeight, d = G.wd, sw = calm ? 0 : Math.sin(G.t * 0.13) * 5; camP.set(g.x + c * -d * -1 * 0 + (-c) * -1 * 0, 0, 0); const rx = c, rz = -s; camP.set(g.x - rx * -d + s * sw, g.y - 10, g.z - rz * -d + c * sw); P.set(g.x, g.y - (port < 1 ? 6 : 4.6), g.z); G.fov = 58; cam.position.copy(camP); camL.copy(P); aim(camL, 0); return; }
  const W = flock.wide, q = flock.q, slim = innerWidth < innerHeight ? 1.5 : 1, few = Math.exp((1 - Math.max(1, flock.ns)) / 7), grand = Math.max(0, flock.large - 0.9), near = 3.2 + W * 2.35 - few * 2.3 + grand * 3.4, pull = lerp(near, lerp(near * 1.12, 7 + flock.rope * 1.08, sm(3, 40, flock.ns)), q) * slim, up = (0.6 + W * 0.80 - few * 0.5 + grand * 0.9) * (1 - q * 0.25) + flock.lift * 0.5; C.back += (pull - C.back) * ease(1.6, dt); C.yaw += wrap(L.yaw - C.yaw) * ease(3.6, dt); C.pitch += (L.pitch * 0.80 - C.pitch) * ease(2.9, dt); C.roll += (L.roll * (calm ? 0 : 0.22) - C.roll) * ease(3, dt);
  const fx_ = -Math.sin(C.yaw) * Math.cos(C.pitch), fy = Math.sin(C.pitch), fz = -Math.cos(C.yaw) * Math.cos(C.pitch), ahead = 5 + W * 0.35; P.set(L.x + fx_ * ahead, L.y + fy * ahead + 0.2 - W * 0.10, L.z + fz * ahead); Q.set(L.x - fx_ * C.back, L.y - fy * C.back + up, L.z - fz * C.back);
  { const o = flock.off, k = 0.6, r = o[0] * Math.cos(C.yaw) - o[2] * Math.sin(C.yaw), x = r * Math.cos(C.yaw) * k, z = -r * Math.sin(C.yaw) * k; P.x += x; P.z += z; Q.x += x; Q.z += z; P.y += o[1] * k * 0.5; Q.y += Math.max(0, o[1]) * k * 0.5; }   // sidestep to keep them all in the picture
  // keep it out of hills and houses
  let k = 1; for (let i = 1; i <= 7; i++) { const f = i / 7, x = lerp(L.x, Q.x, f), y = lerp(L.y, Q.y, f), z = lerp(L.z, Q.z, f); if (inside(x, y, z, 1.7)) { k = Math.max(0.16, (i - 1) / 7); break; } } C.d += (k - C.d) * ease(k < C.d ? 14 : 2, dt); Q.set(lerp(L.x, Q.x, C.d), lerp(L.y, Q.y, C.d), lerp(L.z, Q.z, C.d)); Q.y = Math.max(Q.y, Math.max(0, land(Q.x, Q.z)) + 1.5);
  if (C.blend < 1) { C.blend = Math.min(1, C.blend + dt / 2.6); const e = C.blend * C.blend * (3 - 2 * C.blend); C.ox += L.vx * dt * e; C.oy += 0; C.oz += L.vz * dt * e; camP.set(lerp(C.ox, Q.x, e), lerp(C.oy, Q.y, e), lerp(C.oz, Q.z, e)); C.lx += L.vx * dt; C.lz += L.vz * dt; camL.set(lerp(C.lx, P.x, e), lerp(C.ly, P.y, e), lerp(C.lz, P.z, e)); } else { camP.copy(Q); camL.copy(P); }
  G.shake = Math.max(0, G.shake - dt); if (G.shake > 0 && !calm) { const s = G.shake * 0.5; camP.x += Math.sin(G.t * 71) * s; camP.y += Math.sin(G.t * 83) * s; }
  G.fov += (cl(60 + (L.v - 26) * (calm ? 0.1 : 0.42), 58, 80) - G.fov) * ease(3, dt); cam.position.copy(camP); aim(camL, C.roll);
}
function aim(p, roll) { const f = G.fov * (innerWidth < innerHeight ? 1.22 : 1); if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); } cam.up.set(0, 1, 0); cam.lookAt(p); if (roll) cam.rotateZ(roll); cam.updateMatrixWorld(); }

/* ---------- step and draw */
const near = { near: 9, mid: 40 };
function step(dt) {
  G.t += dt; U.time.value += dt;
  if (G.state === 'play') { fly(dt); wonders.update(dt); flock.eye = cam.position; flock.update(dt, G.hold, wall); world(dt); } else if (G.word) { const g = G.word; L.x = g.x; L.y = g.y; L.z = g.z; L.vx = -Math.sin(g.yaw) * 11; L.vz = -Math.cos(g.yaw) * 11; L.yaw = g.yaw; flock.cx = g.x; flock.cy = g.y; flock.cz = g.z; }
  year(G.state === 'play' ? dt : 0); life.update(dt, flock, G.state === 'play'); shoot(dt); tally(dt);
}
// what is about, a few times a second; what there is to eat; what there is to try
const X = { L, G, flock, life, fx, sound, sky, aims, small, cheer, bump, hurt, named: NAMED.map((n, k) => (LONE.has(k) ? (k === K.owl ? 'a ' : 'a ') + n : n)), tell: (...v) => aims.tell(...v), warn: (t) => { G.warn = Math.max(G.warn || 0, t); }, W: new Float64Array(7), w: null, size: 1, n: 1, clear: 9, night: 0, land: 0, seen: new Set(), water: false, arch: false, turbine: null, held: '', done: 0, local: () => { const o = WHERE[G.land].filter((e) => about(e[0]) > 0.3).map((e) => K[e[0]]); if (sky.night > 0.5 && G.land !== 4 && G.land !== 2) o.push(K.owl); if (G.land !== 2 && G.land !== 4 && X.water) o.push(K.kingfisher); return [...new Set(o)].filter((k) => !(G.kinds >> k & 1)); } }; X.w = X.W;
const wonders = new Wonders(scene, X); let wt = 0;
function world(dt) {
  X.size = X.n = flock.count; X.clear = L.y - (G.g0 || 0); X.night = life.night = sky.night; X.held = G.doing;
  // one thing at a time, and a stretch of plain flying in between
  { const busy = wonders.big || wonders.side || wonders.orca || life.falcons.length || wind.riding; if (busy) { if (G.quiet > 0) G.lull = rnd(22, 36); G.quiet = 0; } else G.quiet += dt; life.hush = !!(wonders.big || wonders.side || wonders.orca || wind.riding || G.quiet < G.lull * 0.7); }
  if ((wt -= dt) < 0) { wt = 0.35; X.W.set(places(L.x, L.z)); life.crag = X.W[3] + X.W[5]; X.land = G.land; X.turbine = wonders.mill; X.water = land(L.x, L.z) < -2 || land(L.x + L.vx * 5, L.z + L.vz * 5) < -2; X.arch = false; const i = Math.floor(L.x / 128), j = Math.floor(L.z / 128); for (let b = -3; b < 4 && !X.arch; b++) for (let a = -3; a < 4; a++) if (cellAt.get(ck(i + a, j + b))?.gate?.length) { X.arch = true; break; } flock.tally(); flock.trust = 1.1 * (1 - 0.2 * flock.gift[K.flamingo]) * (1 - 0.08 * Math.floor(G.flow)) * (1 - 0.34 * flock.gift[K.gannet] * flock.q); watch(0.35); }
  G.flowT -= dt; if (G.flowT < 0 && G.flow > 0) G.flow = Math.max(0, G.flow - dt * 0.7);
  aims.update(dt, X);
}
aims.on = (e, a) => { const el = $('aim'); if (e === 'none') { el.classList.remove('on'); return; } el.classList.remove('rest'); clearTimeout(aims.dim); aims.dim = setTimeout(() => el.classList.add('rest'), 6500); const g = a.goal, k = a.set ? null : Math.min(g, Math.floor(a.n + 1e-6)); if (e === 'new') { $('aim-t').textContent = a.text; el.classList.remove('won'); el.classList.add('on'); sound.sfx('aim'); } $('aim-n').textContent = g > 1 && !a.set ? `${k}/${g}` : ''; if (e === 'won') { el.classList.add('won'); sound.sfx('won'); bump(1.2); life.thank(flock, Math.round(Math.min(60, 4 + flock.count * 0.055))); const w = a; setTimeout(() => { if (aims.now === w) { aims.now = null; el.classList.remove('on'); } }, 1500); } };
function tally(dt) {
  qT -= dt; if (qT <= 0 && queue.length) { say(...queue.shift()); qT = 2.15; } G.comboT -= dt; if (G.comboT < 0) G.combo = 0; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on'); if (G.state !== 'play') return; const n = flock.count;
  runT -= dt; if (run && runT <= 0) { say('+' + nice(run), run > 60 ? 'plus huge' : 'plus'); run = 0; }
  aims.tell('reach', n); if (n > G.peak) { for (const k of STEPS) if (G.peak < k && n >= k && k > G.from) { pulse('count', 'pop'); sound.sfx('mile'); } G.peak = n; if (n > G.best) { G.best = n; if (G.t - (G.saved || 0) > 2) { G.saved = G.t; store.set('top', n); } } }
  if (!calm && L.v > 37 && Math.random() < dt * (L.v - 34) * 1.1) { const a = rnd(0, 6.28), r = rnd(3, 9) + flock.wide * 0.7, d = rnd(8, 34), c = Math.cos(L.yaw), s = Math.sin(L.yaw); fx.put(4, L.x + L.vx / L.v * d + Math.cos(a) * r * c, L.y + L.vy / L.v * d + Math.sin(a) * r, L.z + L.vz / L.v * d - Math.cos(a) * r * s, 0, 0, 0, rnd(0.3, 0.55), 0.016, cl((L.v - 34) / 60, 0.08, 0.38), L.vx / L.v, L.vy / L.v, L.vz / L.v, rnd(2, 5)); }
  if ((G.saveT = (G.saveT || 0) + dt) > 5) { G.saveT = 0; store.set('birds', n); store.set('year', Math.round(YEAR.now * 1000)); }
  // where are we
  const w = places(L.x, L.z); let b = 0; for (let i = 1; i < 7; i++) if (w[i] > w[b]) b = i; if (b !== G.land && w[b] > 0.62) { G.land = b; X.seen.add(b); aims.tell('land', 1, b); if (!G.told.has('L' + b)) { G.told.add('L' + b); sound.sfx('land'); } }
  voices(dt); tips(n);
}
// which ear a thing is heard in
const side = (g) => cl(Math.sin(wrap(C.yaw - Math.atan2(L.x - g.x, L.z - g.z))) * 0.85, -0.85, 0.85);
/* every company calls for itself, from where it is, once you have come close to it. further off there is only the wind */
const HEAR = 85; let hush = 0, mine = 9;
function voices(dt) {
  hush -= dt; for (const g of life.groups) { if (g.n < 1 || g.off || g.d > HEAR || g.form === 'word') continue; const c = sound.CALLS[KINDS[g.kind]]; if (!c) continue; g.say = (g.say ?? rnd(0.2, c.every * 0.4)) - dt; if (g.say > 0 || hush > 0) continue; const k = KINDS[g.kind], s = side(g); const v = sm(HEAR, 45, g.d); if (sound.bird(k, v, s, g.d)) { g.sang = G.t; hush = rnd(0.9, 2.2); g.say = c.every * (g.kind === K.kookaburra && Math.abs(sky.high) < 0.28 ? 0.45 : 1) * rnd(0.8, 1.6) / (0.7 + 0.3 * Math.log10(1 + g.n)); if (Math.random() < Math.min(0.6, g.n * 0.05)) sound.bird(k, v * rnd(0.35, 0.6), cl(s + rnd(-0.25, 0.25), -1, 1), g.d + 12, rnd(0.95, 1.05), rnd(0.3, 1.2)); } else g.say = 1; }   // and now and then another answers
  if ((mine -= dt) < 0 && flock.n) { mine = rnd(8, 15) / (1 + Math.min(1, flock.n / 80)); sound.bird(KINDS[flock.k[(Math.random() * flock.n) | 0]], rnd(0.3, 0.5), rnd(-0.6, 0.6), 16); }
}
/* what is that? come close, or ask, and it has a name */
function learn(k, s = 3.6) { G.known |= 1 << k; G.shown[k] = G.t + s; }
function watch(dt) { for (const g of life.groups) if (g.n > 0 && g.d < 72 && !(G.known >> g.kind & 1) && Math.abs(wrap(Math.atan2(L.x - g.x, L.z - g.z) - C.yaw)) < 0.8 && (g.looked = (g.looked || 0) + dt) > 1.3) learn(g.kind); }
const label = (g) => { const k = g.kind; return G.shown[k] > G.t ? (g.n > 1 ? NAMED : ONE)[k] : !(G.known >> k & 1) ? '?' : g.rare ? ONE[k] : nice(g.n); };
const asked_ = (x, y, r) => { let b = null, bd = r; for (const m of marks) if (m.g) { const d = Math.hypot(m.x - x, m.y - (m.out ? 0 : 15) - y); if (d < bd) { bd = d; b = m; } } return b; };
function ask(x, y, r) { const m = asked_(x, y, r); if (!m) return false; const q = m.t === '?'; learn(m.g.kind); if (q) { sound.bird(KINDS[m.g.kind], 0.7, side(m.g), 30); m.g.sang = G.t; } return q; }
/* the year goes round: a season is five minutes, and takes most of one to turn into the next */
const SEASON = 300; function year(dt) { YEAR.now = (YEAR.now + dt / SEASON) % 4; const i = YEAR.now | 0, f = sm(0.85, 1, YEAR.now - i), w = YEAR.w; w.fill(0); w[i] = 1 - f; w[(i + 1) % 4] = f; U.year.value.set(w[0], w[1], w[2], w[3]); const s = f > 0.5 ? (i + 1) % 4 : i; if (s !== G.season) { const was = G.season; G.season = s; $('season').textContent = SEASONS[s]; if (was >= 0 && G.state === 'play') { pulse('season', 'pop'); sound.sfx('land'); store.set('year', Math.round(YEAR.now * 1000)); } for (const g of life.groups) if (!g.mind && !about(KINDS[g.kind])) g.left = 0; } }
function tips(n) { const T = G.told; if (!T.has('steer') && G.play0 && G.t - G.play0 > 0.9) { T.add('steer'); hint(touch ? 'Drag to steer' : 'Steer with the mouse or the arrow keys', 4.5); } if (!T.has('ask') && G.play0 && G.t - G.play0 > 7 && hintT <= 0 && marks.some((m) => m.t === '?' && !m.out)) { T.add('ask'); hint(touch ? 'Tap a ? to see which bird it is' : keyed ? 'Press I to see which bird a ? is' : 'Click a ? to see which bird it is', 5.5); } }   // the rest is found by flying

let shown = -1, shownD = false; const marks = Array.from({ length: 13 }, () => { const d = document.createElement('div'); d.className = 'mark ink'; d.innerHTML = '<i></i><span></span>'; $('marks').append(d); return { d, s: d.lastChild, on: false, x: 0, y: 0, t: '', g: null, out: false }; });
let flowed = -1; function hud(dt) {
  { const f = Math.floor(G.flow), w = f ? Math.round(cl(G.flowT / 7, 0, 1) * 40) / 40 : 0, q = f * 100 + w; if (q !== flowed) { flowed = q; $('count').classList.toggle('flow', f > 0); if (f) $('flow-n').textContent = '\u00d7' + (f + 1); $('flow').style.setProperty('--w', w); } }
  const n = flock.count; if (n !== shown) { shown = n; $('n').textContent = nice(n); } G.down = Math.max(0, (G.down || 0) - dt); if (G.down > 0 !== shownD) { shownD = G.down > 0; $('count').classList.toggle('down', shownD); } G.warn = Math.max(0, (G.warn || 0) - dt); root.classList.toggle('warn', G.warn > 0);
  // a quiet pointer to who is about: the nearest three in sight, or the way to the nearest if there are none
  const w = innerWidth, h = innerHeight, list = G.state === 'play' && G.t - G.play0 > 2 ? life.groups.filter((g) => g.n > 0 && !g.off && (!g.mind || g.solo || g.form === 'rival') && g.d < (g.form === 'rival' ? 420 : g.rare ? 1000 : 330 * (1 + 0.45 * flock.gift[K.owl])) && g.d > 14).map((g) => [g, g.rare ? -1 : g.d + (Math.abs(wrap(Math.atan2(L.x - g.x, L.z - g.z) - C.yaw)) > 0.75 ? 900 : 0)]).sort((a, b) => a[1] - b[1]).map((q) => q[0]).slice(0, 5) : []; let k = 0, seen = 0; const side = []; if (G.state === 'play') { for (const m of wonders.marks()) list.unshift({ ...m, form: 'ev', d: Math.hypot(m.x - L.x, m.z - L.z), n: 0 }); const a = aims.now; if (a && a.e === 'land' && !a.won) list.unshift({ x: a.x, y: cam.position.y, z: a.z, form: 'ev', name: '', d: Math.hypot(a.x - L.x, a.z - L.z), n: 0 }); for (const f of life.falcons) if (f.mode < 3 || f.mode > 9 || f.weak) { if (f.weak && !G.told.has('weak')) { G.told.add('weak'); hint('The falcon is tired. Fly into it', 5); } list.unshift({ x: f.x, y: f.y - (f.weak ? 0 : 3.4), z: f.z, d: Math.hypot(f.x - L.x, f.z - L.z), form: f.weak ? 'prey' : 'falcon', n: 0 }); } }
  for (const g of list) { const m = marks[k]; if (!m) break; const ev = g.form === 'ev' || g.form === 'prey' || !!g.rare, wild = !ev && g.form !== 'falcon'; if (wild && seen > 2) continue; P.set(g.x, g.y + (g.form === 'rival' ? Math.cbrt(g.n) + 3 : g.rare || g.solo ? 1.4 : ev ? 0 : 5), g.z).project(cam); const front = P.z < 1; let x = (P.x * 0.5 + 0.5) * w, y = (-P.y * 0.5 + 0.5) * h; const out = !front || x < 26 || x > w - 26 || y < 90 || y > h - 40; if (out && wild && (seen || g.d > 300)) continue; if (out) { let a = wrap(Math.atan2(L.x - g.x, L.z - g.z) - C.yaw); x = a > 0 ? 30 : w - 30; const low = a > 0 || !touch ? 110 : h < 481 ? 128 : 172; y = cl(h * 0.5 - (g.y - cam.position.y) * 1.2 + (Math.abs(a) - 1) * h * 0.10, h < 481 ? 96 : 130, h - low); if (side.some((o) => o[0] === x && Math.abs(o[1] - y) < 27)) continue; side.push([x, y]); } else { const top = h < 481 ? 128 : w < 641 ? 194 : 190; if (y < top && Math.abs(x - w / 2) < 200) { if (!ev) continue; y = top; } } const hawk = g.form === 'falcon', bad = hawk || (g.form === 'rival' && g.n > n * 1.12), t = hawk ? (out ? '\u2009' : '\u25B2') : ev && !g.rare ? g.name || '\u2009' : g.form === 'rival' && G.known & 1 ? nice(g.n) : label(g), un = t === '?'; m.x = x; m.y = y; m.out = out; m.g = (wild || g.rare) && g.form !== 'rival' ? g : null; if (m.t !== t) { m.t = t; m.s.textContent = t; } m.d.className = `mark ink on${out ? (x < w / 2 ? ' left' : ' right') : ''}${bad ? (hawk ? ' bad hawk' : ' bad') : g.form === 'rival' ? ' riv' : ev ? (g.form === 'prey' ? ' ev prey' : ' ev') : ''}${un ? ' ask' : ''}${G.t - (g.sang ?? -9) < 0.9 ? ' sing' : ''}`; m.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (wild) seen += out ? 3 : 1; m.d.style.opacity = (hawk || ev ? 1 : cl(1.2 - g.d / (g.form === 'rival' ? 420 : 330), un ? 0.5 : 0.2, 0.9)).toFixed(2); k++; }
  for (; k < marks.length; k++) if (marks[k].t !== '') { marks[k].t = ''; marks[k].g = null; marks[k].d.className = 'mark'; marks[k].d.style.opacity = 0; }
}
function render(dt) {
  const W = flock.wide, w = places(cam.position.x, cam.position.z); Q.set(lerp(camP.x, L.x, 0.75), G.state === 'title' ? L.y - 8 : Math.max(0, L.y - 6), lerp(camP.z, L.z, 0.75)); const dir = P.copy(camL).sub(camP).setY(0).normalize(); Q.addScaledVector(dir, 24); sky.update(dt, cam.position, w, Q, small ? 80 : 105 + Math.min(50, W * 3)); sky.dome.position.set(0, 0, 0);
  flora.floor = Math.max(0, land(cam.position.x, cam.position.z)); U.near.value = G.state === 'play' ? C.back * C.d * 0.62 : 0; ground.update(cam.position, cam); flora.update(cam.position, cam, sky); town.update(cam.position, flora.cells, fresh, U.time.value); fresh = false; fauna.update(dt, cam.position, L, G.state === 'play' ? L.y - (G.g0 || 0) : 99, fx, G.state === 'play'); fx.update(dt, cam.position);
  { const n = flock.n, f = 1 / (1 + Math.max(0, n - 260) / 900); av.begin(cam.position, G.lodN * (0.55 + 0.45 * f), G.lodM * f, G.lodF); } flock.draw(av); if (G.state === 'play') put(av, 'starling', L.x, L.y, L.z, 0.74, L.vx, L.vy, L.vz, lead.ux, lead.uy, lead.uz, lead.ph, lead.am, lead.sh, lead.tl, lead.tn, 0, 0.42); life.draw(av); av.end(); wonders.draw(dt, cam.position); for (const f of extras) f(dt);
  renderer.shadowMap.needsUpdate = (G.odd = !G.odd) || dt < 0.002; renderer.info.render.frame++;   // or, on the pictures between two shadow updates, three.js takes everything that moves for already sent and draws it where it was
  timed(() => renderer.render(scene, cam)); hud(dt);
}
G.lodN = small ? 6 : 13; G.lodM = small ? 24 : 58; G.lodF = small ? 85 : 115;
// you: the one in front
const lead = { ux: 0, uy: 1, uz: 0, ph: 0, am: 0.8, sh: 0, tl: 0.4, tn: 0 }, extras = [];
extras.push((dt) => { if (G.state !== 'play') return; const r = -L.roll, c = Math.cos(L.yaw), s = Math.sin(L.yaw), e = ease(12, dt), p = L.pitch; lead.ux += (Math.sin(r) * c + Math.sin(p) * s * Math.cos(r) - lead.ux) * e; lead.uy += (Math.cos(r) * Math.cos(p) - lead.uy) * e; lead.uz += (-Math.sin(r) * s + Math.sin(p) * c * Math.cos(r) - lead.uz) * e; const dive = sm(0.3, 0.9, -p), rest = dive > 0.05 || (Math.abs(p) < 0.16 && Math.sin(G.t * 1.9) + Math.sin(G.t * 0.7) > 0.75 && !G.hold); lead.am += ((rest ? 0 : 0.78 + p * 0.5 + flock.q * 0.25) - lead.am) * ease(8, dt); lead.sh += (Math.max(dive * 0.85, flock.q * 0.22) - lead.sh) * ease(6, dt); lead.tl += (0.3 + Math.abs(L.roll) * 0.5 - lead.tl) * ease(6, dt); lead.tn += (L.roll * 0.8 - lead.tn) * ease(6, dt); lead.ph += PI * 2 * 7 * (0.55 + 0.48 * lead.am) * dt; });

/* ---------- beginnings */
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
function lettering(text, n, width) { const font = "600 200px 'Jost', 'Futura', 'Century Gothic', sans-serif"; cx.font = font; const w = Math.ceil(cx.measureText(text).width) + 20; cv.width = w; cv.height = 260; cx.font = font; cx.textBaseline = 'middle'; cx.fillStyle = '#fff'; cx.fillText(text, 10, 135); const d = cx.getImageData(0, 0, w, 260).data; let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) area++; let g = Math.sqrt(area / n), best = []; for (let k = 0; k < 7; k++) { const p = []; let r = 0; for (let y = g / 2; y < 260; y += g, r++) for (let x = g / 2 + (r % 2) * g / 2; x < w; x += g) if (d[((y | 0) * w + (x | 0)) * 4 + 3] > 128) p.push(x, y); best = p; const m = p.length / 2; if (Math.abs(m - n) / n < 0.02) break; g *= Math.sqrt(m / n); } const k = width / w, out = new Float32Array(best.length); for (let i = 0; i < best.length; i += 2) { out[i] = (best[i] - w / 2) * k; out[i + 1] = (130 - best[i + 1]) * k; } return out; }
function title() { G.state = 'title'; flock.reset(0, 40, 0, -PI / 2); life.clear(); wind.clear(); wonders.clear(); aims.clear(); G.flow = 0; X.seen.clear(); const port = innerWidth < innerHeight, width = port ? 24 : 40; G.word = life.word(lettering('Flock', small ? 380 : 620, width), -60, -40, -PI / 2, port ? 40 : 38); G.wd = port ? width * 1.62 : cl(width * 0.86 * (1.78 / (innerWidth / innerHeight)), 34, 60); G.kinds = G.known = 1; G.shown.length = 0; G.season = -1; YEAR.now = (store.get('year') / 1000) % 4; $('kinds').textContent = 1; const now = store.get('birds'); $('on').hidden = now < 10; $('on-n').textContent = nice(now); }
function begin(keep) {
  if (G.state !== 'title') return; sound.start(); setTimeout(() => sound.birds(), 1200); const g = G.word; Object.assign(C, { ox: camP.x, oy: camP.y, oz: camP.z, lx: camL.x, ly: camL.y, lz: camL.z, blend: 0, yaw: g.yaw, pitch: 0, roll: 0, back: 9, d: 1 });
  const x = g.x - Math.sin(g.yaw) * 24, z = g.z - Math.cos(g.yaw) * 24; flock.reset(x, g.y + 1, z, g.yaw); L.v = 20; const had = keep === true ? store.get('birds') : 0; G.from = had; life.burst(g, flock, Math.max(0, had - 1)); const now = Math.min(had, 400); for (let i = flock.count; i < now; i++) { const a = rnd(0, 6.28), r = rnd(6, 30), y = L.y + rnd(-8, 14); if (flock.add(0, L.x + Math.cos(a) * r, y, L.z + Math.sin(a) * r, L.vx, 0, L.vz) < 0) break; } flock.extra = Math.max(0, had - 1 - flock.n);   /* the rest of a great flock come in round you over the first few seconds */ G.word = null; flock.ns = Math.max(1, Math.min(had, 60)); G.state = 'play'; G.play0 = G.t; Object.assign(G, { mx: 0, my: 0, sx: 0, sy: 0, peak: Math.max(1, had), flown: 0, combo: 0, hold: false, kinds: 1, known: 1, shown: [], saveT: 0, hi: -99, quiet: 0, lull: 20 }); wonders.clear(); aims.clear(); flock.tally(); life.nextHawk = 45; root.classList.add('playing'); sound.sfx('land'); view.focus?.();
}
function pause(on) { if (G.state !== 'play' || G.paused === on) return; G.paused = on; root.classList.toggle('paused', on); if (on) { store.set('top', G.best); store.set('birds', flock.count); store.set('year', Math.round(YEAR.now * 1000)); $('p-peak').textContent = nice(G.peak); $('p-best').textContent = nice(Math.max(G.best, G.peak)); $('p-kinds').textContent = `${bits(G.kinds & ALL)} of ${OF} kinds`; $('p-aims').textContent = aims.done; album.open($('book'), KINDS.slice(0, OF).map((_, k) => ({ k, name: cap(NAMED[k]), text: GIFT[k] })).filter((b) => G.kinds >> b.k & 1), (k) => sound.solo(KINDS[k])); $('guide').scrollTop = 0; $('p-far').textContent = (G.flown / 1000).toFixed(G.flown < 1e5 ? 1 : 0) + ' km'; $('resume').focus({ preventScroll: true }); } else album.land(); G.hold = G.pad = false; if (document.hidden || on) sound.sleep(true); else sound.sleep(false); }

/* ---------- hands */
const fingers = new Map(); let keys = {}, keyed = false;
function point(x, y) { if (G.state !== 'play') return; keyed = false; { const m = asked_(x, y, 34), c = m && m.t === '?' ? 'pointer' : ''; if (view.style.cursor !== c) view.style.cursor = c; } const m = Math.min(innerWidth, innerHeight) * 0.46, dz = (v) => { const a = Math.abs(v); return a < 0.05 ? 0 : Math.sign(v) * Math.min(1, (a - 0.05) / 0.95) ** 1.25; }; G.mx = dz(cl((x - innerWidth / 2) / (m * 1.25), -1, 1)); G.my = dz(cl((innerHeight * 0.48 - y) / m, -1, 1)); }
view.addEventListener('pointerdown', (e) => { if (G.state === 'title') return begin(false); if (e.pointerType !== 'touch') { point(e.clientX, e.clientY); if (e.button === 0 && !ask(e.clientX, e.clientY, 34)) { G.hold = true; sound.sfx('squeeze'); } return; } if (ask(e.clientX, e.clientY, 44) && fingers.size) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, main: ![...fingers.values()].some((f) => f.main) }); G.hold = fingers.size > 1 || G.pad; });
addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') return point(e.clientX, e.clientY); const f = fingers.get(e.pointerId); if (!f || !f.main || G.state !== 'play') return; const r = 78, dx = e.clientX - f.x, dy = e.clientY - f.y; G.mx = cl(dx / r, -1, 1); G.my = cl(-dy / r, -1, 1); const d = Math.hypot(dx, dy); if (d > r * 1.3) { f.x += dx * (1 - r * 1.3 / d); f.y += dy * (1 - r * 1.3 / d); } });
const up = (e) => { if (e.pointerType !== 'touch') { G.hold = false; return; } const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.main) { G.mx = G.my = 0; } G.hold = fingers.size > 1 || G.pad; };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', () => { G.hold = G.pad = false; keys = {}; fingers.clear(); if (keyed) G.mx = G.my = 0; });
$('pad').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); G.pad = G.hold = true; sound.sfx('squeeze'); $('pad').setPointerCapture(e.pointerId); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) $('pad').addEventListener(k, () => { G.pad = false; G.hold = fingers.size > 1; });
$('pad').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); addEventListener('contextmenu', (e) => { if (G.state === 'play') e.preventDefault(); });   // a long press is a long dive, not a menu
$('go').addEventListener('click', () => begin(false)); $('on').addEventListener('click', () => begin(true)); $('pause').addEventListener('click', () => pause(true)); $('resume').addEventListener('click', () => pause(false)); $('mute').addEventListener('click', () => { const m = sound.toggle(); $('mute').setAttribute('aria-pressed', m); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); });
const DIR = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' };
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'Escape' || k === 'p') { if (G.state === 'play') pause(!G.paused); return; } if (k === 'm') return $('mute').click(); const on = e.target.tagName === 'BUTTON'; if (G.state === 'title') { if ((k === ' ' || k === 'Enter') && !on) { e.preventDefault(); begin(false); } return; } if (G.paused) return; if (k === 'i') { const m = marks.find((q) => q.g && q.t === '?') || marks.find((q) => q.g); if (m) { learn(m.g.kind); sound.bird(KINDS[m.g.kind], 0.7, side(m.g), 30); } return; } if (DIR[k]) { keys[DIR[k]] = 1; keyed = true; e.preventDefault(); } if (k === ' ' || k === 'Shift') { if (!G.hold) sound.sfx('squeeze'); G.hold = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (DIR[k]) keys[DIR[k]] = 0; if (k === ' ' || k === 'Shift') G.hold = false; });
function steer() { if (keyed) { G.mx = (keys.r || 0) - (keys.l || 0); G.my = (keys.u || 0) - (keys.d || 0); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play') pause(true); sound.sleep(true); } else if (!G.paused) sound.sleep(false); });

/* ---------- running */
const maxPr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75); let pr = Math.min(maxPr, small ? 1.1 : 1), slow = 0, cnt = 0, good = 0;
function fit() { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } let unfit = false; addEventListener('resize', () => { unfit = true; });   // a canvas goes blank when it changes size, so that waits until the next picture is about to be drawn
// ask the graphics chip how long a picture takes, and draw as sharply as it can manage
const gl = renderer.getContext(), clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = []; let gpu = 0;
function timed(draw) { if (!clock || asked.length > 3 || G.f++ % 3) return draw(); const q = gl.createQuery(); gl.beginQuery(clock.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(clock.TIME_ELAPSED_EXT); asked.push(q); }
function heard() { while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) { const q = asked.shift(), v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!gl.getParameter(clock.GPU_DISJOINT_EXT) && v > 0.2 && v < 200) gpu = gpu ? gpu + (v - gpu) * 0.18 : v; } }
const sharp = (k) => { k = cl(k, 0.55, maxPr); if (Math.abs(k - pr) > 0.03 || (k === maxPr && pr !== k)) { pr = k; unfit = true; } };
// less sharp only when pictures are really coming late, sharper when there is time to spare, and not straight back to what has just proved too much
let roof = maxPr, held = 0, rose = 99, bad = 0, work = 4, tired = 0, fresh_ = 0;
function pace(dt) {
  heard(); const early = G.state === 'play' && G.t - G.play0 < 3.5; if (early && (G.t - G.play0 < 1.2 || flock.n < 600)) return; slow += dt; if (++cnt < 24 && slow < 0.35) return; const m = slow / cnt * 1000; held += slow; rose += slow; slow = cnt = 0; if (held > 45) roof = maxPr;
  // pictures late because there are so many birds to think about: fly fewer of them, and the rest as soon as there is time
  if (m > 21 && work > 13) { fresh_ = 0; if (++tired > 1) { tired = 0; flock.most = Math.max(500, Math.min(flock.most, flock.n) * (work > 40 ? 0.62 : work > 24 ? 0.8 : 0.9)); life.ease(); } } else { tired = 0; if (flock.most < flock.cap && m < 18.5 && work < 9 && ++fresh_ > 3) { fresh_ = 0; flock.most = Math.min(flock.cap, flock.most * 1.08); } }
  if (early || (!gpu && work > m * 0.6)) return;   // and being less sharp would not help
  if (m > (gpu ? 18 : 19) && (!gpu || gpu > 11)) { good = 0; if (++bad > 1) { bad = 0; if (rose < 6) { roof = Math.max(0.6, pr * 0.97); held = 0; } sharp(pr * (gpu ? cl(Math.sqrt(11.5 / gpu), 0.82, 0.94) : 0.88)); } return; }
  bad = 0; if (m > 17.6 || gpu > 12) good = 0; else if (++good > (gpu ? 4 : 10)) { good = 0; if (pr < roof - 0.03) { rose = 0; sharp(Math.min(roof, pr * (gpu ? cl(Math.sqrt(12.4 / gpu), 1.04, 1.14) : 1.07))); } }
}
let then = 0, even = 1 / 60; const H = 1 / 60;
function frame(now) { requestAnimationFrame(frame); if (G.manual) return; const dt = cl((now - then) / 1000, 0, 0.05); then = now; if (unfit) { unfit = false; fit(); if (G.paused) { render(0.001); album.size(); } } if (G.paused) return album.tick(now); steer(); const began = performance.now(); { const h = life.falcons.find((q) => q.mode === 2), d = h ? Math.hypot(h.x - L.x, h.y - L.y, h.z - L.z) : 99; G.slow += ((d < 24 && !calm ? 0.42 : 1) - G.slow) * ease(d < 24 ? 16 : 3.5, dt); }
  even += (dt - even) * (Math.abs(dt - even) > 0.006 ? 1 : 0.08); const n = flock.n + life.b.n > 900 ? Math.max(1, Math.ceil(even * 29 - 0.1)) : Math.max(1, Math.round(even / H)); for (let i = 0; i < n; i++) step(even / n * G.slow);   // as many steps as the screen shows pictures. a great many birds take a longer step instead of two, or one late picture makes the next one late as well
  render(dt); work += (performance.now() - began - work) * Math.min(0.3, 0.06 + dt); if (ready) pace(dt); sound.update(G, dt); }
let ready = false; fit();
// everything at once: the land is worked out, the shaders built and the lettering fetched side by side
const nap = (ms) => new Promise((o) => setTimeout(o, ms));
async function warm() { const t0 = performance.now(), ms = () => performance.now() - t0; while (ms() < 14000) { if (G.word) step(H); ground.update(cam.position, cam); flora.update(cam.position, cam, sky); await nap(10); if (ground.show.length > 20 && !ground.waiting && !flora.waiting && jobs.busy < 2) break; if (ms() > 2200 && ground.show.length > 45) break; } }
(async () => {
  title(); shoot(H); const font = Promise.race([document.fonts.load("600 200px 'Jost'"), nap(2500)]).catch(() => {}).then(() => { title(); shoot(H); }); const built = Promise.race([renderer.compileAsync(scene, cam), nap(9000)]).catch(() => {});
  const coats = (async () => { for (const _ of readied()) await nap(0); })();
  await Promise.all([jobs.broken ? 0 : warm(), font, built, coats]); render(H); await nap(0); ready = true; root.classList.add('ready'); then = performance.now(); requestAnimationFrame(frame);
})();
window.flockGame = { G, step, render, begin, title, pause, flock, life, renderer, ground, flora, town, sky, fx, fauna, sound, album, cam, C, scene, wind, aims, wonders, X, extras, jobs, land, places, at, steer, get pr() { return pr; }, get gpu() { return gpu; }, get ready() { return ready; } };
