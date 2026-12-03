// The rules of the night, without any drawing, so they can be tested.
// One idea runs through it: light is safety. A boat in the light steers home and
// rides the waves; a boat in the dark drifts. Hands near the lamp shelter the flame
// instead, and quick hands sweep fog away. Nothing is ever lost: a wreck is towed in.
// Sea positions are x (as if the screen were 16:9) and d, the distance from the camera.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rad = Math.PI / 180;
export const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const VIEW = { height: 9, pitch: 12.3 * rad, tan: Math.tan(20 * rad), wide: 16 / 9 };
export const FAR = 62, SPAWN = 88;
export const LIGHTHOUSE = { x: 8, d: 21, scale: .82, lamp: 5.5 };
export const EMBER = { x: .5, y: .6, reach: .36 };
const { height: EYE, pitch: P, tan: TAN, wide: WIDE } = VIEW;
export function seaAt(x, y) {
  const up = (1 - 2 * y) * TAN, across = (2 * x - 1) * TAN * WIDE, fall = Math.sin(P) - up * Math.cos(P), along = Math.cos(P) + up * Math.sin(P);
  const t = Math.min(fall > .001 ? EYE / fall : 1e9, FAR / along); return { x: across * t, d: along * t };
}
export function screenAt(x, h, d) {
  const y = h - EYE, f = d * Math.cos(P) - y * Math.sin(P), u = y * Math.cos(P) + d * Math.sin(P); return { x: .5 + x / f / TAN / WIDE / 2, y: .5 - u / f / TAN / 2 };
}
export const LAMP = screenAt(LIGHTHOUSE.x, LIGHTHOUSE.lamp, LIGHTHOUSE.d);
const near = (h, p) => Math.hypot((h.x - p.x) * WIDE, h.y - p.y);
export const atLamp = h => near(h, LAMP) < .115;

// Who is out there tonight. pace: speed, grip: how quickly it turns, brave: 0..1.
export const CAST = {
  tug: { pace: 2, grip: 1.8, from: -4 }, sail: { pace: 2.3, grip: 2.2, from: 9, shy: true }, row: { pace: 1.6, grip: 2.6, from: -14, tiny: true },
  house: { pace: 1.75, grip: 1.2, from: 5, sleepy: true }, fish: { pace: 2, grip: 1.7, from: -9, curious: true }, speed: { pace: 3.8, grip: .75, from: 13 },
  tow: { pace: 1.7, grip: .9, from: 1 }, liner: { pace: .85, grip: .3, from: -9, grand: true },
};
export const ROCKS = [{ x: -5.5, d: 43, r: 2 }, { x: 7, d: 46, r: 2.2 }, { x: -14, d: 53, r: 2.6 }, { x: 14.5, d: 56, r: 2.5 }, { x: 1.5, d: 55, r: 1.6 }, { x: 12.5, d: 36, r: 1.7 }];
// The village stands on two grassy terraces behind the quay; below zero is sea bed.
export function landAt(x, d) {
  const bump = Math.sin(x * 1.9 + d * .7) * .07 + Math.sin(x * .8 - d * 1.7) * .09, edge = x + Math.sin(d * 1.3) * .3 + smooth(d, 26, 30) * .9, rise = smooth(d, 26.5, 27.3);
  const top = lerp(.98, 2.45, rise) + smooth(-x, 13.5, 20) * 2.1 + bump * (1 + smooth(-x, 13.5, 16) * 3); return lerp(-1.6, top, (1 - smooth(edge, -3.75, -2.85)) * smooth(d, 23.2, 23.6) * (1 - smooth(d, 30.4 + bump * 6, 32.4)));
}
export const SLOTS = [[-.2, 17], [-11.9, 21], [-8.7, 21], [-5.5, 21], [-8.3, 16.8], [-5.6, 16.8], [-2.2, 21]], ANCHOR = { x: 1.6, d: 33 };
// Where lantern boats wait to mark the channel: in sight, off the rocks, out of the great ship's way.
export const STATIONS = [[8.6, 40.5], [-8, 50], [9.8, 51.5], [4.4, 61], [13.2, 43], [7, 56], [10, 60.5]];
const MOUTH = { x: .6, d: 26 }, GATE = { x: .3, d: 21 };
// More children means more boats at once, stronger wind and more fog.
export const demand = crew => ({ storm: ['row', 'house', 'fish', 'speed', 'tow'].slice(0, clamp(Math.round(crew * .8) + 2, 3, 5)), together: clamp(Math.ceil(crew * .7), 1, 4), fog: clamp(1 + Math.round(crew / 2), 1, 4), wind: .07 + .02 * Math.min(crew, 5) });
export const ORDER = ['dusk', 'kindle', 'night', 'storm', 'dark', 'ember', 'relight', 'titan', 'lull', 'sunrise', 'day', 'leave'];
export const LENGTH = { kindle: 8, dark: 7, relight: 7.5, sunrise: 20, day: 34, leave: 13 };

export class Night {
  constructor(random = Math.random) { this.random = random; this.crew = 1; this.reset(); }
  rand(a, b) { return a + this.random() * (b - a); }
  reset() {
    this.phase = 'dusk'; this.t = 0; this.time = 0; this.gather = 0; this.lamp = 0; this.ember = 0; this.give = 0; this.danger = 0; this.boats = []; this.fog = []; this.queue = []; this.events = []; this.beams = []; this.log = [];
    this.wave = null; this.waveIn = 9; this.gust = 0; this.gustIn = 6; this.wind = 1; this.spawnIn = 0; this.fogIn = 2; this.shelter = 0; this.idle = 0; this.flashIn = 10;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 60) this.events.shift(); }
  take() { const e = this.events; this.events = []; return e; }
  enter(phase) {
    this.phase = phase; this.t = 0; this.emit('phase', { phase });
    if (phase === 'kindle') this.lamp = 0; if (phase === 'night') { this.queue = ['tug', 'sail']; this.spawnIn = .5; }
    if (phase === 'storm') { this.need = demand(this.crew); this.queue = [...this.need.storm]; this.spawnIn = 4; this.fogIn = 1; this.waveIn = 12; this.gustIn = 7; }
    if (phase === 'dark') { this.wave = null; this.gust = 1; this.fog.forEach(f => f.fade = true); } if (phase === 'ember') { this.ember = .08; this.windIn = 5; this.wind = -1; }
    if (phase === 'relight') { this.lamp = 1; this.gust = 0; } if (phase === 'titan') { this.queue = ['liner']; this.spawnIn = 0; this.waveIn = 12; this.flashIn = 3; this.danger = 0; for (const b of this.boats) if (b.state === 'home' && (b.how === 'led' || b.name === 'tug')) b.state = 'helper'; }
    if (phase === 'lull') { this.give = 0; this.wave = null; } if (phase === 'leave') this.boats.forEach((b, i) => { b.state = 'leaving'; b.wait = i * 1.1; });
    if (phase === 'dusk') this.reset();
  }
  get active() { return this.boats.filter(b => b.state === 'inbound' || b.state === 'sea' || b.state === 'wreck' || b.state === 'towed'); }
  get home() { return this.boats.filter(b => b.how); }
  get stormy() { return { dusk: 0, kindle: .08, night: .2, storm: .45 + .4 * smooth(this.t, 0, 60), dark: 1, ember: 1, relight: 1, titan: 1, lull: 1 - smooth(this.t, 0, 5) }[this.phase] ?? 0; }
  spawn(name) {
    const c = CAST[name], b = { name, c, x: c.from, d: SPAWN, vx: 0, vd: 0, yaw: 0, state: 'inbound', lit: 0, led: 0, by: new Map(), hue: 0, fear: 0, hop: 0, dark: 0, call: 2, awake: c.sleepy ? 0 : 1, lure: 6, slot: this.boats.filter(q => q.name !== 'liner').length, age: 0 };
    this.boats.push(b); this.emit('spawn', { boat: b }); return b;
  }
  // hands: [{ id, x, y, vx, vy }] on the screen, 0..1, velocities in screens per second.
  update(dt, hands = []) {
    dt = Math.min(dt, .1); this.t += dt; this.time += dt; this.crew += (clamp(hands.length, 1, 8) - this.crew) * dt * (hands.length > this.crew ? .5 : .06); this.idle = hands.length ? 0 : this.idle + dt;
    const lit = ['night', 'storm', 'relight', 'titan', 'lull'].includes(this.phase); this.shelter = 0; this.beams = [];
    for (const h of hands) { if (this.phase === 'storm' && atLamp(h)) { this.shelter++; continue; } if (lit) { const p = seaAt(h.x, h.y); this.beams.push({ id: h.id, ...p, r: .088 * p.d + .5, power: .35 + .65 * this.lamp, speed: Math.hypot(h.vx * WIDE || 0, h.vy || 0), vx: (h.vx || 0) * p.d * TAN * WIDE * 2 }); } }
    const act = this['on_' + this.phase]; act?.call(this, dt, hands); this.weather(dt); for (const b of this.boats) this.sail(b, dt);
    if (LENGTH[this.phase] && this.t >= LENGTH[this.phase]) this.enter(ORDER[(ORDER.indexOf(this.phase) + 1) % ORDER.length]);
  }
  on_dusk(dt, hands) { const work = hands.reduce((s, h) => s + .55 + Math.min(.6, Math.hypot(h.vx || 0, h.vy || 0) * .7), 0); this.gather = clamp(this.gather + dt * work / (.45 + .55 * this.crew) / 17); if (this.gather >= 1) this.enter('kindle'); }
  on_kindle() { this.lamp = smooth(this.t, 3.2, 5); }
  launch(dt, together) { this.spawnIn -= dt; const out = this.active.filter(b => b.state !== 'towed').length; if (this.queue.length && this.spawnIn <= 0 && out < together) { this.spawn(this.queue.shift()); this.spawnIn = 9; } }
  on_night(dt) { const tug = this.boats[0]; this.launch(dt, !tug || tug.state === 'home' ? 1 : tug.state === 'harbour' && this.crew > 2 ? 2 : 0); if (!this.queue.length && !this.active.length) { this.clear = (this.clear || 0) + dt; if (this.clear > 2) { this.clear = 0; this.enter('storm'); } } }
  on_storm(dt) {
    this.launch(dt, this.need.together); this.gustIn -= dt; if (this.gustIn <= 0) { this.gustIn = this.rand(9, 13); this.gustLeft = 4.5; this.wind = this.random() < .5 ? -1 : 1; this.emit('gust', { dir: this.wind }); }
    this.gustLeft = Math.max(0, (this.gustLeft || 0) - dt); this.gust += ((this.gustLeft > 0 ? 1 : 0) - this.gust) * dt * 2; const was = this.lamp;
    this.lamp = clamp(this.lamp + dt * (this.shelter ? .28 * this.shelter : .025 - this.need.wind * this.gust * 1.6), .25, 1); if (was < .97 && this.lamp >= .97 && this.shelter) this.emit('bright'); if (was > .45 && this.lamp <= .45) this.emit('dim');
    if (!this.queue.length && !this.active.length) { this.clear = (this.clear || 0) + dt; if (this.clear > 2.5) { this.clear = 0; this.enter('dark'); } }
  }
  on_dark() { this.lamp = this.t < 2.4 ? this.lamp * .97 : 0; }
  // Close to the flame: hands around it keep the wind off, best on the windy side.
  embering(hands) { let cover = 0; for (const h of hands) { const r = near(h, EMBER); if (r < EMBER.reach) cover += (h.x - EMBER.x) * this.wind > -.02 ? 1.05 : .62; } return Math.min(1.25, cover / Math.max(1, this.crew * .72)); }
  on_ember(dt, hands) {
    this.windIn -= dt; if (this.windIn <= 0) { this.windIn = this.rand(4.5, 6.5); this.wind *= -1; this.emit('gust', { dir: this.wind }); } this.cover = this.embering(hands); this.gust = 1 - this.cover * .4;
    // If nobody comes, the keeper cups it alone, slowly.
    const alone = smooth(this.t, 35, 45) * (this.cover ? .03 : .04); this.ember = clamp(this.ember + dt * (this.cover * .078 + alone - (1 - Math.min(1, this.cover)) * .035 * (alone ? 0 : 1)), .06, 1); if (this.ember >= 1 && this.t > 8) this.enter('relight');
  }
  on_titan(dt) {
    this.spawnIn -= dt; if (this.queue.length && this.spawnIn <= 0) this.spawn(this.queue.shift()); const b = this.boats.find(b => b.name === 'liner'); if (!b) return;
    const help = this.boats.filter(q => q.state === 'helper' && q.placed).length; this.help = help; const unlit = b.state === 'sea' ? clamp(1 - b.lit * 1.3) : 0; this.danger = clamp(this.danger + dt * (unlit * .05 - b.lit * .12 - help * .004));
    if (this.danger >= 1 && b.state === 'sea') { b.state = 'towed'; b.crunch = 1; this.emit('wreck', { boat: b }); }
    if (b.state === 'home') { this.clear = (this.clear || 0) + dt; if (this.clear > 3) { this.clear = 0; this.enter('lull'); } }
  }
  on_lull(dt, hands) { if (this.t < 4) return; const n = hands.length; this.give = clamp(this.give + dt * (n ? n / (.35 + .65 * this.crew) / 10 : this.t > 24 ? .1 : 0)); this.lamp = 1 - this.give * .75; if (this.give >= 1) this.enter('sunrise'); }
  on_sunrise() { this.lamp = .25 * (1 - smooth(this.t, 0, 4)); } on_day() { this.lamp = 0; }
  weather(dt) {
    const rough = this.phase === 'storm' || this.phase === 'titan';
    if (rough) {
      this.waveIn -= dt; if (!this.wave && this.waveIn <= 0) { this.wave = { d: 84, big: this.phase === 'titan' ? 1.6 : 1, hit: new Set() }; this.waveIn = this.rand(15, 20); this.emit('wave', { big: this.wave.big }); }
      this.flashIn -= dt; if (this.flashIn <= 0) { this.flashIn = this.rand(11, 17); this.emit('lightning', { x: this.phase === 'titan' && this.t < 6 ? -.17 : this.rand(-.6, .6) }); for (const b of this.boats) if (b.c.shy && b.state === 'sea' && b.lit < .5) { b.hop = 1; b.fear = 1; b.vd += 2; } }
    }
    if (this.wave) { const w = this.wave; w.d -= dt * (5 + w.d * .1); for (const b of this.boats) if (b.state === 'sea' && !w.hit.has(b) && w.d < b.d + 1.5) { w.hit.add(b); const safe = b.lit > .35; b.hop = safe ? .7 : 1.4; if (!safe) { b.fear = 1; if (!b.c.grand) b.vd += b.c.tiny ? 7 : 4.5; else this.danger = clamp(this.danger + .22); } this.emit(safe ? 'ride' : 'tossed', { boat: b }); } if (w.d < 19) this.wave = null; }
    // Fog follows the boats; a quick hand pushes it and tears it thinner.
    const want = rough ? (this.need?.fog || 1) : 0; this.fogIn -= dt;
    if (this.fog.length < want && this.fogIn <= 0) { const side = this.random() < .5 ? -1 : 1, b = this.active[Math.floor(this.random() * this.active.length)]; this.fog.push({ x: side * this.rand(24, 30), d: this.rand(34, 52), r: this.rand(6, 8), thick: 0, vx: 0, vd: 0, age: 0, to: b ? b.x : 0, seed: this.random() }); this.fogIn = this.rand(5, 9); }
    for (const f of this.fog) {
      f.age += dt; const prey = this.active.find(b => b.state === 'sea'); if (prey && !f.swept) f.to = prey.x; f.vx += clamp(f.to - f.x, -1, 1) * dt * (f.swept ? 0 : 1.1); let push = 0;
      for (const b of this.beams) { const r = Math.hypot(b.x - f.x, (b.d - f.d) * .7); if (r < f.r * 1.2 && b.speed > .22) { f.vx += b.vx * dt * .5; push += Math.min(1.4, b.speed); } } for (const b of this.beams) if (Math.hypot(b.x - f.x, b.d - f.d) < f.r) push += .05;
      f.vx = clamp(f.vx * Math.exp(-dt * .9), -14, 14); f.x += f.vx * dt; f.swept = (f.swept || 0) * Math.exp(-dt * .25) + push * dt; f.thick += ((f.fade || !rough || f.age > 26 ? 0 : 1) - f.thick) * dt * .5 * (push ? 0 : 1); f.thick = Math.max(0, f.thick - push * dt * .95); if (push > .3 && !f.told) { f.told = true; this.emit('sweep', { fog: f }); }
    }
    const before = this.fog.length; this.fog = this.fog.filter(f => f.age < 3 || (f.thick > .06 && Math.abs(f.x) < 40)); if (this.fog.length < before) this.fogIn = this.rand(6, 10);
  }
  veil(x, d) { let v = 0; for (const f of this.fog) v = Math.max(v, f.thick * (1 - smooth(Math.hypot(x - f.x, d - f.d), f.r * .55, f.r * 1.1))); return v; }
  lead(b, dt) {
    // How well is it lit, by whom, and where is the brightest light it can see?
    let lit = 0, best = null, score = 0; const veil = this.veil(b.x, b.d), sees = (b.c.grand ? .5 : .36) * b.d;
    for (const l of this.beams) { const r = Math.hypot(l.x - b.x, l.d - b.d), clear = 1 - Math.max(veil, this.veil(l.x, l.d)) * .8, k = l.power * clear; const on = k * (1 - smooth(r, l.r * .8, l.r * (b.c.grand ? 2.6 : 1.9))); lit += on; if (on > .1) b.by.set(l.id, (b.by.get(l.id) || 0) + dt * on); const s = k * (1 - r / sees); if (r < sees && s > score) { score = s; best = l; } }
    if (b.c.grand) lit = lit / clamp(this.crew * .55, 1, 2.6) + (this.help || 0) * .045; b.lit += (clamp(lit) - b.lit) * Math.min(1, dt * 5); return { best, score };
  }
  steer(b, tx, td, pace, dt, skip = null) {
    const dx = tx - b.x, dd = td - b.d, r = Math.hypot(dx, dd) || 1, want = pace * Math.min(1, r / 1.6); let wx = dx / r * want, wd = dd / r * want;
    const ship = !b.c.grand && this.boats.find(q => q.c.grand && q.state === 'home'); let held = null;
    for (const k of ship ? [...ROCKS, { x: ship.x, d: ship.d, r: 5.2 }] : ROCKS) { // slide round a rock on one side, and stay on that side until clear
      if (skip && Math.hypot(k.x - skip.x, k.d - skip.d) < k.r + 2) continue; const ox = b.x - k.x, od = b.d - k.d, o = Math.hypot(ox, od) || .01, gap = o - k.r - (b.c.grand ? 3 : 1.1); if (gap > 2.6) continue; const f = 1 - clamp(gap / 2.6), nx = ox / o, nd = od / o, into = Math.min(0, wx * nx + wd * nd); held = k;
      if (b.rock !== k.x) { b.rock = k.x; b.side = -nd * wx + nx * wd >= 0 ? 1 : -1; } wx += -nx * into * f - nd * b.side * pace * f + nx * pace * f * f; wd += -nd * into * f + nx * b.side * pace * f + nd * pace * f * f;
    } if (!held) b.rock = null;
    const g = Math.min(1, dt * b.c.grip); b.vx += (wx - b.vx) * g; b.vd += (wd - b.vd) * g; return r;
  }
  sail(b, dt) {
    b.age += dt; b.hop = Math.max(0, b.hop - dt * .6); b.fear = Math.max(0, b.fear - dt * (.12 + b.lit * .7)); const c = b.c;
    if (b.state === 'inbound') { this.steer(b, c.from * .8, FAR - 4, c.grand ? 4.5 : 9, dt); this.lead(b, dt); if (b.d < FAR) { b.state = 'sea'; this.emit('call', { boat: b }); } }
    else if (b.state === 'sea') {
      const { best, score } = this.lead(b, dt); b.call -= dt; b.age2 = (b.age2 || 0) + dt;
      if (b.awake < 1) { b.awake = clamp(b.awake + b.lit * dt / 1.6); if (b.awake >= 1) { b.hop = .8; this.emit('wake', { boat: b }); } }
      const lost = b.lit < .15 && score < .12; b.dark = lost ? b.dark + dt : Math.max(0, b.dark - dt * 3); if (!lost) b.led += dt;
      if (lost || b.awake < 1) {
        if (b.call <= 0) { b.call = this.rand(4.5, 7); this.emit('call', { boat: b }); }
        if (c.grand) this.steer(b, b.x - 3, b.d - 1, .35, dt);
        else if (b.name === 'tug') this.steer(b, MOUTH.x, MOUTH.d, b.dark > 14 ? 1.2 : .25, dt); // the old tug finds its own way in the end
        else { const k = ROCKS.reduce((m, r) => Math.hypot(r.x - b.x, r.d - b.d) < Math.hypot(m.x - b.x, m.d - b.d) ? r : m), dx = k.x - b.x, dd = k.d - b.d, r = Math.hypot(dx, dd); const v = .35 + .75 * smooth(b.dark, 4, 12), g = dt * .7; b.vx += (dx / r * v - b.vx) * g; b.vd += (dd / r * v - b.vd) * g; if (r < k.r + .7) { b.state = 'wreck'; b.vx = b.vd = 0; b.fear = 1; b.wreckT = 0; this.emit('wreck', { boat: b }); } }
      } else {
        const bask = best && Math.hypot(best.x - b.x, best.d - b.d) < best.r * .75, pace = c.pace * (b.fear > .6 ? .5 : 1) * (c.grand ? .25 + .95 * b.lit : .6 + .4 * clamp(b.lit + score)); let tx = MOUTH.x, td = MOUTH.d;
        if (best && !bask) { tx = best.x; td = best.d; } if (c.grand) { tx = lerp(ANCHOR.x, best ? clamp(best.x, -6, 8) : 0, .35); td = Math.min(b.d - 5, ANCHOR.d); if (b.d < ANCHOR.d + 9) tx = ANCHOR.x; }
        if (c.curious && b.lit < .4) { b.lure -= dt; if (b.lure < 0) { tx = b.x + 6 * Math.sin(b.age); td = b.d + 1; if (b.lure < -2.2) { b.lure = this.rand(6, 9); } if (!b.lured) { b.lured = true; this.emit('lure', { boat: b }); } } else b.lured = false; }
        this.steer(b, tx, td, pace, dt);
      }
      if (b.d < (c.grand ? ANCHOR.d + 4 : MOUTH.d + 3) && Math.abs(b.x - (c.grand ? ANCHOR.x : MOUTH.x)) < (c.grand ? 9 : 6)) { b.state = 'harbour'; this.arrive(b, 'led'); b.leg = 0; }
      if (c.grand && this.t > 85) { b.state = 'towed'; }
    } else if (b.state === 'wreck') { b.wreckT += dt; this.lead(b, dt); b.call -= dt; if (b.call <= 0) { b.call = 4; this.emit('call', { boat: b }); } const tug = this.boats[0]; if (b.wreckT > 1.5 && tug !== b && tug.state === 'home') { tug.state = 'rescue'; tug.mate = b; this.emit('rescue', { boat: tug }); } }
    else if (b.state === 'rescue') { this.lead(b, dt); const r = this.steer(b, b.mate.x, b.mate.d - 2.6, 6 + 3 * b.lit, dt, b.mate); if (r < 1.6) { b.state = 'towing'; b.mate.state = 'towed'; this.emit('rope', { boat: b.mate }); } }
    else if (b.state === 'towing') { this.lead(b, dt); this.steer(b, MOUTH.x, MOUTH.d, 4.2 + 2 * b.lit, dt, b.mate); if (b.d < MOUTH.d + 2) { b.state = 'harbour'; b.leg = 1; b.mate.state = 'harbour'; b.mate.leg = 0; this.arrive(b.mate, 'towed'); b.mate = null; } }
    else if (b.state === 'towed') {
      this.lead(b, dt); if (c.grand) { const r = this.steer(b, ANCHOR.x, ANCHOR.d, 2.1 + b.lit, dt); if (r < 5) { b.state = 'harbour'; this.arrive(b, 'towed'); } }
      else { const tug = this.boats[0], a = Math.hypot(tug.vx, tug.vd) || 1; b.x += (tug.x - tug.vx / a * 3.6 - tug.vd / a * 2.6 - b.x) * dt * 2; b.d += (tug.d - tug.vd / a * 3.6 + tug.vx / a * 2.6 - b.d) * dt * 2; b.vx = tug.vx; b.vd = tug.vd; }
    } else if (b.state === 'harbour') {
      b.lit += (1 - b.lit) * dt; const path = c.grand ? [ANCHOR] : [MOUTH, GATE, { x: SLOTS[b.slot][0], d: SLOTS[b.slot][1] }], p = path[Math.min(b.leg || 0, path.length - 1)], r = this.steer(b, p.x, p.d, c.grand ? 1.8 : 3.2, dt);
      if (r < (b.leg < path.length - 1 ? 1.5 : .35) || (b.stuck = (b.stuck || 0) + dt) > 16) { b.leg = (b.leg || 0) + 1; b.stuck = 0; if (b.leg >= path.length) { b.state = 'home'; b.vx = b.vd = 0; if (b.first !== false) { b.first = false; this.emit('home', { boat: b }); } } }
    } else if (b.state === 'helper') {
      // Boats the children led home sail back out and line the channel with lanterns.
      const i = this.boats.filter(q => q.state === 'helper').indexOf(b), liner = this.boats.find(q => q.name === 'liner'), [tx, td] = STATIONS[i % STATIONS.length]; const out = b.out ? { x: tx, d: td } : GATE; const r = this.steer(b, out.x, out.d, 5, dt); if (!b.out && r < 2) b.out = true; b.placed = b.out && r < 2.5; if (b.out && r < 5) b.slow = 1;
      if (liner?.state === 'home') { b.state = 'harbour'; b.leg = 0; b.out = b.placed = false; }
    } else if (b.state === 'leaving') { b.wait -= dt; if (b.wait < 0) { const p = !b.gone && !c.grand ? GATE : { x: c.from * 1.2, d: SPAWN + 20 }; const r = this.steer(b, p.x, p.d, c.grand ? 5 : 9, dt); if (!b.gone && (r < 2 || c.grand)) { b.gone = true; } } }
    else if (b.state === 'home') { b.lit += (1 - b.lit) * dt; b.vx *= .9; b.vd *= .9; }
    b.x += b.vx * dt; b.d += b.vd * dt; const v = Math.hypot(b.vx, b.vd);
    const want = b.state === 'home' ? (c.grand ? -1.25 : .62 - (b.slot % 3) * .3) : v > .25 ? Math.atan2(b.vx, -b.vd) : b.yaw; let turn = ((want - b.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; b.yaw += clamp(turn, -2, 2) * Math.min(1, dt * (c.grand ? .45 : 1.9));
  }
  arrive(b, how) { if (b.how) return; b.how = how; let top = 0, id = 0; for (const [k, v] of b.by) if (v > top) { top = v; id = k; } b.hue = how === 'led' ? Math.abs(id) % 5 : -1; this.log.push({ name: b.name, how, hue: b.hue }); this.emit('arrive', { boat: b, how }); }
}
