import {drawArt} from '../core/art.js';
// Catch the Fireflies — flee from all motion points. Black bg.

const FIREFLY_COUNT = 16;
const JAR_NORM = { x: 0.85, y: 0.82, r: 0.12 };

export default class FireflyCatch {
  static title = 'Catch the Fireflies';
  static hud = 'score';
  static rippleColor = '#ffe680';

  constructor({ ctx, motion, particles, audio, hud, viewport }) {
    this.ctx = ctx;
    this.motion = motion;
    this.particles = particles;
    this.audio = audio;
    this.hud = hud;
    this.viewport = viewport;
  }

  init() {
    this.fireflies = [];
    for (let i = 0; i < FIREFLY_COUNT; i++) this.fireflies.push(this._make());
    this.captured = 0;
    this.best = readBest('fireflyCatch');
    this.hud.setScore(0, this.best);
    this._respawnT = null;
  }

  _make() {
    return {
      x: Math.random() * this.viewport.w,
      y: Math.random() * this.viewport.h * 0.85,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      phase: Math.random() * Math.PI * 2,
      glow: 0.6 + Math.random() * 0.4,
      alive: true,
    };
  }

  update(dt, t) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const jx = JAR_NORM.x * w;
    const jy = JAR_NORM.y * h;
    const jr = JAR_NORM.r * Math.min(w, h);
    const points = this.motion.signal.points;

    for (const f of this.fireflies) {
      if (!f.alive) continue;
      f.phase += dt * (1.5 + Math.random() * 0.5);
      f.vx += Math.cos(f.phase) * 18 * dt;
      f.vy += Math.sin(f.phase * 1.3) * 18 * dt;

      // Catch by stepping ON a firefly directly. Any motion point that overlaps
      // its glow radius catches it (debounced so one step = one catch).
      const catchR = Math.max(28, Math.min(w, h) * 0.05);
      let caught = false;
      let glowBoost = 0;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        if (!p.alive) continue;
        const px = p.x * w;
        const py = p.y * h;
        const dx = f.x - px;
        const dy = f.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < (catchR+(p.radius||0)*Math.min(w,h)*.5)**2) {
          if (this.motion.tryClick(p.x, p.y, 0.4, catchR / Math.min(w, h))) {
            caught = true;
            break;
          }
        }
        // Slight glow boost when motion is near (visual feedback)
        const range = 0.18 * Math.min(w, h);
        if (Math.sqrt(d2) < range) {
          glowBoost = Math.max(glowBoost, p.intensity * (1 - Math.sqrt(d2) / range));
        }
      }
      if (caught) {
        f.alive = false;
        this._capture(f);
        continue;
      }
      f.glow = Math.max(0.4, Math.min(1.6, f.glow + (glowBoost - dt * 0.2)));

      f.vx *= 1 - dt * 0.8;
      f.vy *= 1 - dt * 0.8;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (f.x < 0) { f.x = 0; f.vx = Math.abs(f.vx); }
      if (f.x > w) { f.x = w; f.vx = -Math.abs(f.vx); }
      if (f.y < 0) { f.y = 0; f.vy = Math.abs(f.vy); }
      if (f.y > h * 0.95) { f.y = h * 0.95; f.vy = -Math.abs(f.vy); }

      if (Math.random() < 0.3) {
        this.particles.spawn({
          x: f.x, y: f.y,
          vx: f.vx * 0.08, vy: f.vy * 0.08,
          life: 0.45,
          size: 1 + Math.random(),
          color: 'rgba(255, 230, 130, 0.9)',
          additive: true,
        });
      }
    }

    if (this.fireflies.every((f) => !f.alive) && this._respawnT == null) {
      this._respawnT = 2;
    }
    if (this._respawnT != null) {
      this._respawnT -= dt;
      if (this._respawnT <= 0) {
        this._respawnT = null;
        this.fireflies = [];
        for (let i = 0; i < FIREFLY_COUNT; i++) this.fireflies.push(this._make());
      }
    }

    this.particles.update(dt);
  }

  _capture(f) {
    this.captured++;
    if (this.captured > this.best) {
      this.best = this.captured;
      writeBest('fireflyCatch', this.best);
    }
    this.hud.setScore(this.captured, this.best);
    this.audio.sparkle();
    this.particles.burst(20, () => ({
      x: f.x, y: f.y,
      vx: (Math.random() - 0.5) * 200,
      vy: (Math.random() - 0.5) * 200,
      life: 0.8 + Math.random() * 0.5,
      size: 2 + Math.random() * 2,
      color: '#ffe680',
      additive: true,
      drag: 0.6,
    }));
  }

  render(ctx, t) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    // Dusk sky — bright enough that head silhouettes remain detectable as
    // dark blobs, but cool enough that fireflies still pop. Average brightness
    // is well above the dark-threshold cutoff (~90).
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#6e7bb6');
    bg.addColorStop(0.6, '#9b8bb8');
    bg.addColorStop(1, '#c79bb2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    drawArt(ctx,'forest',w,h,.15);
    // a few constellation dots
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let i = 0; i < 28; i++) {
      const sx = (i * 67) % w;
      const sy = (i * 109) % (h * 0.4);
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Step ON a firefly to catch it. The HUD already shows the captured count;
    // no jar or zone needed.

    // Fireflies as smaller, prettier glows. Not huge.
    const minDim = Math.min(w, h);
    const baseR = minDim * 0.035; // ~3.5 % of short edge per firefly
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of this.fireflies) {
      if (!f.alive) continue;
      const pulse = 0.78 + Math.sin(t * 4 + f.phase) * 0.28;
      const r = baseR * f.glow * pulse;
      const halo = r * 2.6;
      const fg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, halo);
      fg.addColorStop(0, 'rgba(255, 240, 130, 1)');
      fg.addColorStop(0.35, 'rgba(255, 200, 90, 0.75)');
      fg.addColorStop(0.7, 'rgba(255, 160, 60, 0.25)');
      fg.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(f.x, f.y, halo, 0, Math.PI * 2);
      ctx.fill();
      // bright core (clearly visible against the halo)
      ctx.fillStyle = 'rgba(255, 255, 200, 1)';
      ctx.beginPath();
      ctx.arc(f.x, f.y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.particles.render(ctx);
  }

  destroy() { this.fireflies = null; }
}

function readBest(key) {
  try { return parseInt(localStorage.getItem(`wiggle.best.${key}`) || '0', 10) || 0; } catch { return 0; }
}
function writeBest(key, v) {
  try { localStorage.setItem(`wiggle.best.${key}`, String(v)); } catch {}
}
