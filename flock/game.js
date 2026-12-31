import { T, U, SUN, bend, rgb } from './kit.js';
import { Flock, lettering } from './birds.js';
import { World, LANDS, X, YMIN, YMAX, layout, airship, home, dart, wall, falcon, cage } from './world.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id), root = document.documentElement;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = { get: (k) => { try { return +localStorage.getItem('flock-' + k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem('flock-' + k, v); } catch {} } };
const FULL = 1200;                               // the sky is only so big

/* ---------- stage */
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { root.classList.add('nogl'); throw e; }
renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.06; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(54, 1, 0.5, 520);
const hemi = new T.HemisphereLight('#fff', '#fff', 1.75), sun = new T.DirectionalLight('#fff', 4.6);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 34, bottom: -34, near: 1, far: 230 }); sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.09;
scene.add(hemi, sun, sun.target);
const flock = new Flock(scene), world = new World(scene, flock); world.hemi = hemi; world.sun = sun;
const sound = new Sound();

/* ---------- loose bits: feathers, sparks, spray, streaks of air */
class Bits {
  constructor(n) {
    this.n = n; this.a = Array.from({ length: n }, () => ({ t: 9, life: 1 })); this.k = 0;
    this.mesh = new T.InstancedMesh(new T.CircleGeometry(0.5, 6), bend(new T.MeshBasicMaterial({ side: T.DoubleSide })), n); this.mesh.frustumCulled = false; this.mesh.setColorAt(0, new T.Color()); scene.add(this.mesh); this.d = new T.Object3D(); this.c = new T.Color();
  }
  add(x, y, s, vx, vy, vs, color, size = 0.35, life = 0.9, g = 14, kind = 0) { const b = this.a[(this.k = (this.k + 1) % this.n)]; Object.assign(b, { x, y, s, vx, vy, vs, size, life, g, t: 0, kind, r: Math.random() * 6, w: (Math.random() - 0.5) * 14 }); this.c.set(color).toArray(this.mesh.instanceColor.array, this.k * 3); this.mesh.instanceColor.needsUpdate = true; }
  burst(x, y, s, n, colors, pow = 14, size = 0.45, vs = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 2 - 1, r = Math.sqrt(1 - e * e) * pow * (0.4 + Math.random() * 0.8); this.add(x, y, s, Math.cos(a) * r, Math.sin(a) * r + 4, e * pow + vs, colors[(Math.random() * colors.length) | 0], size * (0.6 + Math.random() * 0.8), 0.7 + Math.random() * 0.9); } }
  update(dt) {
    const d = this.d; for (let i = 0; i < this.n; i++) {
      const b = this.a[i]; b.t += dt; if (b.t > b.life) { d.scale.setScalar(0); d.position.set(0, -50, 0); } else {
        b.vx *= 1 - dt * 1.4; b.vs *= 1 - dt * 0.6; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.s += b.vs * dt; const k = Math.min(1, (b.life - b.t) * 4);
        d.position.set(b.x, b.y, -b.s); if (b.kind === 1) { d.rotation.set(-Math.PI / 2, 0, 0); d.scale.set(0.022, 9 * k, 1); } else { d.rotation.set(b.r + b.w * b.t, b.r * 2 + b.w * b.t * 0.7, b.r); d.scale.set(b.size * k * 0.30, b.size * k * 1.15, 1); }
      } d.updateMatrix(); d.matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
    } this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const bits = new Bits(420), GOLD = ['#f3d394', '#d8a24a', '#fff4dc'], DOWN = ['#f4eee2', '#d9d3c6', '#8d929b'];

// the leader's scarf, so you can always find yourself
const SC = 16, scarfG = new T.BufferGeometry(); scarfG.setAttribute('position', new T.BufferAttribute(new Float32Array(SC * 6), 3)); { const ix = []; for (let i = 0; i < SC - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); scarfG.setIndex(ix); }
const scarf = new T.Mesh(scarfG, bend(new T.MeshBasicMaterial({ color: '#b8202e', side: T.DoubleSide }))); scarf.frustumCulled = false; scene.add(scarf);
function drawScarf() {
  const p = scarfG.attributes.position.array, L = flock.lead; for (let i = 0; i < SC; i++) { const o = 0.7 + i * 0.36, h = o * 2, k = h | 0, f = h - k, x = lerp(flock.hx[k], flock.hx[k + 1], f), y = lerp(flock.hy[k], flock.hy[k + 1], f) + 0.10 + Math.sin(flock.t * 16 - i * 0.8) * 0.05 * i * 0.5, w = 0.075 * (1 - i / SC * 0.7); p.set([x + Math.sin(flock.t * 13 - i) * 0.02 * i, y + w, -(L.s - o), x + Math.sin(flock.t * 13 - i) * 0.02 * i, y - w, -(L.s - o)], i * 6); }
  scarfG.attributes.position.needsUpdate = true;
}

/* ---------- the run */
const G = {
  flock, world, lead: flock.lead, state: 'title', t: 0, scale: 1, shake: 0, freed: 0, best: store.get('best'), bestFlock: 0, count: 0, lap: 0, order: [0, 1, 2, 3, 4], k: 0, land: 0, s0: 0, end: 1e9,
  hold: false, aim: [0, 0], speed: 14, combo: 0, comboT: 0, gain: 0, gainT: 0, loss: 0, lossT: 0, rnd: Math.random, peak: 0,
  sfx: (n, ...a) => sound.sfx(n, ...a),
  warn(t) { sound.sfx('warn'); },
  splash(x, s) { for (let i = 0; i < 16; i++) bits.add(x + (Math.random() - 0.5) * 5, 0.4, s + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 12, 8 + Math.random() * 14, 0, i % 3 ? '#f2f6f6' : '#a9c4ca', 0.5, 0.9, 26); if (Math.abs(s - flock.lead.s) < 70) sound.sfx('splash'); },
  hoop(t) { G.chain = (G.chain || 0) + 1; join(5 + 2 * Math.min(5, G.chain), t.x, t.y, t.s, true); sound.sfx('hoop', G.chain); bits.burst(t.x, t.y, t.s, 16, GOLD, 9, 0.32, 24); },
};
const colorsNow = () => LANDS[G.land].birds;

function join(n, x, y, s, pop, spread = 1.5) { // n new birds, from a spot
  const cs = colorsNow(); let k = 0; for (let i = 0; i < n; i++) { if (flock.n < FULL) flock.add(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, s + (Math.random() - 0.5) * spread, cs[i % cs.length], true); k++; }
  G.freed += k; if (pop) { G.gain += k; G.gainT = 0.35; }
}
function say(html, cls = '', ms = 1500) { if (/big|land|huge/.test(cls)) for (const o of $('says').querySelectorAll('.big,.land')) o.remove(); const e = document.createElement('div'); e.className = 'say ' + cls; e.innerHTML = html; $('says').append(e); setTimeout(() => e.remove(), ms); }
let hintKey = ''; function hint(t) { if (t === hintKey) return; hintKey = t; const e = $('hint'); if (t) e.textContent = t; e.classList.toggle('on', !!t); }
const buzz = (n) => { if (touch) navigator.vibrate?.(n); };

function writeWord(text, width, n = flock.n, y = 10.5, d = -9) { flock.wx = 0; flock.wy = y; flock.wd = d; flock.write(lettering(text, n, width)); }
const aspect = () => innerWidth / innerHeight;

function toTitle() {
  world.clear(); world.setLand(0); world.mist(0); G.land = 0; G.state = 'title'; G.lap = 0; G.speed = 13; flock.lead.x = flock.lead.tx = 0; flock.lead.y = flock.lead.ty = 5; flock.reset(460, [...LANDS[0].birds, ...LANDS[1].birds]); flock.showLead = scarf.visible = true;
  world.decorOn = true; world.decorS = -10; world.decorEnd = 1e9; titleWord(); flock.scale = flock.wordScale; flock.word = 1; for (let i = 0; i < flock.n; i++) { flock.x[i] = flock.tx[i]; flock.y[i] = flock.ty[i] + 12; flock.s[i] = 9; }
}
function titleWord() { const a = aspect(); writeWord('FLOCK', Math.min(27, 33 * a), 460, a < 0.8 ? 14 : 12.6, -8); }

function begin() { // the falcon strikes, and off you go
  if (G.state === 'intro' || G.state === 'play') return; sound.start(); root.classList.add('playing'); root.classList.remove('over', 'paused'); G.paused = false;
  if (G.state === 'over') { toTitle(); }
  G.state = 'intro'; G.t = 0; G.freed = 0; G.peak = 0; G.homeN = 0; G.lands = 0; G.missed = 0; G.swipe = { x: 40, y: 15, s: flock.lead.s + 9, yaw: Math.PI / 2, pit: 0, rol: 0.3, k: 9, tuck: 0.25, flap: 0 }; flock.hawks.push(G.swipe); sound.sfx('cry', 1); hint('');
}
function startLand(s0) {
  G.land = G.order[G.k % 5]; const L = LANDS[G.land], n = G.lap * 5 + (G.k % 5); G.diff = n < 5 ? n * 0.2 : 0.8 + (n - 4) * 0.13; G.s0 = s0; G.end = s0 + L.len; G.stage = 'land';
  world.setLand(G.land, G.lap); layout(world, G.land, s0, G.rnd, () => flock.n, G.diff, n === 0); G.named = false;
}
const cruise = () => (G.stage === 'chase' ? 32 : 25.5 + Math.min(20, G.diff * 9)) ;

function gameOver() {
  G.state = 'over'; G.t = 0; hint(''); sound.sfx('over'); G.over = false; G.scale = 0.35; G.newBest = G.freed > G.best; if (G.newBest) { G.best = G.freed; store.set('best', G.best); } if (G.ship) { G.ship.kill(); G.ship = null; }
}
function thanks() { // everyone you freed comes back to write your score
  world.clear(); world.setLand(0); flock.rebase(flock.lead.s); G.land = 0; world.decorOn = true; world.decorS = 20; world.decorEnd = 1e9; const n = cl(G.freed, 110, 420), cs = LANDS.flatMap((l) => l.birds);
  flock.n = 0; for (let i = 0; i < n; i++) flock.add((Math.random() - 0.5) * 60, -6 - Math.random() * 20, -10 + Math.random() * 30, cs[(i * 7) % cs.length]); flock.ns = n; const a = aspect(), t = String(G.freed);
  writeWord(t, Math.min(8 * t.length, 31 * a), n, a < 0.8 ? 17 : 14, -8); flock.scale = flock.wordScale; flock.word = 1; G.over = true; flock.showLead = scarf.visible = false; root.classList.add('over'); root.classList.remove('playing');
  $('r-freed').textContent = G.freed.toLocaleString(); $('r-peak').textContent = G.peak; $('r-lands').textContent = G.lands + 1; $('r-best').textContent = G.best.toLocaleString(); $('r-new').hidden = !G.newBest; $('again').focus({ preventScroll: true });
}

/* ---------- the chase: every fifth land, the collector's airship */
function startChase(s0) { G.stage = 'chase'; G.land = 5; world.setLand(5); world.decorOn = true; world.decorS = s0 - 60; world.decorEnd = 1e9; G.s0 = s0; G.end = 1e9; G.ship = airship(world); G.C = { t: 0, D: 170, x: 0, y: 11, hits: 0, mode: 'in', toss: 1, ram: 0, lab: null, feed: 0 }; G.named = false; }
function chase(dt) {
  const C = G.C, L = flock.lead, sh = G.ship; if (!C) return; C.t += dt; const sway = 7.5 + C.hits * 1.8; let D = 74, tx = Math.sin(G.t * (0.75 + C.hits * 0.18)) * sway, ty = 13.5 + Math.sin(G.t * 1.1) * 2.5;
  if (C.mode === 'in' && C.t > 2.4) { C.mode = 'toss'; C.t = 0; sound.sfx('cry', 1); }
  if (C.mode === 'toss') {
    C.toss -= dt; if (C.toss < 0) { C.toss = Math.max(0.55, 1.15 - C.hits * 0.16 - G.lap * 0.08); const a = 5 + C.hits * 2; dart(world, C.x, C.y - 5, L.s + C.D - 14, 12 + C.hits * 3 + G.lap * 2, cl(L.x + (Math.random() - 0.5) * a, -15, 15), cl(L.y + (Math.random() - 0.5) * a, 4, 16)); sound.sfx('toss'); C.kick = 1; }
    if (C.t > 8.5) { C.mode = 'tired'; C.t = 0; sound.sfx('groan'); }
  }
  if (C.mode === 'tired') { D = 31; tx *= 0.75; ty = 10 + Math.sin(G.t * 1.4) * 2.4; if (!C.lab) { const h = world.prop('hoop', C.x, C.y, L.s + C.D, { k: 4 }); C.lab = { h, kill() { h.pool.drop(h); } }; } Object.assign(C.lab.h, { x: C.x, y: C.y, s: L.s + C.D - 21, k: C.D < 50 ? 3.6 + 0.35 * Math.sin(G.t * 7) + Math.max(0, C.D - 36) * 0.5 : 0.001 }); C.lab.h.pool.put(C.lab.h); if (C.D < 40) hint(touch ? 'Squeeze, and strike the tail' : 'Hold, and strike the tail');
    if (C.D < 36 && flock.q > 0.72 && Math.hypot(L.x - C.x, (L.y - C.y) * 0.8) < 5.2) { C.ram += dt; if (C.ram > 0.10) ram(); } else C.ram = 0; if (C.t > 7.5) { C.mode = 'toss'; C.t = 2; } } else if (C.lab) { C.lab.kill(); C.lab = null; hint(''); }
  if (C.mode === 'pop') { // she lists, vents, and settles into the cloud
    const u = C.t; C.py = (C.py ?? C.y) - (0.4 + u * u * 1.5) * dt * 4; C.D += dt * (4 + u * 5); sh.g.position.set(C.x + u * 2.4, C.py, -(L.s + C.D)); sh.g.rotation.x = -u * 0.10; sh.g.rotation.z = u * 0.16; sh.cage.rotation.z = Math.sin(u * 3) * 0.3; if (Math.random() < 0.8) bits.add(C.x + u * 2.4 + (Math.random() - 0.5) * 6, C.py + 2, L.s + C.D - 14 + Math.random() * 20, 0, 3, 10, DOWN[(Math.random() * 3) | 0], 0.7, 1.4, 1);
    if (u > 3.4) { sh.kill(); G.ship = null; G.C = null; goHome(); } return; }
  C.D += (D - C.D) * (1 - Math.exp(-dt * (C.mode === 'in' ? 1.4 : 2.3))); C.x += (tx - C.x) * (1 - Math.exp(-dt * 3)); C.y += (ty - C.y) * (1 - Math.exp(-dt * 3)); C.hurt = Math.max(0, (C.hurt || 0) - dt * 1.6); C.kick = Math.max(0, (C.kick || 0) - dt * 4);
  sh.g.position.set(C.x, C.y - 2, -(L.s + C.D)); sh.g.rotation.set(Math.sin(G.t * 0.8) * 0.03, cl(-(tx - C.x) * 0.05, -0.2, 0.2) + Math.sin(G.t * 0.45) * (C.mode === 'tired' ? 0.05 : 0.30), Math.sin(G.t * 0.9) * 0.05 + Math.sin(G.t * 26) * C.hurt * 0.07); sh.cage.rotation.z = Math.sin(G.t * 1.7) * 0.08;
  // birds to pick up on the way
  C.feed -= dt; if (C.feed < 0 && C.mode !== 'in') { C.feed = 1.5; const x = (Math.random() - 0.5) * 26, y = 5 + Math.random() * 11, c = LANDS[5].birds.map(rgb); for (let i = 0; i < 12; i++) flock.wild.push({ x: x + Math.sin(i * 0.6) * 2 + Math.random() * 1.6, y: y + Math.random() * 1.6, s: L.s + 150 + i * 1.6, p: i * 1.7, c: c[i % 3] }); }
}
function ram() {
  const C = G.C; C.hits++; C.ram = 0; C.hurt = 1; G.scale = 0.28; G.shake = 1.2; buzz(60); sound.sfx('smash', 1); sound.sfx('groan'); bits.burst(C.x, C.y, flock.lead.s + C.D - 16, 60, [...GOLD, ...DOWN], 22, 0.45, 26); join(20 + G.lap * 8, C.x, C.y - 8, flock.lead.s + C.D, true, 5); C.lab?.kill(); C.lab = null; hint('');
  if (C.hits >= 3) { C.mode = 'pop'; C.t = 0; const n = 160 + G.lap * 50; join(n, C.x, C.y - 12, flock.lead.s + C.D, true, 8); say('They’re free', 'big', 2400); sound.sfx('sink'); sound.sfx('fanfare'); for (let i = 0; i < 4; i++) bits.burst(C.x, C.y - 10 + i * 3, flock.lead.s + C.D, 40, DOWN, 24, 0.5, 26); } else { C.mode = 'toss'; C.t = 0; C.toss = 1.6; say(['', 'Two more', 'Once more'][C.hits], 'big', 1300); }
}
function goHome() { G.stage = 'home'; G.t = 0; G.treeS = flock.lead.s + 215; G.tree = home(world, G.treeS); G.sent = false; }
function atHome() {
  const L = flock.lead, d = G.treeS - L.s; if (!G.sent && d < 120) { G.sent = true; const n = flock.n, go = Math.max(0, Math.floor(n * 0.62)); G.homeN += go; say(`${go} birds home`, 'big', 2600); sound.sfx('fanfare'); for (let i = 0; i < go; i++) { const k = flock.n - 1, a = Math.random() * 6.28, r = 6 + Math.random() * 15, tx = Math.cos(a) * r, ty = 36 + Math.sin(a) * r * 0.7, T0 = 2.2 + Math.random() * 1.2; flock.loose.push({ x: flock.x[k], y: flock.y[k], s: flock.s[k], vx: (tx - flock.x[k]) / T0, vy: (ty - flock.y[k]) / T0, vs: (G.treeS - 14 - flock.s[k]) / T0, a: 0, w: 4, t: 0, life: T0, c: flock.c.slice(k * 3, k * 3 + 3), k: 1, g: 0 }); flock.n--; } }
  if (d < 22) { G.end = L.s + 4; G.stage = 'leave'; world.bank(G.end); }
}

/* ---------- one step */
function step(dt0) {
  G.scale += (1 - G.scale) * (1 - Math.exp(-dt0 * (G.scale < 1 ? 3.2 : 8))); const dt = Math.min(0.034, dt0) * (G.state === 'over' && G.over ? 1 : G.scale); G.t += dt; U.time.value += dt;
  const L = flock.lead, playing = G.state === 'play';
  if (G.state === 'title' || (G.state === 'over' && G.over)) { G.speed = 13; L.tx = G.aim[0] * 5; L.ty = (aspect() < 0.85 ? 5 : 7.4) + G.aim[1] * 1.4; flock.update(dt, G.speed, false, []); world.update(dt, L, G); if (G.over && G.t > 0) world.mist(Math.max(0, 1 - (G.t - 1) * 0.8)); bits.update(dt); return; }
  if (G.state === 'intro') {
    flock.update(dt, 13, false, []); world.update(dt, L, G); bits.update(dt); const x = 34 - (G.t - 0.25) * 92, p = G.swipe; p.x = x; p.y = 12.4 + (x / 34) ** 2 * 3; p.s = L.s + 8; p.flap = Math.sin(G.t * 9) * 0.35; p.rol = 0.25 + Math.sin(G.t * 3) * 0.2;
    for (let i = flock.n - 1; i >= 0; i--) if (flock.x[i] > x - 2 && flock.n > 12) { if (Math.random() < 0.25) bits.add(flock.x[i], flock.y[i], flock.s[i], -20, 4, 10, DOWN[i % 3], 0.4, 1.1, 5); flock.lose(i, 1, -1.6); if (Math.random() < 0.10) sound.sfx('lost'); }
    if (G.t > 0.62 && !G.said) { G.said = 1; G.shake = 0.4; say('Twelve got away', 'big', 2100); }
    if (G.t > 1.15) { flock.wordOn = false; flock.hawks.length = 0; G.said = 0; while (flock.n > 12) flock.lose(flock.n - 1); G.freed = 0; G.count = 12; G.lap = 0; G.k = 0; G.order = [0, 1, 2, 3, 4]; startLand(L.s + 20); G.named = true; G.state = 'play'; G.t = 0; hint(touch ? 'Drag to steer' : 'Move to steer'); }
    return;
  }
  // steering
  L.tx = cl(G.aim[0] * X * (aspect() < 0.85 ? 1.12 : 1.42), -X, X); L.ty = cl(lerp(YMIN, YMAX, (G.aim[1] + 0.74) / 1.36), YMIN, YMAX);
  const inMist = L.s > G.end - 6, want = inMist ? 30 : cruise() * (1 + 0.34 * flock.q); G.speed += (want - G.speed) * (1 - Math.exp(-dt * 4));
  const hold = G.hold && !inMist && playing; if (hold !== G.was) { sound.sfx(hold ? 'squeeze' : 'spread'); G.was = hold; if (hold) { G.squeezed = true; } }
  flock.update(dt, G.speed, hold, world.things); world.update(dt, L, G); if (playing) { collide(); collect(dt); }
  if (G.stage === 'chase') chase(dt); if (G.stage === 'home') atHome();
  passage(L); if (playing) lessons(L);
  if (flock.q > 0.5 && !calm && Math.random() < 0.7) { const a = Math.random() * 6.28; bits.add(L.x + Math.cos(a) * (6 + Math.random() * 9), L.y + Math.sin(a) * (4 + Math.random() * 7), L.s + 30, 0, 0, 0, '#e9e6de', 1, 0.8, 0, 1); }
  bits.update(dt); G.peak = Math.max(G.peak, flock.n);
  if (G.gainT > 0 && (G.gainT -= dt) <= 0 && G.gain) { if (G.gain > 3) say('+' + G.gain, G.gain > 24 ? 'plus huge' : 'plus', 1000); G.gain = 0; }
  if (G.lossT > 0 && (G.lossT -= dt) <= 0 && G.loss) { say('-' + G.loss, 'minus', 1000); G.loss = 0; }
  for (const m of [50, 100, 200, 300, 400, 500, 600, 800, 1000, 1200]) if (flock.n >= m && G.mile < m && playing) { G.mile = m; if (m >= 100) { say(`${m} birds`, 'big', 1500); sound.sfx('mile'); } } if (flock.n < G.mile * 0.5) G.mile = flock.n;
}

// between lands: into the white, where the flock spells how many you are
function passage(L) {
  if (flock.wordOn && L.s > G.wordEnd) flock.wordOn = false;
  const p = L.s - G.end; if (p < -40) { if (G.mistOn) { const k = 1 - sm(G.s0 - 55, G.s0 + 12, L.s); world.mist(k); if (k <= 0) G.mistOn = false; } if (!G.named && L.s > G.s0 - 14) { G.named = true; sound.sfx('drop'); const nm = LANDS[G.land].name; say(nm + (G.lap && G.stage === 'land' ? `<small>Round ${G.lap + 1}</small>` : ''), 'land', 2600); } return; }
  world.mist(sm(-34, 8, p)); G.mistOn = true;
  if (p > 14 && !G.swap) {
    G.swap = true; const next = G.stage === 'leave' ? 'lap' : 'land'; world.clear(); if (G.tree) { scene.remove(G.tree.mesh); G.tree.mesh.geometry.dispose(); G.tree = null; } G.chain = 0;
    flock.rebase(L.s); if (G.stage === 'land') G.lands++;
    if (flock.n >= 40) { const a = aspect(), t = String(flock.n); writeWord(t, Math.min(t.length * 7.5, 27 * a), flock.n, 10.5, -7); }
    const s0 = 112; if (next === 'lap') { G.lap++; G.k = 0; const o = G.order; do { o.sort(() => Math.random() - 0.5); } while (o[0] === 4 && G.lap < 2); startLand(s0); } else if (++G.k >= 5) startChase(s0); else startLand(s0);
    world.decorS = s0 - 30; G.swap = false; if (G.stage !== 'chase') G.end = G.s0 + LANDS[G.land].len; world.mist(1); G.wordEnd = s0 - 38; sound.sfx('land');
  }
}
function lessons(L) {
  const E = world.lesson; if (G.lap || G.land || !E) { if (hintKey && G.stage === 'land') hint(''); return; }
  const h = touch ? 'Hold with a second finger' : 'Hold the mouse button';
  if (G.t < 3.4) return; if (E.gate && L.s > E.gate - 62 && L.s < E.gate) hint(flock.q > 0.6 ? 'Hold it' : `${h} to squeeze through`); else if (E.gate && L.s > E.gate && L.s < E.gate + 42) hint('Let go to spread out and catch more'); else if (E.cage && L.s > E.cage - 58 && L.s < E.cage) hint(flock.q > 0.6 ? 'Hold it' : 'Squeeze, and break the cage'); else hint('');
}

let uid = 1; const TAKES = { gate: 0.55, falcon: 0.20, ball: 0.20, pole: 0.17, mill: 0.22, whale: 0.26, spout: 0.20, gondola: 0.22 };
function collide() {
  const L = flock.lead, near = []; for (const t of world.things) if (t.hit && Math.abs(t.s - L.s) < 34) near.push(t); if (!near.length && flock.n) return; const tail = flock.tail;
  for (const t of near) {
    if (t.kind === 'cage') { hitCage(t); continue; } if (t.kind === 'hoop') continue;
    t.cap ??= Math.max(4 + Math.round(G.diff * 12), Math.round(flock.n * (TAKES[t.kind] || 0.2) * (0.75 + G.diff * 0.55)));   // no one trap can take everybody
    let hits = 0; for (let i = flock.n - 1; i >= 0 && (t.lost || 0) + hits < t.cap; i--) if (Math.abs(flock.s[i] - t.s) < t.zr + 0.25 && t.hit(flock.x[i], flock.y[i], flock.s[i])) { knock(i); hits++; }
    if (hits) t.lost = (t.lost || 0) + hits;
    if (!t.leadHit && Math.abs(L.s - t.s) < t.zr + 0.3 && t.hit(L.x, L.y, L.s)) { t.leadHit = true; G.shake = Math.max(G.shake, 0.9); buzz(40); sound.sfx('bonk'); if (!flock.n) return gameOver(); const k = Math.min(flock.n, 3 + Math.floor(G.diff * 5 + flock.n * 0.05)); for (let i = 0; i < k; i++) knock(0); t.lost = (t.lost || 0) + k; }
    if (t.kind === 'gate' && !t.judged && L.s - t.s > tail + 3) { t.judged = true; if (!t.lost) { G.clean = (G.clean || 0) + 1; const n = 6 + Math.min(20, G.clean * 3); join(n, L.x, L.y, L.s - 3, true, 3); say(G.clean > 1 ? `Clean x${G.clean}` : 'Clean', 'clean', 1100); sound.sfx('clean', G.clean); } else G.clean = 0; }
  }
}
function knock(i) { if (flock.calm < 1.6 && !flock.waves.some((w) => w.r < 3)) flock.ripple(flock.x[i], flock.y[i], 1); if (bits && Math.random() < 0.8) for (let k = 0; k < 2; k++) bits.add(flock.x[i], flock.y[i], flock.s[i], (Math.random() - 0.5) * 8, Math.random() * 6, G.speed * 0.6, DOWN[(Math.random() * 3) | 0], 0.36, 1.2, 4); flock.lose(i, 0.8); G.loss++; G.lossT = 0.3; if (G.loss % 3 === 1) sound.sfx('lost'); }
function hitCage(t) {
  const L = flock.lead; if (t.dead || Math.abs(t.s - L.s) > 30) return; t.id ??= uid++;
  let hit = 0, lost = 0; for (let i = flock.n - 1; i >= 0 && t.hp > 0; i--) if (flock.m[i] !== t.id && t.hit(flock.x[i], flock.y[i], flock.s[i])) { flock.m[i] = t.id; if (flock.q > 0.5) { t.hp--; hit++; } else { if (Math.random() < 0.3) { knock(i); lost++; } } }
  if (hit) { t.shake = 1; sound.sfx('tick', 1 - t.hp / t.max); G.shake = Math.max(G.shake, 0.25); for (let i = 0; i < Math.min(3, hit); i++) bits.add(t.x + (Math.random() - 0.5) * 5, t.y + (Math.random() - 0.5) * 5, t.s - 3, (Math.random() - 0.5) * 12, 6, 14, '#ffe2a8', 0.3, 0.5); }
  if (t.hp <= 0 && !t.dead) { t.dead = true; const n = Math.round(Math.min(t.max * (t.big > 1 ? 0.95 : 0.8), t.big > 1 ? 180 : 90) + 4); join(n, t.x, t.y, t.s, true, 6 * t.big); G.scale = t.big > 1 ? 0.22 : 0.4; G.shake = t.big > 1 ? 1.4 : 0.9; buzz(50); sound.sfx('smash', t.big); bits.burst(t.x, t.y, t.s, 46 * t.big, GOLD, 21, 0.42, G.speed); bits.burst(t.x, t.y + 4, t.s, 26, DOWN, 14, 0.5, G.speed); }
}
function collect(dt) {
  const L = flock.lead, w = flock.wild, rx = flock.reachX, ry = flock.reachY, tl = flock.tail; G.comboT -= dt; if (G.comboT < 0) G.combo = 0;
  for (let i = w.length - 1; i >= 0; i--) { const b = w[i]; if (b.s > L.s + 1.5 || b.s < L.s - tl - 1) continue; const k = Math.min(88, Math.max(0, (L.s - b.s) * 2)) | 0, dx = (b.x - flock.hx[k]) / rx, dy = (b.y - flock.hy[k]) / ry; const hit = dx * dx + dy * dy < 0.72 || flock.touch(b.x, b.y, b.s, 2.3); if (!hit && dx * dx + dy * dy < 2.2) { b.x -= dx * rx * dt * 3; b.y -= dy * ry * dt * 3; } if (hit) { if (flock.n < FULL) flock.add(b.x, b.y, b.s, b.c, true); G.freed++; G.combo++; G.comboT = 0.9; sound.sfx('join', G.combo); bits.add(b.x, b.y, b.s, 0, 5, G.speed, '#fff1d0', 0.3, 0.5, 4); w[i] = w[w.length - 1]; w.pop(); } }
}

/* ---------- camera */
const camP = { x: 0, y: 11, back: 17, fov: 54, lx: 0, ly: 8 };
function camera(dt) {
  const L = flock.lead, a = aspect(), port = a < 0.85, big = Math.min(1, flock.wideR / 11), show = G.state === 'title' || G.state === 'intro' || (G.state === 'over' && G.over), mist = flock.word;
  const back = show ? 19 : 18 + big * 10.5 + (port ? 5 : 0) - flock.q * 2.2, fov = (port ? 72 : 54) + (calm ? 0 : flock.q * 9), fx = port ? 0.72 : 0.26, e = 1 - Math.exp(-dt * 6);
  const wx = show ? 0 : lerp(L.x * fx, 0, mist), wy = show ? 9.6 : lerp(12.6 + L.y * 0.30 + big * 4.2, 11, mist), lx = show ? 0 : lerp(L.x * (port ? 0.78 : 0.32), 0, mist), ly = show ? 10.2 : lerp(4.6 + L.y * 0.32, 10.2, mist);
  camP.x += (wx - camP.x) * e; camP.y += (wy - camP.y) * e; camP.back += (back - camP.back) * e * 0.6; camP.fov += (fov - camP.fov) * e; camP.lx += (lx - camP.lx) * e; camP.ly += (ly - camP.ly) * e;
  // thread the camera through whichever gate the flock has just used
  let gx = camP.x, gy = camP.y; if (!show) for (const t of world.things) if (t.kind === 'gate') { const d = t.s - (L.s - camP.back); if (d < -3 || d > camP.back + 8) continue; let h = t.via; if (!h || L.s < t.s) { let m = 1e9; for (const o of t.holes) { const k = (o.x - L.x) ** 2 + (o.y - L.y) ** 2; if (k < m) { m = k; h = o; } } t.via = h; } const w = d > 0 ? sm(17, 2.5, d) : sm(-3, 0, d); gx = lerp(gx, h.x, w); gy = lerp(gy, h.y + 0.6, w); }
  U.near.value = camP.back * 0.84; G.shake *= Math.exp(-dt * 5); const s = calm ? 0 : G.shake, t = performance.now() * 0.001; cam.position.set(gx + Math.sin(t * 61) * s * 0.4, gy + Math.sin(t * 73) * s * 0.4, -(L.s - camP.back)); cam.up.set(calm ? 0 : -L.vx * 0.0022, 1, 0); cam.lookAt(camP.lx, camP.ly, -(L.s + 24)); if (Math.abs(cam.fov - camP.fov) > 0.02 || cam.aspect !== a) { cam.fov = camP.fov; cam.aspect = a; cam.updateProjectionMatrix(); }
  world.sky.position.copy(cam.position); sun.target.position.set(L.x * 0.5, 0, -(L.s + 16)); sun.position.copy(sun.target.position).addScaledVector(SUN, 110);
}
function hud() {
  if (G.state === 'title') return; const n = flock.n; if (G.shown !== n) { const up = n > (G.shown || 0); $('n').textContent = n; const e = $('count'); if (Math.abs(n - (G.shown || 0)) > 0) { e.classList.remove('up', 'down'); void e.offsetWidth; e.classList.add(up ? 'up' : 'down'); } G.shown = n; } if (G.shownF !== G.freed) { G.shownF = G.freed; $('freed').textContent = G.freed.toLocaleString(); }
}

/* ---------- controls */
function point(x, y) { G.aim[0] = cl((x / innerWidth) * 2 - 1, -1, 1); G.aim[1] = cl(1 - (y / innerHeight) * 2, -1, 1); }
const fingers = new Map(); let keys = {};
const view = $('view');
view.addEventListener('pointerdown', (e) => {
  if (G.state === 'title') return begin(); if (e.pointerType !== 'touch') { if (e.button === 0) G.hold = true; point(e.clientX, e.clientY); return; }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, main: ![...fingers.values()].some((f) => f.main) }); G.hold = fingers.size > 1 || G.pad;
});
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') return point(e.clientX, e.clientY); const f = fingers.get(e.pointerId); if (!f) return;
  if (f.main) { const k = 3.1 / Math.min(innerWidth, 620); G.aim[0] = cl(G.aim[0] + (e.clientX - f.x) * k, -1, 1); G.aim[1] = cl(G.aim[1] - (e.clientY - f.y) * k * 1.05, -1, 1); } f.x = e.clientX; f.y = e.clientY;
}, { passive: true });
const up = (e) => { if (e.pointerType !== 'touch') { G.hold = false; return; } const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.main) { const o = fingers.values().next().value; if (o) o.main = true; } G.hold = fingers.size > 1 || G.pad; };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', () => { G.hold = false; keys = {}; fingers.clear(); });
$('pad').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); G.pad = G.hold = true; $('pad').setPointerCapture(e.pointerId); }); for (const k of ['pointerup', 'pointercancel']) $('pad').addEventListener(k, () => { G.pad = false; G.hold = fingers.size > 1; });
view.addEventListener('contextmenu', (e) => e.preventDefault()); $('pad').addEventListener('contextmenu', (e) => e.preventDefault());
const DIR = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, btn = e.target.closest?.('button');
  if (DIR[k]) { keys[k] = 1; e.preventDefault(); } else if (k === ' ' || k === 'Shift') { if (btn && k === ' ' && G.state !== 'play') return; e.preventDefault(); if (G.state === 'title' || (G.state === 'over' && G.over)) begin(); else G.hold = true; } else if (k === 'Enter' && !btn) { if (G.state !== 'play') begin(); } else if (k === 'p' || k === 'Escape') pause(); else if (k === 'm') mute(); else if (k === 'r' && G.state === 'over' && G.over) begin();
});
addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; delete keys[k]; if (k === ' ' || k === 'Shift') G.hold = false; });
function steerKeys(dt) { let x = 0, y = 0; for (const k in keys) { x += DIR[k][0]; y += DIR[k][1]; } if (x || y) { G.aim[0] = cl(G.aim[0] + x * dt * 2.1, -0.9, 0.9); G.aim[1] = cl(G.aim[1] + y * dt * 2.1, -0.92, 0.92); } }
function pause(p = !G.paused) { if (G.state !== 'play' && p) return; G.paused = p; root.classList.toggle('paused', p); sound.sleep(p); $('pause').setAttribute('aria-label', p ? 'Resume' : 'Pause'); if (p) $('resume').focus({ preventScroll: true }); }
function mute() { const m = sound.toggle(); $('mute').setAttribute('aria-pressed', m); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); }
$('go').addEventListener('click', begin); $('again').addEventListener('click', begin); $('pause').addEventListener('click', () => { pause(); $('pause').blur(); }); $('resume').addEventListener('click', () => pause(false)); $('mute').addEventListener('click', () => { mute(); $('mute').blur(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play') pause(true); sound.sleep(true); } else if (!G.paused) sound.sleep(false); });

/* ---------- run it, at whatever resolution keeps it smooth */
let pr = Math.min(devicePixelRatio || 1, touch ? 2 : 1.75), maxPr = pr, last = 0, slow = 0, cnt = 0;
function fit() { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); if (G.state === 'title') titleWord(); } addEventListener('resize', fit);
function pace(dt) { slow += dt; if (++cnt < 50) return; const m = slow / cnt * 1000; slow = cnt = 0; if (m > 19.5 && pr > 0.6) { pr = Math.max(0.6, pr * 0.86); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); G.fast = 0; } else if (m < 17.2 && pr < maxPr) { if (++G.fast > 6) { G.fast = 0; pr = Math.min(maxPr, pr * 1.08); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); } } }
function render(dt) { flock.scale += ((flock.wordOn ? flock.wordScale : 0.28 + 0.60 * Math.exp(-flock.ns / 105)) - flock.scale) * Math.min(1, dt * 4); camera(dt); flock.draw(G.speed); drawScarf(); renderer.render(scene, cam); hud(); }
function overStep(dt) { if (G.state === 'over' && !G.over) { world.mist(sm(0.25, 0.75, G.t)); if (G.t > 0.8) { G.t = 0; thanks(); } } }
function frame(now) {
  requestAnimationFrame(frame); if (G.manual) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (G.paused) return; steerKeys(dt); step(dt); overStep(dt); render(dt); pace(dt); sound.update(G, dt);
}
Promise.race([Promise.all([document.fonts?.load('600 40px Jost'), document.fonts?.load('500 40px Jost')]), new Promise((r) => setTimeout(r, 1500))]).then(() => { toTitle(); fit(); root.classList.add('ready'); requestAnimationFrame(frame); });
const pv = new T.Vector3(); window.flockGame = { tools: { wall, falcon, cage }, project: (o) => { cam.updateMatrixWorld(); return pv.set(o.x, o.y, -o.s).project(cam); }, G, step, render, overStep, begin, flock, world, renderer, get pr() { return pr; }, startLand, startChase, thanks, gameOver };
