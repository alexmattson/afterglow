import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH } from '../src/core/reach.js';
import { Night, seaAt, screenAt, demand, atLamp, LAMP, EMBER, FAR, ROCKS, SLOTS, LENGTH, landAt } from '../src/experiences/lighthouseNight.js';

const seeded = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Simulated children: each looks after one thing at a time and moves like a person.
export class Children {
  constructor(n, skill = 1) { this.hands = Array.from({ length: n }, (_, i) => ({ id: i + 1, x: .3 + i * .1, y: .7, vx: 0, vy: 0, tending: false })); this.skill = skill; }
  update(night, dt) {
    const boats = night.boats.filter(b => ['sea', 'wreck', 'rescue', 'towing'].includes(b.state)).sort((a, b) => (b.name === 'liner') - (a.name === 'liner') || a.d - b.d);
    this.hands.forEach((h, i) => {
      let x = .35 + .3 * Math.sin(night.time * .7 + i * 2), y = .65 + .15 * Math.cos(night.time * .9 + i);
      if (night.phase === 'storm' && i === this.hands.length - 1) { h.tending = h.tending ? night.lamp < .95 : night.lamp < .5; if (h.tending) { x = LAMP.x; y = LAMP.y + .02; } }
      if (night.phase === 'ember') { x = EMBER.x + .1 * (this.hands.length > 1 ? (i % 2 ? 1 : -1) : night.wind); y = EMBER.y; }
      const b = boats[i % Math.max(1, boats.length)], fog = night.fog[i];
      if (b && !h.tending && night.phase !== 'ember') { const toward = Math.min(1.5, b.d * .03), p = screenAt(b.x + (0.6 - b.x) * .06, 0, b.d - toward); x = p.x; y = p.y; if (fog && fog.thick > .5 && Math.hypot(fog.x - b.x, fog.d - b.d) < fog.r) x += .18 * Math.sign(Math.sin(night.time * 4)); }
      const v = 1.1 * this.skill, dx = x - h.x, dy = y - h.y, r = Math.hypot(dx, dy) || 1, s = Math.min(v, r * 5); h.vx = dx / r * s; h.vy = dy / r * s; h.x += h.vx * dt; h.y += h.vy * dt;
    });
    return this.hands;
  }
}
const play = (n, { seed = 1, skill = 1, until = 'day', watch, cap = 900 } = {}) => {
  const night = new Night(seeded(seed)), kids = new Children(n, skill), times = {}, seen = []; let t = 0;
  while (night.phase !== until && t < cap) { night.update(1 / 30, n ? kids.update(night, 1 / 30) : []); seen.push(...night.take().map(e => ({ ...e, at: t }))); times[night.phase] = (times[night.phase] || 0) + 1 / 30; t += 1 / 30; watch?.(night); }
  return { night, t, times, seen };
};

test('screen and sea positions agree, and the far line is inside reach', () => {
  for (const x of [.1, .5, .9]) for (const y of [.45, .6, .85]) { const p = seaAt(x, y), q = screenAt(p.x, 0, p.d); assert(Math.abs(q.x - x) < 1e-6 && Math.abs(q.y - y) < 1e-6); }
  assert(screenAt(0, 0, FAR).y > REACH + .04); assert(Math.abs(seaAt(.5, .05).d - FAR) < 1e-6);
});
test('everything a child must touch is below the top third, whoever plays', () => {
  assert(LAMP.y - .06 > REACH, `lamp at ${LAMP.y}`); assert(EMBER.y - .2 > REACH);
  for (const n of [1, 4]) play(n, { seed: n, watch: g => { for (const b of g.boats) if (['sea', 'wreck', 'rescue', 'towing'].includes(b.state)) { const p = screenAt(b.x, 0, b.d); assert(p.y > REACH + .02 && p.y < 1, `${b.name} ${b.state} at ${p.y}`); assert(p.x > .02 && p.x < .98, `${b.name} ${b.state} at x ${p.x}`); } } });
});
test('one child, three children and six children all finish the night in four to seven minutes', () => {
  for (const n of [1, 3, 6]) for (const seed of [1, 2, 3]) { const { night, t, times } = play(n, { seed }); console.log(`${n} hands: ${Math.round(t)} s`, Object.entries(times).map(([k, v]) => `${k} ${Math.round(v)}`).join(', '), '|', night.log.map(l => l.name + (l.how === 'led' ? '' : '*')).join(' ')); assert.equal(night.phase, 'day', `${n} hands stuck in ${night.phase}`); assert(t > 180 && t < 430, `${n} hands took ${t}`); }
});
test('more children get more boats, wind and fog', () => {
  const a = demand(1), b = demand(3), c = demand(6); assert(a.storm.length < b.storm.length && b.storm.length <= c.storm.length); assert.equal(a.together, 1); assert(c.together > b.together && c.wind > a.wind && c.fog > a.fog);
  assert(play(1).night.boats.length < play(6).night.boats.length);
});
test('the ending shows what happened: guided boats keep their guide, missed ones are towed, none are lost', () => {
  const good = play(3, { seed: 4 }).night, none = play(0, { seed: 4, until: 'day' }); assert(good.log.filter(l => l.how === 'led').length >= good.log.length - 1); assert(good.log.filter(l => l.how === 'led').every(l => l.hue >= 0 && l.hue < 5));
  assert.equal(none.night.phase, 'dusk', 'the story waits for somebody to gather the light'); assert.equal(good.boats.length, good.log.length); assert(good.boats.every(b => b.state === 'home' && b.how)); assert.equal(new Set(good.boats.map(b => b.slot)).size, good.boats.length); assert(good.boats.length - 1 <= SLOTS.length);
});
test('children who wander off still reach the dawn, with rescues instead of losses', () => {
  const night = new Night(seeded(9)), kids = new Children(2); let t = 0; const types = new Set(); while (night.phase !== 'day' && t < 900) { night.update(1 / 30, night.phase === 'dusk' ? kids.update(night, 1 / 30) : []); night.take().forEach(e => types.add(e.type)); t += 1 / 30; }
  assert.equal(night.phase, 'day'); assert(types.has('wreck') && types.has('rescue') && types.has('rope')); assert(night.log.some(l => l.how === 'towed')); assert(night.boats.every(b => b.state === 'home')); assert(t < 700, `${t}`);
});
test('boats led home come back out to help the great ship; towed ones rest', () => {
  let helpers = 0; const { night } = play(3, { seed: 6, watch: g => { if (g.phase === 'titan') helpers = Math.max(helpers, g.help || 0); } }); const led = night.log.filter(l => l.how === 'led' && l.name !== 'liner').length; assert(helpers >= Math.min(3, led - 1), `${helpers} of ${led}`);
});
test('light is safety: a lit boat rides a wave that throws a dark one back', () => {
  const throwBoat = lit => { const g = new Night(seeded(3)); g.enter('storm'); g.queue = []; g.lamp = 1; const b = g.spawn('fish'); Object.assign(b, { state: 'sea', x: -2, d: 48, lit }); g.wave = { d: 49.6, big: 1, hit: new Set() }; g.fogIn = 99; const p = screenAt(-2, 0, 48); for (let i = 0; i < 6; i++) g.update(1 / 30, lit ? [{ id: 1, ...p, vx: 0, vy: 0 }] : []); return b.vd; };
  assert(throwBoat(0) > 2); assert(throwBoat(1) < .5);
});
test('a hand at the lamp shelters it and sends no beam; a passing hand changes nothing lasting', () => {
  const g = new Night(seeded(2)); g.enter('storm'); g.lamp = .4; const h = { id: 1, x: LAMP.x, y: LAMP.y, vx: 0, vy: 0 }; assert(atLamp(h)); for (let i = 0; i < 30; i++) g.update(1 / 30, [h]); assert(g.lamp > .6); assert.equal(g.beams.length, 0); const v = g.lamp; g.update(1 / 30, []); assert(Math.abs(g.lamp - v) < .02);
});
test('quick hands push fog away, resting hands barely do', () => {
  const run = fast => { const g = new Night(seeded(5)); g.enter('storm'); g.queue = []; g.lamp = 1; g.fogIn = 99; const f = { x: 0, d: 45, r: 7, thick: 1, vx: 0, vd: 0, age: 5, to: 0, seed: 0 }; g.fog = [f]; for (let i = 0; i < 45; i++) { const x = fast ? .4 + .2 * (i % 15) / 15 : .5; g.update(1 / 30, [{ id: 1, x, y: screenAt(0, 0, 45).y, vx: fast ? .4 : 0, vy: 0 }]); } return f; };
  assert(run(true).thick < .35); assert(run(false).thick > .8);
});
test('the flame grows fastest with hands on the windy side and never dies', () => {
  const run = (x, n = 1, s = 8) => { const g = new Night(seeded(1)); g.enter('ember'); g.windIn = 99; g.wind = -1; g.crew = n; for (let i = 0; i < s * 30; i++) { g.windIn = 99; g.update(1 / 30, n ? Array.from({ length: n }, (_, k) => ({ id: k, x: n > 1 ? .5 + (k % 2 ? .1 : -.1) : x, y: EMBER.y, vx: 0, vy: 0 })) : []); } return g.ember; };
  assert(run(.42) > run(.58)); assert(run(.58) > .08); assert(run(.5, 0) >= .06); assert(run(.5, 5) > .3);
});
test('dawn comes when the light is given back, then the night begins again', () => {
  const { night } = play(2, { seed: 8 }); assert.equal(night.give, 1); const kids = new Children(2); let t = 0; while (night.phase !== 'dusk' && t < 90) { night.update(1 / 30, kids.update(night, 1 / 30)); t += 1 / 30; } assert(Math.abs(t - LENGTH.day - LENGTH.leave) < 1); assert.equal(night.boats.length, 0); assert.equal(night.gather, 0); assert.equal(night.log.length, 0);
});
test('rocks leave room for every boat, and moorings are clear of each other', () => {
  for (const r of ROCKS) assert(r.d < FAR && r.d > 30); for (const [i, a] of SLOTS.entries()) for (const b of SLOTS.slice(i + 1)) assert(Math.hypot(a[0] - b[0], a[1] - b[1]) > 2.3);
});
test('every house stands on land, and the sea stays open where boats sail', async () => {
  const { DOORS } = await import('../src/experiences/lighthouseFleet.js'); for (const [x, d] of DOORS) for (const a of [-.75, 0, .75]) for (const b of [-.8, 0, .8]) assert(landAt(x + a, d + .4 + b) > .8, `no land under ${x}, ${d}`);
  for (const [x, d] of [...SLOTS, ...ROCKS.map(r => [r.x, r.d]), [0.6, 26], [0.3, 21], [1.6, 33]]) assert(landAt(x, d) < -.5);
});
