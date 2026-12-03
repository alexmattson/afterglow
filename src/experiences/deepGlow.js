// Deep Glow: stir a dark ocean until it shines. Everyone's movement adds to one
// shared light. It gathers a school, jellyfish, mantas, dolphins, and finally a whale.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Cinema, SmoothHands, backdrop, drawHint, loadArtTexture, loadModel, VIEW_H, DIST } from '../cinema/cinema.js';
import { Fluid } from '../cinema/fluid.js';
import { Soundscape } from '../cinema/soundscape.js';
import { REACH } from '../core/reach.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep, TAU = Math.PI * 2;
const HUES = [[.05, .55, 1], [.1, 1, .75], [.45, .3, 1], [1, .3, .65], [1, .62, .18]];
const WHALE_SECONDS = 26;
// Whale outline for the constellation that fills as the sea brightens (0..1 box).
const STARS = [[0, .5], [.1, .3], [.25, .17], [.42, .14], [.6, .22], [.76, .38], [.88, .42], [1, .18], [.95, .48], [1, .72], [.8, .56], [.6, .66], [.42, .95], [.34, .74], [.14, .7]];

// Dark skin, living rim light and glowing freckles, on any rigged model.
function livingLight(color, { body = .035, rim = 1.1, spots = 1, density = 26, belly = .03 } = {}) {
  const glow = { value: 1 }, mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(...color).multiplyScalar(body), roughness: .55, metalness: .1 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGlow: glow, uTint: { value: new THREE.Color(...color) } });
    s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    s.fragmentShader = 'uniform float uGlow;uniform vec3 uTint;varying vec3 vRest;\nvec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimL=pow(clamp(1.-abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),2.4);vec3 q=vRest*uDensity,ci=floor(q);float sp=0.;
      for(int i=0;i<8;i++){vec3 o=vec3(i&1,(i>>1)&1,(i>>2)&1)-.5;vec3 k=floor(q+o),r=h3(k);float d=length(q-k-.2-.6*r);sp=max(sp,smoothstep(.2,.02,d)*step(.45,r.x)*(.4+.6*r.y));}
      float under=.5-.5*normal.y;totalEmissiveRadiance+=uTint*uGlow*(under*${belly.toFixed(3)}+rimL*${rim.toFixed(2)}+sp*${spots.toFixed(2)}*2.2);`);
    s.fragmentShader = s.fragmentShader.replace('uniform float uGlow;', 'uniform float uGlow,uDensity;'); s.uniforms.uDensity = mat.userData.density;
  };
  mat.userData = { glow, density: { value: density } }; return mat;
}
// A swimmer faces +X, is one unit long, and loops its own swim animation.
function actor(gltf, length, color, options = {}) {
  const inner = clone(gltf.scene), root = new THREE.Group(), tilt = new THREE.Group(), mat = livingLight(color, options);
  inner.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(new THREE.Vector3()); mat.userData.density.value = (options.density || 26) / Math.max(s.x, s.y, s.z); } });
  inner.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(inner, true), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = length / Math.max(size.x, size.z);
  const turn = new THREE.Group(); inner.position.sub(mid); turn.add(inner); turn.scale.setScalar(k); turn.rotation.y = size.z > size.x ? Math.PI / 2 : 0; tilt.add(turn); root.add(tilt);
  const mixer = new THREE.AnimationMixer(inner); if (gltf.animations[0]) { const a = mixer.clipAction(gltf.animations[0]); a.play(); a.time = Math.random() * 2; }
  return { root, tilt, mixer, mat, yaw: 0 };
}
const face = (a, vx, vy, vz, dt, rate = 4) => {
  const want = Math.atan2(-vz, vx); let d = ((want - a.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI; a.yaw += d * Math.min(1, dt * rate);
  a.root.rotation.y = a.yaw; a.tilt.rotation.z += (clamp(Math.atan2(vy, Math.hypot(vx, vz)), -.7, .7) - a.tilt.rotation.z) * Math.min(1, dt * rate);
};

export default class DeepGlow {
  static title = 'Deep Glow'; static cinematic = true; static hud = null; static rippleColor = null; static bgColor3D = '#020a18';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .75, radius: .7, threshold: .6 });
    this.hands = new SmoothHands(this.motion); this.light = 0; this.time = 0; this.phase = 'stir'; this.phaseT = 0; this.ready = false; this.hint = 1; this.fadeIn = 0; this.school = []; this.guests = []; this.jellies = []; this.calls = 0;
    this.sound = new Soundscape(this.audio, { bar: 8, chords: [[38, 57, 62, 65, 69], [34, 53, 58, 62, 69], [41, 57, 60, 65, 72], [36, 55, 60, 64, 67]], scale: [57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81] });
    this.load().catch(e => { console.error('Deep Glow could not load', e); this.failed = true; });
  }
  async load() {
    const [painting, whale, manta, dolphin, ...fish] = await Promise.all([loadArtTexture('deep'), ...['whale', 'manta', 'dolphin', 'fish1', 'fish2', 'fish3'].map(loadModel)]);
    if (!this.cinema) return; // left before loading finished
    const { scene } = this.cinema;
    scene.add(new THREE.HemisphereLight(0x3f8fd0, 0x02060f, 1.2)); this.moon = new THREE.DirectionalLight(0x9fdcff, 1.6); this.moon.position.set(1, 8, 5); scene.add(this.moon);
    this.back = backdrop(this.cinema, -9, `uniform sampler2D map;uniform float light,gold;void main(){vec2 u=cover();u+=vec2(sin(u.y*9.+time*.5),cos(u.x*7.+time*.4))*.0022;vec3 c=texture2D(map,u).rgb;
      float ray=pow(max(0.,sin(u.x*23.+sin(time*.13)*2.+(1.-u.y)*2.)*.5+.5),3.)*smoothstep(.25,1.,u.y)*smoothstep(.5,.1,abs(u.x-.5));
      c*=.42+light*.75;c+=vec3(.05,.22,.3)*ray*(.12+light*.4);c+=c*gold*vec3(.9,.8,.5);gl_FragColor=vec4(c,1.);}`, { map: { value: painting }, light: { value: 0 }, gold: { value: 0 } });
    this.fluid = new Fluid(this.cinema.renderer, this.cinema.camera.aspect);
    // Dissolved light plus individual plankton that only show where the water glows.
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dye: { value: null }, vel: { value: null }, time: { value: 0 }, aspect: { value: 1 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D dye,vel;uniform float time,aspect;varying vec2 vUv;vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
        float plankton(vec2 u,float n,float keep){vec2 v=texture2D(vel,vUv).xy;vec2 q=(u*vec2(aspect,1.)-v*.02+vec2(sin(time*.21+u.y*5.),time*.16)*.02)*n,c=floor(q);float o=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=c+vec2(x,y),r=h2(k),r2=h2(k+31.7);if(r2.x>keep)continue;vec2 p=k+.5+.48*sin(time*(.4+r)+6.28*r.yx);float s=mix(.05,.2,r2.y*r2.y);o+=smoothstep(s,0.,length(q-p))*(.3+.7*pow(.5+.5*sin(time*(1.+3.*r.x)+r.y*40.),3.));}return o;}
        void main(){vec3 d=max(vec3(0.),texture2D(dye,vUv).rgb);float m=max(d.r,max(d.g,d.b));vec2 e=vec2(.0035/aspect,.0035);vec2 g=vec2(dot(texture2D(dye,vUv+vec2(e.x,0.)).rgb-texture2D(dye,vUv-vec2(e.x,0.)).rgb,vec3(.33)),dot(texture2D(dye,vUv+vec2(0.,e.y)).rgb-texture2D(dye,vUv-vec2(0.,e.y)).rgb,vec3(.33)));
        float edge=clamp(length(g)*5.,0.,1.2),body=m/(1.+m*1.5);vec3 hue=d/(m+.0001);float on=smoothstep(.012,.45,m);
        vec3 c=hue*(body*.3+edge*.55)+mix(hue,vec3(1.),.35)*on*(plankton(vUv,52.,.75)*1.9+plankton(vUv+3.7,104.,.8)*1.1);c+=vec3(.05,.14,.18)*plankton(vUv+1.3,15.,.4);gl_FragColor=vec4(c,1.);}`,
    })); this.water.renderOrder = 5; this.water.frustumCulled = false; scene.add(this.water);
    for (let i = 0; i < 30; i++) {
      const a = actor(fish[i % 3], rand(.5, .85), HUES[[0, 1, 4][i % 3]], { body: .55, spots: .35, density: 9, rim: 1.5, belly: .16 });
      Object.assign(a, { p: new THREE.Vector3(rand(-9, 9), rand(-4, 1), rand(-3, .5)), v: new THREE.Vector3(rand(-1, 1), 0, 0), seed: rand(0, 9) }); a.root.scale.setScalar(.001); scene.add(a.root); this.school.push(a);
    }
    for (const [g, len, hue, at, y, z, sp] of [[manta, 4.6, 2, .42, .8, -2.5, 1.1], [manta, 3.2, 0, .5, -1.6, -4, -1.3], [dolphin, 3, 1, .7, .2, -1.2, 2.5], [dolphin, 2.5, 1, .74, -1.4, -2, 2.4]]) {
      const a = actor(g, len, HUES[hue], { body: .3, density: 15, belly: .1 }); Object.assign(a, { at, baseY: y, z, speed: sp, x: -Math.sign(sp) * 16, t: rand(0, 9) }); a.root.visible = false; scene.add(a.root); this.guests.push(a);
    }
    this.whale = actor(whale, 13, [.16, .75, 1], { body: .42, rim: .7, spots: 1.5, density: 30, belly: .13 }); this.whale.root.visible = false; scene.add(this.whale.root);
    for (let i = 0; i < 8; i++) this.jellies.push(this.jelly(i));
    this.resize(); this.ready = true;
  }
  jelly(i) {
    const g = new THREE.Group(), color = new THREE.Color(...HUES[[2, 3, 0, 1][i % 4]]), u = { time: { value: rand(0, 20) }, lit: { value: 0 }, show: { value: 0 }, color: { value: color } };
    const common = { uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }, pts = []; for (let k = 0; k <= 18; k++) { const a = k / 18 * 1.75; pts.push(new THREE.Vector2(Math.sin(a) * .5 + .0001, Math.cos(a) * .46)); }
    const beat = 'float b=sin(time*2.1);';
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), new THREE.ShaderMaterial({ ...common, vertexShader: `uniform float time;varying vec3 n,v;varying float k;void main(){${beat}k=uv.y;vec3 p=position;p.xz*=1.+b*.13*uv.y;p.y*=1.-b*.1;p.x+=0.;vec4 w=modelViewMatrix*vec4(p,1.);n=normalize(normalMatrix*normal);v=normalize(-w.xyz);gl_Position=projectionMatrix*w;}`, fragmentShader: 'uniform vec3 color;uniform float lit,show;varying vec3 n,v;varying float k;void main(){float r=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),1.7);float rib=.5+.5*cos(atan(n.x,n.z)*12.);gl_FragColor=vec4((color*(r*.9+.07+rib*.1*k+smoothstep(.9,1.,k)*.5)+vec3(1.,.95,.8)*smoothstep(.5,0.,k)*.12)*(.55+lit*2.2)*show,1.);}' })));
    const pos = [], at = [], idx = []; for (let s = 0; s < 11; s++) { const a = s / 11 * TAU, L = s % 3 ? 1.5 : 2.2, r = s % 3 ? .4 : .18; for (let k = 0; k <= 16; k++) for (const e of [-1, 1]) { pos.push(Math.cos(a) * r, -k / 16 * L + .05, Math.sin(a) * r); at.push(k / 16, e, a); if (k < 16 && e < 0) { const q = pos.length / 3 - 1; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('d', new THREE.Float32BufferAttribute(at, 3)); tg.setIndex(idx);
    g.add(new THREE.Mesh(tg, new THREE.ShaderMaterial({ ...common, vertexShader: 'attribute vec3 d;uniform float time;varying vec3 q;void main(){q=d;vec3 p=position;float a=d.x;p.x+=sin(time*1.3-a*5.+d.z*2.)*a*.22+d.y*.028*(1.15-a);p.z+=cos(time*1.1-a*4.+d.z)*a*.18;p.y*=1.+sin(time*2.1-1.)*.06;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform vec3 color;uniform float lit,show;varying vec3 q;void main(){gl_FragColor=vec4(color*(1.-q.x)*(.3+lit*1.4)*show*(.6+.4*sin(q.x*40.)),1.);}' })));
    g.traverse(o => { o.renderOrder = 3; o.frustumCulled = false; }); this.cinema.scene.add(g);
    return { g, u, i, bx: (i + .5) / 8 - .5, by: rand(-3, 1), x: 0, y: -8, push: new THREE.Vector2(), cool: 0, scale: rand(.8, 1.35) };
  }
  resize() {
    if (!this.cinema) return; this.cinema.resize(); if (!this.back) return; this.back.userData.fit();
    const z = .6, k = (DIST - z) / DIST; this.water.position.z = z; this.water.scale.set(this.cinema.width * k, VIEW_H * k, 1); this.water.material.uniforms.aspect.value = this.cinema.camera.aspect;
    if (this.fluid && Math.abs(this.fluid.aspect - this.cinema.camera.aspect) > .01) { this.fluid.destroy(); this.fluid = new Fluid(this.cinema.renderer, this.cinema.camera.aspect); }
  }
  enter(phase) { this.phase = phase; this.phaseT = 0; if (phase === 'whale') { this.calls = 0; this.sound.swell([62, 65, 69, 74, 77, 81], .22); } }
  update(dt) {
    if (!this.ready) return;
    if (!this.started) { this.started = true; this.sound.start(); }
    this.time += dt; this.phaseT += dt; this.fadeIn = Math.min(1, this.fadeIn + dt * .8); this.dt = dt;
    const hands = this.hands.update(dt), W = this.cinema.width, whaleOn = this.phase === 'whale';
    this.hint = clamp(this.hint + dt * (hands.length || this.light > .05 ? -1.2 : .4), 0, 1);
    let gain = 0;
    for (const h of hands) {
      const speed = Math.min(2.5, Math.hypot(h.vx * this.fluid.aspect, h.vy)), mixH = .5 + .5 * Math.sin(this.time * .55 + h.id), hue = HUES[h.id % 5].map((v, i) => v * (1 - mixH) + HUES[(h.id + 1) % 5][i] * mixH), k = (.16 + speed * 2.1) * dt * 6 * h.level, gold = whaleOn ? .5 : 0;
      this.fluid.splat(h.x, 1 - h.y, h.vx * this.fluid.aspect * dt * 9, -h.vy * dt * 9, [hue[0] * k * (1 - gold) + k * gold, hue[1] * k * (1 - gold) + k * .7 * gold, hue[2] * k * (1 - gold) + k * .3 * gold], .026 + speed * .008);
      gain += .003 + speed * .02; h.travel = (h.travel || 0) + speed * dt; if (h.travel > .3) { h.travel = 0; this.sound.note(h.x, Math.min(1, speed)); }
    }
    if (this.phase === 'stir') { this.light = clamp(this.light + (hands.length ? Math.min(gain, .036) : -.004) * dt, 0, 1); if (this.light >= 1) this.enter('whale'); }
    else if (whaleOn && this.phaseT > WHALE_SECONDS) this.enter('rest');
    else if (this.phase === 'rest') { this.light = Math.max(.12, this.light - dt * .12); if (this.light <= .12) this.enter('stir'); }
    this.sound.update(this.light);
    this.swim(dt, hands, W); this.fluid.step(dt);
    const gold = whaleOn ? smooth(this.phaseT, 1, 7) * (1 - smooth(this.phaseT, WHALE_SECONDS - 5, WHALE_SECONDS)) : 0, b = this.back.material.uniforms; b.time.value = this.time; b.light.value = this.light; b.gold.value = gold * .7;
    this.moon.intensity = 1.4 + this.light * 1.6 + gold * 2;
  }
  swim(dt, hands, W) {
    const tmp = new THREE.Vector3(), floor = -4.4, top = (.5 - REACH) * VIEW_H, shown = 8 + Math.floor(this.light * 22), wp = hands.map(h => this.cinema.toWorld(h.x, h.y));
    this.school.forEach((a, i) => {
      const show = i < shown ? 1 : .001, s = a.root.scale.x; a.root.scale.setScalar(s + (show - s) * Math.min(1, dt * 1.5)); a.root.visible = s > .02;
      const f = tmp.set(0, 0, 0); let best = null, bd = 6; for (const p of wp) { const d = Math.hypot(p.x - a.p.x, p.y - a.p.y); if (d < bd) { bd = d; best = p; } }
      if (best) { const ang = this.time * 1.1 + a.seed * 2, r = 1.1 + (i % 4) * .32; f.x += (best.x + Math.cos(ang) * r - a.p.x) * 2.6; f.y += (best.y + Math.sin(ang) * r * .7 - a.p.y) * 2.6; f.z += (Math.sin(ang) * .9 - .4 - a.p.z) * 1.4; }
      else { const q = this.time * .16 + (i % 3) * 2.1; f.x += (Math.sin(q) * W * .42 - a.p.x) * .5 + Math.sin(this.time + a.seed) * .7; f.y += (Math.sin(q * 1.7) * 1.6 - 1.4 - a.p.y) * .6 + Math.cos(this.time * .9 + a.seed) * .5; f.z += (Math.cos(q) * 1.6 - 1.6 - a.p.z) * .5; }
      for (const o of this.school) { if (o === a) continue; const dx = a.p.x - o.p.x, dy = a.p.y - o.p.y, dz = a.p.z - o.p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < .7) { const k = 1.6 / (d2 + .1); f.x += dx * k; f.y += dy * k; f.z += dz * k * .6; } }
      a.v.addScaledVector(f, dt).multiplyScalar(1 - dt * .9); const sp = a.v.length(), max = best ? 4.2 : 2.2; if (sp > max) a.v.multiplyScalar(max / sp); a.p.addScaledVector(a.v, dt);
      a.p.y = clamp(a.p.y, floor, top); a.p.z = clamp(a.p.z, -4.5, .4); a.root.position.copy(a.p); face(a, a.v.x, a.v.y, a.v.z * .6, dt, 6); a.mixer.update(dt * (.7 + sp * .5)); a.mat.userData.glow.value = .5 + this.light * .5 + (best ? .5 : 0);
    });
    for (const a of this.guests) {
      if (this.phase === 'whale' && a.root.visible === false) continue;
      if (this.light < a.at && !a.root.visible) continue; a.root.visible = true; a.t += dt; a.x += a.speed * dt; const edge = W * (DIST - a.z) / DIST / 2 + 4;
      if (Math.abs(a.x) > edge && a.x * a.speed > 0) { a.x = -Math.sign(a.speed) * edge; if (this.light < a.at) a.root.visible = false; }
      const y = a.baseY + Math.sin(a.t * .45) * 1.1, vy = Math.cos(a.t * .45) * .5; a.root.position.set(a.x, y, a.z); face(a, a.speed, vy, 0, dt); a.mixer.update(dt);
      let near = 0; for (const p of wp) near = Math.max(near, smooth(3.4 - Math.hypot(p.x - a.x, p.y - y), 0, 2)); a.mat.userData.glow.value += (.55 + near * 1.5 - a.mat.userData.glow.value) * dt * 4;
    }
    const jellyShow = smooth(this.light, .14, .3);
    for (const j of this.jellies) {
      j.u.time.value += dt; j.cool -= dt; j.u.show.value += (jellyShow - j.u.show.value) * dt; j.g.visible = j.u.show.value > .01; j.u.lit.value *= Math.exp(-dt * .7);
      const x = j.bx * W * .9 + Math.sin(this.time * .12 + j.i) * .9, y = j.by + Math.sin(this.time * .23 + j.i * 1.7) * .9; j.push.multiplyScalar(Math.exp(-dt * .6)); j.x += (x + j.push.x - j.x) * dt * 1.5; j.y += (Math.min(y + j.push.y, top - .3) - j.y) * dt * 1.5; j.g.position.set(j.x, j.y, -.6 - (j.i % 3) * .7); j.g.rotation.z = Math.sin(this.time * .3 + j.i) * .16; j.g.scale.setScalar(j.scale);
      if (j.cool <= 0 && j.u.show.value > .4) for (let n = 0; n < wp.length; n++) if (Math.hypot(wp[n].x - j.x, wp[n].y - j.y) < .95 * j.scale) {
        j.u.lit.value = 1; j.cool = .9; j.push.set((j.x - wp[n].x) * 1.6, .9); this.sound.note(j.i / 8, 1, 'sine'); const c = j.u.color.value; this.fluid.splat(j.x / W + .5, j.y / VIEW_H + .5, 0, .6, [c.r * .9, c.g * .9, c.b * .9], .075); this.light = this.phase === 'stir' ? Math.min(1, this.light + .004) : this.light; break;
      }
    }
    const w = this.whale; w.root.visible = this.phase === 'whale'; if (!w.root.visible) return;
    const k = this.phaseT / WHALE_SECONDS, x = THREE.MathUtils.lerp(W / 2 + 10, -W / 2 - 10, k), y = -.5 + Math.sin(k * 9) * .7, near = wp.reduce((m, p) => Math.max(m, smooth(5 - Math.hypot((p.x - x) * .6, p.y - y), 0, 3)), 0);
    w.root.position.set(x, y, -2.6); if (this.phaseT < .1) w.yaw = Math.PI; face(w, -2, Math.cos(k * 9) * .22, Math.sin(k * Math.PI) * .25, dt, 1.5); w.mixer.update(dt * .6); w.mat.userData.glow.value += (.75 + near * .9 - w.mat.userData.glow.value) * dt * 2.5;
    for (let i = 0; i < 3; i++) this.fluid.splat((x + rand(-4, 6)) / W + .5, (y + rand(-1.5, 1.5)) / VIEW_H + .5, -.05, rand(-.03, .03), [.008, .016, .015].map(v => v * (1 + near)), .035);
    for (const [at, f, to] of [[.06, 92, 168], [.24, 150, 98], [.42, 110, 208], [.6, 196, 120], [.8, 104, 82]]) if (k > at && this.calls < at) { this.calls = at; this.sound.call(f, to, 3.4, .3); }
  }
  render3D() {
    if (!this.cinema) return; const g = this.cinema.grade.uniforms; g.fade.value = this.ready ? smooth(this.fadeIn, 0, 1) : 0;
    if (this.ready) { const u = this.water.material.uniforms; u.dye.value = this.fluid.texture; u.vel.value = this.fluid.velocity; u.time.value = this.time; }
    this.cinema.render(this.dt || .016);
  }
  render(ctx) {
    const { w, h } = this.viewport; if (!this.ready) { drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : 'The sea is waking up…', .8); return; }
    drawHint(ctx, w, h, 'Wave your hands to wake the sea', this.hint * this.fadeIn);
    const a = (1 - this.hint) * (this.phase === 'stir' ? 1 : this.phase === 'whale' ? Math.max(0, 1 - this.phaseT / 3) : 0); if (a < .01) return;
    const bw = Math.min(w * .3, h * .5), bh = bw * .34, ox = (w - bw) / 2, oy = h * .06, lit = this.light * STARS.length, at = i => [ox + STARS[i][0] * bw, oy + STARS[i][1] * bh];
    ctx.save(); ctx.lineWidth = Math.max(1, h * .002); for (let i = 0; i < STARS.length; i++) { const q = at(i), r = at((i + 1) % STARS.length); ctx.strokeStyle = `rgba(150,225,255,${a * (i + 1 < lit ? .5 : .1)})`; ctx.beginPath(); ctx.moveTo(...q); ctx.lineTo(...r); ctx.stroke(); }
    ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < STARS.length; i++) { const [x, y] = at(i), on = clamp(lit - i, 0, 1), r = h * (.005 + on * .016); const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(235,252,255,${a * (.3 + on * .7)})`); g.addColorStop(.3, `rgba(120,220,255,${a * on * .5})`); g.addColorStop(1, 'rgba(60,160,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  destroy() { this.sound.stop(); this.fluid?.destroy(); this.cinema?.destroy(); this.cinema = null; this.ready = false; }
}
