// Moon Garden: hands pour moonlight and plants grow where it lands. When the whole
// garden glows, the hill behind it turns around, opens its eyes, and brings the dawn.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { Cinema, SmoothHands, backdrop, drawHint, loadArtTexture, loadModel } from '../cinema/cinema.js';
import { Wonders, eyeMaterial } from './gardenWonders.js';
import { Soundscape } from '../cinema/soundscape.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, TAU = Math.PI * 2, N = 8;
const KINDS = ['star', 'bell', 'shroom', 'fern', 'reed', 'curl'], CAP = 46;
export const GOAL = 80, WAKE = 24, PLAY = 36, SLEEP = 10, EYES = 11.6;
const COLORS = [[.35, .85, 1], [.62, .45, 1], [1, .42, .72], [.4, 1, .72], [1, .74, .32]].map(c => new THREE.Color(...c));
const BACK = -2.7, NEAR = 5.6;

// One lighting model for ground, grass, plants and creature: moon or sunrise from
// above plus a pool of light under every hand.
const GLSL = `uniform float time,dawn,awe,shock,hush;uniform vec4 hands[${N}];`;
function gardenMaterial(shared, { color = '#ffffff', glow = 0, sway = 0, blade = false, double = false, ground = false, face = false, lid = false, veins = false, bright = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, base: { value: new THREE.Color(color) }, glow: { value: glow }, ...(lid ? { open: { value: 0 }, happy: { value: 0 } } : {}) }, side: double ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `${GLSL}varying float vR,vV;varying vec3 vN,vW,vC,vL;varying float vH;void main(){vec3 p=position;vL=p;${glow ? 'p*=1.+awe*.3;' : ''}mat4 m=modelMatrix;vC=vec3(1.);
      #ifdef USE_INSTANCING
        m=modelMatrix*instanceMatrix;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC=instanceColor;
      #endif
      vec4 w=m*vec4(p,1.);vec3 root=(m*vec4(0.,0.,0.,1.)).xyz;vH=${blade ? 'p.y' : 'clamp(w.y-root.y,0.,1.5)'};
      float bend=vH*vH*${sway.toFixed(3)};w.x+=sin(time*1.25+root.x*.9+root.z*.6)*bend;w.z+=cos(time*.9+root.x*.5)*bend*.5;
      ${blade ? `for(int i=0;i<${N};i++){vec2 d=root.xz-hands[i].xz;float l=length(d)+.001;w.xz+=d/l*smoothstep(1.3,0.,l)*hands[i].w*vH*.28;}` : ''}
      float rr=length((root.xz-vec2(0.,-5.4))*vec2(.85,1.));vR=exp(-pow((rr-shock)*.75,2.))*step(.01,shock);vV=0.;${veins ? 'vec3 vq=root*1.35;float ra=atan(vq.x,vq.z+6.)*9.;vV=smoothstep(.34,.0,abs(sin(vq.x*1.25+sin(vq.y*2.1)*1.1)))+.8*smoothstep(.25,0.,abs(sin(vq.y*2.4+sin(vq.x*1.6)*1.3)));' : ''}
      ${blade || sway ? 'vec2 od=(root.xz-vec2(0.,-5.4))/(rr+.2);w.xz+=od*vR*vH*.55;w.y-=vR*vH*.12;' : ''}
      vW=w.xyz;vN=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${GLSL}varying float vR,vV;${lid ? 'uniform float open,happy;' : ''}uniform vec3 base;uniform float glow;varying vec3 vN,vW,vC,vL;varying float vH;void main(){${lid ? 'vec3 u=normalize(vL);float ln=-.3+.46*u.x*u.x,hi=mix(ln,.66-.3*u.x*u.x,open),lo=mix(mix(ln,-.74+.34*u.x*u.x,open),.12-.75*u.x*u.x,happy*open);if(u.z>-.2&&u.y<hi&&u.y>lo)discard;float lash=step(0.,u.z)*smoothstep(1.,.8,abs(u.x))*smoothstep(.085,.045,abs(u.y-hi-.03));float crease=step(0.,u.z)*smoothstep(.05,.0,abs(u.y-hi-.2))*open*.35;' : ''}vec3 n=normalize(vN);${double ? 'if(!gl_FrontFacing)n=-n;' : ''}
      vec3 L=normalize(mix(vec3(-.55,.75,.45),vec3(.25,.5,.75),dawn)),lc=mix(vec3(.16,.24,.5),vec3(1.05,.72,.5),dawn),am=mix(vec3(.035,.05,.12),vec3(.36,.31,.38),dawn);
      vec3 alb=${face ? 'mix(vec3(.018,.1,.085),vec3(.36,.325,.28),step(0.,vL.z)*smoothstep(.0,.07,1.-pow(abs(vL.x)/.725,2.6)-pow(abs(vL.y-.42)/(vL.y>.42?.55:.5),2.6)))' : 'base'}*${glow ? 'mix(vec3(1.),vC,.85)' : 'vC'};${lid ? 'alb=mix(alb*(1.-crease),vec3(.02,.018,.025),lash);' : ''}${blade ? 'alb*=.35+vH*1.1;' : ''}${ground ? 'float q=sin(vW.x*3.1+sin(vW.z*2.3))*sin(vW.z*2.7);alb*=.85+.15*q;' : ''}
      float wonder=awe*(1.-dawn);vec3 c=alb*(am+lc*max(0.,dot(n,L)*.8+.2)+wonder*(vec3(.95,.72,.5)*max(0.,dot(n,normalize(vec3(.15,.1,1.))))*.75+vec3(.1,.5,.42)*max(0.,n.y)*.5+vec3(.12,.16,.2)));float pool=0.;
      for(int i=0;i<${N};i++){vec3 d=hands[i].xyz+vec3(0.,1.1,.3)-vW;float r=length(d);float k=hands[i].w*(1.9-1.55*dawn)/(1.+r*r*1.15);c+=alb*vec3(.62,.85,1.15)*k*max(0.,dot(n,d/r)*.7+.3);pool+=hands[i].w*smoothstep(2.1,.2,length(hands[i].xz-vW.xz));}
      ${glow ? 'float pulse=.8+.2*sin(time*1.7+vW.x*1.4+vW.z);c+=vC*glow*pulse*(1.-dawn*.72)*(1.+min(pool,1.2)*1.3);' : ''}
      c*=1.-hush*.5;vec3 wave=mix(vec3(.25,.95,1.),vec3(.75,.4,1.),.5+.5*sin(vW.x*.6+vW.z));c+=wave*vR*${blade ? '(.15+1.5*vH*vH)' : glow ? '1.1' : ground ? '.35' : '.4'}*(1.-dawn*.6);
      ${blade && !veins ? 'float after=awe*(1.-dawn)*smoothstep(.55,1.,vH);c+=(.5+.5*cos(6.283*(vec3(.0,.33,.67)+vW.x*.07+vW.z*.05+time*.04)))*after*.38;' : ''}${veins ? 'c+=mix(vec3(.2,1.,.8),vec3(1.,.8,.35),smoothstep(0.,4.,vW.y))*min(vV,1.2)*(.15+.85*vH)*max(hush,awe*(1.-dawn)*.8)*(.55+.45*sin(time*3.4-vW.y*2.2));' : ''}${bright ? `c+=base*${bright.toFixed(2)}*awe*(1.-dawn*.8)*(.85+.15*sin(time*2.+vW.x*3.));` : ''}
      float fog=smoothstep(11.,27.,length(vW-cameraPosition));c=mix(c,mix(vec3(.02,.025,.075),vec3(.62,.36,.34),dawn),fog*(.75-awe*.35));gl_FragColor=vec4(c,1.);}`,
  });
}
const elastic = t => t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * 9.5);

export default class MoonGarden {
  static title = 'Moon Garden'; static cinematic = true; static hud = null; static rippleColor = null; static bgColor3D = '#060a1c';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .62, radius: .6, threshold: .72 });
    const cam = this.cinema.camera; cam.position.set(0, 3.7, 13.2); cam.lookAt(0, 1.35, 0); this.home = cam.position.clone();
    this.hands = new SmoothHands(this.motion); this.shared = { time: { value: 0 }, dawn: { value: 0 }, awe: { value: 0 }, shock: { value: 0 }, hush: { value: 0 }, hands: { value: Array.from({ length: N }, () => new THREE.Vector4(0, -50, 0, 0)) } };
    this.plants = []; this.planted = 0; this.phase = 'grow'; this.phaseT = 0; this.ready = false; this.hint = 1; this.fadeIn = 0; this.squash = 0; this.boops = 0; this.look = new THREE.Vector2(); this.ray = new THREE.Raycaster();
    this.sound = new Soundscape(this.audio, { bar: 7, chords: [[43, 59, 62, 66, 69], [40, 55, 59, 62, 66], [36, 55, 59, 64, 67], [38, 54, 57, 62, 64]], scale: [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86] });
    this.load().catch(e => { console.error('Moon Garden could not load', e); this.failed = true; });
  }
  async load() {
    const [night, morning, plants, spirit] = await Promise.all([loadArtTexture('valley-night'), loadArtTexture('valley-dawn'), loadModel('plants'), loadModel('hillspirit')]);
    if (!this.cinema) return; const { scene } = this.cinema, M = o => gardenMaterial(this.shared, o);
    this.sky = backdrop(this.cinema, -22, 'uniform sampler2D a,b;uniform float dawn,glow;void main(){vec2 u=cover();vec3 n=texture2D(a,u).rgb;vec2 cell=floor(u*vec2(150.,84.));float rr=fract(sin(dot(cell,vec2(12.9,78.2)))*43758.5);n*=1.+smoothstep(.28,.6,dot(n,vec3(.33)))*.8*sin(time*(1.+rr*2.5)+rr*40.)*step(length(u*vec2(1.79,1.)-vec2(.43,.83))*-1.,-.12)+glow*smoothstep(.42,.0,distance(u*vec2(1.79,1.),vec2(.43,.83)))*1.6;gl_FragColor=vec4(mix(n*.85,texture2D(b,u).rgb,dawn),1.);}', { a: { value: night }, b: { value: morning }, dawn: this.shared.dawn, glow: { value: 0 } });
    this.cinema.scene.remove(this.sky); this.cinema.camera.add(this.sky); scene.add(this.cinema.camera); this.sky.position.set(0, 0, -36); this.fitSky();
    const gg = new THREE.PlaneGeometry(60, 30, 90, 44).rotateX(-Math.PI / 2), gp = gg.attributes.position; for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, this.ground(x, z)); } gg.computeVertexNormals(); scene.add(new THREE.Mesh(gg, M({ color: '#1d4a43', ground: true })));
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-.035, 0, 0, .035, 0, 0, -.022, .5, .03, .022, .5, .03, 0, 1, .12], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 5 }, () => [0, .8, .6]).flat(), 3)); blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
    const grass = new THREE.InstancedMesh(blade, M({ color: '#2f7f6b', sway: .16, blade: true, double: true }), 15000), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < 15000; i++) { const z = NEAR + 1.6 - Math.pow(Math.random(), .8) * 13, x = rand(-1, 1) * (8 + (NEAR + 2 - z) * .75); o.position.set(x, this.ground(x, z), z); o.rotation.set(rand(-.2, .3), rand(0, TAU), 0); const s = rand(.16, .42); o.scale.set(1 + Math.random(), s, 1); o.updateMatrix(); grass.setMatrixAt(i, o.matrix); grass.setColorAt(i, c.setHSL(rand(.4, .5), .5, rand(.38, .62))); } grass.frustumCulled = false; scene.add(grass);
    this.kinds = KINDS.map(k => {
      const meshes = []; plants.scene.getObjectByName('P_' + k).traverse(q => { if (!q.isMesh) return; const n = q.material.name, lit = n !== 'Stem', im = new THREE.InstancedMesh(q.geometry, M({ color: lit ? '#3a4a78' : '#2a7a68', glow: n === 'Core' ? 2.6 : lit ? .8 : 0, sway: .05, double: true }), CAP); im.count = 0; im.frustumCulled = false; for (let i = 0; i < CAP; i++) im.setColorAt(i, c.set('#ffffff')); im.userData.lit = lit; scene.add(im); meshes.push(im); }); return { meshes, used: 0 };
    });
    this.buildSpirit(spirit.scene, M, blade); this.buildAir(); this.wonders = new Wonders(scene, this.shared, this.spirit); this.ready = true;
  }
  fitSky() { const h = 2 * 36 * Math.tan(THREE.MathUtils.degToRad(this.cinema.camera.fov / 2)), a = this.cinema.camera.aspect, r = a / (1920 / 1072); this.sky.scale.set(h * a * 1.02, h * 1.02, 1); this.sky.material.uniforms.uv0.value.set(Math.min(1, r), Math.min(1, 1 / r)); }
  ground(x, z) { return Math.sin(x * .55) * Math.cos(z * .5) * .13 + smooth(Math.abs(x), 8, 16) * 1.5 - smooth(z, 4, 8) * .3; }
  buildSpirit(source, M, blade) {
    this.spirit = new THREE.Group(); const body = source.clone(); this.spirit.add(body); this.part = {}; body.traverse(q => { this.part[q.name] = q; if (q.isMesh) { const n = q.material.name, col = { Moss: '#1c5a50', Stone: '#b9b0a2', Dark: '#12131c', Eye: '#c9cfdd', Iris: '#e08a1e', Bark: '#5a3a26', Leaf: '#5fa64e', NoseStone: '#8d877e' }[n] || '#888'; q.material = M({ color: col, double: n === 'Leaf' || n === 'Stone', bright: n === 'Leaf' ? 1.7 : n === 'Bark' ? .5 : 0, face: q.name.startsWith('Body') || q.parent?.name === 'Body' }); q.userData.mat = n; } });
    const inFace = p => p.z > 0 && 1 - (Math.abs(p.x) / .725) ** 2.6 - (Math.abs(p.y - .42) / (p.y > .42 ? .55 : .5)) ** 2.6 > -.015; const moss = []; body.traverse(q => { if (q.isMesh && q.userData.mat === 'Moss' && q.geometry.attributes.position.count > 2000) moss.push(q); });
    for (const q of moss) {
      const n = 9000, im = new THREE.InstancedMesh(blade, M({ color: '#2f7f6b', sway: .1, blade: true, double: true, veins: true }), n), s = new MeshSurfaceSampler(q).build(), p = new THREE.Vector3(), nn = new THREE.Vector3(), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), tw = new THREE.Quaternion();
      for (let i = 0; i < n; i++) { let tries = 0; do s.sample(p, nn); while (tries++ < 12 && inFace(p)); nn.y += .25; nn.normalize(); o.position.copy(p); o.quaternion.setFromUnitVectors(up, nn).multiply(tw.setFromAxisAngle(up, rand(0, TAU))); const fringe = p.z > 0 && 1 - (Math.abs(p.x) / .725) ** 2.6 - (Math.abs(p.y - .42) / (p.y > .42 ? .55 : .5)) ** 2.6 > -.3, k = rand(.035, .085) * (fringe ? 1.25 : 1); o.scale.set(.42, k, .42); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(rand(.4, .5), .5, rand(.38, .62))); } im.frustumCulled = false; q.add(im);
    }
    this.spirit.position.set(0, -.15, -5.4); this.spirit.scale.set(4.1, 2.95, 3.5); this.spirit.rotation.y = Math.PI; for (const e of 'LR') for (const k of ['Eye', 'Iris', 'Pupil', 'Glint', 'Lid', 'Lash']) this.part[k + e].visible = false;
    this.lids = []; this.eyeballs = []; const ball = new THREE.SphereGeometry(1, 56, 40); for (const e of 'LR') { const g = new THREE.Group(), r = .212; g.position.copy(this.part['Eye' + e].position); g.position.z -= .035; g.scale.set(r * 2.95 / 4.1 * 1.12, r, r * 2.95 / 3.5); const eye = new THREE.Mesh(ball, eyeMaterial(this.shared)), lid = new THREE.Mesh(ball, M({ color: '#a39a8c', lid: true, double: true })); lid.scale.setScalar(1.07); g.add(eye, lid); this.part['Eye' + e].parent.add(g); this.lids.push(lid.material.uniforms); this.eyeballs.push(eye.material.uniforms); this.part['Brow' + e].position.y += .04; }
    this.eyes(0); for (const k of ['AntlerL', 'AntlerR']) this.part[k].scale.setScalar(.001); this.cinema.scene.add(this.spirit);
  }
  eyes(open) { for (const u of this.lids) { u.open.value = open; u.happy.value = Math.min(1, this.joy || 0); } this.open = open; }
  buildAir() {
    const n = 420, g = new THREE.BufferGeometry(), s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4));
    this.air = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time: this.shared.time, dawn: this.shared.dawn, amount: { value: 0 }, petals: { value: 0 }, px: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 s;uniform float time,amount,petals,px;varying vec3 c;varying float a;void main(){bool fly=s.w<.45;vec3 p=vec3((s.x-.5)*20.,0.,mix(-4.,6.,s.y));if(fly){p+=vec3(sin(time*(.2+s.z*.3)+s.x*30.)*1.6,.5+s.z*3.4+sin(time*.5+s.y*20.)*.5,cos(time*.3+s.z*20.));a=step(s.w/.45,amount)*pow(.5+.5*sin(time*(1.+s.z*2.)+s.x*50.),2.);c=mix(vec3(1.,.85,.35),vec3(.5,1.,.8),step(.5,s.z));}else{float f=fract(s.z+time*(.05+s.x*.04));p.y=8.-f*9.;p.x+=sin(time*.7+s.y*20.)*.9+f*2.;a=petals*smoothstep(0.,.1,f)*smoothstep(1.,.85,f);c=mix(vec3(1.,.5,.6),vec3(1.,.8,.5),s.x);}vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=px*(fly?.11:.16)*(.6+s.x*.8)/-w.z;gl_Position=projectionMatrix*w;}',
      fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*(smoothstep(.5,.0,d)*.5+smoothstep(.16,.0,d)*1.2),1.);}' })); this.air.frustumCulled = false; this.cinema.scene.add(this.air);
    this.beams = Array.from({ length: N }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, time: this.shared.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float k,time;varying vec2 v;void main(){float w=mix(.95,.22,v.y),x=abs(v.x-.5)*2./w;float b=exp(-x*x*3.2)*smoothstep(0.,.12,v.y)*pow(1.-v.y,.55);b*=.8+.2*sin(v.x*30.+time*1.3)*sin(v.y*9.-time);gl_FragColor=vec4(vec3(.45,.68,1.)*b*k,1.);}' })); m.visible = false; m.frustumCulled = false; this.cinema.scene.add(m); return m; });
  }
  // A hand on the wall becomes a spot on the ground; high hands reach the back row.
  spot(x, y) {
    const d = this.ray; d.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), this.cinema.camera); const { origin: o, direction: v } = d.ray; let z = v.y < -.001 ? o.z - v.z * (o.y / v.y) : BACK; z = clamp(z, BACK, NEAR); const t = (z - o.z) / v.z, px = o.x + v.x * t; return new THREE.Vector3(px, this.ground(px, z), z);
  }
  plant(p, hue) {
    if (Math.abs(p.x) < 4 && p.z < -.4) { p.z = rand(-.4, .6); p.y = this.ground(p.x, p.z) - .02; }
    if (this.plants.some(q => Math.hypot(q.p.x - p.x, q.p.z - p.z) < .48)) return false;
    const open = this.kinds.map((k, i) => [k.used, i]).filter(k => k[0] < CAP); if (!open.length) return false; const i = open[Math.floor(Math.random() * open.length)][1], k = this.kinds[i], slot = k.used++;
    const q = { p, k, slot, t: 0, size: rand(.85, 1.35) * (i === 3 ? 1.15 : 1), turn: rand(0, TAU), done: false }; this.plants.push(q); this.planted++; const c = COLORS[hue % COLORS.length].clone().offsetHSL(rand(-.03, .03), 0, rand(-.05, .05)); q.color = c; for (const m of k.meshes) { m.count = k.used; if (m.userData.lit) { m.setColorAt(slot, c); m.instanceColor.needsUpdate = true; } } this.place(q, .001); return true;
  }
  place(q, s) { const o = this.dummy ||= new THREE.Object3D(); o.position.copy(q.p); o.rotation.set(0, q.turn, 0); o.scale.set(s * q.size, s * q.size, s * q.size); o.updateMatrix(); for (const m of q.k.meshes) { m.setMatrixAt(q.slot, o.matrix); m.instanceMatrix.needsUpdate = true; } }
  enter(p) { this.phase = p; this.phaseT = 0; if (p === 'wake') { this.beats = 0; this.cues = new Set(); this.wonders.gather(this.plants, q => q.color); } if (p === 'grow') { this.plants = []; this.planted = 0; for (const k of this.kinds) { k.used = 0; for (const m of k.meshes) m.count = 0; } } }
  update(dt) {
    if (!this.ready) return; if (!this.started) { this.started = true; this.sound.start(); }
    const t = this.shared.time.value += dt, hands = this.hands.update(dt); this.dt = dt; this.phaseT += dt; this.fadeIn = Math.min(1, this.fadeIn + dt * .8); this.hint = clamp(this.hint + dt * (hands.length || this.planted > 3 || this.phase !== 'grow' ? -1.2 : .4), 0, 1);
    const all = this.hands.list, H = this.shared.hands.value; for (let i = 0; i < N; i++) { const h = all[i], b = this.beams[i]; if (!h) { H[i].w = 0; b.visible = false; continue; } const p = this.spot(h.x, h.y); H[i].set(p.x, p.y, p.z, h.level); b.visible = true; b.position.set(p.x, p.y + 4.6, p.z); b.scale.set(2.3, 9.6, 1); b.material.uniforms.k.value = h.level * .34 * (1 - this.shared.dawn.value * .7); }
    if (this.phase === 'grow' || this.phase === 'play') for (const h of hands) {
      h.pour = (h.pour ?? .22) - dt; if (h.pour > 0) continue; const p = this.spot(h.x, h.y); let ok = false; for (let k = 0; k < 5 && !ok; k++) { const r = k * .3, a = rand(0, TAU), x = p.x + Math.cos(a) * r, z = clamp(p.z + Math.sin(a) * r, BACK, NEAR); ok = this.plant(new THREE.Vector3(x, this.ground(x, z) - .02, z), Math.random() < .5 ? h.id : Math.floor(rand(0, 5))); } h.pour = ok ? .42 : .2; if (ok) this.sound.note(h.x, .8);
    }
    for (const q of this.plants) if (!q.done) { q.t += dt / 1.5; this.place(q, elastic(clamp(q.t, 0, 1))); q.done = q.t >= 1; }
    const progress = clamp(this.planted / GOAL, 0, 1); if (this.phase === 'grow' && progress >= 1) this.enter('wake'); this.animateSpirit(dt, t, hands, progress);
    this.cinema.bloom.strength = .62 - this.shared.dawn.value * .44; this.cinema.bloom.threshold = .72 + this.shared.awe.value * .2; this.sky.material.uniforms.time.value = t; this.sky.material.uniforms.glow.value = progress * (1 - this.shared.dawn.value); const a = this.air.material.uniforms; a.amount.value = .08 + progress * .92; a.petals.value += ((this.phase === 'play' || (this.phase === 'wake' && this.phaseT > EYES + 2) ? 1 : 0) - a.petals.value) * dt; a.px.value = this.viewport.h * 1.6; this.sound.update(progress);
  }
  animateSpirit(dt, t, hands, progress) {
    const s = this.spirit, T = this.phaseT, ease = (a, b) => smooth(T, a, b), U = this.shared, cue = (at, fn) => { if (this.phase === 'wake' && T >= at && !this.cues.has(at)) { this.cues.add(at); fn(); } }; let turn = 0, open = 0, horn = 0, dawn = progress * .06, shake = 0, awe = 0, hush = 0, rays = 0, aurora = 0, tall = 0, rise = -1, burst = -1, dolly = 0, tilt = 0; U.shock.value = 0;
    if (this.phase === 'wake') {
      // 0 hush and heartbeat, 2.4 light rises, 7 the hill turns, 11.6 eyes open, 17 sunrise.
      hush = ease(0, 1.8) * (1 - ease(EYES - .3, EYES + .5)) * (.82 + .18 * Math.sin(T * 3.4)); rise = T - 2.4; turn = ease(7.2, 10.8); shake = ease(6.2, 7.6) * (1 - ease(10, 11)); open = ease(EYES, EYES + 1.7); horn = ease(EYES + .1, EYES + 2.6) * 1.55; burst = T - EYES - .4; awe = ease(EYES, EYES + 1.2); aurora = ease(EYES, EYES + 4); tall = ease(7.2, EYES + 1) * .1; rays = ease(16.5, 22) * .95; dawn = THREE.MathUtils.lerp(.06, 1, ease(17, WAKE)); dolly = ease(0, 9) * 1.5 - ease(EYES - .4, EYES + 2.2) * 2.5 + ease(18, WAKE) * 1.1; tilt = ease(EYES - .4, EYES + 2) * 1.15 - ease(18, WAKE) * .43;
      if (T > EYES) U.shock.value = .4 + (T - EYES) * 5.2; this.shine = ease(EYES, EYES + .8) * (1 - ease(15, 19) * .75);
      if (T < 7 && T > this.beats * 1.15) { this.beats++; this.sound.heartbeat(); } cue(2.4, () => this.sound.swell([50, 57, 62, 66, 69, 74, 78, 81], .42)); cue(6, () => this.sound.rumble(5.4)); cue(6.6, () => this.sound.riser(EYES - 6.6)); cue(EYES, () => this.sound.wonder(38, [50, 57, 62, 66, 69, 74, 78])); cue(14.5, () => this.sound.call(98, 147, 3.6, .24)); cue(17.5, () => this.sound.wonder(43, [55, 59, 62, 67, 71, 74]));
      if (T > WAKE) this.enter('play');
    } else if (this.phase === 'play') { turn = open = dawn = awe = 1; horn = 1.55; tall = .1; rays = .7 + Math.sin(t * .5) * .08; aurora = 1; burst = T + WAKE - EYES - .4; dolly = .1; tilt = .72; this.shine = .25; const since = t - (this.boopAt ?? -99); if (since < 3.2) U.shock.value = .6 + since * 5.5; if (T > PLAY) this.enter('sleep'); }
    else if (this.phase === 'sleep') { open = 1 - ease(0, 1.8); horn = 1.55 * (1 - ease(2.4, 4)); turn = 1 - ease(3, 6.5); dawn = 1 - ease(1.5, SLEEP - 1); rays = .7 * (1 - ease(0, 4)); awe = 1 - ease(1, 5); tall = .1 * (1 - ease(3, 6)); dolly = .1 * (1 - ease(2, 8)); tilt = .72 * (1 - ease(2, 8)); this.shine = 0; const k = 1 - ease(2, SLEEP - 1.5); for (const q of this.plants) this.place(q, Math.max(.001, k)); if (T > SLEEP) this.enter('grow'); }
    U.awe.value = awe; U.hush.value = hush; const w = this.wonders; w.u.sun.value = rays; w.u.aurora.value = aurora; w.u.px.value = this.viewport.h * 1.6; w.set(rise, burst);
    const beat = t % 5.1, blink = open > .95 && this.phase !== 'wake' && (beat < .16 || (beat > .34 && beat < .48)) ? .02 : open; this.joy = Math.max(0, (this.joy || 0) - dt * .9); this.eyes(this.open + (blink - this.open) * Math.min(1, dt * 22));
    this.squash *= Math.exp(-dt * 3); const wob = Math.sin(this.boopT = (this.boopT || 0) + dt * 17) * this.squash, breathe = Math.sin(t * .9) * .012 * (1 + progress);
    s.rotation.y = Math.PI * (1 - turn) + Math.sin(t * .6) * .035 * turn + Math.sin(t * 31) * .012 * shake; s.scale.set(4.1 * (1 + wob * .12 - breathe), 2.95 * (1 + breathe + tall - wob * .14), 3.5); s.position.y = -.15 + tall * 8.5 + Math.abs(Math.sin(turn * Math.PI * 3)) * .22 * (turn < 1 ? 1 : 0); for (const k of ['AntlerL', 'AntlerR']) { this.part[k].scale.setScalar(Math.max(.001, horn)); this.part[k].rotation.z = Math.sin(t * 1.1 + (k === 'AntlerL' ? 0 : 2)) * .05 + wob * .3; }
    this.shared.dawn.value += (dawn - this.shared.dawn.value) * Math.min(1, dt * 3); const cam = this.cinema.camera; cam.position.set(this.home.x + Math.sin(t * 37) * .025 * shake, this.home.y + Math.cos(t * 43) * .025 * shake, this.home.z - dolly); cam.lookAt(0, 1.35 + tilt, 0);
    // Its gaze follows the nearest hand, and a hand on its nose is a boop.
    const nose = this.part.Nose.getWorldPosition(this.tmp ||= new THREE.Vector3()).project(cam), nx = nose.x * .5 + .5, ny = .5 - nose.y * .5; let best = null, bd = 9; for (const h of hands) { const d = Math.hypot((h.x - nx) * cam.aspect, h.y - ny); if (d < bd) { bd = d; best = h; } } const tx = best ? clamp((best.x - nx) * 2.2, -1, 1) : Math.sin(t * .4) * .5, ty = best ? clamp((ny - best.y) * 2.4, -1, .7) : 0; this.look.x += (tx - this.look.x) * dt * 5; this.look.y += (ty - this.look.y) * dt * 5;
    this.wide = (this.wide ?? .3) + ((best && bd < .5 ? .46 : .33) - (this.wide ?? .3)) * dt * 2; for (const u of this.eyeballs) { u.look.value.copy(this.look); u.pupil.value = this.wide; u.shine.value = this.shine || 0; }
    this.boopCool = (this.boopCool || 0) - dt; if (this.phase === 'play' && best && bd < .1 && this.boopCool <= 0) { this.boopCool = 1.1; this.squash = 1; this.boopT = 0; this.boops++; this.joy = 1.9; this.boopAt = t; this.sound.call(260, 520, .28, .22); setTimeout(() => this.sound.call(330, 620, .3, .18), 190); }
  }
  render3D() { if (!this.cinema) return; this.cinema.grade.uniforms.fade.value = this.ready ? smooth(this.fadeIn, 0, 1) : 0; this.cinema.render(this.dt || .016); }
  render(ctx) { const { w, h } = this.viewport; drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : this.ready ? 'Hold out your hands to pour moonlight' : 'The moon is rising…', this.ready ? this.hint * this.fadeIn : .8); }
  resize() { if (!this.cinema) return; this.cinema.resize(); if (this.sky) this.fitSky(); }
  destroy() { this.sound.stop(); this.cinema?.destroy(); this.cinema = null; this.ready = false; }
}
