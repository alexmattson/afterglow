import test from 'node:test';
import assert from 'node:assert/strict';
import { ProjectionCalibrator } from '../src/core/projectionCalibrator.js';
import { validCorners, inQuad, buildLookup } from '../src/core/projectionMath.mjs';
import { MotionEngine } from '../src/motion/motionEngine.js';
const quad=[[.18,.15],[.85,.23],[.76,.89],[.12,.76]];
function calibration(corners=quad){const c=new ProjectionCalibrator(); corners.forEach((p,i)=>c.setCorner(i,...p));return c;}
test('actual homography maps each skewed corner to the game rectangle',()=>{
  const c=calibration(); const expected=[[0,0],[1,0],[1,1],[0,1]];
  quad.forEach(([x,y],i)=>{const p=c.map(x,y);assert(Math.abs(p.x-expected[i][0])<1e-8);assert(Math.abs(p.y-expected[i][1])<1e-8);});
  assert(validCorners(quad));assert(!validCorners([quad[0],quad[2],quad[1],quad[3]]));
  assert(!validCorners([[0,0],[.001,0],[.001,.001],[0,.001]]));
});
test('pixel lookup excludes every outside pixel, and mapped cells agree with homography',()=>{
  const c=calibration(),lookup=buildLookup(128,96,16,12,quad,(x,y)=>c.map(x,y));
  let count=0;
  for(let y=0;y<96;y++) for(let x=0;x<128;x++){
    const i=y*128+x, nx=(x+.5)/128,ny=(y+.5)/96;
    if(!inQuad(nx,ny,quad)){assert.equal(lookup.cell[i],-1);continue;}
    count++;const p=c.map(nx,ny);assert(Math.abs(lookup.px[i]-p.x)<1e-6);assert(Math.abs(lookup.py[i]-p.y)<1e-6);
    assert.equal(lookup.cell[i],Math.min(11,Math.floor(p.y*12))*16+Math.min(15,Math.floor(p.x*16)));
  }
  assert.equal(count,lookup.area); assert.equal(lookup.counts.reduce((a,b)=>a+b,0),count);
});
test('new sessions discard geometry and active sessions cannot be edited via legacy sliders',()=>{
  globalThis.localStorage={getItem:()=>JSON.stringify(quad),setItem:()=>{throw Error('must not save');}};
  const c=calibration();c.sessionLocked=true;c.setCorner(0,0,0);c.reset();assert.deepEqual(c.src,quad);
  assert(new ProjectionCalibrator().isIdentity());delete globalThis.localStorage;
});
import BalloonPop from '../src/games/balloonPop.js';
function harness(t){
  let now=1000;
  const originalPerformance=globalThis.performance;
  globalThis.performance={now:()=>now};
  globalThis.localStorage={getItem:()=>null,removeItem(){},setItem(){}};
  const pixels=new Uint8ClampedArray(128*96*4).fill(60);
  const ctx={save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(){},getImageData(){return{data:pixels.slice()};},putImageData(){}};
  globalThis.document={createElement(tag){return tag==='video'?{style:{},setAttribute(){},readyState:2,currentTime:0}:{getContext:()=>ctx};},body:{appendChild(){}}};
  const engine=new MotionEngine();engine._ready=true;
  const c=engine.calibrator;quad.forEach((p,i)=>c.setCorner(i,...p));
  const frame=(ms=34)=>{now+=ms;engine.video.currentTime+=ms/1000;engine._sample();};
  const color=(x0,y0,x1,y1,r,g,b)=>{for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*128+x)*4;pixels[i]=r;pixels[i+1]=g;pixels[i+2]=b;}};
  t.after(()=>{globalThis.performance=originalPerformance;delete globalThis.document;delete globalThis.localStorage;});
  return {engine,c,frame,color,pixels};
}
test('fast tracking gates calibration, excludes outside motion and uses real mapped small-blob hits',t=>{
  const {engine,c,frame,color}=harness(t);
  engine.projectorInput.segmenter={segmentForVideo(){throw Error('Fast mode must not run AI');}};
  frame();assert.equal(engine.signal.level,0);
  engine.projectorInput.configure(c,'fast');frame();assert.equal(engine.signal.level,0);
  color(0,0,12,12,230,230,230);frame();assert.equal(engine.signal.level,0);
  color(54,41,59,46,160,10,10);frame();
  assert(engine.signal.level>0);const p=engine.signal.points.find(p=>p.alive);assert(p);assert(p.intensity>.16);
  const mapped=c.map(56.5/128,43.5/96);assert(Math.abs(p.x-mapped.x)<1e-6);assert(Math.abs(p.y-mapped.y)<1e-6);
  assert(engine.getMotionAt(p.x,p.y,.12)>0);
  // Actual game implementation, not a mock hit test.
  const game=new BalloonPop({ctx:{},motion:engine,particles:{burst(){},update(){}},audio:{pop(){}},hud:{setScore(){}},viewport:{w:1000,h:600}});
  game.init();game.balloons=[{...game._makeBalloon(),x:p.x*1000,y:p.y*600,size:65}];game.update(.016);assert.equal(game.score,10);assert.equal(game.balloons[0].popping,1);
  for(let i=0;i<6;i++)frame();assert.equal(engine.signal.level,0);assert(!engine.signal.points.some(p=>p.alive));
});
test('fast tracking ignores large lighting changes and resets baseline at gameplay transition',t=>{
  const {engine,c,frame,pixels,color}=harness(t);engine.projectorInput.configure(c,'fast');frame();pixels.fill(210);frame();assert.equal(engine.signal.level,0);
  color(55,42,65,52,10,10,10);frame();assert(engine.signal.level>0);engine.projectorInput.clearHistory();pixels.fill(80);frame();assert.equal(engine.signal.level,0);
});
test('optional AI uses confidence masks, filters background changes and limits inference frequency',t=>{
  const {engine,c,frame,pixels}=harness(t);const people=new Float32Array(128*96);let calls=0;
  engine.projectorInput.segmenter={segmentForVideo(_c,_t,cb){calls++;cb({confidenceMasks:[null,{width:128,height:96,getAsFloat32Array:()=>people}]});}};
  engine.projectorInput.configure(c,'motion');frame();pixels.fill(220);frame();assert.equal(engine.signal.level,0);assert.equal(calls,1);
  for(let y=40;y<50;y++)for(let x=53;x<63;x++)people[y*128+x]=.8;
  frame(180);assert(engine.signal.points.some(p=>p.alive));assert.equal(calls,2);
  frame(180);assert.equal(engine.signal.level,0);
  engine.projectorInput.configure(c,'presence');frame();assert(engine.signal.level>0);
  people.fill(0);frame(180);assert.equal(engine.signal.level,0);
});

function hand(x,y){return Array.from({length:21},()=>({x,y,z:0}));}
test('hand palm centroids map directly to game hits, ignore outside centers, and pop actual balloon',t=>{
  const {engine,c,frame,pixels}=harness(t);const tracker=engine.projectorInput.hands;tracker.ready=true;tracker.submit=()=>{};
  engine.projectorInput.configure(c,'hands');frame();assert.equal(engine.signal.level,0);
  const inside=hand(.5,.5), outside=hand(.04,.04);tracker.accept([inside,outside],4);frame();assert(!engine.signal.points.some(p=>p.alive),'one detection is not yet a hand');tracker.accept([inside,outside],4);frame();
  const live=engine.signal.points.filter(p=>p.alive);assert.equal(live.length,1);const p=live[0],mapped=c.map(.5,.5);
  assert(Math.abs(p.x-mapped.x)<1e-8);assert(Math.abs(p.y-mapped.y)<1e-8);assert.equal(p.intensity,1);assert(engine.getMotionAt(p.x,p.y,.12)>.1);
  const game=new BalloonPop({ctx:{},motion:engine,particles:{burst(){},update(){}},audio:{pop(){}},hud:{setScore(){}},viewport:{w:1000,h:600}});
  game.init();game.balloons=[{...game._makeBalloon(),x:p.x*1000,y:p.y*600,size:65}];game.update(.016);assert.equal(game.score,10);
  pixels.fill(240);tracker.accept([],4);frame();assert(engine.signal.level>0,'one miss is bridged');for(let i=0;i<8;i++){tracker.accept([],4);frame();}assert.equal(engine.signal.level,0);assert(!engine.signal.points.some(p=>p.alive));
});
test('two hands keep independent IDs when order changes and expire when inference stalls',t=>{
  const {engine,c,frame}=harness(t);const tracker=engine.projectorInput.hands;tracker.ready=true;tracker.submit=()=>{};engine.projectorInput.configure(c,'hands');
  const live=()=>engine.signal.points.filter(p=>p.alive).map(p=>[p.id,p.rawX]);for(let i=0;i<2;i++){tracker.accept([hand(.35,.4),hand(.65,.6)],4);frame();}const ids=live();assert.equal(ids.length,2);
  tracker.accept([hand(.65,.6),hand(.35,.4)],4);frame();assert.deepEqual(live(),ids);
  frame(550);assert(!engine.signal.points.some(p=>p.alive));assert.equal(engine.signal.level,0);assert(engine.grid.every(v=>v===0));
  for(let i=0;i<2;i++){tracker.accept([hand(.5,.5)],4);frame();}assert(engine.signal.level>0);engine.projectorInput.clearHistory();frame();assert.equal(engine.signal.level,0);
});

import {handCrop, restoreLandmarks, HandTracker} from '../src/core/handTracker.js';
test('cropped camera hand landmarks are restored before projection mapping',()=>{
  const crop=handCrop([[.35,.3],[.65,.3],[.65,.7],[.35,.7]],1280,720);
  assert(crop.w<1&&crop.h<1);const original={x:.53,y:.61,z:0};
  const restored=restoreLandmarks([[{x:(original.x-crop.x)/crop.w,y:(original.y-crop.y)/crop.h,z:0}]],crop)[0][0];
  assert(Math.abs(restored.x-original.x)<1e-9);assert(Math.abs(restored.y-original.y)<1e-9);
});
test('frame-time GPU and worker failures initiate compatible recovery',()=>{
  const tracker=new HandTracker();let next;tracker.init=async p=>{next=p;};tracker.backend='Direct / GPU';tracker.ready=true;tracker.recover('GPU error');assert.equal(next,'cpu');assert.equal(tracker.ready,false);tracker.worker={};tracker.preference='worker';tracker.recover('worker error');assert.equal(next,'gpu');tracker.preference='palm';tracker.recover('palm worker error');assert.equal(next,'cpu');tracker.worker=null;tracker.backend='Direct / CPU';tracker.recover('CPU error');assert.equal(tracker.error,'CPU error');
});
test('inference consumes a visible video crop and produces full-frame coordinates',t=>{
  const {engine}=harness(t);const tracker=engine.projectorInput.hands;tracker.ready=true;tracker.backend='Direct / CPU';tracker.crop=quad;let used;
  tracker.detector={detectForVideo(canvas){used=canvas;return{landmarks:[hand(.5,.5)]};}};
  const video={readyState:2,videoWidth:1280,videoHeight:720,currentTime:1};tracker.submit(video);assert.equal(tracker.frames,1);assert(used);assert.equal(tracker.current().length,1);assert(tracker.current()[0][8].x>.3);
});

import {ANCHORS,decodePalms,letterbox,searchTiles,mergePalms,restoreRegions} from '../public/palm-math.mjs';
test('palm detector decodes synthetic SSD outputs with correct letterbox and tile coordinates',()=>{
  assert.equal(ANCHORS.length,2016);assert.deepEqual(ANCHORS[1152],[.5/12,.5/12]);
  const boxes=new Float32Array(2016*18),scores=new Float32Array(2016).fill(-100);
  const i=500,[ax,ay]=ANCHORS[i],fit=letterbox(600,300),tile={x:.4,y:.4,w:.6,h:.6};
  boxes.set([fit.x+fit.w*.25-ax*192,fit.y+fit.h*.75-ay*192,fit.w*.10,fit.h*.20],i*18);scores[i]=4;
  const [p]=decodePalms(boxes,scores,fit,tile);assert(Math.abs(p.x-.55)<1e-6);assert(Math.abs(p.y-.85)<1e-6);assert(Math.abs(p.w-.06)<1e-6);assert(Math.abs(p.h-.12)<1e-6);
  assert.equal(decodePalms(boxes,scores,fit,tile,.99).length,0);
  assert.throws(()=>decodePalms(new Float32Array(1),scores,fit,tile));
});
test('overlap scan covers entire crop and deduplicates repeated detections without two-hand cap',()=>{
  const tiles=searchTiles();assert.equal(tiles.length,4);
  for(let x=0;x<=1;x+=.05)for(let y=0;y<=1;y+=.05)assert(tiles.some(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h));
  const hands=Array.from({length:16},(_,i)=>({x:.1+(i%4)*.22,y:.1+Math.floor(i/4)*.22,w:.06,h:.06,confidence:.9}));
  assert.equal(mergePalms(hands.flatMap(p=>[p,{...p,x:p.x+.002,confidence:.8}])).length,16);
  const [p]=restoreRegions([{x:.5,y:.5,w:.1,h:.2}],{x:.2,y:.1,w:.4,h:.6});assert.equal(p.x,.4);assert.equal(p.y,.4);assert(Math.abs(p.w-.04)<1e-9);assert.equal(p.h,.12);
});
test('six independent palm regions reach the game without requiring any finger landmarks',t=>{
  const {engine,c,frame}=harness(t);const tracker=engine.projectorInput.hands;tracker.ready=true;tracker.submit=()=>{};engine.projectorInput.configure(c,'hands');
  const regions=Array.from({length:6},(_,i)=>({x:.29+(i%3)*.17,y:.36+Math.floor(i/3)*.25,w:.035,h:.05,confidence:.8}));
  for(let i=0;i<2;i++){tracker.accept([...regions,{x:.02,y:.03,w:.03,h:.04,confidence:.99}],12);frame();}const live=engine.signal.points.filter(p=>p.alive);assert.equal(live.length,6);assert.equal(new Set(live.map(p=>p.id)).size,6);assert(live.every(p=>p.intensity===1&&p.radius>=.06));
  const game=new BalloonPop({ctx:{},motion:engine,particles:{burst(){},update(){}},audio:{pop(){}},hud:{setScore(){}},viewport:{w:1000,h:600}});game.init();game.balloons=[{...game._makeBalloon(),x:live[5].x*1000,y:live[5].y*600,size:40}];game.update(.016);assert.equal(game.score,10);
  for(let i=0;i<9;i++){tracker.accept([],10);frame();}assert.equal(engine.signal.points.filter(p=>p.alive).length,0);
});
