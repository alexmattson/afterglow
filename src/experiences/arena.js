// Don't Drop the Dragon: two sides of the wall keep an egg in the air until it hatches,
// grows, and its mother comes for it. Crossings build one bridge for both sides; a drop
// lights a lantern for the other.
//   arenaMatch  rules, no graphics     arenaWorld  sky, ledges, lanterns, bridge
//   arenaCast   dragons and guardians  arenaFx     light and sparks     arenaSound  audio
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Cinema, SmoothHands, DIST, drawHint, loadArtTexture, loadModel } from '../cinema/cinema.js';
import { Dragon, Guardian, Mother } from './arenaCast.js';
import { Fx } from './arenaFx.js';
import { CEIL, FINALE, FLOOR, HAND, INTRO, Match, R, sign } from './arenaMatch.js';
import { ArenaSound } from './arenaSound.js';
import { GOLD, TEAM, World } from './arenaWorld.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, sm = THREE.MathUtils.smoothstep, WARM = [1, .62, .25], VIS = TEAM.map(c => c.toArray()), ease = (dt, k) => 1 - Math.exp(-dt * k);
const FAR = -13;

export default class Arena {
  static title = "Don't Drop the Dragon"; static cinematic = true; static hud = null; static rippleColor = null; static bgColor3D = '#0b0a1c';
  static art = 'arena-card'; static category = 'Arena sport'; static description = 'Two sides keep an egg in the air until it hatches. Will its mother come?';
  constructor(deps) { Object.assign(this, deps); }
  init() {
    this.cinema = new Cinema(this.three, this.viewport, { motion: this.motion, bloom: .5, radius: .58, threshold: .95 }); this.cinema.grade.uniforms.vignette.value = .3; this.hands = new SmoothHands(this.motion); this.sound = new ArenaSound(this.audio); this.match = new Match({ width: () => this.cinema.width });
    this.ready = false; this.fadeIn = 0; this.time = 0; this.dt = 0; this.hint = 0; this.fliers = []; this.lamps = [0, 0]; this.stones = []; this.tint = GOLD.clone(); this.side = [.3, .3]; this.flash = 0; this.ghost = 0; this.once = new Set(); this.star = 0; this.baby = { x: 0, y: 0, z: 0 }; this.visit = 0;
    this.load().catch(e => { console.error("Don't Drop the Dragon could not load", e); this.failed = true; });
  }
  async load() {
    const [dusk, night, dawn, ledges, egg, baby, mother, yeti, mush] = await Promise.all([...['arena-dusk', 'arena-night', 'arena-dawn'].map(loadArtTexture), ...['arena-ledges', 'arena-egg', 'arena-baby', 'arena-mother', 'arena-yeti', 'arena-mush'].map(loadModel)]);
    if (!this.cinema) return; // left before loading finished
    const { scene, renderer } = this.cinema, pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(); this.env = pm.fromScene(room, .04); room.dispose(); pm.dispose(); scene.environment = this.env.texture; scene.environmentIntensity = .16;
    this.world = new World(this.cinema, { dusk, night, dawn, ledges }); const time = this.world.u.time; this.dragon = new Dragon(scene, { egg, baby }, time); this.mother = new Mother(scene, mother, time); this.guards = [yeti, mush].map((g, i) => new Guardian(scene, g, i, time)); this.fx = new Fx(scene, time); this.resize(); this.ready = true;
  }
  resize() { if (!this.cinema) return; this.cinema.resize(); this.world?.fit(); }

  update(dt) {
    if (!this.ready) return; if (!this.started) { this.started = true; this.sound.start(); }
    const m = this.match, hands = this.hands.update(dt); this.dt = dt; this.time += dt; this.fadeIn = Math.min(1, this.fadeIn + dt * .7); m.update(dt, hands); this.listen(); const b = m.ball, p = m.phase;
    this.side = this.side.map((v, s) => { const on = p === 'play' && b.owner === s ? .75 : p === 'bloom' || p === 'finale' || m.guards[s].joy > 0 ? .9 : .3; return v + (on - v) * ease(dt, 4); }); this.flash *= Math.exp(-dt * 1.2);
    const act = m.act, stage = m.stones.length / m.need, night = p === 'intro' ? 0 : act === 0 ? stage * .35 : act === 1 ? .45 + stage * .3 : act === 2 ? .85 + stage * .15 : 1, dawn = p === 'finale' ? sm(m.t, 5, 13) : 0;
    this.world.update(dt, { lamps: this.lamps, stones: this.stones, need: m.need }, { night, dawn, rate: p === 'intro' && m.t < .5 ? 60 : p === 'finale' ? .9 : .6, side: this.side, flash: this.flash, ribbon: p === 'bloom' || (p === 'finale' && m.t < 9), stones: p === 'intro' || p === 'ready' ? 0 : p === 'finale' ? 1 - sm(m.t, 6, 9) : 1, release: p === 'finale' ? Math.max(0, m.t - 15) : 0 });
    this.light(dt); this.deliver(dt); this.play(dt); this.film(dt); this.sound.update(clamp(.15 + m.heat + (p === 'finale' ? .5 : 0), 0, 1)); this.sound.pulse(dt, p === 'play' ? m.heat * 2 : p === 'finale' && m.t > 15 && m.t < 33 ? .8 : 0, Math.hypot(b.vx, b.vy)); this.fx.step(dt, this.viewport.h); this.hint = clamp(this.hint + dt * (p === 'ready' && !hands.length ? .8 : -1.6), 0, 1);
  }
  // ---- what happened, turned into light and sound --------------------------
  listen() {
    const m = this.match, fx = this.fx, s = this.sound, b = m.ball, H = this.cinema.width / 2;
    for (const e of m.events.splice(0)) { const pan = clamp((e.x ?? b.x) / H, -1, 1) * .7; switch (e.type) {
      case 'start': s.coo(0); fx.ring(26, b.x, b.y, .2, 5, { color: WARM, size: .3, life: .7, g: 0 }); break;
      case 'hit': { const c = VIS[e.side]; this.tint.setRGB(...(e.warm ? WARM : c)); this.dragon.hit(e.power, e.side); s.touch(e, pan); if (m.act > 1 && e.power > .25) s.fire(pan); if (e.kind === 'guard') m.guards[e.side].joy = Math.max(m.guards[e.side].joy, .5); fx.burst(10 + e.power * 26 | 0, e.x, e.y - .2, .4, 3.5 + e.power * 6, { color: c, size: .3 + e.power * .15, life: .6, g: 1 }); fx.ring(18, e.x, e.y, .4, 4 + e.power * 4, { color: e.warm ? WARM : c, size: .22, life: .5, g: 0, drag: 2.5 }); if (e.warm) fx.burst(22, e.x, e.y, .3, 3, { color: WARM, size: .34, life: 1.2, g: -1, swirl: 3 }); if (e.rally > 0 && e.rally % 5 === 0) { s.giggle(pan); this.cheer(1); } break; }
      case 'spring': fx.pluck(e.a, e.b, e.k); fx.burst(26, e.x, e.y - .7, .3, 5, { color: VIS[e.side], size: .26, life: .9, g: 2, vy: 2 }); break;
      case 'pass': this.dragon.hit(.1, e.side); s.touch({ power: .1, rally: m.rally, side: e.side }, pan); fx.burst(14, e.x, e.y - .4, .3, 3.5, { color: VIS[e.side], size: .3, life: .7, g: -1 }); break;
      case 'cradle': this.dragon.bump(2); s.cradle(pan); fx.burst(10, e.x, e.y, .3, 1.5, { color: WARM, size: .3, life: 1, g: -.8 }); break;
      case 'warmed': s.coo(pan, 1); break;
      case 'stone': { const n = e.total - e.n; for (let i = 0; i < e.n; i++) this.fliers.push({ kind: 'stone', side: e.side, i: n + i, t: -i * .12, x: b.x, y: b.y, color: VIS[e.side] }); break; }
      case 'boing': this.dragon.bump(7); s.boing(pan); s.coo(pan, .6); fx.burst(22, e.x, FLOOR + .05, .4, 3.4, { color: e.side ? [.5, .8, .3] : [.8, .85, 1], size: .3, life: .8, g: 3, vy: 1.4 }); break;
      case 'save': s.grunt(e.side); s.giggle(pan); fx.burst(24, e.x, e.y, .2, 5, { color: [1, 1, .9], size: .3, life: .6 }); break;
      case 'whiff': s.grunt(e.side); break;
      case 'drop': { const at = this.lamps[e.won]; s.hush(); s.drop(pan); s.sigh(e.side); s.lamp(e.won, e.n, 2.1); for (let i = 0; i < e.n; i++) if (at + i < 10) this.fliers.push({ kind: 'lamp', side: e.won, i: at + i, t: -1.35 - i * .22, x: sign(e.side) * this.cinema.width * .15, y: -4.6, color: VIS[e.won] }); for (let i = 0; i < e.lost; i++) { const j = this.stones.length - 1; if (j < 0) break; const q = this.world.stoneAt(j, m.need, this.v ||= new THREE.Vector3()); fx.burst(8, q.x, q.y, .2, 1.4, { color: VIS[this.stones[j]], size: .25, life: 1.4, g: 3 }); this.stones.pop(); } this.tint.copy(GOLD); break; }
      case 'bridge': { s.bridge(e.act); this.flash = .25; for (const q of [0, 1]) if (this.lamps[q] < m.lamps[q]) this.fliers.push({ kind: 'lamp', side: q, i: this.lamps[q], t: -1.3, x: 0, y: 4.1, color: VIS[q] }); this.cheer(3); break; }
      case 'grow': { this.dragon.hatch(e.act); s.grow(e.act); this.stones = []; this.flash = .35; fx.burst(70, 0, b.y, -.2, 8, { color: WARM, size: .34, life: 1.3, g: .6 }); fx.ring(44, 0, b.y, .2, 10, { color: VIS[0], size: .35, life: .9, g: 0 }); fx.ring(44, 0, b.y, .2, 7.5, { color: VIS[1], size: .35, life: .9, g: 0 }); this.cheer(3); break; }
      case 'serve': s.coo(0); break;
      case 'phase': if (e.phase === 'intro' || e.phase === 'ready') { this.lamps = [0, 0]; this.stones = []; this.fliers = []; this.once.clear(); this.tint.copy(GOLD); s.hush(); if (e.phase === 'intro') { this.star = 0; this.dragon.grown = 0; } } break;
    } }
  }
  cheer(t) { for (const g of this.match.guards) g.joy = Math.max(g.joy, t); }
  // Sparks that carry a stone to the bridge or a point to a lantern.
  deliver(dt) {
    const m = this.match, fx = this.fx, v = this.v ||= new THREE.Vector3();
    this.fliers = this.fliers.filter(f => { f.t += dt * (f.kind === 'lamp' ? .95 : 1.5); if (f.t < 0) return true; if (f.kind === 'stone') this.world.stoneAt(f.i, m.need, v); else this.world.lampAt(f.side, f.i, v); const k = Math.min(1, f.t), q = k * k * (3 - 2 * k), x = mix(f.x, v.x, q) + Math.sin(k * Math.PI) * (f.side ? -1 : 1) * .7, y = mix(f.y, v.y, q) + Math.sin(k * Math.PI) * .6; for (let i = 0; i < 2; i++) fx.spark(x + rand(-.05, .05), y + rand(-.05, .05), .3, rand(-.3, .3), rand(-.3, .3), 0, { color: i ? f.color : WARM, size: f.kind === 'lamp' ? .42 : .26, life: .45, g: 0 }); if (k < 1) return true;
      if (f.kind === 'stone') { if (m.phase !== 'drop' && this.stones.length < m.stones.length) this.stones.push(m.stones[this.stones.length] ?? f.side); fx.burst(7, v.x, v.y, .2, 1.8, { color: f.color, size: .24, life: .6, g: 0 }); }
      else { this.lamps[f.side] = Math.max(this.lamps[f.side], Math.min(m.lamps[f.side], f.i + 1)); const l = this.world.frames[f.side].lamps[f.i]; if (l) l.pulse = 1; fx.burst(26, v.x, v.y, .4, 2.6, { color: f.color, size: .32, life: 1, g: 1 }); } return false; });
    if (!this.fliers.length) { this.lamps = [...m.lamps]; if (m.phase !== 'bloom' || this.stones.length < m.stones.length) this.stones = [...m.stones]; }
  }
  // ---- rings, webs, the path -------------------------------------------------
  light(dt) {
    const m = this.match; if (m.phase === 'finale' || m.phase === 'warm') this.tint.lerp(GOLD, ease(dt, 2)); const b = m.ball, fx = this.fx, p = m.phase, k = this.world.k, c = this.c ||= new THREE.Color(); fx.begin(); fx.drawWebs(dt, p === 'play' || p === 'ready' ? m.webs : []);
    if (b.shown && b.y > -5.2) { const q = (DIST - b.z) / DIST, hot = .13 + m.heat * .5 + (b.mode === 'cradle' ? b.charge * .25 : 0); fx.quad(b.x * q, b.y * q, b.z - .9, 1.9 + m.heat * 1.1, this.tint, hot + (p === 'warm' ? m.warm * .5 : 0), 2); }
    if (p === 'play' && b.mode === 'fly' && b.owner >= 0) {
      const u = b.t / b.T, col = TEAM[b.owner], person = m.human(b.owner) ? 1 : .55, show = sm(b.t, 0, .22); if (u < 1) { const x = b.path.x1, y = b.path.y1; fx.quad(x, y, .1, R * 1.32 + (1 - u) * 1.9, col, show * person * (.5 + .5 * u), 1, 1); fx.quad(x, FLOOR + .16, -.1, 1.25 * k, col, show * .5, 2, 0, true); const px = b.x, py = b.y, pz = b.z, n = 18; for (let i = 1; i < n; i++) { const f = u + (1 - u) * (i - (this.time * 3) % 1) / n; if (f <= u + .05) continue; m.at(f); const q = (DIST - b.z) / DIST; fx.dot(b.x * q, b.y * q, b.z, .10 + .03 * (1 - i / n), col, show * person * (1 - .6 * i / n)); } b.x = px; b.y = py; b.z = pz; }
      else fx.quad(b.x, b.y, .1, R * 1.3 + .1 * Math.sin(this.time * 12), col, person, 1, 1);
    }
    if (p === 'play' && b.mode === 'cradle') fx.quad(b.x, b.y, .9, R * 1.75, TEAM[b.owner], 1, 3, b.charge);
    if (p === 'ready') { const a = .5 + .5 * Math.sin(this.time * 2.2); fx.quad(b.x, b.y, .1, R * 1.5 + a * .35, GOLD, .7, 1, 1); }
    for (const h of m.hands.values()) {
      const s = this.hands.map.get(h.id), lv = s?.level ?? 1; c.copy(p === 'warm' || p === 'finale' || p === 'bloom' ? GOLD : TEAM[h.side]); fx.quad(h.x * (DIST - 1) / DIST, h.y * (DIST - 1) / DIST, 1, HAND * 1.66, c, lv * (1 + Math.min(.6, h.speed * .05)), 0); h.trail = (h.trail || 0) + h.speed * dt; const r = c.toArray();
      while (h.trail > .16) { h.trail -= .16; fx.spark(h.x + rand(-.14, .14), h.y + rand(-.14, .14), .4, h.vx * .08, h.vy * .08 + .2, 0, { color: r, size: rand(.18, .4), life: rand(.35, .75), g: -.4 }); }
      if (p === 'warm') { h.beam = (h.beam || 0) + dt * 26; while (h.beam > 1) { h.beam--; const f = Math.random(), dx = b.x - h.x, dy = b.y - h.y; fx.spark(h.x + dx * f * .25, h.y + dy * f * .25, .3, dx * 1.5 + rand(-.6, .6), dy * 1.5 + rand(-.6, .6), 0, { color: Math.random() < .5 ? VIS[h.side] : WARM, size: .28, life: .62, g: 0, drag: .25 }); } if (Math.random() < dt) this.sound.note(.5 + h.x / this.cinema.width * .5, .4, 'sine'); }
    }
    // Nobody here yet: a small light shows how it is done.
    if (p === 'ready' && !m.hands.size) { this.ghost = (this.ghost + dt / 3) % 2; const s = this.ghost < 1 ? -1 : 1, f = this.ghost % 1, x = s * mix(3.6, 1.25, sm(f, .1, .6)), y = b.y - .7 + Math.sin(f * 9) * .12; fx.quad(x, y, .5, HAND * 1.8, TEAM[s < 0 ? 0 : 1], sm(f, 0, .15) * (1 - sm(f, .75, .95)), 0); }
    const L = this.world.lamp, q = (DIST - b.z) / DIST; L.position.set(b.x * q, b.y * q - .2, b.z + 1.6); L.color.copy(this.tint); L.intensity = b.shown ? 1.2 + m.heat * 6 + (p === 'warm' ? m.warm * 2.5 : 0) : 0; this.world.u.ball.value.set(b.x * q, b.y * q, b.z, b.shown ? .18 + m.heat * .5 + (p === 'warm' ? m.warm * .5 : 0) : 0); this.world.u.tint.value.copy(this.tint); fx.end();
  }
  once_(key, ok) { if (!ok || this.once.has(key)) return false; this.once.add(key); return true; }
  play(dt) {
    const m = this.match, b = m.ball, p = m.phase, t = m.t, fx = this.fx, s = this.sound, W = this.cinema.width, H = W / 2, k = this.world.k, o = { tint: this.tint }, near = [...m.hands.values()].sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0]; let look = { x: b.x, y: b.y };
    if (p === 'ready' || p === 'warm' || p === 'reveal') o.look = near ? { x: near.x, y: near.y } : null;
    if (p === 'play' && b.mode === 'fly' && b.owner >= 0) { const q = [...m.hands.values()].filter(h => h.side === b.owner)[0]; o.look = q || { x: sign(b.owner) * H * .7, y: -1 }; }
    if (b.shown && p === 'intro') { this.star += dt * 90; while (this.star > 1) { this.star--; fx.spark(b.x + rand(-.3, .3), b.y + rand(.2, .9), 0, rand(-.5, .5), rand(1, 4), 0, { color: Math.random() < .3 ? [1, .95, .85] : WARM, size: rand(.25, .55), life: rand(.5, 1.2), g: -1 }); } if (this.once_('star', true)) s.call(1250, 420, 2.6, .07); if (this.once_('land', t > INTRO - .8)) { fx.ring(30, 0, -.9, 0, 5, { color: WARM, size: .34, life: .9, g: 0 }); s.swell([62, 69, 74, 78], .12); } }
    if (p === 'play' && b.mode === 'fly') { this.tail = (this.tail || 0) + dt * (12 + m.heat * 70 + b.power * 50); const q = (DIST - b.z) / DIST, fire = m.act > 1; while (this.tail > 1) { this.tail--; fx.spark(b.x * q + rand(-.35, .35), b.y * q + rand(-.35, .35), b.z - .3, -b.vx * .1 + rand(-.3, .3), -b.vy * .1 + rand(-.2, .4), 0, { color: Math.random() < .35 ? [1, .85, .6] : this.tint.toArray(), size: rand(.2, .42) * (fire ? 1.45 : 1), life: rand(.4, .9) * (fire ? 1.2 : 1), g: fire ? -1.2 : -.2 }); } }
    if (p === 'drop') { if (this.once_('splash' + m.drops, b.mode === 'fallen' && b.y < -5)) fx.burst(40, b.x, -4.9, 1.2, 4.5, { color: [.75, .68, .85], size: .5, life: 1.1, g: 4, vy: 3 }); if (b.mode === 'rise') { o.flap = 15; for (let i = 0; i < 3; i++) { const a = this.time * 9 + i * 2.1; fx.spark(Math.cos(a) * 1.1, b.y - .8, Math.sin(a) * .7, -Math.sin(a) * 1.8, 2.5, 0, { color: [.8, .85, 1], size: .3, life: .6, g: -1 }); } } }
    if (p === 'warm' && m.act === 0 && m.warm > .25 && Math.random() < dt * (1 + m.warm * 5)) { s.crack(m.warm); fx.burst(5, b.x + rand(-.4, .4), b.y + rand(0, .6), .7, 2.5, { color: WARM, size: .22, life: .5, g: 5 }); }
    if (p === 'reveal') { o.yaw = 0; o.scale = 1 + .75 * sm(t, .2, .9) * (1 - sm(t, 2.3, 3.1)); if (m.act > 1 && t > .6 && t < 2.1) { this.tail = (this.tail || 0) + dt * 110; while (this.tail > 1) { this.tail--; fx.spark(b.x + rand(-.1, .1), b.y + .30, 1.1, rand(-1.2, 1.2), rand(3.2, 6), rand(0, 2), { color: Math.random() < .4 ? [1, .9, .6] : Math.random() < .5 ? VIS[0] : VIS[1], size: rand(.35, .7), life: rand(.5, 1.1), g: -1.5 }); } if (this.once_('flame', true)) { s.roar(.4); s.fire(0); } } if (m.act === 1 && this.once_('hello', t > 1.5)) s.giggle(0); }
    let rise = 0; if (p === 'finale') { rise = this.finale(dt, t, o, near); look = { x: this.baby.x, y: this.baby.y }; } else this.mother.update(dt, 0, { look });
    this.dragon.update(dt, m, o); this.guards.forEach((g, i) => g.update(dt, m, { x: sign(i) * (H - 2.35 * k), k: Math.max(.72, k), look, lit: .05 + this.side[i] * .10 + (p === 'finale' ? .05 : 0) }));
  }
  // The mother rises out of the clouds with the sun, and everyone's lanterns go up with her.
  finale(dt, t, o, near) {
    const m = this.match, fx = this.fx, s = this.sound, W = this.cinema.width, B = this.baby, end = FINALE - 9, k = Math.max(.7, this.world.k), list = [...m.hands.values()]; if (t < .1) Object.assign(B, { x: m.ball.x, y: m.ball.y, z: 0 });
    const up = sm(t, 3, 11.5), off = sm(t, end, FINALE - .6), M = this.mother.root.position, hover = Math.sin(t * .6) * .35; const home = sm(t, end - 1.2, end + 1.6); M.set(Math.sin(off * 3) * 3, mix(-17, -2.4, up) + hover + off * 7.5, FAR - off * 36); this.mother.root.rotation.y = home * Math.PI; this.mother.root.scale.setScalar(1.42 * k); const target = t > 15.5 && near ? near : B, bow = sm(t, 11.5, 13.5) * (1 - sm(t, 16, 18)); this.mother.update(dt, up, { look: { x: target.x * 1.9, y: target.y * 1.9 }, bow, spread: sm(t, 4.5, 9), light: mix(.55, 1.05, sm(t, 5, 12)), beat: t < 10 ? 1.25 : 1 + off * 1.2, snug: bow });
    if (this.once_('far', t > 1.2)) s.roar(1); if (this.once_('rumble', t > 2.6)) s.rumble(5); if (this.once_('riser', t > 4.5)) s.riser(4.6); if (this.once_('wonder', t > 9)) { s.wonder(38, [62, 66, 69, 74, 78]); this.flash = .6; this.cheer(4); } if (this.once_('answer', t > 10.8)) s.coo(0, 1.4); if (this.once_('nuzzle', t > 14)) { s.call(196, 294, 2.2, .16); fx.burst(60, B.x, B.y, B.z, 5, { color: WARM, size: .6, life: 1.8, g: -.8, swirl: 4 }); } if (this.once_('sendoff', t > end)) { s.roar(1); s.swell([62, 66, 69, 74, 78, 81, 86, 90], .2); }
    if (up > .02 && up < .97) for (let i = 0; i < 3; i++) fx.spark(rand(-9, 9) * k, rand(-9, -6), FAR + 2, rand(-1, 1), rand(1.5, 4), 0, { color: [.9, .62, .55], size: rand(.8, 1.8), life: rand(.8, 1.8), g: 1.5 });
    // The little one: waits, flies to her, then to every hand that calls it, then home with her.
    let x = 0, y = -.75, z = 0, rate = 2; o.open = 1; if (t < 11) { o.look = { x: 0, y: t > 2 ? 3 : 0 }; o.flap = 9; x = -2.7 * k * sm(t, 1.5, 4); y = -1.2; o.yaw = t > 6.5 ? 2.2 : .5; } else if (t < 15.4) { z = FAR + 2.2; const w = (DIST - z) / DIST; x = (M.x + 2.45 * k) / w; y = (M.y + 5.15 * 1.42 * k) / w; o.scale = 1.75; o.yaw = -1.15; rate = 1.5; o.flap = 14; o.snug = sm(t, 13.6, 14.2); }
    else if (t < end) { const win = m.winner; this.visit += dt; const spot = t < 18 && win >= 0 ? { x: sign(win) * W * .27, y: .2 } : list.length ? list[Math.floor(this.visit / 2.6) % list.length] : { x: Math.sin(t * .7) * W * .3, y: Math.sin(t * 1.1) * 1.3 - .4 }, a = t * 2.5; x = spot.x + Math.cos(a) * 1.5; y = clamp(spot.y + Math.sin(a) * 1.1, FLOOR + 1.2, CEIL); z = Math.sin(a + 1) * 1.2; rate = 3.2; o.flap = 15; o.look = { x: spot.x, y: spot.y }; if (this.once_('crown', t > 16.4 && win >= 0)) { m.guards[win].joy = 4; s.giggle(sign(win) * .6); fx.burst(70, sign(win) * W * .3, .5, 0, 6, { color: VIS[win], size: .4, life: 1.8, g: 1.5 }); } }
    else { const q = (DIST - M.z) / DIST, f = sm(t, end, end + 3); x = (M.x + 5.5 * k + Math.sin(t * 1.6) * 1.2) / q; y = (M.y + 7.5 * k) / q; z = M.z + 3; o.scale = mix(1, 1.9, f); rate = 1.6 + f * 1.5; o.flap = 14; o.yaw = Math.PI * f; }
    const e = ease(dt, rate), px = B.x; B.x += (x - B.x) * e; B.y += (y - B.y) * e; B.z += (z - B.z) * e; o.x = B.x; o.y = B.y; o.z = B.z; o.yaw ??= clamp((B.x - px) / dt * .1, -1, 1); o.light = 1; if (t > 11) { const q = (DIST - B.z) / DIST; fx.spark(B.x * q + rand(-.3, .3), B.y * q + rand(-.4, .2), B.z - .2, rand(-.4, .4), rand(-.8, .2), 0, { color: [WARM, VIS[0], VIS[1]][Math.floor(rand(0, 3))], size: rand(.25, .5), life: rand(.8, 1.6), g: .3 }); }
    // Hands let go of lights of their own.
    if (t > 12 && t < FINALE - 4) for (const h of list) { h.wish = (h.wish ?? 0) + dt * (1 + Math.min(2.5, h.speed * .3)); if (h.wish > .42) { h.wish = 0; const c = [WARM, VIS[h.side], [1, .6, .75]][Math.floor(rand(0, 3))]; for (let i = 0; i < 7; i++) fx.spark(h.x, h.y, .4, rand(-1.6, 1.6), rand(1, 3.4), rand(-1, 0), { color: c, size: rand(.3, .6), life: rand(1.5, 3), g: -.7, drag: 1, swirl: 2.4 }); this.sound.note(h.x / W + .5, .6, 'sine'); } }
    return up;
  }
  // Hands are measured on the wall itself, so in play the camera never moves.
  film(dt) { const m = this.match, p = m.phase, c = this.cinema.camera, T = m.t; let z = DIST, y = 0; if (p === 'intro') { const f = 1 - sm(T, .2, INTRO - .8); z = DIST - 3.6 * f; y = 1.15 * f; } else if (p === 'finale') { const f = sm(T, 3, 12) * (1 - sm(T, FINALE - 2, FINALE)); z = DIST - .5 * f; } this.cz = this.cz === undefined ? z : mix(this.cz, z, p === 'intro' && T < .2 ? 1 : ease(dt, 4)); this.cy = this.cy === undefined ? y : mix(this.cy, y, p === 'intro' && T < .2 ? 1 : ease(dt, 4)); if (p === 'play' && Math.abs(this.cz - DIST) < .004) { this.cz = DIST; this.cy = 0; } c.position.set(0, this.cy, this.cz); }
  render3D() {
    if (!this.cinema) return; const m = this.match, g = this.cinema.grade.uniforms; g.fade.value = this.ready ? sm(this.fadeIn, 0, 1) * (m.phase === 'finale' ? 1 - sm(m.t, FINALE - 1.3, FINALE - .1) : m.phase === 'intro' ? sm(m.t, 0, 1) : 1) : 0; this.cinema.render(this.dt || .016);
  }
  render(ctx) { const { w, h } = this.viewport; if (!this.ready) { drawHint(ctx, w, h, this.failed ? 'This world could not load. Press H for other games.' : 'Something is falling from the sky…', .8); return; } drawHint(ctx, w, h, 'Don’t drop the egg!', this.hint * this.fadeIn); }
  destroy() { this.sound.stop(); this.world?.destroy(); this.env?.dispose(); if (this.cinema) { this.cinema.scene.environment = null; this.cinema.destroy(); } this.cinema = this.world = this.env = null; this.ready = false; }
}
