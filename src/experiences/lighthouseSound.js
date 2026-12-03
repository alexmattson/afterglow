// The storm's voice: sea, wind, rain, thunder and one horn per boat. The horns are
// tuned to each other, so the harbour at dawn plays the chord the children brought home.
import { Soundscape } from '../cinema/soundscape.js';
const hz = m => 440 * 2 ** ((m - 69) / 12);
export const HORNS = { tug: [50, 50], sail: [69, 74], row: [81, 83, 86], house: [57, 54], fish: [62, 66], speed: [74, 78], tow: [45, 50], liner: [38, 38] };
export const MOODS = {
  warm: [[38, 57, 62, 66, 69], [43, 59, 62, 67, 71], [47, 59, 62, 66, 71], [45, 57, 61, 64, 69]], night: [[35, 54, 59, 62, 66], [43, 55, 59, 62, 67], [40, 55, 59, 64, 67], [42, 54, 58, 61, 66]],
  storm: [[35, 47, 54, 59, 62], [36, 48, 55, 60, 63], [33, 48, 52, 57, 60], [34, 46, 53, 58, 61]], grand: [[35, 47, 54, 59, 62, 66], [43, 50, 55, 59, 67], [38, 50, 57, 62, 66], [45, 52, 57, 61, 69]],
};
export class StormSound extends Soundscape {
  constructor(audio) { super(audio, { bar: 6.5, chords: MOODS.warm, scale: [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86] }); }
  mood(name) { this.chords = MOODS[name]; this.bar = name === 'storm' ? 5 : 6.5; }
  start() {
    super.start(); const { ctx } = this; if (!ctx) return; const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[len - 4000 + i] * (1 - i / 4000); this.noise = buf;
    const bed = (type, f, q) => { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.loopEnd = (len - 4000) / ctx.sampleRate; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = .0001; s.connect(l).connect(g).connect(this.bus); s.start(); return { s, l, g }; };
    this.beds = { sea: bed('lowpass', 320, .4), wind: bed('bandpass', 420, 3.5), howl: bed('bandpass', 900, 9), rain: bed('highpass', 3200, .3), fire: bed('bandpass', 1400, .8) };
  }
  weather(t, { storm, gust, close = 0, fire = 0, hush = 0 }) {
    if (!this.beds || !this.ctx) return; const now = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, now, .25), k = 1 - hush * .85, b = this.beds;
    set(b.sea.g.gain, (.1 + .14 * storm + .05 * Math.sin(t * .7)) * k); set(b.sea.l.frequency, 260 + 260 * storm + 90 * Math.sin(t * .7)); set(b.wind.g.gain, (.015 + storm * .1 + gust * .12) * k); set(b.wind.l.frequency, 300 + 240 * gust + 110 * Math.sin(t * .53)); set(b.howl.g.gain, (storm * .025 + gust * .06 + close * .03) * k); set(b.howl.l.frequency, 700 + 420 * gust + 160 * Math.sin(t * .9)); set(b.rain.g.gain, storm * .035 * (1 - close * .6) * k); set(b.fire.g.gain, fire * (.02 + .03 * Math.random()));
  }
  get live() { return this.ctx?.state === 'running'; }
  burst(type, f, len, level, { attack = .02, to = f, q = .7, send = .4, at = 0 } = {}) { if (!this.live || !this.noise) return; const { ctx } = this, t = ctx.currentTime + at, s = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createGain(); s.buffer = this.noise; s.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); w.gain.value = send; s.connect(l).connect(g).connect(this.bus); g.connect(w).connect(this.hall); s.start(t, Math.random() * 2); s.stop(t + len + .05); }
  thunder() { this.burst('lowpass', 420, 5.5, .5, { attack: .5, to: 55, send: .8 }); this.burst('lowpass', 160, 7, .4, { attack: 1.6, to: 40, send: .5 }); }
  splash(big = 1) { this.burst('bandpass', 900, .7 + big * .5, .07 * big, { attack: .06, to: 260 }); }
  crash() { this.burst('lowpass', 900, 1.6, .34, { attack: .01, to: 70 }); if (this.live) this.voice('triangle', 92, this.ctx.currentTime, 1.1, .3, { to: 38 }); }
  whoosh() { this.burst('bandpass', 350, 1, .09, { attack: .3, to: 1300, q: 1.6 }); }
  horn(name, x = .5, level = 1, sad = false) {
    if (!this.live) return; const t = this.ctx.currentTime, notes = HORNS[name], small = notes[0] > 70, big = name === 'liner';
    notes.forEach((m, i) => { const at = t + i * (small ? .16 : big ? 1.5 : .42), len = small ? .22 : big ? 2.6 : sad ? .95 : .6, f = hz(m); for (const [type, k, l] of small ? [['sine', 1, .1], ['triangle', 2, .03]] : [['sawtooth', 1, .05], ['sawtooth', 1.498, .022], ['triangle', .5, .09]]) this.voice(type, f * k, at, len, l * level * (big ? 2.1 : 1), { attack: small ? .02 : .09, pan: x * 1.4 - .7, send: .9, cutoff: small ? 5000 : big ? 520 : 1100, to: f * k * (sad ? .955 : 1) }); });
  }
  stop() { if (this.beds) for (const b of Object.values(this.beds)) { try { b.s.stop(this.ctx.currentTime + .9); } catch { /* never started */ } } this.beds = null; super.stop(); }
}
