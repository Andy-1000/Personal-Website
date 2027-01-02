// The birds on the pause page. Each is the very bird that flies in the game, drawn in a small
// studio with a daylight of its own, so that it looks its best at any hour, and copied into the
// page, where it scrolls like any other picture. Tap one and it flies a turn along its row.
import { T, U, SUN } from './kit.js';
import { Aviary } from './birds.js';
import { KINDS, SP, BEAT, put } from './flight.js';

const PI = Math.PI, cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const SIDE = 384, WIDE = 1.5, UP = 0.30, FOV = 20, FAR = WIDE / 2 / Math.tan(FOV * PI / 360);   // the square a bird is drawn in, how many wingspans across it is, how far down we look on the bird
const SPAN = SP.map((s) => (s.arm + s.hand + s.pLen[1]) * 2), REAL = SP.map((s, k) => Math.log(s.size * SPAN[k])), LO = Math.min(...REAL), HI = Math.max(...REAL);
const DAY = { sun: new T.Vector3(-0.42, 0.72, 0.55).normalize(), top: new T.Color('#3f82bf'), hor: new T.Color('#dee7ea'), gnd: new T.Color('#8b8a72'), glow: new T.Color('#ffedd6') };
const REST = { yaw: -0.36, bank: 0.16, pitch: 0.05, ph: 1.6, am: 0.9, sh: 0, tl: 0.45, tn: 0 };   // how it waits there, wings up and face towards you, until it is asked to fly
const EYE = 300;   // how far off you stand from a flying one, in pixels: the less, the more it grows as it comes by

export class Album {
  constructor(renderer) {
    this.r = renderer; this.scene = new T.Scene(); this.av = new Aviary(this.scene); this.cam = new T.PerspectiveCamera(FOV, 1, 0.1, 50); this.cam.position.set(0, Math.sin(UP) * FAR, Math.cos(UP) * FAR); this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld();
    // one sun and one sky, as in the game, so that nothing has to be built twice
    const sun = new T.DirectionalLight('#fff0dd', 3.5), sky = new T.HemisphereLight('#b9cbdd', '#7d7a66', 1.75); sun.castShadow = true; sun.position.copy(DAY.sun).multiplyScalar(9); this.scene.add(sun, sky, sun.target);
    // drawn with the game's own colours, then read back: three.js gives those only to the screen and to targets of this sort
    this.t = new T.WebGLRenderTarget(SIDE, SIDE, { samples: 4, internalFormat: 'RGBA8', colorSpace: T.SRGBColorSpace, generateMipmaps: false }); this.t.isXRRenderTarget = true;
    this.raw = new Uint8Array(SIDE * SIDE * 4); this.fly = document.createElement('canvas'); this.fly.width = this.fly.height = SIDE; this.fly.className = 'flyer'; this.fx = this.fly.getContext('2d'); this.img = this.fx.createImageData(SIDE, SIDE); this.fit = {}; this.seen = {}; this.up = new T.Vector3(); this.rows = []; this.want = []; this.now = null; this.had = '';
  }
  // one bird, one moment of its wingbeat
  shoot(k, q) {
    const r = this.r, old = { near: U.near.value, night: U.night.value, shade: U.shade.value, sun: SUN.clone(), top: U.top.value.clone(), hor: U.hor.value.clone(), gnd: U.gnd.value.clone(), glow: U.glow.value.clone() }, tgt = r.getRenderTarget(), a = r.getClearAlpha(), c = r.getClearColor(new T.Color());
    U.near.value = U.night.value = U.shade.value = 0; SUN.copy(DAY.sun); for (const n of ['top', 'hor', 'gnd', 'glow']) U[n].value.copy(DAY[n]);
    const cp = Math.cos(q.pitch), fx = Math.cos(q.yaw) * cp, fz = -Math.sin(q.yaw) * cp, u = this.up.set(Math.sin(q.yaw) * Math.sin(q.bank), Math.cos(q.bank), Math.cos(q.yaw) * Math.sin(q.bank));
    this.av.begin(this.cam.position, 1e9); put(this.av, KINDS[k], 0, 0, 0, 1 / SPAN[k], fx, Math.sin(q.pitch), fz, u.x, u.y, u.z, q.ph, q.am, q.sh, q.tl, q.tn, 0, 0.5, 0); this.av.end(); for (const b in this.av.b) this.av.b[b].mesh.receiveShadow = false;
    r.setRenderTarget(this.t); r.setClearColor(0, 0); r.info.render.frame++; r.render(this.scene, this.cam); r.readRenderTargetPixels(this.t, 0, 0, SIDE, SIDE, this.raw);
    r.setRenderTarget(tgt); r.setClearColor(c, a); SUN.copy(old.sun); for (const n of ['near', 'night', 'shade']) U[n].value = old[n]; for (const n of ['top', 'hor', 'gnd', 'glow']) U[n].value.copy(old[n]);
    // right way up, and the soft edges given back their full colour
    const s = new Uint32Array(this.raw.buffer), d = new Uint32Array(this.img.data.buffer), R = this.raw, D = this.img.data; let x0 = SIDE, x1 = -1, y0 = SIDE, y1 = -1;
    for (let y = 0; y < SIDE; y++) { let i = (SIDE - 1 - y) * SIDE, j = y * SIDE, hit = false; for (let x = 0; x < SIDE; x++, i++, j++) { const v = s[i]; if (!v) { d[j] = 0; continue; } const al = v >>> 24; if (al === 255) d[j] = v; else if (al) { const f = 255 / al, p = i * 4, o = j * 4; D[o] = R[p] * f; D[o + 1] = R[p + 1] * f; D[o + 2] = R[p + 2] * f; D[o + 3] = al; } else { d[j] = 0; continue; } if (x < x0) x0 = x; if (x > x1) x1 = x; hit = true; } if (hit) { if (y < y0) y0 = y; y1 = y; } }
    this.fx.putImageData(this.img, 0, 0); return [x0, y0, x1 + 1, y1 + 1];
  }
  // its portrait, as sharp as the screen can show it. small birds are drawn a little smaller, as they should be
  portrait(k, cv, w, h) {
    const b = (this.seen[k] ??= this.shoot(k, REST)), m = 0.62 + 0.38 * (REAL[k] - LO) / (HI - LO), bw = b[2] - b[0], bh = b[3] - b[1], f = Math.min(w * 0.98 / bw, h * 0.98 / bh) * m, X = (b[0] + b[2]) / 2, Y = (b[1] + b[3]) / 2, vw = w / f, vh = h / f, s = Math.max(vw, vh);
    this.cam.setViewOffset(SIDE, SIDE, X - s / 2, Y - s / 2, s, s); this.shoot(k, REST); this.cam.clearViewOffset(); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, cv.width, cv.height); const e = SIDE / s; c.drawImage(this.fly, (s - vw) / 2 * e, (s - vh) / 2 * e, vw * e, vh * e, 0, 0, cv.width, cv.height);
    this.fit[k] = { f, x: (SIDE / 2 - X) * f, y: (SIDE / 2 - Y) * f }; cv.classList.add('on');
  }
  // the page itself: a row for each kind, made again only when there is a new one or the page has changed its size
  open(list, birds, tapped) {
    const had = birds.map((b) => b.k).join(); if (had !== this.had) { this.had = had; const old = new Map(this.rows.map((r) => [r.k, r])); this.rows = birds.map((b) => old.get(b.k) || this.row(b, tapped)); list.replaceChildren(...this.rows.map((r) => r.li)); } this.size();
  }
  row({ k, name, text }, tapped) {
    const li = document.createElement('li'), b = document.createElement('button'), box = document.createElement('span'), cv = document.createElement('canvas'), t = document.createElement('span'), n = document.createElement('b'), s = document.createElement('span'); b.type = 'button'; box.className = 'box'; cv.width = cv.height = 1; t.className = 'txt'; n.textContent = name; s.textContent = text; t.append(n, ' ', s); box.append(cv); b.append(box, t); li.append(b);
    const r = { k, li, box, cv, w: 0, h: 0, px: 0 }; b.addEventListener('click', () => { tapped(k); this.go(r); }); return r;
  }
  size() { const a = this.rows[0]; if (!a) return; const w = a.box.clientWidth, h = a.box.clientHeight, px = Math.min(3, Math.max(2, devicePixelRatio || 1)); if (!w || !h) return; this.want = this.rows.filter((r) => r.w !== w || r.h !== h || r.px !== px); for (const r of this.want) { r.nw = w; r.nh = h; r.npx = px; } }
  paint(r) { r.w = r.nw; r.h = r.nh; r.px = r.npx; r.cv.width = Math.round(r.w * r.px); r.cv.height = Math.round(r.h * r.px); this.portrait(r.k, r.cv, r.w, r.h); }
  go(r) {
    this.land(); if (r.w === 0) return; const s = SP[r.k], wide = r.li.clientWidth - r.box.offsetLeft - r.w / 2, A = this.calm ? 0 : cl((wide - 46) / 1.64, 60, 190), B = A * 0.45, big = (REAL[r.k] - LO) / (HI - LO), secs = this.calm ? 1.8 : 2.9 + 0.7 * big;
    this.now = { r, t0: 0, secs, A, B, s0: Math.atan2(0.45, Math.tan(-REST.yaw)), beats: Math.max(3, Math.round(BEAT[r.k] * secs * 0.95)), glide: s.glide * 0.44, tuck: s.bound > 0.5 ? 0.34 : 0 }; r.li.classList.add('up'); const f = this.fit[r.k], w = SIDE * f.f; this.fly.style.width = this.fly.style.height = w + 'px'; this.fly.style.margin = `${-w / 2}px 0 0 ${-w / 2}px`; this.move(0); r.box.append(this.fly); r.cv.style.visibility = 'hidden';
  }
  land() { const n = this.now; if (!n) return; this.now = null; n.r.cv.style.visibility = ''; n.r.li.classList.remove('up'); this.fly.remove(); }
  // once round: out along the near side of the row, a turn away at the end of it, back along the far side and round into its place
  at(n, w) { const s = n.s0 + w * 2 * PI, up = Math.sin(w * PI) ** 2; return [n.A * (Math.cos(n.s0) - Math.cos(s) + 0.19 * sm(0.58, 0.85, w) * sm(1, 0.87, w)), n.A * 0.17 * up, n.B * (Math.sin(s) - Math.sin(n.s0)) + n.A * 0.42 * up]; }
  move(u) {
    const n = this.now, k = n.r.k, f = this.fit[k], w = lerp(u, u * u * (3 - 2 * u), 0.55), p = this.at(n, w), a = this.at(n, w - 0.004), b = this.at(n, w + 0.004), tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], mid = sm(0, 0.14, u) * sm(1, 0.84, u), q = { ...REST };
    if (n.A) { q.yaw = Math.atan2(-tz, tx); q.pitch = REST.pitch + Math.atan2(ty, Math.hypot(tx, tz)) * 0.8; const s = n.s0 + w * 2 * PI, turn = (n.A * n.B) / Math.hypot(n.A * Math.sin(s), n.B * Math.cos(s)) ** 3 * n.A * 0.30; q.bank = lerp(REST.bank, -cl(0.16 + turn * 0.34, 0, 0.85), mid); q.tn = -0.5 * mid * cl(turn, 0, 1); }
    const rest = sm(0, 0.07, n.glide / 2 - Math.abs(u - 0.60)); q.ph = REST.ph + 2 * PI * n.beats * u; q.am = lerp(REST.am + 0.1 * mid, 0, rest); q.sh = n.tuck * rest; q.tl = REST.tl + 0.25 * mid * (1 - rest);
    this.shoot(k, q); const e = p[2] * Math.cos(UP) + p[1] * Math.sin(UP), g = EYE / (EYE - e); this.fly.style.transform = `translate3d(${(p[0] * g + f.x).toFixed(2)}px,${((p[2] * Math.sin(UP) - p[1] * Math.cos(UP)) * g + f.y).toFixed(2)}px,0) scale(${g.toFixed(4)})`;
  }
  // called for every picture while the game is stopped: a few portraits at a time, then whoever is in the air
  tick(now) {
    const t0 = performance.now(); while (this.want.length && performance.now() - t0 < 7) { const r = this.want.shift(); if (this.now && this.now.r === r) this.land(); this.paint(r); }
    const n = this.now; if (!n) return; n.t0 ||= now; const u = (now - n.t0) / 1000 / n.secs; if (u >= 1) this.land(); else this.move(u);
  }
}
