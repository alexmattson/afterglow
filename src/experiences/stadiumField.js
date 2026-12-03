// The pitch, in metres-ish world units, and the camera that looks at it. Shared by
// the match rules, the picture and the tests, so all three agree on where things are.
import * as THREE from 'three';
import { REACH } from '../core/reach.js';

export const L = 9.2, W = 4.8, CORNER = 2.4;             // half length, half width, rounded corners
export const GOAL = 2.1, GOAL_H = 2.35, GOAL_D = 1.45;   // half mouth, height, depth of the net
export const R = .58, HAND = .62;                        // ball and hand radius
export const POST = .13, LIFT = GOAL_H - 2 * R - .06;    // a ball never flies over the bar
const TILT = THREE.MathUtils.degToRad(43), MARGIN = .02;

const v = new THREE.Vector3(), near = new THREE.Vector3(), far = new THREE.Vector3();

// Closest camera that keeps the whole pitch on screen and everything a child has to
// touch below the reach line, for any screen shape. Returns the point it looks at.
export function playCamera(camera, look = new THREE.Vector3()) {
  const at = (x, y, z) => v.set(x, y, z).project(camera);
  for (let d = 10; d < 60; d += .25) {
    // Slide forwards or back until the near touchline sits just above the bottom edge.
    let lo = -12, hi = 12;
    for (let i = 0; i < 22; i++) {
      const z = (lo + hi) / 2;
      look.set(0, 0, z); camera.position.set(0, Math.sin(TILT) * d, z + Math.cos(TILT) * d); camera.lookAt(look); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
      if (at(0, 0, W + .35).y < -.955) lo = z; else hi = z;
    }
    if ((1 - at(0, 2 * R, -W + R).y) / 2 < REACH + MARGIN) continue;
    if (at(L + GOAL_D * .86, 0, GOAL * .6).x > 1 || at(L - CORNER * .3, 0, W - CORNER * .3).x > 1) continue;
    break;
  }
  return look;
}
// Where a hand on the wall is, at height y above the grass. Screen is 0..1 from the top left.
export function handAt(camera, sx, sy, y, out = {}) {
  near.set(sx * 2 - 1, 1 - sy * 2, -1).unproject(camera); far.set(sx * 2 - 1, 1 - sy * 2, 1).unproject(camera);
  const dy = far.y - near.y, t = dy > -1e-6 ? 1 : (y - near.y) / dy;
  out.x = near.x + (far.x - near.x) * t; out.z = near.z + (far.z - near.z) * t; return out;
}
export function screenAt(camera, x, y, z) { v.set(x, y, z).project(camera); return { x: v.x / 2 + .5, y: .5 - v.y / 2 }; }
// Highest the ball may rise at depth z before its top would cross the reach line.
export function ceilings(camera, n = 12) {
  const table = []; for (let i = 0; i <= n; i++) { const z = -W + 2 * W * i / n; let lo = 0, hi = LIFT; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (screenAt(camera, 0, m + 2 * R, z).y > REACH + .004) lo = m; else hi = m; } table.push(lo); }
  return z => { const f = Math.max(0, Math.min(n - 1e-6, (z + W) / (2 * W) * n)), i = Math.floor(f); return table[i] + (table[i + 1] - table[i]) * (f - i); };
}
// Distance from the boards (positive inside) and the inward normal, for a rounded pitch.
export function boards(x, z, out = {}) {
  const ax = Math.abs(x) - (L - CORNER), az = Math.abs(z) - (W - CORNER);
  if (ax > 0 && az > 0) { const d = Math.hypot(ax, az); out.d = CORNER - d; out.nx = -Math.sign(x) * ax / d; out.nz = -Math.sign(z) * az / d; }
  else if (L - Math.abs(x) < W - Math.abs(z)) { out.d = L - Math.abs(x); out.nx = -Math.sign(x); out.nz = 0; }
  else { out.d = W - Math.abs(z); out.nx = 0; out.nz = -Math.sign(z); }
  return out;
}
// First moment (0..1) two moving circles touch, or -1. Positions before and after one step.
export function sweep(ax, az, bx, bz, px, pz, qx, qz, reach) {
  const sx = px - ax, sz = pz - az, dx = qx - bx - sx, dz = qz - bz - sz, c = sx * sx + sz * sz - reach * reach;
  if (c <= 0) return 0;
  const a = dx * dx + dz * dz, b = sx * dx + sz * dz; if (a < 1e-12 || b >= 0) return -1;
  const disc = b * b - a * c; if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a; return t <= 1 ? t : -1;
}
