// Everything the storm is made of: sky, sea, rain, fog, beams, flame and the light
// that falls on boats and stone. All of it reads one set of shared uniforms.
import * as THREE from 'three';
import { LIGHTHOUSE, ROCKS, landAt } from './lighthouseNight.js';

// Everything the sea breaks against: the hazards, then the lighthouse's own rock.
const SHORES = [...ROCKS.map(r => [r.x, r.d, r.r * 1.02]), [LIGHTHOUSE.x - .05, LIGHTHOUSE.d - .1, 2.05]];

export const POOLS = 8, LANTERNS = 9;
const arr = (n, f) => Array.from({ length: n }, f), V2 = () => new THREE.Vector2(), V3 = (...a) => new THREE.Vector3(...a), V4 = (...a) => new THREE.Vector4(...a);
export const sharedUniforms = () => ({
  time: { value: 0 }, storm: { value: 0 }, gold: { value: 1 }, day: { value: 0 }, sunY: { value: .06 }, flash: { value: V2() }, front: { value: -1 }, wave: { value: V2().set(200, 0) }, wind: { value: 1 }, lamp: { value: V4(8, 5.5, -1, 0) }, wide: { value: 1 },
  pool: { value: arr(POOLS, () => V4(0, 0, 1, 0)) }, poolC: { value: arr(POOLS, () => V3(1, .8, .5)) }, lantern: { value: arr(LANTERNS, () => V4(0, -50, 0, 0)) }, lanternC: { value: arr(LANTERNS, () => V3(1, .7, .35)) }, rocks: { value: SHORES.map(([x, d, r]) => V3(x, 20 - d, r)) },
});
const HEAD = `uniform float time,storm,gold,day,sunY,front,wind,wide;uniform vec2 flash,wave;uniform vec4 lamp,pool[${POOLS}],lantern[${LANTERNS}];uniform vec3 poolC[${POOLS}],lanternC[${LANTERNS}],rocks[${SHORES.length}];
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 sunDir(){return normalize(vec3(-.1,sunY,-1.));}
vec3 sky(vec3 d){float y=clamp(d.y,0.,1.),e=pow(1.-y,5.);vec3 night=mix(vec3(.007,.014,.045),vec3(.022,.05,.115),e),wild=mix(vec3(.012,.019,.032),vec3(.045,.07,.09),e),dusk=mix(mix(vec3(.05,.055,.2),vec3(.46,.19,.36),pow(1.-y,3.2)),vec3(.86,.32,.11),pow(1.-y,9.)),noon=mix(vec3(.1,.3,.62),vec3(.6,.62,.6),pow(1.-y,4.5));
 vec3 c=mix(mix(night,wild,storm),dusk,gold*(1.-storm*.8));c=mix(c,noon,day);float s=max(dot(d,sunDir()),0.);c+=vec3(1.,.42,.14)*(gold*.8+day*.3)*(pow(s,14.)*.38+pow(s,110.)*.6);c+=vec3(.5,.62,.85)*flash.x*exp(-pow((d.x-flash.y)*2.4,2.))*(.25+.9*e);return c;}
float swell(vec2 p){float t=time;return (.07+.62*storm)*sin(dot(p,vec2(.1,.3))+t*1.05)+(.05+.34*storm)*sin(dot(p,vec2(-.42,.33))+t*1.45)+(.025+.09*storm)*sin(dot(p,vec2(.9,.48))+t*2.1);}
float calm(vec2 p){float k=1.;for(int i=0;i<${POOLS};i++){vec2 q=p-pool[i].xy;k*=1.-.72*min(1.,pool[i].w)*exp(-dot(q,q)/(pool[i].z*pool[i].z*2.2));}return k;}
float harbour(vec2 p){return mix(.28,1.,smoothstep(-5.,-16.,p.y));}
float ridge(vec2 p){float z=p.y-(20.-wave.x)+sin(p.x*.16+1.)*1.3;return wave.y*exp(-z*z/(z>0.?3.2:9.));}`;
// The same swell in script, so that boats sit on the water they are drawn in.
export function seaHeight(u, x, z) {
  const t = u.time.value, s = u.storm.value; let k = 1; for (const p of u.pool.value) if (p.w > 0) { const a = x - p.x, b = z - p.y; k *= 1 - .72 * Math.min(1, p.w) * Math.exp(-(a * a + b * b) / (p.z * p.z * 2.2)); }
  const base = (.07 + .62 * s) * Math.sin(x * .1 + z * .3 + t * 1.05) + (.05 + .34 * s) * Math.sin(-x * .42 + z * .33 + t * 1.45) + (.025 + .09 * s) * Math.sin(x * .9 + z * .48 + t * 2.1), q = z - (20 - u.wave.value.x) + Math.sin(x * .16 + 1) * 1.3;
  return base * k * (.28 + .72 * THREE.MathUtils.smoothstep(-z, 5, 16)) + u.wave.value.y * Math.exp(-q * q / (q > 0 ? 3.2 : 9)) * k;
}
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const shader = (u, vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: HEAD + vertexShader, fragmentShader: HEAD + fragmentShader, ...extra });

export function makeSky(u) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(170, 48, 24), shader(u, 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    `varying vec3 d;void main(){vec3 q=normalize(normalize(d)+vec3(0.,.054,0.)),c=sky(q);float up=max(q.y,.0);
    vec2 g=vec2(atan(q.x,-q.z)*60.,q.y*60.),ci=floor(g);float st=h1(ci),sz=h1(ci+7.);vec2 f=fract(g)-.5-(vec2(h1(ci+3.),h1(ci+5.))-.5)*.6;float tw=.6+.4*sin(time*(.6+sz*1.6)+st*40.);c+=vec3(.8,.9,1.)*step(.9,st)*smoothstep(.12*(.5+sz),0.,length(f))*tw*max(0.,1.-day*1.3)*(1.-gold*.85)*(1.-storm)*smoothstep(0.,.12,up)*1.6;
    vec2 p=q.xz/(up+.13);float drift=time*(.012+.05*storm);float n=fb(p*.55+vec2(drift*wind,drift*.4)),n2=fb(p*1.3+vec2(drift*1.7*wind,4.)+n*1.4);float cover=mix(mix(.52,.4,max(gold,day*.8)),.22,storm);float cl=smoothstep(cover,cover+.26,n*.66+n2*.42)*smoothstep(.0,.07,q.y);
    float s=max(dot(q,sunDir()),0.);float thick=smoothstep(.35,.85,n2);vec3 lit=mix(vec3(.02,.03,.06),vec3(.028,.036,.048),storm)*(1.25-thick*.8);lit=mix(lit,mix(vec3(.95,.3,.2),vec3(.17,.09,.23),smoothstep(0.,.42,up*.8+thick*.3)),gold*(1.-storm*.85));lit=mix(lit,mix(vec3(.95,.88,.82),vec3(.46,.5,.62),thick),day);lit+=vec3(1.,.5,.2)*pow(s,22.)*(gold+day*.3)*(1.1-thick);
    lit+=vec3(.62,.74,1.)*flash.x*(1.15-thick*.75)*exp(-pow((q.x-flash.y)*2.1,2.))*.95;c=mix(c,lit,cl*.94);
    float disc=smoothstep(.9988,.9993,s);c+=vec3(1.,.72,.4)*disc*(gold*2.4+day*1.5)*(1.-cl*.6)*step(0.,q.y);gl_FragColor=vec4(c,1.);}`, { depthWrite: false, side: THREE.BackSide }));
  m.frustumCulled = false; m.renderOrder = -20; return m;
}
export function makeSea(u) {
  const rows = 190, cols = 150, pos = new Float32Array((rows + 1) * (cols + 1) * 3), idx = []; for (let r = 0, i = 0; r <= rows; r++) { const d = 9 * Math.pow(18, r / rows); for (let c = 0; c <= cols; c++) { pos[i++] = (c / cols * 2 - 1) * (d * 1.25 + 6); pos[i++] = 0; pos[i++] = 20 - d; } }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader(u, 'varying vec3 w;varying float k,rd;void main(){vec3 p=position;k=calm(p.xz)*harbour(p.xz);rd=ridge(p.xz)*calm(p.xz);p.y+=swell(p.xz)*k+rd;w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    `varying vec3 w;varying float k,rd;void main(){vec2 p=w.xz;float e=.12,dist=length(w-cameraPosition),far=smoothstep(20.,95.,dist);float s0=swell(p);vec2 g=vec2(swell(p+vec2(e,0.))-s0,swell(p+vec2(0.,e))-s0)/e*k;g+=vec2(ridge(p+vec2(e,0.))-ridge(p),ridge(p+vec2(0.,e))-ridge(p))/e*(rd/(ridge(p)+.0001));
    vec2 a=p*.85+vec2(time*.35*wind,time*.5),b=p*2.3+vec2(-time*.6,time*.4);float q=.14;vec2 d1=vec2(ns(a+vec2(q,0.))-ns(a-vec2(q,0.)),ns(a+vec2(0.,q))-ns(a-vec2(0.,q))),d2=vec2(ns(b+vec2(q,0.))-ns(b-vec2(q,0.)),ns(b+vec2(0.,q))-ns(b-vec2(0.,q)));g+=(d1*(.5+.75*storm)+d2*(.28+.3*storm))*mix(1.,.3,far)*(.45+.55*k);
    vec3 n=normalize(vec3(-g.x,1.,-g.y)),V=normalize(cameraPosition-w);float F=.025+.9*pow(1.-max(dot(n,V),0.),5.);vec3 R=reflect(-V,n);R.y=abs(R.y)+.015;vec3 refl=sky(R);
    vec3 deep=mix(mix(vec3(.004,.017,.034),vec3(.007,.024,.03),storm),vec3(.045,.06,.11),gold*(1.-storm));deep=mix(deep,vec3(.03,.2,.26),day);float crest=smoothstep(-.1,.75,(w.y-rd)/(.2+1.05*storm));vec3 c=deep*(.7+crest*.9)+mix(vec3(0.),vec3(.01,.06,.07),storm)*crest*crest;c=mix(c,refl,F*.85);
    vec3 S=sunDir();float gl=max(dot(R,S),0.);c+=vec3(1.,.55,.22)*(gold*(1.-storm)*.75+day*.22)*(pow(gl,260.)*2.6+pow(gl,30.)*.12);c+=vec3(.5,.62,.85)*flash.x*pow(max(dot(R,normalize(vec3(flash.y,.25,-1.))),0.),5.)*.5;
    float tex=fb(p*1.9+g*1.2+vec2(time*.25*wind,time*.3));tex=clamp((tex-.5)*1.5+.5,0.,1.);float up=rd/(wave.y+.001);float foam=smoothstep(.62,.95,crest*.62+tex*.5)*storm*k;foam+=step(.05,wave.y)*(smoothstep(.72,1.,up)*smoothstep(.25,.6,tex)+smoothstep(.15,.9,up)*smoothstep(.6,.8,ns(vec2(p.x*2.6+tex,p.y*.7+time*1.4)))*.55);float face=up*min(wave.y,2.);c=mix(c,vec3(.004,.02,.028),min(1.,face*.6));c+=vec3(.012,.1,.11)*pow(up,3.)*min(wave.y,2.)*(.45+.9*ns(vec2(p.x*1.3,p.y*.5+time)));
    // Whitewash: a collar that breathes with the swell, and rings that slide off it.
    float wash=0.,lace=.5;for(int i=0;i<${SHORES.length};i++){vec2 o=p-rocks[i].xy*vec2(wide,1.);float r=length(o);if(r>rocks[i].z+5.)continue;vec2 od=o/(r+.01);float an=atan(o.y,o.x),seed=float(i)*2.1,edge=rocks[i].z*(.97+.1*sin(an*3.+seed)+.06*sin(an*7.-seed)),phase=time*1.15+seed+an*1.5,surge=.5+.5*sin(phase),q=r-edge,reach=(.85+.8*storm)*(.55+.75*surge);
    vec2 s1=p-od*(.3*sin(phase))+g*.25;float n=fb(s1*3.3+vec2(seed,time*.12))*.62+ns(s1*9.-time*.5)*.38,k=clamp(q/reach,0.,1.);wash+=smoothstep(0.,.13,n-mix(.37,.7,k))*step(q,reach)*(1.-.45*k);wash+=smoothstep(.14+.1*surge,0.,abs(q))*smoothstep(.3,.5,n)*.8;
    float f=fract(time*.15+seed*.37+.06*sin(an*2.+seed)),ring=q-.35-f*(1.5+1.4*storm);wash+=smoothstep(.34,0.,abs(ring))*(1.-f)*smoothstep(0.,.2,f)*smoothstep(.5,.66,n+.06*sin(an*5.+seed));}
    lace=fb(p*3.1+vec2(time*.16,-time*.22))*.65+ns(p*8.-time*.4)*.35;vec2 qb=abs(p-vec2(-13.6*wide,-7.6))-vec2(10.15*wide,5.35);float qd=length(max(qb,0.))+min(max(qb.x,qb.y),0.),qr=(.3+.4*storm)*(.65+.5*sin(time*1.1+p.x*.7));wash+=smoothstep(max(qr,.05),0.,abs(qd))*smoothstep(.42,.6,lace+.04)*.8;wash=min(wash,1.);
    foam=min(foam,1.);c+=vec3(.02,.05,.065)*storm*smoothstep(.1,1.,crest)*(.4+tex);vec3 air=sky(vec3(0.,.2,-1.));vec3 fl=air*1.1+vec3(.02,.03,.045)+vec3(.9,.8,.7)*day*.7+vec3(.4,.5,.65)*flash.x*.6;c=mix(c,fl,foam*.55);vec3 ww=air*mix(1.2,.45,max(day,gold))+mix(vec3(.1,.14,.18),vec3(.36,.27,.3),gold)*(1.-day)+vec3(.6,.66,.68)*day+vec3(.4,.5,.65)*flash.x*.6;c=mix(c,ww,wash*.82);
    vec3 sum=vec3(0.);for(int i=0;i<${POOLS};i++){float on=pool[i].w;if(on<.01)continue;vec2 o=(p-pool[i].xy)*vec2(1.,.6);float r=length(o)/pool[i].z;float body=smoothstep(1.15,.1,r),rim=smoothstep(.2,0.,abs(r-.94))*.22;vec3 L=normalize(vec3(lamp.x-w.x,lamp.y-w.y,lamp.z-w.z));float df=max(dot(n,L),0.)*.7+.3;vec3 wc=mix(vec3(.12,.5,.5),poolC[i],.45);sum+=on*(wc*(body*.62*df+rim)*(.75+.5*crest)+poolC[i]*(body*min(1.,foam+wash)*1.1+body*smoothstep(.6,.8,tex)*.5+pow(body,6.)*.2));}c+=sum/(1.+.55*max(sum.r,max(sum.g,sum.b)));
    sum=vec3(0.);for(int i=0;i<${LANTERNS};i++){float on=lantern[i].w;if(on<.01)continue;vec3 L=lantern[i].xyz-w;float r=length(L);float sp=pow(max(dot(R,L/r),0.),70.);sum+=lanternC[i]*on*(sp*.8+.07/(1.+r*r*.7)*(.5+tex));}c+=sum/(1.+.9*max(sum.r,max(sum.g,sum.b)));
    if(lamp.w>.01){vec3 L=lamp.xyz-w;float r=length(L);c+=vec3(1.,.66,.3)*lamp.w*(pow(max(dot(R,L/r),0.),60.)*1.6+.26*(.3+tex)/(1.+r*r*.1));}
    if(front>0.){float z=dist-front;float sweep=smoothstep(3.,-5.,-z)*smoothstep(26.,0.,z);c+=vec3(1.,.6,.22)*sweep*(.12+.9*smoothstep(.58,.82,tex));}
    c=mix(c,sky(normalize(vec3(-V.x,.012,-V.z))),smoothstep(mix(60.,30.,storm),mix(175.,105.,storm),dist)*mix(.72,.96,storm));gl_FragColor=vec4(c,1.);}`)); m.frustumCulled = false; return m;
}
export function makeLand(u, wide) {
  const nx = 96, nz = 58, pos = [], col = [], grass = new THREE.Color('#3f6b3c'), dry = new THREE.Color('#6f7a3e'), earth = new THREE.Color('#5d5346'), rock = new THREE.Color('#4b4a47'), c = new THREE.Color(), at = (i, j) => { const x = -25 + i / nx * 23.2 + (j % 2) * .08, d = 23.15 + j / nz * 10.2; return [x * wide, landAt(x, d), 20 - d]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const t of [[0, 1, 2], [0, 2, 3]]) { const v = t.map(k => q[k]), ys = v.map(p => p[1]), steep = Math.max(...ys) - Math.min(...ys), y = (ys[0] + ys[1] + ys[2]) / 3; c.copy(grass).lerp(dry, .5 + .5 * Math.sin(v[0][0] * 1.7 + v[0][2] * 2.3)).lerp(earth, THREE.MathUtils.smoothstep(steep, .09, .24)).lerp(rock, 1 - THREE.MathUtils.smoothstep(y, .25, .75)).multiplyScalar(.82 + .3 * Math.abs(Math.sin(i * 12.9 + j * 78.2 + t[1]))); for (const p of v) { pos.push(...p); col.push(c.r, c.g, c.b); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, solid(u, { double: true }));
}
// Boats, stone, houses and animals share one material: dark shapes until light finds them.
export function solid(u, { window = false, own = null, glow = null, sway = false, double = false } = {}) {
  const un = { ...u, winOn: glow || { value: 0 }, ownC: own || { value: V4(0, 0, 0, 0) } };
  return shader(un, `varying vec3 n,w,c,o;void main(){c=color.rgb;vec3 p=position;o=p;vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}`,
    `uniform float winOn;uniform vec4 ownC;varying vec3 n,w,c,o;void main(){vec3 N=normalize(n);${double ? 'if(!gl_FrontFacing)N=-N;' : ''}vec3 V=normalize(cameraPosition-w);float dist=length(cameraPosition-w);
    vec3 am=mix(mix(vec3(.05,.085,.17),vec3(.055,.08,.1),storm),vec3(.3,.2,.34),gold*(1.-storm*.8));am=mix(am,vec3(.34,.39,.48),day);am*=.65+.35*N.y;vec3 S=normalize(vec3(-.45,max(sunY,.12)+.25,.35));vec3 sc=vec3(.1,.15,.26)*(1.-storm*.6)+vec3(1.,.48,.26)*gold*(1.-storm*.9);sc=mix(sc,vec3(1.05,.86,.64),day);
    vec3 l=am+sc*max(dot(N,S)*.75+.25,0.);l+=vec3(.6,.72,1.)*flash.x*(.25+.5*max(dot(N,normalize(vec3(flash.y,.4,-.4))),0.));
    if(lamp.w>.01){vec3 L=lamp.xyz-w;float r=length(L);l+=vec3(1.,.62,.28)*lamp.w*2.6*max(dot(N,L/r)*.7+.3,0.)/(1.+r*r*.32);}
    vec3 sum=vec3(0.);for(int i=0;i<${POOLS};i++){float on=pool[i].w;if(on<.01)continue;float r=length((w.xz-pool[i].xy)*vec2(1.,.7))/pool[i].z;vec3 L=normalize(lamp.xyz+vec3(0.,1.5,3.)-w);sum+=poolC[i]*on*smoothstep(1.7,.2,r)*(.22+.95*max(dot(N,L),0.));}l+=sum/(1.+.75*max(sum.r,max(sum.g,sum.b)));
    l+=ownC.rgb*ownC.w*(.55+.45*N.y+.3*max(dot(N,V),0.));vec3 k=c*l;float rim=pow(1.-max(dot(N,V),0.),3.);k+=sky(vec3(N.x*.4,.15,-1.))*rim*.5;
    ${window ? 'k=mix(k,vec3(1.,.56,.2)*(1.5+.25*sin(time*2.3+w.x*9.)),winOn);' : ''}
    if(front>0.){float z=dist-front;k+=c*vec3(1.,.6,.25)*smoothstep(26.,0.,z)*smoothstep(-4.,2.,z)*.22;}
    k=mix(k,sky(normalize(vec3(-V.x,.02,-V.z))),smoothstep(mix(48.,32.,storm),mix(130.,88.,storm),dist)*.93);gl_FragColor=vec4(k,1.);}`, { vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide });
}
// One beam: a soft cone from the lamp to the water, with rain and haze moving in it.
export function makeBeam(u) {
  const own = { to: { value: V4(0, 0, 0, 1) }, tint: { value: V3(1, .8, .5) }, k: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 12), shader({ ...u, ...own }, `uniform vec4 to;varying vec2 v;varying vec3 w;void main(){v=uv;vec3 a=lamp.xyz,b=to.xyz,m=mix(a,b,uv.y);vec3 sd=normalize(cross(b-a,m-cameraPosition));m+=sd*(uv.x-.5)*2.*mix(.22,to.w*.95,uv.y);w=m;gl_Position=projectionMatrix*viewMatrix*vec4(m,1.);}`,
    `uniform vec3 tint;uniform float k;varying vec2 v;varying vec3 w;void main(){float x=abs(v.x-.5)*2.;float core=exp(-x*x*5.)*.55+exp(-x*x*26.)*.5;float end=smoothstep(1.,.72,v.y),near=mix(1.5,.34,pow(v.y,.45));float haze=.62+.55*fb(w.xy*.5+vec2(-time*.5*wind,time*.2))+storm*.45*smoothstep(.72,.95,ns(vec2(w.x*7.+w.y*1.4*wind,w.y*1.1+time*13.)));gl_FragColor=vec4(tint*core*end*near*haze*k*smoothstep(0.,.02,v.y),1.);}`, { ...add, side: THREE.DoubleSide, depthTest: true }));
  m.userData.own = own; m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
}
export const FOGS = 4, PUFFS = 13;
export function makeFog(u) {
  const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; const pl = new THREE.PlaneGeometry(1, 1); g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); const s = new Float32Array(FOGS * PUFFS * 4); for (let i = 0; i < FOGS * PUFFS; i++) { const a = i * 2.4, r = Math.sqrt((i % PUFFS + .3) / PUFFS); s.set([Math.cos(a) * r, Math.sin(a) * r, Math.random(), Math.floor(i / PUFFS)], i * 4); } g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = FOGS * PUFFS;
  const own = { bank: { value: arr(FOGS, () => V4(0, 0, 1, 0)) } }, m = new THREE.Mesh(g, shader({ ...u, ...own }, `uniform vec4 bank[${FOGS}];attribute vec4 s;varying vec2 v;varying float a,sd;varying vec3 w;void main(){v=uv;sd=s.z;vec4 b=bank[int(s.w)];a=b.w;float r=b.z;vec3 c=vec3(b.x+s.x*r*.95,.9+s.z*1.6+.2*sin(time*.5+s.z*20.),b.y+s.y*r*.6);vec4 q=viewMatrix*vec4(c,1.);float size=r*(.85+.5*s.z);q.xy+=position.xy*vec2(size*1.35,size*.72);w=c+vec3(position.x*size*1.3,position.y*size*.7,0.);gl_Position=projectionMatrix*q;}`,
    `varying vec2 v;varying float a,sd;varying vec3 w;void main(){if(a<.01)discard;vec2 q=v-.5;float n=fb(v*2.6+vec2(time*.06+sd*9.,sd*17.-time*.03));float m=smoothstep(.5,.08,length(q)+(.5-n)*.42);vec3 c=mix(vec3(.085,.115,.15),vec3(.16,.2,.24),v.y*n*1.4)+vec3(.6,.7,.9)*flash.x*.35;for(int i=0;i<${POOLS};i++){float on=pool[i].w;if(on<.01)continue;float r=length(w.xz-pool[i].xy);c+=poolC[i]*on*.3*smoothstep(pool[i].z*2.2,0.,r);}gl_FragColor=vec4(c,m*a*.5);}`, { transparent: true, depthWrite: false })); m.userData.own = own; m.frustumCulled = false; m.renderOrder = 7; return m;
}
export function makeRain(u) {
  const n = 2600, s = new Float32Array(n * 8); for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(), d = Math.random(); s.set([a, b, c, d, a, b, c, d + 2], i * 8); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4));
  const m = new THREE.LineSegments(g, shader(u, `attribute vec4 s;varying float a;void main(){float end=step(1.5,s.w),id=s.w-end*2.;float f=fract(s.z-time*(1.5+id*.6));vec3 c=vec3((s.x-.5)*46.,f*18.-1.,18.-s.y*34.);c.x+=wind*(f*-5.);c+=vec3(-wind*.16,.52,0.)*end*(.7+id*.6);c.x+=cameraPosition.x;a=step(id,storm*1.1-.15)*storm*(.35+.65*end);gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}`, 'varying float a;void main(){gl_FragColor=vec4((vec3(.34,.44,.56)+flash.x*.5)*a*.36,1.);}', add)); m.frustumCulled = false; m.renderOrder = 8; return m;
}
// Sparks that travel: gathered sunlight, spray, embers and the light given back all use it.
export class Flow {
  constructor(u, max = 1800) {
    this.max = max; this.i = 0; const g = this.g = new THREE.BufferGeometry(), A = (n, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage)); A('position', 3); A('to', 3); A('when', 4); A('tint', 4); g.attributes.when.array.fill(-99); this.u = u; this.px = { value: 900 };
    this.mesh = new THREE.Points(g, shader({ ...u, px: this.px }, 'uniform float px;attribute vec3 to;attribute vec4 when,tint;varying vec3 c;varying float a;void main(){float f=(time-when.x)/when.y;vec3 p=mix(position,to,f<0.?0.:when.w<.0?1.-pow(1.-f,2.2):f*f*(3.-2.*f));float arc=abs(when.w);p.y+=arc*4.*f*(1.-f);p.x+=sin(f*9.+when.x*7.)*.12*step(1.,when.y);a=step(0.,f)*step(f,1.)*smoothstep(0.,.08,f)*smoothstep(1.,.75,f);c=tint.rgb;vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=min(90.,px*when.z/-w.z);gl_Position=projectionMatrix*w;if(a<.004)gl_Position=vec4(2.,2.,2.,1.);}', 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*(smoothstep(.5,0.,d)*.4+smoothstep(.18,0.,d)*1.5),1.);}', add)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  // arc > 0 glides between the ends; arc < 0 bursts out and slows down.
  send(from, to, dur, size, color, arc = 1, delay = 0) { const a = this.g.attributes, i = this.i; this.i = (i + 1) % this.max; a.position.setXYZ(i, from.x, from.y, from.z); a.to.setXYZ(i, to.x, to.y, to.z); a.when.setXYZW(i, this.u.time.value + delay, dur, size, arc); a.tint.setXYZW(i, color.x ?? color.r, color.y ?? color.g, color.z ?? color.b, 1); this.dirty = true; }
  update() { if (this.dirty) { for (const k of ['position', 'to', 'when', 'tint']) this.g.attributes[k].needsUpdate = true; this.dirty = false; } }
}
export function makeFlame(u) {
  const own = { size: { value: 0 }, lean: { value: 0 }, k: { value: 1 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({ ...u, ...own }, 'varying vec2 v;void main(){v=uv*vec2(2.,1.)-vec2(1.,0.);vec4 w=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);w.xy+=vec2(position.x*2.2,position.y+.36)*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*w;}',
    `uniform float size,lean,k;varying vec2 v;void main(){vec2 p=v*vec2(1.1,1.);p.y=(p.y-.12)/max(size*.86,.05);p.x/=max(.3,size)*.95;p.x-=lean*p.y*p.y*.9;float t=time*2.2;p.x+=(ns(vec2(p.y*2.6-t,t*.3))-.5)*.42*smoothstep(.05,1.,p.y)+(ns(vec2(p.y*6.-t*1.7,3.))-.5)*.16*p.y;float w=.36*pow(clamp((p.y+.07)/.24,0.,1.),.5)*pow(max(0.,1.-p.y*.98),.85);float d=abs(p.x)/(w+.001),in_=step(-.06,p.y)*step(p.y,1.02);float body=smoothstep(1.,.55,d)*in_,core=smoothstep(.72,.1,d+p.y*.55)*in_;vec3 c=mix(vec3(1.,.28,.05),vec3(1.,.68,.2),smoothstep(1.,.2,d+p.y*.3))*body*1.5+vec3(1.,.92,.68)*core*.8;c*=1.-.45*smoothstep(.22,0.,p.y)*body;vec2 q=v-vec2(0.,.2);float halo=exp(-dot(q,q)*9.)*(.06+.16*size);c+=vec3(1.,.5,.16)*halo*smoothstep(1.,.75,abs(v.x))*smoothstep(1.,.7,v.y);gl_FragColor=vec4(c*k*step(.01,size),1.);}`, add)); m.userData.own = own; m.renderOrder = 5; m.frustumCulled = false; return m;
}
// Wind you can see, with a still wake behind every hand. Drawn over the ember scene.
export function makeGale(u) {
  const own = { k: { value: 0 }, dir: { value: 1 }, aspect: { value: 1.78 }, hand: { value: arr(POOLS, () => V3(0, 0, 0)) }, core: { value: V3(.5, .4, 0) } }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({ ...u, ...own }, 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    `uniform float k,dir,aspect;uniform vec3 hand[${POOLS}],core;varying vec2 v;void main(){vec2 p=vec2(v.x*aspect,v.y);float open=1.,bend=0.;vec3 c=vec3(0.);for(int i=0;i<${POOLS};i++){if(hand[i].z<.01)continue;vec2 o=p-vec2(hand[i].x*aspect,hand[i].y);float down=o.x*dir;float lee=smoothstep(-.06,.05,down)*smoothstep(.95,.1,down)*smoothstep(.17,.07,abs(o.y));open*=1.-lee*.95*hand[i].z;bend+=o.y*.6*exp(-dot(o,o)*28.);float r=length(o);c+=vec3(1.,.62,.28)*hand[i].z*(exp(-r*r*90.)*.5+smoothstep(.02,0.,abs(r-.105))*.16);}
    vec2 q=vec2(p.x-dir*time*1.7,(p.y-bend)*1.+.02*sin(p.x*5.+time));float s=0.;for(int i=0;i<3;i++){float f=float(i);vec2 z=vec2(q.x*(1.1+f*.4)-dir*time*f*.6,q.y*(34.+f*22.)+f*7.);float l=ns(z);s+=smoothstep(.7,.96,l)*(.5-f*.12);}float env=.55+.45*fb(vec2(q.x*.6,q.y*2.));c+=vec3(.42,.56,.72)*s*env*open;gl_FragColor=vec4(c*k,1.);}`, { ...add, depthTest: false })); m.userData.own = own; m.renderOrder = 12; m.frustumCulled = false; m.visible = false; return m;
}
export function makeGulls(u) {
  const n = 22, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .12, 1, 0, -.1, 0, 0, -.16, 0, 0, .12, 0, 0, -.16, -1, 0, -.1], 3)); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; const own = { k: { value: 0 } };
  const m = new THREE.Mesh(g, shader({ ...u, ...own }, 'attribute vec4 s;uniform float k;varying float a;void main(){float t=time*(.12+s.x*.1)+s.y*6.28;vec3 c=vec3(cos(t)*(6.+s.z*13.),5.+s.w*6.+sin(t*2.)*.8,-12.-s.x*16.+sin(t)*7.);float yaw=-t-1.57;vec3 p=position*(.42+.2*s.z);p.y+=abs(position.x)*sin(time*(5.+s.x*3.)+s.y*20.)*.22;p.x*=.95;float cs=cos(yaw),sn=sin(yaw);p=vec3(cs*p.x+sn*p.z,p.y,-sn*p.x+cs*p.z);a=step(s.y,k);gl_Position=projectionMatrix*viewMatrix*vec4(c+p,1.);if(a<.5)gl_Position=vec4(2.,2.,2.,1.);}', 'varying float a;void main(){gl_FragColor=vec4(vec3(.95,.86,.8)*(.35+.65*day+.3*gold),1.);}', { side: THREE.DoubleSide })); m.userData.own = own; m.frustumCulled = false; return m;
}
