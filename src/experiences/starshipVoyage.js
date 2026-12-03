// The story and rules of Carry the Sun, without any drawing, so it can be tested.
// Positions are screen fractions (y down). Distances are in screen heights.
import { REACH } from '../core/reach.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, k) => a + (b - a) * clamp(k);
export const GLOBE = { x: .5, y: .715, r: .135 };
export const LEVERS = [{ x: .115, top: .585, bottom: .86 }, { x: .885, top: .585, bottom: .86 }];
export const PADS = [.255, .37, .63, .745].map(x => ({ x, y: .845 }));
export const LEAK_SPOTS = [[.2, .5], [.3, .42], [.385, .53], [.5, .425], [.615, .53], [.7, .42], [.8, .5]].map(([x, y]) => ({ x, y }));
// Cables tear off their clips and float up over the glass; a hand leads the spark home.
export const CABLES = [
  [[.205, .64], [.21, .45], [.3, .42], [.33, .58], [.42, .5], [.43, .64]], [[.795, .64], [.79, .45], [.7, .42], [.67, .58], [.58, .5], [.57, .64]],
  [[.21, .64], [.19, .5], [.25, .41], [.35, .47], [.27, .57], [.4, .64]], [[.79, .64], [.81, .5], [.75, .41], [.65, .47], [.73, .57], [.6, .64]],
];
export function cablePoint(points, t) { // Catmull-Rom through the control points
  const n = points.length - 1, f = clamp(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, p = k => points[clamp(i + k, 0, n)], [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
  return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3));
}
export const PANEL = { cols: 14, rows: 6 }, FROST = { cols: 32, rows: 18 };
const WINDOW_BOTTOM = .62, TOUCH = .105;

// How many things may go wrong at once: one child finishes, five are busy.
export const capacity = crew => Math.min(5, 1 + Math.floor(crew / 2));
export const padsNeeded = crew => crew >= 4 ? 4 : crew >= 2 ? 3 : 2;
export const leversNeeded = crew => crew >= 2 ? 2 : 1;

export const ACTS = {
  belt: { length: 64, next: 'comet', kinds: ['leak', 'engine'], gates: 7.5 },
  comet: { length: 50, next: 'storm', kinds: ['cable', 'leak', 'engine'], gates: 0 },
  storm: { length: 60, next: 'hollow', kinds: ['shield', 'cable', 'leak', 'engine'], gates: 11 },
  hollow: { length: 46, next: 'dark', kinds: ['leak', 'cable'], gates: 0 },
};
const FIXED = { open: 5, liftoff: 11, surge: 8, arrive: 9, dawn: 40, rest: 6, fall: 9 };
const AFTER = { open: 'launch', liftoff: 'belt', surge: 'arrive', arrive: 'lift', dawn: 'rest', rest: 'wake', fall: 'stranded' };
const WAITING = new Set(['wake', 'launch', 'stranded', 'lift', 'relaunch']);

export class Voyage {
  constructor({ aspect = 16 / 9, random = Math.random } = {}) { this.aspect = aspect; this.random = random; this.reset(); }
  reset() {
    Object.assign(this, { time: 0, hull: 1, joy: .5, crewF: 0, crew: 1, crashes: 0, steer: 0, resume: 'belt', problems: [], patches: [], events: [], id: 0, idle: 0, thrust: 1, focus: null, gates: [], fixed: 0, give: 0, escape: .35, sun: { x: GLOBE.x, y: GLOBE.y, held: 0 }, opened: 0 });
    this.levers = LEVERS.map(() => ({ level: 0, hold: 0, grip: 0, locked: false })); this.panel = new Float32Array(PANEL.cols * PANEL.rows); this.frost = new Float32Array(FROST.cols * FROST.rows); this.seen = new Set();
    this.enter('wake'); return this;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  dist(a, x, y) { return Math.hypot((a.x - x) * this.aspect, a.y - y); }
  // Number of hands within r of a point.
  near(x, y, r = TOUCH) { let n = 0; for (const h of this.hands) if (this.dist(h, x, y) < r) n++; return n; }
  enter(phase) {
    this.phase = phase; this.t = 0; this.tries = 0; this.act = ACTS[phase] || null; this.problems = []; this.gates = []; this.cool = 4; this.gateT = 5; this.travel = 0;
    for (const l of this.levers) { l.hold = 0; l.grip = 0; }
    if (phase === 'wake') { this.panel.fill(0); this.awake = 0; this.frost.fill(0); this.hull = 1; this.patches = []; this.crashes = 0; this.joy = .4; this.give = 0; this.opened = 0; this.resume = 'belt'; this.seen.clear(); Object.assign(this.sun, { x: GLOBE.x, y: GLOBE.y, held: 0 }); }
    if (phase === 'launch' || phase === 'relaunch') for (const l of this.levers) { l.level = 0; l.locked = false; }
    if (this.act) { this.resume = this.act.next === 'dark' ? 'arrive' : this.act.next; for (const l of this.levers) { l.level = 1; l.locked = true; } }
    if (phase === 'hollow') { this.escape = .35; for (const l of this.levers) l.locked = false; }
    if (phase === 'dark') this.give = 0;
    if (phase === 'stranded') { this.frost.fill(1); this.warm = 0; for (const l of this.levers) { l.level = 0; l.locked = false; } }
    if (phase === 'lift') Object.assign(this.sun, { x: GLOBE.x, y: GLOBE.y, held: 0, free: 0 });
    this.emit('phase', { phase });
  }
  // Hands are here but nobody has worked it out: after `from` seconds the ship starts
  // to help, fully by `to`. No waiting scene may ever need the right idea to continue.
  help(from, to) { return this.hands.length ? clamp((this.tries - from) / (to - from)) : 0; }
  get intensity() { return [1, .5, .3][Math.min(2, this.crashes)]; } // mercy after a crash
  update(dt, hands = []) {
    this.hands = hands; this.time += dt; this.t += dt; const n = hands.length;
    this.crewF += (n - this.crewF) * Math.min(1, dt / (n > this.crewF ? 1.5 : 12)); this.crew = Math.max(1, Math.round(this.crewF)); this.idle = n ? 0 : this.idle + dt; if (n) this.tries += dt;
    this.engaged = new Set(); const step = this[this.phase]; if (step) step.call(this, dt);
    else if (this.act) this.fly(dt);
    if (FIXED[this.phase] && this.t >= FIXED[this.phase]) this.enter(this.phase === 'liftoff' && this.crashes ? this.resume : AFTER[this.phase]);
    if (this.phase !== 'comet' && this.phase !== 'stranded') for (let i = 0; i < this.frost.length; i++) if (this.frost[i]) this.frost[i] = Math.max(0, this.frost[i] - dt * .22);
    // A ship left alone waits politely, then goes back to sleep for the next crew.
    if (WAITING.has(this.phase) && this.phase !== 'wake' && this.idle > 75) this.enter('wake');
    this.steerBy(dt); const events = this.events; this.events = []; return events;
  }
  steerBy(dt) {
    const free = this.hands.filter(h => !this.engaged.has(h)), can = this.act || this.phase === 'fall' || this.phase === 'liftoff' || this.phase === 'surge';
    let want = this.steer * Math.exp(-dt * .25); if (can && free.length) want = clamp(free.reduce((s, h) => s + (h.x - .5) * 2.7, 0) / free.length, -1, 1); if (!can) want = 0;
    this.steer = ease(this.steer, want, 1 - Math.exp(-dt * 2.6));
  }
  // --- waking, launching -----------------------------------------------------
  wake(dt) {
    const { cols, rows } = PANEL; let lit = 0; if (this.tries > 2) for (const i of [4 * cols + 6, 4 * cols + 7]) this.panel[i] = 1; // the sun's own lamps catch first
    for (let i = 0; i < this.panel.length; i++) {
      const x = (i % cols + .5) / cols, y = REACH + (Math.floor(i / cols) + .5) / rows * (1 - REACH), was = this.panel[i];
      const c = i % cols, near = (c && this.panel[i - 1] >= 1) || (c < cols - 1 && this.panel[i + 1] >= 1) || this.panel[i - cols] >= 1 || this.panel[i + cols] >= 1, spread = near && this.tries > 1.5 && this.idle < 3;
      if (was < 1 && spread) { this.panel[i] = Math.min(1, was + dt * (.08 + .06 * this.tries)); if (this.panel[i] >= 1) this.emit('panel', { x, y }); }
      if (was < 1 && this.near(x, y, .13)) { this.panel[i] = Math.min(1, was + dt * 5); if (this.panel[i] >= 1) this.emit('panel', { x, y }); } else if (was < 1 && !spread) this.panel[i] = Math.max(0, was - dt * .5);
      if (this.panel[i] >= 1) lit++;
    }
    this.awake = lit / this.panel.length / (.64 + .03 * Math.min(6, this.crew)); if (this.awake >= 1) { this.panel.fill(1); this.enter('open'); }
    else if (this.idle > 30 && lit) this.panel.fill(0);
  }
  grip(i, dt) { // a hand has to settle on the knob before it moves
    const l = this.levers[i], g = LEVERS[i], y = g.bottom + (g.top - g.bottom) * l.level; let hand = null, best = l.grip >= 1 ? .2 : TOUCH * 1.15;
    for (const h of this.hands) { const d = this.dist(h, g.x, l.grip >= 1 ? clamp(h.y, g.top - .06, g.bottom + .06) : y); if (d < best) { best = d; hand = h; } }
    if (hand) { this.engaged.add(hand); const had = l.grip; l.grip = Math.min(1, l.grip + dt * 4); if (had < 1 && l.grip >= 1) this.emit('grip', { x: g.x, y }); if (l.grip >= 1) l.level = ease(l.level, clamp((g.bottom - hand.y) / (g.bottom - g.top)), dt * 9); } else l.grip = 0;
    return l.grip >= 1;
  }
  raise(dt, after) {
    const need = leversNeeded(this.crew); let up = 0;
    this.levers.forEach((l, i) => { if (!this.grip(i, dt)) l.level = Math.max(this.help(7, 13), l.level - dt * .35); });
    if (need === 1) { const a = this.levers[0].level >= this.levers[1].level ? 0 : 1; const b = this.levers[1 - a]; if (b.grip < 1) b.level = ease(b.level, this.levers[a].level, dt * 5); }
    for (const l of this.levers) if (l.level > .8) up++;
    this.charge = clamp((this.charge || 0) + (up >= 2 || (need === 1 && up) || (up && this.help(7, 13) >= 1) ? dt / 2.6 : -dt * .4)); if (this.charge >= 1) { this.charge = 0; this.enter(after); }
  }
  launch(dt) { this.raise(dt, 'liftoff'); }
  relaunch(dt) { this.raise(dt, 'liftoff'); }
  // --- flying ----------------------------------------------------------------
  fly(dt) {
    const a = this.act, hollow = this.phase === 'hollow', slipped = this.problems.filter(p => p.kind === 'engine' || (p.kind === 'cable' && p.age > 8)).length;
    this.thrust = ease(this.thrust, slipped ? Math.max(.45, 1 - slipped * .28) : 1, dt); this.travel += dt * this.thrust;
    let harm = 0, worst = null, urgency = -1;
    for (const p of this.problems) { p.age += dt; this[p.kind](p, dt); const u = clamp(p.age / p.patience); p.alarm = u; if (!p.done) { harm += u > .22 ? .011 * (1 + u) : 0; if (u > urgency) { urgency = u; worst = p; } } }
    this.focus = worst; const left = this.problems.filter(p => p.done); this.problems = this.problems.filter(p => !p.done);
    for (const p of left) if (!p.failed) { this.fixed++; this.joy = Math.min(1, this.joy + .16); this.hull = Math.min(1, this.hull + .035); this.emit('fixed', { kind: p.kind, x: p.x, y: p.y }); this.cool = Math.max(this.cool, 5.5 / this.crew ** .8); }
    if (this.phase === 'comet') harm += this.freeze(dt);
    if (a.gates) this.course(dt);
    if (hollow) harm += this.pull(dt);
    const petting = this.near(GLOBE.x, GLOBE.y, GLOBE.r * 1.25); this.joy = clamp(this.joy + dt * (petting ? .07 : 0) - dt * this.problems.length * .012, .05, 1);
    if (!harm) this.hull = Math.min(1, this.hull + dt * (.006 + petting * .008)); else this.hurt(harm * dt / Math.sqrt(capacity(this.crew)));
    if (this.act !== a) return; this.direct(dt);
    if (hollow ? this.escape >= 1 || this.t > a.length : this.travel >= a.length) this.enter(a.next);
  }
  direct(dt) { // one new kind at a time first, then as many as this crew can carry
    const a = this.act, ramp = this.phase === 'belt' ? 1 + Math.floor(this.t / 18) : 1 + Math.floor(this.t / 9), limit = Math.min(this.phase === 'hollow' ? Math.max(0, capacity(this.crew) - leversNeeded(this.crew) + (this.crew > 4 ? 1 : 0)) : capacity(this.crew), ramp); this.cool -= dt;
    if (this.cool > 0 || this.problems.some(p => p.kind === 'shield') || this.problems.length >= limit || (this.phase !== 'hollow' && a.length - this.travel < 8)) return;
    const busy = new Set(this.problems.filter(p => p.kind !== 'leak').map(p => p.kind + (p.side ?? ''))); let kinds = a.kinds.filter(k => k === 'engine' ? !(busy.has('engine0') && busy.has('engine1')) : !busy.has(k));
    if (!kinds.length) return; const fresh = kinds.filter(k => !this.seen.has(k)); kinds = fresh.length ? [fresh[0]] : kinds;
    this.spawn(kinds[Math.floor(this.random() * kinds.length)]); this.cool = (4.5 + this.random() * 2) / this.crew ** .8;
  }
  spawn(kind, at) {
    const p = { id: ++this.id, kind, age: 0, alarm: 0, fix: 0, done: false, patience: this.crew === 1 ? 20 : 15 };
    if (kind === 'leak') { const clear = s => this.problems.every(q => q.kind === 'cable' ? q.path.every(c => this.dist(s, c[0], c[1]) > .1) : this.dist(s, q.x, q.y) > .24), free = LEAK_SPOTS.filter(clear), s = at || free[Math.floor(this.random() * free.length)]; if (!s) return null; Object.assign(p, { x: s.x, y: s.y, seed: this.random() * 9 }); }
    if (kind === 'cable') { const ok = CABLES.filter(c => this.problems.every(q => q.kind !== 'leak' || c.every(k => this.dist(q, k[0], k[1]) > .1))); if (!ok.length) return null; p.path = ok[Math.floor(this.random() * ok.length)]; [p.x, p.y] = p.path[0]; p.wait = 0; }
    if (kind === 'engine') { const free = [0, 1].filter(i => this.levers[i].locked); if (!free.length) return null; p.side = free[Math.floor(this.random() * free.length)]; p.x = LEVERS[p.side].x; p.y = LEVERS[p.side].bottom; Object.assign(this.levers[p.side], { locked: false, hold: 0, drop: 1 }); }
    if (kind === 'shield') { const n = padsNeeded(this.crew), order = n === 4 ? [0, 1, 2, 3] : n === 3 ? [0, 1, 3] : [1, 2]; p.pads = order.map(i => ({ i, fill: 0 })); p.x = .5; p.y = .85; p.patience = this.crew === 1 ? 22 : 17; p.drain = this.crew >= 4 ? 1 / 11 : this.crew >= 2 ? 1 / 18 : 0; }
    p.first = !this.seen.has(kind); this.seen.add(kind); this.problems.push(p); this.emit('trouble', { kind, x: p.x, y: p.y, first: p.first }); return p;
  }
  // Each repair is a different movement. Crossing one does nothing: all need time.
  cover(p, x, y, r = TOUCH) { let n = 0; for (const h of this.hands) if (this.dist(h, x, y) < r) { n++; this.engaged.add(h); } return n; }
  leak(p, dt) { const n = this.cover(p, p.x, p.y); p.held = n ? (p.held || 0) + dt : 0; p.fix = n && p.held > .25 ? p.fix + dt / 1.9 * (n > 1 ? 1.5 : 1) : Math.max(0, p.fix - dt * .25); if (p.fix >= 1) { p.done = true; this.patches = this.patches.filter(q => q.x !== p.x || q.y !== p.y); this.patches.push({ x: p.x, y: p.y, seed: p.seed }); if (this.patches.length > 4) this.patches.shift(); } }
  cable(p, dt) {
    const n = this.cover(p, p.x, p.y, .115); p.held = n ? (p.held || 0) + dt : 0; p.moving = p.held > .2;
    if (p.moving) { // the spark runs ahead of the hand, never away from it
      p.wait = 0; const next = cablePoint(p.path, p.fix + .03), d = Math.min(...this.hands.map(h => this.dist(h, next[0], next[1]))); p.fix += dt * .26 * clamp(1.5 - d / .1, .25, 1);
    } else if ((p.wait += dt) > 2.5) p.fix = Math.max(0, p.fix - dt * .04);
    [p.x, p.y] = cablePoint(p.path, p.fix); if (p.fix >= 1) p.done = true;
  }
  engine(p, dt) {
    const l = this.levers[p.side], g = LEVERS[p.side]; if (l.drop) { l.level = Math.max(0, l.level - dt * 2.4); if (l.level > 0) return; l.drop = 0; }
    if (!this.grip(p.side, dt)) l.level = Math.max(0, l.level - dt * .3); p.y = g.bottom + (g.top - g.bottom) * l.level;
    l.hold = l.level > .84 ? l.hold + dt : Math.max(0, l.hold - dt); p.fix = clamp(l.hold / .9); if (p.fix >= 1) { p.done = true; l.level = 1; l.locked = true; }
  }
  shield(p, dt) {
    let full = 0; for (const q of p.pads) { const s = PADS[q.i], n = this.cover(p, s.x, s.y); q.on = !!n; q.held = n ? (q.held || 0) + dt : 0; q.fill = n && q.held > .2 ? Math.min(1, q.fill + dt / 1.4) : q.fill >= 1 && !p.drain ? 1 : Math.max(0, q.fill - dt * (p.drain || .03)); if (q.fill > .96) full++; }
    p.fix = p.pads.reduce((s, q) => s + q.fill, 0) / p.pads.length; if (full === p.pads.length) { p.done = true; this.emit('shield'); return; }
    if (p.age >= p.patience) { p.done = p.failed = true; this.joy -= .2; this.emit('wave', { weak: 1 - p.fix }); this.impact(.1 + .08 * (1 - p.fix), this.random() * .6 + .2); }
  }
  hurt(v) { const floor = this.crashes >= 2 ? .12 : 0; this.hull = Math.max(floor, this.hull - v * this.intensity); if (this.hull <= 0) { this.crashes++; this.hull = .75; this.joy = .2; this.enter('fall'); } }
  impact(size, x) { this.emit('impact', { size, x }); this.joy = Math.max(.05, this.joy - .12); if (this.act && this.problems.length < capacity(this.crew) && this.problems.every(p => p.kind !== 'leak' || this.dist(p, x, .46) > .24)) { const s = [...LEAK_SPOTS].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (this.problems.every(p => this.dist(s, p.x, p.y) > .2)) this.spawn('leak', s); } this.hurt(size); }
  course(dt) { // a lane of drifting light shows the gap; leaning together steers into it
    const a = this.act, span = this.crew === 1 ? .45 : .7; this.gateT -= dt * this.thrust;
    if (this.gateT <= 0 && a.length - this.travel > 8) { const last = this.gates.at(-1)?.x ?? this.steer, x = clamp(-Math.sign(last || (this.random() - .5)) * (.25 + this.random() * span * .9), -span, span); this.gates.push({ id: ++this.id, x, z: 1, time: 7.5 }); this.gateT = a.gates * (1 + this.random() * .25); this.emit('gate', { x }); }
    for (const g of this.gates) { g.z -= dt * this.thrust / g.time; g.off = g.x - this.steer; if (g.z <= 0 && !g.done) { g.done = true; if (Math.abs(g.off) < .42) { this.joy = Math.min(1, this.joy + .1); this.emit('through', { x: g.x }); } else { this.impact(.055 + .03 * Math.min(1, Math.abs(g.off)), clamp(.5 + g.off * .35, .18, .82)); this.emit('missed'); } } }
    this.gates = this.gates.filter(g => !g.done);
  }
  // --- frost -----------------------------------------------------------------
  get coverage() { const { cols, rows } = FROST; let s = 0, n = 0; for (let r = Math.ceil(REACH * rows); r < Math.floor(WINDOW_BOTTOM * rows); r++) for (let c = 2; c < cols - 2; c++) { s += this.frost[r * cols + c]; n++; } return s / n; }
  wipe(dt, regrow) {
    const { cols, rows } = FROST, thaw = 1 - this.coverage; let wiped = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, x = (c + .5) / cols, y = (r + .5) / rows; let k = 0; for (const h of this.hands) { const d = this.dist(h, x, y); k = Math.max(k, clamp(1.6 - d / .075)); }
      if (k) { const was = this.frost[i]; this.frost[i] = Math.max(0, was - k * dt * (this.phase === 'stranded' ? 3 : 6)); wiped += was - this.frost[i]; }
      else if (regrow) { const edge = Math.max(Math.abs(x - .5) * 2, Math.abs(y - .33) * 2.6), nb = Math.max(this.frost[i - 1] || 0, this.frost[i + 1] || 0, this.frost[i - cols] || 0, this.frost[i + cols] || 0); this.frost[i] = Math.min(1, this.frost[i] + dt * regrow * (.15 + (edge > .85 ? .9 : 0) + nb * .9)); }
      if (y < REACH && this.hands.length) this.frost[i] = Math.max(0, this.frost[i] - dt * .12 * thaw); // nobody has to reach the top
    }
    if (wiped > .05) this.emit('wipe', { amount: wiped }); return wiped;
  }
  freeze(dt) { const on = clamp(this.t / 6) * clamp((this.act.length - this.travel) / 6); this.wipe(dt, on * (.085 + .022 * Math.min(6, this.crew))); if (on < .3) for (let i = 0; i < this.frost.length; i++) this.frost[i] = Math.max(0, this.frost[i] - dt * .12); const c = this.coverage; this.cold = ease(this.cold || 0, c, dt); return c > .6 ? .014 : 0; }
  // --- the Hollow: pull together, then give the sun your light ----------------
  pull(dt) {
    const need = leversNeeded(this.crew); let up = 0; this.levers.forEach((l, i) => { if (!this.grip(i, dt)) l.level = Math.max(.12, l.level - dt * .12); });
    if (need === 1) { const a = this.levers[0].grip >= this.levers[1].grip ? 0 : 1, b = this.levers[1 - a]; if (b.grip < 1) b.level = ease(b.level, this.levers[a].level, dt * 4); }
    for (const l of this.levers) up += clamp((l.level - .4) / .4); this.escape = clamp(this.escape + dt * (up / 2 * .046 - .02)); return this.escape < .08 ? .03 : 0;
  }
  dark(dt) {
    const reach = GLOBE.r * 2.2, n = this.near(GLOBE.x, GLOBE.y, reach); for (const h of this.hands) if (this.dist(h, GLOBE.x, GLOBE.y) < reach) this.engaged.add(h);
    this.giving = n; if (this.t > 3) this.give = clamp(this.give + dt * Math.max(this.help(8, 14) * .55, Math.min(1, n / Math.max(1, Math.ceil(this.crew * .55)))) / 7.5); this.hull = Math.max(this.hull, .3);
    if (this.give >= 1) this.enter('surge'); else if (this.t > 45 && this.idle > 25) { this.crashes++; this.resume = 'arrive'; this.hull = .75; this.enter('fall'); }
  }
  surge() { this.joy = 1; this.frost.fill(0); for (const l of this.levers) { l.level = 1; l.locked = true; } }
  // --- rough landing ----------------------------------------------------------
  stranded(dt) {
    this.wipe(dt, this.idle > 10 ? .01 : 0); const help = this.help(9, 17); if (help) for (let i = 0; i < this.frost.length; i++) this.frost[i] = Math.max(0, this.frost[i] - dt * .13 * help); const clear = 1 - this.coverage; this.clear = clear;
    if (clear > .68) { const n = this.near(GLOBE.x, GLOBE.y, GLOBE.r * 1.5); this.warm = clamp(this.warm + (n ? dt / 2.6 : help >= 1 ? dt / 5 : -dt * .05)); } else this.warm = 0;
    if (this.warm >= 1) { this.hull = 1; this.joy = .8; this.frost.fill(0); this.emit('warmed'); this.enter('relaunch'); }
  }
  // --- letting go --------------------------------------------------------------
  arrive(dt) { this.opened = clamp(this.opened + (this.t > 6 ? dt / 2.5 : 0)); }
  lift(dt) {
    const s = this.sun, r = s.held >= 1 ? .26 : .16; this.opened = 1; const near = this.hands.filter(h => this.dist(h, s.x, s.y) < r);
    if (near.length) { s.held = Math.min(1, s.held + dt / .8); if (s.held >= 1) { const x = near.reduce((v, h) => v + h.x, 0) / near.length, y = Math.min(...near.map(h => h.y)); s.x = ease(s.x, clamp(x, .2, .8), dt * 3); s.y = ease(s.y, clamp(y - .05, REACH + .03, GLOBE.y), dt * 3); } }
    else if (this.help(10, 15) > 0) { const k = this.help(10, 15); s.held = Math.min(1, s.held + dt * k); s.y = ease(s.y, .42, dt * .7 * k); } // it is ready to go, and goes
    else { s.held = Math.max(0, s.held - dt); s.x = ease(s.x, GLOBE.x, dt * .5); s.y = ease(s.y, GLOBE.y - .06, dt * .4); }
    if (near.length && this.help(16, 22) > 0) s.y = Math.max(.42, s.y - dt * .45);
    if (s.y < .5) { s.free += dt; if (s.free > .7) { this.emit('released', { x: s.x, y: s.y }); this.enter('dawn'); } } else s.free = 0;
  }
}
