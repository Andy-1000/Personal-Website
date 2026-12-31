// Air you can see: whirlwinds and warm columns, a thunderstorm with its rain and its
// lightning, smoke rings, and the shadow of something large under the water.
import { T, share, AIR } from './kit.js';
import { land } from './land.js';
const rr = (a, b) => a + (b - a) * Math.random(), OUT = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;
const mat = (u, vertexShader, fragmentShader, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: share(u), vertexShader, fragmentShader, ...o });

// a turning column: dust, water or warm air, according to its numbers
export class Column {
  constructor(scene) {
    const M = 36, H = 34, P = [], I = []; for (let s = 0; s < 2; s++) { const b = P.length / 3; for (let j = 0; j <= H; j++) for (let i = 0; i <= M; i++) P.push(i / M, j / H, s); for (let j = 0; j < H; j++) for (let i = 0; i < M; i++) { const a = b + j * (M + 1) + i, c = a + M + 1; I.push(a, a + 1, c, a + 1, c + 1, c); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.u = { uA: { value: 0 }, uR: { value: new T.Vector3(3, 16, 1.6) }, uH: { value: 90 }, uSp: { value: 1 }, uS: { value: new T.Vector4(3, 2, 0.6, 0.4) }, uSw: { value: 4 }, uCol: { value: new T.Color('#c9a77c') }, uSharp: { value: 0.42 }, uBody: { value: 0 } };
    this.mesh = new T.Mesh(g, mat({ ...this.u }, `uniform vec3 uR; uniform float uTime,uH,uSp,uSw; varying vec2 vQ; varying float vF,vN; varying vec3 vHz;
      void main(){ float a=position.x*6.28318,v=position.y,r=mix(uR.x,uR.y,pow(v,uR.z))*(1.-position.z*.42); r*=1.+.09*sin(a*3.+v*9.-uTime*uSp*5.)+.05*sin(a*5.-v*14.-uTime*uSp*7.); vec3 n=vec3(cos(a),0.,sin(a)),p=n*r+vec3(0.,v*uH,0.); p.xz+=vec2(sin(v*3.1-uTime*.8),cos(v*2.3-uTime*.6))*uSw*v; vec4 m=viewMatrix*modelMatrix*vec4(p,1.); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vN=length(m.xyz); vF=abs(dot(normalize((viewMatrix*vec4(n,0.)).xyz),normalize(m.xyz))); vQ=vec2(position.x+position.z*.37,v); gl_Position=projectionMatrix*m; }`,
      `uniform float uA,uSp,uSharp,uBody; uniform vec4 uS; uniform vec3 uCol; varying vec2 vQ; varying float vF,vN; varying vec3 vHz; ${AIR} void main(){ vec2 q=vec2(vQ.x*uS.x+vQ.y*uS.y-uTime*uSp*.55,vQ.y*uS.z-uTime*uS.w); float n=texture2D(uNoise,q).r*.55+texture2D(uNoise,q*vec2(3.,3.7)).b*.45, a=(uBody*(1.-.45*vQ.y)+(1.-uBody)*smoothstep(uSharp,uSharp+.34,n))*uA*smoothstep(0.,.05,vQ.y)*smoothstep(1.,.62,vQ.y)*(.25+.75*smoothstep(0.,.75,vF))*smoothstep(2.,11.,vN); if(a<.006) discard; vec3 c=uCol*(uHor*.62+uGlow*.50)*(.75+.5*n); gl_FragColor=vec4(air(c,vHz),a);${OUT}
      }`)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
  }
  look(kind) { const u = this.u; if (kind === 'warm') { u.uR.value.set(13, 21, 1); u.uH.value = 175; u.uSp.value = 0.11; u.uS.value.set(4, 5, 0.9, 0.10); u.uSw.value = 9; u.uCol.value.set('#fff0d2'); u.uSharp.value = 0.56; u.uBody.value = 0; } else if (kind === 'spout') { u.uR.value.set(3.2, 19, 2.3); u.uH.value = 118; u.uSp.value = 0.85; u.uS.value.set(3, 2, 0.5, 0.5); u.uSw.value = 9; u.uCol.value.set('#d3dfe2'); u.uSharp.value = 0.30; u.uBody.value = 0.42; } else { u.uR.value.set(3.4, 17, 1.5); u.uH.value = 92; u.uSp.value = 0.8; u.uS.value.set(3, 2, 0.5, 0.45); u.uSw.value = 6; u.uCol.value.set('#b69a7a'); u.uSharp.value = 0.30; u.uBody.value = 0.40; } }
  at(x, y, z, a) { this.mesh.visible = a > 0.004; this.mesh.position.set(x, y, z); this.u.uA.value = a; }
}

export class Storm {
  constructor(scene) {
    this.u = { uA: { value: 0 }, uWet: { value: 0 }, uB: { value: 0 }, uCam: { value: new T.Vector3() } };
    this.veil = new T.Mesh(new T.CylinderGeometry(1, 1.04, 1, 60, 1, true).translate(0, 0.5, 0), mat({ ...this.u }, 'varying vec2 vQ; varying vec3 vHz; varying float vF; void main(){ vQ=uv; vec4 m=viewMatrix*modelMatrix*vec4(position,1.); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vF=abs(dot(normalize((viewMatrix*vec4(normal,0.)).xyz),normalize(m.xyz))); gl_Position=projectionMatrix*m; }',
      `uniform float uA; varying vec2 vQ; varying vec3 vHz; varying float vF; ${AIR} void main(){ float n=texture2D(uNoise,vec2(vQ.x*22.+vQ.y*.5,vQ.y*.13+uTime*.16)).b*.38+texture2D(uNoise,vec2(vQ.x*4.+vQ.y*.3,vQ.y*.10+uTime*.04)).r*.75,a=uA*clamp(n*.9+.02,0.,1.)*smoothstep(0.,.55,vF)*smoothstep(55.,210.,length(vHz))*smoothstep(1.02,.9,vQ.y); if(a<.006) discard; gl_FragColor=vec4(air(uHor*.36+uTop*.14,vHz*.7),a*.66);${OUT}
      }`));
    this.cap = new T.Mesh(new T.IcosahedronGeometry(1, 6), mat({ ...this.u }, `uniform sampler2D uNoise; uniform float uTime; varying vec3 vP,vHz; varying float vF; void main(){ vec3 p=position; vec2 q=p.xz*.42; float n=texture2D(uNoise,q+uTime*.0012).r*.6+texture2D(uNoise,q*2.6-uTime*.001).b*.4; p*=.74+.52*n; if(p.y<0.) p.y*=.34; vP=vec3(p.y,n,position.y); vec4 m=viewMatrix*modelMatrix*vec4(p,1.); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vF=abs(dot(normalize((viewMatrix*vec4(normalize(position*vec3(.5,1.6,.5)),0.)).xyz),normalize(m.xyz))); gl_Position=projectionMatrix*m; }`,
      `uniform float uA,uB; varying vec3 vP,vHz; varying float vF; ${AIR} void main(){ float n=texture2D(uNoise,vHz.xz*.0016+vP.y).b; vec3 lo=uHor*.24+uTop*.12, hi=uHor*.74+uGlow*.22; vec3 c=mix(lo,hi,smoothstep(-.05,.75,vP.x+(vP.y-.5)*.9))*(.86+.28*n); c+=vec3(.20,.21,.30)*uB*smoothstep(.5,-.2,vP.x); float a=uA*smoothstep(.04,.42,vF+(n-.5)*.25); if(a<.006) discard; gl_FragColor=vec4(air(c,vHz*.62),a);${OUT}
      }`, { side: T.FrontSide, depthWrite: false }));
    { const N = 1500, p = new Float32Array(N * 6), e = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aE', new T.BufferAttribute(e, 1));
      this.rain = new T.LineSegments(g, mat({ ...this.u }, 'attribute float aE; uniform float uTime; uniform vec3 uCam; varying float vA; void main(){ vec3 b=vec3(46.,34.,46.),v=vec3(5.,-37.,3.),p=fract(position+v*uTime/b-uCam/b)*b-b*.5+uCam-v*aE*.030; vec4 m=viewMatrix*vec4(p,1.); vA=(1.-aE*.8)*smoothstep(24.,8.,length(m.xyz))*smoothstep(1.,4.,length(m.xyz)); gl_Position=projectionMatrix*m; }', `uniform float uWet; uniform vec3 uHor,uGlow; varying float vA; void main(){ gl_FragColor=vec4(uHor*.9+uGlow*.12,vA*uWet*.42);${OUT}
      }`)); }
    { const n = 4 * 40 * 6, g = new T.BufferGeometry(); this.bp = new Float32Array(n * 3); this.bq = new Float32Array(n * 3); g.setAttribute('position', (this.ba = new T.BufferAttribute(this.bp, 3))); g.setAttribute('aQ', (this.bb = new T.BufferAttribute(this.bq, 3)));   // across, brightness, how far down
      this.bolt = new T.Mesh(g, mat({ uB: this.u.uB, uPre: { value: 0 } }, 'attribute vec3 aQ; varying vec3 vQ; void main(){ vQ=aQ; vec4 m=viewMatrix*modelMatrix*vec4(position,1.); m.x+=aQ.x*(.34+length(m.xyz)*.0026)*(.4+aQ.y); gl_Position=projectionMatrix*m; }', `varying vec3 vQ; uniform float uB,uPre,uTime; void main(){ float x=1.-abs(vQ.x), core=pow(x,3.), run=step(vQ.z,uPre*1.15), a=max(uB*(core+x*.30)*vQ.y, step(uB,.01)*run*.34*core*vQ.y*(.45+.55*step(.45,fract(sin(floor(uTime*24.)*7.1)*91.7)))); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(.62,.66,1.),vec3(1.15,1.15,1.25),core),min(1.,a));${OUT}
      }`)); }
    for (const m of [this.veil, this.cap, this.rain, this.bolt]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 7; scene.add(m); } this.cap.renderOrder = 5.5; this.veil.renderOrder = 6; this.ca = this.cap.material.uniforms.uA = { value: 0 };
  }
  // draw the path the lightning will take; for a moment it can only just be seen
  aim(x, z) {
    const h = Math.max(0, land(x, z)), top = 214, p = this.bp, q = this.bq; let k = 0; const seg = (a, b, wa, wb, da, db) => { for (const [v, s, w, d] of [[a, -1, wa, da], [a, 1, wa, da], [b, 1, wb, db], [a, -1, wa, da], [b, 1, wb, db], [b, -1, wb, db]]) { if (k >= p.length / 3) return; p[k * 3] = v[0]; p[k * 3 + 1] = v[1]; p[k * 3 + 2] = v[2]; q[k * 3] = s; q[k * 3 + 1] = w; q[k * 3 + 2] = d; k++; } };
    const run = (a, b, n, j, w0, w1, d0, forks) => { let c = a; for (let i = 1; i <= n; i++) { const f = i / n, s = Math.sin(f * Math.PI) ** 0.5 * j, e = i === n ? b : [a[0] + (b[0] - a[0]) * f + rr(-s, s), a[1] + (b[1] - a[1]) * f + rr(-1, 1), a[2] + (b[2] - a[2]) * f + rr(-s, s)], w = (t) => w0 + (w1 - w0) * t; seg(c, e, w((i - 1) / n), w(f), d0 + (1 - d0) * (i - 1) / n, d0 + (1 - d0) * f); if (forks && Math.random() < 0.13 && i > 4 && i < n - 4) run(e, [e[0] + rr(-34, 34), e[1] - rr(26, 60), e[2] + rr(-34, 34)], 9, 3, 0.5, 0.05, f, 0); c = e; } };
    run([rr(-24, 24), h + top, rr(-24, 24)], [0, h, 0], 36, 6.5, 1, 1, 0, 1); q.fill(0, k * 3); p.fill(0, k * 3); this.bolt.position.set(x, 0, z); this.ba.needsUpdate = this.bb.needsUpdate = true; this.bh = h;
  }
  at(x, z, r, a, wet, cam) { const on = a > 0.004; this.veil.visible = this.cap.visible = on; this.veil.position.set(x, 0, z); this.veil.scale.set(r, 226, r); this.cap.position.set(x, 238, z); this.cap.scale.set(r * 1.5, 105, r * 1.5); this.u.uA.value = a; this.ca.value = a * Math.max(0, 1 - wet * 1.25); this.cap.visible = this.ca.value > 0.01; this.u.uWet.value = wet; this.rain.visible = wet > 0.01; this.u.uCam.value.copy(cam); }
  light(pre, b) { this.bolt.visible = pre > 0 || b > 0.01; this.bolt.material.uniforms.uPre.value = pre; this.u.uB.value = b; }
}

// smoke rings, standing in the air
export class Rings {
  constructor(scene) {
    const n = 14, g = new T.TorusGeometry(1, 0.115, 12, 54); this.a = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iA', this.a); this.mesh = new T.InstancedMesh(g, mat({}, `attribute vec2 iA; uniform sampler2D uNoise; uniform float uTime; varying vec2 vA,vU; varying vec3 vHz; varying float vF;
      void main(){ float n=texture2D(uNoise,vec2(uv.x*2.+iA.y,uv.y+uTime*.02)).r-.5; vec3 p=position+normal*(n*.13+.03*(1.-iA.x)); vec4 m=viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.); vA=iA; vU=uv; vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; vF=abs(dot(normalize((viewMatrix*instanceMatrix*vec4(normal,0.)).xyz),normalize(m.xyz))); gl_Position=projectionMatrix*m; }`,
      `varying vec2 vA,vU; varying vec3 vHz; varying float vF; ${AIR} void main(){ float n=texture2D(uNoise,vec2(vU.x*5.+vA.y,vU.y*1.3-uTime*.03)).b, a=vA.x*smoothstep(.0,.95,vF)*(.30+.85*n); if(a<.01) discard; gl_FragColor=vec4(air(uHor*.60+uGlow*.44,vHz),min(.86,a));${OUT}
      }`, { side: T.FrontSide }), n); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(this.mesh); this.o = new T.Vector3(); this.M = new T.Matrix4(); this.Q = new T.Quaternion(); this.E = new T.Euler(0, 0, 0, 'YXZ'); this.V = new T.Vector3(); this.S = new T.Vector3();
  }
  show(list, cam) { const o = this.o.set(Math.round(cam.x / 512) * 512, 0, Math.round(cam.z / 512) * 512); this.mesh.position.copy(o); let k = 0; for (const r of list) { if (k >= 14) break; this.M.compose(this.V.set(r.x - o.x, r.y, r.z - o.z), this.Q.setFromEuler(this.E.set(r.p, r.yaw, 0)), this.S.setScalar(r.r)); this.mesh.setMatrixAt(k, this.M); this.a.setXY(k++, r.a, r.s); } this.mesh.count = k; this.mesh.visible = k > 0; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true; }
}

// a dark shape under the surface, with the water heaving over it
export class Shade {
  constructor(scene) { this.u = { uA: { value: 0 }, uT: { value: 0 } }; this.mesh = new T.Mesh(new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2), mat({ ...this.u }, 'varying vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `uniform float uA,uT,uTime; uniform sampler2D uNoise; uniform vec3 uHor; varying vec2 vQ; void main(){ float r=length(vQ),n=texture2D(uNoise,vQ*.5+uTime*.05).b; float dark=smoothstep(.62,.18,r+(n-.5)*.25), foam=smoothstep(.16,.0,abs(r-.30-.60*uT))*smoothstep(.45,.75,n+.12*uT); vec3 c=mix(vec3(.02,.07,.09),uHor*.95,foam); gl_FragColor=vec4(c,uA*max(dark*.84,foam*.95));${OUT}
      }`)); this.mesh.renderOrder = 3; this.mesh.visible = false; scene.add(this.mesh); }
  at(x, z, r, a, t) { this.mesh.visible = a > 0.01; this.mesh.position.set(x, 0.16, z); this.mesh.scale.set(r, 1, r); this.u.uA.value = a; this.u.uT.value = t; }
}
