// gameLoop.js — requestAnimationFrame loop with delta-time clamping.

export class GameLoop {
  constructor() {
    this._rafId = null;
    this._running = false;
    this._paused = false;
    this._last = 0;
    this._t = 0;
    this._cb = null;
    this._frame = this._frame.bind(this);
    this._fps = 60;
    this._fpsAccum = 0;
    this._fpsFrames = 0;
  }

  get fps() {
    return this._fps;
  }

  get time() {
    return this._t;
  }

  start(cb) {
    if (this._running) return;
    this._cb = cb;
    this._running = true;
    this._paused = false;
    this._last = performance.now();
    this._rafId = requestAnimationFrame(this._frame);
  }

  pause() {
    this._paused = true;
    if(this._rafId!==null)cancelAnimationFrame(this._rafId);
    this._rafId=null;
  }

  resume() {
    if (!this._running || !this._paused) return;
    this._paused = false;
    this._last = performance.now();
    this._rafId = requestAnimationFrame(this._frame);
  }

  stop() {
    this._running = false;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = null;
    this._cb = null;
  }

  _frame(now) {
    if (!this._running || this._paused) return;
    // Clamp dt to avoid huge jumps after tab switches / hangs.
    let dt = (now - this._last) / 1000;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    this._last = now;
    this._t += dt;

    // FPS smoothing
    this._fpsAccum += dt;
    this._fpsFrames++;
    if (this._fpsAccum >= 0.5) {
      this._fps = this._fpsFrames / this._fpsAccum;
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }

    if (this._cb) this._cb(dt, this._t, this._fps);

    this._rafId = requestAnimationFrame(this._frame);
  }
}
