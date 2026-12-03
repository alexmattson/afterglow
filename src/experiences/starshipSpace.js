// Everything outside the windscreen of Carry the Sun: painted skies that bend around
// the Hollow, dust that becomes starlight at speed, tumbling rocks, a comet, a sunrise.
import * as THREE from 'three';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (x, a, b) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a);
export const LANE = 11; // sideways travel of a gate that the ship misses completely
const FAR = 130, BOX = new THREE.Vector3(64, 40, 150);
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17;}`;

export class Space {
  constructor(cinema, paintings, rocks) {
    this.cinema = cinema; this.paintings = paintings; this.group = new THREE.Scene(); this.speed = 0; this.time = 0; this.flow = new THREE.Vector3(); this.dir = new THREE.Vector3(0, 0, 1); this.bolt = 9;
    // Space is drawn first and its depth thrown away, so a boulder can pass close by
    // without poking through the windscreen.
    cinema.composer.insertPass(new RenderPass(this.group, cinema.camera), 0); Object.assign(cinema.composer.passes[1], { clear: false, clearDepth: true });
    this.key = new THREE.DirectionalLight(0xffe2b8, 2.6); this.key.position.set(-6, 7, 4); this.fill = new THREE.HemisphereLight(0x5f8fb0, 0x0a0f1a, .5); this.group.add(this.key, this.fill);
    for (const t of Object.values(paintings)) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; }
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, uniforms: {
        a: { value: paintings.harbour }, b: { value: paintings.belt }, mixing: { value: 0 }, aspect: { value: 1.78 }, time: { value: 0 }, pan: { value: new THREE.Vector2() }, zoom: { value: 1 }, roll: { value: 0 }, dim: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) },
        hole: { value: new THREE.Vector4(0, .1, .001, 0) }, swirl: { value: 0 }, glow: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 0, 0)) }, day: { value: paintings.day }, sweep: { value: 0 }, sun: { value: new THREE.Vector4(0, .2, 0, 0) },
      },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `uniform sampler2D a,b,day;uniform float mixing,aspect,time,zoom,roll,dim,swirl,sweep;uniform vec2 pan;uniform vec3 tint;uniform vec4 hole,sun,glow[3];varying vec2 vUv;${NOISE}
        vec2 turn(vec2 p,float q){float c=cos(q),s=sin(q);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
        void main(){vec2 s=(vUv-.5)*vec2(aspect,1.),p=turn(s,roll),dh=p-hole.xy;float r=max(length(dh),.0001),R=hole.z;
          if(R>.002){p-=dh/r*R*R/r*1.45;p=hole.xy+turn(p-hole.xy,hole.w*.9*exp(-r/(R*2.6)));}
          if(swirl>0.){float q=length(p);p=turn(p,swirl*.05*sin(time*.11)+swirl*.55*sin(time*.06)*exp(-q*1.6));p*=1.+.012*sin(q*9.-time*.7);}
          vec2 u=p/vec2(1.792,1.)*.83/zoom+.5+pan;vec3 ca=texture2D(a,u).rgb,c=ca;if(mixing>.001)c=mix(ca,texture2D(b,u).rgb,mixing);
          c=c*c*.55+c*.62;c*=tint*dim;
          for(int i=0;i<3;i++){vec2 d=p-glow[i].xy;float l=length(c);c+=vec3(.45,.55,1.)*glow[i].w*exp(-dot(d,d)/(glow[i].z*glow[i].z))*(.25+l*2.6);
            float jag=d.x+(fbm(vec2(d.y*6.+glow[i].x*40.,glow[i].y*30.))-.5)*.34;c+=vec3(.7,.78,1.)*glow[i].w*(.0016/(abs(jag)+.0016)+.16*exp(-abs(jag)*26.))*smoothstep(.3,.02,abs(d.y));}
          if(sweep>0.){vec2 e=(p-sun.xy)*vec2(1.,.82);float edge=length(e)+(fbm(p*5.)-.5)*.12,k=smoothstep(sweep,sweep-.34,edge);vec3 w=texture2D(day,u).rgb;w=w*w*.72+w*.42;c=mix(c,w*1.12,k);c+=vec3(1.,.5,.2)*exp(-pow((edge-sweep+.17)*9.,2.))*.45*smoothstep(2.1,1.4,sweep);}
          if(sun.w>0.){vec2 e=p-sun.xy;float d=length(e);vec2 dr=e/(d+.0001);float ray=.4+.9*vn(dr*3.+time*.07)*vn(dr*7.-time*.1);c+=vec3(1.,.62,.24)*sun.w*(.008*sun.z/(d*d+.012*sun.z+.002)*ray+.045*exp(-d*2.6));}
          if(R>.002){float q=r/R;vec2 k=turn(dh,.42)/R;float shade=smoothstep(.97,1.06,q);c*=shade;float lum=mix(.3,1.,smoothstep(.2,.75,dim));
            c+=vec3(1.,.72,.42)*exp(-pow((q-1.07)*27.,2.))*1.6*lum;
            float back=length(vec2(k.x,max(0.,k.y)*1.15))-1.35;c+=vec3(1.,.5,.2)*exp(-pow(back*5.,2.))*.5*step(0.,k.y)*shade*lum;
            float e=length(vec2(k.x,k.y*4.6)),an=atan(k.y*4.6,k.x),f=smoothstep(1.35,1.75,e)*smoothstep(4.6,2.,e);if(f>0.&&(k.y<.02||q>1.02)){float tw=time*1.1/(.35+e*.5)+e*1.1;vec2 dd=turn(vec2(cos(an),sin(an)),tw);float n=mix(fbm(dd*1.7+e*3.2),vn(vec2(e*13.,dot(dd,vec2(.7,.7))*1.5)),.45);float dop=1.+.6*k.x/e;c=mix(c,vec3(0.),f*.25);c+=mix(vec3(1.,.32,.1),vec3(1.,.82,.55),smoothstep(2.6,1.4,e))*f*pow(n,1.6)*dop*2.1*lum;}}
          gl_FragColor=vec4(c,1.);}`,
    })); this.sky.renderOrder = -20; this.sky.frustumCulled = false; this.group.add(this.sky);
    this.makeDust(); this.makeRocks(rocks); this.makeLane(); this.makeComet(rocks);
  }
  // One box of motes that wraps around the ship. Speed stretches them into streaks.
  makeDust() {
    const n = 1100, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) at[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = n;
    this.dust = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { flow: { value: this.flow }, box: { value: BOX }, trail: { value: new THREE.Vector3(0, 0, .2) }, size: { value: .03 }, aspect: { value: 1.78 }, color: { value: new THREE.Color(.8, .9, 1) }, amount: { value: 1 }, many: { value: 1 } },
      vertexShader: `attribute vec4 seed;uniform vec3 flow,box,trail;uniform float size,aspect,many;varying vec2 q;varying float lit;void main(){vec3 c=mod(seed.xyz*box+flow,box)-vec3(box.xy*.5,box.z-2.);vec4 h=projectionMatrix*modelViewMatrix*vec4(c,1.),t=projectionMatrix*modelViewMatrix*vec4(c-trail,1.);
        float near=smoothstep(1.5,-9.,c.z)*smoothstep(-box.z+3.,-box.z+40.,c.z);lit=near*(.25+.75*seed.w*seed.w)*step(fract(seed.w*17.),many);if(h.w<.2||t.w<.2||lit<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 a=h.xy/h.w,b=t.xy/t.w,d=(a-b)*vec2(aspect,1.);float l=length(d);d=l>.0001?d/l:vec2(0.,1.);vec2 nrm=vec2(-d.y,d.x);float s=size*(.5+seed.w)*projectionMatrix[1][1]/h.w;vec2 o=mix(b,a,position.y)+(nrm*position.x*s+d*(position.y*2.-1.)*s)/vec2(aspect,1.);q=vec2(position.x,position.y*2.-1.);gl_Position=vec4(o*h.w,h.z,h.w);}`,
      fragmentShader: 'uniform vec3 color;uniform float amount;varying vec2 q;varying float lit;void main(){float a=exp(-q.x*q.x*4.)*smoothstep(1.,.4,abs(q.y));gl_FragColor=vec4(color*a*lit*amount,1.);}',
    })); this.dust.frustumCulled = false; this.dust.renderOrder = -8; this.group.add(this.dust);
  }
  makeRocks(gltf) {
    const K = 30; this.rocks = []; this.rockMeshes = []; this.rockGlow = { value: 0 };
    gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => {
      if (!o.isMesh) return; const s = o.material, mat = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: 1, metalness: 0, color: new THREE.Color(1.25, 1.12, 1) });
      mat.onBeforeCompile = sh => { sh.uniforms.rimC = this.rim; sh.fragmentShader = 'uniform vec3 rimC;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rq=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=rimC*rq*smoothstep(-.4,.8,normal.y+normal.x*.5);'); };
      this.rim = this.rim || { value: new THREE.Color(.1, .22, .3) }; const m = new THREE.InstancedMesh(o.geometry, mat, K); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(m); this.rockMeshes.push(m);
    });
    for (let i = 0; i < K * this.rockMeshes.length; i++) this.rocks.push({ mesh: this.rockMeshes[i % this.rockMeshes.length], slot: Math.floor(i / this.rockMeshes.length), x: 0, y: 0, z: -rand(8, FAR), s: 0, want: 0, q: new THREE.Quaternion().random(), axis: new THREE.Vector3().randomDirection(), w: rand(-.5, .5), gate: 0 });
    for (const r of this.rocks) this.scatter(r, true); this.field = 0; this.m4 = new THREE.Matrix4(); this.dq = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.sv = new THREE.Vector3();
  }
  scatter(r, any) { const side = Math.random() < .5 ? -1 : 1; r.x = side * rand(9, 46); r.y = rand(-15, 17); r.z = any ? -rand(10, FAR) : -FAR; r.s = r.want = rand(.4, 1) ** 2 * 3.2; r.gate = 0; r.hit = false; }
  // A gate is a gap between boulders: heavy on both sides, open in the middle.
  gate(g) { const free = this.rocks.filter(r => !r.gate && r.z < -35 || r.s < .02).slice(0, 13); free.forEach((r, i) => { const side = i % 2 ? 1 : -1, n = i >> 1; r.gate = g.id; r.gx = g.x; r.x = side * (6.6 + n * 3 + rand(0, 1.6)); r.y = (i % 5 - 2) * 2.5 + rand(-1, 1) + .6; r.z = -FAR + rand(-5, 5); r.want = r.s = rand(1.5, 2.7) + n * .25; r.w = rand(-.7, .7); }); }
  makeLane() {
    const n = 150, g = new THREE.BufferGeometry(); this.lanePos = new Float32Array(n * 3); this.laneLit = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.lanePos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('lit', new THREE.BufferAttribute(this.laneLit, 1).setUsage(THREE.DynamicDrawUsage));
    this.lane = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { h: { value: 720 }, hot: { value: 0 } }, vertexShader: 'attribute float lit;uniform float h;varying float l;void main(){l=lit;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=lit<=0.?0.:min(h*.16,h*1.5/-p.z*(.6+lit*.5));}', fragmentShader: 'uniform float hot;varying float l;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(mix(vec3(1.,.62,.22),vec3(.35,1.,.75),hot)*(exp(-d*d*5.)*.9+exp(-d*d*40.)*2.)*l,1.);}' })); this.lane.frustumCulled = false; this.lane.renderOrder = -6; this.group.add(this.lane);
  }
  makeComet(gltf) {
    const src = this.rockMeshes[1], mat = new THREE.MeshStandardMaterial({ map: src.material.map, normalMap: src.material.normalMap, color: new THREE.Color(.42, .72, .95), roughness: .5, emissive: new THREE.Color(.01, .06, .09) }); this.comet = new THREE.Group(); this.core = new THREE.Mesh(src.geometry, mat); this.core.scale.setScalar(3); this.comet.add(this.core);
    this.tail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, show: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float time,show;varying vec2 q;${NOISE}void main(){float x=q.x,y=(q.y-.5)*2.;x=max(0.,(x-.14)/.86);float w=.11+x*.82;float n=fbm(vec2(x*5.-time*.9,y*3./w*1.4));float b=exp(-pow(y/w,2.)*3.2)*pow(1.-x,1.5)*smoothstep(0.,.05,x);vec2 d=vec2((q.x-.14)*4.35,y);float head=exp(-dot(d,d)*26.)*smoothstep(0.,.1,q.x);gl_FragColor=vec4((vec3(.2,.75,1.)*b*(.22+n*n*1.9)+vec3(.5,.85,1.)*head*.62)*show,1.);}` })); this.tail.scale.set(74, 34, 1); this.tail.position.set(26.6, 0, 4.5); this.comet.add(this.tail); this.comet.visible = false; this.group.add(this.comet);
  }
  look(name, t = 0, next) { const u = this.sky.material.uniforms; u.a.value = this.paintings[name]; u.b.value = this.paintings[next || name]; u.mixing.value = t; }
  lightning(power) { const g = this.sky.material.uniforms.glow.value; const q = g.reduce((a, b) => a.w < b.w ? a : b); q.set(rand(-.65, .65), rand(-.02, .36), rand(.16, .3), .001); q.rise = power; }
  resize() { const a = this.cinema.camera.aspect; this.sky.material.uniforms.aspect.value = a; this.dust.material.uniforms.aspect.value = a; this.lane.material.uniforms.h.value = this.cinema.viewport.h * this.cinema.quality; }
  update(dt, v, shot) {
    this.time += dt; const u = this.sky.material.uniforms, d = this.dust.material.uniforms, W = 1 - Math.exp(-dt * 1.6); this.speed += (shot.speed - this.speed) * W; u.time.value = this.time;
    u.pan.value.set((shot.panX || 0) + v.steer * .055 + Math.sin(this.time * .07) * .004, shot.panY || 0); u.zoom.value = shot.zoom || 1; u.roll.value += ((shot.roll || 0) - u.roll.value) * Math.min(1, dt * 3); u.dim.value += ((shot.dim ?? 1) - u.dim.value) * Math.min(1, dt * 1.5); u.tint.value.lerp(shot.tint || WHITE, W); u.swirl.value = shot.swirl || 0;
    const h = shot.hole; u.hole.value.set(h ? h.x - v.steer * .08 : 0, h ? h.y : 0, h ? h.r : 0, h ? h.pull : 0);
    for (const g of u.glow.value) if (g.rise) { g.w += dt * g.rise / .35; if (g.w >= g.rise) g.rise = 0; } else g.w *= Math.exp(-dt * 1.9);
    u.sweep.value = shot.sweep || 0; const s = shot.sun; u.sun.value.set(s ? s.x : 0, s ? s.y : 0, s ? s.size : 0, s ? s.power : 0);
    // dust
    this.flow.z = (this.flow.z + dt * this.speed) % BOX.z; this.flow.x = (this.flow.x - dt * v.steer * this.speed * .22 + dt * (shot.wind || 0) + BOX.x) % BOX.x; this.flow.y = (this.flow.y - dt * (shot.fall || 0) + BOX.y) % BOX.y;
    d.trail.value.set(-v.steer * this.speed * .006 + (shot.wind || 0) * .02, -(shot.fall || 0) * .02, Math.min(40, this.speed * (shot.streak || .03)) + .02); d.size.value += ((shot.mote || .035) - d.size.value) * W; d.amount.value += ((shot.dust ?? 1) - d.amount.value) * W; d.color.value.lerp(shot.dustColor || PALE, W); d.many.value = shot.many ?? .6;
    // rocks
    this.field += ((shot.rocks || 0) - this.field) * Math.min(1, dt * .8); this.rim.value.lerp(shot.rim || RIM, W); const on = this.field > .01;
    for (const r of this.rocks) {
      if (r.gate) { const g = v.gates.find(g => g.id === r.gate); r.z += dt * (g ? FAR / g.time * v.thrust : 46); } else r.z += dt * (4 + this.speed * .3);
      if (r.z > 9) this.scatter(r); const gone = r.gate ? 1 : this.field, side = r.gate ? (r.gx - v.steer) * LANE : -v.steer * LANE * .75; this.dq.setFromAxisAngle(r.axis, r.w * dt); r.q.premultiply(this.dq);
      const near = r.gate ? 1 : smooth(Math.abs(r.x + side), 3, 8); this.v.set(r.x + side, r.y, r.z); this.sv.setScalar(Math.max(.0001, r.s * gone * smooth(r.z, -FAR - 8, -FAR + 25) * near)); this.m4.compose(this.v, r.q, this.sv); r.mesh.setMatrixAt(r.slot, this.m4);
    }
    for (const m of this.rockMeshes) { m.visible = on || v.gates.length > 0; m.instanceMatrix.needsUpdate = true; }
    // the lane: motes leading from the ship through the next gap
    const g = v.gates[0], n = this.laneLit.length; this.lane.visible = !!g || this.laneShow > .01; this.laneShow = (this.laneShow || 0) + ((g ? 1 : 0) - (this.laneShow || 0)) * Math.min(1, dt * 3);
    if (g) {
      const gz = -FAR * g.z, hot = Math.abs(g.x - v.steer) < .42 ? 1 : 0; this.lane.material.uniforms.hot.value += (hot - this.lane.material.uniforms.hot.value) * Math.min(1, dt * 6);
      for (let i = 0; i < n; i++) {
        let x, y, z, l; if (i < 26) { const a = i / 26 * TAU + this.time * .4; x = (g.x - v.steer) * LANE + Math.cos(a) * 4.1; y = .9 + Math.sin(a) * 3.1; z = gz; l = 1.1; }
        else { const k = ((i - 26) / (n - 26) + this.time * .05) % 1, lane = i % 2 ? 1 : -1; z = -5 + (gz + 5) * (1 - k); const c = smooth(z, 0, gz); x = (g.x - v.steer) * LANE * c + lane * 2.4; y = -2.6 + c * 1.1; l = z < gz ? 0 : .55 * smooth(z, gz, gz + 6) * smooth(-z, 3, 9); }
        this.lanePos[i * 3] = x; this.lanePos[i * 3 + 1] = y; this.lanePos[i * 3 + 2] = z; this.laneLit[i] = l * this.laneShow * smooth(g.z, 0, .08) * smooth(g.z, 1, .85);
      } this.lane.geometry.attributes.position.needsUpdate = this.lane.geometry.attributes.lit.needsUpdate = true;
    }
    // comet
    const c = shot.comet; this.comet.visible = !!c; if (c) { this.comet.position.set(c.x - v.steer * 3, c.y, c.z); this.comet.rotation.z = c.tilt; this.core.rotation.x += dt * .12; this.core.rotation.y += dt * .09; this.tail.material.uniforms.time.value = this.time; this.tail.material.uniforms.show.value = c.show; }
  }
  destroy() { this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); o.geometry && !o.geometry.userData.shared && o.geometry.dispose(); o.material?.dispose(); }); this.group.clear(); }
}
const WHITE = new THREE.Color(1, 1, 1), PALE = new THREE.Color(.75, .88, 1), RIM = new THREE.Color(.1, .3, .42);
export { clamp, smooth, rand, NOISE };
