// Soccer Striker — sideways pitch below the reach line, goals left and right,
// scoreboard in the stadium above. Yellow defends the left goal, blue the right.

import { REACH } from '../core/reach.js';

const ROUND_SECONDS = 120;

export default class SoccerStriker {
  static title = 'Soccer';
  static hud = null; // we draw a custom scoreboard on the pitch
  static rippleColor = '#ffffff';

  constructor({ ctx, motion, particles, audio, viewport }) {
    this.ctx = ctx;
    this.motion = motion;
    this.particles = particles;
    this.audio = audio;
    this.viewport = viewport;
  }

  init() {
    this.home = 0;
    this.away = 0;
    this.timeLeft = ROUND_SECONDS;
    this.best = readBest('soccerStrikerBest');
    this.ball = { x: 0, y: 0, vx: 0, vy: 0, r: 18, spin: 0 };
    this.celebrate = 0;
    this.lastScorer = null; // 'home' | 'away'
    this.roundOver = false;
    this.roundOverTimer = 0;
    this._layout();
    this._resetBall(false);
  }

  resize() { this._layout(); }

  _layout() {
    const { w, h } = this.viewport;
    const top = h * (REACH + 0.02);
    const pitch = this.pitch = { x: 0, y: top, w, h: h - top };
    const goalH = pitch.h * 0.5;
    const goalW = Math.max(36, w * 0.045);
    const y = pitch.y + (pitch.h - goalH) / 2;
    this.goalLeft = { x: 0, y, w: goalW, h: goalH };
    this.goalRight = { x: w - goalW, y, w: goalW, h: goalH };
    this.ball.r = Math.max(28, Math.min(60, Math.min(w, h) * 0.075));
  }

  _resetBall() {
    this.ball.x = this.viewport.w / 2;
    this.ball.y = this.pitch.y + this.pitch.h / 2;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.spin = 0;
  }

  _resetRound() {
    this.home = 0;
    this.away = 0;
    this.timeLeft = ROUND_SECONDS;
    this.roundOver = false;
    this.lastScorer = null;
    this._resetBall();
  }

  update(dt) {
    if (this.roundOver) {
      this.roundOverTimer -= dt;
      if (this.roundOverTimer <= 0) this._resetRound();
      this.particles.update(dt);
      return;
    }

    const w = this.viewport.w;
    const h = this.viewport.h;
    const b = this.ball;
    const points = this.motion.signal.points;

    // One goal counts once: the ball rests in the net, then returns to the middle.
    if (this.celebrate > 0) {
      this.celebrate = Math.max(0, this.celebrate - dt);
      if (this.celebrate === 0) this._resetBall();
      this.particles.update(dt);
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) { this._endRound(); return; }

    // Each motion point near the ball applies an outward impulse.
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (!p.alive) continue;
      const px = p.x * w;
      const py = p.y * h;
      const dx = b.x - px;
      const dy = b.y - py;
      const d = Math.sqrt(dx * dx + dy * dy) + 1;
      const range = 0.15 * Math.min(w, h);
      if (d > range) continue;
      const strength = p.intensity * (1 - d / range);
      // Strong, snappy impulse — ball blasts off when touched.
      b.vx += (dx / d) * strength * 3000 * dt;
      b.vy += (dy / d) * strength * 3000 * dt;
      b.spin += strength * 32;

      this.particles.burst(2, () => ({
        x: b.x + (Math.random() - 0.5) * 22,
        y: b.y + (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 90,
        vy: -30 - Math.random() * 50,
        life: 0.4,
        size: 2 + Math.random() * 2,
        color: '#c5e88f',
        gravity: 280,
      }));
    }

    // Low friction keeps the ball lively; the cap keeps it catchable.
    b.vx *= 1 - dt * 0.25;
    b.vy *= 1 - dt * 0.25;
    const speed = Math.hypot(b.vx, b.vy);
    const cap = w * 0.75;
    if (speed > cap) { b.vx *= cap / speed; b.vy *= cap / speed; }
    b.spin *= 1 - dt * 0.6;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += b.vx * 0.02;

    const top = this.pitch.y + b.r;
    if (b.y < top) { b.y = top; b.vy = Math.abs(b.vy) * 0.92; this.audio.thud(); }
    if (b.y > h - b.r) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * 0.92; this.audio.thud(); }

    // End walls bounce, except through the goal mouths.
    const goal = this.goalLeft;
    const inMouth = b.y > goal.y && b.y < goal.y + goal.h;
    if (inMouth && b.x < goal.w) this._goal('away');
    else if (inMouth && b.x > w - goal.w) this._goal('home');
    else if (!inMouth && b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.92; this.audio.thud(); }
    else if (!inMouth && b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.92; this.audio.thud(); }

    this.particles.update(dt);
  }

  _goal(scorer) {
    if (scorer === 'home') this.home++;
    else this.away++;
    this.lastScorer = scorer;
    this.celebrate = 1.5;
    this.audio.cheer();
    this.particles.burst(60, () => ({
      x: this.ball.x, y: this.ball.y,
      vx: (Math.random() - 0.5) * 400,
      vy: (Math.random() - 0.5) * 400,
      life: 1.6,
      size: 3 + Math.random() * 3,
      color: ['#ff9bd2', '#ffe680', '#a4d4ff', '#fff', '#7bf0c8'][(Math.random() * 5) | 0],
      additive: true,
      gravity: 200,
      drag: 0.45,
    }));
  }

  _endRound() {
    this.roundOver = true;
    this.roundOverTimer = 5;
    const total = this.home + this.away;
    if (total > this.best) {
      this.best = total;
      writeBest('soccerStrikerBest', this.best);
    }
    this.audio.cheer();
  }

  render(ctx) {
    const w = this.viewport.w;
    const h = this.viewport.h;

    const P = this.pitch;
    // ---- Stadium ----
    const sky = ctx.createLinearGradient(0, 0, 0, P.y);
    sky.addColorStop(0, '#14264d'); sky.addColorStop(1, '#2b4f86');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, P.y);
    const step = Math.max(18, w / 70);
    for (let row = 0; row < 3; row++) for (let i = 0; i * step < w; i++) {
      ctx.fillStyle = ['#ff8b6c', '#ffd23d', '#a4d4ff', '#c9b6ff', '#7bf0c8'][(i * 7 + row * 3) % 5] + '70';
      ctx.beginPath();
      ctx.arc((i + (row % 2) / 2) * step, P.y - 14 - row * step * 0.8, step * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- Pitch ----
    ctx.fillStyle = '#2f8a2f';
    ctx.fillRect(P.x, P.y, P.w, P.h);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    const stripe = w / 12;
    for (let x = 0; x < w; x += stripe * 2) ctx.fillRect(x, P.y, stripe, P.h);

    // ---- Markings ----
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    const m = 8, my = P.y + P.h / 2;
    ctx.strokeRect(m, P.y + m, w - m * 2, P.h - m * 2);
    ctx.beginPath();
    ctx.moveTo(w / 2, P.y + m);
    ctx.lineTo(w / 2, h - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, my, P.h * 0.17, 0, Math.PI * 2);
    ctx.stroke();
    const boxW = w * 0.13, boxH = P.h * 0.72;
    ctx.strokeRect(m, my - boxH / 2, boxW, boxH);
    ctx.strokeRect(w - m - boxW, my - boxH / 2, boxW, boxH);

    // ---- Goals ----
    drawGoal(ctx, this.goalLeft, '#ffe680');
    drawGoal(ctx, this.goalRight, '#a4d4ff');

    // ---- Ball trail ----
    const b = this.ball;
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (speed > 80) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, speed / 1100);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = b.r * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }

    // ---- Ball ----
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.spin * 0.02);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, b.r + 6, b.r * 0.9, b.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // white sphere
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    // center pentagon
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-1.5, -b.r * 0.95, 3, b.r * 0.4);
      ctx.restore();
    }
    ctx.restore();

    this.particles.render(ctx);

    // ---- Scoreboard ----
    drawScoreboard(ctx, w, P.y, this.timeLeft, this.home, this.away);

    if (this.celebrate > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.celebrate);
      ctx.fillStyle = '#ffe680';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 16;
      ctx.fillText('GOAL!', w / 2, P.y + P.h / 2 + 20);
      ctx.restore();
    }

    if (this.roundOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(0, h * 0.3, w, h * 0.4);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 32px system-ui, sans-serif';
      const winner =
        this.home === this.away
          ? 'Draw!'
          : this.home > this.away
          ? 'Yellow wins!'
          : 'Blue wins!';
      ctx.fillText(winner, w / 2, h * 0.4);
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.fillStyle = '#ffe680';
      ctx.fillText(`${this.home} : ${this.away}`, w / 2, h * 0.48);
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(`New round in ${Math.ceil(this.roundOverTimer)}s`, w / 2, h * 0.55);
      ctx.restore();
    }
  }

  destroy() {}
}

function drawGoal(ctx, goal, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) { const x = goal.x + (goal.w / 4) * i; ctx.moveTo(x, goal.y); ctx.lineTo(x, goal.y + goal.h); }
  for (let i = 1; i < 10; i++) { const y = goal.y + (goal.h / 10) * i; ctx.moveTo(goal.x, y); ctx.lineTo(goal.x + goal.w, y); }
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.strokeRect(goal.x, goal.y, goal.w, goal.h);
  ctx.restore();
}

function drawScoreboard(ctx, w, bandH, timeLeft, home, away) {
  const sbH = Math.min(130, bandH * 0.56);
  const sbW = Math.min(w - 40, sbH * 4.6);
  const x = (w - sbW) / 2;
  const y = (bandH - sbH) / 2 - bandH * 0.1;
  const mid = y + sbH / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 34, 0.86)';
  roundRect(ctx, x, y, sbW, sbH, sbH * 0.2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${sbH * 0.6}px system-ui, sans-serif`;
  ctx.fillStyle = '#ffe680';
  ctx.fillText(String(home), x + sbW * 0.18, mid);
  ctx.fillStyle = '#a4d4ff';
  ctx.fillText(String(away), x + sbW * 0.82, mid);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${sbH * 0.36}px system-ui, sans-serif`;
  ctx.fillText(formatTime(timeLeft), w / 2, mid);
  ctx.restore();
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const ss = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function readBest(key) {
  try { return parseInt(localStorage.getItem(`wiggle.best.${key}`) || '0', 10) || 0; } catch { return 0; }
}
function writeBest(key, v) {
  try { localStorage.setItem(`wiggle.best.${key}`, String(v)); } catch {}
}
