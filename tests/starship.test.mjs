import test from 'node:test';
import assert from 'node:assert/strict';
import {REACH} from '../src/core/reach.js';
import {Voyage,GLOBE,LEVERS,PADS,LEAK_SPOTS,CABLES,ACTS,PANEL,cablePoint,capacity,padsNeeded,leversNeeded} from '../src/experiences/starshipVoyage.js';

const A=16/9,DT=1/30,seeded=(s=7)=>()=>(s=(s*16807)%2147483647)/2147483647;
// A crew that walks between jobs at a child's speed and sees a new problem late.
export class Crew{
  constructor(n,speed=.8){this.speed=speed;this.hands=Array.from({length:n},(_,i)=>({id:i+1,x:.2+.6*(i+.5)/n,y:.6,i}));}
  goal(v,h,jobs){
    const t=v.time,at=(x,y)=>({x,y}),n=this.hands.length;
    if(v.phase==='wake'){const r=Math.floor(t*.35+h.i)%4;return at(.5+.48*Math.sin(t*.9+h.i*6.3/n),.42+r*.16);}
    if(['launch','relaunch','hollow'].includes(v.phase)&&h.i<leversNeeded(v.crew)){const l=v.levers[h.i],g=LEVERS[h.i],y=g.bottom+(g.top-g.bottom)*l.level;return l.grip>=1?at(g.x,g.top):at(g.x,y);}
    if(v.phase==='dark')return at(GLOBE.x+.06*Math.cos(h.i*2),GLOBE.y+.08*Math.sin(h.i*2));
    if(v.phase==='stranded')return v.clear>.7?at(GLOBE.x+(h.i-.5)*.03,GLOBE.y):at(.5+.45*Math.sin(t*1.1+h.i*6.3/n),.36+.24*((t*.13+h.i*.37)%1));
    if(v.phase==='lift')return v.sun.held>=1?at(v.sun.x,.4):at(v.sun.x,v.sun.y);
    const p=jobs[h.i%Math.max(1,jobs.length)];
    if(p&&(h.i<jobs.length*2||p.kind==='shield')){if(p.kind==='shield'){const open=p.pads.filter(q=>q.fill<.97);const q=open[h.i%Math.max(1,open.length)]||p.pads[0];return PADS[q.i];}if(p.kind==='engine')return v.levers[p.side].grip>=1?at(LEVERS[p.side].x,LEVERS[p.side].top):p;if(p.kind==='cable'){const q=cablePoint(p.path,p.fix+.05);return at(...q);}return p;}
    if(v.phase==='comet')return at(.5+.42*Math.sin(t*1.2+h.i*6.3/n),.36+.22*((t*.17+h.i*.37)%1));
    const g=v.gates[0];return at(.5+(g?g.x/2.7:0),.68);
  }
  move(v,dt){let jobs=v.problems.filter(p=>p.age>1.2);if(jobs.some(p=>p.kind==='shield'))jobs=jobs.filter(p=>p.kind==='shield');for(const h of this.hands){const g=this.goal(v,h,jobs),dx=(g.x-h.x)*A,dy=g.y-h.y,d=Math.hypot(dx,dy),k=d?Math.min(1,this.speed*dt/d):0;h.x+=dx/A*k;h.y+=dy*k;}return this.hands;}
}
function sail(n,{seed=7,limit=900,speed,until=v=>v.phase==='rest',absent}={}){
  const v=new Voyage({aspect:A,random:seeded(seed)}),crew=new Crew(n,speed),log=[],events=[];let peak=0,low=1;
  while(v.time<limit&&!until(v)){const hands=absent?.(v)?[]:crew.move(v,DT).map(h=>({id:h.id,x:h.x,y:h.y}));for(const e of v.update(DT,hands)){events.push(e);if(e.type==='phase')log.push(e.phase);}peak=Math.max(peak,v.problems.length);low=Math.min(low,v.hull);}
  return{v,log,events,peak,low};
}
test('every station sits below the reach line and on screen',()=>{
  const ok=(x,y,r,n)=>{assert(y-r*.5>=REACH,`${n} reaches ${y-r*.5}`);assert(y+r*.5<=1,n);assert(x>=.08&&x<=.92,n);};
  ok(GLOBE.x,GLOBE.y,GLOBE.r,'globe');for(const p of PADS)ok(p.x,p.y,.1,'pad');for(const p of LEAK_SPOTS)ok(p.x,p.y,.1,'leak');
  for(const l of LEVERS){ok(l.x,l.top,.1,'lever up');ok(l.x,l.bottom,.1,'lever down');}
  for(const c of CABLES)for(let t=0;t<=1;t+=.02)ok(...cablePoint(c,t),.1,'cable');
});
test('stations of one kind stand far enough apart to need different hands',()=>{const d=(a,b)=>Math.hypot((a.x-b.x)*A,a.y-b.y);for(const list of [PADS,LEVERS.map(l=>({x:l.x,y:l.top})),LEAK_SPOTS])list.forEach((a,i)=>list.slice(i+1).forEach(b=>assert(d(a,b)>.18)));});
test('difficulty follows the number of hands',()=>{assert.deepEqual([1,2,4,6,9,20].map(capacity),[1,2,3,4,5,5]);assert.deepEqual([1,2,4].map(padsNeeded),[2,3,4]);assert.deepEqual([1,2,5].map(leversNeeded),[1,2,2]);});
const STORY=['wake','open','launch','liftoff','belt','comet','storm','hollow','dark','surge','arrive','lift','dawn','rest'];
for(const n of [1,2,5,10])test(`the whole story plays for ${n} hand${n>1?'s':''} in four to seven minutes`,()=>{
  for(const seed of [3,11,29]){const r=sail(n,{seed});assert.equal(r.v.phase,'rest',`stuck in ${r.v.phase}`);const main=r.log.filter(p=>!['fall','stranded','relaunch'].includes(p));assert.deepEqual([...new Set(main)].slice(-STORY.length+1),STORY.slice(1));assert(r.v.time>200&&r.v.time<430,`${r.v.time}s`);assert(r.peak<=capacity(n),`${r.peak} problems for ${n}`);if(n>=5)assert(r.peak>=3,`only ${r.peak} problems`);assert(r.low<.995,'never in danger');assert.equal(r.v.crashes,0);}
});
test('slow, small children finish too, however many there are',()=>{for(const n of [1,3,5,12])for(const seed of [5,17]){const r=sail(n,{seed,speed:.3});assert.equal(r.v.phase,'rest',`${n} slow hands stuck in ${r.v.phase}`);assert(r.v.time<480,`${r.v.time}s`);}});
test('hands that only wander still get through every waiting scene',()=>{
  const ways={lower:t=>[.5+.2*Math.sin(t*1.3),.72+.07*Math.sin(t*2.1)],wide:t=>[.5+.4*Math.sin(t*.7),.62+.2*Math.sin(t*1.1)],still:()=>[.4,.8],corner:()=>[.04,.95],high:t=>[.5+.3*Math.sin(t),.2]},limits={wake:15,launch:20,relaunch:20,stranded:35,dark:30,lift:32};
  for(const [way,at] of Object.entries(ways))for(const [phase,limit] of Object.entries(limits))for(const n of [1,4]){const v=new Voyage({aspect:A,random:seeded()});v.enter(phase);let t=0;while(v.phase===phase&&t<99){v.update(DT,Array.from({length:n},(_,i)=>{const [x,y]=at(t+i*.3);return{id:i,x,y};}));t+=DT;}assert(t<limit,`${n} ${way} in ${phase}: ${t.toFixed(0)}s`);}
});
test('an empty wall never moves the story on',()=>{for(const p of ['wake','launch','lift']){const v=new Voyage({aspect:A,random:seeded()});v.enter(p);for(let i=0;i<60/DT;i++)v.update(DT,[]);assert.equal(v.phase,p);}});
test('an ignored ship crashes, waits, is dug out and still gets home',()=>{
  const r=sail(2,{absent:v=>v.phase==='belt'&&!v.crashes});assert(r.log.includes('fall')&&r.log.includes('stranded')&&r.log.includes('relaunch'));assert.equal(r.v.phase,'rest');assert(r.log.indexOf('dawn')>r.log.indexOf('relaunch'));assert.equal(r.log.filter(p=>p==='belt').length,1,'the story moves on');
  const at=r.log.indexOf('fall');assert.equal(r.log[at+3],'liftoff');assert.equal(r.log[at+4],'comet');
});
test('neglect takes the ship down within about a minute, but only twice',()=>{
  const v=new Voyage({aspect:A,random:seeded()});v.enter('belt');let t=0;while(v.phase==='belt'&&t<90){v.update(DT,[{id:1,x:.95,y:.95}]);t+=DT;}assert.equal(v.phase,'fall',`hull ${v.hull}`);assert(t>25&&t<64,`${t}s`);
  v.crashes=2;v.enter('storm');for(let i=0;i<60/DT;i++)v.update(DT,[{id:1,x:.95,y:.95}]);assert.equal(v.crashes,2);assert(v.hull>0);
});
test('passing over a station does not operate it',()=>{
  const pass=(v,x,y)=>{for(let s=-.5;s<=.5;s+=.05)v.update(1/20,[{id:1,x:x+s,y}]);};
  let v=new Voyage({aspect:A,random:seeded()});v.enter('belt');const leak=v.spawn('leak',LEAK_SPOTS[3]);v.cool=99;pass(v,leak.x,leak.y);assert(leak.fix<.2,`leak ${leak.fix}`);
  v=new Voyage({aspect:A,random:seeded()});v.enter('launch');v.levers[0].level=0;pass(v,LEVERS[0].x,LEVERS[0].bottom);assert.equal(v.phase,'launch');assert(v.levers[0].level<.3);
  v=new Voyage({aspect:A,random:seeded()});v.enter('lift');pass(v,GLOBE.x,GLOBE.y);assert.equal(v.sun.held<1,true);assert.equal(v.phase,'lift');
});
test('a spark only travels with a hand that follows it',()=>{const v=new Voyage({aspect:A,random:seeded()});v.enter('comet');const p=v.spawn('cable');v.cool=99;for(let i=0;i<90;i++)v.update(DT,[{id:1,x:p.path[0][0],y:p.path[0][1]}]);assert(p.fix<.5&&!p.done,`${p.fix}`);for(let i=0;i<300&&!p.done;i++){const[x,y]=cablePoint(p.path,p.fix+.05);v.update(DT,[{id:1,x,y}]);}assert(p.done);});
test('a lever that slips has to be pushed up and held',()=>{const v=new Voyage({aspect:A,random:seeded()});v.enter('belt');const p=v.spawn('engine'),g=LEVERS[p.side];v.cool=99;for(let i=0;i<40;i++)v.update(DT,[]);assert(v.levers[p.side].level<.05);assert(v.thrust<1);let y=g.bottom;for(let i=0;i<200&&!p.done;i++){y=Math.max(g.top,y-DT*.3);v.update(DT,[{id:1,x:g.x,y}]);}assert(p.done);assert(v.levers[p.side].locked);});
test('a busy crew must fill the shield pads together',()=>{const run=hands=>{const v=new Voyage({aspect:A,random:seeded()});v.crewF=v.crew=4;v.enter('storm');const p=v.spawn('shield');v.cool=99;for(let i=0;i<400&&!p.done;i++){v.crewF=4;v.update(DT,hands(i));}return p;};
  assert.equal(p4(run(()=>PADS.map((p,i)=>({id:i,x:p.x,y:p.y})))),true);assert.equal(p4(run(i=>[{id:0,...PADS[Math.floor(i/50)%4]}])),false);function p4(p){return p.done&&!p.failed;}});
test('leaning together steers through the gap; a still ship is struck',()=>{const run=follow=>{const v=new Voyage({aspect:A,random:seeded(5)}),out=[];v.enter('belt');v.gateT=0;v.cool=999;for(let i=0;i<11/DT;i++){const g=v.gates[0];out.push(...v.update(DT,[{id:1,x:follow&&g?.5+g.x/2.7:.5-(g?.x||0)/2.7,y:.7}]).map(e=>e.type));}return out;};assert(run(true).includes('through'));assert(run(false).includes('impact'));});
test('frost closes over an untended window and hands wipe it away',()=>{const v=new Voyage({aspect:A,random:seeded()});v.enter('comet');v.cool=999;for(let i=0;i<30/DT;i++)v.update(DT,[]);const cold=v.coverage;assert(cold>.5,`${cold}`);const c=new Crew(2);for(let i=0;i<14/DT;i++)v.update(DT,c.hands.map((h,k)=>({id:k,x:.5+.45*Math.sin(i*DT*1.6+k*3),y:.36+.24*((i*DT*.2+k*.5)%1)})));assert(v.coverage<cold-.2,`${cold} to ${v.coverage}`);});
test('in the dark the sun needs the crew, and an abandoned ship goes back to sleep',()=>{const v=new Voyage({aspect:A,random:seeded()});v.enter('dark');for(let i=0;i<10/DT;i++)v.update(DT,[]);assert.equal(v.give,0);for(let i=0;i<12/DT&&v.phase==='dark';i++)v.update(DT,[{id:1,x:.5,y:.72}]);assert.equal(v.phase,'surge');v.enter('stranded');for(let i=0;i<80/DT;i++)v.update(DT,[]);assert.equal(v.phase,'wake');});
test('the sun leaves only when it is lifted',()=>{const v=new Voyage({aspect:A,random:seeded()});v.enter('lift');for(let i=0;i<8/DT;i++)v.update(DT,[{id:1,x:.5,y:.72}]);assert.equal(v.phase,'lift');for(let i=0;i<8/DT&&v.phase==='lift';i++)v.update(DT,[{id:1,x:.5,y:Math.max(.4,.7-i*DT*.15)}]);assert.equal(v.phase,'dawn');assert(v.sun.y>REACH);});
