// Wet Paint: an ink storybook has lost its colour. Hands pour thick paint that soaks
// in and brings each page to life; ink blots that eat colour turn into paper birds.
// A finished page opens into 3D, and after the last one every bird takes off.
import * as THREE from 'three';
import { Cinema, SmoothHands, drawHint, loadArtTexture, VIEW_H, DIST } from '../cinema/cinema.js';
import { Soundscape } from '../cinema/soundscape.js';
import { REACH } from '../core/reach.js';
import { PaintSim } from './livingPaintSim.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, TAU = Math.PI * 2;
export const PAINTS = [[.86, .05, .13], [.99, .66, .02], [.03, .5, .3], [.02, .2, .78], [.5, .06, .6]], POT_Y = .925, POT_R = .062, DONE = .86, PAGES = 3;
const pigment = c => c.map(v => -Math.log(Math.max(.012, v))), PIGMENTS = PAINTS.map(pigment), css = c => `rgb(${c.map(v => Math.round(255 * Math.pow(v, 1 / 2.2))).join()})`;
export const potX = i => .14 + i * .18;
// More hands and later pages bring more ink, so one child can always finish.
export const blotLimit = (page, hands) => Math.min(6, 1 + (page > 0 ? 1 : 0) + Math.floor(Math.max(0, hands - 1) * .75));
const BIRDS = 140, TIMES = { intro: 3, bloom: 3.6, alive: 10, turn: 2.4, finale: 24, fade: 2.5 };
const NOISE = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}';

function pageMaterial(shared) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...shared, ink: { value: null }, art: { value: null }, deep: { value: null }, wet: { value: null }, dry: { value: null }, painted: { value: 0 }, open: { value: 0 }, turn: { value: 0 }, drawn: { value: 1 }, half_: { value: 8.9 } },
    vertexShader: `uniform sampler2D deep;uniform float open,turn,half_;uniform vec2 uv0;varying vec2 vUv;varying float vD;void main(){vUv=uv;vec3 p=position;vec2 a=(uv-.5)*uv0+.5;vD=texture2D(deep,a).r;p.z+=vD*1.45*open*smoothstep(0.,.1,uv.x)*smoothstep(1.,.9,uv.x)*smoothstep(-.12,.16,uv.y);float L=p.x+half_,k=turn*(1.9+1.1*uv.x);p.x=mix(p.x,-half_+L*cos(k),step(.0001,turn));p.z+=L*sin(k)*.42;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform sampler2D ink,art,wet,dry;uniform float time,painted,open,drawn,turn,joy;uniform vec2 uv0,px;varying vec2 vUv;varying float vD;${NOISE}
      void main(){vec2 a=(vUv-.5)*uv0+.5;float grain=ns(vUv*vec2(620.,350.))*.6+ns(vUv*vec2(1300.,730.))*.4;if(!gl_FrontFacing){gl_FragColor=vec4(vec3(.8,.7,.54)*(.8+.1*grain),1.);return;}
      vec4 d=texture2D(dry,vUv)*painted,w=texture2D(wet,vUv)*painted;float m=smoothstep(.3,.62,d.a+(ns(vUv*vec2(64.,36.))-.5)*.3+(grain-.5)*.16);
      vec2 sway=vec2(sin(time*1.4+a.x*40.)*.0011*smoothstep(.65,1.,vD)*a.y*2.,0.)*m;vec3 c0=texture2D(art,a+sway).rgb;float water=smoothstep(.12,.4,c0.b-c0.r)*smoothstep(.02,.12,c0.g-c0.r)*smoothstep(.75,.45,a.y)*m;c0=mix(c0,texture2D(art,a+vec2(sin(a.y*130.+time*2.1)*.0016,cos(a.x*60.+time*1.7)*.0008)).rgb,water);c0+=water*pow(max(0.,sin(a.x*190.+time*1.3)*sin(a.y*260.-time*2.)),6.)*.45;
      float write=smoothstep(0.,.08,drawn*1.3-a.x*.75-ns(a*9.)*.35-.1);vec3 paper=mix(vec3(.88,.79,.64),texture2D(ink,a).rgb,write)*(.95+.07*grain);
      vec3 tint=mix(vec3(1.),exp(-d.rgb)*1.35+.25,.2*(1.-joy));vec3 c=mix(paper,c0*tint*(.97+.06*grain)*(1.+joy*.12),m);float rim=smoothstep(.12,.34,d.a)*(1.-smoothstep(.42,.75,d.a));c=mix(c,c*(exp(-d.rgb*.55)+.08),rim*.55);
      float th=w.a;if(th>.004){vec3 col=exp(-w.rgb/max(th,1e-3));float al=1.-exp(-th*11.);vec2 e=px*1.2;float hx=texture2D(wet,vUv+vec2(e.x,0.)).a-texture2D(wet,vUv-vec2(e.x,0.)).a,hy=texture2D(wet,vUv+vec2(0.,e.y)).a-texture2D(wet,vUv-vec2(0.,e.y)).a;vec3 n=normalize(vec3(-hx*4.2,-hy*4.2,1.)),L=normalize(vec3(-.45,.75,.8));float df=.5+.62*max(0.,dot(n,L)),sp=pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),70.)*.85+pow(max(0.,dot(n,normalize(vec3(.6,.35,.9)))),30.)*.12;c=mix(c*(1.-.25*smoothstep(0.,.12,th)),col*df+sp,al);}
      c*=1.-.35*turn*smoothstep(.0,1.,vUv.x);gl_FragColor=vec4(c,1.);}`,
  });
}
const blotMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, seed: { value: 0 }, fill: { value: 0 }, color: { value: new THREE.Color() }, look: { value: new THREE.Vector2() }, scared: { value: 0 }, show: { value: 0 } },
  vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float time,seed,fill,scared,show;uniform vec3 color;uniform vec2 look;varying vec2 v;${NOISE}
    float body(vec2 p){float a=atan(p.y,p.x),w=ns(vec2(a*1.6+seed,time*.7+seed))*.2+ns(vec2(a*3.5+9.,time*(.9+scared*3.)))*.1;float drip=0.;for(int i=0;i<3;i++){float x=(float(i)-1.)*.23+.05*sin(seed+float(i)*3.),l=.28+.16*sin(time*1.1+seed+float(i)*2.);drip=max(drip,smoothstep(.1,.03,length(vec2(p.x-x,max(0.,-p.y-.35-l)+max(0.,p.y+.35)))));}return max(smoothstep(0.,.06,.46+w-length(p*vec2(1.,1.12))),drip*step(p.y,-.2));}
    void main(){float k=body(v/max(show,.01));if(k<.01)discard;vec2 p=v/max(show,.01);float level=smoothstep(-.03,.03,fill*1.5-.75-p.y+.05*sin(p.x*9.+time*5.));vec3 c=mix(vec3(.018,.016,.03),color,level);float e=.03;vec3 n=normalize(vec3(body(p-vec2(e,0.))-body(p+vec2(e,0.)),body(p-vec2(0.,e))-body(p+vec2(0.,e)),.9-length(p)));c+=pow(max(0.,dot(n,normalize(vec3(-.4,.7,.7)))),18.)*.4+smoothstep(.09,.0,length((p-vec2(-.2,.28))*vec2(.6,1.2)))*.5;
      for(int i=0;i<2;i++){vec2 o=vec2(i==0?-.15:.15,.05);float blink=step(.04,fract(time*.21+seed))*1.;vec2 q=(p-o)/vec2(1.,max(.08,blink));float r=.115+scared*.035;c=mix(c,vec3(1.),smoothstep(r,r-.015,length(q)));c=mix(c,vec3(.01),smoothstep(.06,.045,length(q-look*.05)));}gl_FragColor=vec4(c,k);}`,
});
function birdGeometry() { // folded paper: two body facets, two wings (w > 0 flaps), a tail
  const P = [], W = [], tri = (a, b, c, w) => { for (const [p, k] of [[a, w[0]], [b, w[1]], [c, w[2]]]) { P.push(...p); W.push(k); } }, nose = [.62, .04, 0], top = [0, .13, 0], low = [0, -.14, 0], tail = [-.6, .16, 0];
  for (const s of [1, -1]) { tri(nose, top, [0, 0, .1 * s], [0, 0, 0]); tri(nose, [0, 0, .1 * s], low, [0, 0, 0]); tri(tail, [0, 0, .1 * s], top, [0, 0, 0]); tri(tail, low, [0, 0, .1 * s], [0, 0, 0]); tri([.2, .06, .05 * s], [-.22, .06, .05 * s], [-.18, .08, .82 * s], [0, 0, s]); tri([.2, .06, .05 * s], [-.18, .08, .82 * s], [.12, .07, .5 * s], [0, s, s * .6]); tri(tail, [-.85, .3, .16 * s], [-.5, .06, .02 * s], [0, 0, 0]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('wing', new THREE.Float32BufferAttribute(W, 1)); return g;
}

export default class LivingPaint {
  static title = 'Wet Paint'; static cinematic = true; static hud = null; static rippleColor = null; static bgColor3D = '#2a2118'; static art = 'card-wetpaint'; static description = 'Pour colour back into a storybook and bring it to life'; static category = 'Creative art';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .22, radius: .55, threshold: .93 }); this.cinema.grade.uniforms.vignette.value = .22; this.hands = new SmoothHands(this.motion); this.brush = new Map(); this.time = 0; this.page = 0; this.phase = 'intro'; this.phaseT = 0; this.blots = []; this.flock = []; this.used = PAINTS.map(() => 1); this.hint = 1; this.ready = false; this.view = new THREE.Vector2(); this.check = 0; this.nextBlot = 7;
    this.sound = new Soundscape(this.audio, { bar: 6, chords: [[41, 57, 60, 65, 69], [38, 57, 62, 65, 69], [46, 58, 62, 65, 70], [43, 58, 62, 67, 70], [36, 55, 60, 64, 70]], scale: [60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84] }); this.load().catch(e => { console.error('Wet Paint could not load', e); this.failed = true; });
  }
  async load() {
    const tex = await Promise.all([1, 2, 3].flatMap(i => ['ink', 'color', 'depth'].map(k => loadArtTexture(`paint${i}-${k}`)))); if (!this.cinema) return;
    this.pages = [0, 1, 2].map(i => ({ ink: tex[i * 3], art: tex[i * 3 + 1], deep: tex[i * 3 + 2] })); const { scene } = this.cinema;
    this.shared = { time: { value: 0 }, uv0: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, joy: { value: 0 } }; this.sim = new PaintSim(this.cinema.renderer, this.cinema.camera.aspect);
    this.sheets = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 320, 180), pageMaterial(this.shared)); m.frustumCulled = false; m.position.z = i ? -.06 : 0; scene.add(m); return m; });
    this.blotMeshes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blotMaterial()); m.visible = false; m.renderOrder = 3; scene.add(m); return m; });
    const g = birdGeometry(); g.setAttribute('phase', new THREE.InstancedBufferAttribute(Float32Array.from({ length: BIRDS }, Math.random), 1));
    this.birds = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time: this.shared.time }, vertexShader: 'attribute float wing,phase;uniform float time;varying vec3 w,c;void main(){vec3 p=position;float f=sin(time*(8.+phase*4.)+phase*40.)*.75+.15;p.y+=abs(wing)*f*.62;p.z-=wing*(1.-cos(f))*.35;c=instanceColor;vec4 q=modelMatrix*instanceMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: 'varying vec3 w,c;void main(){vec3 n=normalize(cross(dFdx(w),dFdy(w)));float l=.62+.42*abs(dot(n,normalize(vec3(-.3,.8,.55))));gl_FragColor=vec4(c*l+.04,1.);}' }), BIRDS); this.birds.frustumCulled = false; this.birds.count = 0; this.birds.renderOrder = 4; for (let i = 0; i < BIRDS; i++) this.birds.setColorAt(i, new THREE.Color(1, 1, 1)); scene.add(this.birds);
    this.dummy = new THREE.Object3D(); this.resize(); this.setPage(0); this.ready = true;
  }
  resize() {
    if (!this.cinema) return; this.cinema.resize(); if (!this.sheets) return; const W = this.cinema.width, a = this.cinema.camera.aspect, r = a / (1920 / 1072); for (const s of this.sheets) { s.scale.set(1, 1, 1); s.geometry.dispose(); s.geometry = new THREE.PlaneGeometry(W, VIEW_H, 320, 180); s.material.uniforms.half_.value = W / 2; }
    this.shared.uv0.value.set(Math.min(1, r), Math.min(1, 1 / r)); if (Math.abs(this.sim.aspect - a) > .01) { this.sim.destroy(); this.sim = new PaintSim(this.cinema.renderer, a); } this.shared.px.value.set(1 / this.sim.wet[0].width, 1 / this.sim.wet[0].height);
  }
  dress(sheet, page, painted) { const u = sheet.material.uniforms, p = this.pages[page % PAGES]; u.ink.value = p.ink; u.art.value = p.art; u.deep.value = p.deep; u.painted.value = painted; u.open.value = 0; u.turn.value = 0; }
  setPage(i) { this.page = i; this.sim.clear(); this.dress(this.sheets[0], i, 1); this.dress(this.sheets[1], i + 1, 0); this.sheets[0].material.uniforms.drawn.value = i ? 1 : 0; this.sheets[1].material.uniforms.drawn.value = 1; this.sheets[1].visible = false; this.blots = []; this.nextBlot = 7; }
  enter(p) {
    this.phase = p; this.phaseT = 0;
    if (p === 'bloom') { for (const b of [...this.blots]) this.free(b, b.color ?? Math.floor(rand(0, 5))); this.sound.swell([53, 60, 65, 69, 72, 77, 81, 84], .13); }
    if (p === 'alive' || p === 'finale') this.sound.wonder(this.page === 2 ? 41 : 38, this.page === 2 ? [53, 57, 60, 65, 69, 72, 76] : [50, 57, 62, 65, 69, 74]);
    if (p === 'turn') { this.sheets[1].visible = true; this.sound.call(900, 180, .9, .05); }
    if (p === 'finale') while (this.flock.length < BIRDS) this.hatch(rand(-9, 9), rand(-7, -5), this.pick(), rand(0, 5));
  }
  pick() { const sum = this.used.reduce((a, b) => a + b, 0); let r = Math.random() * sum; for (let i = 0; i < 5; i++) if ((r -= this.used[i]) <= 0) return i; return 0; }
  hatch(x, y, color, delay = 0) { if (this.flock.length >= BIRDS) return; const i = this.flock.length; this.flock.push({ p: new THREE.Vector3(x, y, .5), v: new THREE.Vector3(rand(-2, 2), rand(3, 5), rand(0, 1.5)), seed: rand(0, 100), age: -delay, size: rand(.5, .85) }); const c = new THREE.Color(...PAINTS[color]).offsetHSL(rand(-.025, .025), 0, rand(.02, .12)); this.birds.setColorAt(i, c); this.birds.instanceColor.needsUpdate = true; this.birds.count = this.flock.length; }
  free(b, color) { const k = this.blots.indexOf(b); if (k < 0) return; this.blots.splice(k, 1); const x = (b.x - .5) * this.cinema.width, y = (b.y - .5) * VIEW_H; for (let i = 0; i < 3; i++) this.hatch(x + rand(-.3, .3), y, color); this.used[color] += 2; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = .1; this.sim.stroke(b.x, b.y, b.x + Math.cos(a) * r / this.sim.aspect, b.y + Math.sin(a) * r, PIGMENTS[color], .55, .04); } this.sound.call(330, 880, .35, .12); this.sound.swell([72, 76, 79], .07); }
  update(dt) {
    if (!this.ready) return; if (!this.started) { this.started = true; this.sound.start(); } this.dt = dt; const t = this.time += dt, hands = this.hands.update(dt); this.phaseT += dt; const T = this.phaseT, P = this.phase, u = this.sheets[0].material.uniforms; this.shared.time.value = t; this.hint = clamp(this.hint + dt * (this.sim.covered > .04 || P !== 'paint' ? -1 : .6), 0, 1);
    let open = 0, wick = 0, joy = 0; if (P === 'intro') { u.drawn.value = this.page ? 1 : smooth(T, .2, 2.8); if (T > (this.page ? .4 : TIMES.intro)) this.enter('paint'); }
    else if (P === 'paint') { this.check += dt; if (this.check > .35) { this.check = 0; this.sim.measure(REACH); } if (this.sim.covered >= DONE) this.enter('bloom'); }
    else if (P === 'bloom') { wick = smooth(T, 0, 1.5) * 1.1; if (T > TIMES.bloom) this.enter(this.page === PAGES - 1 ? 'finale' : 'alive'); }
    else if (P === 'alive') { wick = 1; open = smooth(T, 0, 3) * (1 - smooth(T, TIMES.alive - 1.6, TIMES.alive)); joy = open; if (T > TIMES.alive) this.enter('turn'); }
    else if (P === 'turn') { u.turn.value = smooth(T, 0, TIMES.turn); if (T > TIMES.turn) { this.setPage(this.page + 1); this.enter('intro'); } }
    else if (P === 'finale') { wick = 1; open = smooth(T, 0, 3.5); joy = open; if (T > TIMES.finale) { this.flock = []; this.birds.count = 0; this.used = PAINTS.map(() => 1); this.setPage(0); this.enter('intro'); } }
    if (P === 'paint' || P === 'intro' || P === 'bloom') this.paint(dt, hands, P !== 'bloom'); this.moveBlots(dt, hands, this.phase === 'paint'); this.sim.step(dt, this.blots.filter(b => b.show > .5).map(b => ({ x: b.x, y: b.y, r: b.r * 1.15, bite: 3.2 * (1 - b.fill) })), wick); u.open.value = open; this.shared.joy.value = joy; this.fly(dt, hands);
    // Once a page has depth, leaning your hands left or right looks around inside it.
    let mx = 0, my = 0; for (const h of hands) { mx += h.x - .5; my += .5 - h.y; } if (hands.length) { mx /= hands.length; my /= hands.length; } const k = Math.min(1, dt * 2); this.view.x += (mx * 1.5 + Math.sin(t * .45) * .35 - this.view.x) * k; this.view.y += (my * .7 + Math.sin(t * .33) * .12 - this.view.y) * k; const cam = this.cinema.camera; cam.position.set(clamp(this.view.x, -.75, .75) * open, clamp(this.view.y, -.35, .35) * open, DIST - open * 2.1 - (P === 'finale' ? smooth(T, 3, 20) * .9 : 0)); cam.lookAt(0, 0, open * .8); this.sound.update(P === 'paint' ? this.sim.covered : 1);
  }
  paint(dt, hands, pots) {
    const alive = new Set(); for (const h of hands) {
      alive.add(h.id); let b = this.brush.get(h.id); if (!b) this.brush.set(h.id, b = { color: (h.id + this.brush.size * 2) % 5, x: h.x, y: h.y, run: 0, pop: 1 }); b.pop *= Math.exp(-dt * 4);
      for (let i = 0; i < 5; i++) if (Math.hypot((h.x - potX(i)) * this.sim.aspect, h.y - POT_Y) < POT_R * 1.05 && b.color !== i) { b.color = i; b.pop = 1; this.sound.call(220 + i * 60, 440 + i * 90, .22, .1); }
      const d = Math.hypot((h.x - b.x) * this.sim.aspect, h.y - b.y), speed = d / Math.max(dt, .001); this.sim.stroke(b.x, 1 - b.y, h.x, 1 - h.y, PIGMENTS[b.color], (.034 + Math.min(.2, d * 6)) * h.level * Math.min(2, dt * 60), .058 + Math.min(.02, speed * .012)); this.used[b.color] += d; b.run += d; if (b.run > .22) { b.run = 0; this.sound.note(h.x, clamp(speed * .5, .2, .9)); } b.x = h.x; b.y = h.y;
    } for (const id of this.brush.keys()) if (!alive.has(id)) this.brush.delete(id);
    if (pots) for (let i = 0; i < 5; i++) this.sim.stroke(potX(i), 1 - POT_Y, potX(i) + .0001, 1 - POT_Y, PIGMENTS[i], .05, POT_R * .8);
  }
  moveBlots(dt, hands, on) {
    this.nextBlot -= dt; if (on && this.nextBlot <= 0 && this.sim.covered > .06 && this.blots.length < blotLimit(this.page, hands.length)) { this.nextBlot = rand(5, 9); const side = Math.random() < .5; this.blots.push({ x: side ? -.04 : 1.04, y: rand(.28, .58), vx: side ? .1 : -.1, vy: 0, r: rand(.075, .1), fill: 0, show: 0, seed: rand(0, 99), turn: 0 }); this.sound.call(150, 90, .7, .12); }
    const top = 1 - REACH - .07; for (const b of [...this.blots]) {
      b.show = Math.min(1, b.show + dt * 1.6); b.turn -= dt; if (b.turn < 0) { b.turn = rand(1.5, 3.5); const a = Math.atan2(rand(.3, .55) - b.y, rand(.2, .8) - b.x) + rand(-.8, .8); b.gx = Math.cos(a) * .055; b.gy = Math.sin(a) * .055; } let near = null, nd = 9; for (const h of hands) { const d = Math.hypot((h.x - b.x) * this.sim.aspect, 1 - h.y - b.y); if (d < nd) { nd = d; near = h; } } b.scared = near && nd < .28 ? 1 - nd / .28 : 0; const run = b.scared * .09 * (1 - b.fill); b.vx += ((b.gx || 0) + (near ? (b.x - near.x) / (nd + .05) * run : 0) - b.vx) * dt * 2.5; b.vy += ((b.gy || 0) + (near ? (b.y - 1 + near.y) / (nd + .05) * run : 0) - b.vy) * dt * 2.5; b.x = clamp(b.x + b.vx * dt, b.show < 1 ? -.05 : .07, b.show < 1 ? 1.05 : .93); b.y = clamp(b.y + b.vy * dt, .2, top); b.near = near;
      if (near && nd < b.r + .075) { b.color = this.brush.get(near.id)?.color ?? 0; b.fill += dt / .85; if (b.fill >= 1) this.free(b, b.color); } else b.fill = Math.max(0, b.fill - dt * .12);
    }
    this.blotMeshes.forEach((m, i) => { const b = this.blots[i]; m.visible = !!b; if (!b) return; const s = b.r * 2 * VIEW_H * 1.55 * (1 + Math.sin(this.time * 3 + b.seed) * .03); m.position.set((b.x - .5) * this.cinema.width, (b.y - .5) * VIEW_H, .12); m.scale.set(s, s, 1); const u = m.material.uniforms; u.time.value = this.time; u.seed.value = b.seed; u.fill.value = b.fill; u.show.value = smooth(b.show, 0, 1); u.scared.value += (b.scared - u.scared.value) * Math.min(1, dt * 6); if (b.color != null) u.color.value.setRGB(...PAINTS[b.color]); if (b.near) u.look.value.set(b.near.x - b.x, 1 - b.near.y - b.y).normalize(); });
  }
  fly(dt, hands) {
    const W = this.cinema.width, t = this.time, grand = this.phase === 'finale', out = grand ? smooth(this.phaseT, TIMES.finale - 5, TIMES.finale - 1) : 0, hp = hands.map(h => this.cinema.toWorld(h.x, h.y)), o = this.dummy, want = new THREE.Vector3();
    this.flock.forEach((b, i) => {
      b.age += dt; if (b.age < 0) { o.scale.setScalar(0.0001); o.updateMatrix(); this.birds.setMatrixAt(i, o.matrix); return; } const q = t * (.32 + (b.seed % 7) * .025) + b.seed;
      if (grand) { const ring = 3 + (b.seed % 5) * 1.15; want.set(Math.cos(q * 1.3) * ring * W / 15, Math.sin(q * 1.3 * .9 + b.seed) * 2.7 + .3 + out * 11, 4.2 + Math.sin(q * 1.3) * 3.4); } else want.set(Math.sin(q) * W * .42, 3.3 + Math.sin(q * 2.3) * .75, 1.1 + Math.cos(q * 1.4) * .7);
      let near = null, nd = grand ? 4.5 : 0; for (const p of hp) { const d = Math.hypot(p.x - b.p.x, p.y - b.p.y); if (d < nd) { nd = d; near = p; } } if (near && !out && i % 3) { const a = t * 1.8 + b.seed; want.set(near.x + Math.cos(a) * 1.5, near.y + Math.sin(a) * 1.2, 3 + Math.sin(a * .7)); }
      b.v.addScaledVector(want.sub(b.p), dt * 2.1).multiplyScalar(1 - dt * 1.15); const sp = b.v.length(); if (sp > 8) b.v.multiplyScalar(8 / sp); b.p.addScaledVector(b.v, dt); o.position.copy(b.p); o.rotation.set(0, Math.atan2(-b.v.z, b.v.x), clamp(Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z)), -.9, .9), 'YXZ'); o.scale.setScalar(b.size * smooth(b.age, 0, .6)); o.updateMatrix(); this.birds.setMatrixAt(i, o.matrix);
    }); this.birds.instanceMatrix.needsUpdate = true;
  }
  render3D() {
    if (!this.cinema) return; const T = this.phaseT, f = this.phase === 'finale' ? 1 - smooth(T, TIMES.finale - TIMES.fade, TIMES.finale) : this.phase === 'intro' && !this.page ? smooth(T, 0, 1.2) : 1; this.cinema.grade.uniforms.fade.value = this.ready ? f : 0;
    if (this.ready) for (const s of this.sheets) { s.material.uniforms.wet.value = this.sim.wet[0].texture; s.material.uniforms.dry.value = this.sim.dry[0].texture; } this.cinema.render(this.dt || .016);
  }
  render(ctx) {
    const { w, h } = this.viewport; if (!this.ready) { drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : 'Opening the book…', .8); return; }
    if (this.phase === 'paint' || this.phase === 'intro') {
      const on = this.phase === 'paint' || this.page ? 1 : smooth(this.phaseT, 1.5, 3); ctx.save(); ctx.globalAlpha = on; for (let i = 0; i < 5; i++) { const x = potX(i) * w, y = POT_Y * h, held = [...this.brush.values()].some(b => b.color === i), r = POT_R * h * (held ? 1.12 + .04 * Math.sin(this.time * 5) : 1); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = h * .009; ctx.strokeStyle = '#fffaf0'; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, r + h * .007, 0, TAU); ctx.lineWidth = h * .003; ctx.strokeStyle = '#3a2a1c90'; ctx.stroke(); }
      for (const b of this.brush.values()) { const x = b.x * w, y = b.y * h, r = h * (.03 + b.pop * .022); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = css(PAINTS[b.color]); ctx.fill(); ctx.lineWidth = h * .007; ctx.strokeStyle = '#ffffff'; ctx.stroke(); } ctx.restore();
    }
    if (this.hint > .01 && this.phase === 'paint' && !this.page) { ctx.save(); ctx.globalAlpha = this.hint; ctx.font = `900 ${h * .062}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = h * .022; ctx.strokeStyle = '#fff8ea'; ctx.strokeText('Paint with your hands', w / 2, h * .13); ctx.fillStyle = '#33271c'; ctx.fillText('Paint with your hands', w / 2, h * .13); ctx.restore(); }
  }
  destroy() { this.sound.stop(); this.sim?.destroy(); this.birds?.dispose(); this.cinema?.destroy(); this.cinema = null; this.ready = false; }
}
