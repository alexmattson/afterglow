// The cavern that is also the instrument: ten ringing crystals, hanging threads,
// a still lake that is a drum, and the lights that travel from them to the bird.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CRYSTALS, THREADS } from './resonanceScore.js';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep; export const HANDS = 8;
const VH = 2 * Math.tan(THREE.MathUtils.degToRad(17.5)); export const EYE = new THREE.Vector3(0, 3, 13);
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// The camera looks straight ahead, so a screen point and a depth give a place in the cave.
export const placeAt = (sx, sy, z, aspect, out = new THREE.Vector3()) => { const d = EYE.z - z; return out.set((sx - .5) * d * VH * aspect, EYE.y - (sy - .5) * d * VH, z); };
export const onWater = sy => EYE.z - EYE.y / ((sy - .5) * VH); // depth at which the lake shows at this screen height

// One light for everything: dusk from the far arches, dawn from above, every ringing
// crystal and every hand. Cheap enough to work out per vertex.
export const LIGHT = `uniform float time,dawn,wake,beat;uniform vec3 cA,cB,cC,haze,keyDir;uniform vec4 hands[${HANDS}],glows[10];
  vec3 tint(float i){float k=mod(i,3.);return k<.5?cA:k<1.5?cB:cC;}
  vec3 lit(vec3 p,vec3 n){vec3 s=mix(haze*(.55+.25*n.y),vec3(.46,.33,.38)+vec3(.24,.17,.1)*n.y,dawn);
    s+=mix(vec3(1.,.5,.36)*.5,vec3(1.35,.85,.55),dawn)*max(0.,dot(n,normalize(mix(vec3(0.,.25,-1.),vec3(-.25,.9,.35),dawn))));
    s+=vec3(1.,.84,.86)*(.4+.3*wake)*max(0.,dot(n,normalize(vec3(-.35,.5,.9))))*(1.-.4*dawn);
    vec3 g=vec3(0.);for(int i=0;i<10;i++){vec3 d=glows[i].xyz-p;float r=dot(d,d);g+=tint(float(i))*glows[i].w*(.35+.65*max(0.,dot(n,d)/sqrt(r+.01)))*3.2/(1.6+r);}
    for(int i=0;i<${HANDS};i++){vec3 d=hands[i].xyz-p;float r=dot(d,d);g+=mix(vec3(1.,.9,.8),tint(float(i)),.45)*hands[i].w*(.4+.6*max(0.,dot(n,d)/sqrt(r+.01)))*2.2/(1.+r*1.3);}return s+g/(1.+.75*max(g.r,max(g.g,g.b)));}`;
export const FOG = 'vec3 air(vec3 c,float d){return mix(c,mix(haze*.55,vec3(.6,.36,.32),dawn),smoothstep(13.,34.,d)*.6);}';
export const sharedLight = () => ({ time: { value: 0 }, dawn: { value: 0 }, wake: { value: 0 }, beat: { value: 0 }, cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, cC: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, keyDir: { value: new THREE.Vector3() }, hands: { value: Array.from({ length: HANDS }, () => new THREE.Vector4(0, -90, 0, 0)) }, glows: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -90, 0, 0)) } });

function crystalGeometry() {
  const pos = [], bary = [], ring = (y, r, k) => [Math.cos(k / 6 * TAU) * r, y, Math.sin(k / 6 * TAU) * r], tri = (...v) => { v.forEach(p => pos.push(...p)); bary.push(1, 0, 0, 0, 1, 0, 0, 0, 1); }, quad = (a, b, c, d) => { [a, b, c, a, c, d].forEach(p => pos.push(...p)); bary.push(1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1); };
  for (let k = 0; k < 6; k++) { const tip = [.16, 1, -.1], w = k => .76 + .05 * Math.sin(k * 2.4); quad(ring(0, .74, k), ring(0, .74, k + 1), ring(w(k + 1), 1, k + 1), ring(w(k), 1, k)); tri(ring(w(k), 1, k), ring(w(k + 1), 1, k + 1), tip); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('bary', new THREE.Float32BufferAttribute(bary, 3)); g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < n.count; i++) if (n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i) < -.01) { for (let j = 0; j < n.count; j++) n.setXYZ(j, -n.getX(j), -n.getY(j), -n.getZ(j)); break; } return g;
}
function rockGeometry(seed, detail = 3) { const ico = new THREE.IcosahedronGeometry(1, detail * 3); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const g = mergeVertices(ico, 1e-3), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone().multiplyScalar(1.7).addScalar(seed), f = Math.sin(q.x * 1.9 + Math.sin(q.y * 2.3)) * Math.cos(q.z * 2.1 + q.y) * .16 + Math.abs(Math.sin(q.x * 4.3 + q.z * 3.1) * Math.sin(q.y * 4.9)) * .12; v.multiplyScalar(1 + f); p.setXYZ(i, v.x, v.y, v.z); } ico.dispose(); g.computeVertexNormals(); return g; }

export class Cave {
  constructor(cinema, shared, cave, dawn) {
    this.cinema = cinema; this.u = shared; this.r = seeded(77); this.state = CRYSTALS.map(c => ({ ...c, charge: 0, ring: 9, power: 0, sing: 0, want: 0, pos: new THREE.Vector3() })).sort((a, b) => a.i - b.i); this.cs = { value: this.state.map(() => new THREE.Vector4()) }; this.sparkN = 0; this.flightN = 0; this.rippleN = 0; this.open = 0;
    this.buildSky(cave, dawn); this.buildRocks(); this.buildCrystals(); this.buildThreads(); this.buildLake(); this.buildSparks(); this.buildFlights(); this.buildArches(); this.buildShafts(); this.layout();
  }
  get aspect() { return this.cinema.camera.aspect; }
  material(o) { return new THREE.ShaderMaterial({ ...o, uniforms: { ...this.u, ...o.uniforms } }); }
  glowMaterial(o) { return this.material({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o }); }
  add(mesh, small) { mesh.frustumCulled = false; if (small) mesh.layers.set(1); this.cinema.scene.add(mesh); return mesh; }
  buildSky(a, b) {
    // Two paintings of the same place. The ceiling opens from its middle outwards.
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material({ depthWrite: false, uniforms: { a: { value: a }, b: { value: b }, open: { value: 0 }, uv0: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D a,b;uniform float open;uniform vec2 uv0;${LIGHT}varying vec2 q;void main(){vec2 u=(q-.5)*uv0+.5;vec3 n=texture2D(a,u).rgb,m=texture2D(b,u).rgb;float l=dot(n,vec3(.33));n=mix(n,l*haze*7.,.62);n*=.9+wake*.72;
        vec2 c=(u-vec2(.5,.36))*vec2(1.79,1.);float arch=exp(-dot(c*vec2(1.5,1.9),c*vec2(1.5,1.9))*3.);n+=cA*arch*(.05+.17*wake+.1*beat*wake);
        vec3 sum=vec3(0.);for(int i=0;i<10;i++){float s=mod(float(i),2.)*2.-1.;vec2 k=(u-vec2(.5+s*(.46-.035*float(i)),.34))*vec2(1.79,1.);sum+=tint(float(i))*glows[i].w*exp(-dot(k,k)*7.);}n+=n*1.7*sum/(1.+.8*sum);
        float r=distance(u*vec2(1.79,1.),vec2(.895,1.02)),g=atan(u.x-.5,1.02-u.y),e=open*2.15-r-.02+.07*abs(sin(g*4.))+.012*sin(g*31.+r*9.),k=smoothstep(0.,.035,e);vec3 rim=mix(cA,vec3(1.,.85,.6),.5)*(smoothstep(-.015,.02,e)*smoothstep(.09,.02,e)*1.3+exp(-abs(e)*14.)*.13)*smoothstep(1.,.93,open)*smoothstep(0.,.05,open);
        m=mix(vec3(dot(m,vec3(.33))),m,1.22)*m/(m+.06)*(.94+.07*sin(u.x*9.+time*.35)*smoothstep(.4,1.,u.y));gl_FragColor=vec4(mix(n,m,k)+rim,1.);}` })); this.sky.renderOrder = -10; this.sky.position.set(0, EYE.y, -24); this.add(this.sky);
  }
  buildRocks() {
    const mat = this.material({ uniforms: {}, vertexShader: `${LIGHT}varying vec3 c,w,n;void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix*instanceMatrix)*normal);w=p.xyz;c=lit(w,n);gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `${LIGHT}${FOG}varying vec3 c,w,n;void main(){float s=.5+.5*sin(w.y*13.+sin(w.x*5.)*1.4+sin(w.z*4.));float g=.78+.22*s;vec3 alb=mix(vec3(.19,.1,.13),vec3(.4,.26,.27),smoothstep(.2,.9,n.y))*g;vec3 k=alb*c;k+=cB*.06*smoothstep(.35,.0,w.y)*(.4+wake);gl_FragColor=vec4(air(k,distance(w,cameraPosition)),1.);}` });
    this.rocks = this.add(new THREE.InstancedMesh(rockGeometry(1), mat, 26)); this.rockInfo = []; const r = this.r;
    for (const c of this.state) this.rockInfo.push({ c, s: [1.15 + r() * .3, .34 + r() * .12, .8], y: -.08, turn: r() * TAU }); this.rockInfo.push({ nest: 1, s: [1.95, .95, 1.35], y: -.12, turn: .6 }, { nest: 1, s: [1.2, .55, 1], y: -.1, dx: -1.6, dz: .5, turn: 2 }, { nest: 1, s: [1.05, .48, .9], y: -.1, dx: 1.65, dz: .35, turn: 4 });
    for (let i = 0; i < 13; i++) { const side = i % 2 ? 1 : -1; this.rockInfo.push({ far: 1, sx: .5 + side * (.2 + .36 * (i / 13)), sy: .735 + r() * .035, s: [1.3 + r() * 1.3, .3 + r() * .4, .8], y: -.05, turn: r() * TAU }); }
  }
  buildCrystals() {
    const list = []; const r = this.r; for (const c of this.state) { list.push({ c, main: 1, r: 1, h: 1, dx: 0, dz: 0, tilt: 0, lean: 0 }); for (const k of [-1, 1]) list.push({ c, r: .62 + r() * .14, h: .5 + r() * .22, dx: k * (.95 + r() * .2), dz: -.35 + r() * .9, tilt: -k * (.09 + r() * .1), lean: (r() - .5) * .12 });
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + r() * .9; list.push({ c, r: .26 + r() * .26, h: .13 + r() * .2, dx: Math.cos(a) * 1.7, dz: .5 + Math.sin(a) * .9, tilt: -Math.cos(a) * (.3 + r() * .4), lean: Math.sin(a) * .35 }); } }
    this.shards = list; const g = new THREE.InstancedBufferGeometry().copy(crystalGeometry()); g.setAttribute('owner', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(s => [s.c.i, s.main ? 1 : .55])), 2)); g.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(list.map(() => r())), 1));
    const mat = this.material({ uniforms: { cs: this.cs }, vertexShader: `uniform vec4 cs[10];attribute vec3 bary;attribute vec2 owner;attribute float shade;varying vec3 b,w,n,l;varying vec4 s;varying vec2 o;varying float sh;void main(){b=bary;o=owner;sh=shade;l=position;s=cs[int(owner.x+.5)];vec3 p=position;float q=s.x*.035*owner.y;p.xz*=1.+q;mat4 m=modelMatrix*instanceMatrix;vec4 k=m*vec4(p,1.);k.x+=sin(s.w*26.)*exp(-s.w*3.2)*.055*s.y*position.y*position.y;w=k.xyz;n=normalize(mat3(m)*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));gl_Position=projectionMatrix*viewMatrix*k;}`,
      fragmentShader: `${LIGHT}${FOG}varying vec3 b,w,n,l;varying vec4 s;varying vec2 o;varying float sh;
        // What the stone sees: a warm arch behind, dark rock around, the open roof at dawn.
        vec3 env(vec3 d){float w=exp(-dot(d.xy-vec2(0.,.05),d.xy-vec2(0.,.05))*2.6);vec3 e=haze*(.3+.5*smoothstep(-.6,.4,d.y))+vec3(1.,.62,.46)*w*(.75+.5*wake);e+=vec3(.55,.5,.75)*smoothstep(.45,.95,d.z*.6+d.y*.6)*.55;return mix(e,vec3(1.1,.72,.5)*(.35+.9*smoothstep(-.2,.9,d.y)),dawn*.85);}
        void main(){vec3 N=normalize(n),V=normalize(cameraPosition-w),T=tint(o.x);T=mix(T,vec3(dot(T,vec3(.4))),.1);float nv=clamp(abs(dot(N,V)),0.,1.),f=.05+.95*pow(1.-nv,3.),near=min(b.x,min(b.y,b.z)),e=1.-smoothstep(0.,.05,near),e2=1.-smoothstep(0.,.2,near);
          vec3 R=refract(-V,N,.64),H=reflect(-V,N);float foot=smoothstep(-.02,.42,l.y),high=smoothstep(.15,1.,l.y);
          // A few flat flaws and one bright vein, seen a little way along the bent ray.
          float flaw=0.,core=0.;for(int i=1;i<=3;i++){vec3 p=l+R*vec3(1.,.3,1.)*float(i)*.34;vec3 g=normalize(vec3(sin(sh*40.+float(i)*2.),1.7+sin(sh*17.),cos(sh*23.+float(i))));float q=abs(fract(dot(p*vec3(1.,2.6,1.),g)*.85+sh*7.)-.5);flaw+=smoothstep(.06,.0,q)*.34/float(i);core+=exp(-dot(p.xz,p.xz)*6.5)*.34;}
          float ring=s.y*exp(-pow((l.y-s.w*2.1)*4.6,2.))*o.y*smoothstep(1.3,.2,s.w),sing=s.z*o.y,power=.2+.26*wake+s.x*.75*o.y+sing*(1.+.22*sin(l.y*11.-time*7.))+beat*wake*.1;
          vec3 glass=T*env(R)*(1.05+.5*high)*(.45+.55*foot)+T*flaw*(.25+.8*power);vec3 c=glass+mix(T,vec3(1.,.96,.9),.18+.3*min(1.,s.x+sing))*core*power*(.35+1.15*high)*foot;
          c+=env(H)*f*1.15+vec3(1.,.93,1.)*pow(max(0.,dot(H,normalize(vec3(-.5,.6,.65)))),30.)*.8;c+=mix(T,vec3(1.),.45)*(e*(.3+.4*power)+e2*.1*power)*foot;
          c+=mix(T,vec3(1.,.97,.92),.5)*(ring*1.7+sing*.2)*foot;c*=.35+.65*foot;gl_FragColor=vec4(air(c,distance(w,cameraPosition)),1.);}` });
    this.crystals = this.add(new THREE.InstancedMesh(g, mat, list.length));
  }
  buildThreads() {
    const seg = 26, pos = [], idx = []; for (let k = 0; k <= seg; k++) for (const e of [-1, 1]) pos.push(e, k / seg, 0); for (let k = 0; k < seg; k++) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('id', new THREE.InstancedBufferAttribute(new Float32Array(THREADS.map(t => t.i)), 1)); g.instanceCount = THREADS.length;
    this.threads = THREADS.map(t => ({ ...t, push: 0, v: 0, glow: 0 })); this.ts = { value: THREADS.map(() => new THREE.Vector4()) }; this.tp = { value: THREADS.map(() => new THREE.Vector4()) };
    this.add(new THREE.Mesh(g, this.glowMaterial({ uniforms: { ts: this.ts, tp: this.tp, shown: { value: 1 } }, side: THREE.DoubleSide, vertexShader: `${LIGHT}uniform vec4 ts[${THREADS.length}],tp[${THREADS.length}];attribute float id;varying float v,g,hue;varying vec2 q;void main(){int i=int(id+.5);vec4 s=ts[i],p=tp[i];v=position.y;g=s.y;hue=id;float y=mix(p.y,p.z,v);float b=s.x*sin(v*1.9)+s.x*.0;b+=sin(time*.7+id*1.7)*.05*v*v+sin(v*9.-time*11.)*s.y*.035*v;float bead=smoothstep(.93,1.,v);float wide=.02+.085*bead;q=vec2(position.x,v);gl_Position=projectionMatrix*viewMatrix*vec4(p.x+b+position.x*wide,y,p.w,1.);}`,
      fragmentShader: `${LIGHT}varying float v,g,hue;varying vec2 q;void main(){vec3 T=tint(hue);float x=abs(q.x),line=exp(-x*x*7.);float d=fract(v*17.+hue*.37),dots=smoothstep(.42,.0,abs(d-.5))*smoothstep(.1,.5,v);float bv=(v-.972)/.026,bead=smoothstep(1.,.35,length(vec2(x*(bv<0.?1.+1.1*-bv:1.),bv)));gl_FragColor=vec4((T*line*(.1+.3*wake*dots+.35*dots)*smoothstep(0.,.35,v)+mix(T,vec3(1.),.4)*(bead*(1.3+2.2*g)+line*g*(.5+1.4*dots)))*(1.-.55*dawn),1.);}` })), true);
  }
  buildLake() {
    const mesh = this.lake = new Reflector(new THREE.PlaneGeometry(90, 36), { textureWidth: 768, textureHeight: 432, multisample: 0, clipBias: .02, shader: { name: 'Lake', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: 'uniform mat4 textureMatrix;varying vec4 t;varying vec3 w;void main(){t=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform vec4 ripples[14];uniform vec3 deep;${LIGHT}varying vec4 t;varying vec3 w;
        void main(){float d=distance(w,cameraPosition);vec2 s=vec2(sin(w.x*1.7+time*.55+sin(w.z*2.3)),cos(w.z*3.1-time*.6+sin(w.x*1.1)))*.0035;float foam=0.;
          for(int i=0;i<14;i++){float a=time-ripples[i].z;if(a>5.||ripples[i].w<=0.)continue;vec2 v=w.xz-ripples[i].xy;v.y*=1.;float r=length(v)+.001,f=a*1.9,k=ripples[i].w*exp(-a*.95)*exp(-pow((r-f)*1.5,2.));float wave=sin((r-f)*8.5);s+=v/r*wave*k*.055;foam+=k*(.45+.55*wave);}
          for(int i=0;i<${HANDS};i++){float r=length(w.xz-hands[i].xz);foam+=hands[i].w*smoothstep(.9,.0,hands[i].y)*exp(-r*r*1.6)*.35;}
          vec4 q=t;q.xy+=s*q.w;vec3 c=texture2DProj(tDiffuse,q).rgb;vec3 V=normalize(cameraPosition-w);float f=.3+.7*pow(1.-V.y,2.6);vec3 k=mix(deep*(.5+.6*wake)+deep*dawn*1.5,c,clamp(f,0.,.94));
          k+=mix(cA,cC,.5+.5*sin(w.x*.5))*max(foam,0.)*(.5+.5*wake);gl_FragColor=vec4(k,smoothstep(24.6,20.,d));}` } });
    mesh.material.transparent = true; Object.assign(mesh.material.uniforms, { ...this.u, deep: { value: new THREE.Color() }, ripples: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, -99, 0)) } }); mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0, 4); mesh.renderOrder = -5; this.add(mesh); this.cinema.camera.layers.enable(1);
  }
  // Sparks: short lived points with a birth place, a push and a colour.
  buildSparks() {
    const n = this.sparkMax = 900, g = new THREE.BufferGeometry(); this.sp = ['position', 'vel', 'info'].map(k => { const a = new THREE.BufferAttribute(new Float32Array(n * (k === 'info' ? 4 : 3)), k === 'info' ? 4 : 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); for (let i = 0; i < n; i++) this.sp[2].setXYZW(i, -99, 1, 0, 0);
    this.sparks = this.add(new THREE.Points(g, this.glowMaterial({ uniforms: { px: { value: 700 } }, vertexShader: `${LIGHT}uniform float px;attribute vec3 vel;attribute vec4 info;varying vec3 c;varying float a;void main(){float t=time-info.x,k=t/info.y;a=step(0.,t)*step(k,1.)*pow(1.-clamp(k,0.,1.),1.4);vec3 p=position+vel*(1.-exp(-t*2.2))/2.2;p.y-=info.w*t*t;p.x+=sin(t*3.+vel.x*9.)*.06;c=mix(tint(info.z),vec3(1.),.3);vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=a<=0.?0.:px*(.055+.05*fract(vel.y*7.3))/-w.z;gl_Position=projectionMatrix*w;}`, fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*(smoothstep(.5,0.,d)*.55+smoothstep(.17,0.,d)*1.3),1.);}' })), true);
    const m = 260, h = new THREE.BufferGeometry(), s = new Float32Array(m * 4); for (let i = 0; i < s.length; i++) s[i] = this.r(); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); h.setAttribute('s', new THREE.BufferAttribute(s, 4));
    this.dust = this.add(new THREE.Points(h, this.glowMaterial({ uniforms: { px: this.sparks.material.uniforms.px }, vertexShader: `${LIGHT}uniform float px;attribute vec4 s;varying vec3 c;void main(){vec3 p=vec3((s.x-.5)*20.+sin(time*.13+s.z*30.)*.8,fract(s.y+time*(.006+.01*s.w)+dawn*.1)*8.,mix(-8.,6.,s.z));c=mix(tint(floor(s.w*3.)),vec3(1.,.8,.55),dawn)*(.15+.7*wake+dawn*.5)*pow(.5+.5*sin(time*(.5+s.x)+s.y*40.),2.);vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=px*(.02+.045*s.w)/-w.z;gl_Position=projectionMatrix*w;}`, fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,0.,d),1.);}' })), true);
  }
  // Every note sends one small feather of light to the bird.
  buildFlights() {
    const N = this.flightMax = 120, g = new THREE.InstancedBufferGeometry(), pos = [], idx = []; for (let k = 0; k <= 6; k++) for (const e of [-1, 1]) pos.push(e, k / 6, 0); for (let k = 0; k < 6; k++) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = N;
    this.fl = ['from', 'to', 'when'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }); for (let i = 0; i < N; i++) this.fl[2].setXYZW(i, -99, 1, 0, 0);
    this.add(new THREE.Mesh(g, this.glowMaterial({ side: THREE.DoubleSide, vertexShader: `${LIGHT}attribute vec4 from,to,when;varying vec2 q;varying vec3 c;varying float a;vec3 path(float k){vec3 m=mix(from.xyz,to.xyz,.5)+vec3(from.w*.9,1.5+to.w,.9);float e=k*k*(3.-2.*k);return mix(mix(from.xyz,m,e),mix(m,to.xyz,e),e);}
        void main(){float k=(time-when.x)/when.y;a=step(0.,k)*step(k,1.)*smoothstep(0.,.1,k)*smoothstep(1.,.93,k);k=clamp(k,0.,1.);vec3 p=path(k),n=path(min(k+.04,1.02))-p;vec2 d=normalize(n.xy+vec2(.0001,.0002)),s=vec2(-d.y,d.x);float y=position.y,w=.12*sin(min(1.,y*1.1)*3.1416)*(1.-y*.35),L=.7*(a>0.?1.:0.);float flip=.35+.65*abs(cos(time*5.+from.w*20.));p.xy+=d*(y-.5)*L+s*position.x*w*flip+s*sin(y*3.)*.05;q=vec2(position.x,y);c=mix(tint(when.z),vec3(1.,.95,.85),.35);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec2 q;varying vec3 c;varying float a;void main(){float x=abs(q.x);gl_FragColor=vec4(c*a*((1.-x*x)*(1.15+.35*sin(q.y*60.-x*9.))+smoothstep(.16,0.,x)*1.6),1.);}' })), true);
  }
  // Two held crystals join: an arch of light carries the harmony between them.
  buildArches() {
    const seg = 40, pos = [], idx = []; for (let k = 0; k <= seg; k++) for (const e of [-1, 1]) pos.push(k / seg, e, 0); for (let k = 0; k < seg; k++) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.arches = Array.from({ length: 6 }, (_, i) => { const m = this.add(new THREE.Mesh(i ? g : g, this.glowMaterial({ side: THREE.DoubleSide, uniforms: { p0: { value: new THREE.Vector3() }, p1: { value: new THREE.Vector3() }, k: { value: 0 }, h0: { value: 0 }, h1: { value: 0 } }, vertexShader: `${LIGHT}uniform vec3 p0,p1;uniform float k,h0,h1;varying vec2 q;varying vec3 c;vec3 at(float u){vec3 p=mix(p0,p1,u);float s=length(p1-p0);p.y+=sin(u*3.1416)*(.5+s*.2);return p;}void main(){float u=position.x;vec3 p=at(u),t=at(u+.01)-at(u-.01);vec2 n=normalize(vec2(-t.y,t.x));p.xy+=n*position.y*(.2+.05*sin(u*14.-time*5.));q=position.xy;c=mix(tint(h0),tint(h1),u);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'uniform float k,time;varying vec2 q;varying vec3 c;void main(){float y=abs(q.y+.35*sin(q.x*16.-time*4.2)),z=abs(q.y-.35*sin(q.x*13.+time*3.6));float on=smoothstep(0.,.06,k-abs(q.x-.5)*-0.-max(0.,.5-abs(q.x-.5))*.0);gl_FragColor=vec4((c*(exp(-q.y*q.y*5.)*.3+exp(-y*y*60.)*.9+exp(-z*z*60.)*.7)+vec3(1.)*exp(-y*y*300.)*.5)*k*on,1.);}' })), false); m.visible = false; return m; });
  }
  buildShafts() {
    this.shafts = [-.32, -.14, .02, .17, .35].map((x, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.glowMaterial({ uniforms: { k: { value: 0 }, seed: { value: i * 2.3 } }, vertexShader: 'varying vec2 q;void main(){q=uv;vec3 p=position;p.x*=mix(1.7,.35,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float k,time,seed;varying vec2 q;void main(){float x=abs(q.x-.5)*2.;float b=exp(-x*x*3.5)*smoothstep(0.,.35,q.y)*(.8+.2*sin(q.x*22.+time*.6+seed));gl_FragColor=vec4(vec3(1.,.74,.45)*b*k*(.7+.3*sin(time*.4+seed)),1.);}' })); m.position.set(x * 17, 5.4, -6 - i % 2 * 2); m.rotation.z = -x * .75; m.scale.set(2.9, 13, 1); m.visible = false; return this.add(m, true); });
  }
  layout() {
    const A = this.aspect, o = new THREE.Object3D(), d = EYE.z + 24, h = d * VH, r = A / (1920 / 1072); this.sky.scale.set(h * A * 1.04, h * 1.04, 1); this.sky.material.uniforms.uv0.value.set(Math.min(1, r), Math.min(1, 1 / r));
    const squeeze = Math.min(1, A / 1.6); for (const c of this.state) { const z = onWater(c.base); placeAt(c.x, c.base, z, A, c.pos); const far = EYE.z - z; c.h = (c.base - c.top) * far * VH; c.w = c.r * .95 * far * VH * squeeze; c.tip = c.pos.clone().setY(c.h * .95); c.mid = c.pos.clone().setY(c.h * .55); }
    this.shards.forEach((s, i) => { const { c } = s; o.position.set(c.pos.x + s.dx * c.w, -.06, c.pos.z + s.dz * c.w); o.rotation.set(s.lean, i * 1.3, s.tilt, 'ZXY'); o.scale.set(c.w * s.r, c.h * s.h * (s.main ? 1.03 : 1), c.w * s.r); if (s.main) o.rotation.set(0, i * 1.3, (c.x < .5 ? 1 : -1) * .035); o.updateMatrix(); this.crystals.setMatrixAt(i, o.matrix); }); this.crystals.instanceMatrix.needsUpdate = true;
    this.rockInfo.forEach((s, i) => { if (s.c) o.position.copy(s.c.pos).setY(s.y); else if (s.nest) o.position.set(s.dx || 0, s.y, -1 + (s.dz || 0)); else { const z = onWater(s.sy); placeAt(s.sx, s.sy, z, A, o.position).setY(s.y); } o.rotation.set(0, s.turn, 0); const k = s.c ? s.c.w * 1.55 : 1; o.scale.set(s.s[0] * k, s.s[1] * (s.c ? 1 : 1), s.s[2] * k); o.updateMatrix(); this.rocks.setMatrixAt(i, o.matrix); }); this.rocks.instanceMatrix.needsUpdate = true;
    this.threads.forEach((t, i) => { const z = -.6 - (i % 4) * .5, p = placeAt(t.x, t.end, z, A); this.tp.value[i].set(p.x, placeAt(t.x, -.06, z, A).y, p.y, z); t.pos = p; });
  }
  palette(light, k = 1) { const u = this.u, c = this.tmpC ||= new THREE.Color(); u.cA.value.lerp(c.set(light.lead), k); u.cB.value.lerp(c.set(light.second), k); u.cC.value.lerp(c.set(light.third), k); u.haze.value.lerp(c.set(light.haze), k); this.lake.material.uniforms.deep.value.lerp(c.set(light.water), k); }
  // ---- answers
  touch(i) { const c = this.state[i]; c.charge = Math.min(1, c.charge + .55); this.burst(c.mid.x, c.mid.y, c.pos.z + .5, i, 7, .9, c.h * .35); }
  ring(i, v = 1) { const c = this.state[i]; c.ring = 0; c.power = v; c.charge = Math.max(c.charge, .75 * v); this.burst(c.tip.x, c.tip.y, c.tip.z, i, 6, 1.5); }
  strum(i, push) { const t = this.threads[i]; t.v += clamp(push, -1, 1) * 2.6; t.glow = 1; this.burst(t.pos.x, t.pos.y, t.pos.z, i, 5, .7); }
  ripple(x, z, power = 1) { const i = this.rippleN++ % 14; this.lake.material.uniforms.ripples.value[i].set(x, z, this.u.time.value, power); }
  splash(x, z, hue) { this.ripple(x, z, 1); for (let k = 0; k < 14; k++) { const a = Math.random() * TAU; this.spark(x + Math.cos(a) * .12, .05, z + Math.sin(a) * .12, Math.cos(a) * 1.1, 2 + Math.random() * 2.4, Math.sin(a) * .9, hue, .9, 1.9); } }
  spark(x, y, z, vx, vy, vz, hue, life = 1, fall = .12) { const i = this.sparkN++ % this.sparkMax; this.sp[0].setXYZ(i, x, y, z); this.sp[1].setXYZ(i, vx, vy, vz); this.sp[2].setXYZW(i, this.u.time.value, life, hue % 3, fall); this.sparkDirty = true; }
  burst(x, y, z, hue, n, power, tall = 0) { for (let k = 0; k < n; k++) { const a = Math.random() * TAU, s = power * (.4 + Math.random()); this.spark(x, y + (Math.random() - .5) * 2 * tall, z, Math.cos(a) * s, Math.sin(a) * s * .8 + .4, (Math.random() - .3) * s, hue, .8 + Math.random() * .7); } }
  feather(from, to, hue, delay = 0, life = 1.25) { const i = this.flightN++ % this.flightMax; this.fl[0].setXYZW(i, from.x, from.y, from.z, (Math.random() - .5) * 2); this.fl[1].setXYZW(i, to.x, to.y, to.z, Math.random()); this.fl[2].setXYZW(i, this.u.time.value + delay, life, hue % 3, 0); for (const a of this.fl) a.needsUpdate = true; }
  update(dt, { open, singing, px }) {
    const u = this.u, t = u.time.value; this.sparks.material.uniforms.px.value = px; if (this.sparkDirty) { for (const a of this.sp) a.needsUpdate = true; this.sparkDirty = false; }
    this.sky.material.uniforms.open.value = open; for (const m of this.shafts) { const k = smooth(open, .35, 1) * .2; m.visible = k > .004; m.material.uniforms.k.value = k; }
    for (const c of this.state) { c.charge *= Math.exp(-dt * 1.25); c.ring += dt; c.sing += ((singing.includes(c.i) ? 1 : 0) - c.sing) * Math.min(1, dt * 4); this.cs.value[c.i].set(c.charge, c.power, c.sing, c.ring); const flash = c.power * Math.exp(-c.ring * 2.6); u.glows.value[c.i].set(c.mid.x, c.mid.y, c.mid.z + c.w, Math.min(1, .05 * u.wake.value + c.charge * .28 + flash * .45 + c.sing * .7)); }
    this.threads.forEach((h, i) => { h.v += (-h.push * 34 - h.v * 1.7) * dt; h.push = clamp(h.push + h.v * dt, -.7, .7); h.glow *= Math.exp(-dt * 1.5); this.ts.value[i].set(h.push, h.glow, 0, 0); });
    const held = this.state.filter(c => c.sing > .03).sort((a, b) => a.x - b.x); this.arches.forEach((m, i) => { const a = held[i], b = held[i + 1], q = m.material.uniforms, on = a && b ? Math.min(a.sing, b.sing) : 0; q.k.value += (on - q.k.value) * Math.min(1, dt * 5); m.visible = q.k.value > .02; if (a && b) { q.p0.value.copy(a.tip); q.p1.value.copy(b.tip); q.h0.value = a.i; q.h1.value = b.i; } });
    for (const c of held) if (Math.random() < dt * 14 * c.sing) this.spark(c.tip.x + (Math.random() - .5) * .3, c.tip.y, c.tip.z, (Math.random() - .5) * .4, 1.5 + Math.random(), 0, c.i, 1.6, -.1); return t;
  }
  destroy() { this.lake.dispose(); this.crystals.dispose(); this.rocks.dispose(); }
}
