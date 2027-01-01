// Ink Beasts. Draw a beast, dot its eye, and see how far it gets before the
// scroll is rolled up behind it.
import { Painter, Mesh, BRUSH, WASH, DOT, SOFT, BLEED, DROP, RING, FILL, PAPER, INK, CINNABAR, AZURE, GOLD, PIGMENT, mix, hex } from './paint.js';
import { Scene } from './scene.js';
import { Land, PLACES, METRE, rng } from './land.js';
import { Beast } from './beast.js';
import { makeRig, nameOf, lengthOf, resample } from './rig.js';
import { write } from './letters.js';
import { Sound } from './audio.js';
const $ = (s) => document.getElementById(s), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, TAU = Math.PI * 2, ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const FULL = 1600, JAR = 1800, NIB = 6.4, DROPS = { small: 80, big: 270, pot: 160, friend: 160, least: 750 }; // how much ink there is, and what each find is worth
let pt, scene, land; const snd = new Sound(), mA = new Mesh(16384), mB = new Mesh(4096), mC = new Mesh(2048);
const view = { x: 0, y: -120, w: 900, h: 520 }, G = { state: 'open', t: 0, slow: 1, ink: FULL, brush: 0, paint: 0, strokes: [], eye: null, roll: -1e6, rollV: 0, runT: 0, left: 0, right: 1, manual: false, bloom: { x: 0, y: 0, r: 0, done: false }, place: '', hints: {}, closeT: 0, dist: 0 };
let hero = null, herd = [], sleepers = [], letters = [], bits = [], marks = [], stain = null, pen = null, heroName = '', idle = 0, lastPen = 0, turnL = 0, turnR = 0, demo = null, popped = 0;
const save = (() => { try { return JSON.parse(localStorage.getItem('inkbeasts')) || {}; } catch { return {}; } })(); save.past = save.past || []; save.kinds = save.kinds || {}; save.best = save.best || 0; save.runs = save.runs || 0; save.did = save.did || {};
const keep = () => { try { localStorage.setItem('inkbeasts', JSON.stringify(save)); } catch { /* private window */ } };

/* ---- the sheet: how much of the land we see ---- */
let CWd = 0, CHt = 0, sharp = 1, unfit = true;
const frame = () => { const a = CWd / CHt; return a; };
function zoomFor(s) { const a = frame(); if (s === 'draw') { const h = Math.max(440, 400 / a); return { h: Math.min(h, 1000) }; } const H = hero ? hero.r.size : 200; let h = clamp(590 + H * 0.75, 660, 1000); if (a < 1) h = clamp((520 + H * 0.35) / a, 760, 1500); return { h }; }
function fit() { CWd = innerWidth; CHt = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2) * sharp; pt.size(CWd, CHt, dpr); unfit = false; }
const toWorld = (e) => [view.x + (e.clientX / CWd - 0.5) * view.w, view.y + (e.clientY / CHt - 0.5) * view.h];
const border = () => clamp(CHt * 0.034, 14, 30);

/* ---- a blank page ---- */
function fresh() {
  const seed = (Math.random() * 1e9) | 0; land = new Land(seed); land.to(9000); if (scene) scene.reset(land); else scene = new Scene(pt, land); hero = null; herd = []; bits = []; marks = []; stain = null; pen = null; G.strokes = []; G.eye = null; G.ink = FULL; G.brush = 0; G.paint = 0; G.bloom = { x: 0, y: 0, r: 0, done: false }; G.slow = 1; G.place = ''; G.runT = 0; G.dist = 0; shot = null; G.fear = 0; G.roll = -1e6; idle = 0; demo = null;
  const z = zoomFor('draw'); view.h = z.h; view.w = z.h * frame(); view.x = 0; view.y = -view.h * 0.16; G.state = 'draw'; G.said = {};
  // everyone who came before is asleep where the scroll caught them
  sleepers = save.past.map((p) => ({ ...p })).sort((a, b) => a.x - b.x); let last = 900; for (const s of sleepers) { s.x = Math.max(s.x, last + 260); last = s.x; s.b = null; }
  title(); ui();
}
function title() { letters = []; const h = Math.min(view.w * 0.13, view.h * 0.20); for (const l of write('Ink Beasts', 0, view.y - view.h * 0.19 + h * 0.5, h)) letters.push({ ...l, t: letters.length * 0.085, b: null, off: false }); letters.age = 0; }

/* ---- drawing ---- */
function down(e) {
  if (e.button > 0 || pen || e.target.closest('button, a, .card')) return; snd.start(); if (G.state !== 'draw' && G.state !== 'run') return; e.preventDefault(); const [x, y] = toWorld(e); demo = null; idle = 0;
  pen = { id: e.pointerId, t: performance.now(), sx: e.clientX, sy: e.clientY, x, y, w: NIB * 0.7, p: [], len: 0, ink: G.brush, far: 0, kind: e.pointerType, pr: e.pressure }; add(x, y, e);
}
function add(x, y, e, k = 0.62) {
  const p = pen.p, l = p[p.length - 1]; if (l) { x = l[0] + (x - l[0]) * k; y = l[1] + (y - l[1]) * k; const d = hyp(x - l[0], y - l[1]); if (d < 1.1) return; const now = performance.now(), v = d / Math.max(4, now - pen.lt) * 1000 / (view.h / 520); pen.lt = now; const pr = pen.kind === 'pen' && e.pressure ? 0.5 + e.pressure : 1.18 - Math.min(0.5, v / 2600); pen.w += (NIB * pr - pen.w) * 0.25; if (G.ink <= 0) { pen.dry = true; return; } const cost = d * (G.state === 'run' ? 1 : 0.7); G.ink = Math.max(0, G.ink - cost); if (pen.ink) { G.paint -= cost; if (G.paint <= 0) { G.brush = 0; } } pen.len += d; p.push([x, y, pen.w]); snd.scratch(v); }
  else { pen.lt = performance.now(); p.push([x, y, pen.w]); }
}
function move(e) { if (!pen || e.pointerId !== pen.id) return; const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of list.length ? list : [e]) { pen.far = Math.max(pen.far, hyp(q.clientX - pen.sx, q.clientY - pen.sy)); add(...toWorld(q), q); } }
function up(e) {
  if (!pen || (e && e.pointerId !== pen.id)) return; if (e && pen.far > 7) add(...toWorld(e), e, 1); const s = pen; pen = null; lastPen = G.t; snd.scratch(0); const tap = s.far < 7 && performance.now() - s.t < 420;
  if (tap) { G.ink = Math.min(JAR, G.ink + s.len); if (G.state === 'run') return leap(); if (G.strokes.length && near(s.x, s.y)) return wake(s.x, s.y); }
  if (!tap) s.p = even(s.p); if (G.state === 'draw') { if (tap) s.p = [[s.x, s.y, NIB * 1.1], [s.x + 1, s.y + 0.5, NIB * 1.1]]; if (!tap && s.len < 3) return; const st = { ink: s.ink, p: s.p, born: G.t }; G.strokes.push(st); if (letters.some((l) => !l.off)) scatter(); ui(); return; }
  if (G.state === 'run' && hero && s.len > 8) graft(s);
}
const even = (p) => { for (let i = 1; i < p.length; i++) if (hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) > 7) return resample(p, 4); return p; }; // a quick flick leaves few points
const allInk = () => G.strokes.reduce((a, s) => a + lengthOf(s.p), 0);
// is this spot on the beast? (on a line, or inside one)
function near(x, y) { if (allInk() < 34) return false; let b = 1e9, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const ang = []; for (const s of G.strokes) for (const p of s.p) { b = Math.min(b, hyp(p[0] - x, p[1] - y)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); ang.push(Math.atan2(p[1] - y, p[0] - x)); } if (b < 22) return true; if (x < x0 || x > x1 || y < y0 || y > y1) return false; const q = new Set(ang.map((a) => Math.floor((a + Math.PI) / TAU * 12))); return q.size >= 10; }
function guessEye() { const P = G.strokes.flatMap((s) => s.p); if (!P.length) return null; let cx = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { cx += p[0] / P.length; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0); let b = null, bs = -1e9; for (const p of P) { const s = (y1 - p[1]) / Math.max(w, h) + Math.abs(p[0] - cx) / Math.max(w, h) * 0.9 + (p[0] > cx ? 0.03 : 0); if (s > bs) { bs = s; b = p; } } const near_ = P.filter((p) => hyp(p[0] - b[0], p[1] - b[1]) < Math.max(w, h) * 0.22); let mx = 0, my = 0; for (const p of near_) { mx += p[0] / near_.length; my += p[1] / near_.length; } return { x: lerp(b[0], mx, 0.75), y: lerp(b[1], my, 0.75) }; }
function undo() { if (G.state !== 'draw' || !G.strokes.length) return; const s = G.strokes.pop(); G.ink = Math.min(FULL, G.ink + lengthOf(s.p) * 0.7); snd.tick(); ui(); }

/* ---- the eye goes in, and it wakes ---- */
function wake(x, y) {
  let st = G.strokes.map((s) => ({ ink: s.ink, p: s.p.map((p) => [...p]), born: s.born })), box = boxOf(st), k = 1; const big = Math.max(box.x1 - box.x0, box.y1 - box.y0); if (big > 400) k = 400 / big; else if (big < 46) k = 46 / Math.max(6, big); const mx = (box.x0 + box.x1) / 2;
  const r0 = makeRig(st, { x, y }); if (!r0) return; const foot = Math.max(...st.flatMap((s) => s.p.map((p) => p[1]))), flipped = x < mx - (box.x1 - box.x0) * 0.03;
  // set the page so the beast is standing on the ground that is about to appear
  const gy = land.height(mx), dy = gy - 3 - foot; for (const s of st) for (const p of s.p) p[1] += dy; for (const l of letters) { if (l.b) { l.b.y += dy; if (l.b.N) for (const p of l.b.N) { p.y += dy; p.oy += dy; } } l.eye.y += dy; for (const s of l.strokes) for (const p of s.p) p[1] += dy; } for (const b of bits) b.y += dy; y += dy; view.y += dy;
  stain = new Mesh(2048); for (const s of st) { stain.line(s.p, PIGMENT[s.ink || 0], 0.10, { dry: 0.2, seed: 0.3 }); stain.stroke(s.p.length, (i) => s.p[i][0], (i) => s.p[i][1], (i) => s.p[i][2] * 3, PIGMENT[s.ink || 0], 0.10, { kind: BLEED }); }
  if (k !== 1) for (const s of st) for (const p of s.p) { p[0] = mx + (p[0] - mx) * k; p[1] = gy - 3 + (p[1] - gy + 3) * k; p[2] = clamp(p[2] * Math.sqrt(k), 3, 9); } const ex = mx + (x - mx) * k, ey = gy - 3 + (y - gy + 3) * k;
  const r = makeRig(st, { x: ex, y: ey }), nm = nameOf(r); heroName = nm.name; G.kind = nm.kind; hero = new Beast(r, r.shift.x, 0); hero.y = r.shift.y; hero.plant(); if (hero.snake) { hero.N = null; hero.layOut(0); } hero.pace = 0; hero.wake = 0; hero.flipped = flipped; hero.mine = true;
  G.ink = Math.max(G.ink, DROPS.least); G.state = 'run'; G.runT = 0; G.zoom0 = { h: view.h, x: view.x, y: view.y }; G.bloom = { x, y, r: 0, done: false }; G.roll = hero.x - 1250; G.best0 = save.best; hero.best = hero.x; G.x0 = hero.x; G.eyeAt = [x, y]; letters.forEach((l) => { l.off = true; }); scatter();
  splash(x, y, 16, INK, 220); marks.push({ t: 'ring', x, y, r: 12, age: 0, life: 0.9 }); snd.wake(hero); ui(); root.classList.add('woke');
  setTimeout(() => say(heroName, 'name'), 900);
}
const boxOf = (st) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of st) for (const p of s.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return { x0, y0, x1, y1 }; };

/* ---- draw on it while it runs, or draw the ground it needs ---- */
function graft(s) {
  hero.pose(); const r = hero.r; let best = 1e9, bi = null, endD = [1e9, 1e9]; for (let i = 0; i < r.strokes.length; i++) { const o = hero.out[i]; for (let k = 0; k < o.length; k += 2) for (let j = 0; j < s.p.length; j += (s.p.length > 60 ? 2 : 1)) { const d = hyp(o[k] - s.p[j][0], o[k + 1] - s.p[j][1]); if (d < best) { best = d; bi = { i, k: k / 2, j }; } } } const q = s.p; for (let i = 0; i < r.strokes.length; i++) { const o = hero.out[i]; for (let k = 0; k < o.length; k += 2) { endD[0] = Math.min(endD[0], hyp(o[k] - q[0][0], o[k + 1] - q[0][1])); endD[1] = Math.min(endD[1], hyp(o[k] - q[q.length - 1][0], o[k + 1] - q[q.length - 1][1])); } }
  const wide = Math.abs(q[q.length - 1][0] - q[0][0]), past = endD[0] > 34 && endD[1] > 34 && s.len > r.size * 1.15 && wide > s.len * 0.6; const on = q[0][0] < q[q.length - 1][0] ? q[0] : q[q.length - 1], off = on === q[0] ? q[q.length - 1] : q[0], path = off[0] > hero.x + r.right + Math.max(60, r.w * 0.3) && on[1] > hero.y + r.bottom - Math.max(26, r.h * 0.3) && wide > s.len * 0.5; // a line from its feet out across the land is somewhere to walk
  const mid = q.reduce((a, p) => a + p[0], 0) / q.length, over = mid > hero.x + r.left && mid < hero.x + r.right; if (best > (over ? 62 : 20) || past || path) return bridge(s);
  const o = hero.out[bi.i], P = [o[bi.k * 2], o[bi.k * 2 + 1]], Q = r.strokes[bi.i].p[bi.k], a = hero.snake || (r.strokes[bi.i].b[bi.k].l <= -2) ? 0 : -hero.a, c = Math.cos(a), sn = Math.sin(a); const rest = q.map((p) => { const dx = p[0] - P[0], dy = p[1] - P[1]; return [Q[0] + dx * c - dy * sn, Q[1] + dx * sn + dy * c, p[2]]; });
  const strokes = [...r.strokes.map((t) => ({ ink: t.ink, p: t.p.map((p) => [...p]), born: t.born })), { ink: s.ink, p: rest, born: G.t }]; const nr = makeRig(strokes, r.eye, { keep: true, was: r.bottom }); if (!nr) return; const ca = Math.cos(hero.a), sa = Math.sin(hero.a), was = hero.feet; hero.x += nr.shift.x * ca - nr.shift.y * sa; hero.y += nr.shift.x * sa + nr.shift.y * ca; hero.fit(nr); if (!hero.snake) { const low = land.at(hero.x, hero.y).y; if (hero.y + nr.bottom > low + 30) hero.lift_ = 1; }
  const nm = nameOf(nr); if (nm.kind !== G.kind) { G.kind = nm.kind; heroName = nm.name; say(heroName, 'name'); } for (let i = 0; i < 10; i++) { const p = q[(Math.random() * q.length) | 0]; splash(p[0], p[1], 1, PIGMENT[s.ink], 130); } hero.sv += 5; snd.graft(s.ink, s.len); G.hints.graft = true; hero.boost = Math.max(hero.boost, 0.8);
}
function bridge(s) { const q = []; let l = null; for (const p of s.p) { if (!l || hyp(p[0] - l[0], p[1] - l[1]) > 9) { q.push([p[0], p[1]]); l = p; } } if (q.length < 2) return; const e = s.p[s.p.length - 1]; q.push([e[0], e[1]]); if (q[0][0] > q[q.length - 1][0]) { q.reverse(); s.p = [...s.p].reverse(); } cling(q, s.p, 0, -1); cling(q, s.p, 1, 1); let x0 = 1e9, x1 = -1e9; for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } land.bridges.push({ p: q, x0, x1, draw: s.p, ink: s.ink, born: G.t }); snd.graft(0, s.len); if (!G.hints.bridge) { G.bridged = G.runT; $('hint').classList.remove('on'); } G.hints.bridge = true; const g = land.gates.find((k) => k.x1 > x0 && k.x0 < x1); if (g && !save.did[g.t]) { save.did[g.t] = 1; keep(); } }
// the ends of a path reach for the ground if it is close by, so it is easy to step on and off
function cling(q, draw, end, d) {
  const e = end ? q[q.length - 1] : q[0], dry = (x) => land.cloud(x) === land.cloud(x), g0 = land.height(e[0]), up = g0 - e[1]; let to = null;
  if (!dry(e[0]) && up > -14 && up < 6) return; if (!dry(e[0]) && up >= 6 && up < 70) to = e[0] + d * Math.max(16, up * 1.5); else for (let k = 8; k <= 110 && to === null; k += 8) { const x = e[0] + d * k, h = land.height(x); if (!dry(x) && Math.abs(h - e[1]) < 74) to = x + d * 12; }
  if (to === null || dry(to)) return; const p = [to, land.height(to) - 1], m = [(e[0] + to) / 2, (e[1] + p[1]) / 2 - 1]; if (Math.abs(p[1] - e[1]) > 90) return; if (end) { q.push(p); draw.push([...m, NIB * 0.9], [...p, NIB * 0.6]); } else { q.unshift(p); draw.unshift([...p, NIB * 0.6], [...m, NIB * 0.9]); }
}
function leap() { if (!hero || G.runT < 0.9) return; G.hints.leap = true; if (hero.snake) { if (hero.nOn > 3) { hero.N[0].oy = hero.N[0].y + 7.5; hero.vx += 60; hero.say('jump', hero.x, hero.y, 0.5); } return; } if (hero.lift > 0.3 && hero.st > 0.15 && !hero.fly) { hero.fly = true; hero.vy = Math.min(hero.vy, -330); hero.y -= 2; hero.cool = 0.3; hero.say('flap', hero.x, hero.y); return; } if ((hero.nOn || hero.touch > 0.5) && hero.cool < 0.25) { const h = Math.max(34, hero.hJump * 1.25); hero.vy = -Math.sqrt(2 * hero.g * h); hero.y -= 2; hero.cool = 0.4; hero.sv += 6; hero.vx += 30; hero.say('jump', hero.x, hero.feet, h / 110); } else if (hero.sub > 0.1) { hero.vy = -330; hero.vx += 60; hero.say('splash', hero.x, hero.feet, 0.5); } }

/* ---- title letters get up and run away ---- */
function scatter() { let i = 0; for (const l of letters) { if (l.off && l.b) continue; if (l.b || l.gone) continue; l.off = true; l.wait = 0.10 * i++; } }
function letterStep(dt) {
  letters.age = (letters.age || 0) + dt; for (const l of letters) { if (!l.off || l.gone) continue; l.wait -= dt; if (l.wait > 0) continue; if (!l.b) { const r = makeRig(l.strokes, l.eye); l.b = new Beast(r, r.shift.x, 0); l.b.y = r.shift.y; l.b.plant(); if (l.b.snake) { l.b.N = null; l.b.layOut(0); } l.b.vy = -260; l.gy = l.b.feet; l.b.v0 *= 1.15; splash(l.b.x, l.b.feet, 4, INK, 120); snd.pop(l.c.charCodeAt(0)); } l.b.step(dt, G.state === 'run' ? land : { at: () => ({ y: l.gy, m: 0, k: 0, b: null }), water_: () => NaN, cloud: () => NaN, wave: () => 0 }, null); l.b.pace = G.state === 'run' ? 2 : 1.5; l.b.ev.length = 0; if (l.b.x > view.x + view.w * 0.62 || l.b.x > 2400) l.gone = true; }
}

/* ---- ink in the air ---- */
function splash(x, y, n, col, v, up = 0) { for (let i = 0; i < n && bits.length < 260; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, r: 1.4 + Math.random() * Math.random() * 5, col, age: 0, life: 0.5 + Math.random() * 0.6, s: Math.random() * 9 }); } }
function spot(x, y, r, col, a, life, flat = 0.4) { marks.push({ t: 'spot', x, y, r, col, a, age: 0, life, flat, s: Math.random() * 9 }); if (marks.length > 220) marks.shift(); }

/* ---- what happened this moment ---- */
function hear(b) {
  const me = b === hero; for (const e of b.ev) { const vol = me ? 1 : 0.35; switch (e.t) {
    case 'step': snd.step(b, e.i, e.f * vol); if (me || Math.random() < 0.4) spot(e.x, e.y + 2, 3 + e.f * 4.5, INK, 0.30 * vol, 5); break;
    case 'land': snd.thud(e.f * vol); for (let i = 0; i < 3 + e.f * 5; i++) splash(e.x + (Math.random() - 0.5) * b.r.w * 0.5, e.y - 2, 1, mix(INK, PAPER, 0.25), 90 * e.f, 60); break;
    case 'jump': case 'hop': snd.whoosh(e.f * vol); break;
    case 'flap': snd.flap(vol); break;
    case 'drum': snd.drum(e.f * vol); marks.push({ t: 'ring', x: e.x, y: e.y, r: 20, age: 0, life: 0.5, flat: 0.25 }); break;
    case 'splash': snd.splash(e.f * vol); for (let i = 0; i < 12 * e.f; i++) splash(e.x + (Math.random() - 0.5) * b.r.w * 0.6, e.y, 1, AZURE, 150 * e.f, 190 * e.f); break;
    case 'puff': snd.puff(e.f * vol); for (let i = 0; i < 7; i++) marks.push({ t: 'puff', x: e.x + (Math.random() - 0.5) * b.r.w, y: e.y + 8, r: 16 + Math.random() * 22, age: 0, life: 0.9 + Math.random() * 0.5, s: Math.random() * 9, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40 }); break; } } b.ev.length = 0;
}
function gather(b) {
  const r = b.r, x0 = b.x + r.left - 20, x1 = b.x + r.right + 20; for (const d of land.things) { if (d.x > x1) break; if (d.got || d.x < x0) continue; const R = d.r + 15, dx = d.x, dy = d.y; let hit = hyp(b.x - dx, b.y - dy) < r.size * 0.3 + d.r; if (!hit) for (const o of b.out) { for (let k = 0; k < o.length; k += 6) if (Math.abs(o[k] - dx) < R && Math.abs(o[k + 1] - dy) < R) { hit = true; break; } if (hit) break; } if (!hit) continue;
    d.got = true; d.age = 0; if (d.t === 'ink') { G.ink = Math.min(JAR, G.ink + (d.big ? DROPS.big : DROPS.small)); popped++; G.chain = G.t - (G.chainT || -9) < 1.4 ? (G.chain || 0) + 1 : 0; G.chainT = G.t; snd.drop(G.chain, d.big); splash(dx, dy, d.big ? 14 : 7, INK, 170); G.gain = 1; }
    else { const k = { red: 1, blue: 2, gold: 3 }[d.t]; G.brush = k; G.paint = 720; G.ink = Math.min(JAR, G.ink + DROPS.pot); snd.pot(k); splash(dx, dy, 22, PIGMENT[k], 240); G.gain = 1; if (!save['k' + k]) { save['k' + k] = 1; keep(); } hint(['', 'Red is fast', 'Blue is light', 'Gold is springy'][k], 3.2); } }
}

/* ---- one moment of the game ---- */
function step(dt) {
  G.t += dt; letterStep(dt); pt.time += dt * G.slow; for (const b of bits) { b.age += dt; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (G.state === 'run' && b.r > 2.4 && b.vy > 0 && b.y > land.height(b.x)) { spot(b.x, land.height(b.x) + 1, b.r * 1.6, b.col, 0.4, 5); b.age = 9; } } bits = bits.filter((b) => b.age < b.life); for (const m of marks) { m.age += dt; if (m.vx) { m.x += m.vx * dt; m.y += m.vy * dt; } } marks = marks.filter((m) => m.age < m.life); G.gain = Math.max(0, (G.gain || 0) - dt * 2.4);
  if (G.state === 'open') { G.left = lerp(0.5, -0.1, ease(G.closeT / 0.9)); G.right = lerp(0.5, 1.1, ease(G.closeT / 0.9)); G.closeT += dt; if (G.closeT > 0.9) { G.state = 'draw'; } }
  if (G.state === 'shut') { G.closeT += dt; const k = ease(G.closeT / 0.85); G.left = lerp(G.left0, 0.5, k); G.right = lerp(1.1, 0.5, k); if (G.closeT > 0.85 && !G.shown) { G.shown = true; snd.shut(); card(); } return; }
  if (G.state !== 'run') { idle += pen ? -idle : dt; return; }
  G.runT += dt; const want = pen ? (pen.far > 7 ? 0.05 : 0.35) : G.t - lastPen < 0.55 && G.hints.graft && G.runT > 3 && G.t - (G.grafted || -9) < 0.5 ? 0.3 : 1; G.slow += (want - G.slow) * Math.min(1, dt * (want < G.slow ? 22 : 6)); const d = dt * G.slow;
  land.to(hero.x + 9000);
  /* waking: a stretch, a shake, a hop, and off */
  hero.wake = Math.min(1, hero.wake + dt / 1.25); hero.pace = ease((hero.wake - 0.55) / 0.45); if (hero.wake < 0.5 && !hero.snake) hero.sv += Math.sin(hero.wake * 60) * 26 * dt; if (hero.wake >= 0.5 && !hero.up_) { hero.up_ = true; if (!hero.snake) { hero.vy = -250; hero.y -= 2; hero.cool = 0.4; } snd.whoosh(0.8); }
  hero.step(d, land, land.things); hero.pose(); hear(hero); gather(hero);
  for (const b of herd) { const gap = b.x - hero.x, spot_ = lerp(-90 - b.rank * 46, 170 + b.rank * 60, ease(G.fear * 1.6)); b.pace = clamp((Math.max(60, hero.vx) + (spot_ - gap) * 1.1) / b.v0, 0.4, 2.8); /* they trot behind, and run past when the scroll is close */ b.step(d, land, null); b.pose(); hear(b); gather(b); }
  for (const s of sleepers) { if (s.up || s.x > hero.x + 1400) continue; if (!s.b) { s.x = land.rest(s.x); s.b = revive(s); } if (hero.x > s.x - 130) { s.up = true; if (herd.length < 7) { s.b.vy = -380; s.b.y -= 3; s.b.rank = herd.length; s.b.name = s.n; herd.push(s.b); G.ink = Math.min(JAR, G.ink + DROPS.friend); G.gain = 1; splash(s.b.x, s.b.y, 14, INK, 200); snd.join(herd.length); say(`${s.n} joins in`, 'join'); } } }
  /* the roller */
  const t = G.runT, v = t < 2.5 ? 0 : 150 + Math.min(t, 130) * 0.85 + Math.max(0, t - 130) * 0.45, lead = hero.x - G.roll; let rv = v * (lead < 300 ? 0.9 : 1); G.rollV += (rv - G.rollV) * Math.min(1, dt * 2); G.roll = Math.max(G.roll + G.rollV * d, hero.x - 1500); G.fear = clamp(1 - (lead - 160) / 420, 0, 1); snd.near(G.fear, d); land.trim(G.roll - 300);
  herd = herd.filter((b) => b.x + b.r.right * 0.3 > G.roll || (snd.crunch(0.4), false));
  if (hero.x + hero.r.right * 0.15 < G.roll) { const nx = herd.sort((a, b) => b.x - a.x)[0]; snd.crunch(1); splash(hero.x, hero.y, 20, INK, 260); if (nx && nx.x > G.roll + 30) { fell(); herd = herd.filter((b) => b !== nx); hero = nx; hero.pace = 1; hero.wake = 1; hero.up_ = true; G.roll = Math.min(G.roll, hero.x - 330); G.kind = nameOf(hero.r).kind; heroName = hero.name || 'the next'; say(`Go on, ${heroName}!`, 'join'); } else return end(); }
  const far = Math.max(0, (hero.x - G.x0) / METRE); if (far > G.dist || G.runT < 0.1) G.dist = far;
  G.parade = herd.length; const rg = land.region(hero.x + 120); G.where = rg.id; G.placeT = (G.placeT || 0) + dt; if (rg.id + rg.n !== G.place && G.runT > 1.6) { G.place = rg.id + rg.n; G.placeT = 0; G.snapped = false; if (rg.n > 0 || G.runT < 9) setTimeout(() => place(PLACES[rg.id].name), rg.n ? 0 : 1500); }
  /* three hints, each only until you have done it */
  if (!save.taught) { const near_ = land.gates[0] && land.gates.find((g) => g.x1 > hero.x); if (!G.hints.bridge && near_ && near_.x0 - hero.x < 560 && G.said.g !== near_.x0) { G.said.g = near_.x0; G.said.a = G.said.a || (G.runT < 9 ? 0 : 1); hint(near_.t === 'cliff' ? 'Draw a slope up it' : near_.t === 'thorn' ? 'Draw a path over it' : 'Draw a bridge', 5); } else if (!G.hints.graft && G.hints.bridge && G.runT - (G.bridged || 0) > 3 && !G.said.a) { G.said.a = 1; hint('Draw on your beast to change it', 6); } else if (!G.hints.leap && G.hints.graft && G.runT > 13 && !G.said.b) { G.said.b = 1; hint('Tap to leap', 4); } if (G.hints.graft && G.hints.bridge && G.hints.leap) { save.taught = 1; keep(); } }
  /* bloom and camera */
  if (!G.bloom.done) { const q = Math.max(0, G.runT - 0.22); G.bloom.r = 60 * Math.min(1, q * 6) + q * q * 620 + q * 260; if (G.bloom.r > view.w * 1.6 + 900) G.bloom.done = true; }
  const z = zoomFor('run'), a = frame(), gate = land.gates.find((g) => g.x1 > hero.x - 30); if (gate && gate.x0 - hero.x < 620) { const need = (gate.x1 + 110 - hero.x) / (a < 1 ? 0.62 : 0.60) / a; z.h = clamp(need, z.h, z.h * (a < 1 ? 1.45 : 1.3)); } const tx = hero.x + hero.vx * 0.12 + z.h * a * (a < 1 ? 0.13 : 0.15), gy = land.at(hero.x + 90, hero.feet - 200).y, ty0 = lerp(Math.min(gy, hero.feet + 260), hero.feet, 0.45) - z.h * 0.14, ty = Math.min(ty0, hero.y + hero.r.top + z.h * 0.35), k = ease(G.runT / 2.1); if (G.runT < 2.1) { view.h = lerp(G.zoom0.h, z.h, k); view.x = lerp(G.zoom0.x, tx, k); view.y = lerp(G.zoom0.y, ty, k); } else { view.h += (z.h - view.h) * Math.min(1, dt * 1.2); view.x += (tx - view.x) * Math.min(1, d * 5.5); view.y += (ty - view.y) * Math.min(1, d * 3.0); view.y = Math.min(view.y, hero.y + hero.r.top + view.h * 0.41); } view.w = view.h * a;
  G.right = 1.1 + Math.min(1, G.runT); G.left = (G.roll - view.x) / view.w + 0.5;
}
function revive(s) { const rr = makeRig(unpack(s.s), { x: s.e[0], y: s.e[1] }, { keep: true }); const b = new Beast(rr, s.x, land.at(s.x).y - 2); b.pose(); b.name = s.n; b.asleep = true; return b; }
const pack = (st) => st.map((s) => [s.ink || 0, ...s.p.flatMap((p) => [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2, Math.round(p[2] * 2) / 2])]);
const unpack = (a) => a.map((s) => { const p = []; for (let i = 1; i < s.length; i += 3) p.push([s[i], s[i + 1], s[i + 2]]); return { ink: s[0], p }; });

/* ---- rolled up ---- */
function fell() { const r = hero.r, e = { s: pack(r.strokes), e: [Math.round(r.eye.x), Math.round(r.eye.y)], n: heroName, k: G.kind, x: Math.round(hero.best), d: Math.round(Math.max(0, hero.best - G.x0) / METRE) }; if (hero.mine) { save.past.unshift(e); save.past = save.past.slice(0, 6); } if (!save.kinds[G.kind] || save.kinds[G.kind].d < e.d) { G.newKind = !save.kinds[G.kind]; save.kinds[G.kind] = e; } return e; }
function end() { G.newKind = false; G.last = fell(); save.runs++; G.record = G.dist > save.best && save.best > 0; save.best = Math.max(save.best, Math.round(G.dist)); keep(); G.state = 'shut'; G.closeT = 0; G.shown = false; G.left0 = clamp(G.left, -0.1, 0.9); pen = null; snd.close(); root.classList.remove('woke'); $('hint').classList.remove('on'); $('place').classList.remove('on'); $('says').replaceChildren(); ui(); }
function card() { const e = G.last; $('c-name').textContent = e.n; $('c-dist').textContent = Math.round(G.dist); $('c-best').textContent = G.record ? 'Your furthest yet' : G.newKind ? 'New in your book' : `Furthest ${save.best} m`; const c = $('c-pic'), g = c.getContext('2d'); if (shot) { c.width = shot.width; c.height = shot.height; g.drawImage(shot, 0, 0); } else portrait(c, e); root.classList.add('over'); $('keep').hidden = !shot; }
function again() { root.classList.remove('over', 'book'); fresh(); G.state = 'open'; G.closeT = 0; snd.start(); snd.close(); }

/* ---- a painting to keep: the beast in the last place it reached ---- */
let shot = null, shotAt = 0, shotWho = null;
function picture() { // called straight after the sheet is drawn, before anything is laid on top
  const k = pt.canvas.height / CHt, bd = (border() + 2) * k, H = pt.canvas.height - bd * 2, hx = ((hero.x - view.x) / view.w + 0.5) * pt.canvas.width, W = Math.min(pt.canvas.width, H * 1.5), x = clamp(hx - W * 0.42, 0, pt.canvas.width - W), h = Math.min(H, W / 1.5), hy = ((hero.y - view.y) / view.h + 0.5) * pt.canvas.height, y = clamp(hy - h * 0.55, bd, bd + H - h); shot = shot || document.createElement('canvas'); shot.width = 960; shot.height = 640; shot.getContext('2d').drawImage(pt.canvas, x, y, W, h, 0, 0, 960, 640); shotWho = hero; shotAt = G.runT;
}
function keepIt() { const c = document.createElement('canvas'), g = c.getContext('2d'), e = G.last; c.width = 1200; c.height = 1000; g.fillStyle = '#9fb5a8'; g.fillRect(0, 0, 1200, 1000); g.fillStyle = '#f8f1e1'; g.fillRect(48, 48, 1104, 904); g.drawImage(shot, 84, 84, 1032, 688); g.fillStyle = '#1d1e24'; g.textBaseline = 'alphabetic'; g.font = 'italic 500 62px Alegreya, Georgia, serif'; g.fillText(e.n, 84, 862); g.font = '500 34px "Alegreya Sans", sans-serif'; g.fillText(`${Math.round(G.dist)} m`, 86, 912); g.save(); g.translate(1068, 866); g.rotate(-0.05); g.fillStyle = '#b93a27'; g.beginPath(); g.roundRect(-46, -46, 92, 92, 9); g.fill(); g.strokeStyle = '#f8f1e1'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, 2, 29, 19, 0, 0, TAU); g.stroke(); g.fillStyle = '#f8f1e1'; g.beginPath(); g.arc(3, 2, 8, 0, TAU); g.fill(); g.restore(); c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${e.n.toLowerCase().replace(/[^a-z]+/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); }

/* ---- drawings for the book and the card ---- */
export function portrait(c, e) { const st = unpack(e.s), b = boxOf(st), g = c.getContext('2d'), d = Math.min(devicePixelRatio || 1, 2), W = c.clientWidth || 200, H = c.clientHeight || 150; c.width = W * d; c.height = H * d; const k = Math.min((W - 24) / Math.max(60, b.x1 - b.x0), (H - 24) / Math.max(60, b.y1 - b.y0), 1.6); g.setTransform(d * k, 0, 0, d * k, d * (W / 2 - (b.x0 + b.x1) / 2 * k), d * (H / 2 - (b.y0 + b.y1) / 2 * k)); g.lineCap = g.lineJoin = 'round'; const col = ['#1d1e24', '#c6402a', '#2d6c94', '#c48a1e']; for (const s of st) { g.strokeStyle = col[s.ink]; for (let i = 1; i < s.p.length; i++) { g.lineWidth = s.p[i][2]; g.beginPath(); g.moveTo(s.p[i - 1][0], s.p[i - 1][1]); g.lineTo(s.p[i][0], s.p[i][1]); g.stroke(); } } g.fillStyle = '#fbf5e8'; g.beginPath(); g.arc(e.e[0], e.e[1], 5.4, 0, TAU); g.fill(); g.fillStyle = '#1d1e24'; g.beginPath(); g.arc(e.e[0] + 1.2, e.e[1], 3.1, 0, TAU); g.fill(); }

/* ---- painting the moment ---- */
function inkBeast(b, o = {}) {
  const r = b.r, pale = o.pale || 0; if (r.tris.length) { const m = mB.clear(), tint = mix(mix(hex('#fbf4e4'), PIGMENT[r.pigment[1] > r.pigment[2] ? (r.pigment[1] > r.pigment[3] ? 1 : 3) : r.pigment[2] > r.pigment[3] ? 2 : 3], clamp((r.pigment[1] + r.pigment[2] + r.pigment[3]) / r.inkLen, 0, 0.35)), PAPER, pale * 0.5); m.room(r.verts.length, r.tris.length); const V = b.vout; for (let i = 0; i < r.verts.length; i++) m.v(V[i * 2], V[i * 2 + 1], r.verts[i].x, r.verts[i].y, FILL, 9, 0.2, 0, 0, tint, 1 - pale * 0.5); for (let i = 0; i < r.tris.length; i += 3) m.tri(r.tris[i], r.tris[i + 1], r.tris[i + 2]); pt.once(m); }
  const m = mA.clear(); r.strokes.forEach((s, i) => { const O = b.out[i], n = O.length / 2, age = s.born === undefined ? 9 : G.t - s.born, wet = clamp(1 - age / 2.5, 0, 1); if (wet > 0) m.stroke(n, (k) => O[k * 2], (k) => O[k * 2 + 1], (k) => s.p[k][2] * (2.4 + wet), PIGMENT[s.ink || 0], 0.3 * wet, { kind: BLEED }); m.stroke(n, (k) => O[k * 2], (k) => O[k * 2 + 1], (k) => s.p[k][2], pale ? mix(PIGMENT[s.ink || 0], PAPER, pale) : PIGMENT[s.ink || 0], 0.96, { dry: 0.20 - wet * 0.2, seed: i * 0.37 + 0.2 }); });
  /* the eye */
  const E = clamp(r.size * 0.034, 4.4, 10), e = b.eye, bl = o.shut ? 0 : blink(b), look = o.fear ? -1 : 1; if (o.shut) m.line([[e.x - E, e.y, 1.5], [e.x, e.y + E * 0.35, 2.6], [e.x + E, e.y, 1.5]], mix(INK, PAPER, pale), 0.95, { dry: 0 }); else { m.dab(e.x, e.y, E * 1.42, E * 1.42 * bl, b.a, DOT, INK, 0.95, 0.1); m.dab(e.x, e.y, E * 1.16, E * 1.16 * bl, b.a, DOT, hex('#fffaf0'), 1, 0.3); const px = o.fear ? -0.42 : 0.28 + 0.1 * Math.sin(b.t * 0.7), py = clamp(b.vy / 1400, -0.3, 0.3); m.dab(e.x + px * E, e.y + py * E, E * (o.fear ? 0.48 : 0.64), E * (o.fear ? 0.48 : 0.64) * bl, 0, DOT, INK, 1, 0.5); } pt.now(m);
}
function blink(b) { const c = (b.t * 0.37 + b.r.size * 0.01) % 1; if (b.wake !== undefined && b.wake < 0.3) return ease(b.wake / 0.25); return c < 0.035 ? Math.abs(c - 0.0175) / 0.0175 : 1; }
function shadow(m, b) { const g = land.at(b.x, b.feet - 20), h = clamp((g.y - b.feet) / 260, 0, 1); if (g.y - b.feet < 300 && !(land.cloud(b.x) === land.cloud(b.x))) m.dab(b.x, g.y + 5, b.r.w * (0.56 + h * 0.2), 9 + b.r.h * 0.03, Math.atan(clamp(g.m, -1, 1)), SOFT, INK, 0.34 * (1 - h)); }

function render(dt) {
  if (unfit) fit(); view.w = view.h * frame(); pt.gust = land && land.region(view.x).wind ? 2.1 : 1; if (G.state === 'run' || G.state === 'shut') scene.tend(view, G.runT < 0.05); pt.begin(view); const live = G.state === 'run' || (G.state === 'shut'), T = pt.time;
  if (live) {
    scene.back(view, dt, T); scene.ground(view); const m = mA.clear(); if (stain && stain.m) pt.now(stain); for (const k of marks) if (k.t === 'spot') m.dab(k.x, k.y, k.r, k.r * k.flat, 0, WASH, k.col, k.a * (1 - k.age / k.life), k.s);
    for (const b of land.bridges) { const age = G.t - b.born, w = clamp(1 - age / 2, 0, 1); if (b.x1 < view.x - view.w * 0.6 || b.x0 > view.x + view.w * 0.6) continue; m.stroke(b.draw.length, (i) => b.draw[i][0], (i) => b.draw[i][1] + 2, (i) => b.draw[i][2] * (2.4 + w), PIGMENT[b.ink], 0.22 + 0.1 * w, { kind: BLEED }); m.stroke(b.draw.length, (i) => b.draw[i][0], (i) => b.draw[i][1] + 2, (i) => b.draw[i][2] * 1.15, PIGMENT[b.ink], 0.95, { dry: 0.16, seed: b.x0 * 0.01 }); }
    for (const b of herd) shadow(m, b); if (hero) shadow(m, hero); pt.now(m); scene.under(view, T); things(T);
    for (const s of sleepers) if (s.b && !s.up) inkBeast(s.b, { pale: 0.42, shut: true }); for (const b of herd) inkBeast(b, { pale: 0.24 }); if (hero) inkBeast(hero, { fear: G.fear > 0.55 }); scene.over(view, T);
  }
  const m = mA.clear();
  for (const l of letters) { if (l.gone) continue; if (l.b) { l.b.pose(); pt.now(m); m.clear(); inkBeast(l.b); m.clear(); } else if (!l.off || l.wait > 0) { let t = (letters.age - l.t - 0.25) / 0.42; if (calm) t = 9; for (const s of l.strokes) { const n = Math.floor(clamp(t, 0, 1) * s.p.length); if (n > 1) m.stroke(n, (i) => s.p[i][0], (i) => s.p[i][1], (i) => s.p[i][2], INK, 0.96, { dry: 0.34, seed: l.t * 3 }); t -= 0.55; } } }
  if (G.state === 'draw' || G.state === 'open') { for (const s of G.strokes) wetStroke(m, s, G.t - s.born); ghost(m); const q = G.strokes.length && !pen && G.t - lastPen > 0.9 && allInk() >= 34 ? guessEye() : null; if (q) { const p = 1 + 0.14 * Math.sin(G.t * 4.2), a = clamp((G.t - lastPen - 0.9) * 2, 0, 1); m.dab(q.x, q.y, 15 * p, 15 * p, G.t * 0.25, RING, CINNABAR, 0.85 * a, 0.3, 0.3); m.dab(q.x, q.y, 3.4, 3.4, 0, DOT, CINNABAR, 0.7 * a, 0.1); } }
  for (const b of bits) { const k = 1 - b.age / b.life; m.dab(b.x, b.y, b.r * (0.5 + k * 0.6), b.r * (0.5 + k * 0.6), 0, DOT, b.col, 0.9, b.s); } for (const k of marks) { const t = k.age / k.life; if (k.t === 'ring') m.dab(k.x, k.y, k.r + t * 110, (k.r + t * 110) * (k.flat || 1), 0, RING, k.col || INK, 0.5 * (1 - t), 0.4, 0.25 + t * 0.4); else if (k.t === 'puff') m.dab(k.x, k.y, k.r * (0.7 + t * 0.9), k.r * (0.6 + t * 0.7), 0, WASH, hex('#dfe9ea'), 0.9 * (1 - t), k.s); }
  if (G.state === 'run' && !pen && G.runT > 3) { const g = land.gates.find((q) => q.x1 > hero.x + 40); if (g && !save.did[g.t] && g.x0 - hero.x < 560 && hero.x < g.x0 + 50 && !(g.t === 'water' && hero.vSwim > 190)) { const t = (G.t * 0.55) % 1.35, n = 26, lift = g.t === 'thorn' ? 84 : 12, a = g.x0 - 34, b = g.x1 + 30, P = (i) => { const k = i / (n - 1); return [lerp(a, b, k), g.t === 'cliff' ? lerp(g.y0, g.y1, Math.min(1, k * 1.08)) - 4 : lerp(g.y0, g.y1, k) - 4 - Math.sin(k * Math.PI) * lift]; }, c = Math.max(2, Math.ceil(n * Math.min(1, t))), al = 0.5 * clamp((1.35 - t) * 4, 0, 1); m.stroke(c, (i) => P(i)[0], (i) => P(i)[1], () => NIB, CINNABAR, al, { dry: 0.35, seed: 0.3 }); const p = P(c - 1); m.dab(p[0], p[1], 9, 9, 0, DOT, CINNABAR, al * 1.5, 0.2); } }
  if (pen && pen.p.length > 1) wetStroke(m, pen, 0); pt.now(m);
  const bd = border(); pt.finish(live ? G.bloom : { x: 0, y: 0, r: 0, done: true }, bd);
  if (G.state === 'run' && G.runT > 3.4 && G.fear < 0.02 && !pen && G.slow > 0.9 && (G.placeT > 2.4 && !G.snapped || !shot) && !(hero.sub > 0.7)) { G.snapped = true; picture(); }
  /* rollers */
  const R = clamp(CWd * 0.024, 20, 38), Lx = G.left * CWd, Rx = G.right * CWd; if (Lx > -R * 2) { turnL = Lx * 1.0 + (live ? -view.x * CWd / view.w : 0); pt.roller(Lx - R * 0.2, R + Math.min(14, Math.max(0, G.dist || 0) * 0.02), 1, turnL, bd); } if (Rx < CWd + R * 2) pt.roller(Rx, R, -1, Rx, bd);
  gauge(bd);
}
function wetStroke(m, s, age) { const w = clamp(1 - age / 3, 0, 1); m.stroke(s.p.length, (i) => s.p[i][0], (i) => s.p[i][1], (i) => s.p[i][2] * (2.2 + 0.9 * (1 - w)), PIGMENT[s.ink || 0], 0.26, { kind: BLEED }); m.stroke(s.p.length, (i) => s.p[i][0], (i) => s.p[i][1], (i) => s.p[i][2], PIGMENT[s.ink || 0], 0.96, { dry: 0.20 - 0.2 * w, seed: 0.2 }); }
function things(T) { const m = mA.clear(); for (const d of land.things) { if (d.x < view.x - view.w * 0.55) continue; if (d.x > view.x + view.w * 0.55) break; if (d.got) continue; const by = Math.sin(T * 2.2 + d.p) * 4, col = d.t === 'ink' ? INK : PIGMENT[{ red: 1, blue: 2, gold: 3 }[d.t]], r = d.r * (d.big ? 1.5 : 1); if (d.t !== 'ink') { m.dab(d.x, d.y + by, r * 2.1, r * 2.1, 0, SOFT, hex('#fffdf4'), 0.9); m.dab(d.x, d.y + by, r * 1.75, r * 1.75, T * 0.5 + d.p, RING, col, 0.75, d.p, 0.34); } else m.dab(d.x, d.y + by, r * 1.7, r * 1.7, 0, SOFT, hex('#fffdf4'), 0.75); m.dab(d.x, d.y + by, r, r * 1.16, 0, DROP, col, 1, d.p); } pt.now(m); }
// how much ink is left, as a brush mark that gets shorter
function gauge(bd) { if (G.state !== 'draw' && G.state !== 'run') return; const m = mC.clear(), W = Math.min(230, CWd * 0.34), x0 = CWd / 2 - W / 2, y = CHt - bd - (CWd < 640 ? 30 : 26), k = clamp(G.ink / JAR, 0, 1), c = PIGMENT[G.brush], n = 14, hh = (i, e) => (8.5 + 3.5 * Math.sin(i * 0.9)) * (1 + (G.gain || 0) * 0.5) * (i === 0 ? 0.7 : 1); m.stroke(n, (i) => x0 + W * i / (n - 1), (i) => y + Math.sin(i * 0.7) * 1.2, (i) => 11, mix(INK, PAPER, 0.5), 0.16, { dry: 0.1, seed: 0.9 }); if (k > 0.005) m.stroke(n, (i) => x0 + W * k * i / (n - 1), (i) => y + Math.sin(i * 0.7 * k) * 1.2, (i) => hh(i), k < 0.12 && Math.sin(G.t * 9) > 0 ? CINNABAR : c, 0.95, { dry: 0.30, seed: 0.4 }); pt.over(m); }

/* ---- someone hesitating sees a faint hand draw first ---- */
const DEMOS = [[[[-70, 0], [-20, -16], [50, -6], [72, 2], [40, 26], [-30, 28], [-70, 2]], [[-50, 22], [-54, 70]], [[-34, 26], [-32, 72]], [[30, 26], [30, 72]], [[48, 20], [54, 70]], [[62, -2], [88, -52], [112, -48], [104, -30], [82, -26]], [[-70, 0], [-104, -36]]], [[[-80, 10], [-60, -26], [0, -34], [60, -20], [80, 10], [-80, 10]], [[-50, 10], [-76, 30], [-50, 56], [-26, 32], [-50, 10]], [[46, 10], [22, 32], [46, 56], [72, 30], [46, 10]], [[0, -34], [-26, -92], [20, -84], [14, -34]]], [[[-110, 20], [-70, -12], [-30, 26], [10, -12], [50, 22], [90, -14], [116, -20]]]];
const DEYE = [[96, -42], [54, -12], [108, -22]];
function curve(p) { const o = [], at = (i) => p[clamp(i, 0, p.length - 1)]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 8; k++) { const t = k / 8, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), f = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } o.push(p[p.length - 1]); return o; }
function ghost(m) {
  if (G.strokes.length || pen || G.state !== 'draw') { demo = null; return; } if (!demo) { if (idle < 2.6) return; demo = { k: (demo_++) % DEMOS.length, t: 0 }; demo.s = DEMOS[demo.k].map(curve); } demo.t += Math.min(0.05, G.dt || 0.016); let left = demo.t * 260; const total = demo.s.reduce((a, s) => a + lengthOf(s), 0), endT = total / 260, fade = clamp(1 - (demo.t - endT - 1.7) / 0.7, 0, 1), oy = view.y + view.h * 0.14, sc = Math.min(1, view.w / 420); if (fade <= 0) { demo = null; idle = 1.6; return; }
  let tip = null; for (const s of demo.s) { const n = s.length, L = lengthOf(s), q = clamp(left / L, 0, 1); left -= L; if (q <= 0) break; const c = Math.max(2, Math.round(q * n)); m.stroke(c, (i) => s[Math.min(i, n - 1)][0] * sc, (i) => s[Math.min(i, n - 1)][1] * sc + oy, () => 5.5, INK, 0.22 * fade, { dry: 0.2, seed: 0.6 }); tip = s[Math.min(c, n) - 1]; } const e = DEYE[demo.k], et = demo.t - endT - 0.3; if (et > 0) { const a = Math.min(1, et * 4) * fade; m.dab(e[0] * sc, e[1] * sc + oy, 5, 5, 0, DOT, CINNABAR, a * 0.9); m.dab(e[0] * sc, e[1] * sc + oy, 10 + Math.min(24, et * 50), 10 + Math.min(24, et * 50), 0, RING, CINNABAR, a * 0.7 * clamp(1.2 - et, 0, 1), 0.3, 0.2); } else if (tip) m.dab(tip[0] * sc, tip[1] * sc + oy, 5, 5, 0, DOT, INK, 0.35 * fade);
}
let demo_ = 0;

/* ---- words ---- */
let hintT = 0; function hint(t, s) { const h = $('hint'); h.textContent = t; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), s * 1000); }
function say(t, k) { const e = document.createElement('p'); e.className = 'say ' + k; e.textContent = t; $('says').replaceChildren(e); setTimeout(() => e.remove(), 3200); }
function place(t) { if (G.state !== 'run') return; const e = $('place'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); snd.place(); }
let shownM = -1; function hud() { const m = Math.round(G.dist); if (m !== shownM) { shownM = m; $('dist').textContent = m; } root.classList.toggle('fear', G.state === 'run' && G.fear > 0.35); }
function ui() { const d = G.state === 'draw' || G.state === 'open'; root.classList.toggle('drawing', d); root.classList.toggle('running', G.state === 'run'); const enough = allInk() >= 34; root.classList.toggle('inked', G.strokes.length > 0); root.classList.toggle('ready-eye', enough); $('ask').textContent = enough ? 'Now dot its eye to wake it' : 'Draw a beast'; if (G.state === 'run') $('hint').classList.remove('on'); $('open-book').hidden = !Object.keys(save.kinds).length; }
const KINDS = ['trotter', 'strutter', 'scuttler', 'giant', 'trundler', 'tumbler', 'hopper', 'slitherer', 'swimmer', 'flier'];
function book() { const ul = $('pages'); ul.replaceChildren(...KINDS.map((k) => { const li = document.createElement('li'), e = save.kinds[k]; if (e) { const c = document.createElement('canvas'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = e.n; s.textContent = `${k[0].toUpperCase() + k.slice(1)}, ${e.d} m`; li.append(c, b, s); requestAnimationFrame(() => portrait(c, e)); } else { li.className = 'none'; const b = document.createElement('b'); const s = document.createElement('span'); b.textContent = '?'; s.textContent = k[0].toUpperCase() + k.slice(1); li.append(b, s); } return li; })); $('found').textContent = `${Object.keys(save.kinds).length} of ${KINDS.length} kinds found`; root.classList.add('book'); $('shut-book').focus({ preventScroll: true }); }

/* ---- go ---- */
let last = 0, late = 0; function loop(t) { requestAnimationFrame(loop); if (G.manual) return; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; if (document.hidden || root.classList.contains('book')) return; tick(dt); if (dt > 0.024) late++; else late = Math.max(0, late - 0.25); if (late > 50 && sharp > 0.62) { sharp *= 0.84; unfit = true; late = 0; } }
function tick(dt) { G.dt = dt; step(dt); hud(); snd.update(G, hero, dt); render(dt); }
function start() {
  try { pt = new Painter($('view')); } catch (e) { root.classList.add('nogl'); console.error(e); return; } fit(); fresh(); G.state = 'open'; G.closeT = 0; ui(); const c = $('view'); addEventListener('pointerdown', down, { passive: false }); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', (e) => { if (pen && e.pointerId === pen.id) { G.ink += pen.len; pen = null; } }); addEventListener('resize', () => { unfit = true; if (G.state === 'draw') { const z = zoomFor('draw'); CWd = innerWidth; CHt = innerHeight; view.h = z.h; } }); c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); } else if (e.code === 'Space' && G.state === 'run' && !e.repeat) { e.preventDefault(); leap(); } else if ((e.code === 'Space' || e.key === 'Enter') && root.classList.contains('over') && !root.classList.contains('book') && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); again(); } else if (e.key === 'Escape' && root.classList.contains('book')) closeBook(); });
  $('undo').onclick = undo; $('again').onclick = again; $('keep').onclick = keepIt; $('mute').onclick = () => { const m = snd.mute(); $('mute').setAttribute('aria-pressed', m); $('mute').setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off'); save.mute = m; keep(); }; if (save.mute) { snd.mute(); $('mute').setAttribute('aria-pressed', true); } $('open-book').onclick = book; $('c-book').onclick = book; $('shut-book').onclick = closeBook; document.addEventListener('visibilitychange', () => snd.sleep(document.hidden));
  requestAnimationFrame(loop); root.classList.add('ready');
}
function closeBook() { root.classList.remove('book'); }
window.inkBeasts = { G, view, step, tick, render, wake, save, undo, fresh, book, bridge, leap, get hero() { return hero; }, get land() { return land; }, get herd() { return herd; }, get sleepers() { return sleepers; }, get pt() { return pt; }, set pen(p) { pen = p; }, graft, end, again, fit: () => { unfit = true; }, scene: () => scene, get letters() { return letters; }, snd };
start();
