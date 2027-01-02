// Birds in the air. One draw per kind and level of detail; the wingbeat is worked
// out on the graphics card from four numbers each bird carries: where it is in the
// beat, how hard it is beating, how far its wings are shut, how wide its tail is.
import { T, share, AIR } from './kit.js';
import { SPECIES, WING, birdMesh } from './species.js';
import { coat, vane, chart } from './plumage.js';

// feathers are soft: light creeps round them, and what comes up off the ground loses most of its colour
const SUNLIT = T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color=mix(directLight.color,vec3(dot(directLight.color,vec3(.3,.6,.1))),.34)*gSun;').replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )', 'downy(getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ))');
const WRAP = T.ShaderChunk.lights_lambert_pars_fragment.replace('saturate( dot( geometryNormal, directLight.direction ) )', 'saturate( (dot( geometryNormal, directLight.direction )+.20)/1.20 )');

/* The wing is laid out flat first: an arm and a hand that open and close, with one fan of
   feathers running without a break from the body to the fingertip. Then the whole sheet is
   bent like a real wing: at the shoulder, round the wrist, and along the hand where the
   feathers give. The hand always follows the arm a little late.                          */
const POSE = `
  attribute vec4 aK,aF,aP,iP,iQ,iF,iM; uniform vec3 uSh;
  uniform vec4 uW,uB,uG,uS,uT;   // W arm, hand, tail width, chord / B swing of arm, of hand, lag, fold on the way up / G held open: arm, hand, curl; heave / S arm forward, hand back, feathers at wrist, at tip / T bend of the feathers, twist, rounding of the wrist
  vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
  vec2 spin(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
  vec2 dir(float a){ return vec2(cos(a),sin(a)); }
  void pose(inout vec3 p,inout vec3 n){
    float k=aK.x, sd=aK.y, ph=iF.x+.16*cos(iF.x), am=iF.y, shut=iF.z, s=sin(ph), c=cos(ph), tn=iM.x;
    if(k>.5&&k<4.5){
      // drawn in on the way up, by a little or a lot
      float up=max(0.,-sin(ph+.22)); up=up*up*(3.-2.*up); float f=clamp(shut+am*up*uB.w+max(0.,-tn*sd)*.08,0.,1.), o=1.-f, U=aK.z, e=aK.w;
      float a1=-uS.x-.30*f-am*s*.07, a2=mix(uS.y-am*s*.05,1.46,f), L1=uW.x*(1.-.60*f), L2=uW.y*(1.-.12*f), aw=mix(uS.z,1.52,f), at=a2+uS.w*(1.-.92*f);
      vec2 d1=dir(a1), d2=dir(a2), W=d1*L1, b=d1*(min(U,1.)*L1)+d2*(max(U-1.,0.)*L2), q, x; float w=aF.z, al=aF.x, t=aF.y, an=e<1.?mix(1.56,aw,e):mix(aw,at,e-1.), bow=0.; vec3 m;
      if(k<1.5){ float ac=mix(a1,a2,smoothstep(.72,1.28,U))+1.5708; x=al<0.?dir(ac):dir(mix(ac,an,.55)); q=b+x*al*(al<0.?1.:1.-.25*f); m=vec3(x.x*n.x,n.y,x.y*n.x); }
      else { vec2 d=dir(an), r=vec2(-d.y,d.x); al+=aF.w; x=d; float g=max(0.,e-1.); q=b+d*al+r*(t+al*al*.22*g*o); w-=t*.07; m=vec3(r.x*n.x,n.y,r.y*n.x); if(k>3.5) m=vec3(x.x*n.z,n.y,x.y*n.z); bow=al*al*(.30+.5*g); w+=bow*(am*s*.55*uT.x-.28*(1.-g)*o+.10*g*(1.-am)*o); }
      // leading edge down on the way down, up on the way up
      float zc=q.y-b.y, tw=(am*s*uT.y-.03)*smoothstep(.1,2.,U)*(1.-.6*f)-.05*o; w+=zc*tw; m.z-=tw*m.y;
      float h1=uB.x*am*c+(uG.x*(1.-am)+.05)*(1.-shut)-.10*shut+tn*sd*.05, rel=am*(uB.y*cos(ph-uB.z)-uB.x*c); rel=(.66*rel-.34*abs(rel)+(1.-am)*(uG.y-uG.x))*(1.-.92*shut);
      float kp=(am*s*uT.x*1.1+uG.z*(1.-am))*o, X=q.x, dl=max(.02,W.x*uT.z), X0=max(0.,W.x-dl), X1=W.x+dl*.7, th=h1; vec2 P;
      if(X<=X0) P=dir(h1)*X; else { P=dir(h1)*X0; float l=min(X,X1)-X0, h=rel/(X1-X0)*l*.5; P+=dir(h1+h)*(l*(1.-h*h*.1667)); th=h1+2.*h; if(X>X1){ l=X-X1; h=clamp(kp*l*.5,-.55,.55); P+=dir(th+h)*(l*(1.-h*h*.1667)); th+=2.*h; } }
      vec2 N=vec2(-sin(th),cos(th)); m=normalize(m); P+=N*w; p=vec3((P.x+uSh.x+.045*shut*shut)*sd,P.y+uSh.y,q.y+uSh.z-.02*f); n=vec3((m.x*N.y+m.y*N.x)*sd,m.y*N.y-m.x*N.x,m.z);
    } else if(k>4.5){
      float a=aK.z*uW.z*iF.w; vec2 d=vec2(sin(a),cos(a)); float al=aF.x,t=aF.y; p=vec3(d.x*al-sd*d.y*t,aF.z-abs(a)*al*.10-al*al*.10,d.y*al+sd*d.x*t);
      n=normalize(vec3(sd*n.x*d.y,n.y,0.)); p.zy=spin(p.zy,iM.w-am*s*.05); n.zy=spin(n.zy,iM.w); p.xy=spin(p.xy,tn*.45); n.xy=spin(n.xy,tn*.45); p.z+=aF.w;
    } else { float hd=smoothstep(-.14,-.50,p.z); p.y+=hd*am*s*uG.w*1.1; p.x+=hd*tn*.05; p.y+=smoothstep(.25,.80,p.z)*am*s*uG.w*.8; }
    p.y-=am*s*uG.w;   // the body rides up as the wings press down; the head holds still
  }
  vec4 birdAt(vec3 p){ return vec4(qrot(iQ,p*iP.w)+iP.xyz,1.); }`;

const FEATHERS = `
  varying vec4 vPt,vX; varying vec2 vU; varying vec3 vC; uniform vec4 uUnder,uLine; float gIr=0.,gEye=0.; vec2 gBu=vec2(0.);
  #ifdef FINE
    uniform sampler2D uChart,uCoat,uVane;
  #endif
  vec3 downy(vec3 i){ float l=dot(i,vec3(.3,.6,.1)); return mix(i,l*vec3(.96,1.,1.07),.80)*vC.z*1.22; }`;
const PLUMAGE = `
  { vec3 c=diffuseColor.rgb; float kd=vX.x; bool under=kd>2.5?!gl_FrontFacing:vX.y<0.;
    #ifdef FINE
      vec4 coat=texture2D(uCoat,vU), vane=texture2D(uVane,vU); if(vC.x>0.) c=texture2D(uChart,vC.xy).rgb;
    #endif
    if(kd>2.5&&under) c=mix(c,uUnder.rgb,uUnder.a*.72);
    else if(kd>.5&&kd<2.5&&under) c=mix(c,uLine.rgb,uLine.a);
    #ifdef FINE
      if(kd<2.5){ float am=vPt.x*(under?.7:1.)*(1.-.72*smoothstep(.018,.060,fwidth(vU.y))); c*=1.+am*(coat.r-.5)*1.0; c=mix(c,vec3(.56,.47,.33),min(1.,coat.g*vPt.y*1.05)*(under&&kd>.5?.5:1.)); gBu=(coat.ba-.5)*am*.60; }
      else if(vC.x>0.){ float a=vU.x*2.-1., m=abs(a), fd=1.-smoothstep(.22,.80,fwidth(a)), sh=smoothstep(.085,.03,m)*fd; c*=1.+(vane.r-.5)*.95; c*=1.-.45*vane.b*step(.5,1.-sh); c=mix(c,under?c*1.5+.05:c*.60,sh*.75); c*=1.-(.20*smoothstep(.25,1.,a)+.08*smoothstep(.55,1.,-a))*(.25+.75*fd); c=mix(c,c*1.35+.07,vPt.z*smoothstep(.66,.98,m)*.8*fd); gBu=vec2((vane.g-.5)*.35,0.)*(1.-sh)*fd; }
    #endif
    if(vC.x<0.&&kd<2.9+2.3){ c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.86);
      if(kd<2.5) c=mix(c,vec3(.56,.47,.33),vPt.y*.10); else if(kd<4.5&&kd>3.5){ float q=abs(fract(vU.x)-.5)*2., w=fwidth(vU.x); c*=1.+(.10-.34*smoothstep(.55,1.,q))*(1.-smoothstep(.25,.8,w)); } else c*=1.-.20*smoothstep(.35,1.,vU.x); }
    c*=.93+.14*fract(vX.z*17.3); c=mix(c,c*.42,vX.w); gIr=min(vPt.w,1.); gEye=step(1.5,vPt.w); diffuseColor.rgb=c; }`;
const SHEEN = `
  { vec3 V=normalize(vHz),N=normalize((vec4(normal,0.)*viewMatrix).xyz),H=normalize(uSun-V); float nv=max(0.,dot(N,-V)),fr=pow(1.-nv,4.),nh=max(0.,dot(N,H)); vec3 sky=around(reflect(V,N));
    if(gEye>.5) outgoingLight=outgoingLight*.55+uGlow*pow(nh,420.)*7.+sky*(.045+.5*fr);
    else { gIr*=.18+.82*smoothstep(26.,5.,length(vHz)); vec3 ir=mix(vec3(.030,.120,.085),vec3(.075,.050,.095),smoothstep(.30,.95,nh*.6+(1.-nv)*.7)); ir=mix(ir,vec3(.045,.085,.150),smoothstep(.5,.9,fract(vX.z*3.+nv*.8))*.30);
      // the gloss of a good coat, and the down at its edge catching the light
      float gl=pow(nh,26.)*.050+pow(nh,7.)*.016; outgoingLight+=gIr*ir*(pow(nh,7.)*2.0*gSun+.22*sky)+uGlow*(gl+gIr*.14*pow(nh,30.))*gSun+sky*fr*(.05+.16*diffuseColor.rgb)*vC.z;
      // flight feathers are thin enough to glow with the sun behind them
      if(vX.x>2.5){ float tr=pow(max(dot(V,uSun),0.),2.); vec3 lit=diffuseColor.rgb*mix(uGlow,vec3(dot(uGlow,vec3(.3,.6,.1))),.55)*gSun; outgoingLight+=lit*vec3(1.,.97,.92)*(max(0.,-dot(N,uSun))*.85+tr*.55)*.90; } } }`;

const mats = {}, tex = (d, w, h, tile) => { const t = new T.DataTexture(d, w, h); t.magFilter = T.LinearFilter; if (tile) { t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; } else { t.minFilter = T.LinearFilter; t.colorSpace = T.SRGBColorSpace; } t.needsUpdate = true; return t; };
let fine = null;
const own = {}, uniforms = (id) => (own[id] ??= (() => {
  const sp = SPECIES[id], u = new T.Color(sp.under[0]), l = new T.Color(sp.lining || sp.under[0]), v = (...a) => ({ value: new T.Vector4(...a) }), w = { ...WING, ...sp.wing };
  return { uSh: { value: new T.Vector3(...sp.shoulder) }, uW: v(sp.arm, sp.hand, sp.tail.wide, sp.chord), uB: v(w.arm, w.hand, w.lag, w.fold), uG: v(w.hold[0], w.hold[1], w.curl, w.heave), uS: v(w.fore, w.back, w.fan[0], w.fan[1]), uT: v(w.give, w.twist, w.ease, 0), uUnder: v(u.r, u.g, u.b, sp.under[1]), uLine: sp.lined ? v(l.r, l.g, l.b, 0.9) : v(u.r, u.g, u.b, sp.under[1]) };   // some have a wing lining of quite another colour
})());
function material(id, near) {
  const key = id + near; if (mats[key]) return mats[key]; const sp = SPECIES[id], own = uniforms(id), extra = {};
  if (near) { fine ??= { uCoat: { value: tex(coat(), 512, 512, 1) }, uVane: { value: tex(vane(), 128, 256, 1) } }; Object.assign(extra, fine, { uChart: { value: tex(chart(sp), 128, 256) } }); }
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); m.fog = false; if (near) m.defines = { FINE: 1 }; m.customProgramCacheKey = () => 'bird' + near;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, share({}), own, extra);
    s.vertexShader = 'uniform float uTime; attribute vec2 aC; varying vec3 vHz; varying vec2 vWp; varying vec4 vPt,vX; varying vec2 vU; varying vec3 vC;\n' + POSE + '\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `vec3 bp=position,objectNormal=normal; float ny0=normal.y; pose(bp,objectNormal);
        // shade where wing and body meet
        float ao=aK.x<.5?1.-.34*exp(-pow((bp.z-uSh.z-uW.w*.35)/(uW.w*.75),2.))*smoothstep(-.9,.5,ny0)*smoothstep(0.,.04,abs(bp.x)):aK.x<4.5?mix(ny0<0.?.66:.78,1.,smoothstep(uSh.x*.7,uSh.x+.20,abs(bp.x))):.90; objectNormal=qrot(iQ,objectNormal);`)
      .replace('#include <begin_vertex>', `vec3 transformed=birdAt(bp).xyz; vPt=aP; vU=uv; vX=vec4(aK.x,ny0,iM.z,iM.y); vC=vec3(aC,ao);`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vHz=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz; vWp=transformed.xz+mod(modelMatrix[3].xz,4096.);`);
    s.fragmentShader = 'varying vec3 vHz; varying vec2 vWp; float gSun=1.;\n' + AIR + FEATHERS + '\n' + s.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', WRAP)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PLUMAGE)
      .replace('#include <normal_fragment_maps>', `if(gBu!=vec2(0.)){ vec3 up=abs(normal.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.); vec3 tx=normalize(cross(up,normal)),ty=cross(normal,tx); normal=normalize(normal+tx*gBu.x+ty*gBu.y); }`)
      .replace('#include <lights_fragment_begin>', 'gSun=cloudShade(vWp);\n' + SUNLIT)
      .replace('#include <opaque_fragment>', SHEEN + '\noutgoingLight=air(outgoingLight,vHz);\n#include <opaque_fragment>');
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); depth.customProgramCacheKey = () => 'birdshade';
  depth.onBeforeCompile = (s) => { const { uSh, uW, uB, uG, uS, uT } = own; Object.assign(s.uniforms, { uSh, uW, uB, uG, uS, uT }); s.vertexShader = POSE + '\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 bp=position,bn=normal; pose(bp,bn); vec3 transformed=birdAt(bp).xyz;'); };
  return (mats[key] = { m, depth });
}

const shapes = {};
function shape(id, lod) {
  return (shapes[id + lod] ??= (() => { const { V, I } = birdMesh(SPECIES[id], lod), f = (a, k) => new T.Float32BufferAttribute(a, k); return { position: f(V.position, 3), normal: f(V.normal, 3), color: f(V.color, 3), aK: f(V.aK, 4), aF: f(V.aF, 4), aP: f(V.aP, 4), uv: f(V.uv, 2), aC: f(V.aC, 2), index: V.position.length / 3 > 65535 ? new T.Uint32BufferAttribute(I, 1) : new T.Uint16BufferAttribute(I, 1) }; })());
}

// a buffer of birds of one kind at one level of detail
class Batch {
  constructor(scene, id, lod, cap) {
    const s = shape(id, lod), g = new T.InstancedBufferGeometry(); for (const k in s) k === 'index' ? g.setIndex(s[k]) : g.setAttribute(k, s[k]);
    this.n = 0; this.g = g; this.a = new Float32Array(0); this.room(cap); g.instanceCount = 0;
    const { m, depth } = material(id, lod < 2 ? 1 : 0); this.mesh = new T.Mesh(g, m); this.mesh.customDepthMaterial = depth; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = lod < 2; this.mesh.visible = false; scene.add(this.mesh);
  }
  room(cap) { const a = new Float32Array(cap * 16); a.set(this.a); this.cap = cap; this.a = a; this.b = new T.InstancedInterleavedBuffer(a, 16); this.b.setUsage(T.DynamicDrawUsage); ['iP', 'iQ', 'iF', 'iM'].forEach((k, i) => this.g.setAttribute(k, new T.InterleavedBufferAttribute(this.b, 4, i * 4))); }   // as many as come: nobody is left out of the picture
  end(o) { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 16); this.b.needsUpdate = true; this.mesh.position.copy(o); } }
}
// everything with wings goes through here once a frame
export class Aviary {
  constructor(scene) { this.scene = scene; this.b = {}; this.by = {}; this.o = new T.Vector3(); this.cam = new T.Vector3(); this.near = 9; this.mid = 40; this.far = 1e9; }
  begin(cam, near = 9, mid = 40, far = 1e9) { this.cam.copy(cam); this.near = near; this.mid = mid; this.far = far; this.o.set(Math.round(cam.x / 512) * 512, 0, Math.round(cam.z / 512) * 512); for (const k in this.b) this.b[k].n = 0; }
  // size in metres of body; q is the bird's heading as a quaternion
  put(id, x, y, z, size, qx, qy, qz, qw, phase, amp, shut, spread, turn, dark, seed, pitch, was = 3) {   // was: how finely it was drawn last time, so that nobody flickers between two likenesses
    const dx = x - this.cam.x, dy = y - this.cam.y, dz = z - this.cam.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / size, lod = d < this.near * (was ? 1 : 1.25) ? 0 : d < this.mid * (was < 2 ? 1.35 : 1) ? 1 : d < this.far * (was === 2 ? 1.2 : 1) ? 2 : 3, kin = this.by[id] ??= [];
    let b = kin[lod]; if (!b) b = kin[lod] = this.b[id + lod] = new Batch(this.scene, id, lod, lod ? 256 : 64); if (b.n >= b.cap) b.room(b.cap * 2); const a = b.a, i = b.n++ * 16;
    a[i] = x - this.o.x; a[i + 1] = y; a[i + 2] = z - this.o.z; a[i + 3] = size; a[i + 4] = qx; a[i + 5] = qy; a[i + 6] = qz; a[i + 7] = qw; a[i + 8] = phase; a[i + 9] = amp; a[i + 10] = shut; a[i + 11] = spread; a[i + 12] = turn; a[i + 13] = dark; a[i + 14] = seed; a[i + 15] = pitch; return lod;
  }
  end() { for (const k in this.b) this.b[k].end(this.o); }
}
// everything that takes a moment to paint, done while the land is still loading
export function* readied() { for (const id in SPECIES) { material(id, 1); yield; for (const lod of [3, 2, 1, 0]) { shape(id, lod); yield; } } }
export { SPECIES };
