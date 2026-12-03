import {drawArt} from '../core/art.js';
// Pop the Balloons — floor-projection style.
// Big, lively, top-down balloons scattered across the floor.
// 0.5 s position-based debounce so each stomp pops one balloon, not five.

import { easeOutBack } from '../core/easing.js';

const POP_THRESHOLD = 0.16;
const RESPAWN_MIN = 0.6;
const RESPAWN_MAX = 1.6;

const PALETTE = [
  '#ff3d8b',
  '#ff6b3d',
  '#ffd23d',
  '#3dffa1',
  '#3dc8ff',
  '#8b3dff',
  '#ff3dd6',
  '#9bff3d',
];

export default class BalloonPop {
  static title = 'Pop the Balloons';
  static hud = 'score';
  static rippleColor = '#ffffff';

  constructor({ ctx, motion, particles, audio, hud, viewport }) {
    this.ctx = ctx;
    this.motion = motion;
    this.particles = particles;
    this.audio = audio;
    this.hud = hud;
    this.viewport = viewport;
  }

  init() {
    this.score = 0;
    this.best = readBest('balloonPop');
    this.balloons = [];
    this.popups = [];
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0;
    this._layoutBalloons();
    this.hud.setScore(0, this.best);
  }

  resize() {
    this._layoutBalloons();
  }

  _layoutBalloons() {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const area = w * h;
    // Big balloons → fewer per unit area than before, but still dense.
    const count = Math.max(18, Math.min(40, Math.round(area / 18000)));
    if (this.balloons.length > count) this.balloons.length = count;
    while (this.balloons.length < count) this.balloons.push(this._makeBalloon());
    for (let i = 0; i < this.balloons.length; i++) this._respawnBalloon(this.balloons[i]);
  }

  _makeBalloon() {
    return {
      x: 0, y: 0, size: 50, color: '#ff3d8b',
      bobPhase: 0, bobSpeed: 1, bobAmp: 8,
      breatheSpeed: 2, breathePhase: 0,
      alive: true, popping: 0, respawnIn: 0,
    };
  }

  _respawnBalloon(b) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const minDim = Math.min(w, h);
    // BIG: 8–14% of the shorter screen edge.
    b.size = minDim * (0.08 + Math.random() * 0.06);
    const pad = b.size + 18;
    b.x = pad + Math.random() * (w - pad * 2);
    b.y = pad + 60 + Math.random() * (h - pad * 2 - 80);
    b.color = PALETTE[(Math.random() * PALETTE.length) | 0];
    b.bobPhase = Math.random() * Math.PI * 2;
    b.bobSpeed = 0.8 + Math.random() * 1.6;
    b.bobAmp = 6 + Math.random() * 8;
    b.breatheSpeed = 1.5 + Math.random() * 1.5;
    b.breathePhase = Math.random() * Math.PI * 2;
    b.alive = true;
    b.popping = 0;
  }

  update(dt) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const points = this.motion.signal.points;

    for (const b of this.balloons) {
      if (!b.alive) {
        b.respawnIn -= dt;
        if (b.respawnIn <= 0) this._respawnBalloon(b);
        continue;
      }
      if (b.popping > 0) {
        b.popping -= dt * 3.5;
        if (b.popping <= 0) {
          b.alive = false;
          b.respawnIn = RESPAWN_MIN + Math.random() * (RESPAWN_MAX - RESPAWN_MIN);
        }
        continue;
      }
      b.bobPhase += dt * b.bobSpeed;
      b.breathePhase += dt * b.breatheSpeed;

      let hit = 0;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (!p.alive) continue;
        const dx = p.x * w - b.x;
        const dy = p.y * h - b.y;
        const r = b.size + (p.radius||0)*Math.min(w,h)*.5;
        if (dx * dx + dy * dy < r * r) hit = Math.max(hit, p.intensity);
      }
      if (hit > POP_THRESHOLD) {
        const nx = b.x / w;
        const ny = b.y / h;
        const debounceR = (b.size / Math.min(w, h)) * 0.95;
        if (this.motion.tryClick(nx, ny, 0.5, debounceR)) this._pop(b);
      }
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      p.y -= 80 * dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    this.particles.update(dt);
  }

  _pop(b) {
    this.combo++;
    this.comboTimer = 1.2;
    const pts = 10 * Math.min(5, this.combo);
    this.score += pts;
    if (this.score > this.best) {
      this.best = this.score;
      writeBest('balloonPop', this.best);
    }
    this.hud.setScore(this.score, this.best);
    this.popups.push({ x: b.x, y: b.y, text: `+${pts}`, life: 1.1, color: b.color });
    this.audio.pop();
    this.audio.adventure?.('bubble',this.combo,this.combo);
    if(this.combo%5===0)this.audio.cheer?.();
    if (this.combo >= 3) this.shake = Math.min(0.8, this.combo * 0.08);

    // Big colorful burst — scaled to balloon size.
    const burst = 32;
    const speed = b.size * 10;
    this.particles.burst(burst, () => ({
      x: b.x,
      y: b.y,
      vx: (Math.random() - 0.5) * speed,
      vy: (Math.random() - 0.5) * speed,
      life: 0.7 + Math.random() * 0.5,
      size: 3 + Math.random() * 4,
      color: b.color,
      additive: true,
      drag: 0.6,
    }));
    // White sparkle accents
    this.particles.burst(10, () => ({
      x: b.x,
      y: b.y,
      vx: (Math.random() - 0.5) * speed * 1.2,
      vy: (Math.random() - 0.5) * speed * 1.2,
      life: 0.6,
      size: 2 + Math.random() * 2,
      color: '#ffffff',
      additive: true,
      drag: 0.7,
    }));
    b.popping = 1;
  }

  render(ctx) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 14 : 0;

    // Bright party gradient — contrast for head silhouettes.
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffd2e8');
    bg.addColorStop(0.5, '#fff2d0');
    bg.addColorStop(1, '#c9eaff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    drawArt(ctx,'candy',w,h,.15);
    // confetti dots scattered
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 50; i++) {
      const px = (i * 73) % w;
      const py = (i * 131) % h;
      ctx.fillRect(px, py, 3, 3);
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Pass 1: additive halos
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const b of this.balloons) {
      if (!b.alive || b.popping > 0) continue;
      const y = b.y + Math.sin(b.bobPhase) * b.bobAmp;
      const haloR = b.size * 1.9;
      const g = ctx.createRadialGradient(b.x, y, 0, b.x, y, haloR);
      g.addColorStop(0, withAlpha(b.color, 0.55));
      g.addColorStop(1, withAlpha(b.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, y, haloR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Pass 2: solid bodies (top-down circles, no strings)
    for (const b of this.balloons) {
      if (!b.alive) continue;
      const popScale = b.popping > 0 ? easeOutBack(1 - b.popping) * 1.8 : 1;
      if (popScale <= 0) continue;
      const breathe = 1 + Math.sin(b.breathePhase) * 0.04;
      const y = b.popping > 0 ? b.y : b.y + Math.sin(b.bobPhase) * b.bobAmp;
      const r = b.size * popScale * breathe;

      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, y, r, 0, Math.PI * 2);
      ctx.fill();

      if (b.popping === 0) {
        // shine
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(b.x - r * 0.32, y - r * 0.38, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
        // micro shine
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.arc(b.x - r * 0.18, y - r * 0.48, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.3);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    this.particles.render(ctx);

    if (this.combo >= 3) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.comboTimer);
      ctx.fillStyle = '#ffe680';
      ctx.font = 'bold 42px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 12;
      ctx.fillText(`COMBO x${this.combo}`, w / 2, h - 48);
      ctx.restore();
    }
    ctx.restore();
  }

  destroy() {
    this.balloons = null;
    this.popups = null;
  }
}

function withAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function readBest(key) {
  try { return parseInt(localStorage.getItem(`wiggle.best.${key}`) || '0', 10) || 0; } catch { return 0; }
}
function writeBest(key, v) {
  try { localStorage.setItem(`wiggle.best.${key}`, String(v)); } catch {}
}
