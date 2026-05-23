// particlePool.js — pre-allocated, reusable particle system.
// Single shared pool, configurable per spawn. Never allocates per frame.

class Particle {
  constructor() {
    this.alive = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.life = 0;
    this.maxLife = 1;
    this.size = 1;
    this.color = '#ffffff';
    this.alpha = 1;
    this.gravity = 0;
    this.drag = 0;
    this.shape = 'circle'; // 'circle' | 'square' | 'star'
    this.rotation = 0;
    this.spin = 0;
    this.additive = false;
    this.fadeIn = 0;
  }
}

export class ParticlePool {
  constructor(size = 600) {
    this.size = size;
    this.particles = new Array(size);
    for (let i = 0; i < size; i++) this.particles[i] = new Particle();
    this._cursor = 0;
    this.degrade = 1; // 0..1 scaling for graceful degradation
  }

  /**
   * Spawn one particle. cfg is a flat object; values are copied onto the particle.
   * Returns the particle (or null if pool full).
   */
  spawn(cfg) {
    // Sweep starting from last position — fast amortized acquire.
    for (let n = 0; n < this.size; n++) {
      const i = (this._cursor + n) % this.size;
      const p = this.particles[i];
      if (!p.alive) {
        p.alive = true;
        p.x = cfg.x || 0;
        p.y = cfg.y || 0;
        p.vx = cfg.vx || 0;
        p.vy = cfg.vy || 0;
        p.ax = cfg.ax || 0;
        p.ay = cfg.ay || 0;
        p.maxLife = cfg.life || 1;
        p.life = p.maxLife;
        p.size = cfg.size || 2;
        p.color = cfg.color || '#ffffff';
        p.alpha = cfg.alpha == null ? 1 : cfg.alpha;
        p.gravity = cfg.gravity || 0;
        p.drag = cfg.drag || 0;
        p.shape = cfg.shape || 'circle';
        p.rotation = cfg.rotation || 0;
        p.spin = cfg.spin || 0;
        p.additive = !!cfg.additive;
        p.fadeIn = cfg.fadeIn || 0;
        this._cursor = (i + 1) % this.size;
        return p;
      }
    }
    return null;
  }

  /**
   * Spawn n particles with a callback that returns the cfg.
   * Honors current degrade level for graceful degradation.
   */
  burst(n, fn) {
    const count = Math.max(1, Math.floor(n * this.degrade));
    for (let i = 0; i < count; i++) this.spawn(fn(i, count));
  }

  update(dt) {
    for (let i = 0; i < this.size; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        continue;
      }
      p.vx += p.ax * dt;
      p.vy += (p.ay + p.gravity) * dt;
      if (p.drag) {
        const f = 1 - p.drag * dt;
        p.vx *= f;
        p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
    }
  }

  render(ctx) {
    let lastAdditive = false;
    for (let i = 0; i < this.size; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;

      const lifeRatio = p.life / p.maxLife;
      let alpha = lifeRatio * p.alpha;
      if (p.fadeIn > 0) {
        const aged = 1 - lifeRatio;
        if (aged < p.fadeIn) alpha *= aged / p.fadeIn;
      }
      if (alpha <= 0.01) continue;

      if (p.additive && !lastAdditive) {
        ctx.globalCompositeOperation = 'lighter';
        lastAdditive = true;
      } else if (!p.additive && lastAdditive) {
        ctx.globalCompositeOperation = 'source-over';
        lastAdditive = false;
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'square') {
        const s = p.size;
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate(p.rotation);
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.restore();
      } else if (p.shape === 'star') {
        ctx.save();
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate(p.rotation);
        drawStar(ctx, p.size);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (lastAdditive) ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  clear() {
    for (let i = 0; i < this.size; i++) this.particles[i].alive = false;
  }

  count() {
    let c = 0;
    for (let i = 0; i < this.size; i++) if (this.particles[i].alive) c++;
    return c;
  }

  /** Adjust degrade scaling based on measured fps. */
  setDegradeFromFps(fps) {
    if (fps < 35) this.degrade = Math.max(0.4, this.degrade - 0.05);
    else if (fps > 55) this.degrade = Math.min(1, this.degrade + 0.02);
  }
}

function drawStar(ctx, r) {
  const points = 5;
  const inner = r * 0.5;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : inner;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}
