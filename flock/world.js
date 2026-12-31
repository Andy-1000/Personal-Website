// Six lands, what stands in them, and the collector's traps.
import { T, U, SUN, AIR, share, surf, cloudMat, Pool, build, prim, bend, rgb, leaves, rough, warp, loft, n3d, seeded } from './kit.js';
const { ball, box, cyl, cone, ring, ico, lathe } = prim, PI = Math.PI;
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ridge: three far ridgelines [near, middle, far] and how they are cut (0 hills, 1 roofs, 2 mesas, 3 islands, 4 peaks, 5 cloud)
export const LANDS = [
  { name: 'The Hills', top: '#3f82bf', hor: '#ecebe2', glow: '#ffd798', sun: '#ffe0ac', haze: 0.0055, sky: '#b4cbe2', gnd: '#77713f', birds: ['#33435e', '#66493a', '#8d897d'], wild: '#fff0cc', hill: 11, ridge: [0.085, 0.12, 0.15], rc: '#5b6a55', cloud: 0.56, len: 860 },
  { name: 'The City', top: '#4d8ac4', hor: '#e3e9ee', glow: '#ffe0b4', sun: '#ffe6c6', sky: '#bacde2', gnd: '#a39c90', birds: ['#5a6472', '#b9b8b2', '#343a45'], wild: '#fff3da', hill: 0, ridge: [0.20, 0.27, 0.33], rc: '#6a7a8e', cloud: 0.60, len: 900 },
  { name: 'The Canyon', top: '#3a80b8', hor: '#efe6d8', glow: '#ffd29a', sun: '#ffdfae', sky: '#b4c8dc', gnd: '#a5663f', birds: ['#8c4a30', '#3d3c43', '#c29a62'], wild: '#fff4e0', hill: 17, ridge: [0.11, 0.17, 0.20], rc: '#9a5f49', cloud: 0.64, len: 900 },
  { name: 'The Sea', top: '#2f7cb6', hor: '#dfeaee', glow: '#fff0cf', sun: '#fff0d6', sky: '#b4cbd8', gnd: '#1d4a58', birds: ['#eceae3', '#9fabb3', '#43525e'], wild: '#ffe9bd', hill: 0, ridge: [0.0, 0.05, 0.07], rc: '#5d7480', cloud: 0.54, len: 920 },
  { name: 'The Mountains', top: '#3d7abc', hor: '#e2eaf3', glow: '#ffe9d2', sun: '#fff0dc', sky: '#a8bcd6', gnd: '#aab6c8', birds: ['#2f3641', '#8896a8', '#94453a'], wild: '#b34a35', hill: 26, ridge: [0.20, 0.30, 0.36], rc: '#6d7f98', cloud: 0.60, len: 920 },
  { name: 'Above the Clouds', top: '#3f62a4', hor: '#f3cdb4', glow: '#ffc088', sun: '#ffc48c', sky: '#a99fbb', gnd: '#c08a7e', birds: ['#2f3a55', '#d6bd98', '#96543f'], wild: '#fff2dc', hill: 5, ridge: [0.05, 0.09, 0.12], rc: '#a57f8c', cloud: 0.50, haze: 0.0078, len: 1e9 },
];
// each time round, the same places at another hour
const HOURS = [null, { top: '#47628c', hor: '#f0cdbd', glow: '#ffb48c', sun: '#ffcaa4', k: 0.6 }, { top: '#4a5680', hor: '#dcb7a6', glow: '#ff9c62', sun: '#ffb582', k: 0.7 }, { top: '#8fa2ae', hor: '#dfe3e2', glow: '#fff4e0', sun: '#fff6ea', k: 0.65 }];
export const X = 18, YMIN = 2.6, YMAX = 19;

/* ------------------------------------------------------------- the props */
const BRASS = '#d8a24a', IRON = '#5a6068', DARK = '#26292f', BARK = '#5b4734', STONE = '#cdbd9f', PLASTER = '#e0d7c6', TILE = '#9a5a3f', GLASS = '#20272e', IVORY = '#ece3d0', TIMBER = '#4d3827';
const gable = (w, h, d) => { const s = new T.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
const both = (g) => { const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, m = n.attributes.normal, P = [...p.array], N = [...m.array]; for (let i = 0; i < p.count; i += 3) for (const j of [0, 2, 1]) { P.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j)); N.push(-m.getX(i + j), -m.getY(i + j), -m.getZ(i + j)); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return o; };
const sail = (w, h, b) => both(warp(new T.PlaneGeometry(w, h, 8, 6), (v) => { v.z = b * (1 - (2 * v.x / w) ** 2) * (1 - 0.5 * (2 * v.y / h) ** 2); v.x *= 1 - 0.10 * (v.y / h + 0.5); }));
const cliff = (r0, r1, h, seed, step = 0.10, seg = 22) => warp(cyl(r1, r0, h, seg, 18), (v) => { const a = Math.atan2(v.z, v.x), y = v.y / h + 0.5, l = n3d(y * 9 + seed, 3, 7), fl = n3d(Math.cos(a) * 2.4 + seed, y * 1.4, Math.sin(a) * 2.4), k = 1 + (Math.round(l * 3) / 3 - 0.5) * step * 2 + (fl - 0.5) * 0.42 + 0.30 * Math.max(0, 0.22 - y) / 0.22; v.x *= k; v.z *= k; v.y += (n3d(v.x * 0.5 + seed, 1, v.z * 0.5) - 0.5) * (y > 0.98 ? 1.2 : 0); });
const window = (x, y, z, w = 0.7, h = 1.1) => [box(w, h, 0.12), GLASS, { p: [x, y, z], pat: 5 }];
const PROPS = {
  // hills
  tree: () => build([[rough(cyl(0.17, 0.40, 5.4, 8, 5), 0.25, 0.7), BARK, { p: [0, 2.6, 0], pat: 8 }], [cyl(0.10, 0.2, 3.4, 6), BARK, { p: [0.9, 5.0, 0.2], r: [0, 0, -0.7], pat: 8 }], [cyl(0.10, 0.2, 3.2, 6), BARK, { p: [-0.8, 5.0, -0.2], r: [0, 0, 0.7], pat: 8 }], ...leaves([[0, 7.2, 0, 2.5, 1.9], [1.9, 6.2, 0.7, 1.8, 1.35], [-1.9, 6.4, -0.4, 1.9, 1.4], [0.4, 8.7, -0.2, 1.7, 1.2], [-0.5, 6.0, 1.5, 1.6, 1.1]], 1200, 0.27, '#3f4f24', '#a3a452', { core: 0.84 })]),
  poplar: () => build([[cyl(0.22, 0.34, 2.4, 7), BARK, { p: [0, 1.2, 0], pat: 8 }], ...leaves([[0, 9.6, 0, 1.45, 8.2], [0, 17.6, 0, 0.62, 2.6]], 1000, 0.44, '#22331f', '#64733f', { up: 1, long: 3.2, seed: 11, core: 0.88 })]),
  bush: () => build(leaves([[0, 0.7, 0, 1.2, 0.9], [1.0, 0.5, 0.3, 0.8, 0.65], [-0.9, 0.5, 0, 0.9, 0.7]], 330, 0.20, '#414e26', '#9b9b52', { seed: 5, core: 0.86 })),
  bale: () => build([[cyl(1.05, 1.05, 1.5, 20), '#b89a5c', { p: [0, 1.0, 0], r: [0, 0, PI / 2], pat: 8 }]]),
  house: () => build([[box(6, 4.6, 8.4), STONE, { p: [0, 2.3, 0], pat: 9 }], [gable(7, 1.9, 9.2), TILE, { p: [0, 4.6, 0], pat: 8 }], [box(4.4, 3.2, 4), STONE, { p: [4.9, 1.6, 1.4], pat: 9 }], [gable(5.4, 1.4, 4.8), TILE, { p: [4.9, 3.2, 1.4], pat: 8 }], [box(0.8, 1.8, 0.8), STONE, { p: [-1.4, 6.0, -2], pat: 9 }], [box(1.1, 2.1, 0.12), TIMBER, { p: [0, 1.05, 4.24], pat: 8 }], window(-1.8, 3.1, 4.22), window(1.8, 3.1, 4.22), window(4.9, 1.9, 3.42), ...[-2.4, 0, 2.4].map((z) => [box(0.12, 1.1, 0.7), GLASS, { p: [-3.02, 3, z], pat: 5 }])]),
  millBase: () => build([[lathe([[2.7, 0], [2.35, 4], [1.95, 9], [1.72, 12.6], [1.85, 12.7], [1.85, 13]], 24), PLASTER, { pat: 9 }], [lathe([[2.1, 13], [1.9, 13.9], [1.2, 15], [0.3, 15.7], [0, 15.8]], 20), TIMBER, { pat: 8 }], [box(1.1, 2.2, 0.3), TIMBER, { p: [0, 1.1, 2.55], r: [-0.09, 0, 0], pat: 8 }], [box(0.6, 0.9, 0.2), GLASS, { p: [0, 6.2, 2.2], pat: 5 }]]),
  millFan: () => build([[cyl(0.34, 0.42, 1.2, 12), TIMBER, { r: [PI / 2, 0, 0], pat: 8 }], ...[0, 1, 2, 3].flatMap((i) => { const a = i * PI / 2, r = [0, 0, a], at = (u, v, z = 0) => [-Math.sin(a) * v + Math.cos(a) * u, Math.cos(a) * v + Math.sin(a) * u, z]; return [[box(0.20, 8.8, 0.20), TIMBER, { p: at(0, 4.4), r, pat: 8 }], [box(0.09, 6.6, 0.09), TIMBER, { p: at(1.75, 5.2), r }], [box(0.07, 6.6, 0.07), TIMBER, { p: at(0.9, 5.2), r }], ...Array.from({ length: 10 }, (_, k) => [box(1.8, 0.07, 0.07), TIMBER, { p: at(0.9, 2 + k * 0.72), r }]), [box(1.62, 6.3, 0.03), IVORY, { p: at(0.92, 5.2, -0.06), r, pat: 10 }]]; })]),
  balloon: () => build([[lathe([[0.62, 2.6], [1.1, 3.6], [2.3, 5.4], [3.2, 7.2], [3.5, 8.8], [3.25, 10.4], [2.3, 11.7], [1.0, 12.4], [0, 12.55]], 32), (x, y, z) => (Math.floor((Math.atan2(z, x) + PI) / PI * 8 + 0.01) % 2 ? '#e6dac2' : '#a4553d'), { pat: 10 }], [box(1.0, 0.8, 1.0), '#6d4d30', { p: [0, 0.5, 0], pat: 8 }], ...[[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z]) => [cyl(0.018, 0.018, 1.9, 4), DARK, { p: [x * 1.1, 1.75, z * 1.1] }])]),
  // city
  towerA: () => build([[box(6, 18, 6), '#ffffff', { p: [0, 9, 0], pat: 1 }], [box(6.35, 0.35, 6.35), '#d8d2c6', { p: [0, 4.4, 0] }], [box(6.5, 0.5, 6.5), '#e6e0d4', { p: [0, 18.2, 0] }], [box(4.4, 2, 4.4), '#ffffff', { p: [0, 19.4, 0], pat: 1 }], [box(4.7, 0.3, 4.7), '#d8d2c6', { p: [0, 20.5, 0] }]]),
  towerB: () => build([[box(5.2, 23, 5.2), '#8b979e', { p: [0, 11.5, 0], pat: 12 }], [box(4.0, 2.6, 4.0), '#8b979e', { p: [0, 24.3, 0], pat: 12 }], [cyl(0.05, 0.11, 6, 6), IRON, { p: [0, 28.6, 0], pat: 5 }]]),
  towerC: () => build([[box(7, 11, 7), '#ffffff', { p: [0, 5.5, 0], pat: 1 }], [box(5.4, 8, 5.4), '#ffffff', { p: [0, 15, 0], pat: 1 }], [box(3.8, 6, 3.8), '#ffffff', { p: [0, 22, 0], pat: 1 }], [box(2.4, 2.6, 2.4), '#ffffff', { p: [0, 26.3, 0], pat: 1 }], ...[[7.3, 11], [5.7, 19], [4.1, 25]].map(([w, y]) => [box(w, 0.3, w), '#ded7ca', { p: [0, y, 0] }]), [lathe([[1.25, 0], [0.9, 1.2], [0.42, 2.6], [0.12, 4], [0.03, 7.4], [0, 7.4]], 8), BRASS, { p: [0, 27.5, 0], pat: 5 }]]),
  shop: () => build([[box(6, 5, 5), '#ffffff', { p: [0, 2.5, 0], pat: 1 }], [box(6.25, 0.35, 5.25), '#d8d2c6', { p: [0, 5.1, 0] }], [box(5.6, 0.10, 1.3), '#2f4238', { p: [0, 1.95, 3.0], r: [0.42, 0, 0] }]]),
  car: () => build([[loft([[-2.15, 0.62, 0.5, 0.10], [-2.05, 0.62, 0.82, 0.26], [-1.2, 0.66, 0.90, 0.36], [1.3, 0.68, 0.90, 0.38], [2.0, 0.68, 0.82, 0.30], [2.12, 0.68, 0.5, 0.10]], 12), '#ffffff', {}], [loft([[-1.0, 0.95, 0.60, 0.08], [-0.35, 1.12, 0.72, 0.36], [0.75, 1.12, 0.72, 0.36], [1.5, 0.98, 0.62, 0.08]], 12), GLASS, { pat: 5 }], ...[[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]].map(([x, z]) => [cyl(0.34, 0.34, 0.24, 12), '#1a1b1e', { p: [x, 0.34, z], r: [0, 0, PI / 2] }])]),
  // canyon
  mesa: () => build([[cliff(5, 3.9, 18, 3, 0.10, 30), '#b8704f', { p: [0, 9, 0], pat: 2 }]]),
  spire: () => build([[cliff(1.9, 1.15, 14, 21, 0.16, 16), '#b8704f', { p: [0, 7, 0], pat: 2 }], [rough(ico(1, 3), 0.35, 1.1, 4), '#c4835e', { p: [0.1, 14.9, 0], s: [1.75, 1.15, 1.6], pat: 2 }]]),
  cactus: () => { const rib = (r, h) => warp(cyl(r, r, h, 40, 6), (v) => { const a = Math.atan2(v.z, v.x), k = (1 + 0.10 * Math.cos(a * 13)) * (1 - 0.35 * Math.max(0, Math.abs(v.y / h) * 2 - 0.82) / 0.18); v.x *= k; v.z *= k; }), c = '#5b6b45'; return build([[rib(0.62, 7), c, { p: [0, 3.5, 0] }], ...[[1, 3.1, 1.6, 2.6], [-1, 2.5, 1.45, 2.0]].flatMap(([e, y, x, h]) => [[ring(0.7, 0.34, 8, 8, PI / 2), c, { p: [x * e - 0.7 * e, y + 0.7, 0], r: [0, 0, e > 0 ? -PI / 2 : PI], s: 1 }], [cyl(0.34, 0.34, x - 0.7, 8), c, { p: [(x - 0.7) * 0.5 * e, y, 0], r: [0, 0, PI / 2] }], [rib(0.35, h), c, { p: [x * e, y + 0.7 + h / 2, 0] }]])]); },
  rock: () => build([[rough(ico(1, 3), 0.42, 0.9, 2), '#ad6b4c', { p: [0, 0.4, 0], s: [1.7, 1.1, 1.3], pat: 2 }], [rough(ico(1, 2), 0.42, 0.9, 8), '#a5664a', { p: [1.5, 0.2, 0.6], s: 0.7, pat: 2 }]]),
  sage: () => build(leaves([[0, 0.45, 0, 0.9, 0.55], [0.7, 0.35, 0.3, 0.6, 0.4]], 110, 0.22, '#5c6048', '#b3b08c', { up: 1, seed: 8, long: 2.6 })),
  // sea
  ship: () => build([[loft([[-7.4, 2.3, 0.05, 0.5], [-6.2, 1.7, 0.75, 1.15], [-4, 1.3, 1.65, 1.6], [0, 1.15, 2.05, 1.7], [4, 1.35, 1.85, 1.65], [6, 1.9, 1.4, 1.35], [6.6, 2.3, 1.15, 0.9]], 14), (x, y) => (y > 1.9 && y < 2.35 ? '#d9cdb4' : '#37291f'), { pat: 8 }], [box(2.7, 0.14, 10.4), '#8c6d49', { p: [0, 2.55, 0], pat: 8 }], [cyl(0.05, 0.12, 5, 6), TIMBER, { p: [0, 3.7, -8.4], r: [1.15, 0, 0] }],
    ...[[0, 15.4, 0.4], [0, 13.4, -3.9], [0, 11.6, 4.5]].flatMap(([x, h, z]) => [[cyl(0.07, 0.17, h, 7), TIMBER, { p: [x, h / 2 + 2, z], pat: 8 }], ...[[0.33, 5.4, 0.30], [0.62, 4.4, 0.24], [0.86, 3.2, 0.18]].flatMap(([y, w, k]) => [[sail(w * h / 15, h * k, 0.7), IVORY, { p: [x, h * y + 2, z - 0.15], r: [0, PI, 0], pat: 10 }], [cyl(0.05, 0.05, w * h / 14, 5), TIMBER, { p: [x, h * (y + k / 2) + 2, z], r: [0, 0, PI / 2] }]])])]),
  light: () => build([[rough(ico(1, 3), 0.4, 1.2, 6), '#7f7668', { p: [0, -0.2, 0], s: [5.2, 2.2, 5], pat: 2 }], [lathe([[1.95, 1], [1.6, 5], [1.32, 10], [1.15, 14.4], [1.6, 14.7], [1.6, 15]], 24), (x, y) => (y > 6.8 && y < 10.2 ? '#7d3b30' : '#e9e4d8'), { pat: 0 }], [cyl(0.72, 0.72, 1.7, 14), '#ffe2a8', { p: [0, 15.9, 0], pat: 6 }], ...Array.from({ length: 8 }, (_, i) => [cyl(0.05, 0.05, 1.9, 4), DARK, { p: [Math.cos(i * PI / 4) * 0.85, 15.9, Math.sin(i * PI / 4) * 0.85] }]), [lathe([[1.1, 16.8], [0.8, 17.6], [0.2, 18.2], [0.04, 19.3], [0, 19.3]], 16), DARK, { pat: 5 }]]),
  isle: () => build([[rough(ico(1, 4), 0.55, 1.5, 3), '#958a76', { p: [0, 0, 0], s: [6, 3.4, 5], pat: 2 }], ...leaves([[0, 3.0, 0, 3.0, 1.0, 2.4], [2.4, 2.2, 0.8, 1.6, 0.8], [-2.3, 2.3, -0.4, 1.8, 0.8]], 300, 0.42, '#36452a', '#8a8f55', { seed: 3 }), ...leaves([[0.7, 5.6, 0, 0.55, 2.6], [-1.0, 5.0, 0.6, 0.45, 2.1]], 150, 0.4, '#1f2c1d', '#55633a', { up: 1, long: 3, seed: 9 })]),
  spout: () => build([[warp(lathe([[2.3, 0], [1.25, 0.8], [1.05, 3], [1.25, 7], [1.6, 11], [2.1, 15], [2.9, 19], [4.4, 22.5], [7, 25]], 26), (v) => { const y = v.y; v.x += Math.sin(y * 0.36) * 0.5 * Math.min(1, y * 0.3); v.z += Math.cos(y * 0.3) * 0.4; }), '#dfe6e8', { pat: 11 }]]),
  whale: () => build([[loft([[-6.4, -0.2, 0.25, 0.2], [-6.0, -0.15, 1.1, 0.75], [-4.6, 0, 1.75, 1.45], [-2.2, 0.1, 2.05, 1.95], [0.5, 0.1, 1.9, 1.85], [3.2, 0.15, 1.2, 1.25], [5.6, 0.25, 0.55, 0.65], [7.4, 0.35, 0.24, 0.3], [8.0, 0.35, 0.1, 0.12]], 18), (x, y, z, i, nx, ny) => (ny < -0.45 && z < 2 ? '#c4cac8' : '#2f3d49'), { pat: 0 }], ...[-1, 1].flatMap((e) => [[ball(1, 12, 6), '#2b3844', { p: [1.45 * e, 0.42, 8.5], s: [1.75, 0.14, 0.72], r: [0, 0.55 * e, 0.10 * e] }], [ball(1, 12, 6), '#3b4a56', { p: [3.1 * e, -0.8, -2.6], s: [2.1, 0.14, 0.55], r: [0.1, -0.65 * e, -0.30 * e] }]]), [cone(0.5, 0.8, 8), '#2b3844', { p: [0, 1.9, 2.6], r: [0.7, 0, 0], s: [0.4, 1, 1.2] }]]),
  buoy: () => build([[lathe([[1.0, 0], [1.05, 0.5], [0.5, 0.8], [0.26, 1.9], [0, 1.9]], 14), '#7d3b30', {}], [ball(0.2, 8, 6), '#ffd9a0', { p: [0, 2.15, 0], pat: 6 }]]),
  // mountains
  pine: () => build([[cyl(0.14, 0.42, 11, 7), '#43342a', { p: [0, 5.5, 0], pat: 8 }], ...leaves([0, 1, 2, 3, 4, 5, 6].map((i) => [0, 2.3 + i * 1.5, 0, 2.75 - i * 0.36, 0.95 - i * 0.05]), 640, 0.62, '#14221c', '#4b6552', { up: 0, seed: 13, long: 3.2, cap: '#e4eaf1', core: 0.72 }), ...leaves([[0, 12.6, 0, 0.35, 1.2]], 40, 0.45, '#14221c', '#4b6552', { up: 1, long: 3, cap: '#e4eaf1' })]),
  crystal: () => build([[rough(cyl(0.12, 1.75, 15.5, 11, 12), 0.42, 0.8, 5), '#bcd3e0', { p: [0, 7.5, 0], pat: 4 }], [rough(cyl(0.08, 0.95, 7.5, 9, 7), 0.42, 0.9, 12), '#bcd3e0', { p: [1.6, 3.4, 0.4], r: [0, 0, -0.14], pat: 4 }], [rough(cyl(0.08, 0.9, 6, 9, 7), 0.42, 0.9, 17), '#bcd3e0', { p: [-1.5, 2.7, 0.2], r: [0, 0, 0.16], pat: 4 }]]),
  srock: () => build([[rough(ico(1, 4), 0.5, 1.1, 5), (x, y, z, i, nx, ny) => (ny > 0.35 ? '#eef2f6' : '#646a73'), { p: [0, 0.3, 0], s: [1.8, 1.3, 1.5], pat: 13 }]]),
  cabin: () => build([[box(6, 3, 5.4), TIMBER, { p: [0, 1.5, 0], pat: 8 }], [gable(6, 2.2, 5.4), TIMBER, { p: [0, 3, 0], pat: 8 }], ...[-1, 1].map((e) => [box(4.4, 0.42, 7), '#edf1f5', { p: [1.95 * e, 4.35, 0], r: [0, 0, -0.63 * e], pat: 13 }]), [box(0.9, 0.9, 0.1), '#ffca82', { p: [1.5, 1.7, 2.72], pat: 6 }], [box(0.9, 0.9, 0.1), '#ffca82', { p: [-1.5, 1.7, 2.72], pat: 6 }], [box(0.7, 1.6, 0.7), '#6d6a66', { p: [1.6, 5.4, -1], pat: 9 }]]),
  gondola: () => build([[loft([[-1.5, -3.8, 1.2, 0.9], [-1.3, -3.8, 1.65, 1.35], [1.3, -3.8, 1.65, 1.35], [1.5, -3.8, 1.2, 0.9]], 16), '#7e2c27', {}], [box(3.26, 0.95, 2.4), GLASS, { p: [0, -3.55, 0], pat: 5 }], [box(2.2, 0.9, 3.04), GLASS, { p: [0, -3.55, 0], pat: 5 }], [cyl(0.07, 0.07, 2.6, 6), DARK, { p: [0, -1.25, 0] }], [box(0.9, 0.16, 0.3), DARK, { p: [0, 0, 0] }]]),
  cable: () => build([[cyl(0.045, 0.045, 90, 5), DARK, { r: [0, 0, PI / 2] }]]),
  puff: () => { const g = new T.PlaneGeometry(1, 1); return g; },
  peak: () => build([[warp(cyl(0.3, 30, 44, 56, 26), (v) => { const y = v.y / 44 + 0.5, a = Math.atan2(v.z, v.x), n = n3d(v.x * 0.10 + 4, v.y * 0.06, v.z * 0.10), rg = 1 - Math.abs(n3d(Math.cos(a) * 3.2, y * 2, Math.sin(a) * 3.2) * 2 - 1); const k = 0.72 + 0.5 * rg + 0.25 * (n - 0.5); v.x *= k; v.z *= k; v.y += (n - 0.5) * 9 * (1 - y * 0.6); }), (x, y, z, i, nx, ny) => (ny > 0.50 || y > 13 && ny > 0.36 ? '#edf1f6' : '#6c7480'), { p: [0, 17, 0] }]]),
  // the collector's things
  rim: () => build([[ring(1, 0.075, 10, 64), '#ded3bd', { pat: 0 }], [ring(0.955, 0.020, 6, 64), '#ffdca6', { p: [0, 0, 0.05], pat: 6 }]]),
  iron: () => build([[ball(1, 28, 20), '#666c75', { pat: 5 }], [ring(1.0, 0.03, 6, 40), BRASS, { r: [PI / 2, 0, 0], pat: 5 }]]),
  tumble: () => { const R = seeded(31), a = [[rough(ico(1, 2), 0.3, 2), '#4f3a22', { s: 0.62 }]]; for (let i = 0; i < 64; i++) a.push([ring(0.62 + R() * 0.38, 0.020, 3, 9, 2 + R() * 3), R() < 0.5 ? '#a98550' : '#86663a', { r: [R() * 6, R() * 6, R() * 6], p: [(R() - 0.5) * 0.16, (R() - 0.5) * 0.16, (R() - 0.5) * 0.16] }]); return build(a); },
  boulder: () => build([[rough(ico(1, 4), 0.22, 1.6, 3), '#e6ecf2', { pat: 13 }]]),
  cage: () => build([[lathe([[0, 0], [3.5, 0], [3.7, 0.15], [3.7, 0.4], [3.45, 0.55], [0, 0.55]], 36), BRASS, { pat: 5 }], ...Array.from({ length: 24 }, (_, i) => [cyl(0.055, 0.055, 6, 5), BRASS, { p: [Math.cos(i * PI / 12) * 3.35, 3.5, Math.sin(i * PI / 12) * 3.35], pat: 5 }]), ...[6.5, 4.4, 2.2].map((y) => [ring(3.35, 0.075, 6, 40), BRASS, { p: [0, y, 0], r: [PI / 2, 0, 0], pat: 5 }]), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [ring(3.35, 0.05, 5, 22, PI), BRASS, { p: [0, 6.5, 0], r: [0, i * PI / 8, 0], pat: 5 }]), [lathe([[0.5, 9.7], [0.3, 10.1], [0.12, 10.4], [0, 10.4]], 14), BRASS, { pat: 5 }], [ring(0.42, 0.07, 6, 18), BRASS, { p: [0, 10.8, 0], pat: 5 }],
    ...Array.from({ length: 11 }, (_, i) => [loft([[-0.42, 0.06, 0.02, 0.02], [-0.26, 0.05, 0.11, 0.11], [0, 0, 0.16, 0.15], [0.3, -0.02, 0.05, 0.04], [0.55, -0.03, 0.06, 0.01]], 7), i % 3 ? '#efe4cd' : '#6a7383', { p: [Math.cos(i * 2.4) * (0.6 + (i % 4) * 0.6), 0.9 + (i % 5) * 1.05, Math.sin(i * 2.4) * (0.6 + (i % 4) * 0.6)], r: [0, i * 1.9, 0], s: 1.7 }])]),
  lamp: () => build([[lathe([[0.35, 12.6], [1.0, 13.6], [2.2, 15.4], [3.1, 17.4], [3.35, 19], [3.0, 20.6], [1.9, 21.9], [0.7, 22.5], [0, 22.6]], 32), '#2b2e35', { pat: 5 }], ...[0, 1, 2, 3, 4, 5].map((i) => [cyl(0.02, 0.02, 2.2, 4), DARK, { p: [Math.cos(i * PI / 3) * 0.25, 11.8, Math.sin(i * PI / 3) * 0.25] }]), [ring(0.42, 0.06, 6, 20), BRASS, { p: [0, 12.7, 0], r: [PI / 2, 0, 0], pat: 5 }]]),
  post: () => build([[box(0.62, 1, 0.62), '#3b4047', { p: [0, 0.5, 0] }]]),
  beam: () => build([[box(1, 0.75, 0.75), '#3b4047', {}]]),
  rope: () => build([[cyl(0.06, 0.06, 1, 6), DARK, { p: [0, -0.5, 0] }]]),
  hoop: () => build([[ring(1, 0.026, 8, 72), BRASS, { pat: 5 }], [ring(0.968, 0.010, 5, 72), '#ffe0ae', { pat: 6 }]]),
  bigTree: () => { const B = [[0, 44, 0, 17, 12], [15, 38, 3, 12, 8], [-15, 39, 2, 12, 8], [7, 52, -4, 11, 8], [-8, 51, 3, 11, 8], [0, 36, 10, 11, 7], [22, 32, 0, 7, 5], [-22, 33, 0, 7, 5]]; return build([[rough(cyl(2.6, 6, 36, 18, 14), 0.4, 0.25), BARK, { p: [0, 17, 0], pat: 8 }], ...[[-1, 0.8, 30], [1, 0.8, 29], [-1, 0.35, 34], [1, 0.4, 35]].map(([e, a, y]) => [cyl(0.5, 1.6, 20, 9), BARK, { p: [e * Math.sin(a) * 8, y + 4, 0], r: [0, 0, -e * a], pat: 8 }]), ...leaves(B, 3000, 1.5, '#39461f', '#a39c4c', { seed: 17 })]); },
};
const TOWN = ['#ddd5c6', '#cbc2b3', '#bba794', '#a7acb1', '#d6cab6', '#a98573', '#e6e1d8'], CARS = ['#dcdad4', '#25282d', '#6d7379', '#a98434', '#2f3b4b', '#4e2320'];
const CAPS = { rim: 24, tree: 150, poplar: 130, pine: 170, bush: 130, sage: 130, cable: 12, towerA: 120, shop: 110, puff: 130 };

/* ---------------------------------------------------------------- scenery */
export class World {
  constructor(scene, flock) {
    this.scene = scene; this.flock = flock; this.pools = {}; this.things = []; this.decor = []; this.plan = []; this.land = 0; this.labels = [];
    // ground: one sheet that slides along under you
    const g = new T.PlaneGeometry(420, 330, 110, 84); g.rotateX(-PI / 2);
    this.gu = { uHill: { value: 0 } };
    const gm = bend(new T.MeshLambertMaterial({ color: '#fff' }), (s) => {
      Object.assign(s.uniforms, this.gu);
      s.vertexShader = s.vertexShader.replace('void main() {', `varying vec2 vG; uniform float uHill;
        float hh(vec2 p){float a=smoothstep(22.,58.,abs(p.x));return a*uHill*(.55+.45*sin(p.x*.071+sin(p.y*.019)*2.)*cos(p.y*.033+p.x*.02));}
        void main() {`)
        .replace('#include <beginnormal_vertex>', `vec2 gp=(modelMatrix*vec4(position,1.)).xz; float hy=hh(gp);
          vec3 objectNormal=normalize(vec3(hy-hh(gp+vec2(1.5,0.)),1.5,hy-hh(gp+vec2(0.,1.5))));`)
        .replace('#include <begin_vertex>', `vec3 transformed=vec3(position); transformed.y+=hy; vG=gp;`);
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec2 vG; float gW=0.; vec2 gB=vec2(0.);
        vec2 F(vec2 p){return texture2D(uBump,p).rg*2.-1.;} vec2 S(vec2 p){return texture2D(uBump,p).ba*2.-1.;}
        vec4 N(vec2 p){return texture2D(uNoise,p);}
        void main() {`).replace('#include <color_fragment>', `
        vec2 p=vG; vec3 c; float far=length(vHz); float big=N(p*.0052).r, mid=N(p*.019+.3).g, fine=N(p*.085).b, gr=N(p*.31).a;
        if(uTheme<.5){ // olive grass, wheat, vines and ploughed earth
          float k=smoothstep(.34,.70,big*.6+mid*.4); c=mix(vec3(.115,.135,.035),vec3(.36,.29,.11),k);
          vec2 r=mat2(.93,-.37,.37,.93)*p; vec2 id=floor(r/vec2(44.,58.)); float t=N((id+.5)/64.).a, out1=smoothstep(19.,27.,abs(p.x));
          vec3 f=t<.30?vec3(.44,.33,.12):t<.55?mix(vec3(.10,.12,.035),vec3(.24,.19,.09),smoothstep(-.3,.5,sin(r.x*1.9))):t<.72?mix(vec3(.17,.105,.06),vec3(.25,.16,.09),.5+.5*sin(r.y*1.5)):c; c=mix(c,f*(.8+.4*mid),out1*.9);
          c*=.62+.56*fine+.16*gr; float x=p.x-5.*sin(p.y*.02)-2.*sin(p.y*.047), rut=min(abs(x-.85),abs(x+.85)); c=mix(c,vec3(.44,.35,.22)*(.72+.5*fine),smoothstep(.62,.30,rut+.35*(fine-.5))*.85);
          c=mix(c,vec3(.52,.07,.03),step(.93,N(p*.23+.4).a)*smoothstep(.50,.62,mid)*(1.-smoothstep(30.,80.,far))); gB=F(p*.085)*.42+F(p*.24)*.22;
        }else if(uTheme<1.5){ // asphalt and paving
          float road=smoothstep(7.2,7.0,abs(p.x)),cr=smoothstep(4.6,4.4,abs(mod(p.y,64.)-32.)); road=max(road,cr);
          vec2 t=abs(fract(p*vec2(.5,.33))-.5); float jn=1.-.22*smoothstep(.47,.5,max(t.x,t.y))*(1.-smoothstep(25.,70.,far)); vec3 pave=vec3(.40,.365,.32)*(.78+.32*mid+.14*fine)*jn;
          vec3 tar=vec3(.062,.066,.074)*(.75+.5*mid+.4*fine); c=mix(pave,tar,road); float kerb=smoothstep(.22,.12,abs(abs(p.x)-7.25))*(1.-cr); c=mix(c,vec3(.5,.47,.42),kerb);
          float wear=.45+.55*fine; float dash=smoothstep(.15,.10,abs(p.x))*step(.5,fract(p.y*.14))*(1.-cr); float zeb=step(4.9,abs(mod(p.y,64.)-32.))*step(abs(mod(p.y,64.)-32.),7.2)*step(abs(p.x),6.4)*step(.5,fract(p.x*.62)); c=mix(c,vec3(.62,.60,.55),max(dash,zeb)*wear*.85); gW=road*.10;
        }else if(uTheme<2.5){ // sand, ripples and a river
          c=mix(vec3(.40,.205,.105),vec3(.58,.345,.19),smoothstep(.3,.75,big*.55+mid*.45)); float rp=sin(p.y*1.6+mid*16.+p.x*.5); c*=.80+.09*rp+.30*fine; gB=vec2(.10,.32)*cos(p.y*1.6+mid*16.+p.x*.5)*(1.-smoothstep(30.,90.,far))+F(p*.085)*.35;
          float rx=p.x-9.*sin(p.y*.022)-4.*sin(p.y*.051), w=abs(rx)+(mid-.5)*2.2; c=mix(c,vec3(.17,.19,.075)*(.6+.8*fine),smoothstep(6.6,5.0,w)); gW=smoothstep(3.9,3.6,w); c=mix(c,vec3(.030,.085,.080),gW); gB=mix(gB,F(p*.05+vec2(0.,-uTime*.10))*.16,gW);
        }else if(uTheme<3.5){ // open water
          float a=N(p*.030+vec2(uTime*.010,uTime*.022)).b,b=N(p*.052-vec2(uTime*.016,-uTime*.014)).b,d=N(p*.0085+uTime*.002).r; c=mix(vec3(.006,.045,.066),vec3(.020,.125,.145),d*.7+a*.3); gB=(F(p*.030+vec2(uTime*.010,uTime*.022))*.34+F(p*.052-vec2(uTime*.016,-uTime*.014))*.24+S(p*.0085+uTime*.002)*.22+F(p*.15+uTime*.03)*.12)*mix(1.,.45,smoothstep(30.,150.,far)); gW=1.;
          float cap=smoothstep(.74,.84,a*.6+b*.45)*smoothstep(.45,.65,N(p*.013).g); c=mix(c,vec3(.72,.78,.78),cap*.75); gW-=cap*.6;
        }else if(uTheme<4.5){ // wind-carved snow
          float ws=N(vec2(p.x*.018+p.y*.010,p.y*.052)).b; c=mix(vec3(.62,.70,.82),vec3(.88,.90,.93),smoothstep(.2,.8,mid*.5+ws*.5)); c+=step(.965,N(p*.47).a)*.35*(1.-smoothstep(12.,45.,far)); gB=F(vec2(p.x*.018+p.y*.010,p.y*.052))*vec2(.12,.42)+S(p*.012)*.5+F(p*.16)*.08; c=mix(c,vec3(.27,.28,.31),smoothstep(.66,.74,N(p*.024+.6).r)*smoothstep(24.,36.,abs(p.x)));
        }else{ // cloud tops
          float a=N(p*.0065+vec2(uTime*.0012,0.)).r,b=N(p*.019-vec2(0.,uTime*.003)).r; c=mix(vec3(.80,.66,.68),vec3(1.,.92,.87),smoothstep(.15,.65,a*.65+b*.35)); gB=S(p*.0065+vec2(uTime*.0012,0.))*.50+S(p*.014-vec2(0.,uTime*.003))*.22;
        }
        if(uTheme<4.5&&(uTheme<.5||uTheme>1.5)) c*=mix(.68,1.,smoothstep(.38,.56,N(p*.0029+vec2(uTime*.0016,0.)).g));
        diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal-(viewMatrix*vec4(gB.x,0.,gB.y,0.)).xyz);`)
      .replace('/*add*/', `{ vec3 V=normalize(vHz),Nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
        if(gW>0.){ Nw=normalize(mix(vec3(0.,1.,0.),Nw,.75)); float fr=.03+.97*pow(1.-max(dot(-V,Nw),0.),5.); vec3 R=reflect(V,Nw); R.y=abs(R.y); float sp=pow(max(dot(R,uSun),0.),110.); outgoingLight=mix(outgoingLight,around(R),gW*min(.85,fr)); outgoingLight+=uGlow*sp*1.1*gW; }
        if(uTheme>4.5){ float tr=pow(max(dot(V,uSun),0.),3.); outgoingLight+=diffuseColor.rgb*(uGlow*tr*.5+.10); } }`);
    });
    this.ground = new T.Mesh(g, gm); this.ground.receiveShadow = true; this.ground.frustumCulled = false; scene.add(this.ground);
    // sky, high cloud and three far ridgelines
    this.su = { uRidge: { value: new T.Vector3() }, uRc: { value: new T.Color() }, uCov: { value: 0.6 } };
    this.sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: share(this.su),
      vertexShader: 'varying vec3 v; void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${AIR} varying vec3 v; uniform vec3 uRidge,uRc; uniform float uCov;
        float N(float a,float b){return texture2D(uNoise,vec2(a,b)).r;}
        float line(float az,float i){ // the shape of the skyline
          float s=N(az*.30+i*.37,.11+i*.29);
          if(uTheme<.5) return s*.75+N(az*1.3,.3+i*.2)*.12;
          if(uTheme<1.5){ float q=floor(az*(34.+i*16.)); float r=texture2D(uNoise,vec2((q+.5)/256.*7.,.13+i*.21)).a; return .30+.40*r*smoothstep(.1,.8,s+.2); }
          if(uTheme<2.5){ float m=N(az*.42+i*.31,.6+i*.17); return .28+.52*smoothstep(.50,.545,m)+.20*smoothstep(.62,.65,m)+.05*s; }
          if(uTheme<3.5) return smoothstep(.55,.85,s)*.9-.05;
          if(uTheme<4.5){ float a=N(az*.55+i*.4,.2+i*.23),b=N(az*1.9+i,.7+i*.1); return .15+.75*(1.-abs(a*2.-1.))*(.6+.5*s)+.16*(1.-abs(b*2.-1.)); }
          return .3+.6*s+.18*N(az*2.4,.4+i*.2);
        }
        void main(){ vec3 d=normalize(v); float h=max(d.y+.08,0.),g=max(dot(d,uSun),0.); vec3 hz=airCol(d),k=mix(hz,uTop,pow(clamp(h*1.25,0.,1.),.70));
          if(d.y>-.02){ vec2 p=d.xz/(d.y+.17)*.115+vec2(uTime*.0009,-uLead*.00003); float n=texture2D(uNoise,p).r*.64+texture2D(uNoise,p*3.1+.2).r*.36, m=texture2D(uNoise,p+uSun.xz*.035).r*.64+texture2D(uNoise,p*3.1+.2+uSun.xz*.05).r*.36;
            float a=smoothstep(uCov,uCov+.26,n)*smoothstep(-.02,.20,d.y); vec3 cc=mix(mix(uTop,uHor,.62)*.92,mix(vec3(1.),uGlow,.35)*1.12,clamp(.58+(n-m)*3.2+pow(g,6.)*.4,0.,1.)); k=mix(k,cc,a*.86); }
          k+=uGlow*(smoothstep(.99955,.99985,g)*3.+pow(g,900.)*.9+pow(g,60.)*.16);
          float az=atan(d.x,-d.z), fw=fwidth(d.y)*1.1;
          for(float i=2.;i>-.5;i-=1.){ float R=i<.5?uRidge.x:i<1.5?uRidge.y:uRidge.z; if(R<=0.) continue; float x=line(az*(1.+i*.13)+uLead*.00005*(3.-i),i), H=-.125+R*x; float a=smoothstep(-fw,fw,H-d.y); if(a<=0.) continue;
            vec3 rc=uRc; if(uTheme>3.5&&uTheme<4.5){ float sn=smoothstep(.35,.75,N(az*2.1+i,d.y*2.+.5))*smoothstep(.0,.10,d.y+.10); rc=mix(uRc*.8,vec3(.86,.89,.94),sn); } else if(uTheme>4.5) rc=mix(uRc,uHor*1.05,smoothstep(-.08,.05,d.y-H+.05));
            float up=clamp((d.y+.125)/(H+.125+1e-4),0.,1.); k=mix(k,mix(rc,hz,mix(.98,.44+.17*i,pow(up,.8))),a); }
          k=mix(k,mix(uHor,vec3(1.),.45),uMist); gl_FragColor=vec4(k,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; scene.add(this.sky);
  }
  pool(k) { return (this.pools[k] ??= k === 'puff' ? Object.assign(new Pool(this.scene, PROPS.puff(), CAPS.puff, false, cloudMat)) : new Pool(this.scene, PROPS[k](), CAPS[k] || 80)); }
  prop(k, x, y, s, o) { return this.pool(k).add(x, y, s, o); }
  height(x, s) { const L = LANDS[this.land], z = -s, a = sm(22, 58, Math.abs(x)); return a * L.hill * (0.55 + 0.45 * Math.sin(x * 0.071 + Math.sin(z * 0.019) * 2) * Math.cos(z * 0.033 + x * 0.02)); }

  setLand(i, lap = 0) {
    this.land = i; const L = LANDS[i], H = i < 5 ? HOURS[lap % 4] : null, mix = (k) => { const c = new T.Color(L[k]); if (H) c.lerp(new T.Color(H[k]), H.k); return c; }; U.theme.value = i; this.gu.uHill.value = L.hill;
    U.top.value.copy(mix('top')); U.hor.value.copy(mix('hor')); U.glow.value.copy(mix('glow')); U.gnd.value.set(L.gnd); U.haze.value = L.haze || 0.0064; this.su.uRidge.value.set(...L.ridge); this.su.uRc.value.set(L.rc); this.su.uCov.value = L.cloud;
    if (this.hemi) { this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.gnd); this.sun.color.copy(mix('sun')); }
    const w = rgb(L.wild), k = i === 4 ? 1.1 : 1.5; this.flock.wildC = w.map((v) => v * k);
  }
  clear() { for (const t of this.things) t.drop?.(); this.things.length = 0; for (const d of this.decor) d.pool.drop(d); this.decor.length = 0; this.plan.length = 0; for (const l of this.labels) l.kill(); this.labels.length = 0; this.flock.hawks.length = 0; }
  mist(k) { U.mist.value = k; }
  get white() { return U.mist.value; }

  update(dt, lead, G) {
    this.ground.position.z = -Math.round((lead.s + 118) / 4) * 4;
    U.lead.value = lead.s;
    while (this.plan.length && this.plan[0].s < lead.s + 215) this.plan.shift().f(this);
    for (let i = this.things.length - 1; i >= 0; i--) { const t = this.things[i]; t.update?.(dt, G); if (t.dead || t.s < lead.s - 34) { t.drop?.(); this.things.splice(i, 1); } }
    for (let i = this.decor.length - 1; i >= 0; i--) { const d = this.decor[i]; if (d.s < lead.s - 42) { d.pool.drop(d); this.decor.splice(i, 1); } }
    if (this.decorOn) while (this.decorS < Math.min(lead.s + 225, this.decorEnd)) { this.scatter(this.decorS); this.decorS += 7; }
    this.flockWild(lead.s);
  }
  flockWild(s) { const w = this.flock.wild; for (let i = w.length - 1; i >= 0; i--) if (w[i].s < s - 24) { w[i] = w[w.length - 1]; w.pop(); } }
  deco(k, x, s, o = {}) { const h = this.prop(k, x, (o.y ?? 0) + this.height(x, s), s, o); if (h) this.decor.push(h); }

  scatter(s) {
    const r = Math.random, L = this.land, side = () => (r() < 0.5 ? -1 : 1);
    if (L < 5 && r() < 0.14) this.deco('puff', side() * (46 + r() * 100), s, { y: 44 + r() * 26, k: 5 + r() * 5 });
    for (const e of [-1, 1]) {
      const x = e * (25 + r() * 14), x2 = e * (42 + r() * 66), k = 0.8 + r() * 0.5, ry = r() * 6.3;
      if (L === 0) {
        const grove = Math.sin(s * 0.021 + e) > -0.2;
        if (grove && r() < 0.62) this.deco('tree', x, s, { k: k * 1.1, ry }); else if (r() < 0.34) this.deco('poplar', x, s, { k: k * 0.95, ry }); if (r() < 0.5) this.deco('tree', x2, s, { k: k * 1.2, ry }); if (r() < 0.42) this.deco('poplar', x2 * 1.05, s, { k, ry });
        if (r() < 0.05) this.deco('house', x2 * 0.8, s, { k: 1.25, ry: e * -0.7 }); if (r() < 0.022) this.deco('balloon', x2, s, { y: 16 + r() * 16, k: 1.5, ry });
        if (r() < 0.45) this.deco('bush', e * (8 + r() * 22), s, { k: 0.6 + r() * 0.6, ry }); if (r() < 0.10) this.deco('bale', e * (10 + r() * 24), s, { ry, k: 1 });
      } else if (L === 1) {
        const t = TOWN[(r() * 7) | 0], q = Math.round(s / 7) % 9; if (q === 4 || q === 5) continue;
        if (r() < 0.85) this.deco(['towerA', 'towerB', 'towerC'][(r() * 3) | 0], e * (28 + r() * 3), s, { tint: t, ky: 0.7 + r() * 0.9 }); this.deco(r() < 0.6 ? 'towerA' : 'towerC', x2, s, { tint: TOWN[(r() * 7) | 0], ky: 0.9 + r() * 1.5, kx: 1.3 });
        if (r() < 0.35) this.deco('shop', e * 15, s, { tint: t, ry: -e * PI / 2, ky: 0.36 + r() * 0.1 }); if (r() < 0.42) this.deco('car', e * 3.4, s, { tint: CARS[(r() * 6) | 0], ry: e > 0 ? 0 : PI });
        if (r() < 0.55) this.deco('tree', e * 10.2, s, { k: 0.30 + r() * 0.08, ry });
      } else if (L === 2) {
        if (r() < 0.45) this.deco('mesa', e * (31 + r() * 10), s, { k, ry, ky: 0.8 + r() * 0.8 }); if (r() < 0.42) this.deco('mesa', x2 * 1.05, s, { k: k * 1.9, ry }); if (r() < 0.12) this.deco('spire', x, s, { k: 1.2, ry });
        if (r() < 0.22) this.deco('cactus', e * (12 + r() * 14), s, { k: 0.34 + r() * 0.14, ry }); if (r() < 0.4) this.deco('rock', e * r() * 26, s, { k: 0.4 + r() * 0.8, ry }); if (r() < 0.75) this.deco('sage', e * (7 + r() * 24), s, { k: 0.7 + r() * 0.8, ry });
      } else if (L === 3) {
        if (r() < 0.11) this.deco('isle', x2 * 0.85, s, { k: 1 + r() * 1.3, ry }); if (r() < 0.05) this.deco('ship', x * 1.4, s, { ry: r() * 6 }); if (r() < 0.025) this.deco('light', x * 1.4, s, { k: 1.2 });
        if (r() < 0.05) this.deco('buoy', e * r() * 19, s, { k: 0.8 }); if (r() < 0.06) this.deco('isle', x2 * 1.35, s, { k: 3, ry });
      } else if (L === 4) {
        const wood = Math.sin(s * 0.017 + e * 1.4) > -0.35; if (wood) { this.deco('pine', x, s, { k: k * 1.05, ry }); this.deco('pine', x2, s, { k: k * 1.35, ry }); if (r() < 0.6) this.deco('pine', x2 * 0.72, s, { k: k * 1.2, ry }); } if (r() < 0.07) this.deco('peak', e * (112 + r() * 34), s, { k: 0.9 + r() * 0.8, ry });
        if (r() < 0.025) this.deco('cabin', e * 33, s, { k: 1.2, ry: -e * 0.8 }); if (r() < 0.14) this.deco('srock', e * (9 + r() * 22), s, { k: 0.5 + r() * 0.9, ry }); if (r() < 0.05) this.deco('crystal', x * 1.2, s, { k });
      } else {
        if (r() < 0.40) this.deco('puff', e * (30 + r() * 80), s, { y: 1 + r() * 7, k: 5 + r() * 7 }); if (r() < 0.30) this.deco('puff', e * r() * 30, s, { y: -2.6 + r() * 1.2, k: 4 + r() * 3, ky: 0.8 });
      }
    }
  }
  // a wall of cloud that hides the change of land
  bank(s) { for (let i = 0; i < 20; i++) { const h = this.prop('puff', (i % 5 - 2) * 19 + Math.random() * 8, 4 + ((i / 5) | 0) * 9 + Math.random() * 4, s + Math.random() * 14, { k: 7 + Math.random() * 3 }); if (h) this.decor.push(h); } }

  label(text, size, color) { const l = new Label(this.scene, text, size, color); this.labels.push(l); return l; }
}

class Label {
  constructor(scene, text, size, color) {
    this.cv = document.createElement('canvas'); this.cv.width = 512; this.cv.height = 256; this.tex = new T.CanvasTexture(this.cv); this.tex.colorSpace = T.SRGBColorSpace;
    this.mat = bend(new T.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, toneMapped: false })); this.mat.onBeforeCompile = (s) => { s.uniforms.uCurve = U.curve; s.vertexShader = 'uniform float uCurve;\n' + s.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'mvPosition.y -= uCurve*mvPosition.z*mvPosition.z; gl_Position = projectionMatrix * mvPosition;'); };
    this.sp = new T.Sprite(this.mat); this.size = size; this.sp.scale.set(size * 2, size, 1); this.sp.renderOrder = 20; scene.add(this.sp); this.scene = scene; this.set(text, color);
  }
  set(text, color = '#ffffff') {
    if (this.k === text + color) return; this.k = text + color; const c = this.cv.getContext('2d'); c.clearRect(0, 0, 512, 256); c.font = "500 168px Jost, 'Century Gothic', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = 'rgba(18,20,28,.85)'; c.shadowBlur = 34; c.fillStyle = color; for (let i = 0; i < 3; i++) c.fillText(text, 256, 138); this.tex.needsUpdate = true;
  }
  at(x, y, s, k = 1) { this.sp.position.set(x, y, -s); this.sp.scale.set(this.size * 2 * k, this.size * k, 1); }
  kill() { this.scene.remove(this.sp); this.tex.dispose(); this.mat.dispose(); this.dead = true; }
}

/* ------------------------------------------------------ things that matter */
const kill = (...h) => { for (const a of h) if (a) a.pool.drop(a); };
export function pole(w, k, x, s, r, top, o = {}) { // anything you can fly around
  const h = w.prop(k, x, 0, s, o); w.things.push({ kind: 'pole', s, x, dodge: r, top, zr: r, hit: (bx, by, bs) => by < top && (bx - x) ** 2 + (bs - s) ** 2 < r * r, drop: () => kill(h) });
}
const WALLS = [['#5a6a34', 3], ['#cbbda5', 1], ['#b8704f', 2], ['#ddd6c6', 2], ['#b4ccda', 4], ['#cdbd9f', 9]];   // clipped hedge, street front, red rock, chalk, ice
export function wall(w, s, holes, o = {}) {
  const W = o.w || 84, H = o.h || 25, sh = new T.Shape(); sh.moveTo(-W / 2, -3); sh.lineTo(W / 2, -3); sh.lineTo(W / 2, H);
  const st = w.land; // each land finishes the top its own way
  if (st === 1) { for (let i = 9; i >= 0; i--) { const x = -W / 2 + i * W / 10, y = H + ((i * 7) % 4) * 1.5; sh.lineTo(x + W / 10, y); sh.lineTo(x, y); } } else if (st === 0) { for (let i = 6; i >= 0; i--) { const x = -W / 2 + i * W / 7; sh.lineTo(x + W / 7, H); sh.lineTo(x + W / 7 - 0.8, H); sh.lineTo(x + W / 7 - 0.8, H - 1.1); sh.lineTo(x, H - 1.1); } } else { const j = st === 4 ? 9 : 5; for (let i = 60; i >= 0; i--) sh.lineTo(-W / 2 + i * W / 60, H - 2 + n3d(i * 0.17 + s, 2, 5) * j + n3d(i * 0.6, s, 1) * j * 0.35); }
  for (const h of holes) { const p = new T.Path(); p.absellipse(h.x, h.y, h.r, h.r, 0, PI * 2, true); sh.holes.push(p); }
  const e = new T.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1, curveSegments: 40 }); const [c, pat] = WALLS[st];
  const geo = build([[e, c, { p: [0, 0, -1.1], pat }]]); e.dispose(); const pl = new Pool(w.scene, geo, 1); pl.add(0, 0, s);
  const rims = holes.map((h) => w.prop('rim', h.x, h.y, s - 1.5, { k: h.r + 0.16, kz: 1.4 }));
  let ph = Math.random() * 6; const x0 = holes.map((h) => h.x);
  const t = { kind: 'gate', s, zr: 1.1, update(dt) { if (!o.slide) return; ph += dt * 1.1; const k = Math.sin(ph) * o.slide; pl.list[0].x = k; pl.put(pl.list[0]); holes.forEach((h, i) => { h.x = x0[i] + k; rims[i].x = h.x; rims[i].pool.put(rims[i]); }); }, holes, lost: 0, top: H, hit: (bx, by) => { if (by > H) return false; for (const h of holes) if ((bx - h.x) ** 2 + (by - h.y) ** 2 < (h.r + 0.1) ** 2) return false; return true; }, drop: () => { kill(...rims); w.scene.remove(pl.mesh); geo.dispose(); pl.mesh.dispose(); } };
  w.things.push(t); return t;
}
export function hoop(w, x, y, s, r) { // no wall, just a prize for threading it
  const h = w.prop('hoop', x, y, s, { k: r });
  const t = { kind: 'hoop', s, x, y, r, zr: 0, hit: () => false, update(dt, G) { h.rz += dt * 0.8; h.pool.put(h); if (!t.done && G.lead.s > s) { t.done = true; if ((G.lead.x - x) ** 2 + (G.lead.y - y) ** 2 < r * r) { t.won = 0.001; G.hoop(t); } } if (t.won) { t.won += dt; h.k = r * (1 + t.won * 2.2); if (t.won > 0.5) t.dead = true; } }, drop: () => kill(h) };
  w.things.push(t); return t;
}
export function mill(w, x, s, sp, o = {}) {
  const b = w.prop('millBase', x, 0, s + 2.6, o), y = 10.8, f = w.prop('millFan', x, y, s, {}); let a = Math.random() * 6;
  w.things.push({ kind: 'mill', s, x, dodge: 0, zr: 0.8, update(dt) { a += sp * dt; f.rz = a; f.pool.put(f); }, hit(bx, by) { const dx = bx - x, dy = by - y, r = Math.hypot(dx, dy); if (r > 9 || r < 0.4) return r <= 0.4; let k = (Math.atan2(dy, dx) - a - PI / 2) % (PI / 2); if (k < 0) k += PI / 2; const off = Math.min(k, PI / 2 - k) * r; return off < 1.15; }, drop: () => kill(b, f) });
  w.things.push({ kind: 'pole', s: s + 2.6, x, dodge: 2.6, top: 15, zr: 2.6, hit: (bx, by, bs) => by < 14 && (bx - x) ** 2 + (bs - s - 2.6) ** 2 < 5.3, drop() {} });
}
export function pendulum(w, x, s, ph, sp = 1.7) {
  const H = 23, len = 14, p = [w.prop('post', x - 13, 0, s, { ky: H }), w.prop('post', x + 13, 0, s, { ky: H }), w.prop('beam', x, H, s, { kx: 27.5 })], rope = w.prop('rope', x, H, s, { ky: len }), y = w.prop('iron', x, H - len, s, { k: 3 });
  let t0 = ph; const o = { kind: 'ball', s, x, zr: 3, bx: x, by: 0, update(dt) { t0 += dt * sp; const a = Math.sin(t0) * 0.95; o.bx = x + Math.sin(a) * len; o.by = H - Math.cos(a) * len; rope.rz = a; rope.pool.put(rope); y.x = o.bx; y.y = o.by; y.rz = a * 2; y.pool.put(y); }, hit: (bx, by, bs) => (bx - o.bx) ** 2 + (by - o.by) ** 2 + (bs - s) ** 2 < 10.2, drop: () => kill(...p, rope, y) };
  w.things.push(o); for (const e of [-13, 13]) w.things.push({ kind: 'pole', s, x: x + e, dodge: 0.7, top: H, zr: 0.7, hit: (bx, by, bs) => (bx - x - e) ** 2 + (bs - s) ** 2 < 0.6, drop() {} });
}
// a falcon: hangs in the air calling, marks where you are, then stoops through that very spot
export function falcon(w, s, side, o = {}) {
  const F = w.flock, x0 = side ? side * 23 : (o.x || 0) + (Math.random() < 0.5 ? -7 : 7), y0 = side ? 17 : 27, h = { x: x0, y: y0, s: s + 6, yaw: 0, pit: 0, rol: 0, k: 3.4, tuck: 0, flap: 0 }; F.hawks.push(h);
  let st = 0, t = 0, D = 1, ax = 0, ay = 0, fx = x0, fy = y0, fs = s; const T0 = { kind: 'falcon', s, zr: 2.6, px: x0, py: y0, on: false,
    update(dt, G) {
      const d = s - G.lead.s; t += dt;
      if (st === 0 && d < 58) { st = 1; t = 0; G.warn(T0); }
      if (st < 2) { h.x = x0 - side * 1.5 + Math.sin(t * 1.4 + s) * 1.6; h.y = y0 + Math.sin(t * 2.3) * 0.8; h.s = s + 6 - Math.min(3, t); h.flap = Math.sin(t * 9) * 0.6; h.yaw = Math.PI + side * -0.5; h.rol = Math.sin(t * 1.4) * 0.25; if (st === 1 && d < 25) { st = 2; t = 0; D = Math.max(0.35, d / Math.max(12, G.speed) + 0.06); fx = h.x; fy = h.y; fs = h.s; ax = cl(G.lead.x, -15, 15); ay = cl(G.lead.y, 4, 17); G.sfx('stoop'); } } else {
        const u = t / D, v = u < 1 ? u * u * (1.6 - 0.6 * u) : 1 + (u - 1) * 1.4, px = h.x, py = h.y, sw = side || (fx > ax ? 1 : -1); if (u < 1) { h.x = lerp(fx, ax, v); h.y = lerp(fy, ay, v) - Math.sin(v * PI) * 1.2; h.s = lerp(fs, s, Math.min(1, u * 1.3)); } else { const k = u - 1; h.x = ax - sw * k * 17; h.y = ay + k * k * 9; if (u > 1.25) h.s += G.speed * 0.95 * dt; }
        const vx = (h.x - px) / Math.max(dt, 1e-3), vy = (h.y - py) / Math.max(dt, 1e-3); h.yaw = Math.PI / 2 * (vx < 0 ? 1 : -1) * 0.92; h.pit = cl(vy * 0.03, -0.9, 0.7); h.rol = (vx < 0 ? 1 : -1) * 0.25; h.tuck = u < 1 ? 0.8 : Math.max(0, 0.8 - (u - 1) * 2); h.flap = u > 1.1 ? Math.sin(t * 13) * 0.6 : 0.05; T0.on = u > 0.35 && u < 2.2;
      }
      T0.px = h.x; T0.py = h.y;
    },
    hit(x, y, bs) { if (!T0.on) return false; const dx = x - h.x, dy = y - h.y, dz = bs - h.s; return dx * dx * 0.7 + dy * dy + dz * dz * 0.8 < 7.6; }, drop: () => { const i = F.hawks.indexOf(h); if (i >= 0) F.hawks.splice(i, 1); } };
  w.things.push(T0);
}
// one let loose from the airship, straight at you
export function dart(w, x, y, s, vs, tx, ty) {
  const F = w.flock, h = { x, y, s, yaw: Math.PI, pit: 0, rol: 0, k: 3.5, tuck: 0.3, flap: 0 }; F.hawks.push(h); let t = 0; const T0 = { kind: 'ball', s, x, y, zr: 2.6, update(dt, G) { t += dt; const left = Math.max(0.05, (h.s - G.lead.s) / (vs + G.speed)), k = Math.min(1, dt / left); if (h.s > G.lead.s + 6) { h.x += (tx - h.x) * k; h.y += (ty - h.y) * k; } h.s -= vs * dt; h.rol = Math.sin(t * 3) * 0.3; h.flap = Math.sin(t * 12) * 0.55; T0.s = h.s; T0.x = h.x; T0.y = h.y; }, hit: (a, b, c) => (a - h.x) ** 2 * 0.6 + (b - h.y) ** 2 + (c - h.s) ** 2 < 6.6, drop: () => { const i = F.hawks.indexOf(h); if (i >= 0) F.hawks.splice(i, 1); } }; w.things.push(T0); return T0;
}
export function roller(w, x, s, vs, bounce = 7, vx = 0) { // tumbleweed or snow, coming at you
  const r = 2.7, h = w.prop(w.land === 4 ? 'boulder' : 'tumble', x, r, s, { k: r }), sh = { kind: 'ball', s, zr: r, t: Math.random() * 2, update(dt, G) { if (G.lead.s < s - 120 && !vs) return; if (sh.s - G.lead.s < 125 || sh.go) { sh.go = 1; sh.s -= vs * dt; sh.t += dt; } h.s = sh.s; x += vx * dt; if (Math.abs(x) > 17) vx = -vx; sh.x = h.x = x; h.y = r + Math.abs(Math.sin(sh.t * 2.6)) * bounce; h.rx += vs * dt * 0.4; h.pool.put(h); sh.y = h.y; }, hit: (bx, by, bs) => (bx - h.x) ** 2 + (by - h.y) ** 2 + (bs - sh.s) ** 2 < r * r * 1.05, drop: () => kill(h) }; w.things.push(sh); return sh;
}
export function whale(w, x, s, ph, dir = 1) {
  const h = w.prop('whale', x, -8, s, { ry: dir * PI / 2 }); let t = ph; const o = { kind: 'whale', s, zr: 2.6, px: x, py: -9, a: 0, update(dt, G) { t += dt * 0.62; const u = t % 1.55; const was = o.py; if (u < 1) { o.px = x + dir * (u - 0.5) * -30; o.py = -7 + Math.sin(u * PI) * 19; o.a = Math.cos(u * PI) * 1.1; h.rx = o.a; } else o.py = -12; h.x = o.px; h.y = o.py; h.pool.put(h); if ((was < 0.5) !== (o.py < 0.5) && o.s - G.lead.s < 120) G.splash(o.px, o.s); }, hit(bx, by, bs) { const dx = bx - o.px, dy = by - o.py, c = Math.cos(o.a), sn = Math.sin(o.a) * -dir, u = dx * c + dy * sn * -1, v = dx * sn + dy * c; return (u * u) / 34 + (v * v) / 6 + (bs - s) ** 2 / 7 < 1; }, drop: () => kill(h) }; w.things.push(o);
}
export function spout(w, x, s, amp, ph) { const h = w.prop('spout', x, 0, s, {}); let t = ph; const o = { kind: 'spout', s, x, dodge: 1.6, top: 20, zr: 2.3, update(dt) { t += dt; o.x = h.x = x + Math.sin(t * 0.9) * amp; h.ry += dt * 7; h.pool.put(h); }, hit: (bx, by, bs) => { const r = 1.3 + by * 0.07; return (bx - o.x) ** 2 + (bs - s) ** 2 < r * r; }, drop: () => kill(h) }; w.things.push(o); }
export function gondola(w, s, y, dir, sp) { const c = w.prop('cable', 0, y, s), g = [0, 1, 2, 3].map((i) => w.prop('gondola', 0, y, s)); let t = Math.random() * 17; const o = { kind: 'gondola', s, zr: 1.8, xs: [0, 0, 0, 0], update(dt) { t += dt * sp; g.forEach((h, i) => { let x = ((t + i * 22) % 88) - 44; x *= dir; o.xs[i] = x; h.x = x; h.rz = Math.sin(t * 0.6 + i) * 0.08; h.pool.put(h); }); }, hit: (bx, by, bs) => by < y - 2 && by > y - 5.6 && o.xs.some((x) => Math.abs(bx - x) < 2), drop: () => kill(c, ...g) }; w.things.push(o); }

export function cage(w, x, y, s, hp, big = 1, name) {
  const k = big, h = w.prop('cage', x, y - 4 * k, s, { k }), b = w.prop('lamp', x, y - 4 * k, s, { k, ry: 0 }), lab = w.label(String(hp), big > 1 ? 4.6 : 3.8);
  const o = { kind: 'cage', s, x, y, r: 4.1 * k, zr: 4 * k, hp, max: hp, got: 0, big, shake: 0,
    update(dt, G) { const t = U.time.value; o.y = y + Math.sin(t * 1.3 + s) * 0.7; o.shake = Math.max(0, o.shake - dt * 4); h.x = b.x = x + Math.sin(t * 70) * o.shake * 0.35; h.y = b.y = o.y - 4 * k; h.rz = b.rz = Math.sin(t * 1.1 + s) * 0.05; h.pool.put(h); b.pool.put(b);
      const near = s - G.lead.s; lab.set(String(Math.max(0, o.hp)), G.flock.n >= o.hp ? '#ffffff' : '#ff9d86'); lab.at(x, o.y + 0.2, s - 5 * k, near > 170 ? 0 : 1 + 0.25 * o.shake); },
    hit: (bx, by, bs) => (bx - x) ** 2 + (by - o.y) ** 2 < 15 * k * k && Math.abs(bs - s) < 3.4 * k, drop: () => { kill(h, b); lab.kill(); } };
  w.things.push(o); return o;
}

/* ----------------------------------------------------- the collector's ship */
export function airship(w) {
  const g = new T.Group(), hull = lathe([[0, -19], [1.3, -18.4], [2.9, -16.4], [4.2, -13], [5.0, -8], [5.2, -2], [4.9, 4], [4.0, 10], [2.6, 15], [1.1, 18.6], [0, 19.4]], 36), fin = () => { const s = new T.Shape(); s.moveTo(0, -4.4); s.lineTo(3.0, -2.2); s.quadraticCurveTo(4.6, -0.8, 4.7, 3.4); s.lineTo(0, 2.6); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }); e.translate(0, 0, -0.11); return e; };
  const body = new T.Mesh(build([[hull, '#3a3e46', { p: [0, 2, 0], r: [PI / 2, 0, 0], pat: 5 }], ...Array.from({ length: 12 }, (_, i) => { const a = i * PI / 6; return [new T.TubeGeometry(new T.CatmullRomCurve3([[1.3, -18.4], [4.25, -13], [5.24, -2], [4.05, 10], [2.65, 15], [0.4, 19.3]].map(([r, z]) => new T.Vector3(Math.cos(a) * r, 2 + Math.sin(a) * r, z))), 22, 0.045, 4), BRASS, { pat: 5 }]; }), ...[0, 1, 2, 3].map((i) => [fin(), i % 2 ? '#8c2f28' : '#33373e', { p: [Math.cos(i * PI / 2) * 1.6, 2 + Math.sin(i * PI / 2) * 1.6, 14.4], r: [PI / 2, i * PI / 2, 0] }]),
    [loft([[-6.4, -3.9, 0.5, 0.4], [-5.8, -3.9, 1.35, 0.95], [3.4, -3.9, 1.35, 0.95], [4.2, -3.9, 0.7, 0.5]], 14), '#2a2d33', {}], ...Array.from({ length: 8 }, (_, i) => [box(2.78, 0.46, 0.62), '#ffc67c', { p: [0, -3.7, -4.7 + i * 1.05], pat: 6 }]), ...[-1, 1].flatMap((e) => [[loft([[-1.4, 0, 0.1, 0.1], [-1, 0, 0.55, 0.55], [1, 0, 0.45, 0.45], [1.6, 0, 0.1, 0.1]], 10), '#33373e', { p: [5.6 * e, -1.2, 2] }], [cyl(0.10, 0.10, 2.6, 6), IRON, { p: [4.6 * e, -0.3, 2], r: [0, 0, 0.9 * e] }], [cyl(1.35, 1.35, 0.03, 24), '#8b8f96', { p: [5.6 * e, -1.2, 3.7], r: [PI / 2, 0, 0] }]]), [ball(0.32, 10, 8), '#ff6a4a', { p: [0, 2, 19.6], pat: 6 }]]), surf), cg = new T.Mesh(PROPS.cage(), surf), head = new T.Object3D();
  cg.scale.setScalar(0.72); cg.position.set(0, -13.2, 0); g.add(body, head, cg);
  for (const m of [body, cg]) { m.castShadow = true; m.frustumCulled = false; } w.scene.add(g); return { g, body, head, cage: cg, kill() { w.scene.remove(g); for (const m of [body, cg]) m.geometry.dispose(); } };
}
export function home(w, s) { const p = new Pool(w.scene, PROPS.bigTree(), 1); p.add(0, -2, s); return p; }

/* ------------------------------------------------------------- the layout */
// d is how hard: 0 at the very start, 0.8 by the end of the first lap, and it keeps climbing
export function layout(w, land, s0, rnd, flockSize, d, first) {
  const L = LANDS[land], F = w.flock, plan = [], at = (s, f) => plan.push({ s, f }), R = (a, b) => a + (b - a) * rnd(), pick = (a) => a[(rnd() * a.length) | 0], sg = () => (rnd() < 0.5 ? -1 : 1);
  let ci = 0; const bird = (x, y, s) => { for (let i = 0; i < (rnd() < 0.5 ? 2 : 1); i++) F.wild.push({ x: cl(x + (rnd() - 0.5) * (0.5 + i * 2.6), -X, X), y: cl(y + (rnd() - 0.5) * (0.5 + i * 2.2), 3, YMAX - 1), s: s + (rnd() - 0.5) * 2.4, p: rnd() * 9, c: rgb(L.birds[(rnd() * 3) | 0]) }); };   // little parties, never quite in line
  const line = (s, n, x, y, gap = 3.4, dx = 0, dy = 0) => { ci++; for (let i = 0; i < n; i++) bird(x + dx * i, y + dy * i, s + i * gap); };
  const wave = (s, n, x, y, ax, gap = 3.2) => { ci++; for (let i = 0; i < n; i++) bird(x + Math.sin(i * 0.42) * ax, y + Math.cos(i * 0.42) * ax * 0.4, s + i * gap); };
  const circle = (s, n, x, y, r) => { ci++; for (let i = 0; i < n; i++) bird(x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r * 0.75, s); };
  const tall = [['tree', 0.95, 9.6, 1.5], ['towerA', 3.6, 21, 1], ['spire', 1.9, 17.5, 1.15], ['light', 2.3, 19.5, 1], ['pine', 1.7, 13, 1.15], ['puff', 0, 0, 1]][land];
  const post = (x, s, k = 1) => at(s, () => pole(w, tall[0], x, s, tall[1] * tall[3] * k, tall[2] * tall[3] * k, { k: tall[3] * k, ry: land === 1 ? 0 : rnd() * 6, tint: land === 1 ? pick(TOWN) : undefined }));
  const thin = [['poplar', 1.5, 19, 1], ['towerB', 3.3, 26, 0.72], ['cactus', 1.2, 12, 1.75], ['buoy', 0.9, 3, 1], ['crystal', 1.7, 15, 1.1]][land] || tall;
  const reed = (x, s) => at(s, () => pole(w, thin[0], x, s, thin[1] * thin[3], thin[2] * thin[3], { k: thin[3], ry: rnd() * 6, tint: land === 1 ? pick(TOWN) : undefined }));

  const P = {
    // calm: fly wide and fill the net
    field(s) { for (let i = 0; i < 5; i++) { ci++; line(s + i * 13, 4 + (i % 2), R(-13, 13), R(5, 15), 3); } return 72; },
    river(s) { wave(s, 20, R(-5, 5), R(8, 12), 9); return 78; },
    twin(s) { const x = R(-5, 5), y = R(7, 13), g = 5.2 + d * 1.2; line(s, 9, x - g, y); line(s, 9, x + g, y); reed(x, s + 10); reed(x, s + 24); return 66; },
    rings(s) { const x = R(-8, 8), y = R(8, 13); circle(s, 10, x, y, 3.4); circle(s + 16, 12, x + R(-6, 6), y, 4.4); circle(s + 32, 14, x, R(8, 13), 5.2); return 62; },
    // split
    forest(s) { for (let i = 0; i < 9; i++) reed(R(-15, 15), s + i * 9); for (let i = 0; i < 4; i++) line(s + 6 + i * 19, 5, R(-12, 12), R(5, 13), 3); return 98; },
    slalom(s) { let e = sg(); for (let i = 0; i < 4; i++) { const S = s + i * 27; post(e * 4, S); post(e * 11.5, S, 0.95); post(e * 18, S, 0.9); line(S - 5, 5, -e * 9, R(6, 12), 2.8); e = -e; } return 122; },
    // squeeze
    gate(s) { const r = Math.max(3, lerp(5.2, 3.7, d)), x = R(-9, 9), y = R(8, 13.5); line(s, 8, x, y, 3); at(s + 38, () => wall(w, s + 38, [{ x, y, r }], { slide: d > 0.75 ? Math.min(7, d * 4) : 0 })); circle(s + 56, 10, x, y, 4); return 74; },
    twoDoors(s) { const y = R(8, 13), a = R(6.5, 9.5), r = Math.max(3, lerp(4.6, 3.8, d)), e = sg(); line(s + 6, 7, a * e, y, 3); at(s + 36, () => wall(w, s + 36, [{ x: -a, y, r }, { x: a, y, r }])); circle(s + 52, 14, a * e, y, 3.6); return 72; },
    zigzag(s) { const r = Math.max(3, lerp(5, 3.9, d)); let x = R(-8, 8), y = R(8, 13); for (let i = 0; i < 3; i++) { const S = s + 30 + i * lerp(54, 46, d), hx = x, hy = y; at(S, () => wall(w, S, [{ x: hx, y: hy, r }])); const nx = cl(x + sg() * R(7, 11), -11, 11), ny = cl(y + R(-4, 4), 7, 14); line(S + 7, 9, hx, hy, 3.6, (nx - hx) / 10, (ny - hy) / 10); x = nx; y = ny; } return 46 + 3 * lerp(54, 46, d); },
    tunnel(s) { let x = R(-6, 6), y = 10, r = Math.max(3, lerp(4.4, 3.6, d)); const px = R(0, 6); for (let i = 0; i < 7; i++) { const S = s + 18 + i * 15, hx = x + Math.sin(px + i * 0.75) * 7.5, hy = y + Math.cos(px + i * 0.6) * 3.6; at(S, () => hoop(w, hx, hy, S, r)); if (i) bird(hx, hy, S); ci++; } return 134; },
    // dodge
    mills(s) { const a = R(-9, -5), b = R(6, 10); at(s + 24, () => mill(w, a, s + 24, 1.1 + d, {})); at(s + 58, () => mill(w, b, s + 58, -1.2 - d, {})); line(s + 14, 7, b + 1, R(8, 12)); line(s + 48, 7, a - 1, R(8, 12)); return 88; },
    falcons(s) { let e = sg(); for (let i = 0; i < 3; i++) { const S = s + 26 + i * 40, side = i === 1 && land > 0 ? 0 : e, y = R(7, 13); at(S, () => falcon(w, S, side, { x: R(-6, 6) })); line(S - 9, 6, side ? -e * R(2, 9) : R(-9, 9), y, 3); e = -e; } return 136; },
    swing(s) { at(s + 24, () => pendulum(w, R(-3, 3), s + 24, R(0, 6), 1.5 + d * 0.6)); at(s + 60, () => pendulum(w, R(-3, 3), s + 60, R(0, 6), 1.7 + d * 0.6)); line(s + 14, 8, R(-7, 7), R(8, 12)); line(s + 50, 8, R(-7, 7), R(8, 12)); return 88; },
    rollers(s) { for (let i = 0; i < 5; i++) { const S = s + 30 + i * 26, x = R(-13, 13); at(S - 0, () => roller(w, x, S, 9 + d * 5, R(4, 10), R(-4, 4))); } wave(s + 8, 24, 0, 11, 11, 5); return 140; },
    // smash
    cage(s) { const x = R(-8, 8), y = R(9, 13), hp = Math.round(cl(flockSize() * 0.45, 8, 380) * R(0.8, 1.1)); at(s + 40, () => cage(w, x, y, s + 40, hp)); return 82; },
    // only here
    whales(s) { for (let i = 0; i < 3; i++) { const S = s + 24 + i * 32, x = R(-5, 5); at(S, () => whale(w, x, S, R(0, 1.5), i % 2 ? 1 : -1)); line(S - 4, 6, R(-11, 11), i % 2 ? 16 : 5, 2.6); } return 122; },
    spouts(s) { for (let i = 0; i < 5; i++) { const S = s + 16 + i * 17, x = R(-10, 10); at(S, () => spout(w, x, S, 5, R(0, 6))); } for (let i = 0; i < 4; i++) line(s + 8 + i * 22, 6, R(-12, 12), R(6, 14), 3); return 108; },
    fleet(s) { for (let i = 0; i < 5; i++) { const S = s + 14 + i * 21, x = (i % 2 ? 1 : -1) * R(5, 10); at(S, () => pole(w, 'ship', x, S, 2.7, 13, {})); line(S - 7, 5, -x + R(-2, 2), R(4, 9), 3); } return 118; },
    lifts(s) { for (let i = 0; i < 4; i++) { const S = s + 18 + i * 22, y = [18, 12.5, 20, 14][i]; at(S, () => gondola(w, S, y, i % 2 ? 1 : -1, 7 + d * 3)); } wave(s + 6, 24, R(-5, 5), 10, 8, 3.8); return 108; },
  };
  const deck = [
    ['field', 'FIRSTGATE', 'twin', 'CAGE1', 'forest', 'mills', 'river', 'gate'],
    ['field', 'slalom', 'gate', 'cage', 'falcons', 'twin', 'twoDoors', 'swing', 'tunnel'],
    ['river', 'tunnel', 'gate', 'mills', 'cage', 'forest', 'zigzag', 'rollers', 'rings'],
    ['rings', 'whales', 'spouts', 'cage', 'gate', 'fleet', 'swing', 'falcons', 'field'],
    ['lifts', 'zigzag', 'slalom', 'cage', 'rollers', 'tunnel', 'falcons', 'twoDoors', 'river'],
  ][land];
  if (!first && !land) deck.splice(0, deck.length, 'river', 'gate', 'mills', 'cage', 'forest', 'twoDoors', 'falcons', 'twin', 'swing');
  if (!first) { // keep the shape of the land, shuffle the middle
    for (let i = deck.length - 2; i > 1; i--) { const j = 1 + ((rnd() * i) | 0); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  }
  let s = s0 + (first ? 46 : 36); const end = s0 + L.len - 100;
  for (const k of deck) {
    if (s > end - 60) break;
    if (k === 'FIRSTGATE') { const S = s; line(S, 8, 0, 10, 3); at(S + 44, () => wall(w, S + 44, [{ x: 0, y: 10, r: 4.6 }])); circle(S + 62, 12, 0, 10, 3.6); w.lesson = { gate: S + 44 }; s += 84; }
    else if (k === 'CAGE1') { const S = s; line(S, 7, 3, 10, 3); at(S + 44, () => cage(w, 3, 11, S + 44, 10)); w.lesson.cage = S + 44; s += 86; }
    else s += P[k](s) + lerp(14, 6, d);
  }
  while (s < end - 70) s += (rnd() < 0.5 ? P.field(s) : P.river(s)) + 6;
  // every land ends at a big cage
  const S = s0 + L.len - 46; wave(S - 74, 12, 0, 11, 6, 3);
  at(S, () => { const n = Math.round(cl(flockSize() * 0.7, 14, 600)); cage(w, 0, 11.5, S, n, 1.5); });
  plan.sort((a, b) => a.s - b.s); w.plan = plan; w.decorOn = true; w.decorS = Math.max(s0 - 10, w.decorS || 0); w.decorEnd = s0 + L.len + 6;
  plan.push({ s: s0 + L.len, f: () => w.bank(s0 + L.len) }); plan.sort((a, b) => a.s - b.s);
}
