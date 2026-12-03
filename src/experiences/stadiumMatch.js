// The match itself: ball, hands, animals, keepers, score and the story of the evening.
// No graphics and no sound here. The view reads the state and the list of events.
// Team 0 (sun) defends the left goal and attacks right; team 1 (moon) the opposite.
import { L, W, GOAL, GOAL_D, R, HAND, POST, LIFT, boards, sweep } from './stadiumField.js';

export const HALF = 50, RINGS = 4, INTRO = 8.5, GOAL_TIME = 5.2, PARTY = 24, CHARGE = 3, MAX = 17, COMET = 21;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 24, HOME = [[[-5.6, -2.1], [-2.3, 1.9]], [[5.6, 2.1], [2.3, -1.9]]];
export const dir = team => team ? -1 : 1; // the way this team attacks

export class Match {
  // project(sx, sy, height) turns a hand on the screen into a place on the pitch.
  constructor({ project, ceiling = () => LIFT, random = Math.random }) { Object.assign(this, { project, ceiling, random }); this.events = []; this.hands = new Map(); this.reset(); this.enter('intro'); }
  reset() {
    this.score = [0, 0]; this.clock = HALF; this.half = 1; this.golden = false; this.snow = false; this.lit = RINGS; this.ring = null; this.winner = -1; this.scorer = -1; this.time = this.time || 0;
    this.human = [0, 0]; this.drift = 0; this.idle = 0; this.sinceGoal = 0; this.chain = { team: -1, who: null, n: 0, t: 0 };
    this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, curl: 0, held: null, power: 0, comet: 0, still: 0, shown: true, last: null };
    this.animals = [0, 1].flatMap(team => [0, 1].map(i => ({ team, i, key: `a${team}${i}`, x: HOME[team][i][0] * 1.7, z: HOME[team][i][1], vx: 0, vz: 0, face: team ? Math.PI : 0, cool: 1, wind: 0, plan: null, heel: null, near: 0, joy: 0, leap: 0, pace: 0 })));
    this.keepers = [0, 1].map(team => ({ team, key: `k${team}`, x: -dir(team) * (L - .62), z: 0, vz: 0, aim: 0, dive: 0, dz: 0, cool: 0, hold: 0, spun: 0, act: 'idle', actT: 0, sleepy: 0 }));
  }
  say(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 200) this.events.shift(); }
  enter(phase) { this.phase = phase; this.t = 0; this.say('phase', { phase }); }
  get live() { return this.phase === 'play' || this.phase === 'dark'; }
  // Only the picture slows down for a goal; the clock on the wall never does.
  get pace() { return this.phase === 'goal' ? mix(.2, 1, sm(this.t, 1.15, 1.9)) : this.phase === 'whistle' ? mix(.5, .15, sm(this.t, 0, 1)) : 1; }

  // hands: smoothed points {id, x, y} with 0..1 screen coordinates.
  update(dt, hands = []) {
    if (!(dt > 0)) return; dt = Math.min(dt, .1); this.time += dt; this.t += dt; this.follow(dt, hands); this.story(dt); this.referee(dt);
    const step = dt * this.pace, n = Math.max(1, Math.ceil(step * 120)), h = step / n;
    for (let i = 0; i < n; i++) { if (h > 0) { if (this.live || this.phase === 'ready') this.touch(h, i / n, (i + 1) / n, dt / n); this.roll(h); } }
    this.playKeepers(step); this.playAnimals(step);
    const b = this.ball; if (![b.x, b.y, b.z, b.vx, b.vy, b.vz].every(Number.isFinite)) this.drop();
  }
  follow(dt, hands) {
    const seen = new Set();
    for (const p of hands) {
      seen.add(p.id); let h = this.hands.get(p.id); if (!h) { h = { id: p.id, sx: p.x, sy: p.y, px: p.x, py: p.y, lean: 0, calm: 0, cool: 0, stuck: 0, free: 0, age: 0 }; this.hands.set(p.id, h); Object.assign(h, this.project(p.x, p.y, R)); }
      h.px = h.sx; h.py = h.sy; h.sx = p.x; h.sy = p.y; const ox = h.x, oz = h.z; Object.assign(h, this.project(p.x, p.y, R)); h.vx = (h.x - ox) / dt; h.vz = (h.z - oz) / dt; h.speed = Math.hypot(h.vx, h.vz);
      h.age += dt; h.cool -= dt; h.free -= dt; h.calm = h.speed < 2.2 ? h.calm + dt : 0; h.team = Math.abs(h.lean) > .2 ? (h.lean > 0 ? 0 : 1) : (h.x < 0 ? 0 : 1);
    }
    for (const id of this.hands.keys()) if (!seen.has(id)) this.hands.delete(id);
    this.idle = hands.length ? 0 : this.idle + dt; this.human = this.human.map(v => v * Math.exp(-dt / 22));
  }

  // ---- the evening -------------------------------------------------------
  story(dt) {
    const b = this.ball, p = this.phase;
    if (p === 'intro') { b.shown = this.t > INTRO - 2.2; b.x = b.z = 0; b.vx = b.vz = b.vy = 0; b.y = b.shown ? Math.max(0, 9 * (1 - sm(this.t, INTRO - 2.2, INTRO - .9))) : 12; if (this.t > INTRO) this.enter('ready'); }
    else if (p === 'ready') { if (Math.hypot(b.vx, b.vz) > .6) this.kickOff(); }
    else if (p === 'play') {
      this.sinceGoal += dt; if (this.golden) { this.clock = 0; if (this.t > 75) this.finish(-1); }
      else { const was = this.clock; this.clock = Math.max(0, this.clock - dt); if (this.half === 2 && this.clock <= 10 && Math.ceil(this.clock) < Math.ceil(was)) this.say('tick', { left: Math.ceil(this.clock) }); if (this.clock <= 0 && !b.held && Math.abs(b.x) < L - 1.2) this.endHalf(); }
      if (this.idle > 30) { this.reset(); this.drop(); this.enter('ready'); }
    } else if (p === 'dark') this.relight(dt);
    else if (p === 'relit') { if (this.t > 4.2) { this.half = 2; this.clock = HALF; this.restart(); } }
    else if (p === 'goal') { if (this.t > GOAL_TIME) { if (this.golden) this.finish(this.scorer); else this.restart(); } }
    else if (p === 'restart') { b.y = Math.max(0, 7 * (1 - sm(this.t, .5, 1.25))); b.x = b.z = b.vx = b.vy = b.vz = 0; if (this.t > 1.9) { if (this.scorer >= 0) { b.vx = dir(this.scorer) * 2.6; b.vz = (this.random() - .5) * 2; } this.scorer = -1; this.say('whistle', { kind: 'go' }); this.enter('play'); } }
    else if (p === 'whistle') { if (this.t > 2.4) { b.shown = false; this.enter('party'); } }
    else if (p === 'party') { if (this.t > PARTY) { this.reset(); this.enter('intro'); } }
  }
  kickOff() { this.say('whistle', { kind: 'start' }); this.enter('play'); }
  restart() { this.drop(); this.enter('restart'); }
  drop() { const b = this.ball; Object.assign(b, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, curl: 0, held: null, power: 0, comet: 0, still: 0, shown: true, last: null }); this.chain = { team: -1, who: null, n: 0, t: 0 }; for (const k of this.keepers) { k.hold = k.dive = k.spun = 0; k.act = 'idle'; } for (const a of this.animals) { a.wind = 0; a.heel = null; } }
  endHalf() {
    if (this.half === 1) { this.say('whistle', { kind: 'half' }); this.lit = 0; this.ring = null; this.side = this.ball.x < 0 ? 1 : -1; this.lull = 0; this.chain.n = 0; this.ball.comet = 0; this.enter('dark'); }
    else if (this.score[0] === this.score[1]) { this.golden = true; this.say('golden'); this.restart(); }
    else this.finish(this.score[0] > this.score[1] ? 0 : 1);
  }
  finish(winner) { this.winner = winner; this.say('whistle', { kind: 'end' }); this.enter('whistle'); }
  // Lights out: no goals. The ball is the only lamp, and it has to visit a glowing
  // ring on each side in turn, so both halves of the wall pass it to each other.
  relight(dt) {
    if (this.t < 2.6) return; const b = this.ball;
    if (!this.ring) { this.ring = { x: this.side * (4.2 + this.random() * 1.6), z: (this.random() - .5) * 4.4, r: 1.35, t: 0 }; this.lull = 0; this.say('ring', this.ring); }
    this.ring.t += dt; this.lull += dt; const dx = this.ring.x - b.x, dz = this.ring.z - b.z, d = Math.hypot(dx, dz);
    if (d < 2.6 && d > .1) { b.vx += dx / d * 5 * dt; b.vz += dz / d * 5 * dt; } // a little help at the end
    if (d < this.ring.r) { this.lit++; this.say('lamp', { n: this.lit, x: this.ring.x, z: this.ring.z, side: this.side }); this.side = -this.side; this.ring = null; this.lull = 0; b.vx *= .35; b.vz *= .35; if (this.lit >= RINGS) { this.snow = true; this.say('relit'); this.enter('relit'); } }
  }

  // ---- fairness ----------------------------------------------------------
  // Skill of the animals on each side. The side that is behind gets more help, and a
  // computer opponent eases off if a lone child has gone a while without scoring.
  referee(dt) {
    const [a, b] = this.human, total = a + b, solo = total > .4 && Math.min(a, b) < total * .18 ? (a > b ? 0 : 1) : -1; this.solo = solo;
    this.drift = solo < 0 ? this.drift * Math.exp(-dt) : clamp(this.drift - dt * (this.sinceGoal > 12 ? .015 : 0), -.4, .4);
    this.skill = [0, 1].map(t => { const behind = this.score[1 - t] - this.score[t], base = solo < 0 ? .52 : solo === t ? .24 : clamp(.54 + this.drift, .12, .9); return clamp(base + (solo < 0 ? .14 : .21) * behind, .04, 1); });
    if (this.golden) { const tired = sm(this.t, 8, 45) * .6; this.skill = this.skill.map(s => Math.max(.04, s - tired)); }
  }

  // ---- hands on the ball -------------------------------------------------
  touch(h, f0, f1, real) {
    const b = this.ball; if (b.held || !b.shown) return;
    for (const a of this.hands.values()) {
      if (a.free > 0) continue; const y = b.y + R, p = this.project(mix(a.px, a.sx, f0), mix(a.py, a.sy, f0), y), q = this.project(mix(a.px, a.sx, f1), mix(a.py, a.sy, f1), y), reach = R + HAND;
      const t = sweep(p.x, p.z, q.x, q.z, b.x, b.z, b.x + b.vx * h, b.z + b.vz * h, reach); if (t < 0) { a.stuck = Math.max(0, a.stuck - real); continue; }
      const hx = mix(p.x, q.x, t), hz = mix(p.z, q.z, t); let nx = b.x + b.vx * h * t - hx, nz = b.z + b.vz * h * t - hz, d = Math.hypot(nx, nz);
      if (d < .05) { nx = a.speed > .5 ? a.vx : -b.x || 1; nz = a.speed > .5 ? a.vz : -b.z; d = Math.hypot(nx, nz) || 1; } nx /= d; nz /= d;
      const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, hard = a.speed, before = Math.hypot(b.vx, b.vz);
      if (closing < 0) {
        b.vx -= closing * 1.3 * nx; b.vz -= closing * 1.3 * nz;
        if (hard > 3.5) this.strike(a, nx, nz, hard);
        if (a.cool <= 0 && (hard > 1.5 || before > 1.2 || this.phase === 'ready')) { a.cool = .28; this.credit(a, hard); }
      }
      // Never leave the ball inside a hand: push it out, and off a board if pinned there.
      const gap = reach - Math.hypot(b.x - q.x, b.z - q.z);
      if (gap > 0) { b.x += nx * Math.min(gap, .12); b.z += nz * Math.min(gap, .12); const w = boards(b.x, b.z, this.w ||= {}); if (Math.abs(b.vx) + Math.abs(b.vz) < 1) { b.vx += nx * 1.2; b.vz += nz * 1.2; } if (w.d < R + .12 && w.nx * nx + w.nz * nz < -.4) { a.stuck += real; if (a.stuck > .35) { a.stuck = 0; a.free = .7; const side = (nx * w.nz - nz * w.nx) < 0 ? -1 : 1; b.vx = w.nx * 3.2 - w.nz * side * 2.6; b.vz = w.nz * 3.2 + w.nx * side * 2.6; this.say('squirt', { x: b.x, z: b.z }); } } else a.stuck = 0; }
    }
  }
  // A swipe. Direction follows the hand more than the exact point of contact, and speed
  // follows the hand, so a pat rolls and a full swing is a shot.
  strike(a, nx, nz, hard) {
    const b = this.ball; let dx = nx * .45 + a.vx / hard * .95, dz = nz * .45 + a.vz / hard * .95, d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const ahead = this.phase === 'play' && this.solo >= 0 ? this.score[this.solo] - this.score[1 - this.solo] : 0, power = sm(hard, 8, 19), charged = this.chain.n >= CHARGE && hard > 7 && this.phase === 'play';
    if (this.phase === 'play' && Math.abs(dx) > .55) { const gx = Math.sign(dx) * L - b.x, gz = clamp(b.z, -GOAL * .5, GOAL * .5) - b.z, g = Math.hypot(gx, gz), k = (charged ? .55 : ahead >= 2 ? 0 : .22) * (1 - power * .3); dx = mix(dx, gx / g, k); dz = mix(dz, gz / g, k); d = Math.hypot(dx, dz); dx /= d; dz /= d; }
    const speed = charged ? COMET : clamp(hard * .95 + 1.5, 3.5, MAX * (1 - .07 * clamp(ahead - 1, 0, 4))); // a runaway leader hits a slightly heavier ball
    const now = Math.hypot(b.vx, b.vz), v = Math.max(speed, Math.min(now, MAX));
    b.vx = dx * v; b.vz = dz * v; b.vy = power > .2 ? 2 + power * 4.4 : b.vy; b.curl = clamp((a.vx * nz - a.vz * nx) * .05, -1, 1) * power; b.power = Math.max(b.power, power);
    if (charged) { b.comet = 1.6; this.chain.n = 0; this.say('comet', { x: b.x, y: b.y, z: b.z, dx }); }
  }
  credit(a, hard) {
    const b = this.ball, push = clamp(b.vx / 6, -1, 1), team = Math.abs(push) > .12 ? (push > 0 ? 0 : 1) : a.team; a.lean = clamp(a.lean * .8 + push * .45, -1, 1); this.human[team] = Math.min(4, this.human[team] + .35 + Math.abs(push) * .4);
    this.link(team, 'h' + a.id); this.say('kick', { x: b.x, y: b.y, z: b.z, power: sm(hard, 3, 18), hand: a.id, team });
  }
  // Passing between hands and friendly animals charges the ball. Three passes make a comet.
  link(team, who) {
    const c = this.chain; if (this.phase === 'dark') { this.ball.last = who; return; } if (c.team !== team) { if (c.n) this.say('fizzle'); this.chain = { team, who, n: 0, t: 0 }; }
    else if (c.who !== who) { c.who = who; c.t = 0; if (c.n < CHARGE) { c.n++; this.say('pass', { n: c.n, team, x: this.ball.x, z: this.ball.z }); } } else c.t = 0; this.ball.last = who;
  }

  // ---- ball --------------------------------------------------------------
  roll(h) {
    const b = this.ball; if (b.held || !b.shown || ['intro', 'restart', 'party'].includes(this.phase)) return;
    if (b.curl) { const c = b.curl * 3.2 * h, vx = b.vx; b.vx += -b.vz * c; b.vz += vx * c; b.curl *= Math.exp(-h * 1.4); }
    const ground = b.y <= .001, drag = ground ? (this.snow ? .42 : .3) : .12, k = Math.exp(-drag * h); b.vx *= k; b.vz *= k; let s = Math.hypot(b.vx, b.vz); if (ground && s > 0) { const f = Math.max(0, s - .45 * h) / s; b.vx *= f; b.vz *= f; s *= f; }
    const cap = b.comet > 0 ? COMET : MAX; if (s > cap) { b.vx *= cap / s; b.vz *= cap / s; }
    b.vy -= G * h; b.x += b.vx * h; b.z += b.vz * h; b.y += b.vy * h;
    if (b.y <= 0) { b.y = 0; if (b.vy < -1.6) { this.say('bounce', { x: b.x, z: b.z, v: -b.vy }); b.vy *= -.52; } else b.vy = 0; const g = 1 - Math.exp(-h * 14); b.wx += (b.vz / R - b.wx) * g; b.wz += (-b.vx / R - b.wz) * g; b.wy *= Math.exp(-h * 2); b.wy += b.curl * h * 30; }
    const top = this.ceiling(b.z); if (b.y > top) { b.y = top; b.vy = Math.min(b.vy, 0); }
    if (b.comet > 0) b.comet = Math.max(0, b.comet - h); b.power *= Math.exp(-h * 1.1); this.chain.t += h; if (this.chain.n && this.chain.t > 7) { this.chain.n = 0; this.chain.who = null; this.say('fizzle'); }
    const side = Math.sign(b.x), over = Math.abs(b.x), inside = Math.abs(b.z) < GOAL, open = this.phase !== 'dark' && this.phase !== 'relit';
    if (this.phase === 'goal' || this.phase === 'whistle') { if (over > L) this.net(h, side); else if (!inside) this.bounce(); return; }
    if (open && this.posts()) return;
    if (inside && open) { if (over > L + R * .35 && this.phase === 'play') this.goal(side > 0 ? 0 : 1); else if (over > L + R * .35) { b.x = side * (L - R); b.vx = -side * Math.abs(b.vx) * .6; } return; }
    this.bounce(); if (this.phase !== 'play') return;
    // A ball that stops where nobody can be bothered to fetch it rolls back by itself.
    b.still = s < .35 ? b.still + h : 0; if (b.still > 4) { b.still = 0; const d = Math.hypot(b.x, b.z) || 1; b.vx = -b.x / d * 3.4; b.vz = -b.z / d * 3.4; this.say('gust', { x: b.x, z: b.z }); }
  }
  bounce() { const b = this.ball, w = boards(b.x, b.z, this.w ||= {}); if (w.d >= R) return; b.x += w.nx * (R - w.d); b.z += w.nz * (R - w.d); const vn = b.vx * w.nx + b.vz * w.nz; if (vn < 0) { b.vx -= 1.78 * vn * w.nx; b.vz -= 1.78 * vn * w.nz; if (vn < -1.2) this.say('wall', { x: b.x - w.nx * R, y: b.y, z: b.z - w.nz * R, v: -vn }); } }
  posts() {
    const b = this.ball; for (const s of [-1, 1]) for (const e of [-1, 1]) { const dx = b.x - s * L, dz = b.z - e * GOAL, d = Math.hypot(dx, dz), m = R + POST; if (d >= m || d < 1e-6) continue; const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x += nx * (m - d); b.z += nz * (m - d); if (vn < 0) { b.vx -= 1.7 * vn * nx; b.vz -= 1.7 * vn * nz; if (vn < -1.5) this.say('post', { x: s * L, z: e * GOAL, v: -vn }); } return true; } return false;
  }
  net(h, side) {
    const b = this.ball, back = L + GOAL_D - R, k = Math.exp(-h * 2.2); b.vx *= k; b.vz *= k;
    if (Math.abs(b.x) > back) { if (b.vx * side > 1) this.say('net', { side, y: b.y, z: b.z, v: Math.abs(b.vx) }); b.x = side * back; b.vx *= -.16; b.vz *= .5; }
    if (Math.abs(b.z) > GOAL - R) { b.z = Math.sign(b.z) * (GOAL - R); b.vz *= -.3; } if (Math.abs(b.x) < L + R && b.vx * side < 0) b.vx = side * .4;
  }
  goal(team) { if (this.phase !== 'play') return; const quick = this.sinceGoal < 9; this.score[team]++; this.scorer = team; if (this.solo >= 0) this.drift = clamp(this.drift + (team === this.solo ? (quick ? .2 : .1) : -.16), -.4, .4); this.sinceGoal = 0; const b = this.ball; this.say('goal', { team, x: b.x, y: b.y, z: b.z, v: Math.hypot(b.vx, b.vz), comet: b.comet > 0, by: b.last, score: [...this.score], last: this.golden }); b.comet = Math.min(b.comet, .12); this.enter('goal'); }

  // ---- keepers -----------------------------------------------------------
  playKeepers(dt) {
    if (!dt) return; const b = this.ball;
    for (const k of this.keepers) {
      const s = this.skill[k.team], out = dir(k.team), act = (n, t) => { k.act = n; k.actT = t; }; k.cool -= dt; k.actT -= dt; k.sleepy = this.phase === 'dark' ? 1 : this.golden ? sm(this.t, 25, 45) : 0;
      if (k.hold > 0) { k.hold -= dt; b.x = k.x + out * .8; b.z = k.z; b.y = .5; b.vx = b.vy = b.vz = 0; if (k.hold <= 0) this.throwOut(k, s); continue; }
      if (k.spun > 0) { k.spun -= dt; k.vz *= Math.exp(-dt * 3); k.z = clamp(k.z + k.vz * dt, -GOAL + .2, GOAL - .2); continue; }
      const toward = -b.vx * out, gap = (b.x - k.x) * out, eta = toward > .5 && gap > 0 ? gap / toward : 9, cross = b.z + b.vz * Math.min(eta, 1.2), want = this.phase === 'play' ? (eta < 1.5 ? clamp(cross, -GOAL, GOAL) : b.z * .42) : this.phase === 'goal' && this.scorer !== k.team ? (b.z > 0 ? -1.5 : 1.5) : Math.sin(this.time * .8 + k.team * 2) * .5;
      k.aim += (want - k.aim) * (1 - Math.exp(-dt * mix(2.2, 14, s))); const limit = GOAL - .45, speed = mix(1.2, 7.5, s);
      if (k.dive > 0) { k.dive -= dt; k.vz = k.dz * mix(5, 9.5, s) * sm(k.dive, 0, .3); if (k.dive <= 0) k.cool = mix(1.5, .35, s); }
      else { k.vz = clamp((clamp(k.aim, -limit, limit) - k.z) * 6, -speed, speed) * (k.cool > 0 ? .5 : 1); if (this.phase === 'play' && eta < .42 && k.cool <= 0 && Math.abs(cross) < GOAL + .3 && Math.abs(cross - k.z) > .55 && this.random() < dt * mix(4, 50, s)) { k.dive = .42; k.dz = Math.sign(cross - k.z); act('dive', .9); this.say('dive', { team: k.team, z: k.z, dz: k.dz }); } }
      k.z = clamp(k.z + k.vz * dt, -limit - (k.dive > 0 ? .35 : 0), limit + (k.dive > 0 ? .35 : 0));
      if (this.phase !== 'play' || b.held || k.sleepy > .9 || b.vx * out > 0) continue;
      // Saving needs the body between ball and goal; the arms add reach during a dive.
      const reach = R + mix(.32, .55, s) + (k.dive > 0 ? .45 : 0); if (Math.abs(b.x - k.x) > .62 || Math.abs(b.z - k.z) > reach || k.cool > 0 && k.dive <= 0) continue; const v = Math.hypot(b.vx, b.vz);
      if (b.comet > 0) { k.spun = 1.5; k.vz = (k.z > b.z ? 1 : -1) * 2.5; act('spun', 1.5); this.say('spun', { team: k.team, x: k.x, z: k.z }); continue; }
      if (this.random() > mix(.3, .98, Math.sqrt(s)) - sm(v, 10, 17) * mix(.4, .06, s)) { k.cool = mix(.9, .4, s); act('miss', .8); this.say('miss', { team: k.team }); continue; }
      if (v < 10 || this.random() < .5) { k.hold = .95; b.held = k.key; act('hold', 1); this.chain.n = 0; b.last = k.key; this.say('save', { team: k.team, x: k.x, z: k.z, v }); }
      else { const a = (b.z - k.z) * .9 + (this.random() - .5); b.vx = out * 6.5; b.vz = clamp(a * 5, -6, 6); b.vy = 3; b.last = k.key; this.chain.n = 0; k.cool = mix(.9, .22, s); act('parry', .6); this.say('parry', { team: k.team, x: b.x, y: b.y, z: b.z, v }); }
    }
  }
  // Throws go to an open hand on the keeper's own side if there is one.
  throwOut(k, s) { const b = this.ball, out = dir(k.team); b.held = null; k.cool = mix(1.1, .3, s); k.act = 'throw'; k.actT = .6; const h = this.friend(k.team, k.x, k.z, 2, 8), long = this.rally(k.team) && !h, m = this.animals.filter(a => a.team === k.team).sort((p, q) => long ? (q.x - p.x) * out : Math.abs(p.z) - Math.abs(q.z))[0], fast = long ? 12.5 : 7.5, tx = h ? h.x : m.x + out, tz = h ? h.z : m.z; b.x = k.x + out * (R + .7); this.send(tx, tz, h ? 1 : 1.1); const tv = Math.hypot(b.vx, b.vz); if (tv > fast || long) { b.vx *= fast / tv; b.vz *= fast / tv; } if (b.vx * out < 3) b.vx = out * 3; b.vy = 4; b.last = k.key; this.chain = { team: k.team, who: k.key, n: 0, t: 0 }; this.say('throw', { team: k.team, x: b.x, z: b.z }); }
  send(tx, tz, k = 1) { const b = this.ball, dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz) || 1, v = clamp(2.4 + d * .95, 3.4, 10) * k; b.vx = dx / d * v; b.vz = dz / d * v; b.curl = 0; return v; }
  // A hand that is waiting quietly is asking for the ball.
  friend(team, x, z, min, max) { let best = null, score = 1e9; for (const h of this.hands.values()) { if (h.team !== team || h.calm < .2 || Math.abs(h.x) > L - 1 || Math.abs(h.z) > W) continue; const d = Math.hypot(h.x - x, h.z - z); if (d < min || d > max) continue; const q = d - (h.x - x) * dir(team) * .5; if (q < score) { score = q; best = h; } } return best; }

  // ---- animals -----------------------------------------------------------
  playAnimals(dt) {
    if (!dt) return; const b = this.ball, inPlay = this.live && !b.held, fx = clamp(b.x + b.vx * .35, -L, L), fz = clamp(b.z + b.vz * .35, -W, W);
    for (const team of [0, 1]) {
      const s = this.skill[team], d = dir(team), mine = this.animals.filter(a => a.team === team), chaser = mine.reduce((p, q) => Math.hypot(p.x - fx, p.z - fz) - (p === this['c' + team] ? .6 : 0) <= Math.hypot(q.x - fx, q.z - fz) - (q === this['c' + team] ? .6 : 0) ? p : q); this['c' + team] = chaser;
      for (const a of mine) {
        a.cool -= dt; a.leap = Math.max(0, a.leap - dt); a.joy = Math.max(0, a.joy - dt); let tx = HOME[team][a.i][0], tz = HOME[team][a.i][1], max = mix(2.4, 8, s), look = null;
        // Hold a hand over a friend and it comes to heel and waits with you.
        const h = this.live || this.phase === 'ready' ? [...this.hands.values()].find(q => q.calm > .45 && Math.hypot(q.x - a.x, q.z - a.z) < (a.heel === q.id ? 3.4 : 1.5)) : null;
        if (h) { if (a.heel !== h.id) { a.heel = h.id; a.joy = 1.2; this.say('pet', { key: a.key, x: a.x, z: a.z }); } } else a.heel = null;
        if (this.phase === 'goal') { if (team === this.scorer) { const q = this.time * 2 + a.i * Math.PI; tx = d * (L - 3.4) + Math.cos(q) * 1.5; tz = Math.sin(q) * 1.9; max = 6; a.joy = .3; } else { tx = d * (1.5 + a.i * 1.6) * -1; tz = a.i ? -2.6 : 1.2; max = 2.2; } }
        else if (this.phase === 'party' || this.phase === 'whistle') { const q = this.time * .55 + (team * 2 + a.i) * Math.PI / 2, win = this.winner < 0 || team === this.winner; tx = Math.cos(q) * (win ? 3.3 : 4.8); tz = Math.sin(q) * (win ? 1.2 : 1.5) - 1.9; max = 5; if (win) a.joy = .3; }
        else if (inPlay && a === chaser && !(this.phase === 'dark' && !this.wantsHelp(team))) {
          const aim = a.wind > 0 ? a.plan : this.plan(a, s, d), ax = aim.x - b.x, az = aim.z - b.z, al = Math.hypot(ax, az) || 1, bx = fx - ax / al * 1.05, bz = fz - az / al * 1.05, near = Math.hypot(a.x - b.x, a.z - b.z); tx = bx; tz = bz; look = b;
          const rest = this.sinceTouch(), shy = mix(1.15, 0, s * 1.15); if (rest < shy && near < 2.6) { tx = fx - d * 2.1; tz = fz + (a.z > fz ? 1 : -1) * .9; } // let the child have the first go
          if (a.wind > 0) { a.wind -= dt; tx = b.x - ax / al * .95; tz = b.z - az / al * .95; if (near > 1.9) a.wind = 0; else if (a.wind <= 0) this.kick(a, aim, s, d); }
          else if (near < mix(1.3, 1.6, s) && a.cool <= 0 && rest >= shy && b.y < .9 && Math.hypot(b.vx, b.vz) < mix(5, 16, s)) { a.plan = aim; a.wind = aim.kind === 'shot' ? mix(.48, .2, s) : .22; a.leap = a.wind + .35; this.say('wind', { key: a.key, kind: aim.kind }); }
        } else if (h) { tx = h.x - d * 1.15; tz = h.z + .55; look = b; max = 4.5; }
        else if (inPlay && this.rally(team) && (b.x - d * 2) * d < 0) { tx = d * 5.2; tz = (b.z > 0 ? -1 : 1) * 1.3; look = b; } // a side that is behind keeps one waiting up front
        else if (inPlay) { tx = clamp(b.x * .55 + d * (a.i ? 2.4 : -1.4), -L + 2.2, L - 2.2); tz = clamp((b.z > 0 ? -1 : 1) * 2.2 + Math.sin(this.time * .5 + a.i * 3 + team) * .7, -W + 1, W - 1); look = b; max *= .75; }
        const dx = tx - a.x, dz = tz - a.z, dist = Math.hypot(dx, dz), go = Math.min(max, dist * 3.2), k = 1 - Math.exp(-dt * 6); a.vx += ((dist > .12 ? dx / dist * go : 0) - a.vx) * k; a.vz += ((dist > .12 ? dz / dist * go : 0) - a.vz) * k;
        for (const o of this.animals) if (o !== a) { const ex = a.x - o.x, ez = a.z - o.z, e = Math.hypot(ex, ez); if (e < 1.35 && e > .01) { a.vx += ex / e * (1.35 - e) * 14 * dt; a.vz += ez / e * (1.35 - e) * 14 * dt; } }
        if (inPlay) { const ex = a.x - b.x, ez = a.z - b.z, e = Math.hypot(ex, ez); if (e < .95 && e > .01) { a.x += ex / e * (.95 - e) * Math.min(1, dt * 12); a.z += ez / e * (.95 - e) * Math.min(1, dt * 12); } } // animals give way, so they can never trap the ball
        a.x = clamp(a.x + a.vx * dt, -L - 3, L + 3); a.z = clamp(a.z + a.vz * dt, -W + .5, W - .4); a.pace = Math.hypot(a.vx, a.vz);
        const want = a.pace > .7 ? Math.atan2(-a.vz, a.vx) : look ? Math.atan2(-(look.z - a.z), look.x - a.x) : team ? Math.PI : 0; let turn = (want - a.face) % (Math.PI * 2); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2; a.face += turn * Math.min(1, dt * 8);
      }
    }
  }
  rally(team) { return this.phase === 'play' && team !== this.solo && this.score[1 - team] - this.score[team] >= 1 + (this.solo < 0); }
  sinceTouch() { let t = 9; for (const h of this.hands.values()) if (h.cool > -2) t = Math.min(t, .28 - h.cool); return t; }
  // In the dark the animals only step in when the players seem lost.
  wantsHelp(team) { return this.ring && this.lull > 5 && (this.ball.x < 0 ? 0 : 1) === team; }
  plan(a, s, d) {
    if (this.phase === 'dark') return { kind: 'pass', x: this.ring?.x ?? 0, z: this.ring?.z ?? 0 };
    const b = this.ball, left = d * L - b.x, h = this.friend(a.team, b.x, b.z, 2.2, 10); if (h && (Math.abs(left) > 4.5 || this.chain.n < CHARGE)) return { kind: 'pass', x: h.x, z: h.z, hand: h.id };
    const lead = this.score[a.team] - this.score[1 - a.team], modest = a.team === this.solo && lead >= 1;
    if (!modest && Math.abs(left) < (lead <= -1 ? 12.5 : mix(5.5, 9.5, s))) { a.side ??= this.random() < .5 ? -1 : 1; return { kind: 'shot', x: d * (L + .6), z: a.side * GOAL * mix(.2, .66, s) }; }
    const m = this.animals.find(o => o.team === a.team && o !== a); if ((m.x - b.x) * d > 2) return { kind: 'pass', x: m.x + d * .8, z: m.z }; if (modest) return { kind: 'run', x: b.x + d, z: b.z > 0 ? -W : W }; return { kind: 'run', x: b.x + d * 4, z: clamp(b.z * .6, -W, W) };
  }
  kick(a, aim, s, d) {
    const b = this.ball, miss = (this.random() - .5) * mix(3.4, .7, s), dx = aim.x - b.x, dz = aim.z - b.z + (aim.kind === 'shot' ? miss : miss * .25), l = Math.hypot(dx, dz) || 1; let v = aim.kind === 'shot' ? mix(5.8, 15.5, s) : aim.kind === 'run' ? mix(3.4, 5, s) : 0;
    if (v) { b.vx = dx / l * v; b.vz = dz / l * v; b.curl = 0; } else v = this.send(b.x + dx, b.z + dz); b.vy = aim.kind === 'shot' ? 2.6 : 1.2; a.cool = mix(1.8, .55, s); a.wind = 0; a.side = null; this.link(a.team, a.key); this.say('boot', { key: a.key, team: a.team, kind: aim.kind, x: b.x, y: b.y, z: b.z, power: sm(v, 3, 16) });
  }
}
