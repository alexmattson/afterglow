// Blow Out the Candles — low-poly 3D. Multiple cakes of varying sizes and
// colors scattered across the floor. Step on a cake to extinguish its candles;
// when a cake's candles are all out, it celebrates and respawns elsewhere.

import * as THREE from 'three';
import { disposeScene } from '../core/threeRenderer.js';

const CAKE_COUNT = 5;
const CAKE_PALETTES = [
  { base: 0xd18bb3, mid: 0xf5c6da, top: 0xfff5fa, sprinkle: 0xffc14d },
  { base: 0x7bc77e, mid: 0xb4e5b2, top: 0xeefae6, sprinkle: 0xff8b6c },
  { base: 0xffb066, mid: 0xffd6a8, top: 0xfff5e1, sprinkle: 0xff5d8f },
  { base: 0x8ab4ff, mid: 0xc6dcff, top: 0xeef4ff, sprinkle: 0xffd23d },
  { base: 0xc78ddc, mid: 0xe2b9f0, top: 0xf6e8fb, sprinkle: 0x9bff3d },
  { base: 0xff6e9b, mid: 0xffb1c8, top: 0xfff0f5, sprinkle: 0xfff080 },
];

export default class CandleBlow {
  static backgroundArt = 'candy';
  static title = 'Blow Out the Candles';
  static hud = null;
  static rippleColor = '#ffb066';
  static bgColor3D = '#ffe8c2';

  constructor({ ctx, motion, particles, audio, three, viewport }) {
    this.ctx = ctx;
    this.motion = motion;
    this.particles = particles;
    this.audio = audio;
    this.three = three;
    this.viewport = viewport;
  }

  init() {
    this.scene = new THREE.Scene();
    this.camera = this.three.makeOrthoCamera(this.viewport.w, this.viewport.h);

    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    const sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(1, 3, 1);
    this.scene.add(ambient, sun);

    this.cakes = [];
    for (let i = 0; i < CAKE_COUNT; i++) this.cakes.push(this._makeCake());
    this._layout();
  }

  _makeCake() {
    const palette = CAKE_PALETTES[(Math.random() * CAKE_PALETTES.length) | 0];
    const minDim = Math.min(this.viewport.w, this.viewport.h);
    const r = minDim * (0.08 + Math.random() * 0.06);
    const candleCount = 3 + (Math.random() * 4) | 0;

    const group = new THREE.Group();

    // Base layer (largest, shortest)
    const baseGeom = new THREE.CylinderGeometry(r, r, r * 0.4, 14);
    const baseMat = new THREE.MeshLambertMaterial({ color: palette.base, flatShading: true });
    const base = new THREE.Mesh(baseGeom, baseMat);
    base.position.y = r * 0.2;
    group.add(base);

    // Mid layer
    const midGeom = new THREE.CylinderGeometry(r * 0.8, r * 0.85, r * 0.35, 14);
    const midMat = new THREE.MeshLambertMaterial({ color: palette.mid, flatShading: true });
    const mid = new THREE.Mesh(midGeom, midMat);
    mid.position.y = r * 0.4 + r * 0.175;
    group.add(mid);

    // Top frosting
    const topGeom = new THREE.CylinderGeometry(r * 0.7, r * 0.75, r * 0.18, 14);
    const topMat = new THREE.MeshLambertMaterial({ color: palette.top, flatShading: true });
    const topLayer = new THREE.Mesh(topGeom, topMat);
    topLayer.position.y = r * 0.75 + r * 0.09;
    group.add(topLayer);

    // Sprinkles
    const sprinkleMat = new THREE.MeshLambertMaterial({ color: palette.sprinkle, flatShading: true });
    const sprinkleGeom = new THREE.BoxGeometry(r * 0.06, r * 0.04, r * 0.12);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2;
      const rd = Math.random() * r * 0.55;
      const sprinkle = new THREE.Mesh(sprinkleGeom, sprinkleMat);
      sprinkle.position.set(Math.cos(a) * rd, r * 0.84, Math.sin(a) * rd);
      sprinkle.rotation.y = Math.random() * Math.PI;
      group.add(sprinkle);
    }

    // Candles arranged on top
    const candles = [];
    const candleMat = new THREE.MeshLambertMaterial({ color: 0xfffceb, flatShading: true });
    const candleGeom = new THREE.CylinderGeometry(r * 0.06, r * 0.07, r * 0.45, 8);
    for (let i = 0; i < candleCount; i++) {
      const a = (i / candleCount) * Math.PI * 2;
      const cR = r * 0.42;
      const cx = Math.cos(a) * cR;
      const cz = Math.sin(a) * cR;
      const cy = r * 0.84 + r * 0.22;
      const candle = new THREE.Mesh(candleGeom, candleMat);
      candle.position.set(cx, cy, cz);
      group.add(candle);

      // Flame group (visible while lit)
      const flameGroup = new THREE.Group();
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc34d });
      const flameInnerMat = new THREE.MeshBasicMaterial({ color: 0xfff6c2 });
      const flameOuter = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.12, 0), flameMat);
      flameOuter.scale.set(1, 1.6, 1);
      const flameInner = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.06, 0), flameInnerMat);
      flameInner.scale.set(1, 1.4, 1);
      flameInner.position.y = r * 0.02;
      flameGroup.add(flameOuter, flameInner);
      flameGroup.position.set(cx, cy + r * 0.32, cz);
      group.add(flameGroup);

      candles.push({
        flameGroup, flameOuter, flameInner, candleMesh: candle,
        x: cx, z: cz,
        baseY: cy + r * 0.32,
        intensity: 1,
        flicker: Math.random() * Math.PI * 2,
        smokePhase: 0,
      });
    }

    this.scene.add(group);

    return {
      group, candles, r, palette,
      x: 0, z: 0,
      out: false, // becomes true when all candles done
      celebrateT: 0,
      respawnIn: 0,
      bobPhase: Math.random() * Math.PI * 2,
    };
  }

  _layout() {
    const w = this.viewport.w;
    const h = this.viewport.h;
    for (const c of this.cakes) this._placeRandomly(c);
  }

  resize() {
    if (!this.scene) return;
    this.three.updateOrthoCamera(this.camera, this.viewport.w, this.viewport.h);
    this._layout();
  }

  _placeRandomly(target) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const minDist = target.r * 2.6;
    const minDist2 = minDist * minDist;
    const margin = target.r + 30;
    let x = w / 2;
    let z = h / 2;
    for (let tries = 0; tries < 40; tries++) {
      x = margin + Math.random() * (w - margin * 2);
      z = margin + Math.random() * (h - margin * 2);
      let ok = true;
      for (const other of this.cakes) {
        if (other === target) continue;
        const dx = other.x - x;
        const dz = other.z - z;
        if (dx * dx + dz * dz < minDist2) { ok = false; break; }
      }
      if (ok) break;
    }
    target.x = x;
    target.z = z;
    target.group.position.set(x, 0, z);
  }

  _respawn(cake) {
    // Re-light all candles and pick a new spot.
    for (const c of cake.candles) {
      c.intensity = 1;
      c.flameGroup.visible = true;
      c.flameGroup.scale.set(1, 1, 1);
      c.smokePhase = 0;
    }
    cake.out = false;
    cake.celebrateT = 0;
    cake.respawnIn = 0;
    this._placeRandomly(cake);
  }

  update(dt, t) {
    const w = this.viewport.w;
    const h = this.viewport.h;
    const points = this.motion.signal.points;

    for (const cake of this.cakes) {
      cake.bobPhase += dt;
      cake.group.position.y = Math.sin(cake.bobPhase) * 2;

      if (cake.out) {
        cake.celebrateT -= dt;
        cake.group.rotation.y += dt * 2;
        if (cake.celebrateT <= 0) {
          this._respawn(cake);
        }
        continue;
      }

      let allOut = true;
      for (const candle of cake.candles) {
        // sample motion centered on the cake (anyone stepping on the cake)
        const local = this.motion.getMotionAt((cake.x) / w, (cake.z) / h, (cake.r * 0.9) / Math.min(w, h));

        if (candle.intensity > 0) {
          if (local > 0.04) candle.intensity = Math.max(0, candle.intensity - local * dt * 2.0);
          candle.flicker += dt * (12 + local * 30);
          allOut = false;

          // animate flame
          const flick = 1 + Math.sin(candle.flicker) * 0.18;
          const s = candle.intensity * flick;
          candle.flameGroup.scale.set(s, s, s);
          candle.flameGroup.visible = true;

          if (candle.intensity <= 0.001) {
            candle.intensity = 0;
            candle.flameGroup.visible = false;
            this.audio.whoosh();
            // smoke
            this.particles.burst(10, () => ({
              x: cake.x + candle.x, y: cake.z + candle.z,
              vx: (Math.random() - 0.5) * 60,
              vy: (Math.random() - 0.5) * 60,
              life: 1.2,
              size: 4 + Math.random() * 3,
              color: 'rgba(230,230,230,0.55)',
              drag: 0.4,
            }));
          }
        }
      }

      if (allOut) {
        cake.out = true;
        cake.celebrateT = 3;
        this.audio.cheer();
        // big burst from cake center
        this.particles.burst(60, () => ({
          x: cake.x + (Math.random() - 0.5) * cake.r,
          y: cake.z + (Math.random() - 0.5) * cake.r,
          vx: (Math.random() - 0.5) * 400,
          vy: (Math.random() - 0.5) * 400,
          life: 1.8,
          size: 3 + Math.random() * 3,
          color: ['#ff9bd2', '#ffe680', '#a4d4ff', '#7bf0c8'][(Math.random() * 4) | 0],
          additive: true,
          drag: 0.5,
        }));
      }
    }

    this.particles.update(dt);
  }

  render3D(three) {
    if (!this.scene) return;
    three.render(this.scene, this.camera);
  }

  render(ctx) {
    this.particles.render(ctx);
  }

  destroy() {
    if (this.scene) disposeScene(this.scene);
    this.scene = null;
    this.camera = null;
    this.cakes = null;
  }
}
