// Soccer Striker — floor-style: full pitch, two goals, Home vs Visitor scoring.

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
    const w = this.viewport.w;
    const h = this.viewport.h;
    const goalW = Math.min(w * 0.45, 220);
    const goalH = 38;
    // Top goal (Visitor target) and bottom goal (Home target). Anyone-can-score
    // floor-game style: kicking the ball into a goal credits the OPPOSITE side.
    this.goalTop = { x: (w - goalW) / 2, y: 0, w: goalW, h: goalH };
    this.goalBottom = { x: (w - goalW) / 2, y: h - goalH, w: goalW, h: goalH };

    this.ball.r = Math.max(28, Math.min(56, Math.min(w, h) * 0.075));
  }

  _resetBall(toCenter = true) {
    this.ball.x = this.viewport.w / 2;
    this.ball.y = this.viewport.h / 2;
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

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) this._endRound();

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

    // Very low friction so the ball keeps zooming and bouncing once kicked.
    b.vx *= 1 - dt * 0.12;
    b.vy *= 1 - dt * 0.12;
    b.spin *= 1 - dt * 0.6;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.spin += b.vx * 0.02;

    // Side walls — energetic bounce (0.92 restitution, no energy lost from drag here)
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.92; this.audio.thud(); }
    if (b.x > w - b.r) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.92; this.audio.thud(); }

    // Top / bottom walls — except through the goal mouth
    const inTopGoalX = b.x > this.goalTop.x && b.x < this.goalTop.x + this.goalTop.w;
    const inBotGoalX = b.x > this.goalBottom.x && b.x < this.goalBottom.x + this.goalBottom.w;

    if (b.y < b.r && !inTopGoalX) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.92; this.audio.thud(); }
    if (b.y > h - b.r && !inBotGoalX) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * 0.92; this.audio.thud(); }

    // Goal detection
    if (inTopGoalX && b.y < this.goalTop.h * 0.6) this._goal('home');
    else if (inBotGoalX && b.y > h - this.goalBottom.h * 0.6) this._goal('away');

    if (this.celebrate > 0) this.celebrate = Math.max(0, this.celebrate - dt);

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
    setTimeout(() => { if (!this.roundOver) this._resetBall(); }, 800);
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

    // ---- Pitch ----
    ctx.fillStyle = '#2f8a2f';
    ctx.fillRect(0, 0, w, h);

    // mowing stripes (cheap: alternating darker bands)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    const stripeH = Math.max(40, h / 12);
    for (let y = 0; y < h; y += stripeH * 2) {
      ctx.fillRect(0, y, w, stripeH);
    }

    // ---- Markings ----
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    const margin = 14;
    ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);

    // halfway line
    ctx.beginPath();
    ctx.moveTo(margin, h / 2);
    ctx.lineTo(w - margin, h / 2);
    ctx.stroke();
    // center circle + spot
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // Top penalty box
    const boxW = Math.min(w * 0.55, 280);
    const boxH = Math.min(h * 0.16, 100);
    drawPenaltyBox(ctx, (w - boxW) / 2, margin, boxW, boxH, 'top');
    // Bottom penalty box
    drawPenaltyBox(ctx, (w - boxW) / 2, h - margin - boxH, boxW, boxH, 'bottom');

    // ---- Goals ----
    drawGoal(ctx, this.goalTop, 'top');
    drawGoal(ctx, this.goalBottom, 'bottom');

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
    drawScoreboard(ctx, w, this.timeLeft, this.home, this.away);

    if (this.celebrate > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.celebrate);
      ctx.fillStyle = '#ffe680';
      ctx.font = 'bold 56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 16;
      ctx.fillText('GOAL!', w / 2, h / 2 + 20);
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
          ? 'Home wins!'
          : 'Visitor wins!';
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

function drawPenaltyBox(ctx, x, y, w, h, side) {
  ctx.strokeRect(x, y, w, h);
  // small 6-yard box
  const smallW = w * 0.45;
  const smallH = h * 0.45;
  if (side === 'top') ctx.strokeRect(x + (w - smallW) / 2, y, smallW, smallH);
  else ctx.strokeRect(x + (w - smallW) / 2, y + (h - smallH), smallW, smallH);

  // penalty spot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, side === 'top' ? y + h * 0.72 : y + h * 0.28, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // arc
  ctx.beginPath();
  if (side === 'top') ctx.arc(x + w / 2, y + h * 0.72, h * 0.32, 0, Math.PI, true);
  else ctx.arc(x + w / 2, y + h * 0.28, h * 0.32, 0, Math.PI, false);
  ctx.stroke();
}

function drawGoal(ctx, goal, side) {
  // goal mouth: a semi-transparent rectangle + net pattern
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(goal.x, goal.y, goal.w, goal.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const x = goal.x + (goal.w / 8) * i;
    ctx.beginPath();
    ctx.moveTo(x, goal.y);
    ctx.lineTo(x, goal.y + goal.h);
    ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    const y = goal.y + (goal.h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(goal.x, y);
    ctx.lineTo(goal.x + goal.w, y);
    ctx.stroke();
  }
  // posts
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(goal.x - 4, goal.y, 4, goal.h);
  ctx.fillRect(goal.x + goal.w, goal.y, 4, goal.h);
  if (side === 'top') ctx.fillRect(goal.x - 4, goal.y + goal.h, goal.w + 8, 4);
  else ctx.fillRect(goal.x - 4, goal.y - 4, goal.w + 8, 4);
  ctx.restore();
}

function drawScoreboard(ctx, w, timeLeft, home, away) {
  const sbW = 220;
  const sbH = 36;
  const x = (w - sbW) / 2;
  const y = 56;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  roundRect(ctx, x, y, sbW, sbH, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
  ctx.fillText(formatTime(timeLeft), x + 46, y + sbH / 2);

  ctx.fillStyle = '#ffe680';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(String(home), x + 118, y + sbH / 2 - 1);
  ctx.fillStyle = '#a4d4ff';
  ctx.fillText(String(away), x + 178, y + sbH / 2 - 1);

  ctx.font = '9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('HOME', x + 118, y + sbH - 6);
  ctx.fillText('VISITOR', x + 178, y + sbH - 6);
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
