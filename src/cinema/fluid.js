// Real-time 2D fluid on the GPU (stable fluids): hands push water, water carries light.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
const V = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
const MAX = 12;
export class Fluid {
  constructor(renderer, aspect) {
    this.r = renderer; this.aspect = aspect;
    const vh = 128, dh = 320; this.vel = [target(Math.round(vh * aspect), vh), target(Math.round(vh * aspect), vh)]; this.dye = [target(Math.round(dh * aspect), dh), target(Math.round(dh * aspect), dh)];
    this.prs = [this.vel[0].clone(), this.vel[0].clone()]; this.div = this.vel[0].clone();
    const px = new THREE.Vector2(1 / this.vel[0].width, 1 / vh), mk = (u, f) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: V, fragmentShader: `precision highp float;varying vec2 vUv;${f}`, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.advect = mk({ v: null, s: null, dt: .016, fade: 1, a: aspect }, 'uniform sampler2D v,s;uniform float dt,fade,a;void main(){vec2 q=vUv-dt*texture2D(v,vUv).xy*vec2(1./a,1.);gl_FragColor=max(vec4(-9.),texture2D(s,q)*fade);}');
    this.splats = mk({ s: null, n: 0, a: aspect, p: Array.from({ length: MAX }, () => new THREE.Vector3()), c: Array.from({ length: MAX }, () => new THREE.Vector3()) },
      `uniform sampler2D s;uniform int n;uniform float a;uniform vec3 p[${MAX}],c[${MAX}];void main(){vec4 o=texture2D(s,vUv);for(int i=0;i<${MAX};i++){if(i>=n)break;vec2 d=(vUv-p[i].xy)*vec2(a,1.);o.rgb+=c[i]*exp(-dot(d,d)/(p[i].z*p[i].z));}gl_FragColor=o;}`);
    this.diverge = mk({ v: null, px }, 'uniform sampler2D v;uniform vec2 px;void main(){float l=texture2D(v,vUv-vec2(px.x,0.)).x,r=texture2D(v,vUv+vec2(px.x,0.)).x,b=texture2D(v,vUv-vec2(0.,px.y)).y,t=texture2D(v,vUv+vec2(0.,px.y)).y;gl_FragColor=vec4(.5*(r-l+t-b));}');
    this.jacobi = mk({ p: null, d: null, px }, 'uniform sampler2D p,d;uniform vec2 px;void main(){float s=texture2D(p,vUv-vec2(px.x,0.)).x+texture2D(p,vUv+vec2(px.x,0.)).x+texture2D(p,vUv-vec2(0.,px.y)).x+texture2D(p,vUv+vec2(0.,px.y)).x;gl_FragColor=vec4((s-texture2D(d,vUv).x)*.25);}');
    this.project = mk({ p: null, v: null, px }, 'uniform sampler2D p,v;uniform vec2 px;void main(){vec2 g=.5*vec2(texture2D(p,vUv+vec2(px.x,0.)).x-texture2D(p,vUv-vec2(px.x,0.)).x,texture2D(p,vUv+vec2(0.,px.y)).x-texture2D(p,vUv-vec2(0.,px.y)).x);vec2 e=smoothstep(0.,.03,vUv)*smoothstep(0.,.03,1.-vUv);gl_FragColor=vec4((texture2D(v,vUv).xy-g)*e.x*e.y,0.,1.);}');
    this.quad = new FullScreenQuad(); this.queue = [];
    const old = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 0);
    for (const t of [...this.vel, ...this.dye, ...this.prs]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setClearColor(color, alpha); renderer.setRenderTarget(old);
  }
  get texture() { return this.dye[0].texture; }
  get velocity() { return this.vel[0].texture; }
  // Position 0..1 with y up, force in screen heights per second, colour in linear light.
  splat(x, y, fx, fy, color, size = .05) { if (this.queue.length < MAX) this.queue.push({ x, y, fx, fy, color, size }); }
  draw(mat, to, u) { for (const k in u) mat.uniforms[k].value = u[k]; this.quad.material = mat; this.r.setRenderTarget(to); this.quad.render(this.r); }
  step(dt) {
    const old = this.r.getRenderTarget(), auto = this.r.autoClear; this.r.autoClear = false; dt = Math.min(dt, .033);
    const flip = a => a.reverse(), { vel, dye, prs } = this;
    this.draw(this.advect, vel[1], { v: vel[0].texture, s: vel[0].texture, dt, fade: Math.exp(-dt * .55) }); flip(vel);
    this.draw(this.advect, dye[1], { v: vel[0].texture, s: dye[0].texture, dt, fade: Math.exp(-dt * .42) }); flip(dye);
    const n = this.queue.length;
    if (n) {
      const p = this.splats.uniforms.p.value, c = this.splats.uniforms.c.value;
      this.queue.forEach((q, i) => { p[i].set(q.x, q.y, q.size * 1.25); c[i].set(q.fx, q.fy, 0); }); this.draw(this.splats, vel[1], { s: vel[0].texture, n }); flip(vel);
      this.queue.forEach((q, i) => { p[i].z = q.size; c[i].set(...q.color); }); this.draw(this.splats, dye[1], { s: dye[0].texture, n }); flip(dye); this.queue.length = 0;
    }
    this.draw(this.diverge, this.div, { v: vel[0].texture });
    for (let i = 0; i < 14; i++) { this.draw(this.jacobi, prs[1], { p: prs[0].texture, d: this.div.texture }); flip(prs); }
    this.draw(this.project, vel[1], { p: prs[0].texture, v: vel[0].texture }); flip(vel);
    this.r.autoClear = auto; this.r.setRenderTarget(old);
  }
  destroy() { for (const t of [...this.vel, ...this.dye, ...this.prs, this.div]) t.dispose(); for (const m of [this.advect, this.splats, this.diverge, this.jacobi, this.project]) m.dispose(); this.quad.dispose(); }
}
