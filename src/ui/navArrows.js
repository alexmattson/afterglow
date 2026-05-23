// navArrows.js — top-corner left/right arrows. Click/tap only — no wave detection.
// Removed wave-to-activate because it fires accidentally on a floor full of motion.

export class NavArrows {
  constructor({ leftEl, rightEl, motion, onPrev, onNext }) {
    this.left = leftEl;
    this.right = rightEl;
    this.motion = motion;
    this.onPrev = onPrev;
    this.onNext = onNext;

    this._onLeftTap = () => this.onPrev && this.onPrev();
    this._onRightTap = () => this.onNext && this.onNext();

    this.left.addEventListener('click', this._onLeftTap);
    this.right.addEventListener('click', this._onRightTap);
  }

  destroy() {
    this.left.removeEventListener('click', this._onLeftTap);
    this.right.removeEventListener('click', this._onRightTap);
  }

  // No-op so main.js can still call it each frame without changes.
  update() {}
}
