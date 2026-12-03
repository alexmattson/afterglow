// The Quiet Bird, music side. No graphics and no Web Audio here: this file decides
// which note sounds when. The band in resonanceBand.js plays what it is told.
//
// Nobody is judged on timing. Whatever a hand does is moved to the next point on the
// beat and to a pitch that fits the chord sounding there, so every child is in tune.
import { REACH } from '../core/reach.js';

const mod = (a, n) => ((a % n) + n) % n;
export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const ch = (root, minor = false) => ({ root, minor, tones: [0, minor ? 3 : 4, 7].map(i => mod(root + i, 12)), pool: (minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]).map(i => mod(root + i, 12)) });
const prog = (key, list) => list.map(d => ch(mod(key + MAJOR[d - 1], 12), [2, 3, 6].includes(d)));

// Three songs, so a second visit is not a repeat: another key, metre, groove and light.
// Themes are [start step, length in steps, midi] for each bar of the chorus.
export const SONGS = [
  { name: 'amber', key: 2, bpm: 92, steps: 16, swing: 0, verse: prog(2, [1, 5, 6, 4, 1, 4, 2, 5]), chorus: prog(2, [4, 5, 3, 6, 4, 5, 1, 1, 4, 5, 3, 6, 2, 5, 1, 1]),
    theme: [[[0, 6, 74], [6, 2, 71], [8, 4, 74], [12, 4, 76]], [[0, 6, 76], [6, 2, 73], [8, 4, 76], [12, 4, 81]], [[0, 8, 78], [8, 4, 76], [12, 4, 73]], [[0, 10, 74], [12, 2, 71], [14, 2, 74]], [[0, 6, 74], [6, 2, 71], [8, 4, 74], [12, 4, 79]], [[0, 4, 78], [4, 8, 76], [12, 4, 73]], [[0, 14, 74]], [[8, 2, 69], [10, 2, 74], [12, 2, 76], [14, 2, 78]],
      [[0, 6, 79], [6, 2, 76], [8, 4, 79], [12, 4, 83]], [[0, 6, 81], [6, 2, 78], [8, 4, 81], [12, 4, 76]], [[0, 6, 81], [6, 2, 78], [8, 4, 76], [12, 4, 78]], [[0, 6, 78], [6, 2, 76], [8, 8, 74]], [[0, 6, 79], [6, 2, 76], [8, 4, 79], [12, 4, 83]], [[0, 6, 81], [6, 2, 78], [8, 4, 78], [12, 4, 76]], [[0, 16, 74]], [[0, 12, 78]]],
    kick: [0, 10], snare: [4, 12], wood: [3, 6, 14], arp: [0, 2, 4, 1, 3, 2, 4, 3],
    light: { lead: '#ffa63d', second: '#ff5f8a', third: '#b07bff', haze: '#6b2c4c', water: '#3a1630', down: '#8f6a86' } },
  { name: 'lagoon', key: 7, bpm: 108, steps: 12, swing: 0, verse: prog(7, [6, 4, 1, 5, 6, 4, 2, 5]), chorus: prog(7, [4, 5, 1, 6, 4, 5, 1, 1, 4, 5, 1, 6, 2, 5, 1, 1]),
    theme: [[[0, 8, 76], [8, 4, 79]], [[0, 8, 78], [8, 4, 74]], [[0, 4, 74], [4, 4, 71], [8, 4, 74]], [[0, 12, 76]], [[0, 8, 76], [8, 4, 79]], [[0, 8, 81], [8, 4, 78]], [[0, 12, 79]], [[4, 4, 74], [8, 4, 79]],
      [[0, 6, 79], [6, 2, 76], [8, 4, 79]], [[0, 6, 81], [6, 2, 78], [8, 4, 81]], [[0, 8, 83], [8, 4, 79]], [[0, 4, 79], [4, 4, 76], [8, 4, 71]], [[0, 4, 72], [4, 4, 76], [8, 4, 79]], [[0, 8, 78], [8, 4, 74]], [[0, 12, 79]], [[0, 10, 83]]],
    kick: [0], snare: [4, 8], wood: [6, 10], arp: [0, 2, 4, 3, 1, 2],
    light: { lead: '#39e0c8', second: '#ffc857', third: '#5a8bff', haze: '#1a5368', water: '#0b2c3a', down: '#5f8a96' } },
  { name: 'rose', key: 10, bpm: 84, steps: 16, swing: .12, verse: prog(10, [1, 6, 4, 5, 3, 4, 2, 5]), chorus: prog(10, [4, 5, 3, 6, 2, 5, 1, 1, 4, 5, 3, 6, 2, 5, 1, 1]),
    theme: [[[0, 4, 70], [4, 4, 75], [8, 6, 79], [14, 2, 77]], [[0, 8, 77], [8, 8, 72]], [[0, 4, 69], [4, 4, 74], [8, 6, 77], [14, 2, 74]], [[0, 12, 74], [14, 2, 72]], [[0, 4, 75], [4, 4, 79], [8, 4, 75], [12, 4, 72]], [[0, 6, 77], [6, 2, 72], [8, 4, 69], [12, 4, 72]], [[0, 14, 74]], [[8, 4, 70], [12, 4, 74]],
      [[0, 4, 79], [4, 4, 75], [8, 6, 79], [14, 2, 82]], [[0, 8, 81], [8, 8, 77]], [[0, 4, 81], [4, 4, 77], [8, 6, 74], [14, 2, 77]], [[0, 12, 79], [14, 2, 77]], [[0, 4, 75], [4, 4, 79], [8, 4, 82], [12, 4, 79]], [[0, 6, 81], [6, 2, 79], [8, 4, 77], [12, 4, 72]], [[0, 16, 74]], [[0, 12, 77]]],
    kick: [0, 7, 10], snare: [8], wood: [4, 11, 13], arp: [0, 1, 2, 4, 3, 4, 2, 1],
    light: { lead: '#ff6fae', second: '#7fd4ff', third: '#ffd36b', haze: '#5d2a66', water: '#2a1240', down: '#9a6f92' } },
];
export const stepSeconds = song => 15 / song.bpm;
export const barSeconds = song => song.steps * stepSeconds(song);

// ---------------------------------------------------------------- pitch
// Crystal 0 is the biggest and lowest. Ten crystals are two octaves of the chord's
// own five-note scale, which holds no semitones, so no two of them can ever clash.
export function bell(chord, i, base = 62) {
  const first = [...chord.pool].map(pc => base + mod(pc - base, 12)).sort((a, b) => a - b), n = first.length;
  return first[mod(i, n)] + 12 * Math.floor(i / n);
}
// Triad in the inversion that sits closest to the middle of the keyboard: smooth chord changes.
export function voicing(chord, centre = 62) {
  let best = null, bd = 99;
  for (let k = 0; k < 3; k++) for (let o = 3; o < 6; o++) { let last = o * 12 + chord.tones[k]; const v = [last]; for (let j = 1; j < 3; j++) { const pc = chord.tones[(k + j) % 3]; last += mod(pc - last, 12); v.push(last); } const d = Math.abs(v.reduce((a, b) => a + b) / 3 - centre); if (d < bd) { bd = d; best = v; } }
  return best;
}
export const bassNote = chord => 36 + mod(chord.root - 36 + 5, 12) - 5 + (mod(chord.root - 36 + 5, 12) - 5 < -3 ? 12 : 0);

// ---------------------------------------------------------------- beat
// The next grid point that can still be played cleanly. `from` is a position in steps.
export const quantise = (from, grid = 2, guard = .12) => Math.ceil((from + guard) / grid - 1e-9) * grid;

// ---------------------------------------------------------------- stage: where things are (screen 0..1)
const ring = [[.075, .80, .46], [.155, .825, .50], [.232, .80, .54], [.302, .81, .585], [.366, .79, .63]];
export const CRYSTALS = ring.flatMap(([x, base, top], k) => [{ i: k * 2, x, base, top }, { i: k * 2 + 1, x: 1 - x, base, top }]).map(c => ({ ...c, r: .036 - Math.floor(c.i / 2) * .002 }));
export const THREADS = Array.from({ length: 18 }, (_, i) => { const x = .06 + i / 17 * .88, mid = Math.abs(x - .5); return { i, x, top: REACH + .004, end: .425 + (i % 3) * .016 - (mid < .12 ? .012 : 0) }; });
export const POOL = .86, NEST = { x: .5, y: .6, r: .115 };
export const HOLD = .8;

const segment = (ax, ay, bx, by, px, py) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(ax + dx * t - px, ay + dy * t - py); };
// Hands arrive 10 to 25 times a second, so test the whole path since the last frame.
export function touching(c, ax, ay, bx, by, aspect, reach = 1) {
  let d = 9; for (let k = 0; k <= 6; k++) { const y = c.top + .02 + (c.base - c.top - .02) * k / 6; d = Math.min(d, segment(ax * aspect, ay, bx * aspect, by, c.x * aspect, y)); } return d < c.r * 1.25 * reach;
}

// ---------------------------------------------------------------- memory of what was played
const weight = (s, steps) => s % steps === 0 ? 4 : s % (steps === 12 ? 4 : 8) === 0 ? 3 : s % 4 === 0 ? 2 : s % 2 === 0 ? 1 : 0;
// One clear line out of everybody's notes: strong beats first, never more than `most` a bar.
export function phrase(notes, from, bars, steps, most = 5) {
  const slots = new Map(); for (const n of notes) { const s = n.step - from; if (s < 0 || s >= bars * steps) continue; const g = s - s % 2; if (!slots.has(g) || slots.get(g) < n.i) slots.set(g, n.i); }
  const keep = []; for (let b = 0; b < bars; b++) { const list = [...slots].filter(([s]) => Math.floor(s / steps) === b).sort((a, c) => weight(c[0], steps) - weight(a[0], steps) || a[0] - c[0]).slice(0, most); keep.push(...list); }
  keep.sort((a, b) => a[0] - b[0]); return keep.map(([step, i], k) => ({ step, i, len: Math.min(8, (keep[k + 1]?.[0] ?? bars * steps) - step) }));
}
const SEED = { 16: [[0, 4], [4, 5], [8, 7], [14, 5], [16, 4], [24, 2], [32, 4], [36, 5], [40, 8], [48, 7], [56, 5]], 12: [[0, 4], [8, 5], [12, 7], [20, 5], [24, 4], [32, 2], [36, 5], [44, 4]] };
// The four bars of theirs that make the best tune, over two thousand notes or over three.
export function bestMelody(notes, steps) {
  let best = [], score = -1; const bars = 4, last = notes.reduce((m, n) => Math.max(m, n.step), 0);
  for (let from = 0; from <= last; from += steps * 2) { const p = phrase(notes, from, bars, steps), filled = new Set(p.map(n => Math.floor(n.step / steps))).size, variety = new Set(p.map(n => n.i)).size, leaps = p.reduce((a, n, k) => a + (k && Math.abs(n.i - p[k - 1].i) > 5 ? 1 : 0), 0), s = Math.min(p.length, 16) + variety * 1.2 + filled * 3 - leaps * .6 + from / (last + 1); if (s > score) { score = s; best = p; } }
  if (best.length < 7) { const have = new Set(best.map(n => n.step)); best = [...best, ...SEED[steps].filter(([s]) => !have.has(s) && !best.some(n => Math.abs(n.step - s) < 4)).map(([step, i]) => ({ step, i, len: 4 }))].sort((a, b) => a.step - b.step); best.forEach((n, k) => { n.len = Math.min(8, (best[k + 1]?.step ?? bars * steps) - n.step); }); }
  return best;
}

// ---------------------------------------------------------------- the arc
// `need` is how much playing a section asks of one child; `min` and `max` are bars.
export const SECTIONS = {
  egg: { min: 4, max: 24, need: 11, every: 2, next: 'chick' }, chick: { min: 8, max: 20, need: 26, every: 4, next: 'bloom' }, bloom: { min: 12, max: 24, need: 40, every: 4, next: 'choir' }, choir: { min: 12, max: 24, need: 44, every: 4, next: 'hush' },
  hush: { min: 8, max: 8, need: 0, every: 8, next: 'finale' }, finale: { min: 28, max: 28, need: 0, every: 28, next: 'coda' }, coda: { min: 8, max: 8, need: 0, every: 8, next: 'egg' },
};
export const ORDER = Object.keys(SECTIONS);
export const CHORUS = 8, LIFT = 16, LAST = 24; // finale bars: their tune, then the theme, a key higher, the last chord
// Several children fill a section at about the pace of one: more is needed, and a
// storm of notes only counts up to a limit.
export const crewNeed = (need, crew) => need * (1 + .22 * (Math.max(1, Math.min(10, crew)) - 1));
export const crewCap = crew => 3.4 + .75 * (Math.max(1, Math.min(10, crew)) - 1);

export class Piece {
  constructor({ song = 0, now = 0 } = {}) { this.visit = 0; this.begin(song, now); this.crew = 1; this.quiet = 0; this.present = 0; }
  begin(song, at) { this.number = mod(song, SONGS.length); this.song = SONGS[this.number]; this.origin = at; this.done = -1; this.notes = []; this.melody = null; this.voices = 1; this.singing = []; this.sung = new Map(); this.section = 'egg'; this.start = 0; this.credit = 0; this.barCredit = 0; this.energy = 0; this.was = null; }
  // Bars differ in length between songs; sections should not.
  plan(id) { const s = SECTIONS[id], k = s.need ? 2.6 / barSeconds(this.song) : 1, bars = n => Math.max(1, Math.round(n * k / s.every)) * s.every; return { ...s, min: bars(s.min), max: bars(s.max) }; }
  get stepTime() { return stepSeconds(this.song); }
  timeOf(step) { const s = this.song.swing && mod(step, 4) === 2 ? this.song.swing * 2 : 0; return this.origin + (step + s) * this.stepTime; }
  position(now) { return (now - this.origin) / this.stepTime; }
  beatPhase(now) { return mod(this.position(now) / 4, 1); }
  bar(step) { return Math.floor(step / this.song.steps); }
  // Sections change a moment before they sound, so a note may still belong to the last one.
  at(step) { return this.was && this.bar(step) < this.start ? this.was : this; }
  chordAt(step) { const { section, start } = this.at(step), b = this.bar(step) - start, list = section === 'finale' ? this.song.chorus : this.song.verse; if (section === 'finale') return b >= LAST ? this.song.chorus[6] : list[mod(b, list.length)]; if (section === 'coda') return [this.song.chorus[6], this.song.chorus[4]][mod(b >> 1, 2)]; return list[mod(b, list.length)]; }
  shiftAt(step) { const { section, start } = this.at(step); return section === 'finale' && this.bar(step) - start >= LIFT || section === 'coda' ? 2 : 0; }
  get progress() { const s = SECTIONS[this.section]; return s.need ? Math.min(1, this.credit / crewNeed(s.need, this.crew)) : 1; }
  // Coming back after a pause (menu, hidden window): keep the place in the song.
  resync(now) { const lost = now - this.timeOf(this.done + 1); if (lost > .5) this.origin += lost + .05; }

  // A hand touched something. Returns the note that will sound and when.
  strike(now, kind, i) {
    const opening = this.section === 'egg', grid = kind === 'bell' && !opening ? 2 : 1; let step = quantise(this.position(now), grid);
    // Four things at one instant is a chord; more becomes a run.
    this.load ||= new Map(); for (const k of this.load.keys()) if (k < step - 8) this.load.delete(k); while ((this.load.get(step) || 0) >= 4 && step < this.position(now) + 6) step += grid; if ((this.load.get(step) || 0) >= 6) return null; this.load.set(step, (this.load.get(step) || 0) + 1);
    const { section } = this.at(step), chord = this.chordAt(step), up = this.shiftAt(step), at = this.timeOf(step); let m;
    if (kind === 'bell') { m = bell(chord, i) + up; this.notes.push({ step, i }); if (this.notes.length > 1200) this.notes.splice(0, 400); }
    else if (kind === 'harp') m = bell(chord, i % 10, 74) + up; else if (kind === 'bird') m = bell(chord, i % 10, 79) + up;
    else m = 38 + mod(chord.root + (i % 2 ? 7 : 0) - 38, 12) + (i % 4 ? 0 : 12) + up; // the lake: root and fifth, deepest in the middle
    this.barCredit += kind === 'bell' ? 1 : .7; return { voice: kind, i, m, at, step, v: section === 'hush' ? .4 : .8, dur: kind === 'bird' ? .22 : 1 };
  }
  // Which crystals are being held right now. Held crystals sing; two or more make harmony.
  hold(list) { this.singing = [...new Set(list)].slice(0, 6); this.voices = Math.max(this.voices, this.singing.length); }

  tick(now, hands = 0, ahead = .16) {
    this.resync(now); const out = []; this.present = hands;
    while (this.done + 1 <= this.position(now + ahead)) { const step = ++this.done; this.onStep(step, out); } return out;
  }
  onStep(step, out) {
    const { song } = this, inBar = mod(step, song.steps); if (inBar === 0 && step > 0) { const at = this.timeOf(step); if (this.onBar(step, out)) return this.restart(at, out); }
    const at = this.timeOf(step), st = this.stepTime, put = e => out.push({ ...e, at: at + (e.late || 0) * st, dur: (e.len || 1) * st });
    for (const e of arrange(this, step)) put(e); this.sing(step, inBar, put);
  }
  onBar(step, out) {
    const bar = this.bar(step), cap = crewCap(this.crew) * barSeconds(this.song) / 2.6, gain = Math.min(cap, this.barCredit + (this.present ? .5 : 0)); this.barCredit = 0; this.crew = Math.max(1, this.present, this.crew - .12); this.energy += (Math.min(1, gain / cap) - this.energy) * .4; this.credit += gain; this.quiet = this.present ? 0 : this.quiet + barSeconds(this.song);
    const s = this.plan(this.section), n = bar - this.start; if (s.need && this.quiet > 45 && this.section !== 'egg') { this.visit++; out.push({ voice: 'section', id: 'sleep', at: this.timeOf(step) }); this.number--; return true; }
    if (n < s.min || n % s.every) return false; if (!(this.credit >= crewNeed(s.need, this.crew) || (n >= s.max && this.present && this.credit > s.need * .3))) return false;
    if (s.next === 'egg') { this.visit++; return true; }
    if (s.next === 'hush') this.melody = bestMelody(this.notes, this.song.steps); this.was = { section: this.section, start: this.start }; this.section = s.next; this.start = bar; this.credit = 0; out.push({ voice: 'section', id: s.next, at: this.timeOf(step) }); return false;
  }
  restart(at, out) { const n = this.number + 1; this.begin(n, at); out.push({ voice: 'section', id: 'egg', at, song: this.number }); this.onStep(this.done = 0, out); }
  // Held crystals: a breath every half bar, so letting go fades within a beat or two.
  sing(step, inBar, put) {
    const half = this.song.steps / 2, n = this.singing.length, chord = this.chordAt(step), up = this.shiftAt(step); if (!n) { this.sung.clear(); return; }
    for (const i of this.singing) { const fresh = !this.sung.has(i); if (!(fresh && inBar % 2 === 0) && !(inBar % half === 0 && step - this.sung.get(i) >= 4)) continue; this.sung.set(i, step); const len = half - inBar % half + 2; put({ voice: 'choir', i, m: bell(chord, i, 55) + up, len, v: .75, pan: CRYSTALS.find(c => c.i === i).x * 1.4 - .7, fresh }); }
    for (const i of this.sung.keys()) if (!this.singing.includes(i)) this.sung.delete(i);
    // The harmony belongs to holding together: two open a chord, three add the deep
    // voice, four or more the high one. One hand alone never hears it.
    if (n >= 2 && inBar % half === 0) { const v = voicing(chord, 60); v.forEach((m, k) => put({ voice: 'choir', harmony: true, m: m + up, len: half + 2, v: .3 + .06 * n, pan: (k - 1) * .6 })); if (n >= 3) put({ voice: 'choir', harmony: true, m: bassNote(chord) + 12 + up, len: half + 2, v: .5, pan: 0 }); if (n >= 4) v.forEach((m, k) => put({ voice: 'choir', harmony: true, m: m + 12 + up, len: half + 2, v: .22, pan: (1 - k) * .7 })); }
  }
}

// ---------------------------------------------------------------- the arrangement
// Everything the cave itself plays on one step. `len` is in steps.
export function arrange(p, step) {
  const { song, section, start, energy, melody } = p, S = song.steps, s = mod(step, S), bar = Math.floor(step / S) - start, chord = p.chordAt(step), up = p.shiftAt(step), v3 = voicing(chord), root = bassNote(chord) + up, out = [], add = (voice, m, len, v, more) => out.push({ voice, m, len, v, ...more });
  const pad = (v, len = S + 3) => { if (s === 0) v3.forEach((m, k) => add('pad', m + up, len, v, { pan: (k - 1) * .5 })); }, has = (list, x = s) => list.includes(x), beat = s % 4 === 0, live = .55 + .45 * energy;
  const drums = (k, level = 1) => {
    if (has(song.kick)) add('kick', 0, 1, (s === 0 ? .9 : .6) * level); if (k > 1 && has(song.snare)) add('brush', 0, 1, (S === 12 ? .4 : .6) * level);
    if (s % 2 === 0) add('shaker', 0, 1, (s % 4 === 2 ? .5 : .26) * level); if (k > 1 && has(song.wood) && (bar % 2 || s > 8)) add('wood', 76 + (s % 3) * 5, 1, .34 * level, { pan: s % 2 ? .5 : -.5 });
    if (k > 2 && bar % 4 === 3 && s >= S - 4) add('tom', 50 - (s - S + 4) * 3, 1, .55 * level, { pan: (s - S + 2) * .3 });
  };
  const arp = (v, every = 2, oct = 62) => { if (s % every === 0) { const k = song.arp[(step / every | 0) % song.arp.length]; add('pluck', bell(chord, k, oct) + up, 3, v * (beat ? 1 : .75), { pan: Math.sin(step * 1.3) * .5 }); } };
  const line = (list, offset, voice, v, base = 62, lead = true) => { const n = list.find(q => q.step === offset); if (n) add(voice, bell(chord, n.i, base) + up, n.len, v, { i: n.i, memory: lead }); };
  if (section === 'egg') {
    pad(.34); if (bar % 2 === 0 && s === 0) add('drip', 86 + mod(chord.root + 7 - 86, 12), 4, .5, { pan: -.4 }); if (has([6, 11]) && bar % 2) add('drip', bell(chord, 7 + (s % 2), 74) + up, 4, .3, { pan: .5 });
    const eager = p.progress; if (s === 0 || (s === 3) || (eager > .55 && has([S / 2, S / 2 + 3]))) add('heart', 0, 1, (s % (S / 2) === 0 ? .7 : .5) * (.6 + eager * .4), { lub: s % (S / 2) === 0 });
  } else if (section === 'chick') {
    if (bar === 0 && s < 10) add('harp', bell(chord, s, 74) + up, 3, .7 - s * .03, { pan: s * .16 - .8 }); if (bar === 0 && s === 0) add('cymbal', 0, S, .45); // the shell breaks
    pad(.36); drums(1, .62 + .2 * (bar >= 4)); if (s === 0) add('bass', root, S * .55, .7); if (s === S - 4 && bar % 2) add('bass', root + 7, 3, .45); if (bar >= 4) arp(.26 * live, 4);
    echo(p, step, s, bar, chord, up, add, 3);
  } else if (section === 'bloom') {
    pad(.4); drums(bar >= 4 ? 3 : 2, .8); if (s === 0) add('bass', root, S * .45, .8); if (has(song.kick.slice(1)) || (S === 12 && s === 8)) add('bass', root + (bar % 2 ? 7 : 0), 3, .55); arp(.34 * live, 2); if (bar % 4 === 3 && s >= S / 2 && s % 2 === 0) add('drip', bell(chord, 5 + (s - S / 2) / 2, 74) + up, 3, .26);
    echo(p, step, s, bar, chord, up, add, 6);
  } else if (section === 'choir') {
    pad(.5); drums(3, .72); if (s === 0) add('bass', root, S * .5, .82); if (s === S / 2) add('bass', root + 12, 4, .4); arp(.3 * live, 2, 62); if (s === 0) add('strings', v3[2] + 12 + up, S + 1, .3, { pan: .4 });
    echo(p, step, s, bar, chord, up, add, 8);
  } else if (section === 'hush') {
    const off = mod(bar * S + s, 4 * S); if (s === 0) pad(bar < 4 ? .16 : .3); line(melody, off, 'box', bar < 4 ? .8 : .7, 62); if (bar >= 4) { line(melody, off, 'bird', .5, 74, false); if (s === 0) add('strings', v3[1] + up, S + 2, .12 + (bar - 4) * .06, { pan: -.3 }); if (s === 0) add('bass', root, S, .3 + (bar - 4) * .08); }
    if (bar === 5 && s === 0) add('riser', 38 + mod(song.key - 38, 12), S * 3, .8); if (bar === 7 && s % (s < S / 2 ? 2 : 1) === 0) add('timp', 38 + mod(song.key + 7 - 38, 12), 2, .16 + .5 * s / S);
  } else if (section === 'finale') {
    const last = bar >= LAST, crowd = Math.min(1, (p.voices - 1) / 3);
    if (last) {
      if (bar === LAST && s === 0) { [root - 12, root].forEach(m => add('bass', m, S * 3, .9)); v3.forEach((m, k) => { add('strings', m + up, S * 3, .5, { pan: (k - 1) * .6 }); add('strings', m + 12 + up, S * 3, .4, { pan: (1 - k) * .6 }); add('choir', m + up, S * 3, .6, { harmony: true, pan: (k - 1) * .5 }); add('horn', m - 12 + up, S * 3, .4); }); add('kick', 0, 1, 1); add('cymbal', 0, S * 3, .9); add('timp', root, 8, .9); }
      if (bar <= LAST + 1 && step % 2 === 0) add('pluck', bell(chord, (bar - LAST) * (S / 2) + s / 2 - (bar > LAST ? S / 4 : 0), 50) + up, 6, .42 - (bar - LAST) * .12, { pan: Math.sin(step) * .7 }); if (bar === LAST + 2 && s % 4 === 0) add('drip', bell(chord, 9 - s / 4, 74) + up, 6, .34);
      return out;
    }
    if (s === 0 && has([0, CHORUS, LIFT], bar)) { add('cymbal', 0, S * 2, bar === LIFT ? 1 : .8); add('timp', root, 8, .9); }
    if (bar === LIFT - 1 && s >= S / 2) add('timp', 38 + mod(song.key + 9 - 38, 12), 2, .25 + .5 * (s - S / 2) / (S / 2));
    pad(.5); drums(3, 1); if (has([0, S / 2])) add('bass', root, S / 2 - 1, .95); if (has([S / 2 - 2, S - 2])) add('bass', root + 12, 2, .5); arp(.4, bar >= CHORUS ? 1 : 2, 62);
    if (s === 0) v3.forEach((m, k) => { add('strings', m + up, S + 2, bar < CHORUS ? .3 : .4, { pan: (k - 1) * .7 }); add('choir', m + up, S + 3, .3 + .3 * crowd, { harmony: true, pan: (1 - k) * .6 }); if (crowd > .6 || bar >= LIFT) add('choir', m + 12 + up, S + 3, .16 + .16 * crowd, { harmony: true, pan: (k - 1) * .8 }); });
    const mine = mod(bar * S + s, 4 * S);
    if (bar < CHORUS) { line(melody, mine, 'bird', .85, 74); line(melody, mine, 'bell', .6, 62, false); if (bar >= 4) line(melody, mine, 'horn', .4, 50, false); }
    else { const t = song.theme[(bar - CHORUS) % 16].find(n => n[0] === s); if (t) { add('lead', t[2] + up, t[1], .8, { theme: true }); add('horn', t[2] - 12 + up, t[1], bar >= LIFT ? .6 : .42, { theme: true }); if (bar >= LIFT) add('bird', t[2] + 12 + up, t[1], .5, { theme: true }); } line(melody, mine, 'bell', bar >= LIFT ? .55 : .4, 62); }
  } else if (section === 'coda') {
    if (s === 0 && bar % 2 === 0) pad(.42 - bar * .03, S * 2 + 4); if (bar < 6) { const m = melody.filter(n => n.step < S * 2); line(m, mod(bar * S + s, 4 * S), 'box', .6 - bar * .07, 62); } if (s === 0 && bar % 2 === 0) add('bass', root, S * 1.6, .45 - bar * .05); if (s === 0 && bar === 1) add('bird', bell(chord, 7, 74) + up, 10, .4, { far: true }); if (s === 0 && bar === 4) add('bird', bell(chord, 9, 74) + up, 12, .2, { far: true });
  }
  return out;
}
// Every fourth bar the bird answers with what it just heard, better each section.
function echo(p, step, s, bar, chord, up, add, most) {
  const S = p.song.steps; if (bar % 4 !== 3) return; if (s === 0) { const from = step - S * 2; p.answer = phrase(p.notes, from, 2, S, 3); const halves = p.answer.map(n => ({ ...n, step: n.step % S })).sort((a, b) => a.step - b.step); p.answer = []; for (const n of halves) if (!p.answer.length || n.step - p.answer.at(-1).step >= 2) p.answer.push(n); p.answer = p.answer.slice(0, most); p.answer.forEach((n, k) => { n.len = Math.min(6, (p.answer[k + 1]?.step ?? S) - n.step); }); }
  const n = p.answer?.find(q => q.step === s); if (n) add('bird', bell(chord, n.i, 74) + up, n.len, .7, { i: n.i, answer: true, shaky: p.section === 'chick' });
}
