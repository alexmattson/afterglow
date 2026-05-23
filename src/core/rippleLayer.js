// rippleLayer.js — global ripple effect that overlays every game.
// Position-based debounce so a stationary detection won't keep spawning ripples.

import { settings } from './settings.js';

const POOL_SIZE = 24;
const RIPPLE_LIFE = 0.95;

export class RippleLayer {
  constructor({ motion, viewport }) {
    this.motion = motion;
    this.viewport = viewport;
    this.ripples = new Array(POOL_SIZE);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.ripples[i] = {
        alive: false, x: 0, y: 0, startR: 0, maxR: 0,
        life: 0, maxLife: RIPPLE_LIFE, hue: 200,
      };
    }
    // Per-position spawn history (mirrors motion's click debounce style).
    this._historySize = 16;
    this._history = new Array(this._historySize);
    for (let i = 0; i < this._historySize; i++) this._history[i] = { x: 0, y: 0, expiresAt: -1 };
    this._cursor = 0;
    this._poolCursor = 0;
    this.color = null;
    this._hueDrift = 0;
  }

  setThemeColor(color) { this.color = color; }

  _canSpawnAt(nx, ny, radius) {
    const now = performance.now() * 0.001;
    const r2 = radius * radius;
    for (let i = 0; i < this._historySize; i++) {
      const h = this._history[i];
      if (h.expiresAt < now) continue;
      const dx = nx - h.x;
      const dy = ny - h.y;
      if (dx * dx + dy * dy < r2) return false;
    }
    return true;
  }

  _recordSpawn(nx, ny, cooldown) {
    const i = this._cursor;
    this._cursor = (this._cursor + 1) % this._historySize;
    const h = this._history[i];
    h.x = nx;
    h.y = ny;
    h.expiresAt = performance.now() * 0.001 + cooldown;
  }

  _spawn(x, y, intensity) {
    for (let n = 0; n < POOL_SIZE; n++) {
      const i = (this._poolCursor + n) % POOL_SIZE;
      const r = this.ripples[i];
      if (!r.alive) {
        r.alive = true;
        r.x = x;
        r.y = y;
        r.startR = 12;
        r.maxR = 60 + Math.min(160, intensity * 240);
        r.life = RIPPLE_LIFE;
        r.maxLife = RIPPLE_LIFE;
        r.hue = (this._hueDrift + Math.random() * 30) % 360;
        this._poolCursor = (i + 1) % POOL_SIZE;
        return;
      }
    }
  }

  update(dt) {
    this._hueDrift = (this._hueDrift + dt * 18) % 360;
    const points = this.motion.signal.points;
    const w = this.viewport.w;
    const h = this.viewport.h;
    const cooldown = settings.get('rippleCooldown');
    const radius = settings.get('rippleRadius');

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (!p.alive) continue;
      if (!this._canSpawnAt(p.x, p.y, radius)) continue;
      this._spawn(p.x * w, p.y * h, p.intensity);
      this._recordSpawn(p.x, p.y, cooldown);
    }

    for (let i = 0; i < POOL_SIZE; i++) {
      const r = this.ripples[i];
      if (!r.alive) continue;
      r.life -= dt;
      if (r.life <= 0) r.alive = false;
    }
  }

  render(ctx) {
    let drew = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const r = this.ripples[i];
      if (!r.alive) continue;
      if (!drew) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drew = true;
      }
      const t = 1 - r.life / r.maxLife;
      const radius = r.startR + (r.maxR - r.startR) * t;
      const alpha = (1 - t) * 0.6;
      if (alpha < 0.01) continue;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.strokeStyle = this.color
        ? withAlpha(this.color, alpha)
        : `hsla(${r.hue | 0}, 80%, 72%, ${alpha})`;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (drew) ctx.restore();
  }

  clear() {
    for (let i = 0; i < POOL_SIZE; i++) this.ripples[i].alive = false;
    for (let i = 0; i < this._historySize; i++) this._history[i].expiresAt = -1;
  }
}

function withAlpha(color, alpha) {
  if (color.startsWith('#')) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  return color;
}
