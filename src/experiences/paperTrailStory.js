// Paper Trail, rules only: where Pim is, what blocks the way, what hands do about it.
// World units; the trail runs along x, hands are {id,x,y,vx,vy}. No graphics here.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot, rand = (a, b, r = Math.random) => a + r() * (b - a);
export const PLANK = 2.7, WALK = 1.55, MAP = {
  bridges: [[9, 11.4], [17.4, 19.8]], river: [27, 43], wood: [47, 67], shy: [53.5, 61], ridge: [70, 94], lifts: [80.6, 82.8, 85, 87.2], chasm: [79.3, 88.5], dragon: 104, stop: 98.6, moon: [154, 21],
};
export const BIOMES = [['meadow', 0], ['river', 25], ['wood', 46], ['ridge', 69], ['dragon', 96], ['sky', 112]];
export const biomeAt = x => BIOMES.filter(b => x >= b[1]).at(-1)?.[0] || 'meadow';
// Folding angle of a plank hinged on the far side of a gap: 90 upright, 0 flat.
export const plankAngle = (hx, hy, hinge) => clamp(Math.atan2(Math.max(0, hy), Math.max(.001, hinge - hx)) * 180 / Math.PI, 0, 90);
export const ballGap = hands => clamp(3.4 - hands * .35, 1.5, 3.2);
export const ASSIST = 22; // seconds without progress before the theatre quietly helps

export class Trail {
  constructor(random = Math.random) { this.random = random; this.reset(); }
  reset() {
    Object.assign(this, { x: 1.6, y: 0, t: 0, mode: 'walk', moving: false, wet: 0, dizzy: 0, stuck: 0, need: null, events: [], stars: [], got: 0, light: 0, face: 1 });
    this.bridges = MAP.bridges.map(([a, b]) => ({ a, b, angle: 90, down: false, held: false }));
    this.boat = { x: MAP.river[0] + .4, v: 0, on: false, wind: 0 };
    this.shy = MAP.shy.map(x => ({ x, home: x, warm: 0, friend: false }));
    this.umbrella = { x: MAP.ridge[0] + 1.5, y: 3.1, held: null }; this.lifts = MAP.lifts.map(x => ({ x, y: -2.6, held: false })); this.lift = -1; this.hop = null;
    this.parts = [[-2.75, 2.5, 1.35], [-.75, 1.1, 1.05], [1.15, 1.1, 1.05], [3, 1.1, 1.05], [.35, 2.9, 1.1]].map(([x, y, r]) => ({ x: MAP.dragon + x, y, r, c: 1 })); this.balls = []; this.nextBall = 3; this.tamed = 0;
    this.fly = { t: 0, x: 0, y: 0, off: 0 }; this.letter = { x: 0, y: 0, held: false, t: 0 }; this.party = 0;
    const [mx] = MAP.moon; for (let x = 116; x < mx - 8; x += 1.55) { const i = this.stars.length; this.stars.push({ x, y: this.path(x) + Math.sin(i * 1.15) * 1.35 - .2, got: false }); }
  }
  say(type, data = {}) { this.events.push({ type, ...data }); }
  path(x) { const k = clamp((x - MAP.dragon) / 22, 0, 1); return 2.2 + k * k * (3 - 2 * k) * (MAP.moon[1] - 2.2); }
  progress() { this.stuck = 0; }
  walkTo(limit, dt, speed = WALK) { const nx = Math.min(limit, this.x + speed * dt); this.moving = nx > this.x + 1e-6; this.x = nx; this.y += (0 - this.y) * Math.min(1, dt * 12); return this.x >= limit - 1e-6; }
  update(dt, hands) {
    dt = Math.min(dt, .05); this.t += dt; this.stuck += dt; this.moving = false; this.need = null; this.dizzy = Math.max(0, this.dizzy - dt); this.dry(dt, hands);
    if (this.hop) return this.jump(dt); if (this[this.mode]) this[this.mode](dt, hands); else throw Error('Unknown mode ' + this.mode);
    if (this.moving) this.stuck = Math.max(0, this.stuck - dt * 2);
  }
  jump(dt) { const h = this.hop; h.t += dt / h.d; const k = Math.min(1, h.t), to = h.to(); this.x = h.x + (to[0] - h.x) * k; this.y = h.y + (to[1] - h.y) * k + Math.sin(k * Math.PI) * h.up; if (k >= 1) { this.hop = null; h.done?.(); this.say('land'); } }
  leap(to, up, d, done) { this.hop = { x: this.x, y: this.y, to, up, d, done, t: 0 }; this.progress(); this.say('hop'); }
  walk(dt, hands) {
    for (const b of this.bridges) {
      if (b.down) continue; const ahead = b.a - this.x; if (ahead > 9) break; b.held = false; let best = 1.25, hand = null; const r = b.angle * Math.PI / 180, tx = b.b - Math.cos(r) * PLANK, ty = Math.sin(r) * PLANK;
      for (const h of hands) { const d = hyp(h.x - tx, h.y - ty); if (d < best) { best = d; hand = h; } } let want = b.angle;
      if (hand) { b.held = true; want = plankAngle(hand.x, hand.y, b.b); } else if (this.stuck > ASSIST && ahead < .7) want = b.angle - 40; else if (b.angle < 90) want = b.angle + 12;
      b.angle = clamp(b.angle + clamp(want - b.angle, -160 * dt, 160 * dt), 0, 90); if (b.angle < 16) { b.angle = 0; b.down = true; this.progress(); this.say('bridge', { x: b.b }); }
      if (!b.down) { if (this.walkTo(Math.max(this.x, b.a - .55), dt)) this.need = { kind: 'bridge', x: tx, y: ty, hinge: b.b }; return; }
    }
    if (this.x < MAP.river[0] - .5) { this.walkTo(MAP.river[0] - .5, dt); return; }
    if (!this.boat.on) { this.boat.on = true; this.leap(() => [this.boat.x, .35], 1.1, .7, () => { this.mode = 'sail'; }); }
  }
  sail(dt, hands) {
    const b = this.boat; let push = 0; for (const h of hands) if (Math.abs(h.x - b.x) < 3.4 && h.y > -.6) push += h.vx > 0 ? Math.min(h.vx, 9) : Math.max(h.vx, -9) * .12; b.wind += (push - b.wind) * Math.min(1, dt * 5);
    const help = this.stuck > ASSIST ? 1.3 : 0; b.v += (clamp(b.wind, 0, 14) * .62 + help - b.v * .85) * dt; b.v = clamp(b.v, 0, 3.6); b.x += b.v * dt; if (b.v > .5) this.progress(); this.x = b.x; this.y = .35; this.need = b.v < .7 ? { kind: 'wind', x: b.x, y: 1.6 } : null; this.moving = false;
    if (b.x >= MAP.river[1] - .4) { b.x = MAP.river[1] - .4; b.v = 0; this.say('dock'); this.leap(() => [MAP.river[1] + .9, 0], 1, .7, () => { this.mode = 'wood'; }); }
  }
  wood(dt, hands) {
    const [from, to] = MAP.wood, dark = this.x > from - .6 && this.x < to; this.light = 0; for (const h of hands) this.light = Math.max(this.light, clamp(1.6 - hyp(h.x - this.x - .5, h.y - .9) / 2.1, 0, 1));
    for (const s of this.shy) { let lit = 0; for (const h of hands) lit = Math.max(lit, hyp(h.x - s.x, h.y - 1) < 1.5 ? 1 : 0); if (!s.friend) { s.warm = clamp(s.warm + (lit ? dt / 1.1 : -dt * .25) + (this.stuck > ASSIST && s.home - this.x < 2.2 ? dt * .6 : 0), 0, 1); if (s.warm >= 1) { s.friend = true; this.progress(); this.say('friend', { x: s.x }); } } }
    const block = this.shy.find(s => !s.friend && s.home > this.x); const limit = block ? block.home - 1.7 : to + .6;
    if (block && this.x >= limit - .01) { this.need = { kind: 'light', x: block.home, y: 1.1 }; return; }
    if (dark && this.light < .35 && this.stuck < ASSIST) { this.need = { kind: 'light', x: this.x + .8, y: 1.1 }; return; }
    if (this.walkTo(limit, dt, dark ? WALK * .95 : WALK) && !block) this.mode = 'ridge';
  }
  dry(dt, hands) {
    const u = this.umbrella, [from, to] = MAP.ridge, rain = this.x > from && this.x < to && this.mode === 'ridge'; let grab = null, best = u.held != null ? 1.9 : 1.2; for (const h of hands) { const d = hyp(h.x - u.x, h.y - u.y); if (d < best && (u.held == null || h.id === u.held || d < 1)) { best = d; grab = h; } } u.held = grab ? grab.id : null;
    if (grab) { u.x += (grab.x - u.x) * Math.min(1, dt * 14); u.y += (clamp(grab.y, 1.9, 3.7) - u.y) * Math.min(1, dt * 14); } else if (this.mode === 'ridge') { const tx = clamp(u.x, this.x - 2.6, this.x + 2.6); u.x += (tx - u.x) * Math.min(1, dt * 2.2); u.y += (2.5 - u.y) * dt; }
    this.covered = Math.abs(u.x - this.x) < 1.25; this.wet = clamp(this.wet + (rain && !this.covered ? dt * .22 : -dt * .4), 0, 1);
  }
  ridge(dt, hands) {
    this.lifts.forEach((l, i) => { let hand = null, best = 1.15; for (const h of hands) { const d = Math.abs(h.x - l.x) + Math.max(0, h.y - .9) * .5; if (d < best && this.umbrella.held !== h.id) { best = d; hand = h; } } l.held = !!hand; const aboard = this.lift === i, want = hand ? clamp(hand.y - .25, -2.6, 0) : aboard ? -.9 : -2.6; const help = this.stuck > ASSIST && i === this.lift + 1; l.y += clamp((help ? 0 : want) - l.y, -(hand ? 5 : .45) * dt, (help ? .8 : 5) * dt); });
    const speed = WALK * (1 - this.wet * .62), [a, b] = MAP.chasm;
    if (this.lift < 0 && this.x < a - .3) { this.walkTo(a - .3, dt, speed); if (this.wet > .25 && !this.covered) this.need = { kind: 'umbrella', x: this.umbrella.x, y: this.umbrella.y, to: this.x }; return; }
    if (this.lift === -1 || this.lift < this.lifts.length) {
      const here = this.lift < 0 ? null : this.lifts[this.lift]; if (here) { this.x = here.x; this.y = here.y; } const next = this.lifts[this.lift + 1], y = next ? next.y : 0;
      if (y > this.y - .75 && y > -1.15 && y < this.y + 1.25) { const i = this.lift + 1; this.leap(() => next ? [next.x, next.y] : [b + .7, 0], .9, .55, () => { this.lift = i; }); } else this.need = { kind: 'lift', x: next.x, y: next.y }; return;
    }
    if (this.walkTo(MAP.stop, dt, speed)) { this.mode = 'dragon'; this.progress(); this.say('roar'); }
  }
  dragon(dt, hands) {
    const D = MAP.dragon; let smooth = true; for (const p of this.parts) { for (const h of hands) if (hyp(h.x - p.x, h.y - p.y) < p.r) { const was = p.c; p.c = Math.max(0, p.c - (Math.min(hyp(h.vx, h.vy), 8) * .24 + .1) * dt); if (p.c < was - 1e-5) this.progress(); if (was > 0 && p.c <= 0) this.say('smooth', { x: p.x, y: p.y }); } if (this.stuck > ASSIST) p.c = Math.max(0, p.c - dt * .12); if (p.c > 0) smooth = false; }
    this.nextBall -= dt; if (!smooth && this.nextBall <= 0) { this.nextBall = ballGap(hands.length); const T = 1.9, x = D - 4, y = 2.2; this.balls.push({ x, y, vx: (this.x - x) / T, vy: (.8 - y) / T + 3.2 * T / 2 * 1, g: 3.2, t: 0, hit: false }); this.say('puff'); }
    for (const b of this.balls) { b.t += dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (!b.hit) { for (const h of hands) if (hyp(h.x - b.x, h.y - b.y) < .95) { b.hit = true; b.vx = clamp(h.vx * .6, -6, 6) + 3; b.vy = 3.4 + Math.max(0, h.vy) * .3; this.say('bat', { x: b.x, y: b.y }); break; } if (!b.hit && hyp(this.x - b.x, .8 - b.y) < .55) { b.hit = true; b.vx = -1.5; b.vy = 2.5; this.dizzy = 1.2; this.say('bonk'); } } } this.balls = this.balls.filter(b => b.y > -3 && b.t < 6);
    const todo = this.parts.filter(p => p.c > 0).sort((a, b) => a.c - b.c)[0]; this.need = todo ? { kind: 'rub', x: todo.x, y: todo.y } : null;
    if (smooth) { if (!this.tamed) this.say('unfold'); this.tamed += dt; if (this.tamed > 3.2) { this.say('ride'); this.leap(() => [this.seat()[0], this.seat()[1]], 1.8, 1.1, () => { this.mode = 'flight'; this.fly.x = D; }); } }
  }
  seat() { return ['flight', 'moon', 'finale'].includes(this.mode) ? [this.fly.x + .9, this.fly.y + .95] : [MAP.dragon - .75, 2.05]; }
  flight(dt, hands) {
    const f = this.fly; f.t += dt; const speed = 2.35 * clamp(f.t / 2, .1, 1), end = MAP.moon[0] - 7.2; f.x = Math.min(end, f.x + speed * dt); const base = this.path(f.x); let want = Math.sin(f.t * .9) * .5; if (hands.length) want = hands.reduce((s, h) => s + h.y, 0) / hands.length - base; f.off += (clamp(want, -1.7, 1.5) - f.off) * Math.min(1, dt * 2.2); f.y = base + f.off * clamp(f.t / 3, 0, 1); [this.x, this.y] = this.seat();
    for (const s of this.stars) if (!s.got && (hyp(s.x - f.x - 3.1, s.y - f.y - .9) < 1.25 || hyp(s.x - f.x, s.y - f.y) < 1.3 || hands.some(h => hyp(h.x - s.x, h.y - s.y) < .9))) { s.got = true; this.got++; this.say('star', { x: s.x, y: s.y, n: this.got }); }
    if (f.x >= end) { this.mode = 'moon'; this.letter.x = this.x + .8; this.letter.y = this.y + .6; this.progress(); this.say('arrive'); }
  }
  moon(dt, hands) {
    const f = this.fly, l = this.letter, [mx, my] = MAP.moon; f.y += (my - 1.1 + Math.sin(this.t) * .15 - f.y) * dt; [this.x, this.y] = this.seat(); l.t += dt; let hand = null, best = l.held ? 2 : 1.35; for (const h of hands) { const d = hyp(h.x - l.x, h.y - l.y); if (d < best) { best = d; hand = h; } } l.held = !!hand; const k = Math.min(1, dt * 10);
    if (hand) { l.x += (hand.x - l.x) * k; l.y += (hand.y - l.y) * k; } else { const help = l.t > ASSIST; l.x += ((help ? mx : this.x + .9) - l.x) * Math.min(1, dt * (help ? .7 : 2)); l.y += ((help ? my : this.y + .7 + Math.sin(this.t * 2) * .1) - l.y) * Math.min(1, dt * 2); }
    this.need = { kind: 'letter', x: l.x, y: l.y, to: [mx, my] }; if (hyp(l.x - mx, l.y - my) < 2.4) { this.mode = 'finale'; this.need = null; this.say('deliver'); }
  }
  finale(dt) { const f = this.fly, [mx, my] = MAP.moon, l = this.letter; this.party += dt; [this.x, this.y] = this.seat(); f.y += (my - 1.1 + Math.sin(this.t) * .2 - f.y) * dt; l.x += (mx - l.x) * dt * 3; l.y += (my - .6 - l.y) * dt * 3; if (this.party > 24) this.say('end'); }
}
