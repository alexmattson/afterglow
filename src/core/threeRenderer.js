// threeRenderer.js — manages a single WebGLRenderer used by any game that
// opts into 3D via `static use3D = true`. The renderer canvas sits BEHIND
// the 2D canvas so HUD / particles / ripples drawn in 2D still composite on top.

import * as THREE from 'three';
import {drawArt} from './art.js';

export class ThreeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(new THREE.Color('#101220'), 1);
    this._size = { w: 0, h: 0 };
  }

  resize(w, h) {
    if (w === this._size.w && h === this._size.h) return;
    this._size.w = w;
    this._size.h = h;
    this.renderer.setSize(w, h, false);
  }

  makeIllustratedBackdrop(name,w,h) {
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.max(1,Math.round(1024*h/Math.max(1,w)));const ctx=canvas.getContext('2d');
    if(!drawArt(ctx,name,canvas.width,canvas.height,.14))return null;
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
  }

  setClearColor(color) {
    this.renderer.setClearColor(new THREE.Color(color), 1);
  }

  render(scene, camera) {
    this.renderer.render(scene, camera);
  }

  clear() {
    this.renderer.clear();
  }

  /**
   * Build a top-down orthographic camera so that world (x, 0, z) with
   * x ∈ [0, w] and z ∈ [0, h] maps exactly to screen pixel (x, y).
   *
   * Camera sits centered above the floor looking straight down; up vector
   * is (0,0,-1) so world +Z appears at the BOTTOM of the screen (screen-down).
   * Frustum is centered: [-w/2, w/2] × [-h/2, h/2].
   */
  makeOrthoCamera(w, h) {
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 2000);
    cam.up.set(0, 0, -1);
    cam.position.set(w / 2, 600, h / 2);
    cam.lookAt(w / 2, 0, h / 2);
    return cam;
  }

  /** Update an existing ortho camera's frustum + position after resize. */
  updateOrthoCamera(cam, w, h) {
    cam.left = -w / 2;
    cam.right = w / 2;
    cam.top = h / 2;
    cam.bottom = -h / 2;
    cam.position.set(w / 2, 600, h / 2);
    cam.lookAt(w / 2, 0, h / 2);
    cam.updateProjectionMatrix();
  }
}

/**
 * Convenience: dispose every geometry/material in a scene, freeing GPU mem.
 * Call on game teardown.
 */
export function disposeScene(scene) {
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
  while (scene.children.length) scene.remove(scene.children[0]);
}

export { THREE };
