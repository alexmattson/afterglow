// Runs calibration and play in headless Chrome with a fake projector and camera.
// Set APP to test a frozen build while others edit:
//   NODE_ENV=development npx vite build --outDir <folder> && npx vite preview --outDir <folder> --port 5299
//   APP=http://localhost:5299/ node tests/harness/tracking.mjs ...
// Usage: node tests/harness/tracking.mjs <output folder> "Deep Glow,Moon Garden"
import {createRequire} from 'node:module';import fs from 'node:fs';
const require=createRequire(process.env.HOME+'/.claude/skills/gstack/node_modules/');const {chromium}=await import('playwright-core').catch(()=>require('playwright-core'));
const S=process.argv[2],only=process.argv[3]?.split(',')||['Neon Pong','Bubble Reef','Memory Match','Paper Fish'];
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-webgpu','--use-angle=metal','--enable-gpu','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1920,height:1080}});const logs=[];p.on('console',m=>{if(['error','warning'].includes(m.type()))logs.push(m.text().slice(0,200));});p.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
try{
const here=new URL('./',import.meta.url);await p.route('**/_sim.jpg',r=>r.fulfill({path:new URL('person.jpg',here).pathname,contentType:'image/jpeg'}));await p.route('**/_sim.js',r=>r.fulfill({path:new URL('fake-camera.js',here).pathname,contentType:'text/javascript'}));
await p.goto(process.env.APP||'http://localhost:5173/');await p.waitForTimeout(1000);
await p.evaluate(()=>new Promise((r,j)=>{const s=document.createElement('script');s.src='/_sim.js';s.onload=r;s.onerror=j;document.head.append(s);}));
console.log('raf/s',await p.evaluate(()=>new Promise(r=>{let n=0;const t=performance.now(),f=()=>{n++;performance.now()-t<1000?requestAnimationFrame(f):r(n)};requestAnimationFrame(f)})),'isolated',await p.evaluate(()=>crossOriginIsolated));
await p.click('#splash-grant');await p.click('#auto');
await p.waitForSelector('#confirm:not([disabled])',{timeout:30000});await p.screenshot({path:S+'/s1.png'});
await p.click('#confirm');await p.click('#learn');await p.waitForSelector('#test',{timeout:60000});
console.log((await p.innerText('.wizard-panel')).match(/Auto[\s\S]{0,120}/)?.[0].replace(/\s+/g,' '));
await p.evaluate(()=>{window.__person=true});await p.click('#test');await p.waitForTimeout(14000);await p.waitForSelector('#play',{timeout:20000});
console.log((await p.innerText('.wizard-metrics')).replace(/\s+/g,' '));await p.click('#play');await p.waitForTimeout(1500);
for(const game of only){for(const person of [true,false]){
  await p.evaluate(v=>{window.__person=v;window.__clip=null},person);
  await p.evaluate(g=>document.querySelector(`[aria-label="Play ${g}"]`).click(),game);await p.waitForTimeout(1500);
  const t0=await p.evaluate(()=>performance.now());await p.keyboard.press('r');await p.waitForTimeout(10000);if(person)await p.screenshot({path:S+`/g-${game.replace(/ /g,'')}.png`});await p.keyboard.press('r');
  await p.waitForFunction(()=>window.__clip,null,{timeout:20000});
  const gfps=await p.evaluate(()=>new Promise(r=>{let n=0;const t=performance.now(),f=()=>{n++;performance.now()-t<1500?requestAnimationFrame(f):r(Math.round(n/1.5))};requestAnimationFrame(f)}));const r=await p.evaluate(async()=>{const c=JSON.parse(await window.__clip.text());return{c:{...c,results:c.results.map(({image,...q})=>({...q,image:!!image}))},truth:window.__truth}});
  if(person&&game===only[0])fs.writeFileSync(S+'/clip.json',await p.evaluate(()=>window.__clip.text()));
  let tot=0,raw=0,kept=0,tr=0,fr=0,fk=0,ft=new Set();const near=(a,x,y)=>a.some(q=>Math.hypot(q[0]-x,(q[1]-y)*9/16)<.03);
  for(const q of r.c.results){const t=t0+q.t,tt=r.truth.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a),T=tt.slice(1),pts=q.tracks.map(k=>[k[1],k[2]]);
    for(const [x,y] of T){tot++;raw+=near(q.raw,x,y);kept+=near(q.kept,x,y);tr+=near(pts,x,y);}
    if(!person){fr+=q.raw.length;fk+=q.kept.length;q.tracks.forEach(k=>ft.add(k[0]));}}
  console.log(gfps+'fps',game.padEnd(13),person?'person':'empty ',`${(r.c.results.length/10).toFixed(1)} Hz`,`inference ${r.c.results.map(q=>q.ms).sort((a,b)=>a-b)[r.c.results.length>>1]}ms`,person?`raw ${raw}/${tot} kept ${kept}/${tot} tracks ${tr}/${tot}`:`raw false ${fr} after filter ${fk} false tracks ${ft.size}`,'stills',r.c.results.filter(q=>q.image).length);
  await p.keyboard.press('h');await p.waitForTimeout(500);
}}
}catch(e){console.log('FAILED',e.message.slice(0,500));await p.screenshot({path:S+'/fail.png'});console.log(await p.evaluate(()=>document.querySelector('#wizard-error')?.textContent));}
console.log([...new Set(logs)].slice(0,10));await b.close();
