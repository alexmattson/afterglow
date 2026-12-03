// The Quiet Bird's orchestra. Every instrument is synthesised once into a small sample
// bank (no files), so one note costs only a player, a gain and a panner. Works the same
// on a live AudioContext and an OfflineAudioContext, which is how levels are checked.
const hz = m => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- instruments
// Held sounds are a few detuned players reading one harmonic table. Every frequency and
// vibrato is a multiple of 1/2 Hz, so a two second loop joins without a click.
const formants = list => f => list.reduce((a, [c, w, g]) => a + g * Math.exp(-(((f - c) / w) ** 2)), .012);
const ah = formants([[730, 170, 1], [1100, 200, .55], [2600, 420, .22], [3300, 500, .12]]), ooh = formants([[360, 130, 1], [820, 180, .35], [2500, 400, .05]]);
const HELD = {
  pad: { zones: [48, 53, 58, 63, 68], players: 3, cents: 9, vibrato: .0012, rate: 1, harmonic: n => n ** -1.7, drift: .22 },
  strings: { zones: [45, 51, 57, 63, 69, 75, 81, 87], players: 4, cents: 8, vibrato: .0032, rate: 5, harmonic: (n, f) => n ** -1.05 / (1 + (n * f / 3600) ** 2), drift: .16 },
  choir: { zones: [43, 49, 55, 60, 65, 70, 75, 80, 86], players: 4, cents: 7, vibrato: .0042, rate: 5, harmonic: (n, f) => n ** -.35 * (ah(n * f) * .75 + ooh(n * f) * .6), drift: .2 },
  horn: { zones: [40, 46, 52, 58, 64, 70, 76], players: 2, cents: 3, vibrato: .0012, rate: 4.5, harmonic: (n, f) => (n === 1 ? .8 : 1) * Math.exp(-n * .42) / (1 + (n * f / 2200) ** 3), drift: .06 },
  lead: { zones: [62, 68, 74, 80, 86, 91], players: 3, cents: 5, vibrato: .006, rate: 5.5, harmonic: (n, f) => n ** -.9 * (1 + 1.1 * Math.exp(-(((n * f - 1500) / 700) ** 2))) / (1 + (n * f / 4200) ** 2), drift: .1 },
  bass: { zones: [26, 32, 38, 44, 50], players: 1, cents: 0, vibrato: 0, rate: 1, harmonic: n => [0, 1, .34, .2, .08, .05, .02][n] || 0, drift: .03 },
};
// Struck sounds are sums of ringing partials: [ratio, loudness, seconds to fall by 60 dB at A4].
const STRUCK = {
  bell: { zones: [55, 61, 67, 73, 79, 85, 91], length: 3.2, partials: [[1, 1, 3.2], [2.003, .34, 2.1], [3.011, .1, 1.1], [4.18, .2, .7], [6.79, .09, .35], [9.4, .04, .16]], click: .1, beat: .0011 },
  box: { zones: [55, 62, 69, 76, 83, 90], length: 2.4, partials: [[1, 1, 2.4], [2.001, .14, 1], [4.05, .12, .4], [6.27, .16, .2], [10.2, .05, .08]], click: .06, beat: .0006 },
  pluck: { zones: [43, 49, 55, 61, 67, 73, 79, 85, 91], length: 1.7, partials: [[1, 1, 1.5], [2, .62, 1], [3, .34, .7], [4.01, .2, .5], [5.02, .12, .35], [6.04, .07, .25], [8, .03, .15]], click: .05, beat: .0008 },
  harp: { zones: [67, 73, 79, 85, 91, 97, 103], length: 2, partials: [[1, 1, 1.9], [2, .5, 1.1], [3.003, .16, .6], [4.01, .12, .35], [7.1, .05, .12]], click: .05, beat: .001 },
  drip: { zones: [72, 79, 86, 93, 100], length: 1.1, partials: [[1, 1, .9], [2.01, .07, .3]], click: 0, beat: 0, drop: .07 },
  pool: { zones: [36, 41, 46, 51, 56], length: 1.2, partials: [[1, 1, 1.1], [1.59, .3, .45], [2.14, .16, .3], [2.9, .1, .2]], click: .3, beat: 0, drop: .5 },
  tom: { zones: [38, 43, 48, 53], length: .7, partials: [[1, 1, .6], [1.59, .28, .25], [2.3, .12, .15]], click: .25, beat: 0, drop: .4 },
  timp: { zones: [31, 36, 41, 46, 51], length: 2.6, partials: [[1, 1, 2.2], [1.5, .6, 1.5], [1.98, .32, 1.1], [2.44, .16, .7]], click: .35, beat: 0, drop: .04 },
  wood: { zones: [76, 84], length: .16, partials: [[1, 1, .11], [2.7, .4, .05]], click: .2, beat: 0 },
};
const LENGTH = 2;
function held(spec, midi, rate, random) {
  const f0 = hz(midi), n = Math.round(LENGTH * rate), T = 2048, table = new Float32Array(T + 1); let power = 0;
  for (let h = 1; h * f0 < Math.min(9000, rate * .42) && h < 72; h++) { const a = spec.harmonic(h, f0); power += a * a; const ph = h * h * 2.39; for (let i = 0; i <= T; i++) table[i] += a * Math.sin(TAU * h * i / T + ph); }
  const k = .5 / Math.sqrt(power * spec.players), snap = v => Math.max(1, Math.round(v * LENGTH)) / LENGTH, out = [];
  for (let c = 0; c < 2; c++) {
    const d = new Float32Array(n); for (let p = 0; p < spec.players; p++) {
      const f = snap(f0 * 2 ** ((random() * 2 - 1) * spec.cents / 1200)), vr = snap(spec.rate + (random() - .5)), vp = random() * TAU, dp = random() * TAU, start = random(), depth = spec.vibrato * f / (vr || 1) / TAU;
      for (let i = 0; i < n; i++) { const t = i / rate; let x = start + f * t + depth * Math.sin(TAU * vr * t + vp); x -= Math.floor(x); x *= T; const j = x | 0; d[i] += k * (table[j] + (table[j + 1] - table[j]) * (x - j)) * (1 + spec.drift * Math.sin(TAU * t / LENGTH + dp)); }
    } out.push(d);
  } return out;
}
function struck(spec, midi, rate, random) {
  const f0 = hz(midi), n = Math.round(spec.length * rate), d = new Float32Array(n), far = Math.sqrt(440 / f0);
  for (const [ratio, level, seconds] of spec.partials) for (const side of spec.beat && ratio < 2.1 ? [-1, 1] : [0]) {
    const f = f0 * ratio * (1 + side * spec.beat); if (f > rate * .45) continue; const fall = Math.exp(-6.9 / (clamp(seconds * far, .04, spec.length) * rate)), a = level * (side ? .5 : 1); let g = a, ph = 0;
    for (let i = 0; i < n; i++) { ph += TAU * f * (spec.drop ? 1 + spec.drop * Math.exp(-i / rate * 38) : 1) / rate; d[i] += g * Math.sin(ph); g *= fall; }
  }
  const c = Math.round(.006 * rate); let low = 0; for (let i = 0; i < c * 4; i++) { low += (random() * 2 - 1 - low) * .5; d[i] += spec.click * low * Math.exp(-i / c); }
  return [finish(d, rate)];
}
// Two millisecond fade in, short fade out, and a peak of one.
function finish(d, rate, peak = 1) { const a = Math.round(.0015 * rate), z = Math.round(.03 * rate), n = d.length; let m = 0; for (let i = 0; i < n; i++) { if (i < a) d[i] *= i / a; if (i > n - z) d[i] *= (n - i) / z; m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= peak / (m || 1); return d; }
function noise(rate, seconds, shape, random) { const n = Math.round(seconds * rate), d = new Float32Array(n); let low = 0, low2 = 0; for (let i = 0; i < n; i++) { const t = i / rate, w = random() * 2 - 1, { cut, level } = shape(t); low += (w - low) * cut; const high = w - low; low2 += (high - low2) * .55; d[i] = low2 * level; } return finish(d, rate); }
const HITS = {
  kick: (rate, r) => { const n = Math.round(.42 * rate), d = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / rate; ph += TAU * (46 + 85 * Math.exp(-t * 34)) / rate; d[i] = Math.tanh(1.3 * Math.sin(ph) * Math.exp(-t * 9.5)) + .05 * (r() - .5) * Math.exp(-t * 300); } return finish(d, rate); },
  heart: (rate) => { const n = Math.round(.4 * rate), d = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / rate; ph += TAU * (44 + 34 * Math.exp(-t * 18)) / rate; d[i] = Math.sin(ph) * Math.exp(-t * 11) * Math.min(1, t * 90); } return finish(d, rate); },
  shaker: (rate, r) => noise(rate, .12, t => ({ cut: .62, level: Math.min(1, t * 70) * Math.exp(-t * 48) }), r),
  brush: (rate, r) => noise(rate, .3, t => ({ cut: .2, level: Math.min(1, t * 160) * (Math.exp(-t * 26) + .25 * Math.exp(-t * 11)) }), r),
  cymbal: (rate, r) => noise(rate, 4.5, t => ({ cut: .5, level: Math.min(1, t * 25) * (.55 * Math.exp(-t * 1.1) + .45 * Math.exp(-t * 7)) }), r),
};
const banks = new Map();
// Builds in slices so the picture keeps moving; kept for the next visit.
export async function loadBank(rate, pause = () => new Promise(r => setTimeout(r))) {
  if (!banks.has(rate)) banks.set(rate, (async () => {
    const r = seeded(4711), bank = {}, make = chans => { const b = new AudioBuffer({ length: chans[0].length, numberOfChannels: chans.length, sampleRate: rate }); chans.forEach((d, i) => b.copyToChannel(d, i)); return b; }; let t = performance.now();
    const breathe = async () => { if (performance.now() - t > 9) { await pause(); t = performance.now(); } };
    for (const [name, s] of Object.entries(HELD)) { bank[name] = { loop: true, zones: [] }; for (const m of s.zones) { bank[name].zones.push([m, make(held(s, m, rate, r))]); await breathe(); } }
    for (const [name, s] of Object.entries(STRUCK)) { bank[name] = { zones: [] }; for (const m of s.zones) { bank[name].zones.push([m, make(struck(s, m, rate, r))]); await breathe(); } }
    for (const [name, f] of Object.entries(HITS)) { bank[name] = { zones: [[0, make([f(rate, r)])]] }; await breathe(); }
    // A long stone room: early echoes, then a tail that darkens as it fades.
    const len = Math.round(3.6 * rate); bank.room = make([0, 1].map(() => { const d = new Float32Array(len); let low = 0; for (let i = 0; i < len; i++) { const t = i / rate; low += (r() * 2 - 1 - low) * (.06 + .5 * Math.exp(-t * 2.2)); d[i] = low * Math.exp(-t * 2.1) * Math.min(1, t * 45); } for (let k = 0; k < 7; k++) d[Math.round((.013 + .019 * k + r() * .011) * rate)] += (r() < .5 ? -1 : 1) * .5 / (1 + k * .5); let e = 0; for (const v of d) e += v * v; const g = 1 / Math.sqrt(e); for (let i = 0; i < len; i++) d[i] *= g; return d; }));
    return bank;
  })()); return banks.get(rate);
}

// How each voice sits in the mix: loudness, attack, release, room, delay, filter.
const MIX = {
  pad: { g: .11, a: .5, r: 1.1, room: .5, cut: 1500, duck: true }, strings: { g: .15, a: .22, r: .7, room: .55, duck: true }, choir: { g: .125, a: .16, r: .7, room: .75 }, horn: { g: .14, a: .07, r: .3, room: .6 }, lead: { g: .27, a: .05, r: .22, room: .5 }, bass: { g: .27, a: .012, r: .12, room: .06 },
  bell: { g: .21, room: .55, echo: .22 }, box: { g: .3, room: .6, echo: .2 }, pluck: { g: .34, room: .35, echo: .16 }, harp: { g: .32, room: .6, echo: .25 }, drip: { g: .2, room: .8, echo: .3 }, pool: { g: .3, room: .4 }, tom: { g: .42, room: .4 }, timp: { g: .32, room: .6 }, wood: { g: .5, room: .4 },
  kick: { g: .44, room: .05 }, heart: { g: .5, room: .15 }, shaker: { g: .36, room: .15 }, brush: { g: .5, room: .3 }, cymbal: { g: .3, room: .5 },
};
const FULL = .8; // the limiter adds its own make-up gain; this takes it back
export class Band {
  constructor(ctx, out, bank, { limit = true, cap = 130 } = {}) { this.cap = cap;
    this.ctx = ctx; this.bank = bank; this.live = new Set(); const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.bus = g(FULL); this.mix = g(.9); this.duck = g(1); this.room = ctx.createConvolver(); this.room.normalize = false; this.room.buffer = bank.room; this.roomIn = g(.9); this.roomCut = ctx.createBiquadFilter(); this.roomCut.type = 'highpass'; this.roomCut.frequency.value = 170; this.roomIn.connect(this.roomCut).connect(this.room).connect(this.mix);
    this.echoIn = g(1); this.echo = ctx.createDelay(1.5); this.echo.delayTime.value = .4; this.echoBack = g(.34); this.echoCut = ctx.createBiquadFilter(); this.echoCut.type = 'lowpass'; this.echoCut.frequency.value = 2600; this.echoIn.connect(this.echo).connect(this.echoCut).connect(this.echoBack).connect(this.echo); this.echoCut.connect(this.mix); this.echoCut.connect(this.roomIn); this.duck.connect(this.mix);
    // Catches the loudest moment of a crowd; ordinary playing stays under it.
    const c = this.limiter = ctx.createDynamicsCompressor(); c.threshold.value = -9; c.knee.value = 8; c.ratio.value = 8; c.attack.value = .004; c.release.value = .16; if (limit) this.mix.connect(c).connect(this.bus); else this.mix.connect(this.bus); this.bus.connect(out);
  }
  tempo(stepTime) { this.echo.delayTime.setTargetAtTime(stepTime * 3, this.ctx.currentTime, .2); }
  zone(voice, m) { const z = this.bank[voice].zones; let best = z[0]; for (const q of z) if (Math.abs(q[0] - m) < Math.abs(best[0] - m)) best = q; return best; }
  keep(src, nodes) { this.live.add(src); src.onended = () => { this.live.delete(src); for (const n of nodes) n.disconnect(); }; }
  play(e) {
    const { ctx } = this, t = Math.max(e.at, ctx.currentTime + .002); if (e.voice === 'bird') return this.bird(e, t); if (e.voice === 'riser') return this.riser(e, t); const q = MIX[e.voice]; if (!q || (this.live.size > this.cap && e.v < .6)) return;
    const [z, buffer] = this.zone(e.voice, e.m), s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), nodes = [s, g, p], v = q.g * e.v, loop = this.bank[e.voice].loop; s.buffer = buffer; if (z) s.playbackRate.value = 2 ** ((e.m - z) / 12); p.pan.value = clamp(e.pan || 0, -1, 1) * .85; let head = s;
    if (q.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = q.cut * (.5 + e.v); s.connect(f); head = f; nodes.push(f); }
    if (loop) { const a = Math.min(q.a, e.dur * .5), end = t + Math.max(e.dur, a + .03); s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, end); g.gain.setTargetAtTime(0, end, q.r / 3); s.start(t, (e.m * .37 + t * .61) % LENGTH); s.stop(end + q.r * 2); } else { g.gain.value = v; s.start(t); }
    head.connect(g).connect(p).connect(q.duck ? this.duck : this.mix); const send = (to, amount) => { if (!amount) return; const k = ctx.createGain(); k.gain.value = amount; p.connect(k).connect(to); nodes.push(k); }; send(this.roomIn, q.room); send(this.echoIn, q.echo); this.keep(s, nodes);
    if (e.voice === 'kick') { const d = this.duck.gain; d.setTargetAtTime(1 - .28 * e.v, t, .012); d.setTargetAtTime(1, t + .07, .11); }
  }
  // The bird whistles: a pure tone that leans into each note, with breath and a warble.
  bird(e, t) {
    const { ctx } = this, f = hz(e.m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), p = ctx.createStereoPanner(), k = ctx.createGain(), end = t + Math.max(.1, e.dur * .92), level = (e.far ? .06 : .16) * e.v, from = e.shaky ? f * .72 : f * .94;
    o2.type = 'triangle'; for (const [x, r] of [[o, 1], [o2, 2]]) { x.frequency.setValueAtTime(from * r, t); x.frequency.exponentialRampToValueAtTime(f * (e.shaky ? 1.05 : 1) * r, t + (e.shaky ? .11 : .045)); if (e.shaky) x.frequency.exponentialRampToValueAtTime(f * .985 * r, end); else x.frequency.setTargetAtTime(f * r, t + .05, .03); }
    w.frequency.value = e.shaky ? 11 : 5.8; wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(f * (e.shaky ? .016 : .009), t + Math.min(.4, e.dur * .6)); w.connect(wg); wg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .03); g.gain.setTargetAtTime(level * .78, t + .05, .1); g.gain.setTargetAtTime(0, end, .045); g2.gain.value = .12; p.pan.value = e.far ? .3 : 0; k.gain.value = e.far ? 2.4 : .75; o.connect(g); o2.connect(g2).connect(g); g.connect(p).connect(this.mix); p.connect(k).connect(this.roomIn); for (const x of [o, o2, w]) { x.start(t); x.stop(end + .4); this.live.add(x); } o2.onended = () => this.live.delete(o2); w.onended = () => this.live.delete(w); this.keep(o, [o, o2, w, g, g2, wg, p, k]);
  }
  riser(e, t) {
    const { ctx } = this, end = t + e.dur; [[12, 0], [19, .4], [24, -.4], [31, 0]].forEach(([up, pan]) => { const [z, b] = this.zone('strings', e.m + up), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(), k = ctx.createGain(); s.buffer = b; s.loop = true; const r = 2 ** ((e.m + up - z) / 12); s.playbackRate.value = r; f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(5200, end); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(.12 * e.v, end - .06); g.gain.linearRampToValueAtTime(0, end + .05); p.pan.value = pan; k.gain.value = .6; s.connect(f).connect(g).connect(p).connect(this.mix); p.connect(k).connect(this.roomIn); s.start(t); s.stop(end + .1); this.keep(s, [s, f, g, p, k]); });
  }
  fadeIn(seconds = 1.5) { const g = this.bus.gain, t = this.ctx.currentTime; g.setValueAtTime(0, t); g.linearRampToValueAtTime(FULL, t + seconds); }
  // Fade, then take the whole graph apart so nothing outlives the visit.
  stop(seconds = .7) {
    if (this.closed) return; this.closed = true; const t = this.ctx.currentTime, g = this.bus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + seconds);
    for (const s of this.live) try { s.stop(t + seconds + .05); } catch { /* already over */ } setTimeout(() => { for (const n of [this.bus, this.mix, this.duck, this.roomIn, this.roomCut, this.room, this.echoIn, this.echo, this.echoBack, this.echoCut, this.limiter]) n.disconnect(); this.room.buffer = null; this.live.clear(); }, seconds * 1000 + 250);
  }
}
