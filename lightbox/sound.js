// All the sound, made from scratch: struck glass, tuned to a five-note scale.
const SCALE = [0, 2, 4, 7, 9], hz = (d) => 392 * 2 ** ((SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12);
export class Sound {
  constructor(off) { this.off = off; }
  wake() { if (!this.a) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const a = this.a = new AC(), lim = a.createDynamicsCompressor(); this.out = a.createGain(); this.out.gain.value = this.off ? 0 : 0.8; lim.connect(this.out); this.out.connect(a.destination); this.bus = lim; const n = a.sampleRate, b = this.hiss = a.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } if (this.a.state === 'suspended') this.a.resume(); }
  set(off) { this.off = off; if (this.a) this.out.gain.setTargetAtTime(off ? 0 : 0.8, this.a.currentTime, 0.03); }
  glass(d, v = 0.2, at = 0, long = 1) { const a = this.a; if (!a || this.off) return; const t = a.currentTime + at; for (const [m, g, k] of [[1, 1, 0.9], [2.76, 0.32, 0.4], [5.4, 0.13, 0.16]]) { const o = a.createOscillator(), e = a.createGain(); o.frequency.value = hz(d) * m; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(v * g, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + k * long); o.connect(e); e.connect(this.bus); o.start(t); o.stop(t + k * long + 0.05); } }
  puff(v, f, long, at = 0, type = 'bandpass') { const a = this.a; if (!a || this.off) return; const t = a.currentTime + at, s = a.createBufferSource(), b = a.createBiquadFilter(), e = a.createGain(); s.buffer = this.hiss; b.type = type; b.frequency.value = f; b.Q.value = 0.8; e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(0.0001, t + long); s.connect(b); b.connect(e); e.connect(this.bus); s.start(t, Math.random() * 0.5); s.stop(t + long); }
  low(v, f, at = 0) { const a = this.a; if (!a || this.off) return; const t = a.currentTime + at, o = a.createOscillator(), e = a.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.16); e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(e); e.connect(this.bus); o.start(t); o.stop(t + 0.25); }
  slide() { this.puff(0.1, 1800, 0.07); }
  no() { this.low(0.22, 170); this.low(0.18, 140, 0.1); }
  on(step, k) { this.glass(step + k, 0.16, k * 0.05); }
  burst(k) { this.glass(5 + (k % 9), 0.11, 0, 0.5); this.puff(0.14, 5200, 0.12, 0, 'highpass'); }
  boom(big) { this.low(big ? 0.55 : 0.34, big ? 130 : 170); this.puff(big ? 0.3 : 0.18, 900, 0.22); }
  land(v = 0.05) { this.puff(v, 2600, 0.035); }
  cheer(n) { for (let i = 0; i < n; i++) this.glass(3 + i * 2, 0.15, i * 0.07, 1.4); }
}
