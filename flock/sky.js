// Sky, light and air. The day turns slowly; each kind of country tints it a little,
// in proportion to how much of it is around you.
import { T, U, SUN, AIR, share } from './kit.js';
const c = (h) => new T.Color(h), lerp = (a, b, t) => a + (b - a) * t, cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
//            zenith      horizon    bounce     haze     cloud
const AIRS = [['#3f82bf', '#dde6ea', '#77713f', 0.00068, 0.50], ['#3c78b4', '#d6e2e4', '#4c5a30', 0.00080, 0.54], ['#4a86c2', '#dfe4e7', '#8d8a84', 0.00082, 0.50], ['#3a80bd', '#ece2d3', '#a5663f', 0.00060, 0.38], ['#2f7cb8', '#dbe8ec', '#1f5262', 0.00058, 0.50], ['#3772b6', '#dfe8f0', '#98a2b0', 0.00052, 0.54], ['#4d87b8', '#e8e4da', '#6a6840', 0.00088, 0.56]].map((a) => ({ top: c(a[0]), hor: c(a[1]), gnd: c(a[2]), haze: a[3], cloud: a[4] }));
// by the height of the sun: light, glow, horizon wash, strength
const HOURS = [[-0.02, '#ff9a5c', '#ff9d66', '#e9a184', 0.30], [0.10, '#ffb070', '#ffb27c', '#f0c0a0', 0.62], [0.26, '#ffd2a0', '#ffd09c', '#ecdccb', 0.88], [0.50, '#ffe8cc', '#ffe6c4', '#e2e8ea', 1.0], [1.0, '#fff2e2', '#fff0dc', '#dfe8ec', 1.05]].map((h) => [h[0], c(h[1]), c(h[2]), c(h[3]), h[4]]);
export class Sky {
  constructor(scene) {
    this.t = 0.30; this.day = 540; this.cloud = { value: 0.5 }; this.w = new Float32Array(7); this.w[0] = 1; this.a = c('#fff'); this.b = c('#fff');
    this.hemi = new T.HemisphereLight('#b4cbe2', '#77713f', 1.7); this.sun = new T.DirectionalLight('#ffe0ac', 4.4); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(1536, 1536); s.camera.near = 1; s.camera.far = 700; s.bias = -0.0006; s.normalBias = 0.12; s.radius = 2; scene.add(this.hemi, this.sun, this.sun.target);
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: share({ uCl: this.cloud }), vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uCl; ${AIR}
        float cov(vec2 p){ float a=texture2D(uNoise,p*.055+uTime*.00016).r*.50+texture2D(uNoise,p*.17+uTime*.0003).g*.28+texture2D(uNoise,p*.47).b*.14+texture2D(uNoise,p*1.3).b*.08; return a; }
        void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(airCol(d),uTop,pow(clamp(y*1.05,0.,1.),.50)); float g=max(dot(d,uSun),0.); c+=uGlow*(pow(g,900.)*7.+pow(g,60.)*.20+pow(g,8.)*.07)*smoothstep(-.08,.05,uSun.y);
          if(d.y>.004){ vec2 p=d.xz/(d.y+.10)*1.15+cameraPosition.xz*.00009; float k=1.-uCl; float a=cov(p),e=smoothstep(k,k+.20,a); vec2 l=normalize(uSun.xz+1e-4)*.16; float s=cov(p+l*.7),s2=cov(p+l*1.9); float li=clamp(.62+(a-s)*3.0+(a-s2)*1.5,0.,1.); vec3 sh=mix(uTop*.62+uHor*.34,uHor*.9,.35),w=mix(sh,vec3(1.03)*mix(vec3(1.),uGlow,.35),li); w+=uGlow*pow(g,9.)*(1.-e)*.8; float f=smoothstep(.015,.16,d.y); c=mix(c,w,e*f*.93);
            vec2 q=d.xz/(d.y+.22)*.55+cameraPosition.xz*.00003; float ci=texture2D(uNoise,vec2(q.x*.10+q.y*.05,q.y*.52)+uTime*.0001).b*.6+texture2D(uNoise,q*.21).r*.5; c=mix(c,vec3(1.)*mix(vec3(1.),uGlow,.25),smoothstep(.55,.95,ci)*.20*f*(1.-e)*smoothstep(1.,.35,d.y)); }
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.dome = new T.Mesh(new T.IcosahedronGeometry(1, 5), m); this.dome.frustumCulled = false; this.dome.renderOrder = 5; scene.add(this.dome);
  }
  update(dt, cam, w, look, span) {
    this.t += dt / this.day; const e = 1 - Math.exp(-dt * 0.7); for (let i = 0; i < 7; i++) this.w[i] += (w[i] - this.w[i]) * e;
    // round and round, low at the ends, never quite night
    const a = this.t * Math.PI * 2, y = 0.52 + 0.36 * Math.sin(a), az = a * 0.5 + 2.35, r = Math.sqrt(1 - y * y); SUN.set(Math.cos(az) * r, y, Math.sin(az) * r).normalize();
    let i = 0; while (i < HOURS.length - 2 && HOURS[i + 1][0] < y) i++; const A = HOURS[i], B = HOURS[i + 1], t = cl((y - A[0]) / (B[0] - A[0])), mix = (o, k) => o.copy(A[k]).lerp(B[k], t), low = 1 - cl((y - 0.08) / 0.42);
    U.top.value.setRGB(0, 0, 0); U.hor.value.setRGB(0, 0, 0); U.gnd.value.setRGB(0, 0, 0); let hz = 0, cd = 0, s = 0; for (let k = 0; k < 7; k++) { const v = this.w[k], p = AIRS[k]; s += v; hz += v * p.haze; cd += v * p.cloud; for (const q of ['top', 'hor', 'gnd']) { const o = U[q].value; o.r += p[q].r * v; o.g += p[q].g * v; o.b += p[q].b * v; } } for (const q of ['top', 'hor', 'gnd']) U[q].value.multiplyScalar(1 / s);
    U.hor.value.lerp(mix(this.a, 3), 0.25 + 0.55 * low); U.top.value.multiplyScalar(1 - 0.45 * low); U.gnd.value.multiplyScalar(0.5 + 0.35 * y); mix(U.glow.value, 2); U.haze.value = (hz / s) * (1 + 0.35 * low); this.cloud.value = cd / s;
    const pw = lerp(A[4], B[4], t); mix(this.sun.color, 1); this.sun.intensity = 4.5 * pw; this.hemi.color.copy(U.top.value).lerp(U.hor.value, 0.55); { const g = U.gnd.value, m = (g.r + g.g + g.b) / 3; this.hemi.groundColor.setRGB((g.r + m * 1.1) / 2, (g.g + m) / 2, (g.b + m * 0.92) / 2); } this.hemi.intensity = 2.15 - 0.25 * y; U.shade.value = 0.62;
    // shadows follow whatever is being looked at, in whole texels so they do not swim
    const q = this.sun.shadow.camera; if (q.right !== span) { q.left = q.bottom = -span; q.right = q.top = span; q.updateProjectionMatrix(); } const g = (span * 2) / 1536 * 4; const X = Math.round(look.x / g) * g, Y = Math.round(look.y / g) * g, Z = Math.round(look.z / g) * g; this.sun.target.position.set(X, Y, Z); this.sun.position.set(X + SUN.x * 320, Y + SUN.y * 320, Z + SUN.z * 320); this.sun.target.updateMatrixWorld();
  }
}
