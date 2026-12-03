import {drawArt} from '../core/art.js';
// Whack-a-Critter — top-down, BIG, lively. 0.5 s click debounce per hole.

import { easeOutCubic, easeOutBack } from '../core/easing.js';

const ROUND_SECONDS = 30;
const HIT_THRESHOLD = 0.16;
const PALETTE = ['#ff5d8f', '#7bf0c8', '#a4d4ff', '#ffd56b', '#e293ff', '#9bff3d'];

export default class WhackCritter {
  static title = 'Whack-a-Critter';
  static hud = 'score+timer';
  static rippleColor = '#ff8b6c';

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
    this.best = readBest('whackCritter');
    this.timeLeft = ROUND_SECONDS;
    this.holes = [];
    this.spawnTimer = 0.3;
    this.gameOver = false;
    this._popups = [];
    this.hud.setScore(0, this.best);
    this.hud.setTime(this.timeLeft);
    this._layout();
  }

  _layout() {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const minDim = Math.min(w, h);

    // Compute a hole-density grid that fills the floor evenly.
    // Target hole diameter ≈ 12 % of short edge, cell spacing ≈ 2× that.
    const targetCell = minDim * 0.22;
    const cols = Math.max(3, Math.round(w / targetCell));
    const rows = Math.max(3, Math.round((h - 100) / targetCell)); // leave 100 px for HUD/title

    const cellW = w / cols;
    const cellH = (h - 100) / rows;
    this.cellW = cellW;
    this.cellH = cellH;
    this.holeR = Math.min(cellW, cellH) * 0.32;
    const offsetY = 100;
    this.cols = cols;
    this.rows = rows;

    const wanted = cols * rows;

    // Grow / shrink hole array as needed (reuse existing state to keep
    // active critters going through a resize).
    while (this.holes.length < wanted) this.holes.push(this._makeHole());
    if (this.holes.length > wanted) this.holes.length = wanted;

    for (let i = 0; i < wanted; i++) {
      const r = (i / cols) | 0;
      const c = i % cols;
      const hole = this.holes[i];
      hole.r = r;
      hole.c = c;
      hole.x = c * cellW + cellW / 2;
      hole.y = offsetY + r * cellH + cellH / 2;
    }
  }

  _makeHole() {
    return {
      r: 0, c: 0, x: 0, y: 0,
      t: 0, dur: 0, state: 'idle', popPhase: 0,
      color: pickColor(),
      wobble: Math.random() * Math.PI * 2,
    };
  }

  resize() { this._layout(); }

  update(dt) {
    if (this.gameOver) {
      this._gameOverT -= dt;
      if (this._gameOverT <= 0) {
        // Auto-restart for infinite loop play.
        this.score = 0;
        this.timeLeft = ROUND_SECONDS;
        this.gameOver = false;
        for (const hh of this.holes) {
          hh.state = 'idle';
          hh.t = 0;
          hh.popPhase = 0;
        }
        this.hud.setScore(0, this.best);
        this.hud.setTime(this.timeLeft);
      }
      this.particles.update(dt);
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.hud.setTime(this.timeLeft);
    if (this.timeLeft <= 0) {
      this.gameOver = true;
      this._gameOverT = 5;
      this.audio.cheer();
      this.particles.burst(80, () => ({
        x: this.viewport.w / 2,
        y: this.viewport.h * 0.3,
        vx: (Math.random() - 0.5) * 600,
        vy: -200 - Math.random() * 400,
        life: 2.4,
        size: 4 + Math.random() * 4,
        color: ['#ff9bd2', '#ffe680', '#a4d4ff', '#7bf0c8'][(Math.random() * 4) | 0],
        additive: true,
        gravity: 280,
        drag: 0.5,
      }));
      return;
    }

    const w = this.viewport.w;
    const h = this.viewport.h;
    const points = this.motion.signal.points;

    // Target roughly 25 % of holes occupied at any time, ramping up as the
    // round ages. Spawn rate scales with total holes so dense floors feel busy.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const pace = Math.max(0.06, 0.35 - (ROUND_SECONDS - this.timeLeft) * 0.005);
      this.spawnTimer = pace * (0.6 / Math.max(1, this.holes.length / 12)) + Math.random() * 0.08;
      const idle = [];
      let active = 0;
      for (const hh of this.holes) {
        if (hh.state === 'idle') idle.push(hh);
        else if (hh.state === 'up') active++;
      }
      const targetActive = Math.max(2, Math.round(this.holes.length * 0.28));
      if (idle.length && active < targetActive) {
        const hole = idle[(Math.random() * idle.length) | 0];
        hole.state = 'up';
        hole.t = 0;
        hole.dur = 1.4 - Math.min(0.7, (ROUND_SECONDS - this.timeLeft) * 0.02);
        hole.popPhase = 0;
        hole.color = pickColor();
      }
    }

    for (const hole of this.holes) {
      hole.wobble += dt * 4;
      if (hole.state === 'up') {
        hole.t += dt;
        hole.popPhase = Math.min(1, hole.popPhase + dt * 4);
        let hit = 0;
        for (let i = 0; i < points.length; i++) {
          const p = points[i];
          if (!p.alive) continue;
          const dx = p.x * w - hole.x;
          const dy = p.y * h - hole.y;
          const r = this.holeR * 1.6 + (p.radius||0)*Math.min(w,h)*.5;
          if (dx * dx + dy * dy < r * r) hit = Math.max(hit, p.intensity);
        }
        if (hit > HIT_THRESHOLD) {
          const nx = hole.x / w;
          const ny = hole.y / h;
          const debounceR = (this.holeR * 1.6) / Math.min(w, h);
          if (this.motion.tryClick(nx, ny, 0.5, debounceR)) this._hit(hole);
        } else if (hole.t >= hole.dur) {
          hole.state = 'down';
          hole.t = 0;
          this._dustPuff(hole);
        }
      } else if (hole.state === 'down') {
        hole.popPhase = Math.max(0, hole.popPhase - dt * 4);
        hole.t += dt;
        if (hole.t > 0.4) hole.state = 'idle';
      } else if (hole.state === 'hit') {
        hole.popPhase = Math.max(0, hole.popPhase - dt * 6);
        hole.t += dt;
        if (hole.t > 0.5) hole.state = 'idle';
      }
    }

    for (let i = this._popups.length - 1; i >= 0; i--) {
      const p = this._popups[i];
      p.life -= dt;
      p.y -= 80 * dt;
      if (p.life <= 0) this._popups.splice(i, 1);
    }

    this.particles.update(dt);
  }

  _hit(hole) {
    hole.state = 'hit';
    hole.t = 0;
    const points = 10;
    this.score += points;
    if (this.score > this.best) {
      this.best = this.score;
      writeBest('whackCritter', this.best);
    }
    this.hud.setScore(this.score, this.best);
    this.audio.thud();
    this.particles.burst(22, () => ({
      x: hole.x, y: hole.y,
      vx: (Math.random() - 0.5) * 360,
      vy: (Math.random() - 0.5) * 360,
      life: 0.7 + Math.random() * 0.4,
      size: 3 + Math.random() * 3,
      color: '#ffe680',
      shape: 'star',
      additive: true,
      drag: 0.6,
      spin: (Math.random() - 0.5) * 10,
    }));
    this._popups.push({ x: hole.x, y: hole.y - 30, life: 1.0, text: '+10' });
  }

  _dustPuff(hole) {
    this.particles.burst(10, () => ({
      x: hole.x + (Math.random() - 0.5) * this.holeR,
      y: hole.y + (Math.random() - 0.5) * this.holeR,
      vx: (Math.random() - 0.5) * 100,
      vy: (Math.random() - 0.5) * 100,
      life: 0.45,
      size: 3 + Math.random() * 3,
      color: 'rgba(200, 180, 150, 0.5)',
      drag: 0.6,
    }));
  }

  render(ctx) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    // Bright meadow background for dark-blob head detection contrast.
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#ffe28a');
    bg.addColorStop(0.45, '#bce97a');
    bg.addColorStop(1, '#7fc66a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    drawArt(ctx,'dino',w,h,.15);

    // Hole rings — pulsing, draw all first as background
    for (const hole of this.holes) {
      const pulse = 1 + Math.sin(hole.wobble) * 0.06;
      ctx.save();
      ctx.translate(hole.x, hole.y);
      // soft fill
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.beginPath();
      ctx.arc(0, 0, this.holeR * pulse, 0, Math.PI * 2);
      ctx.fill();
      // ring
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, this.holeR * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Critters (top-down faces) — pass 2
    for (const hole of this.holes) {
      if (hole.state === 'idle') continue;
      const rise = easeOutCubic(hole.popPhase);
      const hitPop = hole.state === 'hit' ? easeOutBack(1 - Math.min(1, hole.t * 2)) : 1;
      const scale = rise * hitPop;
      if (scale <= 0) continue;
      drawCritterTop(ctx, hole.x, hole.y, this.holeR * 1.1 * scale, hole.color, hole.state === 'hit', hole.wobble);
    }

    for (const p of this._popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 1.2);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#ff7b3d';
      ctx.lineWidth = 5;
      ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }

    this.particles.render(ctx);

    if (this.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, h * 0.25, w, h * 0.4);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 36px system-ui, sans-serif';
      ctx.fillText('Time!', w / 2, h * 0.34);
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.fillStyle = '#ffe680';
      ctx.fillText(`Score: ${this.score}`, w / 2, h * 0.44);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = '#a4d4ff';
      ctx.fillText(`Best: ${this.best}`, w / 2, h * 0.5);
      ctx.restore();
    }
  }

  destroy() { this.holes = null; this._popups = null; }
}

function pickColor() { return PALETTE[(Math.random() * PALETTE.length) | 0]; }

function drawCritterTop(ctx, x, y, r, color, hit, wobble) {
  // Top-down view: a round head, two small ears at the top, big eyes facing up.
  ctx.save();
  ctx.translate(x, y);
  const wob = Math.sin(wobble) * 0.06;
  ctx.rotate(wob);

  // ears
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-r * 0.55, -r * 0.7, r * 0.3, r * 0.35, -0.3, 0, Math.PI * 2);
  ctx.ellipse(r * 0.55, -r * 0.7, r * 0.3, r * 0.35, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // inner ears
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.55, -r * 0.7, r * 0.14, r * 0.18, -0.3, 0, Math.PI * 2);
  ctx.ellipse(r * 0.55, -r * 0.7, r * 0.14, r * 0.18, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // head
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.1, r * 0.22, 0, Math.PI * 2);
  ctx.arc(r * 0.32, -r * 0.1, r * 0.22, 0, Math.PI * 2);
  ctx.fill();

  if (hit) {
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    [-1, 1].forEach((ex) => {
      const cx = ex * r * 0.32;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.13, -r * 0.23);
      ctx.lineTo(cx + r * 0.13, r * 0.03);
      ctx.moveTo(cx + r * 0.13, -r * 0.23);
      ctx.lineTo(cx - r * 0.13, r * 0.03);
      ctx.stroke();
    });
  } else {
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.1, r * 0.1, 0, Math.PI * 2);
    ctx.arc(r * 0.32, -r * 0.1, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // smile / muzzle
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.28, r * 0.18, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // nose
  ctx.fillStyle = '#ff7b3d';
  ctx.beginPath();
  ctx.arc(0, r * 0.15, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function readBest(key) {
  try { return parseInt(localStorage.getItem(`wiggle.best.${key}`) || '0', 10) || 0; } catch { return 0; }
}
function writeBest(key, v) {
  try { localStorage.setItem(`wiggle.best.${key}`, String(v)); } catch {}
}
