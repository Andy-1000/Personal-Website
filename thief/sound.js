let ac, out, on = true;
export const setSound = (v) => { on = v; };
function start() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ac = new A(); out = ac.createGain(); out.gain.value = .32; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return true; }
// A soft plucked note, like a thumb piano.
function pluck(f, at = 0, v = .5, len = .9) { const t = ac.currentTime + at; [[1, v], [3.01, v * .16], [5.4, v * .05]].forEach(([m, g]) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0008, t + len / m ** .5); o.connect(a).connect(out); o.start(t); o.stop(t + len + .1); }); }
function puff(at, len, f0, f1, v) { const t = ac.currentTime + at, n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n); const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.Q.value = .9; q.frequency.setValueAtTime(f0, t); q.frequency.linearRampToValueAtTime(f1, t + len); g.gain.value = v; s.connect(q).connect(g).connect(out); s.start(t); }
const S = {
  lift: () => pluck(587, 0, .32, .5), back: () => pluck(440, 0, .25, .4), no: () => { pluck(196, 0, .4, .4); pluck(174.600, .11, .4, .5); },
  fly: () => { for (let i = 0; i < 6; i++) puff(i * .13, .1, 500, 900, .5); }, change: () => { puff(0, .35, 700, 3200, .35); [523.250, 659.250, 783.990].forEach((f, i) => pluck(f, .05 + i * .07, .34)); },
  win: () => [392, 523.250, 659.250, 783.990, 1046.500].forEach((f, i) => pluck(f, i * .11, .4, 1.500)), hint: () => { pluck(659.250, 0, .28, .6); pluck(880, .12, .28, .8); },
};
export const sound = (k) => { if (on && start()) S[k](); };
