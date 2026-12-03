// The set pieces of Moon Garden's awakening: eyes, rising light, aurora, sunrise.
import * as THREE from 'three';
const rand = (a, b) => a + Math.random() * (b - a), V = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const NOISE = 'float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return ns(p)*.55+ns(p*2.1+4.)*.3+ns(p*4.3+9.)*.15;}';

// One painted sphere per eye, so nothing sticks out for the lids to miss.
export function eyeMaterial(shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, look: { value: new THREE.Vector2() }, pupil: { value: .3 }, open: { value: 0 }, shine: { value: 0 } },
    vertexShader: 'varying vec3 d,n;void main(){d=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float time,dawn,pupil,open,shine;uniform vec2 look;varying vec3 d,n;${NOISE}void main(){vec3 q=normalize(d),g=normalize(vec3(look.x*.42,look.y*.34,1.)),sx=normalize(cross(vec3(0.,1.,0.),g)),sy=cross(g,sx);
      vec2 e=vec2(dot(q,sx),dot(q,sy));float r=length(e)/.7,a=atan(e.y,e.x),front=step(0.,dot(q,g));r=mix(3.,r,front);
      float fibre=fb(vec2(a*9.,r*2.2-.3))*.6+ns(vec2(a*26.,r*3.))*.4,seam=ns(vec2((a+3.1416)*9.,r*2.));
      vec3 iris=mix(vec3(1.,.78,.26),vec3(.98,.42,.08),smoothstep(.35,.75,r+fibre*.22));iris=mix(iris,vec3(.08,.5,.48),smoothstep(.68,.95,r+fibre*.14));iris*=.55+fibre*.85;iris+=vec3(1.,.85,.4)*smoothstep(.13,0.,abs(r-pupil-.07))*.55;iris*=1.-.75*smoothstep(.84,1.,r);
      iris*=.72+.6*smoothstep(.35,-.5,e.y);
      vec2 s=e*34.;vec2 c=floor(s);float star=step(.8,h1(c))*smoothstep(.32,0.,length(fract(s)-.5))*(.5+.5*sin(time*2.+h1(c+3.)*30.));vec3 deep=vec3(.012,.014,.045)+vec3(.1,.05,.24)*fb(e*6.+time*.06)+vec3(.75,.9,1.)*star*.9;
      vec3 white=vec3(.86,.85,.83)*(.74+.26*smoothstep(1.7,.9,r));white=mix(white,vec3(.83,.66,.58),smoothstep(1.35,2.,r)*.35);
      vec3 col=mix(white,iris,smoothstep(1.02,.97,r));col=mix(col,deep,smoothstep(pupil+.018,pupil-.018,r));col*=mix(.3,1.,smoothstep(.72,.1,q.y));
      col*=mix(.42,.9,dawn)+shine*.42*(1.-dawn);col+=iris*smoothstep(1.,.6,r)*smoothstep(pupil,pupil+.05,r)*shine*.3;
      float g1=smoothstep(.17,.11,length(n.xy-vec2(-.3,.36))),g2=smoothstep(.085,.05,length(n.xy-vec2(.24,-.2)));col=mix(col,vec3(1.),g1*.95+g2*.5);gl_FragColor=vec4(col,1.);}`,
  });
}
const additive = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });

export class Wonders {
  constructor(scene, shared, hill) {
    this.hill = hill; const u = this.u = { time: shared.time, dawn: shared.dawn, aurora: { value: 0 }, sun: { value: 0 }, t: { value: -1 }, b: { value: -1 }, px: { value: 1 } }; this.list = [];
    const add = (m, order) => { m.frustumCulled = false; m.renderOrder = order; scene.add(m); this.list.push(m); return m; };
    const sky = add(new THREE.Mesh(new THREE.PlaneGeometry(58, 19), additive(u, `uniform float time,aurora,dawn;varying vec2 v;${NOISE}void main(){vec3 c=vec3(0.);for(int i=0;i<3;i++){float f=float(i);vec2 p=vec2(v.x*(3.2+f)+time*.035*(f-1.)+f*3.,time*.05+f*7.);float y=.2+.1*f+.24*(fb(p)-.3)+.05*sin(v.x*9.+time*.3+f);float up=v.y-y;float curtain=smoothstep(0.,.02,up)*(exp(-up*(9.-f))*.8+exp(-up*3.6)*.22)*smoothstep(.22,.62,fb(vec2(v.x*(4.+f*1.7)-time*.03,f*5.+time*.04)));float ray=.45+.55*ns(vec2(v.x*(70.+f*25.)+sin(time*.22+f)*2.,time*.35+f*9.));vec3 k=mix(vec3(.12,1.,.6),vec3(.55,.25,1.),smoothstep(0.,.36,up+.04*f));k=mix(k,vec3(1.,.35,.65),smoothstep(.22,.6,up)*.7);c+=k*curtain*ray;}
      float spread=smoothstep(0.,.12,aurora*1.15-abs(v.x-.5)*2.);c*=spread*aurora*smoothstep(0.,.06,v.x)*smoothstep(1.,.94,v.x)*smoothstep(1.,.75,v.y);gl_FragColor=vec4(c*.95*(1.-dawn*.97),1.);}`), -5), -5); sky.position.set(0, 9.6, -18); this.sky = sky;
    const sun = add(new THREE.Mesh(new THREE.PlaneGeometry(52, 34), additive(u, `uniform float time,sun;varying vec2 v;${NOISE}void main(){vec2 p=(v-vec2(.5,.36))*vec2(52.,34.);float r=length(p),a=atan(p.y,p.x);float rays=pow(ns(vec2(a*7.+time*.03,1.))*.6+ns(vec2(a*17.-time*.05,5.))*.4,2.2);vec3 c=vec3(1.,.72,.36)*(exp(-r*.26)*.42+rays*exp(-r*.085)*.5)*smoothstep(-5.,4.,p.y);gl_FragColor=vec4(c*sun*smoothstep(0.,.1,v.x)*smoothstep(1.,.9,v.x)*smoothstep(1.,.85,v.y),1.);}`), -4), -4); sun.position.set(0, 4.6, -10);
    // The light the players grew: rises from each plant, spirals into the hill.
    const n = 2400, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const s = new Float32Array(n * 4), col = new Float32Array(n * 3); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('s', new THREE.BufferAttribute(s, 4)); g.setAttribute('tint', new THREE.BufferAttribute(col, 3));
    const dots = 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*(smoothstep(.5,0.,d)*.5+smoothstep(.17,0.,d)*2.),1.);}', pm = (vertexShader, extra) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: dots, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });
    this.rise = add(new THREE.Points(g, pm(`attribute vec4 s;attribute vec3 tint;uniform float t,time,px;varying vec3 c;varying float a;void main(){float k=clamp((t-s.x*2.6)/4.6,0.,1.),e=k*k*(3.-2.*k);vec3 hub=vec3(0.,0.,-5.4);vec3 from=position-hub;float ang=atan(from.z,from.x)+e*(5.5+s.y*3.),r=mix(length(from.xz),.5+s.z*1.4,pow(e,1.25));float up=sin(min(k*1.9,1.)*1.5708);float y=mix(from.y+up*(1.6+s.w*3.4),1.2+s.w*1.6,smoothstep(.45,1.,k));vec3 p=hub+vec3(cos(ang)*r*1.15,y,sin(ang)*r);p+=.12*vec3(sin(time*2.+s.x*40.),cos(time*1.7+s.y*40.),0.);a=smoothstep(0.,.05,k)*smoothstep(1.,.9,k);c=mix(tint,vec3(1.,.9,.6),e*.6);vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=px*(.07+.1*s.z)/-w.z;gl_Position=projectionMatrix*w;}`)), 4);
    // Released from the antlers when the eyes open: a slow fountain over everyone.
    const m = 3600, bg = new THREE.BufferGeometry(), bs = new Float32Array(m * 4); for (let i = 0; i < bs.length; i++) bs[i] = Math.random(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); bg.setAttribute('s', new THREE.BufferAttribute(bs, 4));
    this.burst = add(new THREE.Points(bg, pm(`attribute vec4 s;uniform float b,time,px,dawn;varying vec3 c;varying float a;void main(){float q=b-s.w*2.2;float life=7.+s.x*6.;float th=s.y*6.283,sp=2.6+s.z*7.5;float out_=1.-exp(-max(q,0.)*.75);vec3 p=vec3((s.x<.5?-1.:1.)*1.6,4.7,-5.2)+vec3(cos(th)*sp*1.35*out_,(1.1+s.x*3.2)*out_*1.6-.055*q*q*(1.+s.y),sin(th)*sp*.55*out_+out_*3.);p.x+=sin(time*.8+s.z*30.)*.4*out_;a=step(0.,q)*smoothstep(0.,.5,q)*smoothstep(life,life-3.,q)*(.55+.45*sin(time*(2.+s.x*3.)+s.y*60.));vec3 k=s.z<.33?vec3(1.,.78,.35):s.z<.66?vec3(.45,1.,.85):vec3(1.,.5,.8);c=k;vec4 w=viewMatrix*vec4(p,1.);gl_PointSize=px*(.06+.13*s.y*s.y)/-w.z;gl_Position=projectionMatrix*w;}`)), 5);
    this.set(-1, -1);
  }
  gather(plants, colorOf) {
    if (!plants.length) return; const p = this.rise.geometry.attributes.position, c = this.rise.geometry.attributes.tint;
    for (let i = 0; i < p.count; i++) { const q = plants[i % plants.length], k = colorOf(q); p.setXYZ(i, q.p.x + rand(-.2, .2), q.p.y + rand(.1, .9) * q.size, q.p.z + rand(-.2, .2)); c.setXYZ(i, k.r, k.g, k.b); } p.needsUpdate = c.needsUpdate = true;
  }
  set(rise, burst) { this.u.t.value = rise; this.u.b.value = burst; this.rise.visible = rise >= 0 && rise < 8; this.burst.visible = burst >= 0 && burst < 16; this.sky.visible = this.u.aurora.value > .01; }
}
