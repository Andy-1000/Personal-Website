// Brush, ink and paper. Everything in the game is made of two things: brush marks
// (strokes and dabs) and washes (a colour that hangs down from an edge). Both are
// laid on one sheet, then the sheet soaks it all in at the end: pigment settles
// into the grain and pools along its edges, so it all looks painted at one sitting.
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const PAPER = hex('#f8f1e1'), INK = hex('#1d1e24'), CINNABAR = hex('#c6402a'), AZURE = hex('#2d6c94'), GOLD = hex('#c48a1e'), JADE = hex('#4f8f78');
export const PIGMENT = [INK, CINNABAR, AZURE, GOLD];

// what a mark is made of
export const BRUSH = 0, WASH = 1, DOT = 2, SOFT = 3, BLEED = 4, DROP = 5, SUN = 6, RING = 7, FILL = 8, HILL = 0, GROUND = 1, WATER = 2, CLOUD = 3;
const FL = 10;                                 // x y u v kind size seed dry sway rgba

export class Mesh {
  constructor(cap = 4096) { this.cap = cap; this.f = new Float32Array(cap * FL); this.c = new Uint8Array(this.f.buffer); this.ix = new Uint32Array(cap * 3); this.n = 0; this.m = 0; }
  clear() { this.n = 0; this.m = 0; return this; }
  room(v, i) { if (this.n + v > this.cap) { this.cap = Math.max(this.cap * 2, this.n + v); const f = new Float32Array(this.cap * FL); f.set(this.f); this.f = f; this.c = new Uint8Array(f.buffer); } if (this.m + i > this.ix.length) { const x = new Uint32Array(Math.max(this.ix.length * 2, this.m + i)); x.set(this.ix); this.ix = x; } }
  v(x, y, u, v, kind, size, seed, dry, sway, col, a) { const f = this.f; let o = this.n * FL; f[o] = x; f[o + 1] = y; f[o + 2] = u; f[o + 3] = v; f[o + 4] = kind; f[o + 5] = size; f[o + 6] = seed; f[o + 7] = dry; f[o + 8] = sway; o = o * 4 + 36; const c = this.c; c[o] = col[0] * 255; c[o + 1] = col[1] * 255; c[o + 2] = col[2] * 255; c[o + 3] = clamp(a, 0, 1) * 255; return this.n++; }
  quad(a, b, c, d) { const x = this.ix; let m = this.m; x[m] = a; x[m + 1] = b; x[m + 2] = c; x[m + 3] = b; x[m + 4] = d; x[m + 5] = c; this.m = m + 6; }
  tri(a, b, c) { const x = this.ix; x[this.m++] = a; x[this.m++] = b; x[this.m++] = c; }

  // a brush stroke along points: get(i) gives x, y; w(i) gives full width
  stroke(n, px, py, pw, col, a = 1, o = {}) {
    if (n < 1) return; const seed = o.seed || 0, dry = o.dry === undefined ? 0.25 : o.dry, kind = o.kind || BRUSH, sw = o.sway; this.room(n * 2 + 4, n * 6 + 12); let t = o.t0 || 0, last = -1, lx = 0, ly = 0, nx0 = 0, ny0 = 1; const x0 = px(0), y0 = py(0);
    const row = (x, y, nx, ny, h, tt, s) => { const h2 = h + 0.7, a1 = this.v(x + nx * h2, y + ny * h2, tt, h2 / Math.max(h, 0.01), kind, h, seed, dry, s, col, a), b1 = this.v(x - nx * h2, y - ny * h2, tt, -h2 / Math.max(h, 0.01), kind, h, seed, dry, s, col, a); if (last >= 0) this.quad(last, last + 1, a1, b1); last = a1; };
    for (let i = 0; i < n; i++) {
      const x = px(i), y = py(i), h = Math.max(0.25, pw(i) * 0.5); let ax = px(Math.min(n - 1, i + 1)) - px(Math.max(0, i - 1)), ay = py(Math.min(n - 1, i + 1)) - py(Math.max(0, i - 1)); const d = hyp(ax, ay); if (d > 1e-4) { ax /= d; ay /= d; nx0 = -ay; ny0 = ax; } else { ax = ny0; ay = -nx0; }
      if (i) t += hyp(x - lx, y - ly); lx = x; ly = y; const s = sw ? sw(i) : 0;
      if (!i) { row(x - ax * h * 0.85, y - ay * h * 0.85, nx0, ny0, h * 0.45, t - h * 0.85, s); } row(x, y, nx0, ny0, h, t, s); if (i === n - 1) row(x + ax * h * 0.85, y + ay * h * 0.85, nx0, ny0, h * 0.45, t + h * 0.85, s);
    }
  }
  // the same from a list of [x, y, w]
  line(p, col, a = 1, o = {}) { const k = o.w; this.stroke(p.length, (i) => p[i][0], (i) => p[i][1], k ? (i) => k * (p[i][2] === undefined ? 1 : p[i][2]) : (i) => p[i][2], col, a, o); }
  dab(x, y, rx, ry, rot, kind, col, a, seed = 0, dry = 0, sway = 0) { this.room(4, 6); const c = Math.cos(rot), s = Math.sin(rot), q = (u, v) => this.v(x + u * rx * c - v * ry * s, y + u * rx * s + v * ry * c, u, v, kind, Math.max(rx, ry), seed, dry, sway, col, a); const p = q(-1, -1), b = q(1, -1), d = q(-1, 1), e = q(1, 1); this.quad(p, b, d, e); }
  // a wash hanging from an edge: list of x, top, bottom with a colour at each
  curtain(n, X, T, B, kind, col, a, fade, seed = 0, tex = 1) { const tx = typeof tex === 'function' ? tex : () => tex; this.room(n * 2, n * 6); let last = -1; for (let i = 0; i < n; i++) { const x = X(i), t = T(i), b = B(i), c = typeof col === 'function' ? col(i) : col, al = typeof a === 'function' ? a(i) : a, fd = typeof fade === 'function' ? fade(i) : fade, sl = i && i < n - 1 ? (T(i + 1) - T(i - 1)) / (X(i + 1) - X(i - 1)) : 0, q = tx(i), p = this.v(x, t - 2, x, -2, kind, fd, seed, q, sl, c, al); this.v(x, b, x, b - t, kind, fd, seed, q, sl, c, al); if (last >= 0) this.quad(last, last + 1, p, p + 1); last = p; } }
}

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 p; layout(location=1) in vec2 uv; layout(location=2) in vec4 q; layout(location=3) in float sw; layout(location=4) in vec4 c;
uniform vec4 cam; uniform vec4 wind; uniform float wash; out vec2 U; out vec4 Q; out vec4 C; out vec2 P; out float S;
void main() { vec2 w = p; if (wash < .5) w.x += sw * wind.y * (sin(wind.x * 1.25 + p.x * .011) + .45 * sin(wind.x * 2.7 + p.x * .043) + .5); U = uv; Q = q; C = c; P = w; S = sw; gl_Position = vec4((w.x - cam.x) * cam.z, -(w.y - cam.y) * cam.w, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 U; in vec4 Q; in vec4 C; in vec2 P; in float S; uniform sampler2D noise; uniform vec4 wind; uniform vec3 paper; uniform float px; out vec4 o;
`;
// brush marks
const FS1 = HEAD + `void main() { float k = Q.x, a, d; vec3 c = C.rgb;
  if (k < .5) { float sz = Q.y, e = (1. - abs(U.y)) * sz; vec4 n = texture(noise, vec2(U.x * .0045 + Q.z * .37, U.y * .11 + Q.z * .71)); float r = texture(noise, vec2(U.x * .0085 + Q.z, U.y * .035 + .3)).r;
    e += (r - .5) * min(1.9, sz * .42) + (n.r - .5) * min(.7, sz * .2); a = clamp(e * px + .35, 0., 1.); float hole = n.b * .8 + r * .35 + (1. - abs(U.y)) * .12; a *= smoothstep(Q.w * .9 - .16, Q.w * .9 + .10, hole); d = .80 + .28 * r + .22 * smoothstep(sz * .45, 0., e) * step(2., sz); c = mix(c, c * c * .8, clamp(d - .82, 0., 1.)); a *= mix(.84, 1., clamp(d, 0., 1.)); }
  else if (k < 1.5) { vec4 n = texture(noise, U * .16 + Q.z); vec4 m = texture(noise, U * .05 + Q.z * 1.7); d = length(U) * 1.30 + .02 + (n.r - .5) * .42 + (m.r - .5) * .55; float f = max(.02, 1.5 / (Q.y * px)); a = smoothstep(.88, .88 - f * 2. - .03, d); a *= .52 + .48 * smoothstep(.45, .86, d) + (m.a - .5) * .5; }
  else if (k < 2.5) { vec4 n = texture(noise, U * .09 + Q.z); d = length(U) + (n.r - .5) * .34; a = smoothstep(.86, .86 - max(.05, 2. / (Q.y * px)), d); }
  else if (k < 3.5) { d = dot(U, U); a = exp(-d * 3.2) - .04; a = max(a, 0.); }
  else if (k < 4.5) { a = pow(max(0., 1. - abs(U.y)), 1.6) * (.7 + .6 * texture(noise, P * .02).r); }
  else if (k < 5.5) { vec2 u = U * 1.18; float yy = u.y + .12; float w = yy < 0. ? .62 * sqrt(max(0., 1. + yy / .98)) * (1. + yy * .62) : .62; d = yy < 0. ? abs(u.x) - w * .98 : length(vec2(u.x, yy)) - .62; float f = 1.6 / (Q.y * px); a = smoothstep(f, -f, d); float g = smoothstep(.20, .10, length((u - vec2(-.20, .10)) * vec2(1.25, .8))); c = mix(c * .92, c + .16, smoothstep(.1, -.45, d) * .5); c = mix(c, vec3(1., .98, .93), g * .85); }
  else if (k < 6.5) { vec4 n = texture(noise, vec2(U.x * .10 + Q.z, U.y * .55)); vec4 m = texture(noise, U * .05 + Q.z); d = length(U) + (m.r - .5) * .10; a = smoothstep(.93, .93 - max(.02, 1.5 / (Q.y * px)), d); a *= .90 + .10 * smoothstep(.5, .93, d); a *= smoothstep(Q.w - .22, Q.w + .05, n.b * .7 + m.r * .5); }
  else if (k < 7.5) { float r = length(U), an = atan(U.y, U.x); vec4 n = texture(noise, vec2(an * .12 + Q.z, r * .7)); d = abs(r - .84); a = smoothstep(.13, .09, d + (n.r - .5) * .05); a *= smoothstep(Q.w - .2, Q.w + .1, n.b * .85 + .2); }
  else { vec4 n = texture(noise, U * .0075 + Q.z); vec4 m = texture(noise, U * .0021 + .4); a = .975; c = c * (.965 + .07 * n.r) - vec3(.050, .040, .026) * smoothstep(.40, .74, m.r + (n.r - .5) * .35); }
  a *= C.a; o = vec4(clamp(c, 0., 1.) * a, a); }`;
// washes
const FS2 = HEAD + `void main() { float k = Q.x, d = U.y; vec3 c = C.rgb; float a = C.a; vec2 w = vec2(U.x, d);
  if (k < .5) { vec4 n = texture(noise, w * .0016 + Q.z); vec4 m = texture(noise, vec2(w.x * .0062 - d * S * .0040, d * .0019) + Q.z); float f = clamp(d / Q.y, 0., 1.); float ed = d + (n.r - .5) * 3.; a *= smoothstep(-.8 / px, .8 / px, ed);
    float den = mix(1., 0., pow(f, .62)) * (.74 + .5 * n.r); float cun = smoothstep(.56, .70, m.b * .62 + m.r * .42) * smoothstep(1., .12, f) * smoothstep(0., 12., d) * Q.w; float line = exp(-max(0., ed) / 2.6) * smoothstep(.30, .55, n.a + .1) * Q.w; den = clamp(den + line * .35, 0., 1.2); vec3 t = mix(paper, c, clamp(den, 0., 1.)); t = mix(t, c * .62, clamp(cun * .40 + line * .42, 0., 1.)); o = vec4(t * a, a); }
  else if (k < 1.5) { float ds = max(0., d + Q.w); vec4 n = texture(noise, vec2(w.x, ds) * .0024 + Q.z); vec4 m = texture(noise, vec2(w.x * .0033 - ds * .0008, ds * .0115)); float f = clamp(ds / Q.y, 0., 1.); a *= smoothstep(-.8 / px, .8 / px, d + (n.r - .5) * 2.); float den = pow(1. - f, 1.5) * (.66 + .62 * n.r) + .05 * (1. - f); float st = smoothstep(.54, .74, m.b * .6 + n.a * .45) * smoothstep(1., .15, f) * smoothstep(3., 26., d); den += .22 * exp(-d / 26.); vec3 t = mix(paper, c, clamp(den, 0., 1.)); t = mix(t, c * .6, st * .17); o = vec4(t * a, a); }
  else if (k < 2.5) { float ti = wind.x; vec4 n = texture(noise, vec2(w.x * .0016 + ti * .006, d * .0125 - ti * .004)); vec4 m = texture(noise, vec2(w.x * .0041 - ti * .011, d * .030 + .3)); a *= smoothstep(-1. / px, 1. / px, d); float f = clamp(d / Q.y, 0., 1.); float rip = smoothstep(.60, .70, n.b * .55 + m.r * .5) * smoothstep(.9, .05, f); float foam = smoothstep(5., 1., d) ; float den = (.34 + .40 * f) + (n.r - .5) * .22; vec3 t = mix(paper, c, clamp(den + .1, 0., 1.)); t = mix(t, c * .6, rip * .42); t = mix(t, c * .42, foam * .55); a *= clamp(.50 + .44 * f + rip * .25 + foam * .4, 0., 1.); o = vec4(t * a, a); }
  else { vec4 n = texture(noise, w * .0021 + vec2(wind.x * .004, 0.) + Q.z); vec4 m = texture(noise, w * .0058 + vec2(-wind.x * .007, .2)); float e = d + (m.r - .5) * 16. + (n.r - .5) * 30.; a *= smoothstep(-3., 7., e); float f = smoothstep(Q.y, 0., d); vec3 t = mix(paper, vec3(1., .995, .975), .55); t = mix(t, c, smoothstep(.46, .86, n.r * .6 + m.r * .5) * .16 + exp(-max(e, 0.) / 8.) * .46 + exp(-max(e, 0.) / 46.) * .16 + (1. - f) * .10); o = vec4(t * a, a); }
}`;
const QVS = `#version 300 es
precision highp float; out vec2 T; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); T = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
// the sheet: soak, grain, fibres, and the land blooming out of blank paper
const FSC = `#version 300 es
precision highp float; in vec2 T; uniform sampler2D scene, noise, fibre; uniform vec4 view; uniform vec3 paper; uniform vec4 bloom; uniform vec4 edge; uniform float ratio; out vec4 o;
vec3 silk(vec2 w, float y) { vec2 g = w / 26.; vec2 f = abs(fract(g) - .5); float m = smoothstep(.30, .26, abs(length(fract(g + .5) - .5) - .27)) * .5 + smoothstep(.05, .02, abs(f.x + f.y - .5)) * .5; vec3 b = vec3(.60, .69, .64); return mix(b, b * 1.13, m) * (.94 + .1 * texture(noise, w * .02).g); }
void main() { vec2 w = vec2(view.x + (T.x - .5) * view.z, view.y - (T.y - .5) * view.w); vec4 g = texture(noise, w * .0105), g2 = texture(noise, w * .0027); vec3 fb = texture(fibre, w * .00125).rgb;
  vec3 c = texture(scene, T).rgb, b = textureLod(scene, T, 2.6).rgb; vec3 D = -log(max(c, .004) / paper), B = -log(max(b, .004) / paper); D += max(vec3(0.), D - B) * .30; D = max(D, 0.); float gr = (g.g - .5) * .55 + (g2.a - .5) * .35; D *= 1. + gr * .55 * smoothstep(1.9, .15, max(D.r, D.b)); vec3 pap = paper * (1.022 - (fb.r - .5) * .05 - (g.g - .5) * .035 - (g2.r - .5) * .022);
  if (bloom.w < .999) { float r = length(w - bloom.xy) + (g2.r - .5) * 420. + (texture(noise, w * .0011).a - .5) * 620.; float R = bloom.z, k = smoothstep(R, R - 150., r), rim = smoothstep(R - 10., R - 46., r) * smoothstep(R - 170., R - 60., r); D = D * k * (1. + rim * .8); D += vec3(.16, .11, .07) * rim * .5; }
  vec3 col = pap * exp(-D); float y = T.y * edge.w, m = min(y, edge.w - y); float h = edge.x; if (h > 0.) { float in_ = smoothstep(h - .8, h + .8, m); vec3 s = silk(vec2(w.x * ratio, y), y) * (.92 + .10 * smoothstep(0., h, m)); col = mix(s, col, in_); col *= 1. - .55 * smoothstep(1.6, .4, abs(m - h)) ; col *= 1. - .10 * smoothstep(16., 0., m - h) * in_; }
  vec2 v = T - .5; col *= 1. - dot(v, v) * .13; o = vec4(col, 1.); }`;
// the wooden roller, the roll of paper on it, and the table under it
const FSR = `#version 300 es
precision highp float; in vec2 T; uniform sampler2D noise; uniform vec4 R; uniform vec4 S; uniform vec2 res; uniform vec3 paper; uniform float turn; out vec4 o;
vec3 wood(vec2 p) { float n = texture(noise, vec2(p.x * .0011, p.y * .00016)).r + .5 * texture(noise, vec2(p.x * .006, p.y * .0006) + .3).b; return mix(vec3(.80, .69, .53), vec3(.70, .575, .415), n * .9) ; }
void main() { vec2 p = vec2(T.x * res.x, (1. - T.y) * res.y); float side = S.z, x = (p.x - R.x) * side, r = R.y; // x grows towards the open painting
  float h = S.x, m = min(p.y, res.y - p.y); vec4 c = vec4(0.);
  if (x < 0.) { float sh = exp(-(-x) / (r * .9)) * .35; c = vec4(wood(p) * (1. - sh), 1.); }
  float cap = R.z, rc = r * .34;
  if (abs(x) < r) { float u = x / r, n = sqrt(1. - u * u), a = asin(u) * r + turn; float li = .50 + .44 * n + .20 * pow(max(0., n * .85 - u * .5), 8.); vec3 b = paper * vec3(.965, .93, .86); b *= .985 + .03 * texture(noise, vec2(a * .006, p.y * .004)).r; float spir = 0.; if (m < h) { b = vec3(.60, .69, .64) * (.95 + .1 * step(.5, fract(a / 9.))) ; } b *= 1. - .5 * smoothstep(1.4, .3, abs(m - h)); float lay = smoothstep(.72, 1., abs(u)); b *= 1. - lay * .12 * step(.5, fract(acos(min(1., abs(u))) * r * .5)); c = vec4(b * li, smoothstep(0., 1.5, r - abs(x))) ; c.rgb *= 1.; if (c.a < 1. && x < 0.) c = vec4(mix(wood(p) * .62, c.rgb, c.a), 1.); else c.rgb *= c.a; }
  else if (x > 0.) { float s = exp(-(x - r) / (r * .55)) * .42; c = vec4(vec3(.16, .11, .07) * s, s); }
  o = c; }`;

export class Painter {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('webgl2'); this.canvas = canvas;
    this.brush = this.prog(VS, FS1); this.wash = this.prog(VS, FS2); this.sheet = this.prog(QVS, FSC); this.roll = this.prog(QVS, FSR); this.noise = this.makeNoise(); this.fibre = this.makeFibre(); this.dyn = this.buffer(); this.empty = gl.createVertexArray(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); this.time = 0; this.gust = 1;
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; }
  buffer() { const gl = this.gl, va = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); const S = FL * 4; [[0, 2, 0], [1, 2, 8], [2, 4, 16], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, S, o); }); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, S, 36); gl.bindVertexArray(null); return { va, vb, ib, n: 0 }; }
  fill(b, m, dynamic) { const gl = this.gl, u = dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW; gl.bindVertexArray(b.va); gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bufferData(gl.ARRAY_BUFFER, m.f.subarray(0, m.n * FL), u); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix.subarray(0, m.m), u); b.n = m.m; return b; }
  free(b) { const gl = this.gl; gl.deleteVertexArray(b.va); gl.deleteBuffer(b.vb); gl.deleteBuffer(b.ib); }

  makeNoise() {
    const N = 256, gl = this.gl, d = new Uint8Array(N * N * 4), ease = (t) => t * t * (3 - 2 * t); let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const layer = (px, py) => { const g = new Float32Array(px * py); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const fx = x / N * px, fy = y / N * py, i = fx | 0, j = fy | 0, a = ease(fx - i), b = ease(fy - j), q = (u, v) => g[(v % py) * px + (u % px)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
    const fbm = (k, o) => { const L = []; for (let i = 0; i < o; i++) L.push(layer(k << i, k << i)); return (x, y) => { let v = 0, a = 0.5, t = 0; for (const l of L) { v += l(x, y) * a; t += a; a *= 0.5; } return v / t; }; };
    const A = fbm(6, 5), D = fbm(5, 5), g1 = layer(128, 128), g2 = layer(64, 64), b1 = layer(6, 96), b2 = layer(14, 48), b3 = layer(3, 128); const con = (v, k) => clamp((v - 0.5) * k + 0.5, 0, 1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4; d[o] = con(A(x, y), 1.9) * 255; d[o + 1] = clamp(g1(x, y) * 0.5 + g2(x, y) * 0.2 + rnd() * 0.3, 0, 1) * 255; d[o + 2] = clamp(b1(x, y) * 0.45 + b2(x, y) * 0.3 + b3(x, y) * 0.25, 0, 1) * 255; d[o + 3] = con(D(x, y), 1.9) * 255; }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
  }
  // long pale hairs in the paper
  makeFibre() {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round'; let s = 777; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 620; i++) { const x = rnd() * N, y = rnd() * N, a = rnd() * 6.28, l = 20 + rnd() * 90, b = (rnd() - 0.5) * 50, v = rnd() < 0.55 ? 190 : 84; g.strokeStyle = `rgba(${v},${v},${v},${0.12 + rnd() * 0.35})`; g.lineWidth = 0.6 + rnd() * 1.3; for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 - Math.sin(a) * b, y + oy + Math.sin(a) * l * 0.5 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } }
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t;
  }

  size(w, h, dpr) {
    const gl = this.gl, W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); this.cw = w; this.ch = h; this.dpr = dpr; if (this.W === W && this.H === H) return; this.W = W; this.H = H; this.canvas.width = W; this.canvas.height = H;
    if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tex); gl.deleteRenderbuffer(this.rb); } const L = Math.floor(Math.log2(Math.max(W, H))) + 1; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, Math.min(5, L), gl.RGBA8, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, W, H); this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.rb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // view: middle x, y, and how many units wide and tall
  begin(view) { const gl = this.gl; this.view = view; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.W, this.H); gl.clearColor(...PAPER, 1); gl.clearStencil(0); gl.stencilMask(255); gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); this.cur = null; this.sid = 0; }
  use(p, par = 1, parY = par, dy = 0) { const gl = this.gl, v = this.view, u = p.u; if (this.cur !== p) { gl.useProgram(p.p); this.cur = p; gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.noise, 0); gl.uniform4f(u.wind, this.time, this.gust, 0, 0); if (u.paper) gl.uniform3f(u.paper, ...PAPER); gl.uniform1f(u.wash, p === this.wash ? 1 : 0); gl.uniform1f(u.px, this.W / v.w); } gl.uniform4f(u.cam, v.x * par, v.y * parY + dy, 2 / v.w, 2 / v.h); }
  draw(b, p, par, parY, dy) { if (!b.n) return; const gl = this.gl; this.use(p, par, parY, dy); gl.bindVertexArray(b.va); gl.drawElements(gl.TRIANGLES, b.n, gl.UNSIGNED_INT, 0); }
  now(m, p = this.brush, par, parY, dy) { if (!m.m) return; this.fill(this.dyn, m, true); this.draw(this.dyn, p, par, parY, dy); }
  // body colour goes on once, however many limbs cross
  once(m) { const gl = this.gl; if (!m.m) return; this.sid = this.sid % 254 + 1; gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.NOTEQUAL, this.sid, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); this.now(m); gl.disable(gl.STENCIL_TEST); }

  // soak it into the paper and show it
  finish(bloom, border) {
    const gl = this.gl, v = this.view; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.BLEND); gl.useProgram(this.sheet.p); this.cur = null; const u = this.sheet.u; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.fibre); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.uniform1i(u.scene, 1); gl.uniform1i(u.noise, 0); gl.uniform1i(u.fibre, 2); gl.uniform4f(u.view, v.x, v.y, v.w, v.h); gl.uniform3f(u.paper, ...PAPER); gl.uniform4f(u.bloom, bloom.x, bloom.y, bloom.r, bloom.done ? 1 : 0); gl.uniform4f(u.edge, border, 0, 0, this.ch); gl.uniform1f(u.ratio, this.cw / v.w); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
  }
  // one roller at a place across the screen (in css pixels); side 1 opens to the right
  roller(x, r, side, turn, border) { const gl = this.gl, u = this.roll.u; gl.useProgram(this.roll.p); this.cur = null; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.noise, 0); gl.uniform4f(u.R, x, r, 0, 0); gl.uniform4f(u.S, border, 0, side, 0); gl.uniform2f(u.res, this.cw, this.ch); gl.uniform3f(u.paper, ...PAPER); gl.uniform1f(u.turn, turn); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  // marks on top of everything, in css pixels
  over(m) { if (!m.m) return; const v = this.view; this.view = { x: this.cw / 2, y: this.ch / 2, w: this.cw, h: this.ch }; this.cur = null; this.now(m); this.view = v; this.cur = null; }
}
