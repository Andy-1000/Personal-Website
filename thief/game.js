import { things, artDefs, magpie, magpieFly } from './art.js';
import { backdrop, wave } from './scenes.js';
import { puzzles, remarks, realWords } from './puzzles.js';
import { isThing, single, without, fits, met, solve } from './rules.js';
import { sound, setSound } from './sound.js';

const $ = (id) => document.getElementById(id), stage = $('stage'), bird = $('bird'), body = document.body;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const up = (w) => w.toUpperCase(), bold = (w) => `<b>${up(w)}</b>`, wait = (ms) => new Promise((r) => setTimeout(r, calm.matches ? 0 : ms));
const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
$('defs').innerHTML = `<defs>${artDefs()}</defs>`;
bird.innerHTML = `<svg class="sit" viewBox="0 0 200 200">${magpie}</svg><svg class="fly" viewBox="0 0 200 200">${magpieFly}</svg>`;

let save = { done: [], mute: false }; try { save = { ...save, ...JSON.parse(localStorage.getItem('letter-thief') || '{}') }; } catch {}
const keep = () => { try { localStorage.setItem('letter-thief', JSON.stringify(save)); } catch {} };

// ---------- state
let n = 0, P, words = [], past = [], held = null, busy = false, won = false, hints = 0, run = 0, items = [];

const drawing = (w) => { const one = single(w); return `<svg viewBox="0 0 200 200" aria-hidden="true">${one ? `<g transform="translate(66 -8) scale(.66)">${things[one]}</g><g transform="translate(-4 52) scale(.72)">${things[one]}</g>` : things[w]}</svg>`; };
const say = (html) => { $('say').firstElementChild.innerHTML = html; };

function tiles(it, word, fresh = -1) {
  it.word.replaceChildren(...[...word].map((c, k) => { const b = el('button', 'tile' + (k === fresh ? ' new' : ''), up(c)); b.type = 'button'; b.setAttribute('aria-label', `${up(c)} in ${up(word)}`); b.dataset.k = k; return b; }));
  it.pic.setAttribute('aria-label', up(word));
}
function picture(it, word, change) {
  const old = it.pic.querySelector('.art:not(.out)'), art = el('div', 'art' + (change ? ' in' : ''), drawing(word));
  if (old && change) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 300); } else old?.remove();
  it.pic.append(art); if (change) setTimeout(() => art.classList.remove('in'), 700);
}

// ---------- where things stand
let size = { p: 0 };
function layout() {
  const W = stage.clientWidth, H = stage.clientHeight, c = words.length, long = Math.max(...words.map((w) => w.length), ...P.start.map((w) => w.length));
  if (won) { frame(W, H); rest(); return; }
  const cw = W / c, ch = H / c, across = { t: Math.min(66, (cw - 18) / (long * 1.07), H * .2) }, down = { p: Math.min(ch * .97, 250, Math.max(W * .27, Math.min(W * .37, W - 20 - 46 * long * 1.07))) };
  across.p = Math.min(cw * .9, H - across.t * 1.12 - 30, 380); down.t = Math.min(62, (W - down.p - 20) / (long * 1.07), ch * .6);
  const score = (o) => Math.min(o.t / 44, o.p / 130), { t, p } = score(across) >= Math.min(1.100, score(down)) ? across : down;
  if (p === across.p && t === across.t) { items.forEach((it, i) => place(it, cw * (i + .5) - p / 2, Math.max(0, (H - p - t * 1.12 - 22) * .72), p, cw * (i + .5), Math.max(0, (H - p - t * 1.12 - 22) * .72) + p + 16, t)); }
  else { items.forEach((it, i) => place(it, 0, ch * (i + .5) - p / 2, p, p + 14 + (W - p - 14) / 2, ch * (i + .5) - t * .56 + (p * .08), t)); }
  rest();
}
function place(it, x, y, p, wx, wy, t) { it.pic.style.width = it.pic.style.height = p + 'px'; it.pic.style.transform = `translate(${x}px, ${y}px)`; it.word.style.cssText = `left:${wx}px; top:${wy}px; --t:${t}px`; it.p = p; }
// The finished picture: a 400 by 260 frame, as big as the stage allows.
function frame(W, H) {
  const k = Math.min(W / 400, H / 260), ox = W / 2 - 200 * k, oy = (H - 262 * k) * .82; size = { k, ox, oy }; let spare = 0;
  items.forEach((it, i) => { const q = P.picture[words[i]] || { x: 372, y: 254 - 60 * spare++, s: 60 }, z = q.s * k / it.p, f = q.flip ? -1 : 1; it.pic.style.transform = `translate(${ox + (q.x - f * q.s / 2) * k}px, ${oy + (q.y - q.s * .93) * k}px) scale(${f * z}, ${z})`; it.pic.style.clipPath = q.cut ? `inset(-10% -10% ${q.cut * 100}% -10%)` : ''; });
  const w = stage.querySelector('.wave'); if (w) { w.style.top = oy + (P.wave - 20) * k + 'px'; w.firstElementChild.style.cssText = `width:${3000 * k}px; margin-left:${-1600 * k}px`; }
}

// ---------- the magpie
let at = { x: 0, y: 0, s: 1, f: 1 };
const perch = () => { const r = $('perch').getBoundingClientRect(); return { x: r.left, y: r.top, s: r.width / 84, f: -1 }; };
const sit = () => { if (!won) return { ...perch(), fly: 0 }; const b = P.bird, r = stage.getBoundingClientRect(), { k, ox, oy } = size, s = b.s * k / 84; return { x: r.left + ox + b.x * k - 42 * s, y: r.top + oy + b.y * k - 78 * s, s, f: b.x < 200 ? -1 : 1, fly: b.fly }; };
function pose(q) { at = q; bird.style.transform = `translate(${q.x + (q.f < 0 ? 84 * q.s : 0)}px, ${q.y}px) scale(${q.f * q.s}, ${q.s})`; }
function rest() { if (!busy) { const q = sit(); pose(q); bird.classList.toggle('up', !!q.fly); } }
function flyTo(to, ms, ghost) {
  if (calm.matches) { pose(to); return Promise.resolve(); }
  const from = { ...at }, f = to.x > from.x ? -1 : 1, lift = Math.min(120, 30 + Math.hypot(to.x - from.x, to.y - from.y) * .22), me = run; bird.classList.add('up');
  return new Promise((done) => { const t0 = performance.now(); (function go(now) { if (me !== run) return done(); const t = Math.min(1, Math.max(0, now - t0) / ms), e = t * t * (3 - 2 * t), x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e - lift * 4 * e * (1 - e); pose({ x, y, s: from.s + (to.s - from.s) * e, f }); if (ghost) ghost.style.transform = `translate(${x + (f < 0 ? 84 : 0) * at.s - ghost.offsetWidth / 2 + (f < 0 ? -6 : 6)}px, ${y + 40 * at.s}px)`; t < 1 ? requestAnimationFrame(go) : done(); })(t0); });
}
const over = (e, f = 1) => { const r = e.getBoundingClientRect(), s = innerWidth < 600 ? .9 : 1.150; return { x: r.left + r.width / 2 - 42 * s, y: r.top - 56 * s, s, f }; };

// ---------- taking and giving
function take(i, k) {
  if (busy || won) return; clearHint();
  if (held && held.i === i && held.k === k) return drop();
  if (held) release();
  held = { i, k }; body.classList.add('giving'); items[i].box.classList.add('source'); items[i].word.children[k].classList.add('held'); items[i].word.children[k].setAttribute('aria-pressed', 'true'); sound('lift');
  if (!save.done.length && !past.length) say(`Now tap the thing that should get the ${bold(words[i][k])}.`);
}
function release() { if (!held) return; const b = items[held.i].word.children[held.k]; b?.classList.remove('held', 'gone'); b?.removeAttribute('aria-pressed'); items[held.i].box.classList.remove('source'); body.classList.remove('giving'); held = null; }
function drop() { release(); sound('back'); }
function refuse(i, j, text) { say(text); sound('no'); release(); for (const q of [i, j]) { const w = items[q].word; w.style.animation = 'none'; for (const c of w.children) { c.classList.remove('no'); void c.offsetWidth; c.classList.add('no'); } w.style.animation = ''; } }

async function give(j, dragged) {
  if (!held || busy || won || held.i === j) return;
  const { i, k } = held, c = words[i][k], left = without(words[i], k), can = fits(words[j], c);
  if (!isThing(left)) return refuse(i, j, realWords.has(left) ? `${bold(left)} is a word, but there isn’t one here.` : `Without its ${bold(c)}, that’s only ${bold(left)}.`);
  if (!can.length) { const odd = [...Array(words[j].length + 1)].map((_, q) => words[j].slice(0, q) + c + words[j].slice(q)).find((w) => realWords.has(w)); return refuse(i, j, odd ? `${bold(odd)} is a word, but there isn’t one here.` : `${bold(words[j])} has no use for the ${bold(c)}.`); }
  const made = can.length > 1 ? await choose(can) : can[0]; if (!made) return drop();
  move(i, k, j, left, made, dragged);
}
function choose(list) {
  return new Promise((done) => { const d = $('pick'); $('opts').replaceChildren(...list.map((w) => { const b = el('button', '', drawing(w) + up(w)); b.type = 'button'; b.onclick = () => { d.returnValue = w; d.close(w); }; return b; })); d.returnValue = ''; d.onclose = () => done(d.returnValue); d.showModal(); });
}
async function move(i, k, j, left, made, dragged) {
  const was = [words[i], words[j]], me = ++run; busy = true; hints = 0; past.push(words.slice()); const tile = items[i].word.children[k], q = [...Array(made.length)].findIndex((_, z) => without(made, z) === words[j] && made[z] === was[0][k]);
  words = words.slice(); words[i] = left; words[j] = made;
  if (!dragged && !calm.matches) {
    sound('fly'); await flyTo(over(tile), 430); if (me !== run) return;
    const g = el('div', 'tile ghost', up(was[0][k])); g.style.setProperty('--t', tile.offsetWidth + 'px'); g.style.transform = `translate(${tile.getBoundingClientRect().left}px, ${tile.getBoundingClientRect().top}px)`; body.append(g); tile.classList.add('gone');
    await flyTo(over(items[j].word), 620, g); g.remove(); if (me !== run) return;
  }
  release(); sound('change'); tiles(items[i], left); tiles(items[j], made, q); picture(items[i], left, true); picture(items[j], made, true); bits(items[j]); bits(items[i]);
  wants(); const end = met(words, P.goals); if (!end) layoutSoon();
  say(remarks[`${left} ${made}`] || `The ${bold(was[0])} is now ${bold(left)}. The ${bold(was[1])} is now ${bold(made)}.`); buttons();
  await wait(end ? 1250 : 250); if (me !== run) return;
  if (end) return finish(me);
  await flyTo(perch(), 480); if (me !== run) return; busy = false; rest(); bird.classList.remove('up');
}
const layoutSoon = () => { const b = busy; busy = true; layout(); busy = b; };
function bits(it) { const r = it.pic.getBoundingClientRect(), s = stage.getBoundingClientRect(); for (let q = 0; q < 7; q++) { const b = el('span', 'bit', 'ABCDEGHKMNPRSTW'[Math.random() * 15 | 0]), a = q / 7 * 6.283 + Math.random(); b.style.cssText = `left:${r.left - s.left + r.width / 2}px; top:${r.top - s.top + r.height * .5}px; color:${['#fffaf0', '#f8bf45', '#1c6687'][q % 3]}; --dx:${Math.cos(a) * r.width * .55}px; --dy:${Math.sin(a) * r.width * .45 - 30}px; --r:${Math.random() * 200 - 100}deg`; stage.append(b); setTimeout(() => b.remove(), 1900); } }

async function finish(me) {
  won = true; body.classList.add('won'); if (!save.done.includes(n)) save.done.push(n); keep();
  const order = Object.keys(P.picture); [...items].map((it, i) => [order.indexOf(words[i]), it]).sort((a, b) => a[0] - b[0]).forEach(([z, it]) => { it.box.style.zIndex = z + 1; });
  if (P.wave) { const w = el('div', 'wave', wave); w.style.zIndex = 20; stage.append(w); }
  frame(stage.clientWidth, stage.clientHeight); sound('win'); say(P.end); buttons(); $('next').focus({ preventScroll: true });
  const q = sit(); await flyTo(q, 1000); if (me !== run) return; busy = false; rest();
}

// ---------- help
function clearHint() { stage.querySelectorAll('.hint').forEach((e) => e.classList.remove('hint')); }
function hint() {
  if (busy || won) return; release(); clearHint(); const m = solve(words, P.goals)?.[0]; if (!m) return; hints++; sound('hint'); const from = words[m.from], to = words[m.to];
  if (hints === 1) { say(`I’d steal something from the ${bold(from)}.`); items[m.from].pic.classList.add('hint'); } else if (hints === 2) { say(`Take the ${bold(m.letter)} out of ${bold(from)}.`); items[m.from].word.children[m.at].classList.add('hint'); } else { say(`Give the ${bold(m.letter)} in ${bold(from)} to the ${bold(to)}.`); items[m.from].word.children[m.at].classList.add('hint'); items[m.to].pic.classList.add('hint'); }
}
function undo() { if (won || !past.length || busy) return; release(); clearHint(); hints = 0; words = past.pop(); words.forEach((w, i) => { if (up(w) !== items[i].word.textContent) { tiles(items[i], w); picture(items[i], w, true); } }); sound('back'); say('Put it back. No harm done.'); wants(); buttons(); layout(); }
function buttons() { $('undo').hidden = won; $('hint').hidden = won; $('next').hidden = !won; $('undo').style.opacity = past.length ? 1 : .55; $('undo').setAttribute('aria-disabled', !past.length); $('next').textContent = puzzles.every((_, q) => save.done.includes(q)) ? 'All puzzles' : 'Next'; }
function wants() { [...$('wants').children].forEach((li, q) => { const g = P.goals[q], got = words.includes(g.word); li.classList.toggle('got', got); li.querySelector('.sr').textContent = got ? ` Found: ${up(g.word)}` : ''; }); }

// ---------- puzzles
function open(q) {
  run++; n = q; P = puzzles[q]; words = P.start.slice(); past = []; held = null; busy = won = false; hints = 0; body.classList.remove('giving', 'won'); document.querySelectorAll('.ghost').forEach((g) => g.remove());
  $('back').innerHTML = backdrop(P.scene); $('who').textContent = P.ask; $('open').innerHTML = `<span>Puzzle&nbsp;</span>${q + 1} of ${puzzles.length}`; $('open').setAttribute('aria-label', `Puzzle ${q + 1} of ${puzzles.length}. Choose another`); history.replaceState(null, '', '#' + (q + 1));
  $('wants').replaceChildren(...P.goals.map((g) => el('li', '', `<i></i><span>${g.clue} (${g.word.length})<span class="sr"></span></span>`)));
  items = words.map((w, i) => { const box = el('div', 'thing'), pic = el('button', 'pic'), word = el('div', 'word'); pic.type = 'button'; box.append(pic, word); box.dataset.i = i; const it = { box, pic, word, p: 1 }; tiles(it, w); picture(it, w); return it; });
  body.classList.add('still'); stage.replaceChildren(...items.map((it) => it.box)); wants(); buttons(); layout(); requestAnimationFrame(() => requestAnimationFrame(() => body.classList.remove('still')));
  items.forEach((it, i) => { const a = it.pic.querySelector('.art'); a.style.animationDelay = .12 + i * .11 + 's'; a.classList.add('in'); setTimeout(() => { a.classList.remove('in'); a.style.animationDelay = ''; }, 900 + i * 110); });
  say(q === 0 ? 'I’m the Letter Thief. Tap a letter for me to steal, then tap who gets it. Both things will change.' : q === 1 ? 'I steal one letter at a time. This one takes two.' : q === 7 ? 'A hard one. You may need to leave a letter with someone and come back for it.' : 'What shall I steal?');
}
function next() { const q = [...puzzles.keys()].map((d) => (n + 1 + d) % puzzles.length).find((d) => !save.done.includes(d)); q === undefined ? shelf() : open(q); }
function shelf() {
  const all = save.done.length === puzzles.length; $('book-p').textContent = all ? 'You’ve solved all eight. Play any of them again.' : 'Steal a letter from one thing, give it to another, and both will change.';
  $('list').replaceChildren(...puzzles.map((p, q) => { const li = el('li'), got = save.done.includes(q), b = el('button', '', `<span>${backdrop(p.scene)}<svg class="who" viewBox="0 0 200 200" aria-hidden="true">${things[got ? p.goals[0].word.replace(/^cats$/, 'cat') : p.start[0]]}</svg></span>${p.name}<em>${got ? 'Solved' : 'Not solved yet'}</em>`); b.type = 'button'; b.onclick = () => { $('book').close(); open(q); }; li.append(b); return li; })); $('book').showModal();
}

// ---------- hands: tap a letter then a thing, or drag the letter across
let press = null;
stage.addEventListener('pointerdown', (e) => { const t = e.target.closest('.tile'); if (!t || busy || won || e.button) return; const i = +t.closest('.thing').dataset.i; press = { i, k: +t.dataset.k, x: e.clientX, y: e.clientY, t, id: e.pointerId }; });
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.g) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 10) return; if (held && held.i !== press.i) { press = null; return; } if (!(held && held.k === press.k && held.i === press.i)) take(press.i, press.k); if (!held) { press = null; return; } const g = press.g = el('div', 'tile ghost', press.t.textContent); g.style.setProperty('--t', press.t.offsetWidth * 1.120 + 'px'); body.append(g); press.t.classList.add('gone'); }
  press.g.style.transform = `translate(${e.clientX - press.g.offsetWidth / 2}px, ${e.clientY - press.g.offsetHeight * .7}px)`;
});
let skip = 0;
const lift = (e) => { if (!press || e.pointerId !== press.id) return; const q = press; press = null; if (!q.g) return; q.g.remove(); q.t.classList.remove('gone'); skip = performance.now(); const box = e.type === 'pointerup' && nearest(e.clientX, e.clientY, q.i); box >= 0 && box !== false ? give(box, true) : drop(); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const nearest = (x, y, not) => items.findIndex((it, i) => i !== not && [it.pic, it.word].some((b) => { const r = b.getBoundingClientRect(); return x > r.left - 16 && x < r.right + 16 && y > r.top - 16 && y < r.bottom + 16; }));
stage.addEventListener('click', (e) => { if (performance.now() - skip < 80) return; const box = e.target.closest('.thing'); if (!box) { if (held) drop(); return; } const i = +box.dataset.i, t = e.target.closest('.tile'); if (held && held.i !== i) give(i); else if (t) take(i, +t.dataset.k); else if (!busy && !won) say(`That’s ${bold(words[i])}. Tap one of its letters to steal it.`); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) drop(); });
$('undo').onclick = undo; $('hint').onclick = hint; $('next').onclick = next; $('open').onclick = shelf; document.querySelectorAll('.shut').forEach((b) => { b.onclick = () => { const d = b.closest('dialog'); d.returnValue = ''; d.close(''); }; });
const mute = () => { $('mute').setAttribute('aria-pressed', save.mute); $('mute').setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); setSound(!save.mute); }; $('mute').onclick = () => { save.mute = !save.mute; keep(); mute(); if (!save.mute) sound('lift'); }; mute();
new ResizeObserver(() => P && layout()).observe(stage); addEventListener('resize', () => P && rest()); document.fonts?.ready.then(() => P && layout());
const asked = parseInt(location.hash.slice(1), 10), first = puzzles.findIndex((_, q) => !save.done.includes(q)); open(asked >= 1 && asked <= puzzles.length ? asked - 1 : Math.max(0, first));
window.letterThief = { get state() { return { n, words, held, busy, won, past: past.length, done: save.done }; }, open, solve: () => solve(words, P.goals) };
