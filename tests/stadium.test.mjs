import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SmoothHands } from '../src/cinema/cinema.js';
import { REACH } from '../src/core/reach.js';
import { L, W, GOAL, GOAL_D, GOAL_H, R, LIFT, boards, ceilings, handAt, playCamera, screenAt, sweep } from '../src/experiences/stadiumField.js';
import { Match, CHARGE, COMET, GOAL_TIME, HALF, INTRO, MAX, PARTY, RINGS } from '../src/experiences/stadiumMatch.js';

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const cam = (w = 1920, h = 1080) => { const c = new THREE.PerspectiveCamera(35, w / h, .1, 200); playCamera(c); return c; };
const camera = cam(), dt = 1 / 60;
function game(seed = 1, c = camera) { return new Match({ project: (x, y, up) => handAt(c, x, y, up), ceiling: ceilings(c), random: rng(seed) }); }
function playing(seed = 1) { const g = game(seed); g.enter('play'); g.ball.shown = true; g.ball.y = 0; g.animals.forEach(a => { a.x = a.team ? 8 : -8; a.z = -4; a.cool = 99; }); return g; }
const alone = g => { g.playAnimals = () => {}; g.playKeepers = () => {}; return g; };
const at = (x, z, id = 1, y = R, c = camera) => ({ id, ...screenAt(c, x, y, z) });
const types = g => g.events.map(e => e.type);

test('everything a child must touch is on screen and below the reach line on any screen shape', () => {
  for (const [w, h] of [[1920, 1080], [1280, 800], [1024, 768], [2560, 1080], [1080, 1080]]) {
    const c = cam(w, h), roof = ceilings(c);
    for (let x = -L + R; x <= L - R + 1e-6; x += .4) for (let z = -W + R; z <= W - R; z += .4) {
      if (boards(x, z).d < R - .01) continue;
      const top = screenAt(c, x, roof(z) + 2 * R, z), low = screenAt(c, x, 0, z);
      assert(top.y >= REACH, `${w}x${h}: ball top at ${top.y} for ${x},${z}`); assert(low.y < 1, `${w}x${h} bottom`); assert(low.x > 0 && low.x < 1, `${w}x${h}: side ${low.x} at ${x},${z}`);
    }
    assert(screenAt(c, L + GOAL_D * .8, 0, 0).x < 1, 'net is visible');
  }
});
test('the ball stays in reach during wild play, wherever it goes', () => {
  const g = playing(3), r = rng(8); let t = 0;
  for (let i = 0; i < 60 * 90; i++) { t += dt; const b = g.ball; g.update(dt, [at(b.x - Math.cos(t * 7) * 2, b.z - Math.sin(t * 9) * 2, 1), { id: 2, x: r(), y: .34 + r() * .6 }]); if (!g.live) { if (g.phase !== 'goal' && g.phase !== 'restart') g.enter('play'); continue; } assert(screenAt(camera, b.x, b.y + 2 * R, b.z).y >= REACH - .001); assert(b.y <= LIFT + 1e-6 && LIFT + 2 * R < GOAL_H); }
});
test('a hand on the screen maps to the pitch and back', () => { for (const [x, z] of [[0, 0], [-8, 3], [7, -4]]) { const s = screenAt(camera, x, R, z), p = handAt(camera, s.x, s.y, R); assert(Math.hypot(p.x - x, p.z - z) < .001); } });
test('swept contact catches a hand that jumps right over the ball between frames', () => {
  assert(sweep(-5, 0, 5, 0, 0, 0, 0, 0, 1) > 0); assert.equal(sweep(-5, 3, 5, 3, 0, 0, 0, 0, 1), -1); assert.equal(sweep(-5, 0, -4, 0, 0, 0, 0, 0, 1), -1); assert.equal(sweep(.2, 0, .3, 0, 0, 0, 0, 0, 1), 0);
});
// Hands arrive at 10 Hz, the picture runs at 60 fps or 20 fps. A full swing must always connect.
for (const hz of [10, 15, 25]) for (const fps of [60, 20]) test(`swipes at ${hz} Hz hit the ball at ${fps} fps`, () => {
  for (const seconds of [.15, .25, .5]) for (const off of [-.5, 0, .5]) {
    const g = alone(playing()), points = [], smooth = new SmoothHands({ signal: { points } }); let heard = -1;
    const s = screenAt(camera, -5, R, off), e = screenAt(camera, 5, R, off);
    for (let i = 0, t = 0; t < 1.2; i++, t += 1 / fps) { const k = Math.floor(t * hz); if (k !== heard) { heard = k; const f = Math.min(1, k / hz / seconds); points[0] = { id: 7, alive: true, x: s.x + (e.x - s.x) * f, y: s.y + (e.y - s.y) * f }; } g.update(1 / fps, smooth.update(1 / fps)); }
    assert(types(g).includes('kick'), `missed: ${seconds}s off ${off}`); assert(g.ball.x > 1 || g.score[0] === 1, `ball went to ${g.ball.x}`);
  }
});
test('faster hands make harder shots and nothing exceeds the cap', () => {
  const speed = v => { const g = alone(playing()); let top = 0; for (let i = 0; i < 80; i++) { g.update(dt, [at(Math.min(2, -2 + v * i * dt), 0)]); top = Math.max(top, Math.hypot(g.ball.vx, g.ball.vz)); } return top; };
  const [a, b, c, d] = [2, 6, 12, 60].map(speed); assert(a < b && b < c && c <= d, `${a} ${b} ${c} ${d}`); assert(d <= MAX + 1e-6); assert(a > 1);
});
test('a resting hand lets the ball bounce off, it does not fling it', () => { const g = alone(playing()); g.ball.vx = -4; for (let i = 0; i < 90; i++) { g.update(dt, [at(-2, 0)]); assert(g.ball.x > -2); assert(Math.abs(g.ball.vx) < 4.1); } assert(g.ball.vx > 0); });
test('a goal counts once, even at top speed, and play restarts in the middle', () => {
  for (const s of [-1, 1]) for (const v of [4, 9, COMET]) {
    const g = alone(playing()); g.ball.x = s * 6; g.ball.vx = s * v; g.ball.comet = 2; for (let i = 0; i < 60 * (GOAL_TIME + 3); i++) { g.update(i % 7 ? dt : .1, g.phase === 'goal' ? [at(s * (L - .5), 0)] : []); if (g.phase === 'goal') assert(Math.abs(g.ball.x) <= L + GOAL_D); }
    assert.deepEqual(g.score, s > 0 ? [1, 0] : [0, 1]); assert.equal(types(g).filter(t => t === 'goal').length, 1); assert.equal(g.phase, 'play'); assert(g.ball.x * s > -1 && Math.abs(g.ball.x) < L - 1, 'the side that conceded kicks off');
  }
});
test('posts and boards keep the ball on the pitch from every angle', () => {
  const r = rng(5); for (let n = 0; n < 300; n++) { const g = alone(playing()); Object.assign(g.ball, { x: (r() - .5) * 10, z: (r() - .5) * 6, vx: (r() - .5) * 50, vz: (r() - .5) * 50 }); for (let i = 0; i < 150; i++) { g.update(r() < .1 ? .1 : dt, []); const b = g.ball; if (g.phase === 'play') assert(boards(b.x, b.z).d > R - .02 || Math.abs(b.z) < GOAL, `${b.x},${b.z}`); else assert.equal(g.phase === 'goal' || g.phase === 'restart', true); assert(Math.abs(b.x) < L + GOAL_D && Math.abs(b.z) < W); } }
});
test('the ball never sticks: not at rest, not pinned to a board by a hand, not in a corner', () => {
  const still = alone(playing()); Object.assign(still.ball, { x: -6, z: 4.2 }); let moved = 0; for (let i = 0; i < 60 * 9; i++) { still.update(dt, []); moved = Math.max(moved, Math.hypot(still.ball.vx, still.ball.vz)); } assert(moved > 1, 'a forgotten ball comes back');
  for (const [x, z] of [[0, W - R], [0, -W + R], [-L + R, 3.2], [L - 1.4, W - 1.4], [-L + 1.4, -W + 1.4]]) {
    const g = alone(playing()); Object.assign(g.ball, { x, z }); const w = boards(x, z); const hx = x + w.nx * 1.1, hz = z + w.nz * 1.1; for (let i = 0; i < 60 * 4; i++) { const push = Math.min(.5, i * .01); g.update(dt, [at(hx - w.nx * push, hz - w.nz * push)]); } assert(Math.hypot(g.ball.x - x, g.ball.z - z) > 1.2, `stuck at ${x},${z}`);
  }
  for (let seed = 1; seed < 6; seed++) { const g = playing(seed); g.animals.forEach(a => a.cool = 1); let rest = 0, worst = 0, px = 0, pz = 0; for (let i = 0; i < 60 * 120; i++) { g.idle = 0; g.clock = 40; g.update(dt, []); if (g.phase === 'play') { rest = Math.hypot(g.ball.x - px, g.ball.z - pz) < .01 ? rest + dt : 0; worst = Math.max(worst, rest); px = g.ball.x; pz = g.ball.z; } } assert(worst < 4.5, `seed ${seed} rested ${worst}s`); }
});
test('a keeper always lets go, and a keeper can never score for himself', () => { const g = playing(2); g.playAnimals = () => {}; g.skill = [1, 1]; g.referee = () => { g.skill = [1, 1]; }; let held = 0, worst = 0, saves = 0; for (let n = 0; n < 40; n++) { Object.assign(g.ball, { x: 4, z: 0, y: 0, vx: 8, vz: (n % 5 - 2) * .4, vy: 0, held: null }); g.phase = 'play'; for (let i = 0; i < 150; i++) { g.update(dt, []); held = g.ball.held ? held + dt : 0; worst = Math.max(worst, held); } } saves = types(g).filter(t => t === 'save').length; assert(saves > 0); assert(worst < 1.2); });
test('three passes charge a comet that beats the keeper', () => {
  const g = playing(4); g.playAnimals = () => {}; g.enter('play'); for (let i = 0; i <= CHARGE; i++) g.link(0, 'p' + i); assert.equal(g.chain.n, CHARGE); g.ball.x = 2; g.keepers[1].z = 0;
  for (let i = 0; i < 70; i++) g.update(dt, [at(Math.min(2.5, -1 + i * .25), 0)]); assert(types(g).includes('comet')); assert.deepEqual(g.score, [1, 0]);
});
test('the same toucher cannot charge alone and the other side breaks the chain', () => { const g = playing(); for (let i = 0; i < 9; i++) g.link(0, 'me'); assert.equal(g.chain.n, 0); g.link(0, 'fox'); assert.equal(g.chain.n, 1); g.link(1, 'wolf'); assert.equal(g.chain.n, 0); assert.equal(g.chain.team, 1); });
test('an animal passes to a quiet open hand', () => { const g = playing(6); const a = g.animals[0]; Object.assign(a, { x: -3, z: .2, cool: 0 }); Object.assign(g.ball, { x: -2, z: 0 }); g.keepers[0].cool = 9; let best = 9; for (let i = 0; i < 60 * 5; i++) { g.update(dt, [at(-4, 3.4)]); best = Math.min(best, Math.hypot(g.ball.x + 4, g.ball.z - 3.4)); } assert(g.events.some(e => e.type === 'boot' && e.kind === 'pass')); assert(best < 1.6, `closest ${best}`); });

// Simulated children: they chase the ball and swing at it, with slow reactions.
function child(g, team, { speed = 7, sloppy = .6, id = team + 1, seed = 1, lane = 0 } = {}) {
  const r = rng(seed * 77 + id), d = team ? -1 : 1, me = { x: -d * 4, z: lane, t: 0, aim: 0 };
  return step => { const b = g.ball; me.t -= step; if (me.t <= 0) { me.t = .35; me.aim = (r() - .5) * sloppy * 2; me.go = Math.hypot(b.x - me.x, b.z - me.z) < 1.9 && (b.x - me.x) * d > .5; } let tx = b.x + b.vx * .12, tz = b.z + me.aim; if (!me.go && (b.x - me.x) * d < .8) { tx -= d * 2; tz += me.z > b.z ? 1.7 : -1.7; if (Math.abs(me.z - b.z) < 1.2 && Math.abs(me.x - b.x) < 1.6) tx = me.x; } else if (!me.go) tx -= d * 1.6; else tx += d * 1.8; const dx = tx - me.x, dz = tz - me.z, l = Math.hypot(dx, dz), v = Math.min(me.go ? speed * 1.5 : speed, l * 8); if (l > .01) { me.x += dx / l * v * step; me.z += dz / l * v * step; } me.x = Math.max(-L, Math.min(L, me.x)); me.z = Math.max(-W, Math.min(W, me.z)); return at(me.x, me.z, id); };
}
function full(g, kids, limit = 420) { const seen = new Set(), skills = [], goals = [], all = []; let t = 0; for (; t < limit && !(g.phase === 'party'); t += dt) { seen.add(g.phase); g.update(dt, kids.map(k => k(dt))); if (g.phase === 'play') skills.push([...g.skill]); for (const e of g.events) if (e.type === 'goal') goals.push(e); all.push(...g.events.splice(0)); } return { seen, skills, goals, all, t }; }

test('a whole evening plays from kick-off to celebration and starts again', () => {
  const g = game(11), r = full(g, [child(g, 0), child(g, 1)]);
  for (const p of ['intro', 'ready', 'play', 'goal', 'restart', 'dark', 'relit', 'whistle']) assert(r.seen.has(p), `never saw ${p}`); assert.equal(g.phase, 'party'); assert(g.snow); assert(r.t < 330, `${r.t}s`);
  const s = g.score; if (g.winner >= 0) assert(s[g.winner] > s[1 - g.winner]); else assert.equal(s[0], s[1]);
  for (let t = 0; t < PARTY + INTRO + 1; t += dt) g.update(dt, []); assert.deepEqual(g.score, [0, 0]); assert.equal(g.phase, 'ready'); assert.equal(g.half, 1); assert(!g.snow);
});
test('lights out: no goals, both sides needed, and it always ends', () => {
  const g = game(5); g.enter('play'); g.clock = .01; g.ball.shown = true; g.ball.y = 0; g.update(dt, []); assert.equal(g.phase, 'dark'); const sides = []; let t = 0, seen = 0; for (; t < 120 && g.phase === 'dark'; t += dt) { g.update(dt, []); if (g.lit > seen) { seen = g.lit; sides.push(g.events.filter(e => e.type === 'lamp').at(-1).side); } } assert.equal(g.phase, 'relit', `still dark after ${t}s with nobody helping`); assert.equal(sides.length, RINGS); for (let i = 1; i < RINGS; i++) assert.equal(sides[i], -sides[i - 1]); assert.deepEqual(g.score, [0, 0]);
  const solo = game(5); solo.enter('play'); solo.clock = .01; solo.ball.shown = true; solo.ball.y = 0; solo.update(dt, []); solo.enter('dark'); Object.assign(solo.ball, { x: 7, vx: 14, vz: 0, z: 0 }); for (let i = 0; i < 60; i++) solo.update(dt, []); assert.deepEqual(solo.score, [0, 0]);
});
test('the opponent adapts: weak and strong lone children both get close matches', () => {
  const kinds = { gentle: { speed: 3.2, sloppy: 1.6 }, middling: { speed: 6, sloppy: .9 }, strong: { speed: 8.5, sloppy: .5 }, superhuman: { speed: 11, sloppy: .25 } }, out = {};
  for (const [name, k] of Object.entries(kinds)) { let mine = 0, theirs = 0, gap = 0, wins = 0, easy = 0, n = 14, by = {}; for (let seed = 1; seed <= n; seed++) { const g = game(seed * 13), r = full(g, [child(g, 0, { ...k, seed })]); mine += g.score[0]; theirs += g.score[1]; gap += Math.abs(g.score[0] - g.score[1]); wins += g.winner === 0; for (const e of r.goals) by[e.team + ':' + String(e.by)[0]] = (by[e.team + ':' + String(e.by)[0]] || 0) + 1 / n; easy += r.skills.reduce((s, v) => s + v[1], 0) / r.skills.length; } out[name] = { mine: mine / n, theirs: theirs / n, gap: gap / n, wins, skill: easy / n, by }; }
  console.log(out); assert(out.gentle.skill < out.strong.skill, 'harder opponent for a stronger child');
  for (const [name, o] of Object.entries(out)) { assert(o.mine >= 1.5, `${name} child scores`); assert(o.gap <= (name === 'superhuman' ? 7 : 4), `${name} gap ${o.gap}`); assert(o.theirs >= 1, `${name} has an opponent`); assert(o.wins >= 3, `${name} wins ${o.wins}`); }
});
test('two equal children get equal animals, and the side that is behind gets more help', () => { const g = playing(); g.human = [2, 2]; g.referee(dt); assert.equal(g.skill[0], g.skill[1]); g.score = [3, 0]; g.referee(dt); assert(g.skill[1] > g.skill[0]); g.human = [2, 0]; g.score = [0, 2]; g.referee(dt); assert.equal(g.solo, 0); assert(g.skill[1] < .3); });
test('many hands at once, hands that vanish and an empty screen are all fine', () => {
  const g = game(9), r = rng(3); for (let t = 0; t < 200; t += dt) { const n = Math.floor(6 * (.5 + .5 * Math.sin(t))); g.update(r() < .02 ? .1 : dt, Array.from({ length: n }, (_, i) => ({ id: i + Math.floor(t / 3) * 10, x: .5 + .5 * Math.sin(t * (1 + i * .3) + i), y: .6 + .4 * Math.cos(t * 1.3 + i * 2) }))); for (const v of [g.ball.x, g.ball.y, g.ball.z, g.ball.vx, g.ball.vz]) assert(Number.isFinite(v)); g.events.length = 0; }
  const e = game(2); for (let t = 0; t < 60; t += dt) e.update(dt, []); assert.equal(e.phase, 'ready', 'waits for somebody instead of playing itself');
  e.enter('play'); for (let t = 0; t < 40; t += dt) e.update(dt, []); assert.equal(e.phase, 'ready', 'an abandoned match is cleared'); assert.deepEqual(e.score, [0, 0]);
});
