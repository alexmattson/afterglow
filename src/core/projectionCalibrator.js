// projectionCalibrator.js — 4-corner perspective mapping from webcam (normalized
// 0..1) space to projector (normalized 0..1) space. Source corners are user-
// adjustable; destination corners are always the full unit square (the
// projector covers the floor 100%).
//
// The mapping is a 3×3 homography solved via Gauss-Jordan elimination on the
// 8 unknowns (a..h with h33 = 1). Cheap, computed once per change.

const STORAGE_KEY = 'wiggle.calibration.v1';

// Default: identity (webcam IS the floor 1:1).
const IDENTITY_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const PROJECTOR_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

export class ProjectionCalibrator {
  constructor() {
    this.src = IDENTITY_CORNERS.map(p => [...p]);
    this.matrix = null;
    this._load();
    this._compute();
  }

  /** Adjust one source corner. idx 0=TL, 1=TR, 2=BR, 3=BL. x,y in [0,1]. */
  setCorner(idx, x, y) {
    if (idx < 0 || idx > 3) return;
    this.src[idx][0] = Math.max(0, Math.min(1, x));
    this.src[idx][1] = Math.max(0, Math.min(1, y));
    this._compute();
    this._save();
  }

  getCorner(idx) {
    return this.src[idx];
  }

  reset() {
    this.src = IDENTITY_CORNERS.map(p => [...p]);
    this._compute();
    this._save();
  }

  isIdentity() {
    for (let i = 0; i < 4; i++) {
      if (this.src[i][0] !== IDENTITY_CORNERS[i][0]) return false;
      if (this.src[i][1] !== IDENTITY_CORNERS[i][1]) return false;
    }
    return true;
  }

  /** Map a normalized webcam point to normalized projector space. */
  map(x, y) {
    const m = this.matrix;
    if (!m) return { x, y };
    const denom = m[6] * x + m[7] * y + 1;
    if (Math.abs(denom) < 1e-9) return { x, y };
    return {
      x: (m[0] * x + m[1] * y + m[2]) / denom,
      y: (m[3] * x + m[4] * y + m[5]) / denom,
    };
  }

  _compute() {
    const M = [];
    for (let i = 0; i < 4; i++) {
      const [sx, sy] = this.src[i];
      const [dx, dy] = PROJECTOR_CORNERS[i];
      M.push([sx, sy, 1, 0, 0, 0, -sx * dx, -sy * dx, dx]);
      M.push([0, 0, 0, sx, sy, 1, -sx * dy, -sy * dy, dy]);
    }
    // Gauss-Jordan
    for (let i = 0; i < 8; i++) {
      let pivot = i;
      for (let j = i + 1; j < 8; j++) {
        if (Math.abs(M[j][i]) > Math.abs(M[pivot][i])) pivot = j;
      }
      if (pivot !== i) [M[i], M[pivot]] = [M[pivot], M[i]];
      const div = M[i][i];
      if (Math.abs(div) < 1e-10) { this.matrix = null; return; }
      for (let k = i; k < 9; k++) M[i][k] /= div;
      for (let j = 0; j < 8; j++) {
        if (j === i) continue;
        const f = M[j][i];
        if (f === 0) continue;
        for (let k = i; k < 9; k++) M[j][k] -= f * M[i][k];
      }
    }
    this.matrix = [M[0][8], M[1][8], M[2][8], M[3][8], M[4][8], M[5][8], M[6][8], M[7][8]];
  }

  _save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.src)); } catch {}
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length === 4 && arr.every(p => Array.isArray(p) && p.length === 2)) {
        this.src = arr.map(p => [Number(p[0]), Number(p[1])]);
      }
    } catch {}
  }
}
