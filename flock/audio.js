// What you hear is the birds: real ones, recorded out of doors (credits.html says by whom).
// Every minute and a half or so there are a few quiet bars of music, made from scratch,
// in a key and on an instrument of the land below, and they step back when a bird calls.
import { CALLS } from './calls.js';
const hz = (n) => 440 * 2 ** ((n - 69) / 12), PI2 = Math.PI * 2;
const MAJ = [0, 2, 4, 5, 7, 9, 11], PENTA = [0, 2, 4, 7, 9];
const deg = (sc, d) => sc[((d - 1) % 7 + 7) % 7] + 12 * Math.floor((d - 1) / 7);

// eight eighth-notes a bar: a number is a step of the scale, - holds, . rests
const A = [[1, '5 - 3 - 5 - 8 -'], [5, '7 - - 5 2 - - -'], [6, '8 - 7 - 8 - 10 -'], [4, '9 - 8 - 6 - - -'], [1, '5 - 8 - 9 - 10 -'], [3, '9 - - 7 5 - - -'], [4, '6 - 8 - 7 - 6 -'], [5, '5 - - - - - . .']];
const B = [[6, '10 - - 9 10 - 12 -'], [4, '11 - 10 - 8 - - -'], [1, '10 - - 8 10 - 12 -'], [5, '12 - - 11 9 - - -'], [6, '10 - 12 - 13 - 12 -'], [4, '13 - - 12 10 - 8 -'], [2, '9 - 10 - 11 - 13 -'], [5, '12 - - - - - . .']];
const SONG = [...A, ...A, ...B, ...B].map(([c, m]) => ({ c, m: m.split(' ') }));
const LAND = [   // farmland, forest, city, canyon, sea, mountains, wetland
  { root: 62, lead: 'flute', comp: 'harp', arp: [0, 1, 2, 3, 4, 3, 2, 1] },
  { root: 67, lead: 'violin', comp: 'harp', arp: [0, 2, 1, 3, 2, 4, 3, 1], up: -5 },
  { root: 65, lead: 'piano', comp: 'pizz', arp: [0, 2, 1, 2, 3, 2, 1, 2] },
  { root: 57, lead: 'guitar', comp: 'guitar', arp: [0, 2, 3, 2, 1, 3, 2, 3], up: 12 },
  { root: 60, lead: 'violin', comp: 'harp', arp: [0, 1, 2, 3, 4, 5, 4, 2] },
  { root: 63, lead: 'celesta', comp: 'piano', arp: [0, 2, 3, 4, 3, 2, 1, 2] },
  { root: 55, lead: 'flute', comp: 'guitar', arp: [0, 3, 2, 1, 3, 2, 4, 2], up: 12 },
];

export class Sound {
  constructor() { this.CALLS = CALLS; this.B = {}; this.muted = false; this.step = 0; this.next = 0; this.last = {}; this.bars = 0; this.gap = 1; this.part = 0; }
  start(ctx) {
    if (this.a) { if (this.a.state === 'suspended') this.a.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!ctx && !AC) return;
    const a = this.a = ctx || new AC({ latencyHint: 'interactive' }); if (!ctx && a.state === 'suspended') a.resume();
    const G = (v, to) => { const g = a.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lim = a.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = 0.005; lim.release.value = 0.22; lim.knee.value = 10;
    this.out = G(this.muted ? 0 : 0.85, a.destination); lim.connect(this.out); const all = this.world = G(1, lim), even = (to) => { const c = a.createDynamicsCompressor(); c.threshold.value = -26; c.ratio.value = 2.6; c.knee.value = 12; c.attack.value = 0.008; c.release.value = 0.20; c.connect(G(1.15, to)); return c; };   // lifts the far calls, holds the near ones
    this.tone = a.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 15000; this.tone.Q.value = 0.6; this.music = G(0.42, this.tone); this.duck = G(1, all); this.tone.connect(this.duck); this.fx = G(0.8, all); this.calls = even(all); this.one = even(lim);
    this.make(a); const verb = a.createConvolver(); verb.buffer = this.S.hall; verb.connect(all); this.wet = G(0.42, verb); this.mwet = G(0.22, verb);
    const loop = (buf, f, q) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = G(0, all); s.buffer = buf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return { s, b, g }; };
    this.wings = loop(this.S.flutter, 1300, 0.5); this.rush = loop(this.S.noise, 900, 0.7); this.wind = loop(this.S.noise, 500, 0.9); this.wet_ = loop(this.S.noise, 2900, 0.35); this.spin = loop(this.S.noise, 240, 0.9);
    { const o = a.createOscillator(), o2 = a.createOscillator(), f = a.createBiquadFilter(), g = G(0, all), t = a.createOscillator(), tg = a.createGain(); o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = 74; o2.frequency.value = 37; f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 1.2; t.frequency.value = 18; tg.gain.value = 9; t.connect(tg); tg.connect(o.frequency); o.connect(f); o2.connect(f); f.connect(g); for (const q of [o, o2, t]) q.start(); this.prop = { o, o2, g }; } this.next = a.currentTime + 0.08; this.step = 0;
  }

  /* every instrument is a short recording, drawn by arithmetic */
  make(a) {
    const R = a.sampleRate, S = this.S = {}, rnd = () => Math.random() * 2 - 1, ex = Math.exp, sin = (x) => Math.sin(PI2 * x);
    const mk = (d, f, ch = 1) => { const n = (d * R) | 0, b = a.createBuffer(ch, n, R); for (let c = 0; c < ch; c++) { const o = b.getChannelData(c); for (let i = 0; i < n; i++) o[i] = f(i / R, i, c) * Math.min(1, (n - i) / 600); } return b; };
    const string = (d, f, bright, damp) => { const N = Math.round(R / f), L = new Float32Array(N); let p = 0; for (let i = 0; i < N; i++) { p += (rnd() - p) * bright; L[i] = p; } let k = 0, m = 0, av = 0; for (const v of L) av += v / N; for (let i = 0; i < N; i++) { L[i] -= av; m = Math.max(m, Math.abs(L[i])); } const b = mk(d, () => { const j = (k + 1) % N, v = L[k]; L[k] = (L[k] * 0.5 + L[j] * 0.5) * damp; k = j; return v / m; }); b.tune = f / (R / (N + 0.5)); return b; };
    S.harp = string(2.0, hz(64), 0.16, 0.9985); S.guitar = string(1.8, hz(60), 0.34, 0.9975); S.pizz = string(0.6, hz(60), 0.22, 0.978);
    // felt piano: soft hammer, partials a little sharp, the high ones gone first
    { const f = hz(64), P = Array.from({ length: 9 }, (_, i) => { const k = i + 1; return [f * k * Math.sqrt(1 + 0.0005 * k * k), 0.9 / k ** 1.75, 1.1 + 0.75 * k]; }); let l = 0; S.piano = mk(2.4, (t) => { let s = 0; for (const [w, g, d] of P) s += sin(w * t) * g * (0.75 * ex(-t * d * 2.2) + 0.25 * ex(-t * d * 0.6)); l += (rnd() - l) * 0.05; return (s * Math.min(1, t * 240) + l * 1.1 * ex(-t * 38)) * 0.75; }); }
    { const F = hz(76); S.celesta = mk(1.7, (t) => (sin(F * t) * ex(-t * 3.2) + 0.22 * sin(4 * F * t) * ex(-t * 9) + 0.10 * sin(2 * F * t) * ex(-t * 5)) * Math.min(1, t * 700) * 0.7); }
    let p = 0; S.drum = mk(0.7, (t) => { p += (52 + 48 * ex(-t * 26)) / R; return sin(p) * ex(-t * 7.5) * Math.min(1, t * 500) * 0.95; });
    let l = 0; S.brush = mk(0.26, (t) => { l += (rnd() - l) * 0.35; return (rnd() * 0.45 - l * 0.6) * Math.min(1, t * 90) * ex(-t * 17) * 0.5; });
    let h = 0; S.shake = mk(0.10, (t) => { const n = rnd(), v = n - h; h = n; return v * Math.min(1, t * 45) * ex(-t * 40) * 0.34; });
    let c2 = 0; S.cymbal = mk(2.4, (t) => { const n = rnd(), v = n - c2; c2 = n; return v * Math.min(1, t * 90) * ex(-t * 2.4) * 0.26; });
    // birds
    let u = 0; S.chirp = mk(0.13, (t) => { u += (2150 + 900 * Math.sin(t * 24) + 240 * sin(46 * t)) / R; return sin(u) * Math.sin(Math.min(1, t / 0.13) * Math.PI) ** 0.8 * 0.6; });
    let v = 0; S.pip = mk(0.16, (t) => { v += (2500 - 4200 * t) / R; return (sin(v) + 0.2 * sin(2 * v)) * ex(-t * 14) * Math.min(1, t * 160) * 0.5; });
    // a falcon: a hoarse whistle that breaks and falls
    { let ph = 0, n1 = 0; S.cry = mk(1.05, (t) => { const k = t / 1.05, f = 2050 + 780 * Math.min(1, t * 14) - 1150 * k ** 1.6 + 60 * sin(31 * t); ph += f / R; n1 += (rnd() - n1) * 0.5; const rough = 0.62 + 0.38 * sin(72 * t + 0.6 * sin(9 * t)); return Math.tanh((sin(ph) + 0.45 * sin(2 * ph) + 0.2 * sin(3 * ph) + n1 * 0.4) * rough * 1.1) * Math.min(1, t * 30) * (1 - k) ** 0.8 * 0.5; }); }
    const PART = [1, 1.47, 2.09, 2.56, 3.19, 4.07, 5.43]; S.clang = mk(1.9, (t) => { let s = 0; for (let i = 0; i < 7; i++) s += sin(392 * PART[i] * t + i * 0.3) * ex(-t * (2.2 + i * 1.5)) / (1 + i * 0.45); return (s * 0.30 + rnd() * ex(-t * 26) * 0.30) * Math.min(1, t * 900); }); S.ting = mk(0.5, (t) => (sin(1244 * t) + 0.45 * sin(2660 * t) * ex(-t * 9) + 0.2 * sin(4100 * t) * ex(-t * 18)) * ex(-t * 11) * Math.min(1, t * 900) * 0.4);
    let g = 0, gn = 0; S.thud = mk(0.4, (t) => { g += (58 + 70 * ex(-t * 34)) / R; gn += (rnd() - gn) * 0.10; return (sin(g) * ex(-t * 11) + gn * 1.2 * ex(-t * 20)) * Math.min(1, t * 500); });
    let y = 0; S.splash = mk(1.1, (t) => { y += (rnd() - y) * (0.6 * ex(-t * 3.4) + 0.02); return y * Math.min(1, t * 40) * ex(-t * 3.6) * 1.2; });
    S.noise = mk(2, rnd); S.flutter = mk(2, (t) => rnd() * (0.55 * Math.max(0, sin(11 * t)) ** 2 + 0.45 * Math.max(0, sin(13.5 * t + 0.3)) ** 2)); let v1 = [0, 0]; S.hall = mk(2.3, (t, i, c) => { v1[c] += (rnd() - v1[c]) * (0.75 * ex(-t * 1.3) + 0.12); return v1[c] * ex(-t * 2.5) * Math.min(1, t * 90) * 0.40; }, 2);
  }
  /* fetched one after another once you are in the air */
  async birds(base = 'calls/') {
    if (this.asked) return; this.asked = true; const two = async (L) => { for (const k of L) await this.get(k, base); }, K = Object.keys(CALLS); await Promise.all([two(K.filter((_, i) => i % 2 === 0)), two(K.filter((_, i) => i % 2))]);
  }
  get(k, base = 'calls/') { const w = (this.way ??= {}); return (w[k] ??= (async () => { for (let i = 0; i < 2 && !this.B[k]; i++) try { const r = await fetch(new URL(base + CALLS[k].file, import.meta.url)); if (!r.ok) throw 0; this.B[k] = await this.a.decodeAudioData(await r.arrayBuffer()); } catch { await new Promise((o) => setTimeout(o, 1500)); } if (!this.B[k]) delete w[k]; })()); }
  // while the game is stopped, one bird on its own and close by, with the rest of the world held silent. a very short call is given twice
  async solo(k) {
    const a = this.a, c = CALLS[k]; if (!a || !c) return; const me = (this.turn = {}); this.hush(); clearTimeout(this.nap); this.world.gain.cancelScheduledValues(0); this.world.gain.value = 0; a.resume(); if (!this.B[k]) await this.get(k); if (this.turn !== me || !this.B[k]) return;
    let t = a.currentTime + 0.02, i = (Math.random() * c.clips.length) | 0; const t0 = t; for (let n = 0; n < 2; n++) { if (c.clips.length > 1 && i === c.last) i = (i + 1) % c.clips.length; c.last = i; const [at, len] = c.clips[i], s = a.createBufferSource(), g = a.createGain(); s.buffer = this.B[k]; g.gain.value = (c.vol ?? 1) * 0.72; s.connect(g); g.connect(this.one); s.start(t, at, len); (this.solos ??= []).push([s, g]); t += len + 0.25; if (t - t0 > 1.3) break; }
    this.nap = setTimeout(() => { if (this.turn === me) a.suspend(); }, (t - t0) * 1000 + 400);
  }
  hush(cut) { const t = this.a.currentTime; for (const [s, g] of this.solos || []) { if (cut) g.disconnect(); g.gain.setTargetAtTime(0, t, 0.02); try { s.stop(t + 0.12); } catch {} } this.solos = []; }
  // one call: how loud, which ear, how many metres off. far calls are softer and duller, and ring more
  bird(k, v = 1, pan = 0, far = 20, rate = 1, late = 0) {
    const a = this.a, c = CALLS[k], b = this.B[k]; if (!a || !b || !c) return false; let i = (Math.random() * c.clips.length) | 0; if (c.clips.length > 1 && i === c.last) i = (i + 1) % c.clips.length; c.last = i; const [at, len] = c.clips[i], t = a.currentTime + 0.01 + late, s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter(), w = a.createGain(), near = 1 / (1 + (far / 66) ** 1.25);
    s.buffer = b; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.value = Math.max(1500, 15000 * Math.exp(-far / 150)); g.gain.value = v * near * (c.vol ?? 1) * 0.72; s.connect(f); f.connect(g); let o = g; if (a.createStereoPanner) { o = a.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(this.calls); w.gain.value = 0.10 + Math.min(0.55, far / 260); o.connect(w); w.connect(this.wet); s.start(t, at, len);
    const d = this.duck.gain; if (v * near > 0.2) { d.cancelScheduledValues(t); d.setTargetAtTime(0.3, t, 0.08); d.setTargetAtTime(1, t + len, 0.7); } return len;
  }
  play(name, t, v, rate = 1, bus = this.fx, pan = 0, wet = null) {
    const a = this.a, b = this.S[name], s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.playbackRate.value = rate * (b.tune || 1); g.gain.value = v; s.connect(g); let o = g; if (pan && a.createStereoPanner) { o = a.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(bus); if (wet) o.connect(wet); s.start(t); return s;
  }
  // bowed and blown things are drawn live, so they can swell
  sing(n, t, dur, v, o, pan = 0) {
    const a = this.a, g = a.createGain(), l = a.createBiquadFilter(), f = hz(n), e = t + dur; let out = l; l.type = 'lowpass'; l.Q.value = o.q || 0.5; l.frequency.setValueAtTime(o.lo, t); l.frequency.linearRampToValueAtTime(o.hi, t + o.at * 1.4); l.frequency.setTargetAtTime(o.lo, e, 0.2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(o.at, dur * 0.7)); g.gain.setTargetAtTime(v * 0.8, t + o.at, 0.4); g.gain.setTargetAtTime(0, e, o.rel); g.connect(l);
    let vib = null; if (o.vib) { vib = a.createOscillator(); const vg = a.createGain(); vib.frequency.value = 5.1; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * o.vib, t + 0.35); vib.connect(vg); vib.start(t); vib.stop(e + o.rel * 5); vib.g = vg; }
    for (const d of o.det) { const s = a.createOscillator(); s.type = o.type; s.frequency.value = f; s.detune.value = d; if (vib) vib.g.connect(s.frequency); s.connect(g); s.start(t); s.stop(e + o.rel * 5); }
    if (pan && a.createStereoPanner) { out = a.createStereoPanner(); out.pan.value = pan; l.connect(out); } out.connect(this.music); out.connect(this.mwet);
  }
  note(inst, n, t, dur, v, pan = 0) {
    if (inst === 'flute') return this.sing(n, t, dur, v * 0.62, { type: 'triangle', det: [0], lo: 1400, hi: 2600, at: 0.07, rel: 0.09, vib: 0.006 }, pan);
    if (inst === 'violin') return this.sing(n, t, dur, v * 0.20, { type: 'sawtooth', det: [-4, 5], lo: 1100, hi: 2700, at: 0.12, rel: 0.14, vib: 0.005 }, pan);
    if (inst === 'horn') return this.sing(n - 12, t, dur, v * 0.42, { type: 'sawtooth', det: [-3, 3], lo: 380, hi: 1150, at: 0.08, rel: 0.12, vib: 0.0015 }, pan);
    if (inst === 'pad') return this.sing(n, t, dur, v, { type: 'sawtooth', det: [-9, 8], lo: 420, hi: 1250, at: 0.55, rel: 0.45 }, pan);
    const base = { harp: 64, guitar: 60, pizz: 60, piano: 64, celesta: 76 }[inst]; this.play(inst, t, v, 2 ** ((n - base) / 12), this.music, pan, this.mwet);
  }

  update(G, dt) {
    const a = this.a; if (!a || a.state !== 'running' && !this.offline) return; const now = a.currentTime, f = G.flock, play = G.state === 'play';
    const cut = play ? 14000 * (1 - f.q) ** 2 + 1000 : 14000; this.tone.frequency.setTargetAtTime(cut, now, 0.06);
    // a big flock turning sounds like surf
    const sp = Math.min(1, Math.abs(f.lead.yr || 0) / 1.4 + Math.max(0, f.lead.v - 34) / 50), al = Math.min(1, f.waves.reduce((s, w) => s + w.k * Math.max(0, 1 - w.r / 20), 0)), big = Math.min(1, Math.sqrt(f.ns) / 26);
    this.wings.g.gain.setTargetAtTime(play ? (0.010 + 0.050 * big) * (0.4 + 0.6 * sp) * (1 - f.q * 0.7) : 0, now, 0.10); this.rush.g.gain.setTargetAtTime(play ? big * (0.010 + 0.085 * sp + 0.045 * al) * (1 - f.q * 0.4) : 0, now, 0.14); this.rush.b.frequency.setTargetAtTime(520 + 900 * sp + 300 * al, now, 0.12);
    this.wind.g.gain.setTargetAtTime(play ? 0.008 + f.q * 0.05 + 0.09 * Math.min(1, Math.max(0, f.lead.v - 28) / 36) : 0.006, now, 0.09); this.wind.b.frequency.setTargetAtTime(380 + f.q * 500 + 1100 * Math.min(1, Math.max(0, f.lead.v - 28) / 36), now, 0.12);
    if (this.next < now - 0.25) this.next = now + 0.05;
    while (this.next < now + 0.16) { this.tick(this.next, G); this.next += 60 / 104 / 4; this.step++; }
  }
  // mostly there is no music at all: four quiet bars, then a minute and more of birds and wind
  tick(t, G) {
    const st = this.step % 16; if (st === 0) { const moved = this.land !== undefined && this.land !== G.land, was = this.bars; this.land = G.land; if (this.bars > 0) this.bars--; else { this.gap--; if (this.gap <= 0 || (moved && this.gap < 12)) this.bars = 4; } if (was && !this.bars) { this.gap = 32 + Math.floor(Math.random() * 14); this.part = (this.part + 1) % 8; } if (this.bars === 4) this.in = this.land; }
    if (!this.bars) return; const { c, m } = SONG[this.part * 4 + 4 - this.bars], L = LAND[this.in] || LAND[0], nt = (d) => L.root + deg(MAJ, d), up = L.up || 0; t += Math.random() * 0.012;   // hands, not a machine
    if (st % 4 === 0) { const d = [c, c + 4, c + 7, c + 9, c + 11, c + 14][L.arp[st >> 1]]; let k = nt(d); while (k > 84) k -= 12; while (k < 50) k += 12; this.note(L.comp, k, t, 0.3, ({ harp: 0.30, pizz: 0.24, guitar: 0.20, piano: 0.18 }[L.comp]) * (st % 8 ? 0.7 : 1), Math.sin(st * 0.7) * 0.4); }
    if (st === 0) [c, c + 4].forEach((d, i) => { let k = nt(d); while (k > 69) k -= 12; while (k < 53) k += 12; this.note('pad', k, t, 60 / 104 * 3.7, 0.014, i - 0.5); });
    if (st % 2 === 0) { const x = m[st >> 1]; if (x !== '.' && x !== '-') { let hold = 1; for (let i = (st >> 1) + 1; i < 8 && m[i] === '-'; i++) hold++; this.note(L.lead, nt(+x) + up, t, hold * 0.27, 0.30, -0.12); } }
  }

  phrase(inst, notes, gap, v, t0, hold = 1.6) { const L = LAND[this.land || 0]; notes.forEach((d, i) => this.note(inst, L.root + (L.up || 0) + deg(MAJ, d), t0 + i * gap, gap * hold, v, (i / notes.length - 0.5) * 0.8)); }
  rain(k) { if (this.a) this.wet_.g.gain.setTargetAtTime(k * 0.10, this.a.currentTime, 0.4); }
  whirl(k) { if (this.a) this.spin.g.gain.setTargetAtTime(k * 0.55, this.a.currentTime, 0.2); }
  motor(k, p = 1) { if (!this.a) return; const t = this.a.currentTime; this.prop.g.gain.setTargetAtTime(k * k * 0.075, t, 0.12); this.prop.o.frequency.setTargetAtTime(74 * p, t, 0.15); this.prop.o2.frequency.setTargetAtTime(37 * p, t, 0.15); }
  sfx(n, x = 0, y = 0) {
    const a = this.a; if (!a) return; const t = a.currentTime + 0.003, W = this.wet, r = Math.random(), L = LAND[this.land || 0], ago = t - (this.last[n] || -9); const P = (...k) => this.play(...k);
    const gap = { join: 0.06, lost: 0.07, tick: 0.035, splash: 0.12, leaves: 0.07, skim: 0.2, warn: 0.5, cry: 0.4, stoop: 0.2, toss: 0.3, bonk: 0.12, hoop: 0.05, scream: 0.6, caw: 0.15, deep: 0.8 }[n]; if (gap && ago < gap) return; this.last[n] = t;
    switch (n) {
      case 'join': { const k = x < 16 ? x - 1 : 9 + ((x * 5) % 7), m = 60 + (L.root % 12) + PENTA[(k % 5 + 5) % 5] + 12 * Math.floor(k / 5); let q = m; while (q > 91) q -= 12; this.play('harp', t, 0.06, 2 ** ((q - 64) / 12), this.fx, r - 0.5, W); break; }
      case 'lost': P('pip', t, 0.13, 0.75 + r * 0.5, this.fx, r - 0.5, W); break;
      case 'warn': if (!this.bird('falcon', 0.6, r - 0.5, 50)) P('cry', t, 0.16, 1.05 + r * 0.1, this.fx, r - 0.5, W); break;
      case 'cry': if (!this.bird('falcon', 1.35, x, 24)) P('cry', t, 0.42, 0.92 + r * 0.08, this.fx, 0, W); break;
      case 'plop': P('splash', t, 0.16 * x, 1.5 + r * 0.4, this.fx, y, W); break;
      case 'stoop': this.sweep(t, 0.55, 380, 2100, 0.30); break; case 'toss': P('cry', t, 0.14, 1.25 + r * 0.15, this.fx, r - 0.5, W); this.sweep(t, 0.4, 500, 1500, 0.10); break;
      case 'bonk': P('thud', t, 0.95, 0.95 + r * 0.15); this.sweep(t, 0.25, 1800, 500, 0.12); break;
      case 'tick': P('ting', t, 0.20, 0.75 + x * 0.5 + r * 0.04, this.fx, r - 0.5, W); break;
      case 'new': this.phrase('harp', [5, 8, 12], 0.11, 0.26, t); break;
      case 'leaves': P('brush', t, 0.30, 0.8 + r * 0.5, this.fx, r - 0.5); break;
      case 'skim': this.phrase('celesta', [Math.min(15, x)], 0.08, 0.22, t); break;
      case 'gull': this.bird('gull', 0.8, x, 70); break; case 'call': this.bird('starling', 0.7, x, 60); break;
      case 'aim': this.phrase('harp', [1, 5], 0.10, 0.20, t); break; case 'won': this.phrase('celesta', [5, 8, 12], 0.09, 0.34, t); break;
      case 'caw': if (!this.bird('crow', 1.1, r - 0.5, 20)) P('cry', t, 0.20, 0.42 + r * 0.05, this.fx, r - 0.5, W); break; case 'scream': if (!this.bird('eagle', 1.5, r * 0.6 - 0.3, 16)) P('cry', t, 0.46, 0.60 + r * 0.05, this.fx, r - 0.5, W); break;
      case 'honks': this.bird(x || 'goose', 1, r - 0.5, 90); break;
      case 'deep': this.sweep(t, 1.4, 70, 190, 0.55); P('drum', t, 0.5, 0.55, this.fx, 0, W); break; case 'breach': P('splash', t, 1.0, 0.55 + r * 0.1, this.fx, r - 0.5, W); P('thud', t, 0.7, 0.6); break; case 'blow': this.sweep(t, 1.5, 1500, 420, 0.34 * (x || 1)); break;
      case 'whale': { const o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 900; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(330, t + 1.1); o.frequency.exponentialRampToValueAtTime(190, t + 1.9); o.frequency.exponentialRampToValueAtTime(260, t + 2.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.5); g.gain.linearRampToValueAtTime(0.10, t + 1.9); g.gain.linearRampToValueAtTime(0, t + 2.9); o.connect(f); f.connect(g); g.connect(this.fx); g.connect(this.wet); o.start(t); o.stop(t + 3); break; }
      case 'crackle': for (let i = 0; i < 9; i++) P('shake', t + i * 0.13 + Math.random() * 0.05, 0.10 + i * 0.05, 0.5 + Math.random() * 0.5, this.fx, r - 0.5, W); break;
      case 'thunder': { const d = t + (y || 0), v = Math.max(0.15, x || 0.4); if (v > 0.6) P('brush', d, 0.9 * v, 0.55, this.fx, 0, W); this.sweep(d, 0.5, 900, 120, 0.6 * v); this.sweep(d + 0.25, 2.4, 170, 55, 0.95 * v); P('drum', d, 0.8 * v, 0.42, this.fx, 0, W); P('drum', d + 0.32, 0.45 * v, 0.36, this.fx, 0, W); break; }
      case 'hoop': this.phrase('celesta', [Math.min(12, x), Math.min(12, x) + 4], 0.08, 0.40, t); break;
      case 'clean': this.phrase('celesta', [1, 5, 8].map((d) => d + Math.min(4, x - 1)), 0.08, 0.40, t); break;
      case 'squeeze': this.sweep(t, 0.30, 400, 2000, 0.16); break; case 'spread': this.sweep(t, 0.42, 1500, 420, 0.17); break;
      case 'splash': P('splash', t, 0.5, 0.85 + r * 0.25, this.fx, r - 0.5); break;
      case 'mile': this.phrase('celesta', [5, 8, 10, 12], 0.10, 0.34, t); break; case 'land': this.sweep(t, 2.0, 300, 2600, 0.10); this.phrase('harp', [1, 5, 8, 12], 0.11, 0.24, t); break; case 'drop': P('cymbal', t, 0.55, 1, this.fx, 0, W); P('drum', t, 0.8, 0.9, this.fx, 0, W); break;
      case 'fanfare': this.phrase('horn', [1, 5, 8, 10], 0.24, 0.75, t + 0.05, 2.6); this.phrase('violin', [8, 10, 12, 15], 0.24, 0.6, t + 0.05, 2.6); this.phrase('harp', [1, 3, 5, 8, 10, 12, 15], 0.07, 0.34, t + 0.2); break;
      case 'over': this.phrase('piano', [8, 7, 5, 3, 1], 0.34, 0.45, t); break;
    }
  }
  sweep(t, d, f0, f1, v) { const a = this.a, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.S.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.0; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * 0.45); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f); f.connect(g); g.connect(this.fx); g.connect(this.wet); s.start(t, Math.random()); s.stop(t + d + 0.02); }
  toggle() { this.muted = !this.muted; if (this.a) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.a.currentTime, 0.02); return this.muted; }
  sleep(on) { if (!this.a || this.offline) return; clearTimeout(this.nap); if (this.turn) { this.turn = null; this.hush(true); } if (on) this.a.suspend(); else { const g = this.world.gain; g.cancelScheduledValues(0); if (g.value < 1) g.setTargetAtTime(1, this.a.currentTime, 0.12); this.a.resume(); } }
}
