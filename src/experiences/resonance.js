// The Quiet Bird: a crystal cavern that is one big instrument. Whatever hands touch
// becomes part of a song, every note feeds a small bird in the middle, and when it has
// heard enough it grows as wide as the wall and sings their own tune back to them.
import * as THREE from 'three';
import { Cinema, SmoothHands, drawHint, loadArtTexture } from '../cinema/cinema.js';
import { CRYSTALS, HOLD, NEST, POOL, Piece, SECTIONS, SONGS, THREADS, barSeconds, touching } from './resonanceScore.js';
import { Band, loadBank } from './resonanceBand.js';
import { Cave, EYE, HANDS, onWater, placeAt, sharedLight } from './resonanceCave.js';
import { Bird } from './resonanceBird.js';

const clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
const WAKE = { egg: .1, chick: .42, bloom: .62, choir: .82, hush: .2, finale: 1, coda: .5 };
let visits = 0; // each visit opens with another song

export default class QuietBird {
  static title = 'The Quiet Bird'; static cinematic = true; static art = 'resonance-card'; static category = 'Music';
  static description = 'Play a crystal cave and teach a little bird to sing'; static hud = null; static rippleColor = null; static bgColor3D = '#12070f';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .55, radius: .62, threshold: .8 }); this.cinema.camera.position.copy(EYE);
    this.hands = new SmoothHands(this.motion); this.shared = sharedLight(); this.ready = false; this.fadeIn = 0; this.hint = 1; this.clock = 0; this.queue = []; this.open = 0; this.beat = 0; this.played = 0; this.tmp = new THREE.Vector3(); this.piece = new Piece({ song: visits++, now: .3 }); this.sectionAt = 0; this.section = 'egg'; this.light = this.piece.song.light;
    this.load().catch(e => { console.error('The Quiet Bird could not load', e); this.failed = true; });
  }
  async load() {
    this.audio?.ensure?.(); const ctx = this.audio?.ctx, sounds = ctx ? loadBank(ctx.sampleRate).catch(e => console.warn('The Quiet Bird plays without sound', e)) : null, [a, b] = await Promise.all([loadArtTexture('resonance-cave'), loadArtTexture('resonance-dawn')]); if (!this.cinema) return;
    this.cave = new Cave(this.cinema, this.shared, a, b); this.bird = new Bird(this.cinema, this.shared); this.cave.palette(this.light); this.bird.palette(this.light); this.buildGlow(); this.ready = true;
    const bank = await sounds; if (!this.cinema || !bank) return; this.band = new Band(ctx, this.audio.master, bank); this.band.fadeIn(1.5); this.band.tempo(this.piece.stepTime);
  }
  // A soft lamp under every hand, and the one feather that comes back at the end.
  buildGlow() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(HANDS * 3), 3)); this.lamps = this.cave.add(new THREE.Points(g, this.cave.glowMaterial({ depthTest: false, uniforms: { px: { value: 700 } }, vertexShader: `uniform vec4 hands[${HANDS}];uniform float px,time;uniform vec3 cA,cB,cC;varying vec3 c;void main(){vec4 h=hands[gl_VertexID];float i=mod(float(gl_VertexID),3.);c=(i<.5?cA:i<1.5?cB:cC)*h.w;vec4 w=viewMatrix*vec4(h.xyz,1.);gl_PointSize=h.w<.01?0.:px*(1.5+.1*sin(time*3.+float(gl_VertexID)))/-w.z;gl_Position=projectionMatrix*w;}`, fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*9.)*.42+exp(-d*d*70.)*.5+smoothstep(.07,.0,abs(d-.52))*.12)*smoothstep(1.,.8,d),1.);}' })), true); this.lamps.renderOrder = 9;
    const f = new THREE.PlaneGeometry(.6, 2, 4, 14); this.feather = this.cave.add(new THREE.Mesh(f, this.cave.material({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: {}, vertexShader: 'varying vec2 q;void main(){q=uv;vec3 p=position;p.z+=p.y*p.y*.35-abs(p.x)*.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform vec3 cA,cB;uniform float time;varying vec2 q;void main(){float x=abs(q.x-.5)*2.,y=q.y,w=pow(sin(min(1.,y*.92+.04)*3.1416),.6)*step(.14,y)+.07*step(y,.2);float a=smoothstep(w,w-.12,x);vec3 c=mix(cB,cA,smoothstep(.2,.7,y));c=mix(c,vec3(1.,.93,.7),smoothstep(.65,1.,y))*(.8+.25*sin(y*110.-x*14.))*1.25+vec3(1.,.9,.7)*smoothstep(.09,.02,x);gl_FragColor=vec4(c,a);}' }))); this.feather.visible = false;
  }
  later(at, run) { this.queue.push({ at, run }); }
  // The music keeps time. Without a running audio device the picture still does.
  tickClock(dt) { const ctx = this.band?.ctx, live = ctx?.state === 'running', now = live ? ctx.currentTime : this.clock + dt; if (live && !this.live) { const shift = now - this.clock; this.piece.origin += shift; this.sectionAt += shift; for (const q of this.queue) q.at += shift; } this.live = live; this.clock = now; return now; }
  get T() { return this.clock - this.sectionAt; }
  get progressT() { return clamp(this.T / ((SECTIONS[this.section].max || 8) * barSeconds(this.piece.song)), 0, 1); }

  update(dt) {
    if (!this.ready) return; this.dt = dt; this.shared.time.value += dt; const now = this.tickClock(dt), hands = this.hands.update(dt), p = this.piece; this.fadeIn = Math.min(1, this.fadeIn + dt * .7); this.hint = clamp(this.hint + dt * (this.played > 2 || hands.length ? -1 : this.section === 'egg' ? .4 : -1), 0, 1);
    const held = this.touch(dt, now, hands); p.hold(held); for (const e of p.tick(now, hands.length)) this.hear(e);
    this.queue.sort((a, b) => a.at - b.at); while (this.queue.length && this.queue[0].at <= now) this.queue.shift().run(); this.paint(dt, now, hands, held);
  }
  // Sound goes to the band now; its picture waits for the moment it is heard.
  hear(e) {
    if (e.voice === 'section') { this.later(e.at, () => this.enter(e.id)); return; } this.band?.play(e); const { cave, bird } = this;
    if (e.voice === 'bird') this.later(e.at, () => { bird.say(e.dur * .95, this.shared.time.value, clamp((e.m - 74) / 20, 0, 1)); if (e.i != null) bird.heard(e.i); });
    else if (e.memory) this.later(e.at, () => { cave.ring(e.i, 1); if (this.section === 'hush') this.send(e.i, 1.5); bird.heard(e.i); });
    else if (e.voice === 'lead') this.later(e.at, () => { const i = clamp(Math.round((e.m - 70) / 1.7), 0, 9); cave.ring(i, .9); bird.heard(i); bird.say(e.dur * .8, this.shared.time.value, i / 9); });
    else if (e.voice === 'pluck' || e.voice === 'harp') this.later(e.at, () => { const t = cave.threads[(e.m * 7) % THREADS.length]; t.glow = Math.max(t.glow, e.v * .8); if (this.section === 'finale') bird.heard(e.m % 10); });
    else if (e.voice === 'drip') this.later(e.at, () => { const x = (e.pan || 0) * 6 + Math.random() - .5, z = -1 + Math.random() * 3; cave.ripple(x, z, .55); cave.spark(x, .1, z, 0, 1.2, 0, 1, .5, 1.5); });
    else if (e.voice === 'kick') this.later(e.at, () => cave.ripple(0, -.6, .22 * e.v)); else if (e.voice === 'timp' || e.voice === 'cymbal') this.later(e.at, () => cave.ripple(0, -.4, e.v));
    else if (e.voice === 'choir' && e.i != null && e.fresh) this.later(e.at, () => cave.ring(e.i, .8));
  }
  send(i, life = 1.2) { const from = this.cave.state[i]?.tip || this.tmp.set(0, 3, 0); this.cave.feather(from, this.bird.point(new THREE.Vector3()), i, 0, life); }
  enter(id) {
    const { cave, bird } = this, u = this.shared; if (id === 'sleep') { this.fadeIn = 0; return; } this.section = id; this.sectionAt = this.clock; const nest = bird.home;
    if (id === 'egg') { this.light = this.piece.song.light; this.band?.tempo(this.piece.stepTime); bird.set('egg'); this.feather.visible = false; cave.burst(nest.x, nest.y + .7, nest.z + .6, 0, 26, 1.6); }
    if (id === 'chick') { bird.set('hatch'); for (let k = 0; k < 3; k++) cave.burst(nest.x, nest.y + .9, nest.z + .7, k, 22, 2.6); cave.ripple(0, -.4, 1.2); cave.ripple(0, -.2, .8); }
    if (id === 'bloom' || id === 'choir') { for (const c of cave.state) this.later(this.clock + c.i * .05, () => cave.ring(c.i, .8)); bird.joy = 1.4; cave.burst(nest.x, nest.y + 1.2, nest.z + .7, 1, 26, 2); }
    if (id === 'finale') { bird.set('grown'); cave.ripple(0, -.2, 1.5); for (const c of cave.state) this.later(this.clock + Math.abs(c.x - .5) * 1.4, () => cave.ring(c.i, 1)); for (let k = 0; k < 90; k++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 5; cave.spark(nest.x, nest.y + 2, nest.z + 1, Math.cos(a) * s, Math.sin(a) * s * .8 + 1, Math.random() * 2, k, 2 + Math.random() * 2, .05); } }
    if (id === 'hush') for (const h of cave.state) h.charge = 0; u.beat.value = 0;
  }

  // ---- hands
  strike(now, h, kind, i, x, y) {
    const e = this.piece.strike(now, kind, i); if (!e) return; e.pan = h.x * 1.5 - .75; this.band?.play(e); this.played++; h.idle = 0; const { cave, bird } = this;
    if (kind === 'bell') { cave.touch(i); this.later(e.at, () => { cave.ring(i, 1); this.send(i); }); this.later(e.at + 1.15, () => this.arrive(i, h.x)); }
    else if (kind === 'harp') { const from = cave.threads[i].pos; this.later(e.at, () => { cave.threads[i].glow = 1; cave.feather(from, bird.point(new THREE.Vector3()), i, 0, 1.3); }); this.later(e.at + 1.2, () => this.arrive(i, h.x)); }
    else if (kind === 'pool') this.later(e.at, () => { cave.splash(x, y, i); }); else if (kind === 'bird') this.later(e.at, () => { bird.say(.2, this.shared.time.value, .9); });
  }
  arrive(i, x) { this.bird.heard(i); this.bird.nudge(x - .5, this.section === 'egg' ? .8 : .3); const u = this.bird.u.song; if (this.section !== 'egg') u.value = Math.min(1, u.value + .006 / (1 + .2 * (this.piece.crew - 1))); const n = this.bird.point(this.tmp); this.cave.burst(n.x, n.y, n.z + .3, i, 3, .8); }
  touch(dt, now, hands) {
    const A = this.cinema.camera.aspect, k = (EYE.z + 2.5 - (EYE.z - this.cinema.camera.position.z)) / (EYE.z + 2.5), held = [], { cave } = this;
    for (const h of hands) {
      const x = .5 + (h.x - .5) * k, y = .5 + (h.y - .5) * k; if (h.px == null) { h.px = x; h.py = y; h.on = new Map(); h.idle = .5; h.travel = 0; h.pool = 0; h.pet = 0; } const speed = Math.hypot(h.vx * A, h.vy), moved = Math.hypot((x - h.px) * A, y - h.py); h.idle += dt; h.pool -= dt; h.pet -= dt; h.travel += moved; h.trail = (h.trail || 0) + moved; h.still = speed < .16 ? (h.still || 0) + dt : 0;
      // Crystals: brushing rings them, staying makes them sing.
      let inside = false; for (const c of CRYSTALS) { const on = touching(c, h.px, h.py, x, y, A, h.on.has(c.i) ? 1.35 : 1), t = h.on.get(c.i); if (on) { inside = true; if (t == null) { h.on.set(c.i, 0); this.strike(now, h, 'bell', c.i); } else { h.on.set(c.i, t + dt); if (t > HOLD && touching(c, x, y, x, y, A, 1.35)) held.push(c.i); } } else if (t != null) h.on.delete(c.i); }
      for (const t of THREADS) if ((h.px - t.x) * (x - t.x) <= 0 && h.px !== x && Math.min(h.py, y) < t.end + .03 && Math.max(h.py, y) > t.top - .06) { inside = true; cave.strum(t.i, (x - h.px) * 22); this.strike(now, h, 'harp', t.i); }
      if (y > POOL && h.pool <= 0 && (h.pool < -50 || h.travel > .07 || !h.wet)) { const z = Math.min(1.9, onWater(Math.max(y, POOL))), w = placeAt(x, y, z, A, this.tmp); inside = true; h.pool = .16; h.travel = 0; this.strike(now, h, 'pool', Math.min(4, Math.floor(Math.abs(x - .5) * 8)), w.x, z); } h.wet = y > POOL;
      // The bird likes to be touched. The egg rocks.
      if (h.pet <= 0 && Math.hypot((x - NEST.x) * A, y - NEST.y) < NEST.r && !inside) { h.pet = .85; inside = true; if (this.section === 'egg') { this.bird.nudge(x - .5, 1.3); this.strike(now, h, 'pool', 0, 0, .3); this.piece.barCredit += .5; } else if (['chick', 'bloom', 'choir'].includes(this.section)) { this.bird.joy = 1.1; this.bird.nudge(x - .5, .7); this.strike(now, h, 'bird', 4 + Math.floor(Math.random() * 4)); } }
      // Nothing there? The nearest crystal answers anyway, so no hand is ever ignored.
      if (!inside && h.idle > (speed > .12 ? .55 : 2.2)) { let best = CRYSTALS[0], d = 9; for (const c of CRYSTALS) { const q = Math.hypot((c.x - x) * A, (c.top + c.base) / 2 - y); if (q < d) { d = q; best = c; } } this.strike(now, h, 'bell', best.i); }
      if (h.trail > .035) { h.trail = 0; const w = placeAt(h.x, h.y, 1.4, A, this.tmp); cave.spark(w.x, w.y, w.z, -h.vx * .6, h.vy * -.4 + .2, 0, hands.indexOf(h), .9, .2); } h.px = x; h.py = y;
    } return held;
  }

  paint(dt, now, hands, held) {
    const { cave, bird, piece: p } = this, u = this.shared, A = this.cinema.camera.aspect, id = this.section, T = this.T, P = this.progressT, all = this.hands.list, px = this.viewport.h * this.cinema.quality * Math.min(1, 1440 / this.viewport.w) * 1.55; cave.palette(this.light, Math.min(1, dt * 1.2)); bird.palette(this.light, Math.min(1, dt * 1.2));
    for (let i = 0; i < HANDS; i++) { const h = all[i], v = u.hands.value[i]; if (!h) { v.w = 0; continue; } placeAt(h.x, h.y, h.y > POOL ? Math.min(1.9, onWater(h.y)) : 1.1, A, this.tmp); v.set(this.tmp.x, this.tmp.y, this.tmp.z, h.level * .75); } this.lamps.material.uniforms.px.value = px;
    // Light follows the beat as a slow swell, never a flash.
    const phase = p.beatPhase(now), target = Math.exp(-phase * 3.2) * (id === 'egg' || id === 'hush' ? .25 : 1); u.beat.value += (target - u.beat.value) * Math.min(1, dt * 14); const asleep = p.quiet > 8 && ['chick', 'bloom', 'choir'].includes(id);
    const wake = id === 'egg' ? .1 + .28 * p.progress : id === 'hush' ? .12 + .3 * smooth(P, .5, 1) : id === 'coda' ? .85 - .7 * smooth(P, .4, 1) : WAKE[id] * (asleep ? .45 : .8 + .2 * p.energy); u.wake.value += (wake - u.wake.value) * Math.min(1, dt * 1.1);
    this.open = id === 'finale' ? smooth(T, 1, 7.5) : id === 'coda' ? 1 - smooth(P, .72, 1) : Math.max(0, this.open - dt); u.dawn.value += ((this.open > .02 ? smooth(this.open, .1, 1) * .92 : 0) - u.dawn.value) * Math.min(1, dt * 2);
    let hand = null, d = 9; const b = bird.onScreen(this.cinema.camera, this.tmp), bx = b.x * .5 + .5, by = .5 - b.y * .5; for (const h of hands) { const q = Math.hypot((h.x - bx) * A, h.y - by); if (q < d) { d = q; hand = { x: h.x - bx, y: by - h.y }; } }
    if (p.singing.length && hands.length && id === 'choir') hand = { x: 0, y: .25 };
    bird.update(dt, { section: id, T, progress: id === 'egg' ? p.progress : 1, progressT: P, beat: phase, half: Math.floor(p.position(now) / 4) % 2, energy: p.energy, singing: p.singing.length, hand, asleep, flapRate: 60 / (barSeconds(p.song) * 30) * (p.song.steps === 12 ? 1 : 2), fit: clamp(A / 1.78, .62, 1.08) });
    if (bird.landed) { bird.landed = false; cave.burst(bird.home.x, bird.home.y + .1, bird.home.z + .8, 2, 12, 1.5); cave.ripple(0, 0, .6); } if (bird.shook) { bird.shook = false; cave.burst(bird.home.x + .5, bird.home.y + 1.7, bird.home.z + .6, 0, 10, 1.4); }
    if (id === 'hush') { const n = dt * (8 + 60 * P); if (Math.random() < n) { const a = u.time.value * 1.7 + Math.random() * 6.28, r = 3.4 - 1.8 * P, c = bird.point(this.tmp); cave.spark(c.x + Math.cos(a) * r, c.y + (Math.random() - .5) * 2.4, c.z + Math.sin(a) * r * .6, -Math.cos(a + .9) * r * 1.5, .4, -Math.sin(a + .9) * r * .8, Math.floor(a), 1.5, -.05); } }
    if (id === 'finale' && Math.random() < dt * 26) cave.spark((Math.random() - .5) * 13, 6.5 + Math.random(), (Math.random() - .6) * 5, (Math.random() - .5) * .8, -.9, 0, Math.floor(Math.random() * 3), 5, .04);
    // The gift that becomes the next egg.
    if (id === 'coda') { const f = smooth(P, .5, .97), m = this.feather, s = (1 - f) * 1.9; m.visible = P > .5; const sway = Math.sin(f * 17); m.position.set(bird.home.x + sway * s + (1 - f) * 1.2, THREE.MathUtils.lerp(8.2, bird.home.y + .35, f), bird.home.z + .5 + (1 - f)); m.rotation.set(-.15 - f * f * 1.1, sway * .45, Math.cos(f * 17) * .75 * (1 - f * f) + .9 + f * .5); if (m.visible && Math.random() < dt * 12) cave.spark(m.position.x, m.position.y, m.position.z, 0, -.2, 0, 0, 1.4, .05); }
    const cam = this.cinema.camera, near = id === 'hush' ? smooth(P, 0, .9) * 1.1 : 0; this.near = (this.near || 0) + (near - (this.near || 0)) * Math.min(1, dt * 1.4); cam.position.set(Math.sin(u.time.value * .21) * .05, EYE.y + Math.sin(u.time.value * .17) * .03, EYE.z - this.near); const full = this.cinema.bloom; full.strength = .5 - u.dawn.value * .24; full.threshold = .84 + u.dawn.value * .2; cave.update(dt, { open: this.open, singing: held, px });
  }
  render3D() { if (!this.cinema) return; this.cinema.grade.uniforms.fade.value = this.ready ? smooth(this.fadeIn, 0, 1) : 0; this.cinema.render(this.dt || .016); }
  render(ctx) { const { w, h } = this.viewport; drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : this.ready ? 'Touch the crystals' : 'The cave is waking up…', this.ready ? this.hint * this.fadeIn : .8); }
  resize() { if (!this.cinema) return; this.cinema.resize(); this.cave?.layout(); }
  destroy() { this.band?.stop(); this.band = null; this.cave?.destroy(); this.cinema?.destroy(); this.cinema = null; this.ready = false; this.queue = []; }
}
export { SONGS };
