// Shared cinematic rendering for the flagship experiences: HDR scene, bloom,
// filmic tone mapping, vignette. World units: the plane z=0 is 10 units tall.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { artUrl } from '../core/art.js';

const base = import.meta.env?.BASE_URL || '/';
const models = new Map(), textures = new Map();
export const loadModel = name => {
  if (!models.has(name)) models.set(name, new GLTFLoader().loadAsync(`${base}models3d/${name}.glb`).then(g => { g.scene.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; }); return g; }));
  return models.get(name);
};
export const loadArtTexture = name => {
  if (!textures.has(name)) textures.set(name, new THREE.TextureLoader().loadAsync(artUrl(name)).then(t => { t.colorSpace = THREE.SRGBColorSpace; return t; }));
  return textures.get(name);
};
export const VIEW_H = 10, FOV = 35, DIST = VIEW_H / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

export class Cinema {
  constructor(three, viewport, { motion = null, bloom = .8, radius = .65, threshold = .75 } = {}) {
    this.renderer = three.renderer; this.viewport = viewport; this.motion = motion; this.quality = 1; this.load = 0; this.check = 0;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, .1, 200);
    this.camera.position.z = DIST;
    this.previous = { toneMapping: this.renderer.toneMapping, exposure: this.renderer.toneMappingExposure };
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;bvec3 ok=greaterThanEqual(c,vec3(0.));gl_FragColor=vec4(ok.x&&ok.y&&ok.z?min(c,vec3(24.)):vec3(0.),1.);}',
    }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), bloom, radius, threshold);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: .34 }, fade: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float time,vignette,fade;varying vec2 vUv;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
        void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;vec2 q=vUv-.5;c*=1.-vignette*smoothstep(.12,.62,dot(q,q)*1.6);
        c+=(h(vUv*901.+time)-.5)/170.;gl_FragColor=vec4(c*fade,1.);}`,
    });
    this.composer.addPass(this.grade);
    this.resize();
  }
  get width() { return VIEW_H * this.camera.aspect; }
  resize() {
    const { w, h } = this.viewport; if (!(w > 0 && h > 0)) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const k = this.quality * Math.min(1, 1440 / w);
    this.composer.setPixelRatio(k); this.composer.setSize(w, h);
    this.bloom.setSize(w * k / 2, h * k / 2);
  }
  // Screen (0..1) to world on the z=0 plane, for an unmoved camera.
  toWorld(x, y, out = new THREE.Vector3()) { return out.set((x - .5) * this.width, (.5 - y) * VIEW_H, 0); }
  // The hand detector shares this GPU and matters more than sharp edges: when its
  // inference slows down, draw fewer pixels; when it recovers, add them back.
  adapt(dt) {
    const input = this.motion?.projectorInput; if (input?.mode !== 'hands' || !input.hands.fresh()) return;
    this.load += ((input.hands.ms || 0) - this.load) * Math.min(1, dt * 1.5); this.check += dt; if (this.check < 1.5) return; this.check = 0;
    const q = this.load > 50 ? Math.max(.5, this.quality - .125) : this.load < 34 ? Math.min(1, this.quality + .0625) : this.quality;
    if (q !== this.quality) { this.quality = q; this.resize(); }
  }
  render(dt) {
    this.adapt(dt);
    this.grade.uniforms.time.value = (this.grade.uniforms.time.value + dt) % 10;
    this.composer.render(dt);
  }
  destroy() {
    this.renderer.toneMapping = this.previous.toneMapping; this.renderer.toneMappingExposure = this.previous.exposure;
    // Cached models and paintings stay loaded; everything made for this scene goes.
    this.scene.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.isInstancedMesh) o.dispose(); o.geometry && !o.geometry.userData.shared && o.geometry.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); });
    this.scene.clear(); this.bloom.dispose(); this.composer.passes.forEach(p => p.dispose?.()); this.composer.dispose();
    this.renderer.setRenderTarget(null);
  }
}

// Hands update at 20-30 Hz; glide between updates so light moves at full frame rate.
export class SmoothHands {
  constructor(motion) { this.motion = motion; this.map = new Map(); this.list = []; }
  update(dt) {
    const seen = new Set();
    for (const p of this.motion.signal.points) {
      if (!p.alive) continue;
      seen.add(p.id);
      let h = this.map.get(p.id);
      if (!h) this.map.set(p.id, h = { id: p.id, x: p.x, y: p.y, vx: 0, vy: 0, age: 0, level: 0 });
      const k = 1 - Math.exp(-dt * 16), nx = h.x + (p.x - h.x) * k, ny = h.y + (p.y - h.y) * k, s = 1 - Math.exp(-dt * 12);
      h.vx += ((nx - h.x) / Math.max(dt, .001) - h.vx) * s; h.vy += ((ny - h.y) / Math.max(dt, .001) - h.vy) * s;
      h.x = nx; h.y = ny; h.age += dt; h.level = Math.min(1, h.level + dt * 4);
    }
    for (const [id, h] of this.map) if (!seen.has(id)) { h.level -= dt * 3; h.vx = h.vy = 0; if (h.level <= 0) this.map.delete(id); }
    this.list = [...this.map.values()];
    this.present = this.list.filter(h => seen.has(h.id));
    return this.present;
  }
}
export const backdrop = (cinema, z, fragment, uniforms) => {
  const scale = (DIST - z) / DIST, mat = new THREE.ShaderMaterial({
    uniforms: { uv0: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, ...uniforms }, depthWrite: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec2 uv0;uniform float time;varying vec2 vUv;vec2 cover(){return (vUv-.5)*uv0+.5;}${fragment}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.position.z = z; mesh.renderOrder = -10; mesh.frustumCulled = false;
  mesh.userData.fit = () => { mesh.scale.set(cinema.width * scale * 1.02, VIEW_H * scale * 1.02, 1); const a = cinema.camera.aspect / (1920 / 1072); mat.uniforms.uv0.value.set(Math.min(1, a), Math.min(1, 1 / a)); };
  mesh.userData.fit(); cinema.scene.add(mesh); return mesh;
};

// Big friendly hint at the top, only until somebody starts playing.
export function drawHint(ctx, w, h, text, alpha) {
  if (alpha <= .01) return;
  ctx.save(); ctx.globalAlpha = alpha; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.max(24, h * .058)}px system-ui`;
  ctx.shadowColor = '#02102acc'; ctx.shadowBlur = h * .03; ctx.fillStyle = '#eaf7ff'; ctx.fillText(text, w / 2, h * .14, w * .9); ctx.restore();
}
