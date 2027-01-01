// The surface: painted once on the graphics card when the page opens (grass, earth,
// leaf litter, rock, sand, snow, tarmac, crops), then laid over the shape of the land.
import { T, U, share, AIR } from './kit.js';
import { FIELD } from './land.js';

const PAINT = `precision highp float; varying vec2 vUv; uniform float uL;
  float h1(vec2 p,float n){ p=mod(p,n); return fract(sin(dot(p,vec2(127.1,311.7))+n)*43758.5453); } vec2 h2(vec2 p,float n){ return vec2(h1(p,n),h1(p+37.,n+0.)); }
  float vn(vec2 p,float n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i,n),h1(i+vec2(1,0),n),f.x),mix(h1(i+vec2(0,1),n),h1(i+vec2(1,1),n),f.x),f.y); }
  float fb(vec2 u,float n){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=vn(u*n,n)*a; n*=2.; a*=.5; } return s/.97; }
  vec3 vor(vec2 p,float n){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),o=h2(i+g,n); float d=length(g+o-f); if(d<a){b=a;a=d;id=h1(i+g+5.,n);} else if(d<b)b=d; } return vec3(a,b-a,id); }
  // strokes laid every which way, each over the last
  vec3 blades(vec2 u,float n,float L,float W){ float hh=0.,sh=.35,id=.5; for(int k=0;k<5;k++){ vec2 q=u*n+float(k)*vec2(.37,.61)*n; vec2 i=floor(q); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); float r=h1(g+float(k)*13.,n),a=r*6.283,s=h1(g+float(k)*7.+3.,n); vec2 d=q-g-h2(g+float(k)*3.,n); float c=cos(a),e=sin(a); d=vec2(d.x*c+d.y*e,-d.x*e+d.y*c); d.y+=d.x*d.x*(s-.5)*1.4; float t=d.x/L+.5; if(t>0.&&t<1.){ float w=W*(1.-t*t); float m=smoothstep(w,w*.5,abs(d.y)); float z=(float(k)+s)/5.; if(m>.0){ float hz=z*(.4+.6*t); if(hz*m>hh*.92){ hh=mix(hh,hz,m); sh=mix(sh,(.35+.65*t)*(.65+.5*s),m); id=mix(id,s,m); } } } } } return vec3(hh,sh,id); }
  void main(){ vec2 u=vUv; vec3 c=vec3(.5); float h=.5; int L=int(uL+.5);
    if(L==0){ vec3 b=blades(u,58.,1.15,.17); h=b.x*.7; float v=fb(u,5.); c=mix(vec3(.30,.34,.24),vec3(.72,.68,.44),b.z*b.z)*(.52+.62*b.y)*(.75+.5*v); }
    else if(L==1){ float n=fb(u,8.),m=fb(u+.3,32.); vec3 v=vor(u*22.,22.); float st=smoothstep(.34,.20,v.x)*step(.62,v.z); h=n*.5+m*.25+st*.4; c=vec3(.52,.49,.46)*(.55+.55*n+.35*m); c=mix(c,vec3(.54,.52,.49)*(.55+.55*v.z)*(1.1-v.x),st); }
    else if(L==2){ float n=fb(u,6.); h=n*.4; c=vec3(.34,.31,.27)*(.5+.8*n); for(int k=0;k<3;k++){ float N=14.+float(k)*4.; vec2 q=u*N+float(k)*.4; vec2 i=floor(q); vec2 o=h2(i+float(k)*9.,N)*.5+.25; float a=h1(i+3.+float(k),N)*6.28,r=h1(i+8.,N); vec2 d=fract(q)-o; d=vec2(d.x*cos(a)+d.y*sin(a),-d.x*sin(a)+d.y*cos(a)); float e=length(d*vec2(1.,2.1)); float m=smoothstep(.24,.21,e)*step(.25,r); vec3 lf=mix(vec3(.60,.42,.22),vec3(.74,.62,.36),r)*(.7+.5*smoothstep(.0,.03,abs(d.y))); lf=mix(lf,vec3(.42,.50,.28),step(.8,r)); c=mix(c,lf*(.65+1.2*(d.x+.24)),m); h=mix(h,.45+.15*float(k)+d.x*.5,m); } }
    else if(L==3){ vec2 w=u+vec2(fb(u,4.),fb(u+.5,4.))*.10; vec3 v=vor(w*7.,7.),v2=vor(w*19.+.5,19.); float n=fb(u,7.),m=fb(u*vec2(1.,1.),28.); float cr=smoothstep(0.,.05,v.y+.05*m),c2=smoothstep(0.,.16,v2.y+.06*m); float ly=fb(vec2(u.x*1.,u.y*3.),5.),be=.5+.5*sin((u.y*9.+ly*2.4)*6.283); h=(.35+.65*v.z)*.35*cr+.22*c2*v2.z+.30*m+.22*be; c=vec3(.52)*(.60+.16*v.z+.16*v2.z+.50*(m-.4)+.22*be*ly)*mix(.74,1.,cr)*mix(.86,1.,c2); c*=mix(vec3(1.04,1.,.95),vec3(.95,1.,1.05),n); }
    else if(L==4){ float n=fb(u,5.),m=fb(u+.4,24.); float r=sin((u.y*17.+n*2.6+.6*sin(u.x*6.283*2.)+.3*m)*6.283); r=.5+.5*r; float am=smoothstep(.40,.62,fb(u+.7,3.)); float g=h1(floor(u*512.),512.); vec3 v=vor(u*26.,26.); float st=smoothstep(.22,.12,v.x)*step(.86,v.z); h=mix(m*.5,r*.35+n*.3,am)+st*.35; c=vec3(.50,.49,.47)*(.86+.10*r*am+.16*(g-.5)+.26*(n-.5)+.16*(m-.5)); c=mix(c,vec3(.46,.42,.38)*(.7+.6*v.z),st); }
    else if(L==5){ float n=fb(u,4.),m=fb(u*vec2(1.,1.)+.2,16.); float g=h1(floor(u*512.),512.); h=n*.7+m*.3; c=vec3(.50,.505,.515)*(.90+.12*n+.08*m)+step(.988,g)*.12; }
    else if(L==6){ vec3 v=vor(u*64.,64.); float n=fb(u,5.); h=.5+.3*v.z*(1.-v.x); c=vec3(.5)*(.72+.42*v.z*(1.-v.x*.6)+.30*(n-.5)); vec2 q=u*3.+fb(u,6.)*.22; vec3 k=vor(q,3.); c*=mix(.62,1.,smoothstep(.0,.014,k.y)); }
    else { float row=abs(fract(u.x*8.)-.5)*2.; vec3 b=blades(u.yx,26.,1.1,.10); h=b.x*(1.-row*.6); c=mix(vec3(.40,.36,.27),vec3(.70,.64,.42),b.z)*(.4+.9*b.y)*(1.-.45*smoothstep(.55,1.,row)); }
    gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),h); }`;

export function paint(renderer, size = 512) {
  const n = 8, rt = new T.WebGLArrayRenderTarget(size, size, n, { type: T.UnsignedByteType, format: T.RGBAFormat, depthBuffer: false }); const t = rt.texture; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = false;
  const m = new T.ShaderMaterial({ uniforms: { uL: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: PAINT, depthTest: false }), s = new T.Scene(), c = new T.Camera(); const q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  for (let i = 0; i < n; i++) { m.uniforms.uL.value = i; renderer.setRenderTarget(rt, i); renderer.render(s, c); } renderer.setRenderTarget(null);
  const gl = renderer.getContext(), h = renderer.properties.get(t).__webglTexture; renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.state.unbindTexture(); m.dispose(); return t;
}

/* ---------- tiles: near ones small, far ones large, all drawn at once */
const N = 32, M = 64, ROOT = 1024, SPLIT = 1.2, LAYERS = 300;
export class Ground {
  constructor(scene, renderer, jobs, { reach = 3400 } = {}) {
    this.jobs = jobs; this.reach = reach; this.tiles = new Map(); this.free = Array.from({ length: LAYERS }, (_, i) => LAYERS - 1 - i); this.show = []; this.v = new T.Vector3(); this.box = new T.Box3(); this.fr = new T.Frustum(); this.pm = new T.Matrix4();
    const V = N + 1, arr = (Q, w, h, f, ty, flt) => { const t = new T.DataArrayTexture(new Q(w * h * LAYERS * (f === T.RGFormat ? 2 : 4)), w, h, LAYERS); t.format = f; t.type = ty; t.minFilter = t.magFilter = flt; t.needsUpdate = true; return t; };
    this.tH = arr(Float32Array, V, V, T.RGFormat, T.FloatType, T.NearestFilter); this.tN = arr(Uint8Array, M + 1, M + 1, T.RGBAFormat, T.UnsignedByteType, T.LinearFilter); this.tW = [0, 1].map(() => arr(Uint8Array, V, V, T.RGBAFormat, T.UnsignedByteType, T.NearestFilter));
    // one sheet, with a skirt to hide the joins
    const P = [], I = [], id = (i, j) => j * V + i; for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) P.push(i, 0, j); for (let c = 0; c < N; c += 8) for (let j = 0; j < N; j++) for (let i = c; i < c + 8; i++) I.push(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1));   // narrow columns, so corners are worked out once
    const flat = I.length, rim = []; for (let i = 0; i < N; i++) rim.push([i, 0]); for (let j = 0; j < N; j++) rim.push([N, j]); for (let i = N; i > 0; i--) rim.push([i, N]); for (let j = N; j > 0; j--) rim.push([0, j]); const s0 = P.length / 3; for (const [i, j] of rim) P.push(i, 1, j); rim.forEach(([i, j], k) => { const k2 = (k + 1) % rim.length, a = id(i, j), b = id(...rim[k2]), c = s0 + k, d = s0 + k2; I.push(a, b, c, b, d, c); });
    const make = (water) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(water ? I.slice(0, flat) : I); const a = new T.InstancedBufferAttribute(new Float32Array(LAYERS * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute('aT', a); g.instanceCount = 0; return g; };
    this.g = make(false); this.gw = make(true); const land = landMat(this, paint(renderer)), sea = seaMat(this); this.u = land.u;
    this.mesh = new T.Mesh(this.g, land.m); this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; this.water = new T.Mesh(this.gw, sea); this.water.renderOrder = 2; for (const m of [this.mesh, this.water]) { m.frustumCulled = false; scene.add(m); }
  }
  key(x, z, s) { return s + ':' + x + ',' + z; }
  take(d) { const t = this.tiles.get(d.id); if (!t) return; t.wait = false; if (t.dead || !this.free.length) { this.tiles.delete(d.id); return; }
    const l = (t.layer = this.free.pop()), V = (N + 1) ** 2; this.tH.image.data.set(d.hm, l * V * 2); this.tN.image.data.set(d.nm, l * (M + 1) ** 2 * 4); this.tW[0].image.data.set(d.wt.subarray(0, V * 4), l * V * 4); this.tW[1].image.data.set(d.wt.subarray(V * 4), l * V * 4); for (const x of [this.tH, this.tN, ...this.tW]) { x.addLayerUpdate(l); x.needsUpdate = true; } t.lo = d.lo; t.hi = d.hi; t.ready = true; }
  // walk the tree: show the finest tiles that have arrived
  update(cam, camera) {
    this.show.length = 0; this.frame = (this.frame || 0) + 1; const cx = cam.x, cz = cam.z, far = this.reach, want = [], ask = (x, z, s, d) => { const k = this.key(x, z, s); let t = this.tiles.get(k); if (!t) { t = { k, x, z, s, d, seen: 0 }; this.tiles.set(k, t); } if (!t.ready && !t.wait) { t.d = d; want.push(t); } t.seen = this.frame; return t; };
    const dist = (x, z, s) => { const dx = Math.max(x - cx, 0, cx - x - s), dz = Math.max(z - cz, 0, cz - z - s); return Math.sqrt(dx * dx + dz * dz); };
    const walk = (x, z, s) => { const d = dist(x, z, s), t = ask(x, z, s, d); if (s > 64 && d < s * SPLIT) { const h = s / 2, kids = [[x, z], [x + h, z], [x, z + h], [x + h, z + h]]; let ok = true; for (const [a, b] of kids) if (!ask(a, b, h, dist(a, b, h)).ready) ok = false; if (ok) { for (const [a, b] of kids) walk(a, b, h); return; } } if (t.ready) this.show.push(t); };
    for (let z = Math.floor((cz - far) / ROOT) * ROOT; z < cz + far; z += ROOT) for (let x = Math.floor((cx - far) / ROOT) * ROOT; x < cx + far; x += ROOT) if (dist(x, z, ROOT) < far) walk(x, z, ROOT);
    want.sort((a, b) => (b.s === ROOT) - (a.s === ROOT) || a.d - b.d); for (const t of want) { if (this.jobs.busy > 5) break; t.wait = true; this.jobs.send({ k: 'tile', id: t.k, x: t.x, z: t.z, size: t.s }); }
    if (this.frame % 30 === 0) for (const [k, t] of this.tiles) if (this.frame - t.seen > 90 && !t.wait) { if (t.ready) this.free.push(t.layer); this.tiles.delete(k); }
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const o = this.o ??= new T.Vector3(); o.set(Math.round(cx / 1024) * 1024, 0, Math.round(cz / 1024) * 1024); let n = 0, w = 0; const a = this.g.attributes.aT, b = this.gw.attributes.aT;
    this.show.sort((p, q) => dist(p.x, p.z, p.s) - dist(q.x, q.z, q.s)); for (const t of this.show) { this.box.min.set(t.x, Math.min(t.lo, 0) - 2, t.z); this.box.max.set(t.x + t.s, Math.max(t.hi, 0) + 2, t.z + t.s); if (!this.fr.intersectsBox(this.box)) continue; a.array.set([t.x - o.x, t.z - o.z, t.s, t.layer], n++ * 4); if (t.lo < 0.4) b.array.set([t.x - o.x, t.z - o.z, t.s, t.layer], w++ * 4); }
    this.g.instanceCount = n; this.gw.instanceCount = w; a.needsUpdate = b.needsUpdate = true; this.mesh.position.copy(o); this.water.position.copy(o); this.mesh.visible = n > 0; this.water.visible = w > 0; this.waiting = want.length;
  }
}
const SHAPE = `
  attribute vec4 aT; uniform highp sampler2DArray uTH; uniform sampler2DArray uW0,uW1; varying vec2 vTu; varying float vTl; varying vec4 vA,vB; varying float vGh;
  vec3 lay(out float hh){ ivec3 q=ivec3(int(position.x+.5),int(position.z+.5),int(aT.w+.5)); vec2 h=texelFetch(uTH,q,0).rg; vA=texelFetch(uW0,q,0); vB=texelFetch(uW1,q,0); vec2 xz=aT.xy+position.xz*(aT.z/${N}.); float d=length((modelMatrix*vec4(xz.x,0.,xz.y,1.)).xz-cameraPosition.xz), m=aT.z>${ROOT - 1}.?0.:smoothstep(1.6*aT.z,2.35*aT.z,d); hh=mix(h.x,h.y,m); vTu=(position.xz+.0)/${N}.; vTl=aT.w; vGh=hh; return vec3(xz.x,hh,xz.y); }`;
const share3 = (g) => ({ uTH: { value: g.tH }, uTN: { value: g.tN }, uW0: { value: g.tW[0] }, uW1: { value: g.tW[1] } });

function landMat(g, tex) {
  const u = { ...share3(g), uG: { value: tex } }, m = new T.MeshLambertMaterial({ color: '#fff' }); m.fog = false;
  const SUNLIT = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, share({}), u);
    s.vertexShader = 'varying vec3 vHz; varying vec2 vWp;\n' + SHAPE + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.); float hh; vec3 lp=lay(hh);').replace('#include <begin_vertex>', 'vec3 transformed=lp; transformed.y-=position.y*aT.z*.05;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vHz=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz; vWp=aT.xy+position.xz*(aT.z/32.)+mod(modelMatrix[3].xz,4096.);');
    s.fragmentShader = 'varying vec3 vHz; varying vec2 vWp; float gSun=1.;\n' + AIR + `
      uniform sampler2DArray uTN,uG; varying vec2 vTu; varying float vTl; varying vec4 vA,vB; varying float vGh; vec3 gN; float gWet=0.,gSnow=0.;
      vec4 N(vec2 p){ return texture2D(uNoise,p/4096.); }
      float hs(ivec2 v,int s){ uint h=uint(v.x)*374761393u^uint(v.y)*668265263u^uint(s+11)*1274126177u; h=(h^(h>>13))*1274126177u; h^=h>>16; return float(h)/4294967296.; }
      vec3 G(vec2 p,int l,vec2 a,vec2 b){ vec3 c=textureGrad(uG,vec3(p,float(l)),a,b).rgb; return c*c*2.; }
      #define LAY(l,w,t) if((w)>.02){ wt+=(w); alb+=(w)*(t)*G(q,l,qx,qy)*mix(vec3(1.),G(q*.147,l,qx*.147,qy*.147),.55); if((w)>top){ top=(w); ly=l; } }
      ` + s.fragmentShader
      .replace('#include <color_fragment>', `
      { vec2 p=vWp; vec4 tn=texture(uTN,vec3((vTu*64.+.5)/65.,floor(vTl+.5))); vec3 n; n.xz=tn.xy*2.-1.; n.y=sqrt(max(.02,1.-dot(n.xz,n.xz))); float far=length(vHz),slope=1.-n.y,h=vGh; vec4 A=vA,B=vB;
        float big=N(p*23.).r,mid=N(p*79.+300.).g,fin=N(p*351.).b,gr=N(p*1270.).a; float up=h+(mid-.5)*9.+(fin-.5)*4.;
        vec2 q=p*(512./4096.),qx=dFdx(q),qy=dFdy(q); float wt=0.,top=0.; vec3 alb=vec3(0.); int ly=0;
        float rock=smoothstep(.20,.36,slope+(fin-.5)*.10+(mid-.5)*.06), bank=smoothstep(2.4,.9,h+(mid-.5)*1.6)*(1.-A.z);
        float live=1.-rock;
        // farmland: a quilt of fields
        if(A.x>.01){ float k=6.2831853/4096.; float wx=p.x+17.*sin(p.y*k*9.+1.)+8.*sin(p.y*k*23.),wz=p.y+15.*sin(p.x*k*11.)+6.*sin(p.x*k*29.+2.); float fu=wx*40./4096.; int i=int(floor(fu)); int im=((i%40)+40)%40; float fv=wz*52./4096.+hs(ivec2(im,3),5); int j=int(floor(fv)); int jm=((j%52)+52)%52; vec2 f=vec2(fu-float(i),fv-float(j)); float e=min(min(f.x,1.-f.x)*102.4,min(f.y,1.-f.y)*78.77),kd=hs(ivec2(im,jm),9),tu=hs(ivec2(im,jm),12);
          vec3 past=mix(vec3(.155,.200,.055),vec3(.285,.265,.095),smoothstep(.30,.72,big*.6+mid*.4)); vec3 t=past; int l=0; float al=(tu>.5?f.x*102.4:f.y*78.77), lines=1.;
          if(kd<.30){ t=mix(vec3(.56,.42,.16),vec3(.47,.36,.15),tu); l=7; } else if(kd<.44){ t=mix(vec3(.235,.150,.092),vec3(.300,.205,.130),tu); l=1; lines=.88+.17*sin(al*5.4+(mid-.5)*2.)*(1.-smoothstep(70.,240.,far))+.10*sin(al*.62)*(1.-smoothstep(200.,700.,far)); } else if(kd<.50){ t=vec3(.50,.45,.085); l=7; } else if(kd<.64){ t=mix(vec3(.115,.190,.045),vec3(.165,.215,.075),tu); l=7; }
          if(kd<.64){ float tr=abs(fract(al/18.)-.5)*18.; lines*=1.-.28*smoothstep(1.5,1.1,abs(tr-1.6))*step(tr,3.2)*(1.-smoothstep(260.,700.,far)); }
          float ed=smoothstep(3.0,4.2,e+(fin-.5)*2.); float wild=smoothstep(3.,8.,h)*(1.-smoothstep(.09,.17,slope))*smoothstep(.75,.45,B.w*1.0); ed*=wild; t=mix(past*.82,t*lines*(.88+.24*mid),ed); float a=A.x*live*(1.-bank); LAY(l,a*ed,t) LAY(0,a*(1.-ed),past*.85) }
        if(A.y>.01){ float a=A.y*live*(1.-bank),can=smoothstep(500.,1100.,far); vec3 t=mix(vec3(.115,.090,.050),vec3(.090,.115,.040),smoothstep(.35,.65,mid)); LAY(2,a*(1.-can),t) LAY(0,a*can,mix(vec3(.052,.080,.028),vec3(.110,.125,.044),big*.5+fin*.5)) }
        if(A.z>.01){ vec2 s=mod(p,64.); vec2 dd=min(s,64.-s); float st=min(dd.x,dd.y); bool ax=dd.x<dd.y; float along=ax?p.y:p.x,cr=max(dd.x,dd.y); float road=smoothstep(7.05,6.95,st); vec3 tar=vec3(.085,.088,.095)*(.85+.3*mid), pv=vec3(.42,.395,.355)*(.84+.32*mid); vec2 tl=abs(fract(p*vec2(.8,.8))-.5); pv*=1.-.25*smoothstep(.46,.5,max(tl.x,tl.y))*(1.-smoothstep(30.,110.,far)); vec3 t=mix(pv,tar,road); t=mix(t,vec3(.52,.50,.46),smoothstep(.30,.18,abs(st-7.15))); float mk=1.-smoothstep(150.,420.,far); float nx=step(8.4,cr); float d=max(smoothstep(.16,.10,abs(st-.0))*step(.5,fract(along*.125))*nx, max(smoothstep(.12,.07,abs(st-3.4))*step(.72,fract(along*.125))*nx, step(8.6,cr)*step(cr,11.4)*step(st,6.2)*step(.5,fract(st*.8+.25)))); t=mix(t,vec3(.62,.60,.54)*(.7+.5*fin),d*mk*(.55+.4*gr)); { ivec2 bk=ivec2(floor(p/64.)); bk=((bk%64)+64)%64; if(hs(bk,32)<.13){ float pk=smoothstep(12.2,12.6,st); float pth=smoothstep(1.5,1.2,abs(length(mod(p,64.)-32.)-11.)); float dg=abs(dd.x-dd.y); pth=max(pth,smoothstep(1.6,1.3,dg)*step(11.,length(mod(p,64.)-32.))); t=mix(t,mix(vec3(.130,.190,.050),vec3(.46,.42,.35),pth)*(.8+.4*mid),pk); } } float g=A.z*(1.-rock)*smoothstep(.30,.55,A.z+(mid-.5)*.2); LAY(6,g,t) LAY(0,A.z*(1.-smoothstep(.30,.55,A.z+(mid-.5)*.2)),vec3(.17,.20,.07)) if(road>.5&&h<40.) gWet=.18*g*smoothstep(.55,.75,big); }
        float yy=h+(N(p*47.).r-.5)*10.; vec4 sa=texture2D(uNoise,vec2(.21,yy*.0135)),sb=texture2D(uNoise,vec2(.67,yy*.055)); vec3 red=mix(vec3(.365,.170,.098),vec3(.56,.335,.215),smoothstep(.25,.75,sa.b)); red=mix(red,vec3(.68,.52,.39),smoothstep(.62,.80,sb.b)*.60); red*=.80+.40*sb.g;
        if(A.w>.01){ vec3 sn=mix(vec3(.56,.310,.175),vec3(.45,.225,.125),mid); sn=mix(sn,vec3(.19,.19,.085),smoothstep(.60,.72,N(p*190.).b)*.55); sn=mix(sn,vec3(.20,.21,.07),smoothstep(.62,.95,B.w)*.7*step(h,14.)); LAY(4,A.w*live,sn) }
        if(B.x>.01){ float gs=smoothstep(2.2,4.5,up*.5+h*.5)*(1.-rock); LAY(4,B.x*(1.-rock)*(1.-gs),mix(vec3(.66,.57,.41),vec3(.55,.46,.32),mid)) LAY(0,B.x*gs,mix(vec3(.130,.175,.055),vec3(.26,.25,.10),big)) }
        float snow=B.y*smoothstep(44.,72.,up)*smoothstep(.62,.40,slope); if(B.y>.01){ float a=B.y*live*(1.-bank); float sc=smoothstep(28.,56.,up); LAY(0,a*(1.-sc),mix(vec3(.140,.165,.060),vec3(.235,.215,.095),big)) LAY(1,a*sc,vec3(.33,.32,.31)) }
        if(B.z>.01){ float a=B.z*live; float wd=smoothstep(1.3,.25,h); vec3 t=mix(mix(vec3(.195,.200,.070),vec3(.330,.235,.105),smoothstep(.35,.65,big)),vec3(.185,.150,.105),wd*.8); LAY(0,a*(1.-wd),t) LAY(1,a*wd,t) }
        if(bank>.01){ float a=bank*live*(A.x+A.y+B.y*.8); LAY(1,a,mix(vec3(.36,.30,.21),vec3(.27,.22,.15),mid)) }
        if(rock>.01){ vec3 gy=mix(vec3(.235,.230,.225),vec3(.360,.340,.315),big*.6+fin*.4); vec3 pal=mix(vec3(.50,.465,.40),vec3(.40,.37,.33),sa.b); vec3 rc=gy*(A.x+A.y+A.z+B.y+B.z)+red*A.w+pal*B.x; rc*=.78+.44*fin; vec2 an=abs(n.xz); float sd=smoothstep(-.12,.12,an.x-an.y+(fin-.5)*.2); vec2 qa=vec2(p.x,h*1.15)*.11,qb=vec2(p.y,h*1.15)*.11; vec2 ax=dFdx(qa),ay=dFdy(qa),bx=dFdx(qb),by=dFdy(qb); vec3 rk=vec3(0.); if(sd<.98) rk+=(1.-sd)*G(qa,3,ax,ay)*mix(vec3(1.),G(qa*.21,3,ax*.21,ay*.21),.6); if(sd>.02) rk+=sd*G(qb,3,bx,by)*mix(vec3(1.),G(qb*.21,3,bx*.21,by*.21),.6); wt+=rock; alb+=rock*rc*rk; if(rock>top){ top=rock; ly=3; if(sd>.5){ q=qb; qx=bx; qy=by; } else { q=qa; qx=ax; qy=ay; } } }
        vec3 c=alb/max(wt,.001);
        // the year goes over it: wheat is green in spring, grass is straw in autumn, and in winter there is snow lying
        { float soil=(1.-rock)*(1.-bank),veg=soil*(A.x+A.y*.8+B.y+B.z*.7+B.x*.5),lm=dot(c,vec3(.25,.62,.13)),gold=clamp((c.r-c.b)*4.2-.45,0.,1.)*A.x*soil,grn=clamp((c.g-c.r)*16.+.75,0.,1.)*veg;
          c=mix(c,lm*vec3(.60,1.16,.34),gold*(uYear.x*.82)); c*=mix(vec3(1.),vec3(.84,1.13,.78),grn*uYear.x); c=mix(c,lm*vec3(1.42,1.02,.42),grn*uYear.z*.62); c=mix(c,lm*vec3(1.22,.98,.66),gold*uYear.z*.55);
          c=mix(c,lm*vec3(1.08,1.02,.82),(grn*.75+gold*.8)*uYear.w); float lie=uYear.w*(1.-smoothstep(.10,.34,slope))*(A.x+A.y*.75+B.y*.9+B.z*.45+A.z*.30*(1.-gWet))*smoothstep(1.2,3.5,h); if(lie>.01) snow=max(snow,smoothstep(.60,.34,mid*.45+big*.35+fin*.20+(1.-lie)*.55)*.90*min(1.,lie*1.6)); }
        if(snow>.01){ vec3 sc=vec3(.86,.89,.94)*G(q,5,qx,qy); c=mix(c,sc,snow); gSnow=snow; if(snow>.6) ly=5; }
        // close to, the surface has its own relief
        float nr=1.-smoothstep(40.,190.,far); if(nr>0.){ float o=1./340.; float h0=textureGrad(uG,vec3(q,float(ly)),qx,qy).a,hx=textureGrad(uG,vec3(q+vec2(o,0.),float(ly)),qx,qy).a,hz=textureGrad(uG,vec3(q+vec2(0.,o),float(ly)),qx,qy).a; n=normalize(n+vec3(h0-hx,0.,h0-hz)*nr*(ly==5?.7:ly==0||ly==7?.55:1.5)); c*=mix(1.,.62+.62*h0,nr*.8); }
        vec2 bm=(texture2D(uBump,p*(ly==3?97.:41.)/4096.).rg*2.-1.); n=normalize(n+vec3(bm.x,0.,bm.y)*(rock*.34+snow*.16+.07)*(1.-smoothstep(500.,1800.,far)*.6));
        c*=.55+.90*tn.b; c*=mix(1.,.46,smoothstep(.55,.05,h)*(1.-A.z*.6)); if(h<0.) c*=mix(vec3(1.),vec3(.35,.62,.62),smoothstep(0.,-7.,h));
        gN=n; diffuseColor.rgb=c; }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(gN,0.)).xyz); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_begin>', 'gSun=cloudShade(vWp);\n' + SUNLIT)
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vHz); float fr=pow(1.-max(0.,dot(-V,gN)),4.); outgoingLight+=diffuseColor.rgb*uGlow*pow(max(dot(V,uSun),0.),3.)*.30*gSun*(1.-gSnow*.4); if(gWet>0.) outgoingLight=mix(outgoingLight,around(reflect(V,gN)),gWet*fr*2.); if(gSnow>0.){ float sp=step(.985,texture2D(uNoise,vWp*1.7).a); outgoingLight+=gSnow*uGlow*sp*pow(max(0.,dot(normalize(uSun-V),gN)),12.)*1.2*gSun; } }
        outgoingLight=air(outgoingLight,vHz);\n#include <opaque_fragment>`);
  };
  return { m, u };
}

function seaMat(g) {
  return new T.ShaderMaterial({ transparent: true, uniforms: share({ ...share3(g) }),
    vertexShader: `varying vec3 vHz; varying vec2 vWp; ${SHAPE}
      uniform float uTime; void main(){ float hh; vec3 p=lay(hh); vWp=aT.xy+position.xz*(aT.z/32.)+mod(modelMatrix[3].xz,4096.); p.y=0.; vec4 m=modelViewMatrix*vec4(p,1.); vHz=(vec4(m.xyz,0.)*viewMatrix).xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec3 vHz; varying vec2 vWp; varying vec2 vTu; varying float vTl; varying vec4 vA,vB; varying float vGh; ${AIR}
      vec2 B(vec2 p){ return texture2D(uBump,p/4096.).rg*2.-1.; } vec2 S(vec2 p){ return texture2D(uBump,p/4096.).ba*2.-1.; }
      void main(){ float d=-vGh; if(d<-.6) discard; vec2 p=vWp; float t=uTime,far=length(vHz); vec3 V=vHz/far; float open=clamp(vB.x*1.2,0.,1.)*smoothstep(1.,9.,d);
        float calm=mix(.42,1.,open)*(1.-vB.z*.45); vec2 n=S(p*31.+vec2(t*26.,t*18.))*.32*open+B(p*61.+vec2(t*40.,t*66.))*.20*calm+B(p*143.-vec2(t*72.,-t*58.))*.17*calm+B(p*397.+vec2(-t*150.,t*120.))*.11*(1.-smoothstep(40.,260.,far)); n*=mix(1.,.38,smoothstep(120.,1300.,far));
        vec3 N=normalize(vec3(n.x,1.,n.y)); float nv=max(.0,dot(-V,N)),fr=.02+.98*pow(1.-nv,5.); vec3 R=reflect(V,N); R.y=abs(R.y)+.015; vec3 sky=around(R);
        // hills across the water darken its far edge
        float low=smoothstep(.16,.0,R.y)*(1.-open)*.55; sky=mix(sky,uGnd*.42+uHor*.10,low);
        vec3 deep=vec3(.006,.050,.072)*vB.x+vec3(.016,.046,.040)*(vA.x+vA.y+vA.z)+vec3(.022,.066,.050)*vA.w+vec3(.012,.062,.078)*vB.y+vec3(.038,.046,.024)*vB.z, shal=vec3(.055,.250,.245)*vB.x+vec3(.070,.105,.070)*(vA.x+vA.y+vA.z)+vec3(.110,.140,.090)*vA.w+vec3(.060,.200,.215)*vB.y+vec3(.115,.105,.055)*vB.z;
        float light=(.42+.75*max(uSun.y,0.))*mix(.75,1.,cloudShade(p)); vec3 body=mix(shal,deep,1.-exp(-max(d,0.)*mix(.55,.20,vB.x)))*light*1.35; float ab=1.-exp(-max(d+.12,0.)*mix(1.5,.62,max(vB.x,vB.y))); vec3 H=normalize(uSun-V); float sp=pow(max(dot(N,H),0.),420.)*5.+pow(max(dot(N,H),0.),70.)*.30;
        vec3 c=mix(body,sky,fr)+uGlow*sp*cloudShade(p)*smoothstep(.0,.25,uSun.y); body+=0.;
        float w1=texture2D(uNoise,p*97./4096.+t*.006).b,w2=texture2D(uNoise,p*260./4096.-t*.011).a; float edge=smoothstep(1.15,.10,d+(w1-.5)*1.1+.22*sin(t*.9+w1*9.+d*3.))*step(-.5,d); float foam=edge*smoothstep(.42,.62,w1*.55+w2*.45)*mix(.25,.9,clamp(vB.x+vB.y*.4+vA.w*.3,0.,1.)); float cap=open*smoothstep(.70,.82,w1*.62+texture2D(uNoise,p*37./4096.+t*.004).g*.42)*smoothstep(.40,.66,w2); foam=max(foam,cap*.55*(1.-smoothstep(300.,1000.,far)));
        c=mix(c,vec3(.80,.86,.87)*light*1.25,foam); float al=max(max(ab,fr),foam)*smoothstep(-.35,.02,d);
        gl_FragColor=vec4(air(c,vHz),al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
// the helpers in the background, sharing out the work
export class Jobs {
  constructor(on, n = 2) { this.busy = 0; this.i = 0; this.w = Array.from({ length: n }, () => { const w = new Worker(new URL('./gen.js', import.meta.url), { type: 'module' }); w.n = 0; w.onmessage = (e) => { w.n--; this.busy--; on[e.data.k](e.data); }; w.onerror = (e) => { console.error('worker', e.message, e.filename, e.lineno); this.broken = true; }; return w; }); }
  send(d) { const w = this.w.reduce((a, b) => (b.n < a.n ? b : a)); w.n++; this.busy++; w.postMessage(d); }
}
