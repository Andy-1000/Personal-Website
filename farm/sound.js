// A few soft sounds, made from scratch: a pluck for each letter, turned earth, and a small chord when a letter is won.
const hz = (n) => 440 * 2 ** ((n - 69) / 12), SCALE = [0, 2, 4, 7, 9], note = (d) => 57 + SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
export class Sound {
  constructor() { this.off = false; }
  start() { if (this.a) { if (this.a.state === 'suspended') this.a.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const a = this.a = new C(), lim = a.createDynamicsCompressor(); this.out = a.createGain(); this.out.gain.value = this.off ? 0 : .8; lim.connect(this.out); this.out.connect(a.destination); this.bus = lim; const n = a.sampleRate, b = this.hiss = a.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  mute(v) { this.off = v; if (this.out) this.out.gain.setTargetAtTime(v ? 0 : .8, this.a.currentTime, .05); }
  pluck(n, when = 0, v = .16, long = .5) { const a = this.a; if (!a || this.off) return; const t = a.currentTime + when, g = a.createGain(), f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + long); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0006, t + long); for (const [type, m, k] of [['triangle', 1, 1], ['sine', 2.005, .32]]) { const o = a.createOscillator(), q = a.createGain(); o.type = type; o.frequency.value = hz(n) * m; q.gain.value = k; o.connect(q); q.connect(f); o.start(t); o.stop(t + long + .05); } f.connect(g); g.connect(this.bus); }
  earth(when = 0, v = .3, pitch = 420) { const a = this.a; if (!a || this.off) return; const t = a.currentTime + when, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(pitch * 2.4, t); f.frequency.exponentialRampToValueAtTime(pitch * .5, t + .16); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .2); s.connect(f); f.connect(g); g.connect(this.bus); s.start(t, Math.random() * .7, .25); }
  // the sound of water, louder the nearer it is
  air(v) { const a = this.a; if (!a) return; if (!this.brook) { const s = a.createBufferSource(), f = a.createBiquadFilter(), q = a.createBiquadFilter(), w = this.brook = a.createGain(); s.buffer = this.hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5; q.type = 'lowpass'; q.frequency.value = 1500; w.gain.value = 0; s.connect(f); f.connect(q); q.connect(w); w.connect(this.bus); s.start(); const o = a.createOscillator(), d = a.createGain(); o.frequency.value = .23; d.gain.value = 190; o.connect(d); d.connect(f.frequency); o.start(); } this.brook.gain.setTargetAtTime(v * v * .07, a.currentTime, .8); }
  tap(i) { this.start(); this.pluck(note(2 + i), 0, .2, .3); }
  back() { this.pluck(note(1), 0, .13, .24); }
  no() { this.pluck(45, 0, .13, .25); this.pluck(44, .09, .11, .3); }
  plant(n) { for (let i = 0; i < n; i++) { this.earth(i * .065, .34, 380 + i * 30); this.pluck(note(i), i * .065, .08, .4); } }
  gather(i) { this.pluck(note(5 + i), .5 + i * .05, .09, .45); }
  good() { this.pluck(note(6), 0, .1, .4); this.pluck(note(8), .07, .1, .5); }
  reap(k) { this.pluck(note(3 + Math.floor(k * 11)), 0, .1, .45); }
  coin() { this.pluck(note(9), 0, .16, .35); this.pluck(note(12), .06, .16, .6); }
  build() { for (let i = 0; i < 4; i++) this.earth(i * .09, .5, 300 - i * 30); [0, 2, 4].forEach((d, i) => this.pluck(note(d + 2), .36 + i * .07, .14, .9)); }
  seed(when) { [0, 2, 4].forEach((d, i) => this.pluck(note(10 + d), when + i * .07, .08, .8)); }
  land(when) { [0, 1, 2, 4, 5, 7].forEach((d, i) => this.pluck(note(d), when + i * .16, .12, 2.2)); }
  won() { [0, 2, 4, 7].forEach((d, i) => this.pluck(note(5 + d), .35 + i * .09, .15, 1.5)); }
}
