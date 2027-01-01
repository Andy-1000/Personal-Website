// All the sound, made from scratch. Every foot plays a note, low for long legs and
// high for short ones, so each beast walks to a tune of its own. Each beast that
// joins the parade brings an instrument.
const hz = (n) => 440 * 2 ** ((n - 69) / 12), PI2 = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const P5 = [0, 2, 4, 7, 9], deg = (d) => P5[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
const ROOT = { hills: 62, lake: 65, steps: 60, gorge: 67, snow: 63, drums: 62, sea: 58, peaks: 65 };
// eight bars; a number is a step of the five-note scale, - holds, . rests
const KOTO = ['0 2 4 5 7 5 4 2', '1 3 5 6 8 6 5 3', '-1 2 4 7 5 4 2 4', '0 3 5 7 6 5 3 2', '0 2 4 5 7 5 4 2', '-2 1 3 5 6 5 3 1', '-1 2 4 6 7 6 4 2', '0 2 3 5 7 . . .'].map((s) => s.split(' '));
const FLUTE = ['7 - - 8 9 - 7 -', '8 - - - 6 - 5 -', '7 - 9 - 10 - 9 7', '8 - - - - - . .', '9 - - 10 12 - 10 9', '8 - 7 - 6 - - -', '7 - 6 - 5 - 4 -', '5 - - - - - . .'].map((s) => s.split(' '));
const BASS = [0, 1, -1, 0, 0, -2, -1, 0];

export class Sound {
  constructor() { this.muted = false; this.beat = 0; this.next = 0; this.last = {}; this.root = 62; this.lastStep = 0; }
  start() {
    if (this.a) { if (this.a.state === 'suspended') this.a.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const a = this.a = new AC({ latencyHint: 'interactive' }); if (a.state === 'suspended') a.resume();
    const G = (v, to) => { const g = a.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }; const lim = a.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 5; lim.attack.value = 0.005; lim.release.value = 0.2; this.out = G(this.muted ? 0 : 0.9, a.destination); lim.connect(this.out);
    this.fx = G(0.9, lim); this.tone = a.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 9000; this.tone.connect(lim); this.music = G(0.55, this.tone); this.make(a); const v = a.createConvolver(); v.buffer = this.S.hall; v.connect(lim); this.wet = G(0.34, v);
    const loop = (buf, type, f, q) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = G(0, lim); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return { b, g, s }; }; this.brush = loop(this.S.noise, 'bandpass', 1900, 0.8); this.paper = loop(this.S.crackle, 'bandpass', 620, 0.6); this.low = loop(this.S.noise, 'lowpass', 95, 0.8); this.next = a.currentTime + 0.3;
  }
  make(a) {
    const R = a.sampleRate, S = this.S = {}, rnd = () => Math.random() * 2 - 1, ex = Math.exp, sin = (x) => Math.sin(PI2 * x), mk = (d, f, ch = 1) => { const n = (d * R) | 0, b = a.createBuffer(ch, n, R); for (let c = 0; c < ch; c++) { const o = b.getChannelData(c); for (let i = 0; i < n; i++) o[i] = f(i / R, i, c) * Math.min(1, (n - i) / 500); } return b; };
    const string = (d, f, bright, damp) => { const N = Math.round(R / f), L = new Float32Array(N); let p = 0, k = 0, m = 0, av = 0; for (let i = 0; i < N; i++) { p += (rnd() - p) * bright; L[i] = p; } for (const v of L) av += v / N; for (let i = 0; i < N; i++) { L[i] -= av; m = Math.max(m, Math.abs(L[i])); } const b = mk(d, () => { const j = (k + 1) % N, v = L[k]; L[k] = (L[k] * 0.5 + L[j] * 0.5) * damp; k = j; return v / m; }); b.tune = f / (R / (N + 0.5)); return b; };
    S.koto = string(1.9, hz(62), 0.42, 0.9968); S.soft = string(0.7, hz(62), 0.16, 0.984); S.low = string(1.8, hz(38), 0.18, 0.9975);
    S.wood = mk(0.13, (t) => (sin(hz(74) * t) + 0.45 * sin(hz(74) * 2.71 * t) * ex(-t * 50)) * ex(-t * 42) * Math.min(1, t * 2500) * 0.7); S.bell = mk(3.2, (t) => { const f = hz(74); return (sin(f * t) * ex(-t * 1.5) + 0.35 * sin(f * 2.76 * t) * ex(-t * 3) + 0.14 * sin(f * 5.4 * t) * ex(-t * 7)) * Math.min(1, t * 400) * 0.5; });
    let p = 0, n1 = 0; S.taiko = mk(0.9, (t) => { p += (62 + 60 * ex(-t * 30)) / R; n1 += (rnd() - n1) * 0.16; return (sin(p) * ex(-t * 6.5) + 0.25 * sin(p * 1.62) * ex(-t * 13) + n1 * 1.1 * ex(-t * 42)) * Math.min(1, t * 700); }); let h = 0; S.shake = mk(0.09, (t) => { const n = rnd(), v = n - h; h = n; return v * Math.min(1, t * 60) * ex(-t * 46) * 0.35; });
    let y = 0; S.splash = mk(1, (t) => { y += (rnd() - y) * (0.55 * ex(-t * 3.6) + 0.03); return y * Math.min(1, t * 50) * ex(-t * 4) * 1.2; }); let w = 0; S.whoosh = mk(0.42, (t) => { w += (rnd() - w) * (0.05 + 0.26 * Math.sin(Math.PI * t / 0.42)); return w * Math.sin(Math.PI * t / 0.42) ** 1.5; }); let d = 0; S.drop = mk(0.3, (t) => { d += (520 + 900 * (1 - ex(-t * 22))) / R; return sin(d) * ex(-t * 17) * Math.min(1, t * 400) * 0.6; });
    let c = 0; S.crackle = mk(3, () => { if (Math.random() < 0.0016) c = rnd() * 1.4; c *= 0.93; return c + rnd() * 0.10; }); S.noise = mk(2, rnd); const v1 = [0, 0]; S.hall = mk(2.1, (t, i, q) => { v1[q] += (rnd() - v1[q]) * (0.7 * ex(-t * 1.6) + 0.1); return v1[q] * ex(-t * 2.8) * Math.min(1, t * 80) * 0.45; }, 2);
  }
  play(n, t, v, rate = 1, bus = this.fx, wet = true, pan = 0) { const a = this.a; if (!a || v <= 0.002) return; const b = this.S[n], s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.playbackRate.value = rate * (b.tune || 1); g.gain.value = v; s.connect(g); let o = g; if (pan && a.createStereoPanner) { o = a.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(bus); if (wet) o.connect(this.wet); s.start(t); }
  sing(n, t, dur, v) { const a = this.a, o = a.createOscillator(), o2 = a.createOscillator(), g = a.createGain(), l = a.createBiquadFilter(), vb = a.createOscillator(), vg = a.createGain(), f = hz(n), e = t + dur; o.type = 'triangle'; o2.type = 'sine'; o.frequency.setValueAtTime(f * 0.985, t); o.frequency.linearRampToValueAtTime(f, t + 0.06); o2.frequency.value = f * 2; vb.frequency.value = 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.008, t + 0.4); vb.connect(vg); vg.connect(o.frequency); l.type = 'lowpass'; l.frequency.value = 2300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.07); g.gain.setTargetAtTime(0, e - 0.05, 0.09); const g2 = a.createGain(); g2.gain.value = 0.12; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(l); l.connect(this.music); l.connect(this.wet); for (const q of [o, o2, vb]) { q.start(t); q.stop(e + 0.6); } }
  get t() { return this.a ? this.a.currentTime : 0; }
  often(k, gap) { const t = this.t; if (t - (this.last[k] || -9) < gap) return true; this.last[k] = t; return false; }

  /* the world */
  step(b, i, f) { if (!this.a || this.often('st', 0.045)) return; const L = b.L || 60, top = clamp(9 - Math.log2(L / 12) * 2.6, -3, 9), n = Math.round(top) + [0, 2, 1, 4, 3, 5][i % 6], k = f > 0.9; this.play('soft', this.t, 0.20 + 0.16 * f, 2 ** ((this.root + deg(n) - 62) / 12)); this.play('wood', this.t, 0.07 + f * 0.05, k ? 0.5 : 0.8 + (i % 3) * 0.14, this.fx, false); if (k) this.play('taiko', this.t, 0.16 * f, 1.3, this.fx, false); }
  thud(f) { if (!this.often('th', 0.08)) this.play('taiko', this.t, clamp(0.3 * f, 0, 0.5), 1.15); }
  drum(f) { if (this.often('dr', 0.1)) return; this.play('taiko', this.t, 0.9, 0.92); this.play('taiko', this.t + 0.16, 0.3, 1.25); }
  whoosh(f) { if (!this.often('wh', 0.1)) this.play('whoosh', this.t, 0.34 * clamp(f, 0.3, 1.2), 1.2); }
  flap(f) { if (!this.often('fl', 0.12)) this.play('whoosh', this.t, 0.4 * f, 0.8); }
  splash(f) { if (!this.often('sp', 0.14)) this.play('splash', this.t, 0.55 * clamp(f, 0.2, 1.3), 1.1); }
  puff(f) { if (!this.often('pu', 0.12)) { this.play('whoosh', this.t, 0.5 * f, 0.55); this.play('bell', this.t, 0.05, 2 ** ((this.root + deg(5) - 74) / 12)); } }
  drop(c, big) { if (!this.a) return; this.play('drop', this.t, 0.28, 1 + c * 0.05); this.play('koto', this.t + 0.02, 0.40, 2 ** ((this.root + deg(7 + Math.min(c, 9)) - 62) / 12)); if (big) this.play('koto', this.t + 0.1, 0.34, 2 ** ((this.root + deg(10 + Math.min(c, 9)) - 62) / 12)); }
  pot(k) { if (!this.a) return; for (let i = 0; i < 5; i++) this.play('koto', this.t + i * 0.055, 0.34, 2 ** ((this.root + deg(4 + k + i * 2) - 62) / 12)); this.play('bell', this.t, 0.3, 2 ** ((this.root + deg(7) - 74) / 12)); }
  join(n) { if (!this.a) return; [7, 9, 10, 12].forEach((d, i) => this.play('koto', this.t + i * 0.08, 0.36, 2 ** ((this.root + deg(d) - 62) / 12))); this.play('taiko', this.t, 0.5, 1); }
  place() { if (this.a) { this.play('bell', this.t, 0.26, 2 ** ((this.root + 12 - 74) / 12)); } }
  graft(k, len) { if (!this.a) return; const n = clamp(Math.round(len / 70), 2, 6); for (let i = 0; i < n; i++) this.play('koto', this.t + i * 0.045, 0.28, 2 ** ((this.root + deg(2 + i * 2 + k) - 62) / 12)); this.play('drop', this.t, 0.2, 0.7); }
  wake(b) { if (!this.a) return; const t = this.t; this.play('bell', t, 0.55, 1); this.play('taiko', t + 0.02, 0.5, 0.8); [0, 2, 4, 5, 7, 9, 10, 12, 14].forEach((d, i) => this.play('koto', t + 0.30 + i * 0.062, 0.22 + i * 0.018, 2 ** ((this.root + deg(d) - 62) / 12))); this.beat = 0; this.next = t + 1.25; }
  pop(c) { if (this.a) this.play('koto', this.t, 0.22, 2 ** ((deg(c % 11) + 62 - 62) / 12)); }
  tick() { if (this.a) this.play('wood', this.t, 0.2, 0.9); }
  crunch(f) { if (!this.a) return; for (let i = 0; i < 4; i++) this.play('whoosh', this.t + i * 0.05, 0.3 * f, 1.8 - i * 0.25); this.play('taiko', this.t, 0.5 * f, 0.7); }
  close() { if (this.a) { this.play('whoosh', this.t, 0.5, 0.4); this.play('whoosh', this.t + 0.3, 0.4, 0.5); } }
  shut() { if (!this.a) return; this.play('wood', this.t, 0.6, 0.4); this.play('taiko', this.t, 0.5, 0.8); [5, 4, 2, 0].forEach((d, i) => this.play('koto', this.t + 0.18 + i * 0.13, 0.30, 2 ** ((this.root + deg(d) - 62) / 12))); }
  scratch(v) { this.sc = clamp(v / 900, 0, 1); }
  near(f) { this.fear = f; }
  mute() { this.muted = !this.muted; if (this.a) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.t, 0.03); return this.muted; }
  sleep(h) { if (this.a) h ? this.a.suspend() : this.a.resume(); }

  /* the tune */
  update(G, hero, dt) {
    const a = this.a; if (!a) return; const t = a.currentTime; this.sc = (this.sc || 0) * (1 - Math.min(1, dt * 9)); this.brush.g.gain.setTargetAtTime(this.sc * 0.10, t, 0.02); this.brush.b.frequency.setTargetAtTime(1300 + this.sc * 1700, t, 0.04); const run = G.state === 'run', f = run ? this.fear || 0 : G.state === 'shut' || (G.state === 'open' && G.closeT < 0.8) ? 0.7 : 0; this.paper.g.gain.setTargetAtTime(f * 0.5, t, 0.08); this.low.g.gain.setTargetAtTime(f * 0.34, t, 0.1); this.tone.frequency.setTargetAtTime(run ? (G.slow < 0.5 ? 1100 : hero && hero.sub > 0.6 ? 1500 : 9000) : 5200, t, 0.08);
    if (t > this.next + 0.5) this.next = t + 0.05; const spb = run ? 60 / (196 + Math.min(44, (G.dist || 0) * 0.07)) : 60 / 150;
    while (this.next < t + 0.14) { const q = this.next, s = this.beat % 8, bar = (this.beat >> 3) % 8, n = G.parade || 0; if (s === 0 && run && G.where && ROOT[G.where] !== undefined && bar % 2 === 0) this.root = ROOT[G.where]; const r = this.root, k = KOTO[bar][s];
      if (run) { if (k !== '.' && (G.runT > 6 || s % 2 === 0)) this.play('koto', q, (s === 0 ? 0.34 : 0.20) * (0.8 + Math.random() * 0.3), 2 ** ((r + deg(+k) - 62) / 12), this.music, true, (s - 4) * 0.08); if (s === 0 || (s === 5 && bar % 2)) this.play('low', q, 0.55, 2 ** ((r - 24 + deg(BASS[bar]) - 38) / 12), this.music, false);
        const fl = FLUTE[bar][s]; if ((n > 0 || (G.dist > 90 && ((this.beat >> 6) % 2))) && fl !== '-' && fl !== '.') { let e = 1; while (s + e < 8 && FLUTE[bar][s + e] === '-') e++; this.sing(r + deg(+fl), q, e * spb * 0.96, 0.15); }
        if (n > 1 && (s === 0 || s === 3 || s === 6)) this.play('taiko', q, s ? 0.20 : 0.34, 1, this.music, false); if (n > 2) this.play('shake', q, s % 2 ? 0.5 : 0.24, 1, this.music, false); if (n > 3 && s % 4 === 2) this.play('bell', q, 0.10, 2 ** ((r + deg(+k === +k ? +k + 5 : 5) - 74) / 12), this.music); if (n > 4 && s % 2) this.play('wood', q, 0.3, 1 + (s % 3) * 0.2, this.music, false);
      } else if (G.state === 'draw' && (s === 0 || (s === 3 && bar % 2) || s === 5) && Math.random() < 0.72) this.play('koto', q, 0.13 + Math.random() * 0.06, 2 ** ((62 + deg([0, 4, 2, 5, 7, 3, 1, 4][bar] + (s > 2 ? 2 : 0)) - 62) / 12), this.music);
      this.beat++; this.next += spb; }
  }
}
