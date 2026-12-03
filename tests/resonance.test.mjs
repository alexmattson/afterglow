import test from 'node:test';
import assert from 'node:assert/strict';
import {REACH} from '../src/core/reach.js';
import {CHORUS,CRYSTALS,HOLD,LIFT,NEST,ORDER,POOL,Piece,SECTIONS,SONGS,THREADS,barSeconds,bell,bestMelody,crewCap,crewNeed,phrase,quantise,stepSeconds,touching,voicing} from '../src/experiences/resonanceScore.js';

const seeded=(s=7)=>()=>(s=(s*16807)%2147483647)/2147483647,DT=1/30;
// n hands that wander and hit things at a child's pace; in the choir section some of them hold still.
function perform({song=0,n=1,pace=1,seed=3,limit=700,hold=true,until=p=>p.visit>0,present=()=>true}={}){
  const r=seeded(seed),p=new Piece({song,now:0}),events=[],child=[],log=[['egg',0]],next=Array.from({length:n},()=>r()),at=next.map(()=>Math.floor(r()*10));let t=0;
  while(t<limit&&!until(p,t)){t+=DT;const here=present(t)?n:0;for(const e of p.tick(t,here)){events.push({...e,section:p.section});if(e.voice==='section')log.push([e.id,e.at]);}
    for(let h=0;h<here;h++)if(t>next[h]){next[h]=t+(.35+r()*1.2)/pace;at[h]=Math.max(0,Math.min(9,at[h]+Math.floor(r()*5)-2));const k=r(),e=p.strike(t,k<.75?'bell':k<.9?'harp':'pool',k<.75?at[h]:Math.floor(r()*10));if(e)child.push({...e,asked:t,section:p.section,step:e.step,origin:p.origin});}
    p.hold(here&&hold&&p.section==='choir'&&t%8<5?at:[]);}
  return{p,events,child,log,t};
}
test('whatever a child touches sounds on the beat, soon, and never in the past',()=>{
  for(let x=0;x<40;x+=.137)for(const g of [1,2,4]){const q=quantise(x,g);assert.equal(q%g,0);assert(q>=x);assert(q-x<=g+.13);}
  for(const song of [0,1,2]){const {child}=perform({song,n:3,until:(p,t)=>t>90});assert(child.length>100);
    for(const e of child){assert(Number.isInteger(e.step));assert(e.at>=e.asked-1e-6);assert(e.at-e.asked<stepSeconds(SONGS[song])*7,'waits too long');}
    const quick=child.filter(e=>e.at-e.asked<.42).length;assert(quick/child.length>.95,'most answers come within two fifths of a second');}
});
test('two hands a little early and a little late land together',()=>{const p=new Piece({now:0});for(let t=0;t<30;t+=DT)p.tick(t,1);p.section='bloom';const beat=p.timeOf(Math.ceil(p.position(30)/4)*4+4),a=p.strike(beat-.14,'bell',2),b=p.strike(beat-.03,'bell',5);assert.equal(a.at,b.at);});
test('no two crystals can clash, in any chord of any song',()=>{
  for(const s of SONGS)for(const c of [...s.verse,...s.chorus]){const m=CRYSTALS.map((_,i)=>bell(c,i)).sort((a,b)=>a-b);for(let i=1;i<m.length;i++)assert(m[i]-m[i-1]>=2);for(const a of m)for(const b of voicing(c))assert(![1,11].includes(Math.abs(a-b)%12),'half step against the chord');
    assert.deepEqual(new Set(voicing(c).map(v=>v%12)),new Set(c.tones));}
  for(const s of SONGS)s.theme.forEach((bar,k)=>bar.forEach(([at,len,m])=>{assert(at+len<=s.steps);if(len>=3)assert(s.chorus[k].pool.includes(m%12),`${s.name} bar ${k}: ${m}`);}));
});
test('held sounds never grind against each other for longer than a beat',()=>{
  for(const song of [0,1,2]){const {events}=perform({song,n:4}),long=events.filter(e=>['pad','strings','choir','horn','lead','bird','bass'].includes(e.voice)),beat=stepSeconds(SONGS[song])*4.1;
    for(let i=0;i<long.length;i++)for(let j=i+1;j<long.length&&long[j].at<long[i].at+9;j++){const a=long[i],b=long[j],d=Math.abs(a.m-b.m);if(d===1||d===13)assert(Math.min(a.at+a.dur,b.at+b.dur)-Math.max(a.at,b.at)<=beat,`${a.voice} ${a.m} and ${b.voice} ${b.m} in ${a.section}`);}}
});
for(const n of [1,2,5,10])test(`the whole piece plays for ${n} hand${n>1?'s':''} in about three to five minutes and starts again in another key`,()=>{
  for(const song of [0,1,2]){const r=perform({song,n});assert.deepEqual(r.log.slice(0,8).map(l=>l[0]),[...ORDER,'egg']);assert(r.t>165&&r.t<310,`${SONGS[song].name} took ${r.t}`);assert.notEqual(r.p.number,song);assert.equal(r.p.section,'egg');}
});
test('more hands need more music, so a crowd does not race through',()=>{
  assert.equal(crewNeed(20,1),20);assert(crewNeed(20,5)>crewNeed(20,2));assert(crewCap(5)>crewCap(1));
  const fill=n=>perform({n,pace:1.2}).log.find(l=>l[0]==='hush')[1],one=fill(1);for(const n of [3,10])assert(fill(n)>one*.7&&fill(n)<=one*1.1);
});
test('a section changes only on a bar line, after its shortest length, and not while nobody plays',()=>{
  const r=perform({n:2}),s=barSeconds(SONGS[0]);for(const [,at] of r.log)assert(Math.abs(at/s-Math.round(at/s))<1e-6);
  const empty=perform({present:()=>false,until:(p,t)=>t>200});assert.deepEqual(empty.log,[['egg',0]]);
  const left=perform({present:t=>t<40,until:(p,t)=>t>140});assert.equal(left.p.section,'egg');assert.equal(left.p.number,0,'the same song waits for them');
});
test('even one slow child gets to the finale',()=>{const r=perform({pace:.35,hold:false});assert(r.log.some(l=>l[0]==='finale'));assert(r.t<420);});
test('harmony belongs to holding together',()=>{
  const sung=k=>{const p=new Piece({now:0});p.tick(0,k);p.section='choir';p.hold(Array.from({length:k},(_,i)=>i*2));const out=[];for(let t=0;t<12;t+=DT)out.push(...p.tick(t,k));return out.filter(e=>e.voice==='choir');};
  assert(sung(1).length>0);assert.equal(sung(1).filter(e=>e.harmony).length,0);const two=sung(2).filter(e=>e.harmony).length;assert(two>0);assert(sung(3).filter(e=>e.harmony).length>two);assert(sung(4).filter(e=>e.harmony).length>sung(3).filter(e=>e.harmony).length);
  const p=new Piece({now:0});p.tick(0,1);p.hold([1]);p.hold([]);let late=0;for(let t=.1;t<10;t+=DT)late+=p.tick(t,1).filter(e=>e.voice==='choir'&&e.at>.2+1).length;assert.equal(late,0,'letting go stops the voice');
});
test('the finale sings the notes the children played',()=>{
  const tune=[0,4,8,14,16,20,26,32,36,40,48,56].map((s,k)=>({step:s+64,i:[4,5,7,5,4,2,1,4,5,8,7,5][k]})),m=bestMelody(tune,16);assert.deepEqual(m.map(n=>n.i),tune.map(n=>n.i));
  assert(bestMelody([],16).length>=7);assert(bestMelody([{step:3,i:2}],12).length>=6);const crowd=Array.from({length:400},(_,k)=>({step:k%64,i:k*7%10}));for(const b of [0,1,2,3])assert(phrase(crowd,0,4,16).filter(n=>n.step>>4===b).length<=5);
  const r=perform({n:2}),f=r.log.find(l=>l[0]==='finale')[1],bar=barSeconds(SONGS[0]),first=r.events.filter(e=>e.voice==='bird'&&e.at>=f-1e-6&&e.at<f+4*bar);assert(first.length>=7);assert.deepEqual(first.map(e=>e.i),r.events.filter(e=>e.voice==='box'&&e.section==='hush').slice(0,first.length).map(e=>e.i),'the same tune the cave remembered');
  const tonic=e=>e.at>=f+LIFT*bar-1e-6,before=r.events.find(e=>e.theme&&!tonic(e)&&e.voice==='lead'),after=r.events.find(e=>e.theme&&tonic(e)&&e.voice==='lead');assert(before.at>=f+CHORUS*bar-1e-6);assert.equal(after.m-SONGS[0].theme[8][0][2],2,'the last chorus is a step higher');
});
test('coming back after a pause keeps the place and does not dump a backlog',()=>{const p=new Piece({now:0});for(let t=0;t<20;t+=DT)p.tick(t,1);const step=p.done,out=p.tick(95,1);assert(p.done-step<6);assert(out.every(e=>e.at>=95-.5));});
test('everything to touch is within reach, on screen and apart',()=>{
  for(const c of CRYSTALS){assert(c.top>=REACH);assert(c.base<=1);assert(c.x-c.r>0&&c.x+c.r<1);}for(const t of THREADS){assert(t.top>=REACH);assert(t.end>t.top+.05);}assert(POOL>=REACH&&POOL<.9);assert(NEST.y-NEST.r>=REACH);
  CRYSTALS.forEach((a,i)=>CRYSTALS.slice(i+1).forEach(b=>assert(Math.abs(a.x-b.x)>.06)));assert.equal(HOLD,.8);
});
test('a fast hand cannot jump over a crystal between two camera frames',()=>{const c=CRYSTALS[0],y=(c.top+c.base)/2;assert(touching(c,c.x-.15,y,c.x+.15,y,16/9));assert(!touching(c,c.x-.15,y,c.x-.08,y,16/9));assert(!touching(c,c.x-.15,.2,c.x+.15,.2,16/9));});
test('every section leads to the next and has sane limits',()=>{for(const [id,s] of Object.entries(SECTIONS)){assert(SECTIONS[s.next],id);assert(s.max>=s.min);assert.equal(s.min%s.every,0);}});
