// The paper theatre: cut-out pieces with a white card core, pop-up hinges, real
// shadows, cardboard ground and layered card hills.
import * as THREE from 'three';
import { loadArtTexture } from '../cinema/cinema.js';
export const SIZES = { bag: [221, 353], letter: [340, 236], head: [477, 387], headhappy: [477, 387], body: [558, 572], arm: [488, 253], boot: [200, 162], tree: [454, 572], poplar: [219, 572], bush: [477, 336], grass: [495, 369], redflowers: [451, 472], blueflowers: [401, 472], cottage: [430, 451], cloud: [521, 300], sun: [432, 430], boat: [462, 468], twisted: [446, 572], hollow: [496, 572], mushrooms: [307, 449], fern: [468, 516], owl: [321, 482], shy: [428, 463], rock: [460, 471], pine: [400, 556], raincloud: [460, 246], umbrella: [466, 471], dragonhead: [540, 572], segment: [572, 438], moon: [500, 504], moonawake: [501, 500], wing: [572, 327], tail: [572, 257], star: [357, 329], crumple: [262, 248] };
export const loadPieces = async () => Object.fromEntries(await Promise.all(Object.keys(SIZES).map(async n => [n, await loadArtTexture('trail/' + n)])));
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Stage {
  constructor(tex) { this.tex = tex; this.mats = new Map(); this.geos = new Map(); this.own = []; }
  mat(name, kind = 'front', extra = {}) {
    const key = name + kind + (extra.key || ''); if (this.mats.has(key) && !extra.fresh) return this.mats.get(key);
    const m = new THREE.MeshStandardMaterial({ map: this.tex[name], alphaTest: .5, roughness: .96, metalness: 0, side: kind === 'front' ? THREE.FrontSide : kind === 'back' ? THREE.BackSide : THREE.DoubleSide, ...(extra.props || {}) });
    if (kind === 'card') { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor=vec4(.93,.9,.83,texture2D(map,vMapUv).a);'); }; m.customProgramCacheKey = () => 'papercard'; }
    if (extra.fresh) this.own.push(m); else this.mats.set(key, m); return m;
  }
  geo(w, h, flip, pivot) { const key = [w, h, flip, pivot].join(); if (!this.geos.has(key)) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, pivot === 'base' ? h / 2 : 0, 0); if (flip) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } this.geos.set(key, g); } return this.geos.get(key); }
  // Front picture, white card behind it, and for puppets the picture again on the back.
  piece(name, h, { flip = false, pivot = 'base', double = false, shadow = true, thick = .05 } = {}) {
    const [pw, ph] = SIZES[name], w = h * pw / ph, g = new THREE.Group(), geo = this.geo(w, h, flip, pivot), front = new THREE.Mesh(geo, this.mat(name)); front.castShadow = shadow; front.receiveShadow = true; front.position.z = thick / 2; g.add(front);
    for (const z of [.25, -.25]) { const c = new THREE.Mesh(geo, this.mat(name, 'card')); c.position.z = z * thick; c.receiveShadow = true; g.add(c); }
    if (double) { const b = new THREE.Mesh(geo, this.mat(name, 'back')); b.position.z = -thick / 2; b.receiveShadow = true; g.add(b); } else { const c = new THREE.Mesh(geo, this.mat(name, 'card')); c.position.z = -thick / 2; g.add(c); } g.userData = { w, h, front }; return g;
  }
  canvas(w, h, draw, { repeat = false, color = true } = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; this.own.push(t); return t; }
  fibre(x, w, h, a = .07) { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const k = 1 + (Math.random() - .5) * a * 2; p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; } x.putImageData(d, 0, 0); x.globalAlpha = .1; for (let i = 0; i < w * h / 900; i++) { x.strokeStyle = Math.random() < .5 ? '#fff' : '#543'; x.lineWidth = .8; const X = Math.random() * w, Y = Math.random() * h; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + 8, Y + (Math.random() - .5) * 12, X + 16 * Math.random(), Y + (Math.random() - .5) * 14); x.stroke(); } x.globalAlpha = 1; }
  paper(color, rx = 1, ry = 1) { const t = this.canvas(256, 256, (x, w, h) => { x.fillStyle = color; x.fillRect(0, 0, w, h); this.fibre(x, w, h); }, { repeat: true }); t.repeat.set(rx, ry); return t; }
  corrugated() { return this.canvas(256, 64, (x, w, h) => { x.fillStyle = '#a97a4c'; x.fillRect(0, 0, w, h); x.fillStyle = '#5f4026'; x.fillRect(0, 9, w, h - 18); x.strokeStyle = '#c39761'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= w; i++) { const y = h / 2 + Math.sin(i / w * Math.PI * 16) * 19; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.fillStyle = '#d2a873'; x.fillRect(0, 0, w, 8); x.fillRect(0, h - 8, w, 8); this.fibre(x, w, h); }, { repeat: true }); }
  // A long strip of card with a hand-cut top edge; used for hills, waves and cliffs.
  strip(w, h, color, { seed = 1, bumps = 3, rough = .5, scallop = 0, taper = 0 } = {}) {
    const pts = []; for (let i = 0; i <= 160; i++) { const u = i / 160, x = (u - .5) * w; let y = h; if (scallop) y -= Math.abs(Math.sin(u * w / scallop * Math.PI)) * -.28 + .28; else y -= h * rough * (.5 + .3 * Math.sin(u * bumps * 6.28 + seed) + .2 * Math.sin(u * bumps * 14.1 + seed * 2.7)); if (taper) y *= Math.min(1, u / taper, (1 - u) / taper) ** .6; pts.push([x, Math.max(.1, y)]); }
    const build = (inset, z, mat) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); pts.forEach(p => s.lineTo(p[0], p[1] - inset)); s.lineTo(w / 2, 0); const g = new THREE.ShapeGeometry(s); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 4, p.getY(i) / 4); const m = new THREE.Mesh(g, mat); m.position.z = z; m.receiveShadow = true; return m; };
    const g = new THREE.Group(), own = m => { this.own.push(m); return m; }; g.add(build(.09, .03, own(new THREE.MeshStandardMaterial({ map: this.paper(color), roughness: 1 })))); const edge = build(0, 0, own(new THREE.MeshStandardMaterial({ color: '#efe8d8', roughness: 1 }))); edge.castShadow = true; g.add(edge); return g;
  }
  ground(a, b, top, side) { const w = b - a, g = new THREE.Group(), T = top.clone(), C = side.clone(); this.own.push(T, C); T.repeat.set(w / 4, 1.6); C.repeat.set(w / 2.4, 1); T.needsUpdate = C.needsUpdate = true; const tm = new THREE.MeshStandardMaterial({ map: T, roughness: 1 }), cm = new THREE.MeshStandardMaterial({ map: C, roughness: 1 }), em = new THREE.MeshStandardMaterial({ color: '#b58a5b', roughness: 1 }); this.own.push(tm, cm, em); for (let i = 0; i < 3; i++) { const box = new THREE.Mesh(new THREE.BoxGeometry(w - i * .12 - hash(i, a) * .1, .42, 6.2 - i * .1), [em, em, i ? cm : tm, em, cm, em]); box.position.set((a + b) / 2, -.21 - i * .43, -.7 + i * .02); box.receiveShadow = true; box.castShadow = !i; g.add(box); } return g; }
  destroy() { for (const m of this.mats.values()) m.dispose(); for (const g of this.geos.values()) g.dispose(); for (const o of this.own) o.dispose(); this.mats.clear(); this.geos.clear(); this.own = []; }
}
// Tilt-shift: sharp across the stage, soft above and below, so it reads as a miniature.
export const TiltShift = {
  uniforms: { tDiffuse: { value: null }, px: { value: new THREE.Vector2() }, amount: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;uniform vec2 px;uniform float amount;varying vec2 vUv;void main(){float k=smoothstep(.27,.62,abs(vUv.y-.44))*amount*3.4;vec3 c=vec3(0.);float t=0.;for(int i=0;i<13;i++){float f=float(i),a=f*2.4,r=sqrt(f/13.)*k;vec3 s=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*r*px).rgb;c+=s;t+=1.;}gl_FragColor=vec4(c/t,1.);}',
};
