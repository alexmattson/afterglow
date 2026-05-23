// hud.js — small title + score/timer overlay. Driven by the current game.

export class HUD {
  constructor({ titleEl, hudEl, labelEl }) {
    this.titleEl = titleEl;
    this.hudEl = hudEl;
    this.labelEl = labelEl;
    this._titleTimer = null;
    this._mode = null; // 'score' | 'timer' | 'score+timer' | null
    this._score = 0;
    this._time = 0;
    this._best = null;
  }

  setTitle(t) {
    this.titleEl.textContent = t;
    this.titleEl.classList.add('show');
    if (this._titleTimer) clearTimeout(this._titleTimer);
    this._titleTimer = setTimeout(() => this.titleEl.classList.remove('show'), 2000);
    if (this.labelEl) this.labelEl.textContent = t;
  }

  /** mode: null | 'score' | 'timer' | 'score+timer' */
  configure(mode) {
    this._mode = mode;
    this._score = 0;
    this._time = 0;
    this._best = null;
    this._render();
  }

  setScore(n, best = null) {
    this._score = n;
    if (best != null) this._best = best;
    this._render();
  }

  setTime(seconds) {
    this._time = Math.max(0, seconds);
    this._render();
  }

  _render() {
    if (!this._mode) {
      this.hudEl.hidden = true;
      this.hudEl.innerHTML = '';
      return;
    }
    this.hudEl.hidden = false;
    const parts = [];
    if (this._mode.includes('score')) {
      const best = this._best != null ? ` <span class="label">Best</span> ${this._best}` : '';
      parts.push(
        `<div class="pill"><span class="label">Score</span> ${this._score}${best}</div>`,
      );
    }
    if (this._mode.includes('timer')) {
      parts.push(
        `<div class="pill"><span class="label">Time</span> ${this._time.toFixed(1)}s</div>`,
      );
    }
    this.hudEl.innerHTML = parts.join('');
  }
}
