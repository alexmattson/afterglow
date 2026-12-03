// The place: living pitch, light boards, goals with real nets, a bowl full of fans,
// floodlight towers, the mountains behind them and the big scoreboard.
import * as THREE from 'three';
import { L, W, CORNER, GOAL, GOAL_H, GOAL_D, R, POST } from './stadiumField.js';

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
export const TEAM = [new THREE.Color(1, .62, .12), new THREE.Color(.2, .56, 1)];
const NOISE = `float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}`;
const FIELD = `float board(vec2 p){vec2 q=abs(p)-vec2(${(L - CORNER).toFixed(2)},${(W - CORNER).toFixed(2)});return ${CORNER.toFixed(2)}-length(max(q,0.))-min(max(q.x,q.y),0.);}`;

// Where the ball, paws and hands have been: grass bends, snow is swept aside.
export class Trails {
  constructor(renderer) {
    this.renderer = renderer; this.rt = new THREE.WebGLRenderTarget(1024, 512, { depthBuffer: false, type: THREE.HalfFloatType }); this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-12, 12, 6, -6, 0, 1); this.n = 0; this.max = 40; this.age = 0;
    const soft = 'varying vec2 vUv;varying float a;void main(){float d=length(vUv-.5)*2.;gl_FragColor=vec4(vec3(a*smoothstep(1.,.55,d)),1.);}';
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(24, 12), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, depthTest: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;void main(){gl_FragColor=vec4(vec3(k),1.);}' })); this.fade.renderOrder = -1;
    this.dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ depthTest: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'varying vec2 vUv;varying float a;void main(){vUv=uv;a=length(instanceMatrix[2].xyz);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: soft }), this.max); this.dots.frustumCulled = false;
    this.scene.add(this.fade, this.dots); this.m = new THREE.Matrix4(); this.clear();
  }
  clear() { const r = this.renderer, was = r.getRenderTarget(), c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(was); r.setClearColor(c, a); }
  add(x, z, size, amount = 1) { if (this.n >= this.max) return; this.m.makeScale(size, size, amount); this.m.setPosition(x, -z, 0); this.dots.setMatrixAt(this.n++, this.m); }
  line(x0, z0, x1, z1, size, amount) { const n = Math.min(8, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (size * .25))); for (let i = 1; i <= n; i++) this.add(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, size, amount); }
  // Fading in half-float steps works best a few times a second rather than every frame.
  step(dt, seconds) {
    const r = this.renderer, was = r.getRenderTarget(), auto = r.autoClear, shadow = r.shadowMap.autoUpdate; this.age += dt; this.fade.visible = this.age > .1; if (this.fade.visible) { this.fade.material.uniforms.k.value = Math.exp(-this.age / seconds); this.age = 0; } if (!this.n && !this.fade.visible) return;
    this.dots.count = this.n; this.dots.visible = this.n > 0; this.dots.instanceMatrix.needsUpdate = true; r.autoClear = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(this.scene, this.cam); r.setRenderTarget(was); r.autoClear = auto; r.shadowMap.autoUpdate = shadow; this.n = 0;
  }
  destroy() { this.rt.dispose(); this.dots.dispose(); for (const m of [this.fade, this.dots]) { m.geometry.dispose(); m.material.dispose(); } }
}

export class Arena {
  constructor(cinema, { sky, props }) {
    this.cinema = cinema; this.scene = cinema.scene; this.trails = new Trails(cinema.renderer);
    this.u = { time: { value: 0 }, power: { value: new THREE.Vector4(1, 1, 1, 1) }, light: { value: 1 }, night: { value: 0 }, snow: { value: 0 }, trail: { value: this.trails.rt.texture }, ball: { value: new THREE.Vector4() }, glow: { value: new THREE.Color() }, ring: { value: new THREE.Vector4(0, 0, 0, 0) }, ringColor: { value: new THREE.Color(1, .9, .6) }, cheer: { value: new THREE.Vector2() }, wave: { value: -99 }, lamps: { value: 0 }, aurora: { value: 0 }, flow: { value: new THREE.Vector2() }, gold: { value: 0 }, haze: { value: 1 } };
    this.lights(); this.sky(sky); this.pitch(); this.boards(); this.goals(); this.stands(); this.crowd(props); this.towers(); this.scoreboard();
  }
  add(geo, mat, parent = this.scene) { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; }
  lights() {
    const s = this.scene; this.hemi = new THREE.HemisphereLight(0x8fb4ff, 0x1b3a24, .7); this.key = new THREE.DirectionalLight(0xfff0d8, 3); this.key.position.set(-5, 15, 7); this.key.castShadow = true; const c = this.key.shadow.camera; Object.assign(c, { left: -12.5, right: 12.5, top: 9, bottom: -9, near: 2, far: 34 }); this.key.shadow.mapSize.set(2048, 1024); this.key.shadow.bias = -.0006; this.key.shadow.normalBias = .03; this.key.shadow.radius = 3;
    this.fill = new THREE.DirectionalLight(0x86b6ff, .9); this.fill.position.set(8, 9, -9); this.lamp = new THREE.PointLight(0xffe0a0, 0, 9, 1.6); s.add(this.hemi, this.key, this.key.target, this.fill, this.lamp);
  }
  sky(map) {
    map.wrapS = THREE.MirroredRepeatWrapping; map.needsUpdate = true;
    this.add(new THREE.CylinderGeometry(95, 95, 130, 64, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { map: { value: map }, ...this.pick('time', 'night', 'aurora', 'lamps') }, vertexShader: 'varying vec2 v;void main(){v=vec2(uv.x,uv.y*1.757);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D map;uniform float time,night,aurora,lamps;varying vec2 v;${NOISE}void main(){vec2 u=vec2(v.x*4.+.5,min(v.y,.99));vec3 c=texture2D(map,u).rgb;c=mix(c,vec3(.006,.016,.05),smoothstep(.85,1.3,v.y));float up=smoothstep(.3,.75,v.y);c*=mix(vec3(1.15,1.05,1.05),vec3(.34,.42,.62),night);
      vec2 q=vec2(v.x*900.,v.y*170.),i=floor(q);float r=hh(i);float st=smoothstep(.32,.0,length(fract(q)-.5-.3*(vec2(hh(i+3.),hh(i+7.))-.5)))*step(.985-.01*lamps,r);c+=st*up*(.25+night*1.1)*(.6+.4*sin(time*(1.+r*3.)+r*90.));
      float a=0.;for(int k=0;k<3;k++){float f=float(k);float b=.52+.1*f+.07*sin(v.x*19.+time*.11+f*2.)+.04*sin(v.x*47.-time*.17+f);float d=v.y-b;a+=exp(-max(d,0.)*(11.+3.*f))*smoothstep(-.012,.01,d)*(.45+.55*nn(vec2(v.x*150.+f*9.,time*.25)));}
      c+=mix(vec3(.1,1.,.55),vec3(.55,.25,1.),smoothstep(.5,.9,v.y))*a*aurora*.42;gl_FragColor=vec4(c,1.);}` })).position.y = 59;
  }
  pick(...keys) { return Object.fromEntries(keys.map(k => [k, this.u[k]])); }
  pitch() {
    const geo = new THREE.PlaneGeometry(46, 34).rotateX(-Math.PI / 2), mat = this.grass = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92 }), u = this.u;
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.pick('time', 'snow', 'trail', 'ball', 'glow', 'ring', 'ringColor', 'light', 'gold')); s.vertexShader = 'varying vec2 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      s.fragmentShader = `varying vec2 vG;uniform float time,snow,light,gold;uniform sampler2D trail;uniform vec4 ball,ring;uniform vec3 glow,ringColor;float gSnow,gWet;${NOISE}${FIELD}
        float ln(float d,float w){float a=fwidth(d)*.8;return smoothstep(w+a,w-a,abs(d));}
        float marks(vec2 p){vec2 a=abs(p);float b=board(p);float m=ln(b-.34,.055)*step(a.y<${GOAL.toFixed(2)}?a.x:0.,${L.toFixed(2)});float in_=step(.34,b);m=max(m,ln(p.x,.05)*in_);m=max(m,ln(length(p)-1.75,.05));m=max(m,smoothstep(.16,.12,length(p)));
          float gx=${L.toFixed(2)}-.34-a.x;float box=max(gx-2.7,a.y-3.25);m=max(m,ln(box,.05)*in_);float sm_=max(gx-1.05,a.y-2.45);m=max(m,ln(sm_,.045)*in_);m=max(m,ln(length(vec2(a.x-${(L - 2.2).toFixed(2)},p.y))-1.5,.05)*step(2.7,gx));m=max(m,smoothstep(.13,.09,length(vec2(a.x-${(L - 2.2).toFixed(2)},p.y))));return m;}\n` + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 tu=vec2(vG.x/24.+.5,.5-vG.y/12.);float inside=step(abs(vG.x),12.)*step(abs(vG.y),6.);float tr=texture2D(trail,tu).r*inside;float b0=board(vG);
        float blade=nn(vG*vec2(34.,15.))*.5+nn(vG*vec2(70.,32.)+9.)*.35+nn(vG*3.1)*.3;float stripe=smoothstep(-.06,.06,sin(vG.x*${(Math.PI / 1.5).toFixed(3)}));
        vec3 turf=mix(vec3(.022,.135,.045),vec3(.05,.235,.07),stripe)*(.5+blade*.56);turf=mix(turf,turf*vec3(1.35,1.25,.9),tr*.45);vec3 track=vec3(.028,.035,.06)*(.8+.4*nn(vG*9.));
        vec3 col=mix(track,turf,smoothstep(-.02,.02,b0));float mk=marks(vG)*(.72+.28*blade);col=mix(col,vec3(.6,.66,.63),mk);
        float drift=nn(vG*.8)*.55+nn(vG*2.7)*.3+nn(vG*9.)*.15;gSnow=smoothstep(.0,.5,snow*1.75-drift)*(1.-smoothstep(.08,.65,tr+drift*.25-.1));vec3 sn=mix(vec3(.36,.47,.68),vec3(.6,.7,.86),drift)*(.86+.14*stripe);sn=mix(sn,sn*vec3(.7,.82,1.05),mk*.85);
        col=mix(col,sn,gSnow*.93);gWet=0.;diffuseColor.rgb=col;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec2 e=vec2(1./512.,1./256.);float hx=texture2D(trail,tu+vec2(e.x,0.)).r-texture2D(trail,tu-vec2(e.x,0.)).r,hz=texture2D(trail,tu+vec2(0.,e.y)).r-texture2D(trail,tu-vec2(0.,e.y)).r;vec3 bump=vec3(hx,0.,-hz)*(.3+snow*1.3)*inside;bump.xz+=(vec2(nn(vG*21.),nn(vG*21.+5.))-.5)*.32;normal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz);}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float d=length(vG-ball.xz);totalEmissiveRadiance+=(diffuseColor.rgb+.015)*glow*ball.w/(1.+d*d*1.4);float rd=length(vG-ring.xy),pulse=fract(time*.55);float rr=smoothstep(.1,.0,abs(rd-ring.z))+.55*smoothstep(.16,.0,abs(rd-ring.z*pulse))*(1.-pulse)+.18*smoothstep(ring.z,0.,rd);
        float beam=smoothstep(.2,.02,abs(abs(atan(vG.y-ring.y,vG.x-ring.x)*1.9099+time*.8)-floor(abs(atan(vG.y-ring.y,vG.x-ring.x)*1.9099+time*.8))-.5))*smoothstep(.1,.0,abs(rd-ring.z*1.18));totalEmissiveRadiance+=ringColor*(rr*1.5+beam)*ring.w;
        float cr=length(vG);totalEmissiveRadiance+=vec3(1.,.72,.2)*gold*(smoothstep(.12,.0,abs(cr-1.75))*.7+.05*smoothstep(1.75,0.,cr));}`);
    };
    const m = this.add(geo, mat); m.receiveShadow = true;
    const out = this.add(new THREE.CircleGeometry(94, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.pick('night', 'time'), vertexShader: 'varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float night,time;varying vec3 w;${NOISE}void main(){float r=length(w.xz);float m=nn(w.xz*.09+time*.02)*.6+nn(w.xz*.21-time*.03)*.4;vec3 c=mix(vec3(.004,.012,.02),vec3(.012,.04,.062),smoothstep(24.,80.,r)+m*.45-.2);c+=vec3(.03,.05,.07)*smoothstep(.45,.9,m)*smoothstep(26.,50.,r);gl_FragColor=vec4(c*(1.-night*.55),1.);}` })); out.position.y = -.2;
  }
  // Points along the rounded rectangle, pushed outwards by o.
  outline(o, n, hx = L, hz = W, c = CORNER) {
    const a = hx - c, b = hz - c, r = c + o, arc = Math.PI * r / 2, seg = [2 * b, arc, 2 * a, arc, 2 * b, arc, 2 * a, arc], len = 4 * (a + b) + 4 * arc, pts = [];
    for (let i = 0; i < n; i++) {
      let s = i / n * len, q = 0; while (s > seg[q]) s -= seg[q++]; const side = q >> 1, f = s / seg[q];
      if (q % 2) { const g = -(side + f) * Math.PI / 2, nx = Math.cos(g), nz = Math.sin(g); pts.push({ x: [a, -a, -a, a][side] + nx * r, z: [-b, -b, b, b][side] + nz * r, nx, nz }); }
      else { const [x, z, nx, nz] = [[a + r, b - 2 * b * f, 1, 0], [a - 2 * a * f, -b - r, 0, -1], [-a - r, -b + 2 * b * f, -1, 0], [-a + 2 * a * f, b + r, 0, 1]][side]; pts.push({ x, z, nx, nz }); }
    }
    pts.len = len; return pts;
  }
  ribbon(n, f) { const pos = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const a = f(i % n, i); pos.push(...a.lo, ...a.hi); uv.push(a.u, 0, a.u, 1); if (i < n && !a.skip) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
  boards() {
    const n = 480, o = this.outline(.06, n), geo = this.ribbon(n, (k, i) => { const p = o[k], h = THREE.MathUtils.lerp(.72, .12, THREE.MathUtils.smoothstep(p.z, 0, W - .5)); return { lo: [p.x, 0, p.z], hi: [p.x + p.nx * .1, h, p.z + p.nz * .1], u: i / n * o.len, skip: Math.abs(p.z) < GOAL + .05 && Math.abs(p.x) > L - .5 }; });
    this.add(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.pick('time', 'cheer', 'flow', 'light', 'gold', 'ball'), a: { value: TEAM[0] }, b: { value: TEAM[1] } }, vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float time,light,gold;uniform vec2 cheer,flow;uniform vec3 a,b;uniform vec4 ball;varying vec2 v;varying vec3 w;void main(){float m=smoothstep(-2.2,2.2,w.x);vec3 c=mix(a,b,m);c=mix(c,vec3(1.,.75,.25),gold*.7);vec2 g=fract(vec2(w.x*9.,v.y*5.))-.5;float led=smoothstep(.5,.2,length(g));
        float ch=abs(fract(v.y*.999)-.5);float arrow=smoothstep(.12,.0,abs(fract((w.x-sign(w.x)*ch*1.0)*.55-flow.x)-.5)-.1);float rip=exp(-abs(length(w.xz-ball.xz)-1.)*1.1)*.8;float k=(.2+arrow*(.5+mix(cheer.x,cheer.y,m)*1.6)+rip*.6)*(.45+led*.75);gl_FragColor=vec4(c*k*(.25+.85*light)+c*smoothstep(.9,1.,v.y)*.6,1.);}` }));
  }
  goals() {
    this.nets = []; const frame = new THREE.MeshStandardMaterial({ color: 0xc4ccd8, roughness: .3, emissive: 0xffffff, emissiveIntensity: .08 });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(), tube = (a, b, r = POST) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = this.add(new THREE.CylinderGeometry(r, r, d.length(), 14), frame, g); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; }, x = s * L, X = s * (L + GOAL_D);
      for (const e of [-1, 1]) { tube([x, 0, e * GOAL], [x, GOAL_H, e * GOAL]); tube([X, 0, e * GOAL], [X, GOAL_H * .8, e * GOAL], .05); tube([x, GOAL_H, e * GOAL], [X, GOAL_H * .8, e * GOAL], .05); this.add(new THREE.SphereGeometry(POST, 14, 10), frame, g).position.set(x, GOAL_H, e * GOAL); } tube([x, GOAL_H, -GOAL], [x, GOAL_H, GOAL]); tube([X, .04, -GOAL], [X, .04, GOAL], .05);
      const uni = { hit: { value: new THREE.Vector4(0, 0, 0, 0) }, color: { value: TEAM[s < 0 ? 0 : 1] }, flash: { value: 0 }, light: this.u.light, time: this.u.time }, mat = new THREE.ShaderMaterial({ uniforms: uni, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: `uniform vec4 hit;uniform float time;varying vec2 v;varying float k;void main(){v=uv;vec3 p=position;vec2 d=vec2(p.y-hit.x,p.z-hit.y);float f=exp(-dot(d,d)*.55);k=f*hit.z;vec3 o=normalize(vec3(${s.toFixed(1)},.12,0.));p+=o*f*hit.z*hit.w;p.x+=sin(p.z*5.+time*1.7)*cos(p.y*4.+time)*.02;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: 'uniform vec3 color;uniform float flash,light;varying vec2 v;varying float k;void main(){vec2 q=v*4.2;q=vec2(q.x+q.y,q.x-q.y)*.7;vec2 g=abs(fract(q)-.5),w=fwidth(q);float a=max(smoothstep(.5-.05-w.x,.5-.02,g.x),smoothstep(.5-.05-w.y,.5-.02,g.y));vec3 c=mix(vec3(.8,.88,1.),color,.4+.5*flash);gl_FragColor=vec4(c*(.5+.5*light+flash*.7+abs(k)*.8),a*(.62+flash*.3)+.035+flash*.06);}' });
      const back = GOAL_H * .8, roof = Math.hypot(GOAL_D, GOAL_H - back), tot = roof + back, sheet = new THREE.PlaneGeometry(1, 1, 22, 20), p = sheet.attributes.position, uv = sheet.attributes.uv; for (let i = 0; i < p.count; i++) { const z = (p.getX(i)) * 2 * GOAL, t = (p.getY(i) + .5) * tot; uv.setXY(i, z, t); if (t < back) p.setXYZ(i, X, t, z); else { const f = (t - back) / roof; p.setXYZ(i, X + (x - X) * f, back + (GOAL_H - back) * f, z); } }
      this.add(sheet, mat, g); for (const e of [-1, 1]) { const side = new THREE.PlaneGeometry(1, 1, 8, 10), q = side.attributes.position, t = side.attributes.uv; for (let i = 0; i < q.count; i++) { const f = q.getX(i) + .5, top = GOAL_H + (back - GOAL_H) * f, y = (q.getY(i) + .5) * top; q.setXYZ(i, x + (X - x) * f, y, e * GOAL); t.setXY(i, f * GOAL_D, y); } this.add(side, mat, g); } g.traverse(o => { o.frustumCulled = false; }); this.scene.add(g); this.nets.push({ uni, v: 0, x: 0 });
    }
  }
  netHit(side, y, z, v) { const n = this.nets[side < 0 ? 0 : 1]; n.uni.hit.value.set(Math.min(y + R, 1.6), z, 1, 0); n.x = 0; n.v = Math.min(9, v * .9); }
  stands() {
    // Stepped seating swept round the pitch, with a glowing lip on every row.
    const rows = this.rows = 13, n = 96, shape = []; for (let i = 0; i < rows; i++) { const o = 1.55 + i * 1, y = .75 + i * .62; shape.push([o, y - .62 * (i ? 1 : 1.2), o, y], [o, y, o + 1, y]); } const last = shape.at(-1); shape.push([last[2], last[3], last[2] + .2, last[3] + 2.4]);
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.pick('light', 'night', 'time', 'cheer'), a: { value: TEAM[0] }, b: { value: TEAM[1] } }, vertexShader: 'varying vec3 w,n;varying vec2 v;void main(){w=position;n=normal;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float light,night,time;uniform vec2 cheer;uniform vec3 a,b;varying vec3 w,n;varying vec2 v;void main(){float m=smoothstep(-4.,4.,w.x);vec3 t=mix(a,b,m);vec3 c=mix(vec3(.05,.06,.1),t*.12,.55);float up=abs(normalize(n).y);c*=(.3+.75*light)*(.5+.6*up);float lip=smoothstep(.86,1.,v.y)*(1.-up);c+=t*lip*(.22+.5*mix(cheer.x,cheer.y,m));float out_=step(9.,w.y)*step(0.,w.z);vec2 wq=fract(vec2(v.x*1.5,w.y*.8))-.5;c=mix(c,vec3(.025,.03,.055)+vec3(1.,.62,.25)*smoothstep(.02,-.02,max(abs(wq.x)-.12,abs(wq.y)-.2))*.5*step(w.y,10.6)+t*smoothstep(11.15,11.3,w.y)*.8,out_);gl_FragColor=vec4(c,1.);}' });
    const hx = L + 1.1, outline = this.outlines = new Map(), ring = o => { const k = o.toFixed(2); if (!outline.has(k)) outline.set(k, this.outline(o, n, hx, W)); return outline.get(k); };
    for (const [o0, y0, o1, y1] of shape) this.add(this.ribbon(n, (k, i) => { const p = ring(o0)[k], q = ring(o1)[k]; return { lo: [p.x, y0, p.z], hi: [q.x, y1, q.z], u: i }; }), mat);
    // A light canopy over the far side and the ends; the near side stays open for the camera.
    const roofY = .75 + rows * .62 + 4.2, ro = 1.55 + rows + 1.4; const roof = this.ribbon(n, (k, i) => { const p = ring(ro)[k], q = ring(ro - 6)[k]; return { lo: [p.x, roofY - .8, p.z], hi: [q.x, roofY + .5, q.z], u: i, skip: p.z > 3 }; });
    this.add(roof, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.pick('light', 'time'), a: { value: TEAM[0] }, b: { value: TEAM[1] } }, vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float light,time;uniform vec3 a,b;varying vec2 v;varying vec3 w;void main(){vec3 t=mix(a,b,smoothstep(-4.,4.,w.x));float rib=smoothstep(.06,.0,abs(fract(v.x*.5)-.5)-.0);vec3 c=vec3(.03,.04,.075)*(.5+light)+rib*vec3(.05,.07,.12);float edge=smoothstep(.97,1.,v.y);c+=t*edge*1.5*(.4+.6*light);gl_FragColor=vec4(c,1.);}' }));
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .13, roofY, 8), new THREE.MeshBasicMaterial({ color: 0x0c1322 }), 14), m = new THREE.Matrix4(); let c = 0; ring(ro - .6).forEach((p, i) => { if (i % 6 === 0 && p.z <= 3 && c < 14) posts.setMatrixAt(c++, m.makeTranslation(p.x, roofY / 2, p.z)); }); posts.count = c; this.scene.add(posts);
  }
  crowd(props) {
    const hi = [], lo = [], hx = L + 1.1; for (let i = 0; i < this.rows; i++) { const o = 2.05 + i, probe = this.outline(o, 8, hx, W), n = Math.floor(probe.len / .98), pts = this.outline(o, n, hx, W), y = .75 + i * .62; pts.forEach(p => { if (Math.random() < .05) return; const f = { x: p.x + rand(-.12, .12), y, z: p.z + rand(-.08, .08), s: rand(.6, .78), seed: Math.random() }; (p.z < -W && i < 9 ? hi : lo).push(f); }); }
    const tints = [[.95, .55, .2], [.95, .75, .3], [.9, .4, .35], [.25, .5, .95], [.35, .75, .95], [.55, .45, .95], [.4, .85, .65], [.95, .6, .75], [.85, .85, .9]], o = new THREE.Object3D(), c = new THREE.Color();
    const mat = this.fanMat = new THREE.ShaderMaterial({ vertexColors: true, uniforms: { ...this.pick('time', 'light', 'cheer', 'wave', 'lamps', 'ball', 'night'), a: { value: TEAM[0] }, b: { value: TEAM[1] } },
      vertexShader: `uniform float time,wave,lamps;uniform vec2 cheer;uniform vec4 ball;attribute float seed;varying vec3 vT,vN,vC,vW;varying float vS,vM;void main(){vec3 p=position,n=normal;vC=color.rgb;vT=instanceColor;vec3 base=instanceMatrix[3].xyz;float sc=length(instanceMatrix[0].xyz);vM=smoothstep(-3.,3.,base.x+(seed-.5)*7.);float ex=mix(cheer.x,cheer.y,vM);
        float wv=exp(-pow((base.x-wave)*.42,2.));float e=clamp(ex*(.55+.6*seed)+wv,0.,1.5);float t=time*(6.5+seed*3.)+seed*40.;float hop=abs(sin(t))*e*.55+sin(time*1.3+seed*30.)*.015;float sq=1.+(.5-abs(sin(t)))*.12*min(e,1.);
        float side=step(.75,uv.x)-step(uv.x,.25);float lift=(.35*e+.9*lamps*max(side,0.)+.6*wv)*(.85+.3*sin(time*(3.+seed*2.)+seed*20.));float an=side*min(lift,1.25);vec2 sh=vec2(side*.36,.66);if(abs(side)>.5){vec2 q=p.xy-sh;float ca=cos(an),sa=sin(an);p.xy=sh+vec2(ca*q.x-sa*q.y,sa*q.x+ca*q.y);}
        float ear=uv.y;p.x+=ear*ear*sin(t*.5+seed*9.)*.14*(.3+e);p.z-=ear*ear*(.08+hop*.3);p.y*=sq;p.xz*=1.+(1.-sq)*.5;p.y+=hop;
        vec2 look=ball.xz-base.xz;float yaw=atan(look.x,look.y)+sin(time*.6+seed*50.)*.18;float cy=cos(yaw),sy=sin(yaw);p=vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);n=vec3(cy*n.x+sy*n.z,n.y,-sy*n.x+cy*n.z);vN=n;vS=seed;vec4 w=vec4(base+p*sc,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float time,light,lamps,night;uniform vec3 a,b;varying vec3 vT,vN,vC,vW;varying float vS,vM;void main(){vec3 n=normalize(vN),team=mix(a,b,step(.5,vM));vec3 view=normalize(cameraPosition-vW);float glint=step(.9,min(vC.r,min(vC.g,vC.b)));vec3 alb=vT*vC.r*.62+team*vC.g*.8;alb=mix(alb,vec3(1.),glint);
        float tint=step(.01,vC.r+vC.g+vC.b);float dif=max(0.,dot(n,normalize(vec3(-.2,.8,.65))));float sky=.5+.5*n.y;float rim=pow(1.-max(0.,dot(n,view)),2.6);vec3 c=alb*((.06+.6*dif)*vec3(1.,.92,.82)*light+sky*vec3(.16,.22,.4)*(.75-.3*night)+.05);c+=rim*mix(vec3(.3,.45,.8),team,.5)*(.12+.4*light)*tint;
        float lamp=vC.b*(1.-step(.01,vC.r))*(1.-step(.01,vC.g));float tw=.8+.2*sin(time*2.3+vS*60.);c+=vec3(1.,.72,.3)*lamps*alb*.55*(.6+.4*dif);c=mix(c,mix(vec3(1.,.78,.4),team*1.2+.15,.35)*(.35+lamps*2.6)*tw,lamp);float f=smoothstep(20.,44.,length(vW-cameraPosition));c=mix(c,vec3(.03,.05,.1)*(.4+light),f*.45);gl_FragColor=vec4(c,1.);}` });
    const model = n => { let g; props.scene.getObjectByName(n).traverse(q => { if (q.isMesh) g = q.geometry; }); return g; };
    this.fans = [[hi, 'FanHi'], [lo, 'FanLo']].map(([list, name]) => { const src = model(name), geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) geo.setAttribute(k, src.attributes[k]); geo.setIndex(src.index); geo.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(list.map(f => f.seed)), 1)); const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.scale.setScalar(f.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const t = tints[Math.floor(Math.random() * tints.length)]; im.setColorAt(i, c.setRGB(...t)); }); im.frustumCulled = false; this.scene.add(im); return im; });
  }
  towers() {
    const at = this.towerAt = [[-23, -18], [23, -18], [23, 18], [-23, 18]], H = 22, steel = new THREE.MeshBasicMaterial({ color: 0x0b1120 });
    const beam = k => new THREE.ShaderMaterial({ uniforms: { ...this.pick('time', 'power', 'snow', 'haze'), k: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;varying vec3 n,e;void main(){v=uv;vec4 w=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-w.xyz;gl_Position=projectionMatrix*w;}', fragmentShader: `uniform float time,k,snow,haze;uniform vec4 power;varying vec2 v;varying vec3 n,e;${NOISE}void main(){float p=k<.5?power.x:k<1.5?power.y:k<2.5?power.z:power.w;float h=clamp(v.y,0.,1.),f=pow(clamp(dot(normalize(n),normalize(e)),0.,1.),2.4);float dust=.7+.5*nn(vec2(v.x*18.+time*.1,v.y*7.+time*.15));gl_FragColor=vec4(vec3(1.,.93,.78)*f*dust*h*sqrt(h)*smoothstep(0.,.3,h)*p*haze*(.042+snow*.02),1.);}` });
    at.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); for (const e of [-1, 1]) { const m = this.add(new THREE.CylinderGeometry(.12, .3, H, 6), steel, g); m.position.set(e * .45, H / 2, 0); m.rotation.z = e * .02; } for (let k = 1; k < 9; k++) { const b = this.add(new THREE.BoxGeometry(1.1, .08, .08), steel, g); b.position.y = k * H / 9; b.rotation.z = k % 2 ? .5 : -.5; }
      const head = new THREE.Group(); head.position.y = H + 1.2; head.lookAt(new THREE.Vector3(-x * .5, -H, -z * .5)); g.add(head); this.add(new THREE.BoxGeometry(4.4, 2.6, .3), steel, head);
      const panel = this.add(new THREE.PlaneGeometry(4.2, 2.4), new THREE.ShaderMaterial({ uniforms: { ...this.pick('power'), k: { value: i } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k;uniform vec4 power;varying vec2 v;void main(){float p=k<.5?power.x:k<1.5?power.y:k<2.5?power.z:power.w;vec2 q=fract(v*vec2(6.,3.))-.5;float d=length(q);vec3 c=vec3(.03,.04,.06)+vec3(1.,.92,.75)*(smoothstep(.42,.1,d)*3.2*p+smoothstep(.46,.4,d)*.12);gl_FragColor=vec4(c,1.);}' }), head); panel.position.z = .17;
      this.scene.add(g); const to = new THREE.Vector3(x * .07, 0, z * .05), from = new THREE.Vector3(x, H + 1.2, z), len = from.distanceTo(to), cone = this.add(new THREE.CylinderGeometry(1.1, 6, len, 40, 1, true), beam(i)); cone.position.copy(from).lerp(to, .5); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize()); cone.renderOrder = 6;
    });
  }
  // ---- scoreboard: two big numbers, a sun and a moon, and a clock you can see shrink -------
  scoreboard() {
    const c = this.canvas = document.createElement('canvas'); c.width = 1024; c.height = 340; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; const g = this.board = new THREE.Group(), back = new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: .5, metalness: .4 });
    this.add(new THREE.BoxGeometry(6.6, 2.35, .4), back, g); this.face = this.add(new THREE.PlaneGeometry(6.3, 2.09), new THREE.ShaderMaterial({ uniforms: { map: { value: this.tex }, pop: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform float pop;varying vec2 v;void main(){vec3 c=texture2D(map,v).rgb;vec2 q=fract(v*vec2(190.,63.))-.5;gl_FragColor=vec4(c*(1.05+pop*.6)*(.86+.2*smoothstep(.6,.2,length(q))),1.);}' }), g); this.face.position.z = .21; for (const s of [-1, 1]) this.add(new THREE.CylinderGeometry(.035, .035, 12, 6), back, g).position.set(s * 2.6, 7.1, 0); this.scene.add(g); this.shown = '';
  }
  // Fix the board to a spot near the top of the play picture.
  placeBoard(camera, aspect) { const p = new THREE.Vector3(0, .755, .5).unproject(camera).sub(camera.position).normalize(), d = 18; this.board.position.copy(camera.position).addScaledVector(p, d); this.board.quaternion.copy(camera.quaternion); this.boardScale = Math.min(1, aspect / 1.3) * .9; this.board.scale.setScalar(this.boardScale); }
  drawBoard({ score, clock, half, golden, phase, lit, pop }) {
    const left = golden ? 1 : Math.ceil(clock / half * 60) / 60, key = [score, left, golden, phase === 'dark' ? lit : '', phase === 'ready'].join(); if (key === this.shown) return; this.shown = key;
    const x = this.canvas.getContext('2d'), w = 1024, h = 340; x.fillStyle = '#040814'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 300px system-ui,sans-serif';
    for (const t of [0, 1]) { const cx = t ? 790 : 234, col = t ? '#5fb0ff' : '#ffb02e'; x.fillStyle = col; x.fillText(String(score[t]), cx, h / 2 + 14, 250); }
    // Sun on the left edge, moon on the right edge.
    x.save(); x.translate(62, h / 2); x.fillStyle = '#ffb02e'; for (let i = 0; i < 10; i++) { x.rotate(TAU / 10); x.beginPath(); x.moveTo(-9, -36); x.lineTo(0, -56); x.lineTo(9, -36); x.fill(); } x.beginPath(); x.arc(0, 0, 31, 0, TAU); x.fill(); x.restore();
    x.save(); x.translate(962, h / 2); x.fillStyle = '#8cc8ff'; x.beginPath(); x.arc(0, 0, 46, .62, TAU - .62); x.arc(24, 0, 31, TAU - 1.05, 1.05, true); x.fill(); x.restore();
    x.translate(w / 2, h / 2); if (phase === 'dark') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI * .75, on = i < lit; x.fillStyle = on ? '#fff0c0' : '#27314f'; x.beginPath(); x.arc(Math.cos(a) * 70, Math.sin(a) * 70, on ? 46 : 36, 0, TAU); x.fill(); } }
    else { const r = 104; x.fillStyle = '#101c38'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.fillStyle = golden ? '#ffd24a' : left < .21 ? '#ff7a5c' : '#e9f3ff'; if (left > 0) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, r - 12, -Math.PI / 2, -Math.PI / 2 + TAU * left - .0001); x.fill(); } if (golden) { x.fillStyle = '#5a3500'; star(x, 62); } } x.setTransform(1, 0, 0, 1, 0, 0); this.tex.needsUpdate = true;
  }
  update(dt, { light, trailSeconds }) {
    this.u.time.value += dt; for (const n of this.nets) { n.v += (-n.x * 210 - n.v * 7) * dt; n.x += n.v * dt; n.uni.hit.value.w = THREE.MathUtils.clamp(n.x, -.5, .95); n.uni.flash.value *= Math.exp(-dt * .9); }
    this.u.light.value = light; this.trails.step(dt, trailSeconds); this.face.material.uniforms.pop.value *= Math.exp(-dt * 1.2);
  }
  destroy() { this.trails.destroy(); this.tex.dispose(); this.key.dispose(); this.lamp.dispose(); }
}
function star(x, r) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.fill(); }
