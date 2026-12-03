// Rules of Don't Drop the Dragon. No graphics and no sound: the view reads the state and
// the list of events. Positions are on the wall itself: 10 units tall, y up, centre 0,0.
// Side 0 is the crystal ledge on the left, side 1 the mushroom ledge on the right.
//
// Every touch that sends the dragon across lays stones in a bridge of light that belongs to
// both sides. A full bridge grows the dragon. A dragon that lands twice on a ledge has been
// dropped: the bridge loses two stones and the other side lights a lantern.
import { REACH } from '../core/reach.js';

export const VIEW = 10, TOP = (.5 - REACH) * VIEW, FLOOR = -3.3, R = .78, HAND = .58, NEAR = 1.25; // NEAR: how much bigger it looks at the front of its swing
export const CEIL = TOP - R * NEAR - .03;                       // highest its centre may go
export const STONES = [14, 17, 20], LAMPS = 10, LATE = 62;      // stones per bridge; seconds until a slow bridge gets help
export const INTRO = 7.5, DROP = 3.1, BLOOM = 3.4, REVEAL = 3.2, FINALE = 38;
export const LEAD = .12, WEB = 3.4, WEB_R = .28, CRADLE = [1.2, 1.05, .9], QUICKEST = 1.15, HOT = 6;
const SLOW = [2.6, 2.45, 2.3], FAST = [1.85, 1.65, 1.5], FALL = 2.3, IDLE = 25;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const sign = side => side ? 1 : -1;

// Shortest distance between two segments p-q and a-b.
export function segments(px, py, qx, qy, ax, ay, bx, by) {
  const ux = qx - px, uy = qy - py, vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, den = ux * vy - uy * vx;
  if (Math.abs(den) > 1e-9) { const s = (vx * wy - vy * wx) / den, t = (ux * wy - uy * wx) / den; if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return 0; }
  return Math.min(toSegment(px, py, ax, ay, bx, by).d, toSegment(qx, qy, ax, ay, bx, by).d, toSegment(ax, ay, px, py, qx, qy).d, toSegment(bx, by, px, py, qx, qy).d);
}
export function toSegment(x, y, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l > 1e-12 ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0; return { d: Math.hypot(x - ax - dx * k, y - ay - dy * k), k }; }

export class Match {
  constructor({ width = () => VIEW * 16 / 9, random = Math.random } = {}) { this.widthOf = width; this.random = random; this.events = []; this.hands = new Map(); this.time = 0; this.reset(); this.enter('intro'); }
  get W() { return this.widthOf(); }
  // Where the dragon may come down on a side: not past the ledge's inner rim, not off screen.
  near() { return this.W * .165; } far() { return this.W / 2 - R - .55; }
  reset() {
    this.lamps = [0, 0]; this.act = 0; this.stones = []; this.actT = 0; this.rally = 0; this.best = 0; this.warm = 0; this.count = [0, 0]; this.away = [9, 9]; this.missed = [0, 0]; this.fair = [1, 1]; this.help = [0, 0]; this.idle = 0; this.over = false; this.crossings = 0; this.drops = 0; this.webs = [];
    this.ball = { x: 0, y: -.9, px: 0, py: -.9, vx: 0, vy: 0, z: 0, mode: 'float', owner: -1, from: -1, t: 0, T: 1, touches: 0, bounces: 0, held: null, charge: 0, power: 0, warm: false, lastId: null, path: null, shown: true, age: 0 };
    this.guards = [0, 1].map(side => ({ side, x: sign(side) * (this.W / 2 - 2.6), y: 0, plan: null, joy: 0, sad: 0, act: 'idle', actT: 0, busy: 0 }));
  }
  say(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 200) this.events.shift(); }
  enter(phase) { this.phase = phase; this.t = 0; this.say('phase', { phase }); }
  get need() { return STONES[Math.min(2, this.act)]; }
  // A rally heats up crossing by crossing and cools when it breaks, so it finds everyone's level.
  get heat() { return clamp((this.rally - 2) * .05, 0, .5); }
  get hot() { return this.rally >= HOT; } // too lively to hold: now it has to be batted, or caught in a web
  get late() { return this.actT > LATE; }
  get winner() { return this.lamps[0] === this.lamps[1] ? -1 : this.lamps[0] > this.lamps[1] ? 0 : 1; }

  // hands: smoothed points {id, x, y}, 0..1 from the top left of the screen.
  update(dt, hands = []) {
    if (!(dt > 0)) return; dt = Math.min(dt, .1); this.time += dt; this.t += dt; this.follow(dt, hands); this.referee(dt); this.story(dt);
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { this.fly(h); if (this.phase === 'play') { this.touch(i / n, (i + 1) / n); this.keep(h); } }
    for (const g of this.guards) { g.actT += dt; g.joy = Math.max(0, g.joy - dt); g.sad = Math.max(0, g.sad - dt); }
    const b = this.ball; if (![b.x, b.y, b.vx, b.vy].every(Number.isFinite)) { Object.assign(b, { x: 0, y: -.9, px: 0, py: -.9, vx: 0, vy: 0 }); if (this.phase === 'play') this.serve(0); }
  }
  follow(dt, list) {
    const seen = new Set(), W = this.W;
    for (const p of list) {
      const x = (p.x - .5) * W, y = (.5 - p.y) * VIEW; seen.add(p.id); let h = this.hands.get(p.id);
      if (!h) this.hands.set(p.id, h = { id: p.id, x, y, px: x, py: y, vx: 0, vy: 0, speed: 0, still: 0, age: 0, side: x < 0 ? 0 : 1, lx: 0, ly: 0 });
      h.px = h.x; h.py = h.y; h.x = x; h.y = y; h.age += dt; const k = 1 - Math.exp(-dt * 22); h.vx += ((x - h.px) / dt - h.vx) * k; h.vy += ((y - h.py) / dt - h.vy) * k; h.speed = Math.hypot(h.vx, h.vy); h.still = h.speed < 1.5 ? h.still + dt : 0; if (Math.abs(x) > .35) h.side = x < 0 ? 0 : 1;
      // Camera and projector run late, so a moving hand counts a little ahead of itself.
      const l = h.speed > 2 ? Math.min(LEAD, 1 / h.speed) : 0; h.lx = h.vx * l; h.ly = h.vy * l;
    }
    for (const id of this.hands.keys()) if (!seen.has(id)) this.hands.delete(id);
    this.idle = list.length ? 0 : this.idle + dt; const all = this.all = [...this.hands.values()]; this.webs = [];
    for (const s of [0, 1]) {
      const own = all.filter(h => h.side === s); this.away[s] = own.length ? 0 : this.away[s] + dt; this.count[s] += (own.length - this.count[s]) * (1 - Math.exp(-dt / 2.5));
      const mine = own.filter(h => h.age > .2).sort((a, b) => a.x - b.x); for (let i = 1; i < mine.length; i++) { const a = mine[i - 1], b = mine[i], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 1.1 && d < WEB * this.fair[s]) this.webs.push({ side: s, a, b, d }); }
    }
  }
  human(side) { return this.away[side] < 1.6; }
  // Fewer hands, fewer lanterns or a run of bad luck all mean more help: bigger hands,
  // slower arrivals, and a guardian that dives in more often.
  referee() {
    const [a, b] = this.count.map(c => Math.max(.8, c));
    for (const s of [0, 1]) { const mine = s ? b : a, other = s ? a : b, behind = this.lamps[1 - s] - this.lamps[s], guest = this.human(s) && this.human(1 - s); this.help[s] = clamp(.2 * behind + .17 * this.missed[s] + (guest ? .32 * clamp((other - mine) / other, 0, 1) : 0), 0, 1); this.fair[s] = clamp((guest ? Math.sqrt(other / mine) : 1) * (1 + .22 * this.help[s]), .86, 1.5); }
  }

  // ---- the evening -------------------------------------------------------
  story(dt) {
    const b = this.ball, p = this.phase;
    if (p === 'intro') { b.mode = 'float'; b.x = 0; const f = sm(this.t, INTRO - 3.6, INTRO - .7); b.shown = this.t > INTRO - 3.7; b.y = mix(9, -.9, f); if (this.t > INTRO) this.enter('ready'); }
    else if (p === 'ready') {
      // It drifts towards any hand, so even a hand that only wanders soon meets it.
      let best = null, d = 99; for (const h of this.all) { const q = Math.hypot(h.x - b.x, h.y - b.y); if (q < d) { d = q; best = h; } }
      const gx = best ? clamp(best.x, -this.W * .3, this.W * .3) : 0, gy = best ? clamp(best.y, FLOOR + R + .5, CEIL) : -.9 + Math.sin(this.time * 1.1) * .16, q = Math.hypot(gx - b.x, gy - b.y), v = best ? 1.5 + sm(this.t, 0, 4) : 1.2, k = Math.min(1, v * dt / Math.max(q, .001)); b.x += (gx - b.x) * k; b.y += (gy - b.y) * k;
      if (best && best.age > .15 && d < R + HAND) { this.say('start'); const s = best.x < 0 ? 0 : 1; b.owner = s; this.enter('play'); this.rally = -1; this.launch(s, { power: .1, depth: .45, height: .7, who: best }); }
    }
    else if (p === 'play') { this.actT += dt; if (this.idle > IDLE) { this.reset(); this.enter('ready'); } }
    else if (p === 'drop') {
      const s = sign(this.loser); if (this.t < 1.55) { b.vx += (-s * 3 - b.vx) * Math.min(1, dt * 3); b.x += b.vx * dt; if (Math.abs(b.x) < this.W * .19 || b.x * s < 0) { b.vy -= 9 * dt; b.y += b.vy * dt; } else b.vy = 0; b.spin = -b.vx; b.mode = 'fallen'; }
      else { b.mode = 'rise'; const f = sm(this.t, 1.6, DROP); b.x = mix(b.x, 0, Math.min(1, dt * 5)); b.y = mix(-6.6, -1.1, f); b.vx = b.vy = 0; if (this.t >= DROP) { this.enter('play'); this.serve(this.loser); } }
    }
    else if (p === 'bloom') { this.drift(dt); if (this.t > BLOOM) { if (this.act >= 2 || this.over) { this.act = 3; this.enter('finale'); } else { this.warm = 0; this.enter('warm'); } } }
    else if (p === 'warm') { this.drift(dt); const was = this.warm; this.warm = Math.min(1, this.warm + dt * (.095 + .035 * Math.min(4, this.all.length))); if (this.warm >= 1 && was < 1) { this.act++; this.stones = []; this.actT = 0; this.say('grow', { act: this.act }); this.enter('reveal'); } }
    else if (p === 'reveal') { this.drift(dt); if (this.t > REVEAL) { this.enter('play'); this.serve(this.winner < 0 ? (this.random() < .5 ? 0 : 1) : 1 - this.winner); } }
    else if (p === 'finale') { this.drift(dt); if (this.t > FINALE) { this.reset(); this.enter('intro'); } }
  }
  drift(dt) { const b = this.ball, k = 1 - Math.exp(-dt * 2.2); b.mode = 'float'; b.held = null; b.owner = -1; b.x += (0 - b.x) * k; b.y += (-.75 + Math.sin(this.time * 1.2) * .12 - b.y) * k; b.z += (0 - b.z) * k; b.vx = b.vy = 0; }

  // ---- flight ------------------------------------------------------------
  // The whole flight is known from the first moment, so the view can show where it will land.
  go(x1, y1, peak, T, o = {}) {
    const b = this.ball, y0 = Math.min(b.y, CEIL), x0 = b.x; y1 = Math.min(y1, CEIL); let h = Math.max(.12, peak - (y0 + y1) / 2);
    for (let i = 0; i < 30 && top(y0, y1, h) > CEIL; i++) h *= .88; if (top(y0, y1, h) > CEIL) h = 0;
    Object.assign(b, { mode: 'fly', t: 0, T, path: { x0, y0, x1, y1, h }, swing: o.swing ?? 0, held: null, charge: 0, age: 0 }); this.at(0);
  }
  at(u) { const b = this.ball, q = b.path, s = this.act === 1 ? u + .34 * Math.sin(u * Math.PI * 2) / (Math.PI * 2) : u; b.x = mix(q.x0, q.x1, s); b.y = mix(q.y0, q.y1, s) + 4 * q.h * s * (1 - s); b.z = b.swing * Math.sin(Math.PI * Math.min(1, u)); }
  fly(h) {
    const b = this.ball; b.px = b.x; b.py = b.y; b.age += h; if (this.phase !== 'play') return;
    if (b.mode === 'cradle') return this.cradle(h); if (b.mode !== 'fly') return;
    b.t += h; if (b.t <= b.T) { this.at(b.t / b.T); b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h; }
    else { b.z *= Math.exp(-h * 8); b.vx *= Math.exp(-h * 2.6); b.vy = Math.max(b.vy - 5 * h, -FALL * (1 - .25 * this.help[Math.max(0, b.owner)])); b.x = clamp(b.x + b.vx * h, -this.far(), this.far()); b.y += b.vy * h; }
    if (b.y <= FLOOR + R && b.owner >= 0) { b.y = FLOOR + R; b.bounces++; const s = b.owner; if (b.bounces < 2) { this.say('boing', { side: s, x: b.x, y: b.y }); this.go(clamp(b.x + (this.random() - .5) * .8, -this.far(), this.far()), FLOOR + R + .5, FLOOR + R + 1.75 - 1.4 * this.heat, 1.35 - .9 * this.heat); this.second(s); } else this.drop(s); }
  }
  // power 0..1 speeds it up, depth 0..1 sends it deep, height 0..1 lobs it.
  launch(from, { power = 0, depth = .5, height = .5, warm = false, who = null, kind = 'bat', aim = null } = {}) {
    const b = this.ball, to = 1 - from, act = Math.min(2, this.act), x1 = sign(to) * clamp(aim ?? mix(this.near(), this.far(), depth + (this.random() - .5) * .5), this.near(), this.far()), far = Math.abs(x1 - b.x) / (this.W * .55);
    const T = Math.max(QUICKEST, mix(SLOW[act], FAST[act], power) * mix(1, Math.sqrt(far), .6) * (1 - this.heat) * (1 + .3 * this.help[to])), peak = mix(-.15, CEIL, clamp(height - power * .45, 0, 1));
    this.missed[from] = 0; b.from = from; b.owner = to; b.touches = 0; b.bounces = 0; b.power = power; b.warm = warm; b.lastId = who?.id ?? null; this.go(x1, mix(-1.35, -.65, height), peak, T, { swing: (this.crossings % 2 ? 1 : -.8) * mix(2.9, 1.2, power) }); this.say('hit', { side: from, x: b.x, y: b.y, power, warm, kind, rally: this.rally + 1 }); this.cross(from, warm); if (this.phase === 'play') this.plan(to);
  }
  // A crossing counts for both sides: that is the whole idea.
  cross(side, warm) {
    this.rally++; if (this.rally < 1) return; this.crossings++; this.best = Math.max(this.best, this.rally); const n = Math.min(this.need - this.stones.length, (warm ? 2 : 1) * (this.late ? 2 : 1)); for (let i = 0; i < n; i++) this.stones.push(side); this.say('stone', { side, n, total: this.stones.length, rally: this.rally });
    if (this.stones.length >= this.need) this.complete();
  }
  complete() { this.lamps = this.lamps.map(l => Math.min(LAMPS, l + 1)); for (const g of this.guards) { g.joy = 4; g.plan = null; } this.say('bridge', { act: this.act }); this.enter('bloom'); }
  serve(side) { const b = this.ball; this.rally = 0; Object.assign(b, { owner: side, from: -1, touches: 0, bounces: 0, power: 0, warm: false, lastId: null, vx: 0, vy: 0, shown: true }); this.go(sign(side) * mix(this.near(), this.far(), .3 + .3 * this.random()), -1, .3, 2.5, { swing: 1.5 }); this.say('serve', { side }); this.plan(side); }
  drop(side) {
    const b = this.ball, won = 1 - side, n = this.act >= 2 ? 2 : 1, lost = this.late ? 0 : Math.min(2, this.stones.length); b.held = null; b.z = 0; b.vy = 0; b.vx = 0; b.owner = -1; this.drops++; this.loser = side; this.missed[side]++; this.missed[won] = 0; this.lamps[won] = Math.min(LAMPS, this.lamps[won] + n); for (let i = 0; i < lost; i++) this.stones.pop(); this.guards[won].joy = 2.6; this.guards[side].sad = 2.6; this.guards.forEach(g => g.plan = null); this.say('drop', { side, won, n, lost, x: b.x, rally: this.rally }); this.rally = 0;
    // A full string of lanterns lights the rest of the bridge by itself.
    if (this.lamps[won] >= LAMPS) { this.over = true; this.stones = Array.from({ length: this.need }, (_, i) => this.stones[i] ?? i % 2); this.say('bridge', { act: this.act }); this.enter('bloom'); } else this.enter('drop');
  }

  // ---- hands -------------------------------------------------------------
  touch(f0, f1) {
    const b = this.ball; if (b.mode !== 'fly' || b.owner < 0 || b.age < .3) return; const s = b.owner; if (b.x * sign(s) < -.15) return;
    const at = (h, f) => [mix(h.px, h.x, f), mix(h.py, h.y, f)]; let best = null, bd = 9;
    for (const h of this.all) {
      if (h.side !== s || h.age < .08 || (h.id === b.lastId && b.age < .55)) continue; const [ax, ay] = at(h, f0), [cx, cy] = at(h, f1), d = segments(b.px - ax, b.py - ay, b.x - cx, b.y - cy, 0, 0, h.lx, h.ly); if (d < R + HAND * this.fair[s] && d < bd) { bd = d; best = h; }
    }
    for (const w of this.webs) {
      if (w.side !== s) continue; const [ax, ay] = at(w.a, f0), [bx, by] = at(w.b, f0), [cx, cy] = at(w.a, f1), [dx, dy] = at(w.b, f1), mx = (cx - ax + dx - bx) / 2, my = (cy - ay + dy - by) / 2, d = segments(b.px + mx, b.py + my, b.x, b.y, cx, cy, dx, dy), k = toSegment(b.x, b.y, cx, cy, dx, dy).k;
      if (d < R + WEB_R && (!best || (k > .22 && k < .78))) return this.spring(w, k);
    }
    if (best) this.strike(best);
  }
  // Two hands hold a web of light between them. It throws the dragon high and gently.
  spring(w, k) { this.say('spring', { side: w.side, x: this.ball.x, y: this.ball.y, k, a: w.a.id, b: w.b.id }); this.launch(w.side, { power: clamp((w.a.speed + w.b.speed) / 30, 0, .4), depth: mix(.35, .75, this.random()), height: 1, warm: true, who: w.a, kind: 'web' }); }
  strike(h) {
    const b = this.ball, s = b.owner, out = -sign(s), team = b.touches > 0 && h.id !== b.lastId;
    if (h.still > .25 && h.age > .4 && b.power < .85 && !this.hot) { Object.assign(b, { mode: 'cradle', held: h.id, charge: 0, age: 0, vx: 0, vy: 0 }); this.say('cradle', { side: s, x: b.x, y: b.y }); return; }
    const mates = this.all.filter(o => o.side === s && o.id !== h.id);
    if (mates.length && b.touches < 2 && h.vy > 3.5 && h.vy > Math.abs(h.vx) * 1.4) { const m = mates.reduce((a, c) => Math.abs(c.x - b.x) > Math.abs(a.x - b.x) ? c : a); b.touches++; b.bounces = 0; b.lastId = h.id; this.go(sign(s) * clamp(Math.abs(m.x), this.near() * .75, this.far()), -.8, CEIL, 1.45); this.say('pass', { side: s, x: b.x, y: b.y, n: b.touches }); return; }
    // Speed sets pace, a sideways swing sends it deep, hitting it from below lifts it.
    const power = sm(h.speed, 3, 14), under = clamp((b.y - h.y) / (R + HAND), -1, 1); this.launch(s, { power, depth: clamp(.42 + h.vx * out * .035 + (h.x - b.x) * -out * .12, 0, 1), height: clamp(.55 + under * .35 + h.vy * .03, 0, 1), warm: team, who: h, kind: team ? 'team' : 'bat' });
  }
  cradle(h) {
    const b = this.ball, g = b.held === 'guard' ? this.guards[b.owner] : null, o = g || this.hands.get(b.held), s = b.owner, inner = this.W * .09;
    if (!o) return this.launch(s, { height: .6, depth: .45 });
    b.charge += h / CRADLE[Math.min(2, this.act)]; const k = 1 - Math.exp(-h * 14), tx = clamp(o.x * sign(s), inner, this.far()) * sign(s), ty = clamp(o.y + R * .5, FLOOR + R, CEIL); b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z *= Math.exp(-h * 6); b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h;
    if (!g && b.charge > .2 && o.speed > 6) return this.launch(s, { power: sm(o.speed, 4, 15), depth: clamp(.45 - o.vx * sign(s) * .035, 0, 1), height: clamp(.5 + o.vy * .04, 0, 1), warm: b.charge > .6, who: o, kind: 'throw' });
    if (b.charge >= 1) { this.say('warmed', { side: s }); this.launch(s, { power: 0, depth: .35 + .3 * this.random(), height: .9, warm: true, who: g ? null : o, kind: 'cradle', aim: g ? this.target(s) : null }); }
  }

  // ---- guardians ---------------------------------------------------------
  // An empty side is played by its guardian. It is good enough to keep a rally alive, gets
  // sloppy when it leads and sharper when it trails, and never hits harder than the child can return.
  skill(side) { const lead = this.lamps[side] - this.lamps[1 - side], b = this.ball; return clamp(.9 - .13 * lead - .12 * b.power - .16 * this.missed[1 - side] - .012 * Math.max(0, this.rally - 12) + (this.rally < 2 ? .25 : 0), .12, .97); }
  target(side) { const them = this.all.filter(h => h.side !== side), lead = this.lamps[1 - side] - this.lamps[side], h = them.length ? them[Math.floor(this.random() * them.length)] : null, spread = clamp(.9 + .55 * lead, .5, 3); return clamp(h ? Math.abs(h.x) + (this.random() - .5) * 2 * spread : mix(this.near(), this.far(), .2 + .6 * this.random()), this.near(), this.far()); }
  plan(side) {
    const g = this.guards[side], b = this.ball; g.plan = null; this.guards[1 - side].plan = null; if (this.human(side)) return; const good = this.random() < this.skill(side), r = this.random();
    g.plan = { good, kind: good ? (r < .3 && !this.hot ? 'cradle' : r < .55 ? 'head' : 'bat') : (r < .45 ? 'whiff' : 'doze'), at: b.T * (good ? .94 + .12 * this.random() : 1.02), x: b.path.x1, y: b.path.y1, done: false }; this.say('plan', { side, kind: g.plan.kind });
  }
  // After the first landing a guardian may still dive in, also for children who need it.
  second(side) { const b = this.ball, g = this.guards[side], person = this.human(side), p = person ? clamp(.08 + .6 * this.help[side], 0, .65) : clamp(this.skill(side) * .5, .05, .5); g.plan = this.random() < p ? { good: true, save: true, kind: 'save', at: b.T * .8, x: this.ball.path.x1, y: FLOOR + R + 1.2, done: false } : null; }
  keep(h) {
    const b = this.ball; if (b.mode !== 'fly' || b.owner < 0) return; const g = this.guards[b.owner], p = g.plan; if (!p || p.done) return;
    if (!p.save && this.human(b.owner) && b.t < p.at - .25) { g.plan = null; return; } // a child has stepped up
    if (b.t < p.at) return; p.done = true; g.act = p.kind; g.actT = 0; g.x = b.x; g.y = b.y - R * .5; if (!p.good) { this.say('whiff', { side: g.side, kind: p.kind }); return; }
    if (p.kind === 'cradle') { Object.assign(b, { mode: 'cradle', held: 'guard', charge: 0, age: 0 }); this.say('cradle', { side: g.side, x: b.x, y: b.y, guard: true }); return; }
    const lead = clamp(this.lamps[1 - g.side] - this.lamps[g.side], 0, 4); if (p.save) this.say('save', { side: g.side, x: b.x, y: b.y });
    this.launch(g.side, { power: p.save ? 0 : clamp(this.random() * .3 + .07 * lead + .08 * this.act, 0, .6), height: .45 + .5 * this.random(), kind: 'guard', aim: this.target(g.side) });
  }
}
function top(y0, y1, h) { if (h <= 0) return Math.max(y0, y1); const s = clamp((y1 - y0 + 4 * h) / (8 * h), 0, 1); return mix(y0, y1, s) + 4 * h * s * (1 - s); }
