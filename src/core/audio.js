// audio.js — tiny Web Audio sfx, fully procedural (no asset files).
// Lazy-creates AudioContext on first interaction so mobile autoplay rules are respected.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  enabled() {
    return !!this.ctx && !this.muted;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.6;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      const compressor=this.ctx.createDynamicsCompressor();
      compressor.threshold.value=-18; compressor.ratio.value=5;
      this.master.connect(compressor).connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  _envelope(node, t0, attack, hold, release, peak = 1) {
    const g = node.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(peak, t0 + attack);
    g.setValueAtTime(peak, t0 + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  }

  adventure(kind, index=0, combo=1) {
    this.ensure(); if(!this.ctx||this.muted)return;
    const now=this.ctx.currentTime;
    // Bound total polyphony during multi-player bursts.
    this._sfxTimes=(this._sfxTimes||[]).filter(t=>now-t<.25);
    if(this._sfxTimes.length>=8)return;this._sfxTimes.push(now);
    const root=kind==='note'?[261.63,293.66,329.63,349.23,392,440,493.88,523.25][index%8]:[392,440,523.25,587.33,659.25,783.99][(index+Math.min(combo,5))%6];
    const tone=(f,end,delay,duration,level,type='sine')=>{const t=now+delay,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);this._envelope(g,t,.009,.012,duration,level);o.connect(g).connect(this.master);o.start(t);o.stop(t+duration+.03);};
    if(kind==='bubble'){tone(root*1.7,root*.55,0,.12,.22,'triangle');tone(root*2,root*2.6,.035,.16,.10);}
    else if(kind==='hatch'){tone(190,80,0,.15,.24,'triangle');[1,1.5,2].forEach((v,i)=>tone(root*v,root*v,.08+i*.07,.22,.12));}
    else if(kind==='note'){tone(root,root,0,.5,.23,'triangle');tone(root*2,root*2,0,.26,.08);tone(root*3,root*3,0,.13,.035);}
    else if(kind==='candy'){tone(root,root*1.3,0,.11,.18,'triangle');tone(root*1.5,root*1.5,.06,.18,.12);}
    else {[1,1.25,1.5,2].forEach((v,i)=>tone(root*v,root*v,i*.045,.23,.11));}
  }

  pop() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, t0);
    osc.frequency.exponentialRampToValueAtTime(180, t0 + 0.12);
    this._envelope(gain, t0, 0.005, 0.02, 0.1, 0.4);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.16);
  }

  sparkle() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const freqs = [880, 1320, 1760];
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      this._envelope(g, t0 + i * 0.04, 0.005, 0.01, 0.18, 0.2);
      o.connect(g).connect(this.master);
      o.start(t0 + i * 0.04);
      o.stop(t0 + 0.4 + i * 0.04);
    });
  }

  whoosh() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const bufSize = this.ctx.sampleRate * 0.3;
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(400, t0);
    filter.frequency.exponentialRampToValueAtTime(2000, t0 + 0.25);
    const g = this.ctx.createGain();
    this._envelope(g, t0, 0.01, 0.05, 0.2, 0.25);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + 0.3);
  }

  cheer() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      this._envelope(g, t0 + i * 0.08, 0.01, 0.06, 0.18, 0.3);
      o.connect(g).connect(this.master);
      o.start(t0 + i * 0.08);
      o.stop(t0 + 0.5 + i * 0.08);
    });
  }

  thud() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t0);
    osc.frequency.exponentialRampToValueAtTime(40, t0 + 0.18);
    this._envelope(g, t0, 0.005, 0.02, 0.18, 0.5);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.25);
  }

  blip() {
    this.ensure();
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = 660;
    this._envelope(g, t0, 0.003, 0.01, 0.06, 0.15);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.1);
  }
}

export const audio = new Audio();
