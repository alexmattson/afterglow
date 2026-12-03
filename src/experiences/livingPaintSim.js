// Thick wet paint on paper, on the GPU. `wet` holds pigment (as light absorbed, so
// colours mix like paint rather than light) and thickness; `dry` holds how far the
// paper has soaked through and the tint left behind.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
export const MAX_STROKES = 16, MAX_BLOTS = 6, COVER_W = 48, COVER_H = 27;
const V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const N = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}';
const arr = (n, f) => Array.from({ length: n }, f), buffer = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(w, h, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
export class PaintSim {
  constructor(renderer, aspect) {
    this.r = renderer; this.aspect = aspect; const h = 432, w = Math.round(h * aspect), px = new THREE.Vector2(1 / w, 1 / h);
    this.wet = [buffer(w, h), buffer(w, h)]; this.dry = [buffer(w, h), buffer(w, h)]; this.cover = buffer(COVER_W, COVER_H, THREE.UnsignedByteType); this.pixels = new Uint8Array(COVER_W * COVER_H * 4); this.strokes = []; this.reading = false; this.covered = 0; this.epoch = 0;
    const mk = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries({ px, asp: aspect, ...u }).map(([k, v]) => [k, { value: v }])), vertexShader: V, fragmentShader: `precision highp float;varying vec2 vUv;uniform vec2 px;uniform float asp;${N}${f}`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.lay = mk({ s: null, n: 0, a: arr(MAX_STROKES, () => new THREE.Vector4()), k: arr(MAX_STROKES, () => new THREE.Vector4()), rad: new Float32Array(MAX_STROKES) }, `uniform sampler2D s;uniform int n;uniform vec4 a[${MAX_STROKES}],k[${MAX_STROKES}];uniform float rad[${MAX_STROKES}];
      void main(){vec4 c=texture2D(s,vUv);vec2 q=vec2(vUv.x*asp,vUv.y);for(int i=0;i<${MAX_STROKES};i++){if(i>=n)break;vec2 p=a[i].xy,e=a[i].zw-p;float t=clamp(dot(q-p,e)/max(dot(e,e),1e-6),0.,1.);vec2 d=q-p-e*t;float r=rad[i]*(.82+.3*ns(q*26.+p*9.));float m=smoothstep(r,r*.72,length(d));vec2 along=normalize(e+vec2(1e-5,0.));float bristle=.4+.6*ns(vec2(dot(q,vec2(-along.y,along.x))*150.,dot(q,along)*5.));float add=m*k[i].a*bristle;vec3 old=c.rgb/max(c.a,1e-4);float keep=clamp(1.-m*.16*step(.0001,k[i].a),0.,1.);c=vec4(old,1.)*c.a*keep+vec4(k[i].rgb,1.)*add;}c.a=min(c.a,1.7);gl_FragColor=max(c,vec4(0.));}`);
    this.flow = mk({ s: null, dt: .016 }, `uniform sampler2D s;uniform float dt;float runs(vec2 u,float a){float n=ns(vec2(u.x*asp*70.,u.y*5.));return clamp((a-.85)*1.4*n*n,0.,.42);}
      void main(){vec4 c=texture2D(s,vUv),up=texture2D(s,vUv+vec2(0.,px.y));vec4 o=c*(1.-runs(vUv,c.a))+up*runs(vUv+vec2(0.,px.y),up.a);vec4 av=.25*(texture2D(s,vUv+vec2(px.x,0.))+texture2D(s,vUv-vec2(px.x,0.))+up+texture2D(s,vUv-vec2(0.,px.y)));o+=(av-c)*.018;o*=exp(-dt*(.24+.6*smoothstep(.35,.0,c.a)));gl_FragColor=o;}`);
    this.soak = mk({ s: null, w: null, dt: .016, wick: 0, n: 0, b: arr(MAX_BLOTS, () => new THREE.Vector4()) }, `uniform sampler2D s,w;uniform float dt,wick;uniform int n;uniform vec4 b[${MAX_BLOTS}];
      void main(){vec4 d=texture2D(s,vUv),p=texture2D(w,vUv);float m=d.a,in_=min(1.,p.a*dt*3.2);m=min(1.,m+in_);d.rgb=mix(d.rgb,p.rgb/max(p.a,1e-3),clamp(in_*1.4,0.,1.));float g=ns(vec2(vUv.x*asp,vUv.y)*38.);vec2 o=px*1.6;vec4 l=texture2D(s,vUv-vec2(o.x,0.)),r=texture2D(s,vUv+vec2(o.x,0.)),t=texture2D(s,vUv+vec2(0.,o.y)),u=texture2D(s,vUv-vec2(0.,o.y));float far=max(max(l.a,r.a),max(t.a,u.a));float go=clamp(dt*9.*g*g,0.,1.);m=mix(m,max(m,far-.018),go);vec4 avg=(l*l.a+r*r.a+t*t.a+u*u.a)/max(l.a+r.a+t.a+u.a,1e-3);d.rgb=mix(d.rgb,avg.rgb,go*.3);
      m=min(1.,m+wick*dt*(.15+g));vec2 q=vec2(vUv.x*asp,vUv.y);for(int i=0;i<${MAX_BLOTS};i++){if(i>=n)break;float e=smoothstep(b[i].z,b[i].z*.45,length(q-b[i].xy));m*=1.-clamp(e*dt*b[i].w,0.,1.);}gl_FragColor=vec4(d.rgb,m);}`);
    this.shrink = mk({ s: null }, `uniform sampler2D s;void main(){float m=0.;for(int y=0;y<3;y++)for(int x=0;x<3;x++)m+=texture2D(s,vUv+(vec2(x,y)-1.)*vec2(${(1 / COVER_W / 3).toFixed(5)},${(1 / COVER_H / 3).toFixed(5)})).a;gl_FragColor=vec4(m/9.);}`);
    this.quad = new FullScreenQuad(); this.clear();
  }
  clear() { const r = this.r, old = r.getRenderTarget(), c = r.getClearColor(new THREE.Color()), a = r.getClearAlpha(); r.setClearColor(0, 0); for (const t of [...this.wet, ...this.dry]) { r.setRenderTarget(t); r.clear(); } r.setClearColor(c, a); r.setRenderTarget(old); this.covered = 0; this.epoch++; }
  // A segment in 0..1 screen space with y up, pigment as absorbance.
  stroke(x0, y0, x1, y1, pigment, amount, radius) { if (this.strokes.length < MAX_STROKES) this.strokes.push([x0 * this.aspect, y0, x1 * this.aspect, y1, pigment, amount, radius]); }
  draw(m, to, u) { for (const k in u) m.uniforms[k].value = u[k]; this.quad.material = m; this.r.setRenderTarget(to); this.quad.render(this.r); }
  step(dt, blots = [], wick = 0) {
    const r = this.r, old = r.getRenderTarget(), auto = r.autoClear, { wet, dry } = this; r.autoClear = false; dt = Math.min(dt, .04);
    if (this.strokes.length) { const u = this.lay.uniforms; this.strokes.forEach((s, i) => { u.a.value[i].set(s[0], s[1], s[2], s[3]); u.k.value[i].set(...s[4], s[5]); u.rad.value[i] = s[6]; }); this.draw(this.lay, wet[1], { s: wet[0].texture, n: this.strokes.length }); wet.reverse(); this.strokes.length = 0; }
    this.draw(this.flow, wet[1], { s: wet[0].texture, dt }); wet.reverse();
    blots.slice(0, MAX_BLOTS).forEach((b, i) => this.soak.uniforms.b.value[i].set(b.x * this.aspect, b.y, b.r, b.bite)); this.draw(this.soak, dry[1], { s: dry[0].texture, w: wet[0].texture, dt, wick, n: Math.min(blots.length, MAX_BLOTS) }); dry.reverse();
    r.autoClear = auto; r.setRenderTarget(old);
  }
  // Share of the reachable page that has soaked through, read back without stalling.
  measure(reach) {
    if (this.reading) return; this.reading = true; const r = this.r, old = r.getRenderTarget(), epoch = this.epoch; this.draw(this.shrink, this.cover, { s: this.dry[0].texture }); r.setRenderTarget(old);
    r.readRenderTargetPixelsAsync(this.cover, 0, 0, COVER_W, COVER_H, this.pixels).then(p => { if (epoch === this.epoch) this.covered = coverage(p, reach); }).catch(() => {}).finally(() => { this.reading = false; });
  }
  destroy() { this.epoch++; for (const t of [...this.wet, ...this.dry, this.cover]) t.dispose(); for (const m of [this.lay, this.flow, this.soak, this.shrink]) m.dispose(); this.quad.dispose(); }
}
// Rows run bottom to top; only those a child can reach count.
export function coverage(pixels, reach, w = COVER_W, h = COVER_H) { const rows = Math.floor(h * (1 - reach)); let n = 0; for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) if (pixels[(y * w + x) * 4] > 90) n++; return n / (rows * w); }
