// Night Match: push the ball into the left or right goal. Sun animals play to the right,
// moon animals to the left, and both help whoever is at the wall. The evening runs from
// a dusk kick-off through a power cut that both sides mend together to a snowy finish.
//   stadiumMatch  rules, no graphics      stadiumArena  the place
//   stadiumCast   animals and ball        stadiumFx     particles     stadiumSound  audio
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Cinema, SmoothHands, drawHint, loadArtTexture, loadModel, FOV } from '../cinema/cinema.js';
import { Arena, TEAM } from './stadiumArena.js';
import { Animal, Ball, Keeper } from './stadiumCast.js';
import { Fx } from './stadiumFx.js';
import { StadiumSound } from './stadiumSound.js';
import { GOAL_TIME, HALF, INTRO, Match, PARTY, dir } from './stadiumMatch.js';
import { L, R, ceilings, handAt, playCamera } from './stadiumField.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, sm = THREE.MathUtils.smoothstep, V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAST = [['fox', 'shiba'], ['husky', 'wolf']], HEIGHT = { fox: 1.42, shiba: 1.6, husky: 1.65, wolf: 1.55 };
const SHELLS = [[1, .62, .2], [.35, .65, 1], [1, .4, .55], [.45, 1, .7], [.8, .55, 1], [1, .9, .6]];

export default class Stadium {
  static title = 'Soccer'; static cinematic = true; static hud = null; static rippleColor = null; static bgColor3D = '#050a18';
  static art = 'card-stadium'; static category = 'Sport'; static description = 'Push the ball into a goal. Pass with the animals for a comet shot';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    const three = this.three.renderer; this.shadows = { on: three.shadowMap.enabled, type: three.shadowMap.type }; three.shadowMap.enabled = true; three.shadowMap.type = THREE.PCFShadowMap;
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .42, radius: .55, threshold: .92 }); this.cinema.grade.uniforms.vignette.value = .3;
    this.eye = this.cinema.camera.clone(); this.home = V(0, 0, 0); this.hands = new SmoothHands(this.motion); this.shared = { joy: { value: 0 } }; this.ready = false; this.fadeIn = 0; this.time = 0; this.dt = 0; this.shake = 0; this.cheer = [0, 0]; this.bright = 1; this.night = 0; this.snow = 0; this.hint = 0; this.trophyUp = 0; this.pos = V(-22, 15, 34); this.look = V(0, 9, -30); this.fov = 50; this.waveT = 9; this.ghost = 0; this.big = 0;
    this.sound = new StadiumSound(this.audio); this.fit(); this.match = new Match({ project: (x, y, up) => handAt(this.eye, x, y, up, this.hit ||= {}), ceiling: z => this.roof(z) }); const p = this.match.project; this.match.project = (x, y, up) => ({ ...p(x, y, up) });
    this.load().catch(e => { console.error('Soccer could not load', e); this.failed = true; });
  }
  // The play view is fixed. Hands are always measured against it, so a camera move
  // for a goal or a kick can never shift where a child's hand is.
  fit() { this.eye.fov = FOV; this.eye.aspect = this.viewport.w / this.viewport.h || 1; playCamera(this.eye, this.home); this.roof = ceilings(this.eye); this.arena?.placeBoard(this.eye, this.eye.aspect); }
  async load() {
    const [sky, props, keeper, ...animals] = await Promise.all([loadArtTexture('stadium-sky'), ...['stadium-props', 'stadium-keeper', 'stadium-fox', 'stadium-shiba', 'stadium-husky', 'stadium-wolf'].map(loadModel)]);
    if (!this.cinema) return; // left before loading finished
    const { scene, renderer } = this.cinema, pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); this.env = pm.fromScene(room, .04); room.dispose(); pm.dispose(); scene.environment = this.env.texture; scene.environmentIntensity = .22;
    this.arena = new Arena(this.cinema, { sky, props }); const u = this.arena.u; Object.assign(this.shared, { light: u.light, time: u.time }); this.arena.placeBoard(this.eye, this.eye.aspect);
    this.animals = this.match.animals.map((a, i) => { const name = CAST[a.team][a.i], x = new Animal(animals[i], { height: HEIGHT[name], team: a.team, shared: this.shared }); x.band('Neck1', { fox: .19, shiba: .24, husky: .24, wolf: .23 }[name], .062, { squash: 1.15 }); scene.add(x.root); return x; });
    this.keepers = this.match.keepers.map(k => { const x = new Keeper(keeper, { height: 1.95, team: k.team, shared: this.shared }); scene.add(x.root); return x; });
    this.ball = new Ball(scene, this.shared); this.fx = new Fx(scene, this.shared);
    const trophy = props.scene.getObjectByName('Trophy').clone(); trophy.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.envMap = this.env.texture; o.material.envMapIntensity = .4; o.castShadow = true; } }); this.trophy = new THREE.Group(); this.trophy.add(trophy); trophy.scale.setScalar(1.55); scene.add(this.trophy); this.trophy.visible = false;
    this.resize(); this.ready = true;
  }
  resize() { if (!this.cinema) return; this.cinema.resize(); this.fit(); }

  update(dt) {
    if (!this.ready) return; if (!this.started) { this.started = true; this.sound.start(); }
    const m = this.match, hands = this.hands.update(dt); this.dt = dt; this.time += dt; this.fadeIn = Math.min(1, this.fadeIn + dt * .7); m.update(dt, hands); this.listen(); const slow = dt * m.pace;
    this.mood(dt); this.move(slow, dt); this.film(dt); this.party(dt, hands);
    this.hint = clamp(this.hint + dt * (m.phase === 'ready' && !hands.length ? .7 : -1.5), 0, 1);
  }
  // Turn what happened in the match into light, sound and flying turf.
  listen() {
    const m = this.match, fx = this.fx, s = this.sound, b = m.ball, pan = (b.x || 0) / L, A = this.arena;
    for (const e of m.events.splice(0)) switch (e.type) {
      case 'kick': this.ball.kick(e.power); s.kick(e.power, pan); fx.turf(e.x, e.z, b.vx * .25, b.vz * .25, 4 + e.power * 16, this.snow); if (e.power > .45) { this.shake = Math.max(this.shake, e.power * .09); fx.burst(10, e.x, e.y + R, e.z, 5, { color: TEAM[e.team].toArray(), size: .34, life: .45, g: 2 }); } this.cheer[e.team] = Math.max(this.cheer[e.team], .25 + e.power * .5); break;
      case 'boot': this.ball.kick(e.power * .7); s.kick(e.power * .6, pan); fx.turf(e.x, e.z, b.vx * .25, b.vz * .25, 4 + e.power * 8, this.snow); if (e.kind === 'shot') this.cheer[e.team] = Math.max(this.cheer[e.team], .55); break;
      case 'wind': this.animals[m.animals.findIndex(a => a.key === e.key)]?.act(e.kind); break;
      case 'bounce': s.bounce(e.v, pan); fx.turf(e.x, e.z, b.vx * .15, b.vz * .15, Math.min(10, e.v * 1.5), this.snow); this.ball.kick(e.v * .05); break;
      case 'wall': s.wall(e.v, pan); fx.burst(Math.min(14, 3 + e.v), e.x, e.y + .35, e.z, 2 + e.v * .2, { color: [.8, .9, 1], size: .2, life: .4 }); break;
      case 'post': s.post(pan); this.shake = .1; fx.burst(20, e.x, b.y + R, e.z, 5, { color: [1, .95, .8], size: .3, life: .6 }); this.cheer = this.cheer.map(c => Math.max(c, .7)); break;
      case 'net': A.netHit(e.side, e.y, e.z, e.v); s.wall(e.v * .4, pan); break;
      case 'save': case 'parry': s.save(pan); this.ball.kick(.5); fx.burst(16, e.x, 1, e.z, 4, { color: TEAM[e.team].toArray(), size: .3, life: .6 }); this.cheer[e.team] = 1; break;
      case 'throw': s.kick(.35, pan); break;
      case 'spun': s.save(pan); fx.burst(26, e.x, 1.1, e.z, 5, { color: [1, .9, .5], size: .34, life: .9, g: 1 }); break;
      case 'pass': s.pass(e.n, e.team); fx.burst(8 + e.n * 8, e.x, R, e.z, 3 + e.n, { color: TEAM[e.team].toArray(), size: .3 + e.n * .05, life: .7, g: -1 }); this.cheer[e.team] = Math.max(this.cheer[e.team], .3 + e.n * .18); break;
      case 'comet': s.comet(pan); this.shake = .16; fx.burst(50, e.x, e.y + R, e.z, 8, { color: [1, .85, .5], size: .45, life: .8, g: 1, vx: -e.dx * 4 }); break;
      case 'pet': s.yip(e.x / L); fx.burst(9, e.x, 1.5, e.z, 1.4, { color: [1, .45, .6], size: .34, life: 1.1, g: -1.6, drag: 2 }); break;
      case 'ring': s.note(.6, 1); break;
      case 'lamp': s.lampOn(e.n); fx.burst(60, e.x, .4, e.z, 5.5, { color: [1, .85, .5], size: .45, life: 1.3, g: -1, up: 1.6 }); this.cheer = [1, 1]; break;
      case 'relit': s.horn(0, false); s.roar(3.5); fx.confetti(0, .5, 0, 0); this.waveT = 0; break;
      case 'golden': s.swell([62, 66, 69, 74, 78, 81, 86], .14); this.cheer = [1.1, 1.1]; break;
      case 'tick': s.drum(s.ctx?.currentTime || 0, .45); break;
      case 'whistle': s.whistle(e.kind); if (e.kind === 'half') s.powerDown(); if (e.kind === 'end') s.roar(4); break;
      case 'goal': { const side = dir(e.team); this.cheer = [0, 0]; this.cheer[e.team] = 1.5; this.cheer[1 - e.team] = .12; this.shake = .22; A.netHit(side, e.y, e.z, Math.max(5, e.v)); A.nets[side < 0 ? 0 : 1].uni.flash.value = 1; A.face.material.uniforms.pop.value = 1; this.big = 1; fx.confetti(side * (L - .4), 1.2, 0, -side); fx.burst(54, side * (L + .2), 1.6, e.z, 8, { color: TEAM[e.team].toArray(), size: .28, life: 1.4, g: 2.5 }); s.roar(3.8); s.horn(e.team, e.last); this.waveT = -1.2; break; }
      case 'phase': if (e.phase === 'party') { s.horn(Math.max(0, m.winner), true); s.roar(5); } if (e.phase === 'restart' || e.phase === 'ready' || e.phase === 'intro') this.ball.reset(b.x, b.y, b.z); if (e.phase === 'intro') { this.waveT = -3; this.night = 0; } break;
    }
  }
  // How bright, how loud and how cold it is right now.
  mood(dt) {
    const m = this.match, b = m.ball, A = this.arena, u = A.u, p = m.phase, dark = p === 'dark', v = Math.hypot(b.vx, b.vz), ease = k => 1 - Math.exp(-dt * k);
    const near = m.live ? sm(Math.abs(b.x), 3.5, L) * sm(v, 1, 9) : 0, toward = b.vx > 0 ? 0 : 1; this.cheer = this.cheer.map((c, t) => Math.max(c * Math.exp(-dt * (p === 'goal' || p === 'party' ? .12 : .75)), near * (t === toward ? .9 : .35), p === 'party' ? (m.winner < 0 || m.winner === t ? 1.1 : .55) : p === 'ready' ? .12 : .05));
    const stakes = p === 'play' ? (m.golden ? 1 : m.half === 2 ? .35 + .6 * (1 - m.clock / HALF) : .12 + .25 * (1 - m.clock / HALF)) : p === 'party' ? .55 : p === 'intro' ? .15 : 0; this.stakes = stakes;
    const pw = u.power.value.toArray().map((q, i) => { const on = dark ? (i < m.lit ? 1 : 0) : p === 'intro' ? sm(m.t, 2.2 + i * .75, 2.9 + i * .75) : 1; return q + (on - q) * ease(on > q ? 5 : 2.2); }); u.power.value.fromArray(pw); const sum = pw.reduce((a, c) => a + c, 0) / 4, darkMix = dark ? 1 : 0; this.darkness = mix(this.darkness || 0, darkMix, ease(2));
    this.bright = .07 + .93 * sum * Math.sqrt(sum); const phaseNight = p === 'intro' ? .15 * sm(m.t, 0, INTRO) : p === 'ready' ? .2 : m.half === 1 && !dark ? .2 + .8 * (1 - m.clock / HALF) : 1; this.night += (phaseNight - this.night) * ease(.8); this.snow += ((m.snow && p !== 'intro' ? 1 : 0) - this.snow) * ease(p === 'intro' ? 1.5 : .16);
    u.night.value = this.night; u.haze.value += ((m.live || p === 'ready' || p === 'restart' ? 1 : p === 'intro' ? .8 : .12) - u.haze.value) * ease(3); u.snow.value = this.snow; u.lamps.value += (((dark ? 1 : p === 'party' ? .75 : p === 'intro' ? .7 * (1 - sum) : .12 + this.night * .12)) - u.lamps.value) * ease(2); u.aurora.value += ((p === 'party' || m.golden ? 1 : 0) - u.aurora.value) * ease(.6); u.gold.value += ((m.golden ? .75 + .25 * Math.sin(this.time * 2.4) : 0) - u.gold.value) * ease(3); u.cheer.value.fromArray(this.cheer); u.flow.value.x = (u.flow.value.x + dt * (.12 + clamp(b.vx * .12, -1.1, 1.1) * (m.live ? 1 : 0))) % 1000;
    const L3 = this.bright; A.hemi.intensity = mix(.16, .62, L3) * mix(1.15, .85, this.night); A.hemi.color.setHSL(.6, .7, mix(.72, .78, L3)); A.key.intensity = 2.9 * L3 * mix(1, .92, this.snow); A.key.color.setRGB(1, mix(.86, .95, this.night), mix(.7, .9, this.night)); A.fill.intensity = .2 + .8 * L3; this.cinema.scene.environmentIntensity = .04 + .12 * L3;
    A.lamp.position.set(b.x, b.y + 1.3, b.z + .25); A.lamp.color.copy(this.ball.col || TEAM[0]); A.lamp.intensity = b.shown ? this.darkness * 5.5 + (b.comet > 0 ? 4 : 0) + m.chain.n * 1.4 : 0; u.ball.value.set(b.x, b.y, b.z, b.shown ? .08 + this.darkness * 1.1 + m.chain.n * .2 + (b.comet > 0 ? .8 : 0) : 0); u.glow.value.copy(this.ball.col || TEAM[0]).multiplyScalar(2);
    const g = m.ring; if (g) u.ring.value.set(g.x, g.z, g.r, sm(g.t, 0, .6)); else u.ring.value.w *= Math.exp(-dt * 5);
    this.waveT += dt; if (this.waveT > 26 && p !== 'dark') this.waveT = 0; u.wave.value = this.waveT < 0 || this.waveT > 4.5 ? -99 : mix(-21, 21, this.waveT / 4.5);
    const loud = clamp(Math.max(...this.cheer) * .75 + stakes * .15, 0, 1.1); this.sound.crowd(dt, loud, stakes, this.darkness); this.sound.update(.25 + stakes * .4); this.shared.joy.value = p === 'party' ? 1 : 0; this.big = Math.max(0, p === 'goal' ? 1 : this.big - dt * 2);
  }
  move(slow, dt) {
    const m = this.match, b = m.ball, A = this.arena, t = A.trails, live = m.live || m.phase === 'ready'; this.animals.forEach((x, i) => { const a = m.animals[i]; x.update(slow, a, m.phase, this.time); if (a.pace > .6 && m.time % .12 < dt) t.add(a.x + rand(-.25, .25), a.z + rand(-.2, .2), .5, .75); }); this.keepers.forEach((k, i) => k.update(slow, m.keepers[i], m, this.time));
    this.ball.update(slow, b, { charge: m.chain.n / 3, team: m.chain.team, camera: this.cinema.camera, snow: this.snow, dark: m.phase === 'dark', golden: m.golden, heat: this.stakes }); if (b.shown && b.y < .25) { const q = this.lastBall; if (q && Math.hypot(q.x - b.x, q.z - b.z) < 2.5) t.line(q.x, q.z, b.x, b.z, 1.25, 1); } this.lastBall = b.shown ? { x: b.x, z: b.z } : null;
    const pools = []; if (live) for (const h of this.hands.list) { const q = m.hands.get(h.id); if (!q) continue; h.mix = mix(h.mix ?? .5, clamp(.5 - q.lean * .9 + (Math.abs(q.lean) < .1 ? q.x * .04 : 0), 0, 1), Math.min(1, dt * 4)); pools.push({ x: q.x, z: q.z, level: h.level, mix: h.mix, k: 1.15 + (m.phase === 'dark' ? .5 : 0) }); if (h.sx !== undefined && q.speed > 1) t.line(h.sx, h.sz, q.x, q.z, 1, .8); if (q.speed > 7 && Math.random() < dt * 60) this.fx.spark(q.x, R, q.z, q.vx * .1, rand(.2, 1.5), q.vz * .1, { color: TEAM[h.mix > .5 ? 1 : 0].toArray(), size: .3, life: .5, g: 0 }); h.sx = q.x; h.sz = q.z; }
    // Before kick-off a ghost hand shows what to do, once to each side.
    if (m.phase === 'ready' && !this.hands.present?.length) { this.ghost = (this.ghost + dt / 2.6) % 2; const s = this.ghost < 1 ? 1 : -1, f = this.ghost % 1; pools.push({ x: s * mix(-3.4, -1.15, sm(f, .1, .55)) + s * .12 * Math.sin(this.time * 5), z: .6, level: sm(f, 0, .15) * (1 - sm(f, .75, .95)), mix: s > 0 ? 0 : 1, k: 1.8 }); }
    if (b.comet > 0 && slow > 0) for (let i = 0; i < 3; i++) this.fx.spark(b.x + rand(-.3, .3), b.y + R + rand(-.3, .3), b.z + rand(-.3, .3), -b.vx * .12 + rand(-1, 1), rand(-.5, 2), -b.vz * .12 + rand(-1, 1), { color: i ? TEAM[Math.max(0, m.chain.team)].toArray() : [1, .9, .7], size: rand(.25, .5), life: .6, g: 0 });
    if (m.chain.n >= 3 && Math.random() < dt * 40) { const a = rand(0, 6.28); this.fx.spark(b.x + Math.cos(a) * .9, b.y + R, b.z + Math.sin(a) * .9, -Math.sin(a) * 2, 1.5, Math.cos(a) * 2, { color: TEAM[m.chain.team].toArray(), size: .35, life: .5, g: 0 }); }
    this.fx.snow.material.uniforms.amount.value = this.snow; this.fx.paper.material.uniforms.rain.value += ((m.phase === 'party' ? .55 : 0) - this.fx.paper.material.uniforms.rain.value) * Math.min(1, dt); this.fx.step(slow, pools, this.viewport.h); A.update(slow * .6 + dt * .4, { light: this.bright, trailSeconds: mix(2.2, 20, this.snow) }); A.drawBoard({ score: m.score, clock: m.clock, half: HALF, golden: m.golden, phase: m.phase, lit: m.lit });
  }
  // ---- camera ------------------------------------------------------------
  film(dt) {
    const m = this.match, b = m.ball, p = m.phase, t = m.t; let pos = this.eye.position, look = this.home, fov = FOV, rate = 2.6;
    if (p === 'intro') {
      // From the mountains, over the rim, down past the players to the touchline.
      const f = sm(t, .2, INTRO - 1.2), a = V(-20, 21, 38), c = V(-9, 18, 24), q = 1 - f; pos = V(q * q * a.x + 2 * q * f * c.x, q * q * a.y + 2 * q * f * c.y + f * f * this.eye.position.y, q * q * a.z + 2 * q * f * c.z + f * f * this.eye.position.z); look = V(0, mix(13.5, 0, sm(f, 0, .8)), mix(-26, this.home.z, sm(f, .1, .9))); fov = mix(52, FOV, f); rate = 30; if (t < .1) { this.pos.copy(pos); this.look.copy(look); this.fov = fov; }
    } else if (p === 'goal' && t < GOAL_TIME - 1.1) {
      const s = dir(m.scorer); if (t < 1.75) { pos = V(s * (L - 7), 2.2, 5.9); look = V(s * (L - .6), 1.1, b.z * .5 - .4); fov = 40; rate = 4.2; } else { const k = t - 1.75; pos = V(s * (L - 9.5 + k * .5), 1.7 + k * .25, 6); look = V(s * (L - 3.6), 2.1, -2.5); fov = 42; rate = 2.2; }
    } else if (p === 'relit') { pos = V(0, 12.5, 18); look = V(0, 4, -5); fov = 46; rate = t < 2.9 ? 1.4 : 0; if (t >= 2.9) { pos = this.eye.position; look = this.home; fov = FOV; rate = 3.4; } }
    else if (p === 'whistle') { pos = V(0, 11, 14); look = V(0, 3, -2); fov = 46; rate = 1.2; }
    else if (p === 'party') { const out = sm(t, PARTY - 3, PARTY); pos = V(Math.sin(t * .2) * 3.2, 1.9 + out * 9, 6.1 + out * 8); look = V(0, 3.7 + out * 2, -6); fov = 61; rate = 1.3; }
    const k = 1 - Math.exp(-dt * rate); this.pos.lerp(pos, k); this.look.lerp(look, k); this.fov += (fov - this.fov) * k;
    // In play the view settles exactly on the one the hands are measured against.
    if ((m.live || p === 'restart' || p === 'ready') && this.pos.distanceTo(pos) < .02) { this.pos.copy(pos); this.look.copy(look); this.fov = fov; }
    this.shake *= Math.exp(-dt * 5); const c = this.cinema.camera, j = this.shake, T = this.time; c.position.set(this.pos.x + Math.sin(T * 47) * j, this.pos.y + Math.cos(T * 53) * j, this.pos.z); c.lookAt(this.look); if (Math.abs(c.fov - this.fov) > .001) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
    // The board hangs where the play view needs it and slips out of the way otherwise.
    const away = p === 'intro' ? 1 - sm(t, INTRO - 2.6, INTRO - 1) : p === 'party' || p === 'whistle' ? 1 : p === 'goal' && t < GOAL_TIME - 1.2 ? 1 : 0; this.boardAway = mix(this.boardAway ?? 1, away, 1 - Math.exp(-dt * 4)); const g = this.arena.board; g.visible = this.boardAway < .97; g.scale.setScalar(this.arena.boardScale * (1 + this.arena.face.material.uniforms.pop.value * .12)); if (!this.arena.at0) this.arena.at0 = g.position.clone(); g.position.copy(this.arena.at0).y += this.boardAway * 9;
  }
  // The cup comes up out of the centre spot and every hand on the wall sets off fireworks.
  party(dt, hands) {
    const m = this.match, on = m.phase === 'party'; this.trophyUp += ((on && m.t < PARTY - 2.5 ? 1 : 0) - this.trophyUp) * (1 - Math.exp(-dt * 1.6)); const T = this.trophy; T.visible = this.trophyUp > .01; T.position.y = mix(-3.3, .05, this.trophyUp); T.rotation.y = Math.sin(this.time * .6) * .6; T.position.z = .7; if (!on) return;
    const shoot = (x, y) => { const px = (x - .5) * 46, py = clamp(mix(27, 15, y), 15, 27); this.fx.shell(px, py, -27 + rand(-3, 3), SHELLS[Math.floor(Math.random() * SHELLS.length)]); this.sound.rocket(x * 2 - 1); };
    for (const h of hands) { h.fire = (h.fire ?? .1) - dt * (1 + Math.min(1.5, Math.hypot(h.vx, h.vy) * 2)); if (h.fire <= 0) { h.fire = .95; shoot(h.x, h.y); } } this.auto = (this.auto ?? .6) - dt; if (this.auto <= 0 && m.t < PARTY - 3) { this.auto = hands.length ? 2.6 : 1.25; shoot(rand(.12, .88), rand(.1, .9)); }
  }
  render3D() { if (!this.cinema) return; this.cinema.grade.uniforms.fade.value = this.ready ? sm(this.fadeIn, 0, 1) * (this.match.phase === 'party' ? 1 - sm(this.match.t, PARTY - .8, PARTY) : this.match.phase === 'intro' ? sm(this.match.t, 0, .8) : 1) : 0; this.cinema.render(this.dt || .016); }
  render(ctx) {
    const { w, h } = this.viewport; if (!this.ready) { drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : 'The teams are warming up…', .8); return; }
    const m = this.match, p = m.phase, show = p === 'goal' ? sm(m.t, 1.5, 1.9) * (1 - sm(m.t, GOAL_TIME - 1.2, GOAL_TIME - .8)) : p === 'party' ? sm(m.t, 1.2, 2) * (1 - sm(m.t, PARTY - 3, PARTY - 2)) : 0; if (show > .01) this.drawScore(ctx, w, h, show, p === 'goal' ? m.scorer : m.winner, p === 'goal' ? m.t - 1.9 : 9);
    if (this.hint > .01) { ctx.save(); ctx.globalAlpha = this.hint; ctx.textAlign = 'center'; ctx.font = `700 ${Math.max(18, h * .034)}px system-ui`; ctx.shadowColor = '#02102a'; ctx.shadowBlur = h * .02; ctx.fillStyle = '#eef6ff'; ctx.fillText('Push the ball into a goal to kick off', w / 2, h * .955, w * .9); ctx.restore(); }
  }
  // Huge numbers for the back of the room. The side that scored swells.
  drawScore(ctx, w, h, a, who, t) {
    const size = Math.min(h * .27, w * .2), y = h * .17; ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const s of [0, 1]) { const k = s === who ? 1 + .28 * Math.exp(-Math.max(0, t) * 2.6) * Math.cos(Math.max(0, t) * 11) : .8, x = w / 2 + (s ? 1 : -1) * size * .62; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.font = `900 ${size}px system-ui`; ctx.lineWidth = size * .09; ctx.strokeStyle = '#040a1ccc'; ctx.strokeText(String(this.match.score[s]), 0, 0); ctx.fillStyle = s ? '#6bb6ff' : '#ffb530'; ctx.fillText(String(this.match.score[s]), 0, 0); ctx.restore(); }
    ctx.fillStyle = '#eef6ff'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(w / 2, y + d * size * .13, size * .05, 0, 7); ctx.fill(); } ctx.restore();
  }
  destroy() {
    this.sound.stop(); this.arena?.destroy(); this.env?.dispose(); if (this.cinema) { this.cinema.scene.environment = null; const r = this.cinema.renderer; this.cinema.destroy(); r.shadowMap.enabled = this.shadows.on; r.shadowMap.type = this.shadows.type; } this.cinema = this.arena = this.env = null; this.ready = false;
  }
}
