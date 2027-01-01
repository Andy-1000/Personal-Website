// Turns any scribble into something with bones.
//
// The strokes are stamped on a small grid and closed shapes are filled in. Paths
// are then traced from the middle of the shape out to every far corner of it,
// which gives a tree: the part that holds everything together is the trunk, and
// whatever hangs off it is a limb. Where a limb points decides what it is.
//
// Everything here is plain arithmetic, so it runs in Node for testing too.

export const NODES = 8;                       // points along each limb's bone
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const median = (a) => { if (!a.length) return 0; const s = [...a].sort((p, q) => p - q); return s[s.length >> 1]; };

// points [x, y, w], evenly spaced along the line they came from
export function resample(p, step) {
  if (p.length < 2) return p.map((q) => [...q]);
  const out = [[...p[0]]]; let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0, w0] = p[i - 1], [x1, y1, w1] = p[i], d = hyp(x1 - x0, y1 - y0); if (d < 1e-6) continue;
    let t = step - carry;
    while (t <= d) { const k = t / d; out.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, w0 + (w1 - w0) * k]); t += step; }
    carry = (carry + d) % step;
  }
  const a = p[p.length - 1], b = out[out.length - 1]; if (hyp(a[0] - b[0], a[1] - b[1]) > step * 0.35) out.push([...a]);
  return out;
}
export const lengthOf = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

// n points evenly spaced along a line of [x, y]
function spread(p, n) {
  const L = lengthOf(p) || 1e-6, out = []; let i = 1, run = 0;
  for (let k = 0; k < n; k++) {
    const want = L * k / (n - 1);
    while (i < p.length - 1 && run + hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) < want) { run += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); i++; }
    const a = p[i - 1], b = p[i] || a, d = hyp(b[0] - a[0], b[1] - a[1]) || 1e-6, t = clamp((want - run) / d, 0, 1); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

// is this one stroke a ring? gives its middle and size
function ring(p) {
  if (p.length < 8) return null;
  let x = 0, y = 0; const q = resample(p, Math.max(1.5, lengthOf(p) / 64)); for (const a of q) { x += a[0]; y += a[1]; } x /= q.length; y /= q.length;
  let turn = 0, m = 0, lo = 1e9, hi = 0; const r = q.map((a) => hyp(a[0] - x, a[1] - y)); for (const v of r) { m += v; lo = Math.min(lo, v); hi = Math.max(hi, v); } m /= r.length;
  for (let i = 1; i < q.length; i++) { let d = Math.atan2(q[i][1] - y, q[i][0] - x) - Math.atan2(q[i - 1][1] - y, q[i - 1][0] - x); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; }
  let sd = 0; for (const v of r) sd += (v - m) ** 2; sd = Math.sqrt(sd / r.length) / m;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const a of q) { x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }
  const ends = hyp(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: m, sd, turn: Math.abs(turn), x0, x1, y0, y1, closed: ends < m * 0.9 && Math.abs(turn) > 4.6, asp: (x1 - x0) / Math.max(1, y1 - y0) };
}
const isWheel = (o) => o && o.turn > 5.1 && o.sd < 0.175 && o.asp > 0.7 && o.asp < 1.42 && o.r > 5;

/* ---- the grid ---- */
function grid(strokes, skip) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  strokes.forEach((s, i) => { if (skip.has(i)) return; for (const p of s.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } });
  const size = Math.max(x1 - x0, y1 - y0, 12), c = Math.max(size / 84, 1.6), pad = 5;
  const W = Math.ceil((x1 - x0) / c) + pad * 2 + 1, H = Math.ceil((y1 - y0) / c) + pad * 2 + 1, ox = x0 - pad * c, oy = y0 - pad * c;
  const ink = new Uint8Array(W * H), who = new Int16Array(W * H).fill(-1);
  const stamp = (x, y, r, id) => { const gx = (x - ox) / c, gy = (y - oy) / c, R = Math.max(0.75, r / c); for (let j = Math.max(0, Math.floor(gy - R)); j <= Math.min(H - 1, Math.ceil(gy + R)); j++) for (let i = Math.max(0, Math.floor(gx - R)); i <= Math.min(W - 1, Math.ceil(gx + R)); i++) if ((i - gx) ** 2 + (j - gy) ** 2 <= R * R + 0.1) { ink[j * W + i] = 1; who[j * W + i] = id; } };
  strokes.forEach((s, i) => { if (skip.has(i)) return; for (const p of resample(s.p, c * 0.6)) stamp(p[0], p[1], p[2] * 0.42, i); });
  return { W, H, c, ox, oy, ink, who, size, x0, y0, x1, y1 };
}

// fill closed shapes, forgiving small gaps where an outline does not quite meet
function fillIn(g, strokes, skip) {
  const { W, H, ink, who, c, ox, oy, size } = g, n = W * H, wall = new Uint8Array(ink);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (ink[y * W + x]) for (const q of [1, -1, W, -W]) wall[y * W + x + q] = 1;
  const pts = []; strokes.forEach((s, i) => { if (!skip.has(i)) { let run = 0, q = null; for (const p of resample(s.p, c * 1.5)) { if (q) run += hyp(p[0] - q[0], p[1] - q[1]); pts.push([p[0], p[1], i, run]); q = p; } } });
  const tol = Math.max(8, size * 0.085); strokes.forEach((s, i) => { if (skip.has(i) || s.p.length < 3) return; const L = lengthOf(s.p); for (const end of [0, 1]) { const p = end ? s.p[s.p.length - 1] : s.p[0]; let b = null, bd = tol; for (const q of pts) { const d = hyp(q[0] - p[0], q[1] - p[1]); if (d < bd && (q[2] !== i || Math.abs(q[3] - end * L) > Math.max(d * 4, tol * 1.5))) { bd = d; b = q; } } if (b) for (let k = 0, m = Math.ceil(bd / c * 2) + 1; k <= m; k++) { const x = Math.round((p[0] + (b[0] - p[0]) * k / m - ox) / c), y = Math.round((p[1] + (b[1] - p[1]) * k / m - oy) / c), q = y * W + x; wall[q] = 1; wall[q + 1] = 1; } } });
  const out = new Uint8Array(n), st = [0]; out[0] = 1;
  while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + i, b = y + j, q = b * W + a; if (a >= 0 && b >= 0 && a < W && b < H && !out[q] && !wall[q]) { out[q] = 1; st.push(q); } } }
  // each closed region by itself; the gap between two legs is not part of the beast
  const lab = new Int32Array(n), regs = []; let low = 0, high = H; for (let k = 0; k < n; k++) if (ink[k]) { low = Math.max(low, (k / W) | 0); high = Math.min(high, (k / W) | 0); } const tall = low - high;
  for (let k = 0; k < n; k++) if (!out[k] && !wall[k] && !lab[k]) { const r = { id: regs.length + 1, cells: [] }, s2 = [k]; lab[k] = r.id; while (s2.length) { const q = s2.pop(); r.cells.push(q); for (const d of [1, -1, W, -W]) { const e = q + d; if (!out[e] && !wall[e] && !lab[e]) { lab[e] = r.id; s2.push(e); } } } regs.push(r); }
  const big = Math.max(0, ...regs.map((r) => r.cells.length)), fill = new Uint8Array(n), cuts = []; let edge = [];
  // toes that touch would tie two legs into a loop: part them, where one foot's ink meets the other's
  const part = (r) => { const under = new Map(); for (const k of r.cells) { const y = (k / W) | 0, x = k % W; if (!(under.get(x) >= y)) under.set(x, y); } const xs = [...under.keys()].sort((a, b) => a - b), mid = (xs[0] + xs[xs.length - 1]) / 2, at = (x) => { for (let y = under.get(x) + 1; y < H; y++) if (ink[y * W + x]) return who[y * W + x]; return -1; }; let best = xs[xs.length >> 1], bd = 1e9; for (const x of xs) { const a = at(x), b = under.has(x + 1) ? at(x + 1) : a, d = Math.abs(x - mid) + (a < 0 ? -1e3 : a !== b ? 0 : 1e3); if (d < bd) { bd = d; best = x; } } for (let y = under.get(best) + 1; y < H; y++) cuts.push(y * W + best); };
  for (const r of regs) {
    if (r.cells.length < 4) continue;
    // a shape near the ground with no ink along its underside is the space between two feet, however big
    { const under = new Map(); let y1 = 0; for (const k of r.cells) { const y = (k / W) | 0, x = k % W; if (!(under.get(x) >= y)) under.set(x, y); y1 = Math.max(y1, y); } if (low - y1 < tall * 0.25) { let bare = 0; for (const [x, y] of under) { let any = false; for (let i = 1; i < 5 && !any; i++) any = y + i < H && ink[(y + i) * W + x]; if (!any) bare++; } if (bare > under.size * 0.5) { part(r); continue; } } }
    if (r.cells.length < big || r.cells.length * c * c < size * tall * c * 0.14) { const rows = new Map(); let y1 = 0; for (const k of r.cells) { const y = (k / W) | 0, x = k % W, q = rows.get(y) || [1e9, -1]; q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); rows.set(y, q); y1 = Math.max(y1, y); }
      if (low - y1 < tall * 0.2) { let same = 0, all = 0; for (const [y, [a, b]] of rows) { let l = -1, m = -1; for (let i = 1; i < 6 && l < 0; i++) l = who[y * W + a - i]; for (let i = 1; i < 6 && m < 0; i++) m = who[y * W + b + i]; all++; if (l === m) same++; } if (same < all * 0.45) { part(r); continue; } } }
    for (const k of r.cells) { fill[k] = 1; edge.push(k); }
  }
  for (let pass = 0; pass < 2; pass++) { const nx = []; for (const k of edge) for (const q of [k + 1, k - 1, k + W, k - W]) if (!fill[q] && !out[q]) { fill[q] = 1; nx.push(q); } edge = nx; }
  g.fill = fill; const m = g.mask = new Uint8Array(n); for (let k = 0; k < n; k++) m[k] = ink[k] | fill[k]; for (const k of cuts) if (!fill[k]) m[k] = 0;
}

// loose pieces are tied on with an invisible thread, so everything is one shape
function join(g) {
  const { W, H, mask } = g, n = W * H, lab = new Int32Array(n), size = [0]; let c = 0;
  const near = (k) => { const x = k % W, y = (k / W) | 0, o = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if ((i || j) && a >= 0 && b >= 0 && a < W && b < H) o.push(b * W + a); } return o; };
  g.near = near;
  for (let k = 0; k < n; k++) if (mask[k] && !lab[k]) { c++; let s = 0; const st = [k]; lab[k] = c; while (st.length) { const q = st.pop(); s++; for (const r of near(q)) if (mask[r] && !lab[r]) { lab[r] = c; st.push(r); } } size[c] = s; }
  let main = 1; for (let i = 2; i <= c; i++) if (size[i] > size[main]) main = i;
  for (let left = c - 1; left > 0; left--) {
    const from = new Int32Array(n).fill(-2), q = []; for (let k = 0; k < n; k++) if (lab[k] === main) { from[k] = -1; q.push(k); }
    let hit = -1; for (let h = 0; h < q.length && hit < 0; h++) for (const r of near(q[h])) if (from[r] === -2) { from[r] = q[h]; if (lab[r]) { hit = r; break; } q.push(r); }
    if (hit < 0) break; const other = lab[hit]; let k0 = from[hit]; while (from[k0] >= 0) k0 = from[k0]; const ax = hit % W, ay = (hit / W) | 0, bx = k0 % W, by = (k0 / W) | 0, m = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1); for (let i = 0; i <= m; i++) { const k = Math.round(ay + (by - ay) * i / m) * W + Math.round(ax + (bx - ax) * i / m); mask[k] = 1; lab[k] = main; } for (let k = 0; k < n; k++) if (lab[k] === other) lab[k] = main;
  }
}

function thickness(g) {
  const { W, H, mask } = g, d = new Float32Array(W * H).fill(1e6);
  for (let k = 0; k < W * H; k++) { const x = k % W; if (!mask[k]) d[k] = 0; else if (!x || x === W - 1 || k < W || k >= W * (H - 1)) d[k] = 1; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - W] + 1, d[k - W - 1] + 1.414, d[k - W + 1] + 1.414); }
  for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const k = y * W + x; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + W] + 1, d[k + W + 1] + 1.414, d[k + W - 1] + 1.414); }
  g.thick = d;
}

// shortest ways from one cell to all the others, keeping to the middle of thick parts
function routes(g, root) {
  const { W, mask, thick, near } = g, n = mask.length, dist = new Float64Array(n).fill(1e9), len = new Float32Array(n), up = new Int32Array(n).fill(-1);
  const heap = [[0, root]]; dist[root] = 0;
  const push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let a = i * 2 + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[i][0] <= heap[a][0]) break; [heap[a], heap[i]] = [heap[i], heap[a]]; i = a; } } return t; };
  while (heap.length) { const [d, k] = pop(); if (d > dist[k]) continue; for (const q of near(k)) if (mask[q]) { const st = Math.abs(q - k) === 1 || Math.abs(q - k) === W ? 1 : 1.414, e = d + st * (1 + 7 / (thick[q] * thick[q])); if (e < dist[q] - 1e-6) { dist[q] = e; len[q] = len[k] + st; up[q] = k; push([e, q]); } } }
  return { len, up, dist };
}

function tree(g) {
  const { W, mask, thick, size, c } = g, n = mask.length; let cx = 0, cy = 0, m = 0, tm = 0;
  for (let k = 0; k < n; k++) if (mask[k]) { cx += k % W; cy += (k / W) | 0; m++; tm = Math.max(tm, thick[k]); } cx /= m; cy /= m;
  let root = -1, best = -1e9; for (let k = 0; k < n; k++) if (mask[k]) { const s = thick[k] / tm - (tm > 4 ? 0.95 : 1.8) * hyp(k % W - cx, ((k / W) | 0) - cy) / (size / c); if (s > best) { best = s; root = k; } }
  const { len, up, dist } = routes(g, root), done = new Uint8Array(n), on = new Int32Array(n).fill(-1), paths = [];
  const cover = (k, r) => { const x = k % W, y = (k / W) | 0, R = Math.ceil(r); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = x + i, b = y + j; if (i * i + j * j <= r * r && a >= 0 && b >= 0 && a < W && b < g.H) done[b * W + a] = 1; } };
  on[root] = 0; cover(root, thick[root] * 1.25 + 2.4);
  const order = []; for (let k = 0; k < n; k++) if (mask[k] && dist[k] < 1e8) order.push(k); order.sort((a, b) => len[b] - len[a]);
  for (const tip of order) {
    if (done[tip]) continue; const path = []; let k = tip; while (on[k] < 0) { path.push(k); k = up[k]; } path.push(k);
    for (const q of path) cover(q, thick[q] * 1.25 + 2.4);
    let l = 0; for (let i = 1; i < path.length; i++) l += Math.abs(path[i] - path[i - 1]) === 1 || Math.abs(path[i] - path[i - 1]) === W ? 1 : 1.414;
    if (l < thick[k] * 1.45 + 3) continue; for (const q of path) if (on[q] < 0) on[q] = paths.length + 1; paths.push({ cells: path.reverse(), len: l }); if (paths.length > 40) break;
  }
  return { root, paths, on, tm };
}

// the tree as junctions and the lines between them
function graph(g, t) {
  const { W } = g, special = new Map(), nodes = [], edges = [];
  const node = (k) => { if (!special.has(k)) { special.set(k, nodes.length); nodes.push({ k, x: k % W, y: (k / W) | 0, e: [] }); } return special.get(k); };
  for (const p of t.paths) { node(p.cells[0]); node(p.cells[p.cells.length - 1]); }
  for (const p of t.paths) { let s = 0; for (let i = 1; i < p.cells.length; i++) if (special.has(p.cells[i])) { const cells = p.cells.slice(s, i + 1), e = { a: node(cells[0]), b: node(cells[cells.length - 1]), cells }; e.id = edges.length; edges.push(e); nodes[e.a].e.push(e); nodes[e.b].e.push(e); s = i; } }
  const flip = (e, a) => { if (e.a !== a) { e.cells = [...e.cells].reverse(); [e.a, e.b] = [e.b, e.a]; } return e; };
  const len = (e) => { let l = 0; for (let i = 1; i < e.cells.length; i++) l += Math.abs(e.cells[i] - e.cells[i - 1]) === 1 || Math.abs(e.cells[i] - e.cells[i - 1]) === W ? 1 : 1.414; return l; };
  const drop = (i, e) => { nodes[i].e = nodes[i].e.filter((q) => q !== e); };
  const gone = new Set();
  // two lines meeting at a point with nothing else there are really one line
  const melt = () => { for (let i = 0; i < nodes.length; i++) { const nd = nodes[i]; if (nd.e.length !== 2 || nd.e[0] === nd.e[1]) continue; const [p, q] = nd.e; flip(p, i); flip(q, i); const e = { a: p.b, b: q.b, cells: [...p.cells].reverse().concat(q.cells.slice(1)), side: [...(p.side || []), ...(q.side || [])], id: edges.length }; edges.push(e); gone.add(p); gone.add(q); drop(p.b, p); drop(q.b, q); nd.e = []; nodes[e.a].e.push(e); nodes[e.b].e.push(e); } };
  melt();
  const alive = () => edges.filter((e) => !gone.has(e)), leaf = (e) => nodes[e.a].e.length === 1 || nodes[e.b].e.length === 1;
  return { nodes, edges, flip, len, drop, gone, melt, alive, leaf };
}

// toes belong to a foot, ears to a head: fold small twigs into the limb they end
function fold(g, t, G) {
  const { nodes, flip, len, drop, gone, melt } = G; let low = 0, high = 1e9; for (let k = 0; k < g.mask.length; k++) if (g.mask[k]) { const y = (k / g.W) | 0; low = Math.max(low, y); high = Math.min(high, y); }
  const tall = low - high, tm = t.tm; let belly = -1; if (tm > 4) for (let k = 0; k < g.mask.length; k++) if (g.thick[k] > tm * 0.55) belly = Math.max(belly, ((k / g.W) | 0) + g.thick[k]);
  const isFoot = (x, y, tip, L) => low - tip.y < tall * 0.16 && tip.y - y > L * 0.55 && tip.y > belly + tall * 0.07; g.belly = belly;
  // a crossing often comes out as two forks a hair apart; make it one
  for (let pass = 0; pass < 12; pass++) { const e = G.alive().find((q) => q.a !== q.b && nodes[q.a].e.length > 2 && nodes[q.b].e.length > 2 && len(q) < 4); if (!e) break; const a = e.a, b = e.b; gone.add(e); drop(a, e); drop(b, e); for (const q of [...nodes[b].e]) { if (q.a === q.b) continue; flip(q, b); q.cells = [...e.cells, ...q.cells.slice(1)]; q.a = a; drop(b, q); nodes[a].e.push(q); } }
  let again = true, guard = 0;
  while (again && guard++ < 40) {
    again = false;
    for (let i = 0; i < nodes.length && !again; i++) {
      const nd = nodes[i]; if (nd.e.length < 3) continue; for (const e of nd.e) flip(e, i);
      const lv = nd.e.filter((e) => nodes[e.b].e.length === 1), inner = nd.e.filter((e) => nodes[e.b].e.length > 1);
      const foot = (e) => isFoot(nd.x, nd.y, nodes[e.b], len(e));
      const level = (e) => Math.abs(nodes[e.b].x - nd.x) > Math.abs(nodes[e.b].y - nd.y);
      if (inner.length === 1) {
        const e = inner[0], L = len(e), near8 = e.cells[Math.min(e.cells.length - 1, 8)], ankle = low - nd.y < tall * 0.2 && nd.y - ((near8 / g.W) | 0) > Math.abs(near8 % g.W - nd.x) * 1.2;
        if (lv.every((q) => len(q) < (ankle ? 1.1 : 0.55) * L) && (ankle || !(level(e) && lv.some(foot)))) { lv.sort((p, q) => len(q) - len(p)); const keep = lv[0]; e.side = e.side || []; for (const q of lv.slice(1)) { e.side.push(q.cells); if (q.side) e.side.push(...q.side); gone.add(q); drop(i, q); drop(q.b, q); } keep.side = keep.side || []; melt(); again = true; }
      } else if (nd.e.length === 3 && lv.length >= 1) {
        // a thorn on the side of a limb
        for (const q of lv) { const o = nd.e.filter((e) => e !== q), ends = o.filter((e) => nodes[e.b].e.length === 1); if (!ends.length || len(q) > 0.34 * len(ends[0]) || (foot(q) && level(ends[0]))) continue; const d = o.map((e) => { const r = e.cells[Math.min(e.cells.length - 1, 8)]; return [r % g.W - nd.x, ((r / g.W) | 0) - nd.y]; }); const cs = (d[0][0] * d[1][0] + d[0][1] * d[1][1]) / (hyp(...d[0]) * hyp(...d[1]) || 1); if (cs > -0.72) continue; ends[0].side = ends[0].side || []; ends[0].side.push(q.cells); gone.add(q); drop(i, q); drop(q.b, q); melt(); again = true; break; }
      }
    }
  }
  // a crown of points at the end of a stalk is one limb, and so is a head with all its trimmings
  const { alive } = G; let more = true; guard = 0;
  while (more && guard++ < 30) {
    more = false; const all = alive(), sum = all.reduce((a, e) => a + len(e), 0);
    for (const e of all.filter((q) => nodes[q.a].e.length > 1 && nodes[q.b].e.length > 1).sort((p, q) => len(q) - len(p))) {
      for (const side of [e.a, e.b]) {
        const S = [], seen = new Set([e]), st = [[side, 0]]; let feet = false, tot = 0, hasEye = false; const far = [];
        while (st.length) { const [v, d] = st.pop(); for (const q of nodes[v].e) { if (seen.has(q)) continue; seen.add(q); S.push(q); const w = q.a === v ? q.b : q.a, L = len(q); tot += L; if (nodes[w].e.length === 1) { far.push([w, d + L]); if (isFoot(nodes[v].x, nodes[v].y, nodes[w], L)) feet = true; } if (g.eyeAt && q.cells.some((k) => hyp(k % g.W - g.eyeAt[0], ((k / g.W) | 0) - g.eyeAt[1]) < Math.max(4, g.thick[k] * 1.1))) hasEye = true; st.push([w, d + L]); } }
        if (feet || tot > sum * 0.5 || !S.length) continue; far.sort((p, q) => q[1] - p[1]); const diam = far[0][1] + (far[1] ? far[1][1] : 0), L = len(e);
        const sail = S.reduce((n, q) => n + q.cells.filter((k) => g.fill[k]).length, 0) > S.reduce((n, q) => n + q.cells.length, 0) * 0.6;
        if (diam > L * (hasEye ? 1.7 : sail ? 1.3 : 0.85)) continue;
        // keep the longest way out, and let the rest ride along
        const way = []; { const find = (v, from) => { if (v === far[0][0]) return true; for (const q of nodes[v].e) if (q !== from) { const w = q.a === v ? q.b : q.a; if (find(w, q)) { way.unshift(flip(q, v)); return true; } } return false; }; find(side, e); }
        flip(e, side === e.b ? e.a : e.b); const cells = [...e.cells]; let end = e.b; const sides = [...(e.side || [])]; for (const q of way) { const f = q.a === end ? q.cells : [...q.cells].reverse(); cells.push(...f.slice(1)); end = q.a === end ? q.b : q.a; }
        for (const q of S) { if (!way.includes(q)) sides.push(q.cells); if (q.side) sides.push(...q.side); gone.add(q); drop(q.a, q); drop(q.b, q); }
        drop(e.b, e); e.b = end; e.cells = cells; e.side = sides; nodes[end].e.push(e); melt(); more = true; break;
      }
      if (more) break;
    }
  }
}

/* ---- the whole job ---- */
export function makeRig(input, eye, opt = {}) {
  let strokes = input.filter((s) => s.p.length).map((s) => ({ ...s, p: s.p.map((p) => [...p]) }));
  if (!strokes.length) return null;
  for (const s of strokes) if (s.p.length === 1) s.p.push([s.p[0][0] + 0.8, s.p[0][1] + 0.4, s.p[0][2]]);
  eye = eye ? { ...eye } : null;
  const allBox = () => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of strokes) for (const p of s.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
  let box = allBox();
  // it faces wherever its eye is, and everyone walks to the right
  if (eye && !opt.keep && eye.x < (box.x0 + box.x1) / 2 - box.w * 0.03) { const m = box.x0 + box.x1; for (const s of strokes) for (const p of s.p) p[0] = m - p[0]; eye.x = m - eye.x; }

  /* wheels: round strokes along the bottom */
  const rings = strokes.map((s) => ring(s.p)), skip = new Set(), wheels = [];
  if (strokes.length > 1) {
    rings.forEach((o, i) => { if (isWheel(o) && box.y1 - o.y1 < Math.max(6, box.h * 0.11) && o.r * 2 < box.h * 0.74) { skip.add(i); wheels.push({ x: o.x, y: o.y, r: o.r, strokes: [i] }); } });
    // spokes and hubs turn with their wheel; a ring inside a ring is a hub too
    wheels.sort((a, b) => b.r - a.r); for (let i = 0; i < wheels.length; i++) for (let j = wheels.length - 1; j > i; j--) if (hyp(wheels[i].x - wheels[j].x, wheels[i].y - wheels[j].y) < wheels[i].r * 0.5) { wheels[i].strokes.push(...wheels[j].strokes); wheels.splice(j, 1); }
    strokes.forEach((s, i) => { if (skip.has(i)) return; for (const w of wheels) if (s.p.every((p) => hyp(p[0] - w.x, p[1] - w.y) < w.r * 1.12)) { skip.add(i); w.strokes.push(i); break; } });
    if (skip.size === strokes.length) { skip.clear(); wheels.length = 0; }
  }

  /* petals: a loop that grows up out of the body and comes back to it is a wing */
  const petals = []; if (strokes.length > 1) {
    const total = strokes.reduce((a, s) => a + lengthOf(s.p), 0); strokes.forEach((s, i) => {
      if (skip.has(i)) return; const L = lengthOf(s.p); if (L > total * 0.62 || L < 40) return; const a = s.p[0], b = s.p[s.p.length - 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; let far = 0, t = null, sum = 0; for (const p of s.p) { const d = hyp(p[0] - mx, p[1] - my); if (d > far) { far = d; t = p; } } if (far < Math.max(box.w, box.h) * 0.15 || hyp(a[0] - b[0], a[1] - b[1]) > far * 0.62 || my - t[1] < far * -0.1) return; const side = my - t[1] < far * 0.42 ? Math.sign(t[0] - mx) : 0;
      for (let k = 0; k < s.p.length; k++) { const p = s.p[k], q = s.p[(k + 1) % s.p.length]; sum += p[0] * q[1] - q[0] * p[1]; } const area = Math.abs(sum) / 2; if (area < far * far * 0.09) return; if (eye) { let ins = false; for (let k = 0, j = s.p.length - 1; k < s.p.length; j = k++) { const p = s.p[k], q = s.p[j]; if ((p[1] > eye.y) !== (q[1] > eye.y) && eye.x < (q[0] - p[0]) * (eye.y - p[1]) / (q[1] - p[1]) + p[0]) ins = !ins; } if (ins) return; }
      const touch = (e) => { let d = 1e9; strokes.forEach((o, j) => { if (j !== i && !skip.has(j)) for (const p of o.p) d = Math.min(d, hyp(p[0] - e[0], p[1] - e[1])); }); return d; }; const tol = Math.max(16, far * 0.22); if (touch(a) > tol || touch(b) > tol) return; petals.push({ i, root: [mx, my], tip: [t[0], t[1]], far, area, side });
    });
    // one that sticks out sideways could be anything; a matching pair is wings
    for (let i = petals.length - 1; i >= 0; i--) if (petals[i].side && !petals.some((q) => q.side === -petals[i].side && q.far < petals[i].far * 1.8 && q.far > petals[i].far * 0.55)) petals.splice(i, 1);
    const left = strokes.reduce((a, s, i) => a + (skip.has(i) || petals.some((p) => p.i === i) ? 0 : lengthOf(s.p)), 0); if (left < total * 0.22) petals.length = 0; for (const p of petals) skip.add(p.i);
  }

  const g = grid(strokes, skip); fillIn(g, strokes, skip); join(g); thickness(g);
  const { W, H, c, ox, oy, mask, thick } = g, at = (k) => [ox + (k % W) * c, oy + ((k / W) | 0) * c];
  if (eye) g.eyeAt = [(eye.x - ox) / c, (eye.y - oy) / c];
  const t = tree(g), G = graph(g, t); fold(g, t, G);

  /* who is trunk, who is limb */
  let edges = G.alive(); const ends = G.nodes.filter((n) => n.e.length === 1).length, forks = G.nodes.filter((n) => n.e.length > 2).length;
  let limbs = [], trunk = [], line = null;
  const pick = (e, tipNode) => { G.flip(e, tipNode === e.b ? e.a : e.b); return e.cells; };
  const trim = (cells) => { const th = cells.map((k) => thick[k]), base = Math.max(...th.slice(0, 5)); let out = median(th.slice(Math.floor(th.length * 0.4))), i = 0; const lim = out * 1.38 + 0.6; while (i < cells.length * 0.62 && th[i] > lim) i++; if (base > 3.2 && base > out * 1.5) while (i < cells.length * 0.94 && th[i] > base * 0.66) i++; out = median(th.slice(i)); return { i, out }; };
  const yOf = (k) => (k / W) | 0, xOf = (k) => k % W, lowY = Math.max(...edges.flatMap((e) => e.cells.map(yOf))), highY = Math.min(...edges.flatMap((e) => e.cells.map(yOf)));
  // a flat line that turns down to the ground at its end is a back and a leg, not one limb
  const corner = (cells) => { const n = cells.length, a = cells[0], b = cells[n - 1]; if (n < 12 || lowY - yOf(b) > (lowY - highY) * 0.16) return 0; const dx = xOf(b) - xOf(a), dy = yOf(b) - yOf(a), L = hyp(dx, dy) || 1; let k = 0, bd = 0; for (let i = 1; i < n - 1; i++) { const d = Math.abs((xOf(cells[i]) - xOf(a)) * dy - (yOf(cells[i]) - yOf(a)) * dx) / L; if (d > bd) { bd = d; k = i; } } const q = cells[k], lx = Math.abs(xOf(b) - xOf(q)), ly = yOf(b) - yOf(q), ux = Math.abs(xOf(q) - xOf(a)), uy = Math.abs(yOf(q) - yOf(a)); return bd > L * 0.18 && ly > lx * 1.3 && ux > uy * 2 && n - k > n * 0.16 ? k : 0; };
  if (!forks && edges.length === 1 && t.tm > 3.6) { // a body with one or two thin bits
    const L = edges[0].cells; let m = 0; L.forEach((k, i) => { if (thick[k] > thick[L[m]]) m = i; }); const parts = [L.slice(m), L.slice(0, m + 1).reverse()].map((q) => ({ q, ...trim(q) })).filter(({ q, i, out }) => (q.length - i) * 1.15 > out * 2.4 + 4 && out < t.tm * 0.5);
    if (parts.length) { const kept = new Set(); for (const { q, i, out } of parts) { limbs.push({ cells: q.slice(i), side: [], out }); for (const k of q.slice(i + 1)) kept.add(k); } trunk = L.filter((k) => !kept.has(k)); edges = []; }
  }
  if (limbs.length) { /* done above */ } else if (!forks) { if (edges.length === 1) line = edges[0].cells; else trunk = [t.root]; if (line) { // an arch stands on both its ends
      const half = line.length >> 1, rise = (i) => yOf(line[i]) + Math.abs(i - half) / half * 4, top = line.reduce((b, k, i) => rise(i) < rise(b) ? i : b, 0), mid0 = clamp(top, 4, line.length - 5), A = line.slice(mid0), B = line.slice(0, mid0 + 1).reverse(), w = Math.abs(xOf(line[0]) - xOf(line[line.length - 1])), both = lowY - yOf(line[0]) < (lowY - highY) * 0.2 && lowY - yOf(line[line.length - 1]) < (lowY - highY) * 0.2;
      let ca = corner(A), cb = corner(B); if (both && !ca && !cb && lowY - highY > w * 0.45 && half > 10 && !wheels.length && t.tm < 5) { ca = Math.round(A.length * 0.25); cb = Math.round(B.length * 0.25); }
      if (ca || cb) { line = null; trunk.push(...A.slice(0, (ca || A.length - 1) + 1), ...B.slice(0, (cb || B.length - 1) + 1)); for (const [q, k] of [[A, ca], [B, cb]]) if (k) limbs.push({ cells: q.slice(k), side: [], out: 1.2 }); } } }
  else for (const e of edges) { if (!G.leaf(e)) { trunk.push(...e.cells); continue; } const tip = G.nodes[e.b].e.length === 1 ? e.b : e.a, cells0 = pick(e, tip), cn = corner(cells0), cells = cells0.slice(cn), { i, out } = trim(cells), hub = wheels.some((w) => hyp(at(cells[cells.length - 1])[0] - w.x, at(cells[cells.length - 1])[1] - w.y) < w.r * 1.15), keep = cells.slice(i); let l = keep.length * 1.15; trunk.push(...cells0.slice(0, cn + i + 1)); if (hub || l < out * 2 * 1.02 + 2) { trunk.push(...keep); for (const q of e.side || []) trunk.push(...q); } else limbs.push({ cells: keep, side: e.side || [], out }); }

  /* label every cell of the shape with the limb it belongs to, by the nearest way inside the shape */
  const lab = new Int32Array(W * H).fill(-9), q = []; const seed = (k, v) => { if (lab[k] === -9) { lab[k] = v; q.push(k); } };
  const label = () => { lab.fill(-9); q.length = 0; if (line) for (const k of line) seed(k, -1); for (const k of trunk) seed(k, -1); limbs.forEach((l, i) => { for (const k of l.cells) seed(k, i); for (const s of l.side) for (const k of s) seed(k, i); }); if (!q.length) seed(t.root, -1); for (let h = 0; h < q.length; h++) for (const r of g.near(q[h])) if (mask[r] && lab[r] === -9) { lab[r] = lab[q[h]]; q.push(r); } };
  label();

  /* shape and weight */
  let inkLen = 0, sx = 0, sy = 0, sm = 0; const bottom0 = Math.max(box.y1, ...wheels.map((w) => w.y + w.r));
  for (const s of strokes) { const r = resample(s.p, 4); s.len = lengthOf(s.p); inkLen += s.len; for (const p of r) { const m = 4 * 6; sx += p[0] * m; sy += p[1] * m; sm += m; } }
  let fillN = 0, tx = 0, ty = 0, tn = 0, trunkW = [1e9, -1e9]; for (let k = 0; k < W * H; k++) if (mask[k]) { const [x, y] = at(k); if (g.fill[k]) { fillN++; const m = c * c * 0.10; sx += x * m; sy += y * m; sm += m; } if (lab[k] < 0) { tx += x; ty += y; tn++; trunkW[0] = Math.min(trunkW[0], x); trunkW[1] = Math.max(trunkW[1], x); } }
  if (!tn) { tx = sx / sm; ty = sy / sm; tn = 1; trunkW = [tx - 1, tx + 1]; }
  const com = { x: sx / sm, y: sy / sm }, mid = { x: tx / tn, y: ty / tn }, tall = bottom0 - box.y0, fill = fillN * c * c, diag = Math.max(box.w, box.h);

  /* name the limbs */
  const cellOf = (x, y) => { let i = Math.round((x - ox) / c), j = Math.round((y - oy) / c); i = clamp(i, 0, W - 1); j = clamp(j, 0, H - 1); let k = j * W + i; if (lab[k] > -9) return k; for (let r = 1; r < 90; r++) { let b = -1, bd = 1e9; for (let d = -r; d <= r; d++) for (const [a, e] of [[i + d, j - r], [i + d, j + r], [i - r, j + d], [i + r, j + d]]) if (a >= 0 && e >= 0 && a < W && e < H && lab[e * W + a] > -9) { const s = (a - i) ** 2 + (e - j) ** 2; if (s < bd) { bd = s; b = e * W + a; } } if (b >= 0) return b; } return t.root; };
  const eyeLimb = eye && !line ? lab[cellOf(eye.x, eye.y)] : -1, area = new Float32Array(limbs.length); for (let k = 0; k < W * H; k++) if (lab[k] >= 0 && g.fill[k]) area[lab[k]] += c * c;
  const made = limbs.map((l, i) => {
    let pts = l.cells.map(at); for (let it = 0; it < 3; it++) pts = pts.map((p, j) => j && j < pts.length - 1 ? [(pts[j - 1][0] + p[0] * 2 + pts[j + 1][0]) / 4, (pts[j - 1][1] + p[1] * 2 + pts[j + 1][1]) / 4] : p);
    const chain = spread(pts, NODES), root = chain[0], tip = chain[NODES - 1], len = lengthOf(chain), dx = tip[0] - root[0], dy = tip[1] - root[1];
    let feetLow = tip[1]; for (const s of l.side) for (const k of s) feetLow = Math.max(feetLow, at(k)[1]);
    const hip = bottom0 - root[1], stood = opt.was !== undefined && Math.abs(opt.was - feetLow) < Math.max((opt.was - root[1]) * 0.33, tall * 0.07) && bottom0 - opt.was < hip * 0.6, gap = stood ? 0 : bottom0 - feetLow; let kind = 'frill'; // legs it already stood on stay legs when a longer one is added
    const tw = trunkW[1] - trunkW[0], back = root[0] < mid.x - tw * 0.12, rump = root[0] < trunkW[0] + tw * 0.2 && tw > diag * 0.2, bell = oy + (g.belly || -99) * c;
    const grounded = gap < Math.max(hip * 0.33, tall * 0.07) && feetLow - root[1] > tall * 0.10 && feetLow > bell + tall * 0.05;
    if (i === eyeLimb) kind = 'head';
    else if (grounded && !(back && -dx > dy * 1.9 && dx < 0)) kind = 'leg';
    else if ((back && dx < 0 && -dx > Math.abs(dy) * 0.8 || rump && dx < len * 0.25 && area[i] < len * len * 0.1) && area[i] < fill * 0.3 + 1500) kind = 'tail';
    else if (root[0] > trunkW[1] - tw * 0.3 && dx > Math.abs(dy) * 0.8 && tw > diag * 0.15) kind = 'head';
    else if (len > diag * 0.17 && (dy < len * 0.25 || area[i] > len * len * 0.16)) kind = 'wing';
    else if (len > diag * 0.17) kind = 'arm';
    return { kind, chain, len, area: area[i], thick: l.out * c, side: l.side.length };
  });

  /* wings drawn inside the body, the way most people draw a bird */
  const flaps = []; strokes.forEach((s, i) => {
    const o = rings[i]; if (skip.has(i) || !o || !o.closed || fill < 200) return; const ar = Math.PI * (o.x1 - o.x0) * (o.y1 - o.y0) / 4; if (ar < fill * 0.06 || ar > fill * 0.5 || o.asp > 0.72 && o.asp < 1.35 && o.sd < 0.12) return;
    let inside = 0; for (const p of s.p) { const gx = Math.round((p[0] - ox) / c), gy = Math.round((p[1] - oy) / c); let ok = true; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) if (!mask[clamp(gy + b, 0, H - 1) * W + clamp(gx + a, 0, W - 1)]) ok = false; if (ok) inside++; } if (inside < s.p.length * 0.45) return;
    if (eye && hyp(eye.x - o.x, eye.y - o.y) < o.r * 1.15) return;
    let far = 0, a = null, b = null; for (const p of s.p) for (const r of s.p) { const d = hyp(p[0] - r[0], p[1] - r[1]); if (d > far) { far = d; a = p; b = r; } } if (a[0] < b[0]) [a, b] = [b, a];
    flaps.push({ stroke: i, limb: made.length }); made.push({ kind: 'wing', inner: true, chain: spread([[a[0], a[1]], [b[0], b[1]]], NODES), len: far, area: ar * 1.5, thick: 4, side: 0 });
  });

  for (const p of petals) { flaps.push({ stroke: p.i, limb: made.length, petal: true }); const s = strokes[p.i].p, mid = s[s.length >> 1]; made.push({ kind: 'wing', chain: spread([p.root, [(p.root[0] + p.tip[0]) / 2, (p.root[1] + p.tip[1]) / 2], p.tip], NODES), len: p.far, area: p.area, thick: 4, side: 0 }); }

  /* no limbs at all: a line is a snake, a round thing rolls, the rest hop */
  let move = 'legs', spine = null; const legs = made.filter((l) => l.kind === 'leg');
  let rad = 0, rsd = 0, rn = 0; { const pts = []; strokes.forEach((s, i) => { if (!skip.has(i)) for (const p of resample(s.p, 5)) { const d = hyp(p[0] - com.x, p[1] - com.y); pts.push(d); rad += d; rn++; } }); rad /= rn || 1; for (const d of pts) rsd += (d - rad) ** 2; rsd = Math.sqrt(rsd / (rn || 1)) / (rad || 1); }
  const asp = box.w / Math.max(1, box.h);
  if (line) {
    let pts = line.map(at); if (eye ? hyp(pts[0][0] - eye.x, pts[0][1] - eye.y) > hyp(pts[pts.length - 1][0] - eye.x, pts[pts.length - 1][1] - eye.y) : pts[0][0] < pts[pts.length - 1][0]) pts.reverse();
    for (let it = 0; it < 4; it++) pts = pts.map((p, j) => j && j < pts.length - 1 ? [(pts[j - 1][0] + p[0] * 2 + pts[j + 1][0]) / 4, (pts[j - 1][1] + p[1] * 2 + pts[j + 1][1]) / 4] : p);
    const th = median(line.map((k) => thick[k])) * c * 2, L = lengthOf(pts); if (L / th > 5.5 && !wheels.length && !petals.length) { move = 'slither'; spine = { chain: spread(pts, 16), len: L, thick: th }; }
    else { const n = pts.length, tailPts = pts.slice(Math.floor(n * 0.52)); if (L / th > 2.1 && asp > 0.9 && !wheels.length) { const ch = spread(tailPts, NODES); made.push({ kind: 'tail', chain: ch, len: lengthOf(ch), area: fill * 0.25, thick: th / 2, side: 0, soft: true }); const from = new Set(line.slice()); const order = (hyp(at(line[0])[0] - pts[0][0], at(line[0])[1] - pts[0][1]) > hyp(at(line[line.length - 1])[0] - pts[0][0], at(line[line.length - 1])[1] - pts[0][1])) ? [...line].reverse() : line; limbs.push({ cells: order.slice(Math.floor(order.length * 0.52)), side: [], out: th / c / 2 }); trunk = order.slice(0, Math.floor(order.length * 0.52)); const ln = line; line = null; label(); line = ln; from.clear(); } }
  }
  if (move !== 'slither') {
    if (wheels.length) move = legs.length ? 'legs' : 'wheels';
    else if (!legs.length) { const limbLen = made.reduce((a, l) => a + (l.soft ? 0 : l.len), 0); move = (rsd < 0.3 && asp > 0.62 && asp < 1.6 && limbLen < diag * 0.9) ? 'roll' : 'hop'; }
  }

  /* move everything so the centre of weight is at 0, 0 */
  const Cx = move === 'roll' ? (box.x0 + box.x1) / 2 * 0.5 + com.x * 0.5 : com.x, Cy = com.y;
  for (const s of strokes) { s.p = resample(s.p, clamp(s.len / 160, 3.5, 7)).map((p) => [p[0] - Cx, p[1] - Cy, p[2]]); }
  for (const l of made) l.chain = l.chain.map((p) => [p[0] - Cx, p[1] - Cy]); if (spine) spine.chain = spine.chain.map((p) => [p[0] - Cx, p[1] - Cy]);
  for (const w of wheels) { w.x -= Cx; w.y -= Cy; const sup = new Float32Array(48); for (const i of w.strokes) for (const p of strokes[i].p) { const dx = p[0] - w.x, dy = p[1] - w.y; for (let a = 0; a < 48; a++) { const th = a / 48 * Math.PI * 2; sup[a] = Math.max(sup[a], dx * Math.cos(th) + dy * Math.sin(th)); } } w.sup = sup; }
  const e0 = eye || null; eye = eye ? { x: eye.x - Cx, y: eye.y - Cy } : (() => { const h = made.find((l) => l.kind === 'head') || null; if (h) return { x: h.chain[NODES - 1][0], y: h.chain[NODES - 1][1] }; return { x: box.x1 - Cx - box.w * 0.18, y: box.y0 - Cy + box.h * 0.25 }; })();

  /* tie every point of ink to the bones */
  for (const l of made) prep(l.chain, l); if (spine) prep(spine.chain, spine);
  const bind = (x, y) => { if (spine) return { l: 0, ...onto(spine, x, y), w: 1 }; const l = lab[cellOf(x + Cx, y + Cy)]; if (l < 0 || !made[l]) return { l: -1, s: 0, a: 0, n: 0, w: 0 }; const o = onto(made[l], x, y); return { l, ...o, w: smooth(o.s / (made[l].soft ? 0.9 : 0.24)) }; };
  strokes.forEach((s, i) => { const wi = wheels.findIndex((w) => w.strokes.includes(i)), fl = flaps.find((f) => f.stroke === i); s.b = s.p.map(([x, y]) => wi >= 0 ? { l: -2 - wi, s: 0, a: 0, n: 0, w: 0 } : fl ? { l: fl.limb, ...onto(made[fl.limb], x, y), w: 1 } : bind(x, y)); if (wi < 0 && !fl) soften(s.b); });
  const eyeB = bind(eye.x, eye.y);

  /* the pale wash inside closed shapes, as a mesh that bends with the bones */
  const verts = [], tris = [], ids = new Map(), step = 2; if (fillN > 12) {
    const quads = new Set(), legAt = (q) => made[q] && made[q].kind === 'leg'; for (let j = 0; j < H - step; j += step) for (let i = 0; i < W - step; i += step) { let n = 0; const lb = new Set(); for (let b = 0; b < step; b++) for (let a = 0; a < step; a++) { const k = (j + b) * W + i + a; if (g.fill[k]) n++; if (lab[k] >= 0) lb.add(lab[k]); } if (n < 2 || (lb.size > 1 && [...lb].filter(legAt).length > 1)) continue; quads.add(j * 4096 + i); }
    // the edge of the wash is pinned to the ink, so it goes wherever the line goes
    const ink = []; strokes.forEach((s, i) => { if (!wheels.some((w) => w.strokes.includes(i)) && !flaps.some((f) => f.stroke === i)) s.p.forEach((p, k) => ink.push([p[0], p[1], s.b[k]])); }); const lim = (step * c * 2.3) ** 2;
    const V = (i, j) => { const k = j * 4096 + i; if (!ids.has(k)) { ids.set(k, verts.length); let x = ox + i * c - Cx, y = oy + j * c - Cy, b = null; if (!(quads.has(k) && quads.has(k - step) && quads.has(k - step * 4096) && quads.has(k - step * 4097))) { let d = lim; for (const q of ink) { const e = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (e < d) { d = e; b = q; } } } if (b) verts.push({ x: b[0], y: b[1], b: b[2] }); else verts.push({ x, y, b: bind(x, y) }); } return ids.get(k); };
    for (const k of quads) { const i = k % 4096, j = (k / 4096) | 0, a = V(i, j), b = V(i + step, j), d = V(i, j + step), e = V(i + step, j + step); tris.push(a, b, d, b, e, d); }
  }

  // petals have their own fill, a fan from the root
  for (const f of flaps) if (f.petal) { const l = made[f.limb], p = strokes[f.stroke].p, c0 = l.chain[3], n0 = verts.length; verts.push({ x: c0[0], y: c0[1], b: { l: f.limb, ...onto(l, c0[0], c0[1]), w: 1 } }); const st = Math.max(1, Math.round(p.length / 28)); let k = 0; for (let i = 0; i < p.length; i += st, k++) verts.push({ x: p[i][0], y: p[i][1], b: { l: f.limb, ...onto(l, p[i][0], p[i][1]), w: 1 } }); for (let i = 1; i <= k; i++) tris.push(n0, n0 + i, n0 + (i % k) + 1); }

  /* outline used to bump into things: the trunk, and whatever sticks out stiffly */
  const hull = []; { const src = []; strokes.forEach((s) => s.p.forEach((p, j) => { const b = s.b[j]; if (b.l === -1 || (move !== 'legs' && b.l >= -1) || (b.l >= 0 && made[b.l] && made[b.l].kind === 'head')) src.push(p); })); if (!src.length) strokes.forEach((s) => src.push(...s.p)); const K = move === 'roll' ? 36 : 20; for (let a = 0; a < K; a++) { const th = a / K * Math.PI * 2, cx = Math.cos(th), sy2 = Math.sin(th); let b = null, bd = -1e9; for (const p of src) { const d = p[0] * cx + p[1] * sy2; if (d > bd) { bd = d; b = p; } } if (b && !hull.some((h) => hyp(h[0] - b[0], h[1] - b[1]) < 3)) hull.push([b[0], b[1]]); } }

  /* numbers the body runs on */
  const mass = (inkLen * 6 + fill * 0.10) / 6000; let I = 0, In = 0; for (const s of strokes) for (const p of s.p) { I += p[0] * p[0] + p[1] * p[1]; In++; } const gyr2 = Math.max(120, I / (In || 1));
  const bottom = bottom0 - Cy, top = box.y0 - Cy, left = box.x0 - Cx, right = box.x1 - Cx;
  for (const l of made) if (l.kind === 'leg') { l.reach = Math.max(6, bottom - l.chain[0][1]); l.drop = bottom - l.chain[NODES - 1][1]; if (opt.was !== undefined) l.drop = Math.max(0, l.drop - l.len * 0.25); }
  const sail = made.reduce((a, l) => a + (l.kind === 'wing' ? Math.max(l.area * 1.0, l.len * l.len * 0.085) * (l.inner ? 1.25 : 1) : 0), 0) * clamp(230 / diag, 1, 2); // small wings are not worse wings
  const r = { strokes, eye, eyeB, limbs: made, spine, wheels, move, hull, mass, gyr2, bottom, top, left, right, w: box.w, h: bottom0 - box.y0, size: diag, fill, inkLen, sail, rad, round: rsd, asp, verts, tris, trunkMid: { x: mid.x - Cx, y: mid.y - Cy }, trunkW: trunkW[1] - trunkW[0], shift: { x: Cx, y: Cy }, eye0: e0, float: clamp(fill / (inkLen * 9 + 400), 0, 1.6) };
  r.legs = made.filter((l) => l.kind === 'leg').sort((a, b) => a.chain[0][0] - b.chain[0][0] || a.chain[NODES - 1][0] - b.chain[NODES - 1][0]);
  r.pigment = [0, 0, 0, 0]; for (const s of strokes) r.pigment[s.ink || 0] += s.len;
  return r;
}

const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// lengths and directions along a bone, worked out once
function prep(ch, l) {
  const n = ch.length; l.acc = [0]; for (let i = 1; i < n; i++) l.acc.push(l.acc[i - 1] + hyp(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1])); l.total = l.acc[n - 1] || 1e-6;
  const [x0, y0] = ch[0], [x1, y1] = ch[n - 1], d = hyp(x1 - x0, y1 - y0) || 1e-6, ux = (x1 - x0) / d, uy = (y1 - y0) / d; l.span = d;
  l.uv = ch.map(([x, y]) => [((x - x0) * ux + (y - y0) * uy) / d, (-(x - x0) * uy + (y - y0) * ux) / d]); l.ang = Math.atan2(y1 - y0, x1 - x0); l.bow = l.uv.reduce((a, p) => a + p[1], 0) / n;
}
// where a point sits beside a bone: how far along, how far past the end, how far to the side
export function onto(l, x, y) {
  const ch = l.chain; let best = 1e18, r = null;
  for (let i = 1; i < ch.length; i++) {
    const ax = ch[i - 1][0], ay = ch[i - 1][1], dx = ch[i][0] - ax, dy = ch[i][1] - ay, L = hyp(dx, dy) || 1e-6, t = ((x - ax) * dx + (y - ay) * dy) / (L * L), k = clamp(t, 0, 1), px = ax + dx * k, py = ay + dy * k, d = (x - px) ** 2 + (y - py) ** 2;
    if (d < best - 1e-9) { best = d; r = { s: (l.acc[i - 1] + L * k) / l.total, a: (t - k) * L, n: (-(x - ax) * dy + (y - ay) * dx) / L }; }
  }
  return r;
}
// neighbours along a stroke should not jump between bones
function soften(b) { for (let i = 1; i < b.length - 1; i++) if (b[i].l !== b[i - 1].l && b[i - 1].l === b[i + 1].l) { b[i] = { ...b[i - 1], s: (b[i - 1].s + b[i + 1].s) / 2, a: (b[i - 1].a + b[i + 1].a) / 2, n: (b[i - 1].n + b[i + 1].n) / 2, w: (b[i - 1].w + b[i + 1].w) / 2 }; } }

/* ---- what to call it ---- */
export function nameOf(r) {
  let h = 2166136261; for (const s of r.strokes) for (let i = 0; i < s.p.length; i += 5) { h ^= (s.p[i][0] * 7 | 0) + (s.p[i][1] * 13 | 0); h = Math.imul(h, 16777619); } h >>>= 0;
  const pick = (a) => { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return a[h % a.length]; };
  const n = r.legs.length, wings = r.limbs.filter((l) => l.kind === 'wing'), lift = r.sail / (r.mass * 5200), head = r.limbs.find((l) => l.kind === 'head'), tail = r.limbs.find((l) => l.kind === 'tail'), frills = r.limbs.filter((l) => l.kind === 'frill').length;
  const legL = n ? r.legs.reduce((a, l) => a + l.len, 0) / n : 0, tags = [];
  const num = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  if (r.size > 330) tags.push('Giant', 'Greater'); else if (r.size < 130) tags.push('Lesser', 'Pocket');
  if (head && head.len > r.h * 0.45) tags.push('Long-necked'); if (tail && tail.len > r.w * 0.4) tags.push('Long-tailed'); if (frills > 3) tags.push('Bristly', 'Crested');
  if (n && legL > r.h * 0.6) tags.push('Long-legged', 'Lanky'); if (n && legL < r.h * 0.3) tags.push('Stubby', 'Low-slung');
  if (n === 1) tags.push('One-legged'); else if (n === 3 || n > 4) tags.push(n > 10 ? 'Many-legged' : num[n] + '-legged');
  if (r.fill > r.inkLen * 22) tags.push('Round-bellied', 'Stout'); if (!tags.length) tags.push(...['Common', 'Spotted', 'Wandering', 'Mild', 'Tufted', 'Ruffled', 'Bold']);
  let kind, noun;
  if (r.move === 'slither') { kind = 'slitherer'; noun = ['Ribbonworm', 'Inkworm', 'Noodle', 'Wrigglewick', 'Scribblesnake']; }
  else if (r.wheels.length) { kind = 'trundler'; noun = ['Trundler', 'Wheelbeast', 'Rumblecart', 'Spindlewheel', 'Trolley']; }
  else if (lift > 0.85) { kind = 'flier'; noun = ['Skyflap', 'Flitterwing', 'Windhopper', 'Glidebeast', 'Cloudgrazer']; }
  else if (r.move === 'roll') { kind = 'tumbler'; noun = ['Tumbler', 'Rollypot', 'Bumbleball', 'Pebbler', 'Dumpling']; }
  else if (r.move === 'hop' || n === 1) { kind = n || !(tail || (r.w > r.h * 1.5 && r.float > 0.5)) ? 'hopper' : 'swimmer'; noun = kind === 'swimmer' ? ['Puddlefin', 'Inkfish', 'Splashtail', 'Flounder', 'Paddler'] : ['Hopkin', 'Springlet', 'Boinger', 'Thumper', 'Pogoling']; }
  else if (n > 5) { kind = 'scuttler'; noun = ['Scuttler', 'Skitterkin', 'Legiont', 'Scamperpede', 'Tickletoe']; }
  else if (n === 2 || n === 3) { kind = 'strutter'; noun = ['Strutter', 'Ambler', 'Wadewick', 'Stilt']; }
  else if (r.size > 330) { kind = 'giant'; noun = ['Lumberer', 'Hillback', 'Stompard', 'Colossus', 'Oliphant']; }
  else { kind = 'trotter'; noun = ['Trotter', 'Snufflehound', 'Galumph', 'Gambol', 'Inkhound']; }
  return { kind, name: `${pick(tags)} ${pick(noun)}` };
}
