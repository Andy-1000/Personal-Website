// Birds in the air. One draw per kind and level of detail; the wingbeat is worked
// out on the graphics card from four numbers each bird carries: where it is in the
// beat, how hard it is beating, how far its wings are shut, how wide its tail is.
import { T, share, AIR } from './kit.js';
import { SPECIES, birdMesh } from './species.js';

const SUNLIT = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=gSun;');
const POSE = `
  attribute vec4 aK,aF,aP,iP,iQ,iF,iM; uniform vec3 uSh; uniform vec4 uW,uB;   // arm hand tail-width chord / beat: size, wrist fold, twist, glide droop
  vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
  vec2 spin(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
  void pose(inout vec3 p,inout vec3 n){
    float k=aK.x, sd=aK.y, ph=iF.x, am=iF.y, shut=iF.z, s=sin(ph), c=cos(ph), rise=max(0.,-s), tn=iM.x; rise=rise*rise*(3.-2.*rise);
    if(k>.5&&k<4.5){
      float f=clamp(shut+am*rise*uB.y+max(0.,-tn*sd)*.10,0.,1.), f2=f*f;
      float L1=uW.x*(1.-.62*f), L2=uW.y*(1.-.10*f), a1=-.24-.30*f, a2=mix(.10,1.46,f), al=aF.x, t=aF.y;
      vec2 d1=vec2(cos(a1),sin(a1)), d2=vec2(cos(a2),sin(a2)), W=d1*L1, q; float ac=k<1.5||(k>2.5&&k<3.5)?mix(a1,(a1+a2)*.5,smoothstep(.45,1.,aK.z)):mix((a1+a2)*.5,a2,smoothstep(0.,.5,aK.z)); vec2 b1=vec2(-sin(ac),cos(ac)), b2=b1; float w=aF.z; vec3 m; vec2 d=d1;
      if(k<1.5){ q=d1*(aK.z*L1)+b1*al*(1.-.25*f); m=vec3(b1*n.z,n.y).xzy; }
      else if(k<2.5){ q=d2*(aK.z*L2)+b2*al*(1.-.45*f); m=vec3(b2*n.z,n.y).xzy; }
      else {
        float an=k<3.5?mix(a1+aK.w,1.50,f):a2+aK.w*(1.-.93*f); d=vec2(cos(an),sin(an)); vec2 e=vec2(-d.y,d.x), r=k<3.5?d1*(aK.z*L1)+b1*aF.w*(1.-.5*f):d2*(aK.z*L2)+b2*aF.w;
        q=r+d*al+e*t; float bow=k<3.5?.35:.30+aK.z*.9; w+=al*al*(bow*(am*s*.85*uB.w)+(k<3.5?-.25:.22+.25*aK.z)*(1.-f)) - f*al*.03; w-=t*.10; m=vec3(-e*n.x,n.y).xzy;
      }
      m=normalize(m);
      // the hand trails behind the arm: bent up by the air on the way down, drooping on the way up
      float A=uB.x*am, f1=A*c+.05-.34*f2+(1.-am)*(1.-f)*.05+tn*sd*.05, fh=A*(cos(ph-.85)-c)*.40-.58*am*rise-(1.-am)*(1.-f)*uW.w*.35, tw=(-.34*s*am*uB.z+.03)*(1.-f);
      vec3 o=vec3(q.x,w,q.y);
      if(k>1.5&&!(k>2.5&&k<3.5)){ vec3 h=o-vec3(W.x,0.,W.y); h.zy=spin(h.zy,-tw*1.6); m.zy=spin(m.zy,-tw*1.6); h.xy=spin(h.xy,fh); m.xy=spin(m.xy,fh); o=h+vec3(W.x,0.,W.y); }
      else { float g=clamp(aK.z,0.,1.); o.zy=spin(o.zy,-tw*g); m.zy=spin(m.zy,-tw*g); }
      o.xy=spin(o.xy,f1); m.xy=spin(m.xy,f1); o.x+=uSh.x+.052*f2; o.yz+=uSh.yz-vec2(.02*f,.0); o.x*=sd; m.x*=sd; p=o; n=m;
    } else if(k>4.5){
      float a=aK.z*uW.z*iF.w; vec2 d=vec2(sin(a),cos(a)); float al=aF.x,t=aF.y; p=vec3(d.x*al-sd*d.y*t,aF.z-abs(a)*al*.05,d.y*al+sd*d.x*t);
      n=normalize(vec3(sd*n.x*d.y,n.y,0.)); p.zy=spin(p.zy,iM.w+am*s*.06); n.zy=spin(n.zy,iM.w); p.xy=spin(p.xy,tn*.45); n.xy=spin(n.xy,tn*.45); p.z+=aF.w;
    } else { float hd=smoothstep(-.12,-.45,p.z); p.y+=hd*am*c*.030; p.x+=hd*tn*.05; p.y-=smoothstep(.1,.4,p.z)*am*c*.012; }
    p.y-=am*c*.042;
  }
  vec4 birdAt(vec3 p){ return vec4(qrot(iQ,p*iP.w)+iP.xyz,1.); }`;

const FEATHERS = `
  varying vec4 vPt; varying vec2 vU; varying vec4 vX; uniform vec4 uUnder; vec3 gAdd=vec3(0.); float gIr=0.,gEye=0.; vec2 gBu=vec2(0.);
  // overlapping feathers: how far towards the edge of the one on top, and which one it is
  vec4 scale4(vec2 g){ float r=floor(g.y); vec2 f=vec2(fract(g.x+.5*mod(r,2.))-.5,g.y-r); float e=length(f*vec2(1.72,1.)); if(e<1.) return vec4(e,f,r*7.+floor(g.x+.5*mod(r,2.))); r+=1.; f=vec2(fract(g.x+.5*mod(r,2.))-.5,g.y-r); return vec4(length(f*vec2(1.72,1.))*.8,f,r*7.+floor(g.x+.5*mod(r,2.))); }`;
const PLUMAGE = `
  { vec3 c=diffuseColor.rgb; float kd=vX.x; bool under=kd>2.5?!gl_FrontFacing:vX.y<0.; float sd01=vX.z;
    if(kd>.5&&under) c=mix(c,uUnder.rgb,uUnder.a*(kd<2.5?1.:.72));
    float px=max(fwidth(vU.x),fwidth(vU.y));
    if(kd<2.5){ float fade=1.-smoothstep(.22,.62,px); if(vPt.x>.02&&fade>0.){ vec4 s=scale4(vU); float r=fract(sin(s.w*12.99+sd01*5.)*437.5), amt=vPt.x*fade;
        c*=1.+amt*((r-.5)*.22-.30*smoothstep(.55,1.,1.-s.x)*.6+.10*smoothstep(.5,.9,s.x)); c*=1.-.34*amt*smoothstep(.90,1.,s.x)*(1.-vPt.y);
        float spot=smoothstep(.10,.02,abs(s.y)-.26*(s.z-.50))*smoothstep(.60,.72,s.z)*smoothstep(1.02,.94,s.z); c=mix(c,vec3(.72,.60,.42),spot*min(1.,vPt.y*1.35)*fade*(under?.6:1.));
        gBu=vec2(s.y*1.4,(s.x-.6)*.55)*amt*.55; }
      if(vPt.z>.02){ float b=sin(vU.y*3.1416*1.5+sin(vU.x*2.2)*.8); c=mix(c,c*.24,vPt.z*smoothstep(.45,.75,b)*(1.-smoothstep(.3,1.2,px))); } }
    else { float x=vU.y-2.,u=vU.x,a=abs(u),d2=fwidth(x*120.+a*20.); c*=1.+.13*sin(x*120.+a*20.+sd01*9.)*(1.-smoothstep(1.2,3.,d2)); c*=1.-.30*smoothstep(.72,1.,a)*(1.-vPt.y); c*=.93+.12*smoothstep(-.8,.4,u); float sh=1.-smoothstep(.02,.07,a); c=mix(c,under?c*1.7+.06:c*.62,sh*(1.-smoothstep(.1,.5,fwidth(u)))*.8); if(vPt.z>.02) c=mix(c,vec3(.55,.50,.43),vPt.z*.45*smoothstep(.3,.7,sin(x*44.))*smoothstep(.15,.35,a)*(1.-smoothstep(.3,1.,fwidth(x)*44.))*(under?1.:.45)); }
    c*=.92+.16*fract(sd01*17.3); c=mix(c,c*.42,max(0.,vX.w)); gIr=min(vPt.w,1.); gEye=step(1.5,vPt.w); diffuseColor.rgb=c; }`;
const SHEEN = `
  { if(vX.w<0.){ float gd=-vX.w; vec3 Ng=normalize((vec4(normal,0.)*viewMatrix).xyz); outgoingLight=mix(outgoingLight,vec3(1.,.84,.58)*(uGlow*(.30+.90*max(0.,dot(Ng,uSun)))+around(Ng)*.55),gd); }   // all of them as one: lit from within
    vec3 V=normalize(vHz),N=normalize((vec4(normal,0.)*viewMatrix).xyz),H=normalize(uSun-V); float nv=max(0.,dot(N,-V)),fr=pow(1.-nv,4.),nh=max(0.,dot(N,H));
    if(gEye>.5) outgoingLight=vec3(.012)+uGlow*pow(nh,260.)*5.+around(reflect(V,N))*(.05+.5*fr);
    else { gIr*=.18+.82*smoothstep(26.,5.,length(vHz)); vec3 ir=mix(vec3(.030,.120,.085),vec3(.075,.050,.095),smoothstep(.30,.95,nh*.6+(1.-nv)*.7)); ir=mix(ir,vec3(.045,.085,.150),smoothstep(.5,.9,fract(vX.z*3.+nv*.8))*.30); outgoingLight+=gIr*ir*(pow(nh,9.)*1.5*gSun+.08*around(reflect(V,N)))+uGlow*pow(nh,30.)*(.05+gIr*.16)*gSun+around(reflect(V,N))*fr*.10;
      if(vX.x>2.5){ float tr=pow(max(dot(V,uSun),0.),2.); vec3 lit=diffuseColor.rgb*uGlow*gSun; outgoingLight+=lit*mix(vec3(1.),vec3(1.,.93,.84),.5)*(max(0.,-dot(N,uSun))*.55+tr*.7)*.75; } } }`;

const mats = {};
function material(id) {
  if (mats[id]) return mats[id]; const sp = SPECIES[id], u = new T.Color(sp.under[0]);
  const own = { uSh: { value: new T.Vector3(...sp.shoulder) }, uW: { value: new T.Vector4(sp.arm, sp.hand, sp.tail.wide, id === 'gull' || id === 'beeeater' ? 0.6 : 0.15) }, uB: { value: new T.Vector4(sp.amp, sp.size > 1 ? 0.30 : 0.46, 1, sp.size > 1 ? 0.8 : 1) }, uUnder: { value: new T.Vector4(u.r, u.g, u.b, sp.under[1]) } };
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); m.fog = false; m.customProgramCacheKey = () => 'bird';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, share({}), own);
    s.vertexShader = 'uniform float uTime; varying vec3 vHz; varying vec2 vWp; varying vec4 vPt; varying vec2 vU; varying vec4 vX;\n' + POSE + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `vec3 bp=position,objectNormal=normal; float ny0=normal.y; pose(bp,objectNormal); objectNormal=qrot(iQ,objectNormal);`)
      .replace('#include <begin_vertex>', `vec3 transformed=birdAt(bp).xyz; vPt=aP; vU=uv; vX=vec4(aK.x,ny0,iM.z,iM.y);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vHz=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz; vWp=transformed.xz+mod(modelMatrix[3].xz,4096.);`);
    s.fragmentShader = 'varying vec3 vHz; varying vec2 vWp; float gSun=1.;\n' + AIR + FEATHERS + '\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PLUMAGE)
      .replace('#include <normal_fragment_maps>', `if(gBu!=vec2(0.)){ vec3 up=abs(normal.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 tx=normalize(cross(up,normal)),ty=cross(normal,tx); normal=normalize(normal+tx*gBu.x+ty*gBu.y); }`)
      .replace('#include <lights_fragment_begin>', 'gSun=cloudShade(vWp);\n' + SUNLIT)
      .replace('#include <opaque_fragment>', SHEEN + '\noutgoingLight=air(outgoingLight,vHz);\n#include <opaque_fragment>');
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'birdshade';
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uSh: own.uSh, uW: own.uW, uB: own.uB }); s.vertexShader = POSE + '\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 bp=position,bn=normal; pose(bp,bn); vec3 transformed=birdAt(bp).xyz;'); };
  return (mats[id] = { m, depth });
}

const shapes = {};
function shape(id, lod) {
  return (shapes[id + lod] ??= (() => { const { V, I } = birdMesh(SPECIES[id], lod), f = (a, k) => new T.Float32BufferAttribute(a, k); return { position: f(V.position, 3), normal: f(V.normal, 3), color: f(V.color, 3), aK: f(V.aK, 4), aF: f(V.aF, 4), aP: f(V.aP, 4), uv: f(V.uv, 2), index: V.position.length / 3 > 65535 ? new T.Uint32BufferAttribute(I, 1) : new T.Uint16BufferAttribute(I, 1) }; })());
}

// a buffer of birds of one kind at one level of detail
class Batch {
  constructor(scene, id, lod, cap) {
    const s = shape(id, lod), g = new T.InstancedBufferGeometry(); for (const k in s) k === 'index' ? g.setIndex(s[k]) : g.setAttribute(k, s[k]);
    this.cap = cap; this.n = 0; this.a = new Float32Array(cap * 16); this.b = new T.InstancedInterleavedBuffer(this.a, 16); this.b.setUsage(T.DynamicDrawUsage);
    ['iP', 'iQ', 'iF', 'iM'].forEach((k, i) => g.setAttribute(k, new T.InterleavedBufferAttribute(this.b, 4, i * 4))); g.instanceCount = 0;
    const { m, depth } = material(id); this.mesh = new T.Mesh(g, m); this.mesh.customDepthMaterial = depth; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = lod < 2; this.g = g; this.mesh.visible = false; scene.add(this.mesh);
  }
  end(o) { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 16); this.b.needsUpdate = true; this.mesh.position.copy(o); } }
}
// everything with wings goes through here once a frame
export class Aviary {
  constructor(scene) { this.scene = scene; this.b = {}; this.o = new T.Vector3(); this.cam = new T.Vector3(); this.near = 9; this.mid = 40; }
  begin(cam, near = 9, mid = 40) { this.cam.copy(cam); this.near = near; this.mid = mid; this.o.set(Math.round(cam.x / 512) * 512, 0, Math.round(cam.z / 512) * 512); for (const k in this.b) this.b[k].n = 0; }
  // size in metres of body; q is the bird's heading as a quaternion
  put(id, x, y, z, size, qx, qy, qz, qw, phase, amp, shut, spread, turn, dark, seed, pitch) {
    const dx = x - this.cam.x, dy = y - this.cam.y, dz = z - this.cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / size, lod = d < this.near ? 0 : d < this.mid ? 1 : 2, k = id + lod;
    let b = this.b[k]; if (!b) b = this.b[k] = new Batch(this.scene, id, lod, lod === 0 ? 128 : id === 'starling' ? 4096 : 1024); if (b.n >= b.cap) return; const a = b.a, i = b.n++ * 16;
    a[i] = x - this.o.x; a[i + 1] = y; a[i + 2] = z - this.o.z; a[i + 3] = size; a[i + 4] = qx; a[i + 5] = qy; a[i + 6] = qz; a[i + 7] = qw; a[i + 8] = phase; a[i + 9] = amp; a[i + 10] = shut; a[i + 11] = spread; a[i + 12] = turn; a[i + 13] = dark; a[i + 14] = seed; a[i + 15] = pitch;
  }
  end() { for (const k in this.b) this.b[k].end(this.o); }
}
export { SPECIES };
