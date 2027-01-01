// Draws the board, takes the player's swaps, and plays out what the rules decide.
import { Board, N, SWAPS, WORTH } from './rules.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)'), body = document.body;
const keep = (() => { const K = 'lightbox'; let d = {}; try { d = JSON.parse(localStorage.getItem(K)) || {}; } catch { /* private window */ } return { d, save() { try { localStorage.setItem(K, JSON.stringify(d)); } catch { /* private window */ } } }; })();
const wait = (ms) => new Promise((r) => setTimeout(r, ms / G.speed)), at = (i) => `translate(${(i % N) * 100}%, ${((i / N) | 0) * 100}%)`, up = (t) => t.ch === 'qu' ? 'Qu' : t.ch === '?' ? '' : t.ch.toUpperCase();
const G = { B: null, busy: true, over: false, held: -1, cur: -1, speed: 1, shown: 0, top: null, word: null, idle: 0, game: 0 };
const els = new Map(), snd = new Sound(!!keep.d.mute);
const tray = $('tiles'), light = $('light').firstElementChild;

/* tiles */
function face(t) {
  let e = els.get(t.id); if (!e) { e = document.createElement('div'); e.innerHTML = '<div class="f"><b></b><small></small></div>'; els.set(t.id, e); tray.append(e); }
  const v = WORTH[t.ch] || 0; e.className = 't' + (t.wild ? ' wild' : v >= 8 ? ' big' : v >= 4 ? ' mid' : '') + (t.ch === 'qu' ? ' wide' : ''); e.querySelector('b').textContent = t.ch === '?' ? '★' : up(t); e.querySelector('small').textContent = t.wild ? (t.ch === '?' ? '' : '★') : v; return e;
}
const el = (i) => els.get(G.B.g[i].id);
function slide(e, from, to, ms, easing = 'cubic-bezier(.3,.7,.3,1)') { e.style.transform = at(to); return e.animate([{ transform: at(from) }, { transform: at(to) }], { duration: ms / G.speed, easing }).finished.catch(() => {}); }
async function fall(before, all = false) {
  const B = G.B, jobs = []; for (let c = 0; c < N; c++) { let fresh = 0; for (let r = N - 1; r >= 0; r--) { const i = r * N + c, t = B.g[i], old = all ? undefined : before.get(t.id); let from = old === undefined ? null : (old / N) | 0; if (from === null) { fresh++; from = -fresh; } const e = face(t); e.style.transform = at(i); if (from === r) continue; if (from < 0) from = -(fresh) - 0.3 * fresh;
    const d = r - from, ms = (calm.matches ? 160 : 190 + Math.sqrt(d) * 125) / G.speed, delay = (calm.matches ? 0 : (all ? c * 32 + (N - r) * 14 : c * 12 + (N - r) * 8)) / G.speed, X = c * 100, y = (v) => `translate(${X}%, ${v * 100}%)`;
    jobs.push(e.animate([{ transform: y(from), easing: 'cubic-bezier(.45,.05,.85,.6)' }, { transform: y(r), offset: 0.8, easing: 'ease-out' }, { transform: y(r - (calm.matches ? 0 : 0.045)), offset: 0.9, easing: 'ease-in' }, { transform: y(r) }], { duration: ms, delay, fill: 'backwards' }).finished.catch(() => {})); if (r % 3 === 0) setTimeout(() => snd.land(), delay + ms * 0.8); } }
  await Promise.all(jobs);
}
function glow() {
  const B = G.B, want = new Map(); for (const g of B.glows) { for (const i of g.cells) want.set('h' + i, ['halo', i]); for (const w of g.words) for (const i of w.cells.slice(0, -1)) want.set((w.down ? 'd' : 'a') + i, ['link ' + (w.down ? 'down' : 'across'), i]); }
  for (const e of [...light.children]) if (!want.has(e.dataset.k)) e.remove(); else want.delete(e.dataset.k);
  for (const [k, [cls, i]] of want) { const e = document.createElement('div'); e.className = cls; e.dataset.k = k; e.style.transform = at(i); light.append(e); }
  B.g.forEach((t, i) => t && els.get(t.id).classList.toggle('lit', B.lit(i))); $('spill').style.opacity = Math.min(0.85, B.glows.reduce((s, g) => s + g.made, 0) * 0.13);
}

/* words and numbers beside the board */
const num = (n) => n.toLocaleString('en-AU'), W = (w) => w.text.toUpperCase();
function count(to) { const from = G.shown, t0 = performance.now(), me = G.counting = {}; G.shown = to; const go = (t) => { if (G.counting !== me) return; const k = Math.min(1, (t - t0) / 500); $('score').textContent = num(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(go); }; if (calm.matches || from === to) $('score').textContent = num(to); else { go(t0); setTimeout(() => { if (G.counting === me) $('score').textContent = num(to); }, 650); } }
function say(text) { $('lit').innerHTML = ''; if (text) { const p = document.createElement('p'); p.textContent = text; $('lit').append(p); } }
function panel() {
  const B = G.B, worth = B.total(); $('left').textContent = B.left; $('moves').classList.toggle('few', B.left <= 3); $('moves').lastChild.textContent = B.left === 1 ? 'swap left' : 'swaps left'; count(B.score); $('pop').disabled = !worth || G.over; $('pop').textContent = worth ? `Pop for ${num(worth)}` : 'Pop'; $('pop').classList.remove('now');
  if (!B.glows.length) return; $('lit').innerHTML = ''; const list = [...B.glows].sort((a, b) => B.value(b) - B.value(a));
  for (const g of list.slice(0, 3)) { const row = document.createElement('div'), s = document.createElement('span'), i = document.createElement('i'); row.className = 'row' + (list.length === 1 ? ' one' : ''); const few = innerWidth >= 820 ? 7 : list.length === 1 ? 5 : 2; s.textContent = g.words.slice(0, few).map(W).join(', ') + (g.words.length > few ? ` and ${g.words.length - few} more` : ''); i.textContent = `${B.sum(g)} × ${g.made} ${g.made === 1 ? 'word' : 'words'}`; row.append(s, i); $('lit').append(row); }
}
function once(key, text) { if (keep.d[key]) return false; keep.d[key] = 1; keep.save(); const p = document.createElement('p'); p.textContent = text; if (innerWidth < 820) while ($('lit').children.length > 1) $('lit').lastChild.remove(); $('lit').append(p); return true; }
function tag(text, cells) { const e = document.createElement('div'), x = cells.reduce((s, i) => s + (i % N) + 0.5, 0) / cells.length, y = cells.reduce((s, i) => s + ((i / N) | 0) + 0.5, 0) / cells.length; e.className = 'tag'; e.textContent = text; e.style.left = Math.min(78, Math.max(22, (x / N) * 100)) + '%'; e.style.top = Math.min(93, Math.max(7, (y / N) * 100)) + '%'; $('tags').append(e); setTimeout(() => e.remove(), 1300); }

/* broken glass */
const bits = [], cv = $('bits'), cx = cv.getContext('2d'); let drawing = false, last = 0;
function shatter(i, t, hot) { if (calm.matches) return; const q = $('tiles').getBoundingClientRect(), s = q.width / N, x = q.left + ((i % N) + 0.5) * s, y = q.top + (((i / N) | 0) + 0.5) * s, v = WORTH[t.ch] || 0, tint = v >= 8 ? '#a67cc6' : v >= 4 ? '#9fd8d8' : '#f4faf6'; for (let k = 0; k < 11; k++) { const a = Math.random() * 6.283, p = (0.4 + Math.random()) * s * 5; bits.push({ x: x + Math.cos(a) * s * 0.25, y: y + Math.sin(a) * s * 0.25, vx: Math.cos(a) * p, vy: Math.sin(a) * p - s * 2.6, r: s * (0.05 + Math.random() * 0.12), a, w: (Math.random() - 0.5) * 16, n: 3 + ((Math.random() * 2) | 0), life: 0.5 + Math.random() * 0.45, t: 0, col: hot && k % 3 ? ['#ffe28c', '#ffc23c', '#fff6d2'][k % 3] : tint }); } if (!drawing) { drawing = true; last = performance.now(); cv.width = innerWidth * Math.min(2, devicePixelRatio); cv.height = innerHeight * Math.min(2, devicePixelRatio); requestAnimationFrame(paint); } }
function paint(now) { const dt = Math.min(0.04, (now - last) / 1000), k = cv.width / innerWidth, g = 2600 * (tray.clientWidth / 620); last = now; cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight); for (let n = bits.length - 1; n >= 0; n--) { const b = bits[n]; b.t += dt; if (b.t > b.life) { bits.splice(n, 1); continue; } b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; cx.globalAlpha = Math.min(1, (b.life - b.t) * 5); cx.fillStyle = b.col; cx.beginPath(); for (let j = 0; j < b.n; j++) { const a = b.a + (j * 6.283) / b.n, r = b.r * (j ? 1 : 1.6); cx.lineTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); } cx.fill(); } cx.globalAlpha = 1; if (bits.length) requestAnimationFrame(paint); else { drawing = false; cx.clearRect(0, 0, innerWidth, innerHeight); } }

/* a turn */
async function swap(a, b) {
  const B = G.B; if (G.busy || G.over) return; pick(-1); if (!B.near(a, b)) return; if (B.lit(a) || B.lit(b)) { shake(B.lit(a) ? a : b); return; }
  G.busy = true; stir(); const ea = el(a), eb = el(b); ea.style.zIndex = 2; snd.slide(); const r = B.swap(a, b); await Promise.all([slide(ea, a, b, 150), slide(eb, b, a, 150)]);
  if (!r) { snd.no(); await Promise.all([slide(ea, b, a, 190), slide(eb, a, b, 190)]); ea.style.zIndex = ''; G.busy = false; return; }
  ea.style.zIndex = ''; const game = G.game; for (const w of r.words) for (const i of w.cells) if (B.g[i].wild) face(B.g[i]); glow(); const step = Math.min(10, r.glow.made - 1); r.words.forEach((w, n) => w.cells.forEach((i, k) => { snd.on(step + n, k); el(i).firstElementChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }], { duration: 260, delay: k * 50 }); }));
  for (const w of r.words) { const p = B.points(w); if (!G.word || w.cells.length > G.word.n || (w.cells.length === G.word.n && p > G.word.p)) G.word = { text: W(w), n: w.cells.length, p }; }
  panel(); $('speak').textContent = r.words.map(W).join(' and ') + (r.glow.made > 1 ? `, joined, ${r.glow.made} words` : ''); await wait(240); if (game !== G.game) return;
  if (B.left < 1) { G.busy = true; await wait(900); if (game === G.game) { G.busy = false; await pop(b); } return; }
  if (!keep.d.first) once('first', 'Cross it with another word, or tap it to pop.'); else if (r.glow.made > 1) once('join', 'Joined words multiply.');
  if (!B.swaps().some((s) => s.joins)) $('pop').classList.add('now'); G.busy = false;
}
async function burst(r, tiles, from) {
  const far = (i) => Math.hypot((i % N) - (from % N), ((i / N) | 0) - ((from / N) | 0)), list = [...r.cells].sort((a, b) => far(a) - far(b)), gap = Math.min(46, 620 / list.length); let k = 0; light.replaceChildren(); $('spill').style.opacity = 0;
  const gone = (i, hot) => { const t = tiles[i], e = els.get(t.id); if (!e) return; els.delete(t.id); shatter(i, t, hot); e.style.zIndex = 2; e.firstElementChild.animate([{ transform: 'scale(1)', opacity: 1, filter: 'brightness(1.15)' }, { transform: 'scale(1.3)', opacity: 0, filter: 'brightness(1.3)' }], { duration: 150 / G.speed, fill: 'forwards' }).finished.then(() => e.remove(), () => e.remove()); };
  for (const i of list) { gone(i, true); snd.burst(k++); await wait(gap); }
  for (const w of r.waves) { snd.boom(w.length > 5); const box = $('box'); if (!calm.matches) box.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(3px,-3px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' }], { duration: 170 }); for (const i of w) gone(i, false); await wait(110); }
}
async function pop(from = 24) {
  const B = G.B; if (G.busy || !B.glows.length) return; G.busy = true; stir(); pick(-1); const game = G.game; let tiles = B.g.slice(), r = B.pop(); const big = r.glows.reduce((a, b) => (b.made > a.made ? b : a)); if (!G.top || r.won > G.top.won) G.top = { won: r.won, made: r.glows.reduce((s, g) => s + g.made, 0) };
  panel(); $('pop').disabled = true; $('speak').textContent = `Popped for ${r.won}`; tag('+' + num(r.won), [...big.cells]); if (big.made > 2) snd.cheer(Math.min(7, big.made)); let boom = r.waves.length, wild = r.wilds; const luck = [];
  for (let first = true; ; first = false) {
    await burst(r, tiles, from); if (game !== G.game) return; const was = new Map(); B.g.forEach((t, i) => t && was.set(t.id, i)); B.settle(); for (const [id, e] of els) if (!B.g.some((t) => t.id === id)) { e.remove(); els.delete(id); }
    await fall(was); if (game !== G.game) return; const l = B.lucky(); if (!l) break; for (const w of l.words) { for (const i of w.cells) el(i).classList.add('lit'); w.cells.forEach((i, k) => snd.on(4 + luck.length, k)); tag(W(w), w.cells); luck.push(w); } await wait(430); if (game !== G.game) return; tiles = B.g.slice(); from = l.words[0].cells[1]; r = l.go(); wild += r.wilds; boom += r.waves.length; panel();
  }
  if (B.left < 1) { G.busy = false; return finish(); }
  say(luck.length ? `Lucky: ${luck.map(W).join(', ')}` : ''); if (wild && once('wild', 'Long word! The star can be any letter.')) { /* told once */ } else if (boom) once('boom', 'Letters worth 4 or more burst outwards.'); $('pop').disabled = true; G.busy = false;
}
function finish() {
  G.over = true; const s = G.B.score, best = keep.d.best || 0; $('e-head').textContent = s > best && best ? 'Your best yet' : 'Final score'; $('e-score').textContent = num(s); const facts = []; if (best && s <= best) facts.push(['Your best', num(best)]); if (G.word) facts.push(['Longest word', G.word.text]); if (G.top) facts.push(['Biggest pop', `${num(G.top.won)}, ${G.top.made} ${G.top.made === 1 ? 'word' : 'words'}`]); $('e-facts').innerHTML = ''; for (const [a, b] of facts) { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; $('e-facts').append(t, d); }
  if (s > best) { keep.d.best = s; keep.save(); } snd.cheer(7); say(''); body.classList.add('over'); $('speak').textContent = `Final score ${s}`; $('pop').disabled = true; setTimeout(() => $('again').focus({ preventScroll: true }), 400);
}
async function deal(board = new Board()) {
  const game = ++G.game; G.B = board; G.busy = true; G.over = false; G.top = G.word = null; G.shown = 0; G.held = -1; body.classList.remove('over'); els.clear(); tray.replaceChildren(); light.replaceChildren(); $('tags').replaceChildren(); glow_(); say(keep.d.first ? '' : 'Swap two neighbouring letters to make a word.'); panel(); await fall(new Map(), true); if (game === G.game) { G.busy = false; stir(); if (!keep.d.first) setTimeout(() => game === G.game && !G.B.glows.length && hint(), 1500); }
}
const glow_ = () => { $('spill').style.opacity = 0; };

/* fingers, mouse and keys */
function shake(i) { snd.no(); el(i).firstElementChild.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5%)' }, { transform: 'translateX(5%)' }, { transform: 'translateX(0)' }], { duration: 180 }); }
function pick(i) { if (G.held >= 0 && G.B.g[G.held]) els.get(G.B.g[G.held].id)?.classList.remove('held'); G.held = i; if (i >= 0) el(i).classList.add('held'); }
function stir() { G.idle = performance.now(); for (const e of tray.querySelectorAll('.f')) for (const a of e.getAnimations()) if (a.id === 'hint') a.cancel(); }
function hint(soft) {
  if (G.busy || G.over) return; const B = G.B; let list = B.swaps(true); const joins = list.filter((s) => s.joins); if (joins.length) list = joins; else if (B.glows.length) { if (!soft) { const any = B.swaps().filter((s) => s.joins); if (any.length) list = any; else { $('pop').classList.add('now'); once('full', 'Nothing more joins on. Time to pop.'); return; } } else return; }
  if (!list.length) list = B.swaps(); if (!list.length) { $('pop').classList.add('now'); return; } stir(); const s = list.reduce((a, b) => (b.words.reduce((t, w) => t + w.pts + w.cells.length * 3, 0) > a.words.reduce((t, w) => t + w.pts + w.cells.length * 3, 0) ? b : a)), dx = s.b - s.a === 1 ? 1 : 0;
  [[s.a, 1], [s.b, -1]].forEach(([i, d]) => { const m = (v) => `translate(${dx * d * v}%, ${(1 - dx) * d * v}%)`, a = el(i).firstElementChild.animate([{ transform: m(0) }, { transform: m(17), offset: 0.18 }, { transform: m(0), offset: 0.36 }, { transform: m(17), offset: 0.54 }, { transform: m(0), offset: 0.72 }, { transform: m(0) }], { duration: 1150, iterations: 3, easing: 'ease-in-out' }); a.id = 'hint'; });
}
setInterval(() => { if (!G.busy && !G.over && !document.hidden && performance.now() - G.idle > 16000) { hint(true); G.idle = performance.now(); } }, 1000);

let down = null; const box = $('box');
const cell = (e) => { const q = tray.getBoundingClientRect(), c = Math.floor(((e.clientX - q.left) / q.width) * N), r = Math.floor(((e.clientY - q.top) / q.height) * N); return c < 0 || r < 0 || c >= N || r >= N ? -1 : r * N + c; };
box.addEventListener('pointerdown', (e) => { if (e.target.closest('#end') || (e.button && e.pointerType === 'mouse')) return; snd.wake(); cursor(-1); if (G.busy || G.over || down) return; const i = cell(e); if (i < 0) return; down = { i, x: e.clientX, y: e.clientY, id: e.pointerId, was: G.held }; try { box.setPointerCapture(e.pointerId); } catch { /* already gone */ } if (!G.B.lit(i) && !(G.held >= 0 && G.B.near(G.held, i))) { stir(); pick(i); } });
box.addEventListener('pointermove', (e) => { if (!down || e.pointerId !== down.id) return; const s = tray.clientWidth / N, dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < s * 0.38) return; const { i } = down, c = i % N, r = (i / N) | 0; down = null; const across = Math.abs(dx) > Math.abs(dy), C = c + (across ? Math.sign(dx) : 0), R = r + (across ? 0 : Math.sign(dy)); if (C < 0 || R < 0 || C >= N || R >= N) { pick(-1); return; } swap(i, R * N + C); });
const release = (e) => { if (!down || e.pointerId !== down.id) return; const { i, was } = down; down = null; if (e.type === 'pointercancel') { pick(-1); return; } if (G.B.lit(i)) { if (was >= 0) { pick(-1); shake(i); } else pop(i); return; } if (was >= 0 && was !== i && G.B.near(was, i)) swap(was, i); else if (was === i) pick(-1); };
box.addEventListener('pointerup', release); box.addEventListener('pointercancel', release);
function cursor(i) { if (G.cur >= 0 && G.B.g[G.cur]) els.get(G.B.g[G.cur].id)?.classList.remove('at'); G.cur = i; if (i >= 0) { el(i).classList.add('at'); const t = G.B.g[i]; $('speak').textContent = `${t.ch === '?' ? 'star' : t.ch.toUpperCase()}, row ${((i / N) | 0) + 1}, column ${(i % N) + 1}${G.B.lit(i) ? ', lit' : ''}`; } }
box.addEventListener('keydown', async (e) => {
  if (e.target !== box || G.over) return; const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; snd.wake();
  if (step) { e.preventDefault(); if (G.busy) return; if (G.cur < 0) { cursor(24); return; } const c = (G.cur % N) + step[0], r = ((G.cur / N) | 0) + step[1]; if (c < 0 || r < 0 || c >= N || r >= N) return; const to = r * N + c; if (G.held >= 0) { const a = G.held; cursor(-1); await swap(a, to); if (!G.over) cursor(to); } else cursor(to); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (G.busy || G.cur < 0) return; if (G.B.lit(G.cur)) { const i = G.cur; cursor(-1); await pop(i); if (!G.over) cursor(i); } else pick(G.held === G.cur ? -1 : G.cur); } else if (e.key === 'Escape') pick(-1);
});
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'p') pop(); if (k === 'h') hint(); });
$('pop').onclick = () => { snd.wake(); pop(); }; $('hint').onclick = () => { snd.wake(); hint(); }; $('again').onclick = $('new').onclick = () => { snd.wake(); deal(); };
const mute = () => { $('mute').textContent = snd.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', snd.off); }; $('mute').onclick = () => { snd.wake(); snd.set(!snd.off); keep.d.mute = snd.off; keep.save(); mute(); }; mute();

window.lightbox = { G, Board, deal, swap, pop, hint, keep, glow, panel };
deal();
