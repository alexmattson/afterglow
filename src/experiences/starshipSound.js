// Engine, hiss, alarms and the baby sun's voice, on top of the shared generative score.
import { Soundscape } from '../cinema/soundscape.js';
const hz = m => 440 * 2 ** ((m - 69) / 12);
const SCORES = {
  quiet: [9, [[38, 57, 62, 66], [35, 54, 59, 66], [43, 55, 59, 62]]], brave: [6, [[38, 57, 62, 66, 69], [43, 55, 59, 62, 66], [47, 54, 59, 62, 66], [45, 52, 57, 61, 64]]], cold: [8, [[40, 59, 64, 67, 71], [36, 55, 60, 64, 71], [38, 57, 62, 66, 69]]],
  storm: [5, [[35, 54, 59, 62], [34, 53, 58, 62], [31, 55, 58, 62], [33, 52, 57, 61]]], void: [10, [[26, 50, 53], [25, 49, 52]]], home: [7, [[38, 57, 62, 66, 69, 74], [43, 59, 62, 67, 71, 74], [45, 57, 61, 64, 69, 76], [35, 54, 59, 62, 66, 74]]],
};
export class ShipSound extends Soundscape {
  constructor(audio) { super(audio, { bar: 9, chords: SCORES.quiet[1], scale: [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86] }); this.alarmT = 0; this.voiceT = 0; }
  score(name) { const s = SCORES[name]; if (!s || this.chords === s[1]) return; this.bar = s[0]; this.chords = s[1]; this.n = 0; if (this.ctx) this.next = Math.min(this.next, this.ctx.currentTime + 1.2); }
  get on() { return this.ctx?.state === 'running'; }
  start() {
    super.start(); const { ctx } = this; if (!ctx) return; const len = ctx.sampleRate * 2, b = this.noise = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; l = l * .6 + w * .4; d[i] = l; }
    this.nodes = []; const bed = (type, f, q) => { const s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(p).connect(this.bus); s.start(0, Math.random()); this.nodes.push(s); return { k, g, p }; };
    this.engine = bed('lowpass', 160, 1); this.hiss = bed('bandpass', 3200, .8); this.wind = bed('bandpass', 420, 1.4); this.hum = [41, 61.6].map((f, i) => { const o = ctx.createOscillator(), k = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; k.type = 'lowpass'; k.frequency.value = 170; g.gain.value = 0; o.connect(k).connect(g).connect(this.bus); o.start(); this.nodes.push(o); return { o, g, f, i }; });
  }
  bed(dt, { level = 0, engine = 0, pitch = 1, leaks = [], wind = 0 }) {
    this.update(level); if (!this.on) return; const t = this.ctx.currentTime, to = (p, v, k = .25) => p.setTargetAtTime(v, t, k);
    to(this.engine.g.gain, engine * .34); to(this.engine.k.frequency, 110 + engine * 260 * pitch); for (const h of this.hum) { to(h.g.gain, engine * .05); to(h.o.frequency, h.f * pitch, .5); } to(this.wind.g.gain, wind * .3, .6); to(this.wind.k.frequency, 380 + 160 * Math.sin(t * .7), .5);
    const p = leaks.reduce((a, b) => !a || b.alarm > a.alarm ? b : a, null); to(this.hiss.g.gain, p ? (.07 + .13 * p.alarm) * (1 - p.fix) : 0, .1); if (p) { to(this.hiss.p.pan, p.x * 1.6 - .8, .1); to(this.hiss.k.frequency, 2500 + p.fix * 3500, .1); }
  }
  puff(f0, f1, len, level, pan = 0, q = 1) { if (!this.on) return; const { ctx } = this, t = ctx.currentTime, s = ctx.createBufferSource(), k = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = this.noise; s.loop = true; k.type = 'bandpass'; k.Q.value = q; k.frequency.setValueAtTime(f0, t); k.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + len * .15); g.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = pan; s.connect(k).connect(g).connect(p).connect(this.bus); p.connect(this.hall); s.start(t, Math.random()); s.stop(t + len + .05); }
  hit(size, x) { if (!this.on) return; const t = this.ctx.currentTime, pan = x * 1.6 - .8; this.voice('sine', 95, t, 1.1, .5 + size, { to: 28, pan, send: .5 }); this.voice('triangle', 210, t, .5, .22, { to: 60, pan, send: .9 }); this.puff(900, 90, .9, .6, pan); for (let i = 0; i < 4; i++) this.voice('triangle', 1400 + Math.random() * 1800, t + .08 + Math.random() * .4, .25, .018, { pan, send: 1 }); }
  clunk(x) { if (!this.on) return; const t = this.ctx.currentTime, pan = x * 1.6 - .8; this.voice('square', 120, t, .16, .12, { to: 55, pan, cutoff: 700 }); this.voice('triangle', 640, t + .015, .2, .05, { to: 430, pan }); }
  // Two soft notes from the side that needs help. Faster as it gets worse, never harsh.
  alarm(dt, p) { this.alarmT -= dt; if (!p || !this.on || this.alarmT > 0) return; this.alarmT = 3.1 - p.alarm * 1.9; const t = this.ctx.currentTime, pan = p.x * 1.8 - .9, m = { leak: 76, engine: 69, cable: 79, shield: 72 }[p.kind]; for (const [d, n] of [[0, m], [.17, m - 3]]) this.voice('triangle', hz(n), t + d, .3, .055 + .06 * p.alarm, { pan, send: .35, cutoff: 2400 }); }
  // The sun speaks in little glides: up is glad or curious, down is worried.
  chirp(mood = 'ask', level = 1) { if (!this.on) return; const now = this.ctx.currentTime; if (now - this.voiceT < .35) return; this.voiceT = now; const set = { ask: [[520, 760], [700, 980]], glad: [[620, 930], [780, 1170], [930, 1560]], fear: [[760, 470], [620, 380]], sleepy: [[300, 420], [420, 280]], hurt: [[900, 520]], bye: [[520, 780], [780, 1040], [1040, 1560], [780, 1170]] }[mood]; set.forEach(([a, b], i) => { const t = now + i * .15 + Math.random() * .03, k = 1 + (Math.random() - .5) * .08; this.voice('sine', a * k, t, .22, .1 * level, { to: b * k, send: .5, attack: .03 }); this.voice('triangle', a * k * 2, t, .16, .016 * level, { to: b * k * 2, send: .6, attack: .03 }); }); }
  fixed() { this.swell([74, 78, 81, 86], .07); }
  stop() { for (const n of this.nodes || []) try { n.stop((this.ctx?.currentTime || 0) + 1); } catch {} this.nodes = []; super.stop(); }
}
