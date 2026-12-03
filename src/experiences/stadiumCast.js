// The players: rigged animals and keepers (Quaternius, CC0), the ball and its trail.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { R } from './stadiumField.js';
import { TEAM } from './stadiumArena.js';

const clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, UP = new THREE.Vector3(0, 1, 0);

// Soft fur: a cool rim from the floodlights and a little team light on the back.
function fur(base, tint, shared, tune = '') {
  const m = base.clone(); m.metalness = 0; m.roughness = .78; m.vertexColors = false;
  m.onBeforeCompile = s => { s.uniforms.uTint = { value: tint }; s.uniforms.uLight = shared.light; s.uniforms.uJoy = shared.joy; s.fragmentShader = 'uniform vec3 uTint;uniform float uLight,uJoy;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + tune).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rimL=pow(clamp(1.-abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),2.5);totalEmissiveRadiance+=mix(vec3(.5,.62,.9),uTint,.55)*rimL*(.16+.5*uLight)*(.5+.5*normal.y)+diffuseColor.rgb*(.05+uJoy*.06);'); };
  m.customProgramCacheKey = () => 'stadium-fur' + tune; return m;
}
class Actor {
  constructor(gltf, { height, team, shared, turn = 0, tune = '' }) {
    this.team = team; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); const inner = this.inner = clone(gltf.scene); this.mats = [];
    const cache = new Map(); inner.traverse(o => { if (!o.isMesh) return; const key = o.material; if (!cache.has(key)) cache.set(key, fur(key, TEAM[team], shared, tune)); o.material = cache.get(key); o.castShadow = true; o.frustumCulled = false; o.receiveShadow = false; });
    inner.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(inner, true), size = box.getSize(new THREE.Vector3()), k = height / size.y; inner.position.y -= box.min.y; const g = new THREE.Group(); g.scale.setScalar(k); g.rotation.y = turn; g.add(inner); this.body.add(g); this.scale = k;
    this.mixer = new THREE.AnimationMixer(inner); this.clips = Object.fromEntries(gltf.animations.map(a => [a.name, this.mixer.clipAction(a)])); this.now = null; this.once = 0;
  }
  bone(name) { return this.inner.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name)); }
  play(name, { speed = 1, fade = .18, once = false } = {}) { const a = this.clips[name]; if (!a) return; a.timeScale = speed; if (this.now === a && !once) return; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.timeScale = speed; if (this.now && this.now !== a) { a.crossFadeFrom(this.now, fade, false); } a.play(); this.now = a; if (once) this.once = a.getClip().duration / speed; }
  step(dt) { this.once = Math.max(0, this.once - dt); this.mixer.update(dt); }
  // A glowing band in the team colour, tied to a bone.
  band(bone, radius, tube, { squash = 1, offset = [0, 0, 0], tilt = 0 } = {}) {
    const b = this.bone(bone); if (!b) return; b.updateWorldMatrix(true, false); const s = b.getWorldScale(new THREE.Vector3()).x * 1, mat = new THREE.MeshStandardMaterial({ color: TEAM[this.team], emissive: TEAM[this.team], emissiveIntensity: .55, roughness: .6 }), m = new THREE.Mesh(new THREE.TorusGeometry(radius / s, tube / s, 10, 28), mat); m.rotation.x = Math.PI / 2 + tilt; m.scale.y = squash; m.position.set(...offset.map(v => v / s)); m.castShadow = true; m.frustumCulled = false; b.add(m); this.scarf = m; return m;
  }
}
export class Animal extends Actor {
  constructor(gltf, o) { super(gltf, { ...o, turn: Math.PI / 2 }); this.land = 0; this.y = 0; this.yaw = 0; this.seed = Math.random() * 9; }
  update(dt, a, phase, time) {
    const wild = a.joy > 0 || phase === 'party', pace = a.pace;
    if (this.once <= 0 || pace > 3.2 && this.now !== this.clips.Attack) {
      if (pace > 2.7) this.play('Gallop', { speed: clamp(pace / 4.6, .75, 1.7), fade: .14 }); else if (pace > .45) this.play('Walk', { speed: clamp(pace * .95, .8, 2.2) });
      else if (wild) this.play('Jump_ToIdle', { speed: 1.2, once: true }); else this.play(phase === 'dark' ? 'Idle_2_HeadLow' : this.seed > 4.5 ? 'Idle' : 'Idle_2', { fade: .3 });
    }
    const hop = wild ? Math.abs(Math.sin(time * 5.2 + this.seed)) * .42 : 0; this.y += (hop - this.y) * Math.min(1, dt * 14); this.root.position.set(a.x, this.y, a.z); this.root.rotation.y = a.face; const turn = clamp((a.face - this.yaw) / Math.max(dt, .001), -6, 6); this.yaw = a.face; this.body.rotation.x += (turn * -.035 * clamp(pace / 4, 0, 1) - this.body.rotation.x) * Math.min(1, dt * 8); this.step(dt);
  }
  act(kind) { this.play('Attack', { speed: kind === 'shot' ? 2 : 2.7, once: true, fade: .06 }); this.once *= .6; }
}
export class Keeper extends Actor {
  constructor(gltf, o) {
    // One model, two characters: the sun team's keeper is a honey-coloured bear.
    const honey = 'float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2));diffuseColor.rgb=mix(vec3(.36,.13,.035),vec3(.95,.72,.42),smoothstep(.04,.6,lum));', ice = 'float lum=dot(diffuseColor.rgb,vec3(.3,.5,.2));diffuseColor.rgb=mix(vec3(.05,.09,.24),vec3(.8,.88,1.),smoothstep(.04,.6,lum));';
    super(gltf, { ...o, tune: o.team ? ice : honey }); this.inner.traverse(q => { if (q.isMesh && q.name.startsWith('Headband')) { q.material = new THREE.MeshStandardMaterial({ color: TEAM[o.team], emissive: TEAM[o.team], emissiveIntensity: .7 }); } }); this.roll = 0; this.y = 0; this.spin = 0;
  }
  update(dt, k, match, time) {
    const out = k.team ? -1 : 1, face = out > 0 ? Math.PI / 2 : -Math.PI / 2, p = match.phase, won = match.scorer === k.team, dive = k.dive > 0 ? 1 : k.act === 'dive' && k.actT > .15 ? .75 : 0; let roll = 0, y = 0, yaw = face, x = k.x;
    if (p === 'goal' && match.t > .5) { this.play(won ? 'Jump' : 'No', won ? { speed: .6 } : { speed: .9 }); if (won) y = Math.abs(Math.sin(time * 6)) * .55; }
    else if (p === 'party' || p === 'whistle') { const win = match.winner < 0 || match.winner === k.team; this.play(win ? 'Wave' : 'Yes', { speed: 1.2 }); y = win ? Math.abs(Math.sin(time * 4.6 + k.team)) * .45 : 0; x = out * -2.15; yaw = out * .35; }
    else if (k.sleepy > .6) { this.play('Sitting_Idle', { speed: .7, fade: .5 }); y = -.12; }
    else if (k.spun > 0) { this.play('HitReact', { speed: 1 }); this.spin += dt * (4 + k.spun * 9); yaw += this.spin; y = Math.sin(clamp(k.spun / 1.5, 0, 1) * Math.PI) * .35; }
    else if (dive) { this.play('Jump_Idle', { speed: 1.3, fade: .08 }); roll = -Math.sign(k.dz) * 1.15 * dive * out; y = .25 + .3 * sm(k.dive, 0, .2); }
    else if (k.hold > 0) this.play('Idle_Holding'); else if (k.act === 'throw' && k.actT > 0) this.play('Punch', { speed: 1.3, fade: .08 }); else if (k.act === 'parry' && k.actT > 0) this.play('Punch', { speed: 1.8, fade: .05 }); else if (Math.abs(k.vz) > .5) this.play('Run', { speed: clamp(Math.abs(k.vz) / 2.6, .6, 2) }); else this.play(p === 'ready' ? 'Wave' : 'Idle', { speed: 1.1 });
    if (k.spun <= 0) this.spin = 0; const f = 1 - Math.exp(-dt * 13); this.roll += (roll - this.roll) * f; this.y += (y - this.y) * f; let d = (yaw - this.root.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.root.rotation.y += d * (k.spun > 0 ? 1 : Math.min(1, dt * 9)); this.root.position.x += (x - this.root.position.x) * Math.min(1, dt * 4); if (p !== 'party') this.root.position.x = x; this.root.position.z = p === 'party' ? this.root.position.z + (-.7 - this.root.position.z) * Math.min(1, dt * 3) : k.z; this.root.position.y = this.y; this.body.rotation.z = this.roll; this.step(dt);
  }
}

// ---- the ball: 32 panels worked out in the shader, so seams stay crisp close up ----
const ICO = (() => { const g = (1 + Math.sqrt(5)) / 2, v = []; for (const s of [-1, 1]) for (const t of [-1, 1]) v.push([0, s, t * g], [s, t * g, 0], [t * g, 0, s]); const pent = v.map(p => new THREE.Vector3(...p).normalize()), hex = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) if (pent[i].dot(pent[j]) > .4 && pent[j].dot(pent[k]) > .4 && pent[i].dot(pent[k]) > .4) hex.push(pent[i].clone().add(pent[j]).add(pent[k]).normalize()); return [...pent, ...hex]; })();
export class Ball {
  constructor(scene, shared) {
    this.u = { faces: { value: ICO }, charge: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) }, orange: { value: 0 }, glow: { value: 0 }, time: shared.time }; const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .38 });
    mat.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); s.fragmentShader = 'varying vec3 vP;uniform vec3 faces[32];uniform vec3 tint;uniform float charge,orange,glow,time;float seam,pent;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec3 q=normalize(vP);float a=-2.,b=-2.;pent=0.;for(int i=0;i<32;i++){float d=dot(q,faces[i])+(i<12?-.0205:0.);if(d>a){b=a;a=d;pent=i<12?1.:0.;}else if(d>b)b=d;}seam=smoothstep(.034,.012,a-b);
      vec3 body=mix(vec3(.88,.9,.93),vec3(1.,.36,.05),orange),patch_=mix(vec3(.035,.045,.1),vec3(.1,.03,.12),orange);diffuseColor.rgb=mix(body,patch_,pent);diffuseColor.rgb*=1.-.62*seam*(1.-pent);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimB=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.2);totalEmissiveRadiance+=tint*(pent*(charge*1.3+glow*.8)+seam*charge*1.1+rimB*(.12+charge*.6+glow*.45))+diffuseColor.rgb*(.06+glow*.1);`); };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), mat); this.mesh.castShadow = true; scene.add(this.mesh); this.spin = new THREE.Quaternion(); this.axis = new THREE.Vector3(); this.squash = 0; this.sv = 0; this.hold = new THREE.Group(); scene.add(this.hold); this.hold.add(this.mesh);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*4.2;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec2 v;void main(){float d=length(v)*2.;gl_FragColor=vec4(c*k*pow(max(0.,1.-d),2.4),1.);}' })); this.halo.frustumCulled = false; this.halo.renderOrder = 7; this.hold.add(this.halo);
    // Trail: a ribbon laid along where the ball has been, always turned to the camera.
    this.N = 34; this.path = Array.from({ length: this.N }, () => new THREE.Vector3()); const g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(this.N * 6); const uv = [], idx = []; for (let i = 0; i < this.N; i++) { uv.push(i / (this.N - 1), 0, i / (this.N - 1), 1); if (i < this.N - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, comet: { value: 0 }, time: shared.time }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float k,comet,time;varying vec2 v;void main(){float y=abs(v.y-.5)*2.,f=pow(clamp(1.-v.x,0.,1.),1.5);float core=smoothstep(.55,0.,y);float flick=.75+.25*sin(v.x*40.-time*38.+y*7.);vec3 col=mix(c,vec3(1.,.95,.85),core*(.25+comet*.45)*f);gl_FragColor=vec4(col*f*(smoothstep(1.,.2,y)*.6+core*.6)*k*mix(1.,flick*1.5,comet),1.);}' })); this.trail.frustumCulled = false; this.trail.renderOrder = 6; scene.add(this.trail); this.clock = 0; this.t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  }
  kick(v) { this.sv += Math.min(14, v * 14); }
  reset(x, y, z) { for (const p of this.path) p.set(x, y, z); }
  update(dt, b, { charge, team, camera, snow, dark, golden, heat }) {
    const u = this.u, f = 1 - Math.exp(-dt * 6), c = this.col ||= new THREE.Color(1, 1, 1), want = golden ? GOLD : team >= 0 && (charge > 0 || b.comet > 0) ? TEAM[team] : dark ? WARM : WHITE; c.lerp(want, f); u.tint.value.copy(c); const full = b.comet > 0 ? .8 : charge * .85; u.charge.value += (full - u.charge.value) * f; u.orange.value += (snow - u.orange.value) * f * .4; u.glow.value += ((dark ? 1 : golden ? .6 : 0) - u.glow.value) * f;
    const w = Math.hypot(b.wx, b.wy, b.wz); if (w > .01) { this.axis.set(b.wx / w, b.wy / w, b.wz / w); this.spin.setFromAxisAngle(this.axis, w * dt); this.mesh.quaternion.premultiply(this.spin); }
    this.sv += (-this.squash * 420 - this.sv * 16) * dt; this.squash = clamp(this.squash + this.sv * dt, -.22, .22); const v = Math.hypot(b.vx, b.vz); this.hold.visible = this.trail.visible = b.shown; this.hold.position.set(b.x, b.y + R, b.z); this.hold.rotation.y = v > .5 ? Math.atan2(-b.vz, b.vx) : this.hold.rotation.y; this.hold.scale.set(1 + this.squash + Math.min(.12, v * .006), 1 - this.squash, 1); this.mesh.quaternion.premultiply(this.spin.identity());
    this.halo.material.uniforms.c.value.copy(c); this.halo.material.uniforms.k.value = .04 + u.charge.value * .24 + u.glow.value * .15 + heat * .06;
    // The path is sampled at a steady rate so the trail is as long on a slow machine.
    this.path[0].set(b.x, b.y + R, b.z); this.clock += dt; const every = 1 / 75; let guard = 0; while (this.clock > every && guard++ < 8) { this.clock -= every; for (let i = this.N - 1; i > 0; i--) this.path[i].copy(this.path[i - 1]); } if (this.path[0].distanceTo(this.path[1]) > 4) this.reset(b.x, b.y + R, b.z);
    const [d, e, s] = this.t; for (let i = 0; i < this.N; i++) { const p = this.path[i], q = this.path[Math.min(i + 1, this.N - 1)], o = this.path[Math.max(0, i - 1)]; d.copy(o).sub(q); e.copy(camera.position).sub(p); s.crossVectors(d, e); if (s.lengthSq() < 1e-8) s.copy(UP); s.normalize().multiplyScalar(R * (b.comet > 0 ? 1.35 : .9) * (1 - i / this.N * .75)); this.pos.set([p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z], i * 6); } this.geo.attributes.position.needsUpdate = true;
    const tu = this.trail.material.uniforms; tu.c.value.copy(c); tu.k.value += ((sm(v, 4, 13) * .75 + (b.comet > 0 ? 1 : 0) + charge * .3 + (dark ? .4 : 0)) - tu.k.value) * Math.min(1, dt * 10); tu.comet.value += ((b.comet > 0 ? 1 : 0) - tu.comet.value) * Math.min(1, dt * 8);
  }
}
const WHITE = new THREE.Color(.75, .85, 1), WARM = new THREE.Color(1, .78, .42), GOLD = new THREE.Color(1, .72, .18);
