// Generative score for the flagship experiences: slow pads plus notes the players cause.
const hz = m => 440 * 2 ** ((m - 69) / 12);
export class Soundscape {
  constructor(audio, { chords, scale, bar = 7 }) { Object.assign(this, { audio, chords, scale, bar, n: 0, level: 0, last: 0 }); }
  start() {
    this.audio.ensure(); const ctx = this.ctx = this.audio.ctx; if (!ctx) return;
    this.bus = ctx.createGain(); this.bus.gain.value = .0001; this.bus.gain.exponentialRampToValueAtTime(1.5, ctx.currentTime + 3); this.bus.connect(this.audio.master);
    const len = ctx.sampleRate * 3.5, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    this.hall = ctx.createConvolver(); this.hall.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; this.hall.connect(wet).connect(this.bus);
    this.next = ctx.currentTime + .1;
  }
  voice(type, f, t, len, level, { attack = .01, pan = 0, send = .6, cutoff = 0, to = f } = {}) {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), s = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * .8);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + len); p.pan.value = Math.max(-1, Math.min(1, pan)); s.gain.value = send;
    let head = o; if (cutoff) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cutoff; o.connect(l); head = l; } head.connect(g).connect(p).connect(this.bus); p.connect(s).connect(this.hall); o.start(t); o.stop(t + len + .05);
  }
  update(level) {
    if (!this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime; if (this.next < now - 1) this.next = now + .05;
    if (this.next < now + .3) { const ch = this.chords[this.n++ % this.chords.length]; ch.forEach((m, i) => { for (const d of [.997, 1.003]) this.voice(i ? 'sawtooth' : 'triangle', hz(m) * d, this.next, this.bar * 1.5, (i ? .016 : .06) * (.7 + level), { attack: this.bar * .45, pan: (i % 2 ? 1 : -1) * .4, cutoff: 380 + level * 1300 }); }); this.next += this.bar; }
  }
  // x 0..1 chooses pitch, so moving across the wall plays a melody that always fits.
  note(x, strength = .5, type = 'triangle') {
    if (!this.ctx || this.ctx.state !== 'running') return; const now = this.ctx.currentTime; if (now - this.last < .07) return; this.last = now;
    const m = this.scale[Math.max(0, Math.min(this.scale.length - 1, Math.floor(x * this.scale.length)))]; this.voice(type, hz(m), now, 1.5, .05 + .07 * strength, { pan: x * 1.6 - .8, send: .9 }); this.voice('sine', hz(m + 12), now, .7, .02 * strength, { pan: x * 1.6 - .8 });
  }
  swell(notes, gap = .16) { if (this.ctx?.state === 'running') notes.forEach((m, i) => this.voice('triangle', hz(m), this.ctx.currentTime + i * gap, 3.2, .1, { attack: .05, pan: i / notes.length * 1.2 - .6, send: 1 })); }
  call(f, to, len = 2.6, level = .16) { if (this.ctx?.state !== 'running') return; const t = this.ctx.currentTime; this.voice('sine', f, t, len, level, { attack: len * .25, to, send: 1 }); this.voice('triangle', f * 1.5, t + .08, len * .9, level * .22, { attack: len * .3, to: to * 1.5, send: 1, cutoff: 1400 }); }
  rumble(len = 4) { if (this.ctx?.state !== 'running') return; const t = this.ctx.currentTime; for (const f of [38, 47, 58]) this.voice('sawtooth', f, t, len, .16, { attack: len * .4, cutoff: 130, send: .3, to: f * .8 }); }
  heartbeat() { if (this.ctx?.state !== 'running') return; const t = this.ctx.currentTime; for (const [d, l] of [[0, .5], [.26, .34]]) this.voice('sine', 78, t + d, .42, l, { to: 40, send: .25 }); }
  riser(len) { if (this.ctx?.state !== 'running') return; const t = this.ctx.currentTime; for (const [a, b] of [[110, 440], [165, 660], [220, 880]]) for (const d of [.995, 1.005]) this.voice('sawtooth', a * d, t, len * 1.12, .03, { attack: len, to: b * d, cutoff: 1500, send: .9 }); }
  // The moment itself: deep boom, wide warm chord, bells climbing out of it.
  wonder(root, chord) {
    if (this.ctx?.state !== 'running') return; const t = this.ctx.currentTime; this.voice('sine', hz(root), t, 5, .5, { to: hz(root - 12), send: .4 });
    chord.forEach((m, i) => { for (const d of [.994, 1, 1.006]) this.voice('sawtooth', hz(m) * d, t, 10, .034, { attack: .35, cutoff: 2300, pan: (i / chord.length - .5) * 1.6, send: 1 }); });
    for (let i = 0; i < 28; i++) this.voice('sine', hz(chord[i % chord.length] + 12 + 12 * (i % 3 === 2)), t + .3 + i * .16, 2.6, .05 * (1 - i / 40), { pan: Math.sin(i * 1.9), send: 1 });
  }
  stop() { if (!this.ctx) return; const b = this.bus, t = this.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(Math.max(.0001, b.gain.value), t); b.gain.exponentialRampToValueAtTime(.0001, t + .8); setTimeout(() => b.disconnect(), 1000); this.ctx = null; }
}
