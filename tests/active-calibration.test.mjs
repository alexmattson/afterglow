import test from 'node:test';
import assert from 'node:assert/strict';
import {ProjectionCalibrator} from '../src/core/projectionCalibrator.js';
import {MARKERS,MARKER_SIZE,CODES,detectScreenMarkers,cornersFromMarkers,estimateLatency} from '../src/core/activeCalibration.js';
import {ProjectionFeedback} from '../src/core/projectionFeedback.js';
const w=400,h=260;
const quad=[[.18,.12],[.87,.19],[.82,.86],[.09,.75]];
function frames(corners=quad,{contrast=150,missing=-1}={}){
  const cal=new ProjectionCalibrator();corners.forEach((p,i)=>cal.setCorner(i,...p));
  return Array.from({length:6},(_,f)=>{const data=new Uint8ClampedArray(w*h*4),pair=f>>1,polarity=f%2?-1:1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,p=cal.map((x+.5)/w,(y+.5)/h),marker=MARKERS.findIndex(([u,v])=>Math.abs(p.x-u)<MARKER_SIZE/2&&Math.abs(p.y-v)<MARKER_SIZE/2),lit=marker>=0&&marker!==missing&&CODES[marker][pair]===polarity;
      const base=42+(x+y)%37+(f%2?8:0),v=base+(lit?contrast:0);data.set([v,v+3,v-2,255],i*4);
    }return data;
  });
}
test('coded light scan finds skewed physical screen despite textured background and exposure shift',()=>{const got=detectScreenMarkers(frames(),w,h);for(let i=0;i<4;i++)assert(Math.hypot(got.corners[i][0]-quad[i][0],got.corners[i][1]-quad[i][1])<.012,JSON.stringify(got.corners));assert(got.contrast>100);});
test('coded light scan preserves marker identity under horizontal reflection',()=>{const mirrored=quad.map(([x,y])=>[1-x,y]);const got=detectScreenMarkers(frames(mirrored),w,h);for(let i=0;i<4;i++)assert(Math.hypot(got.corners[i][0]-mirrored[i][0],got.corners[i][1]-mirrored[i][1])<.012);});
test('missing or weak markers fail instead of saving an invented outline',()=>{assert.throws(()=>detectScreenMarkers(frames(quad,{missing:2}),w,h),/marker/i);assert.throws(()=>detectScreenMarkers(frames(quad,{contrast:7}),w,h),/contrast/i);});
test('extrapolation rejects screen extending beyond camera frame',()=>{assert.throws(()=>cornersFromMarkers([[.06,.2],[.85,.2],[.85,.8],[.06,.8]]),/outside/);});
test('latency estimator accepts rising and falling transitions and rejects low contrast',()=>{assert.equal(estimateLatency([{ms:50,value:40},{ms:100,value:50},{ms:150,value:115},{ms:200,value:180}],40,180),150);assert.equal(estimateLatency([{ms:70,value:190},{ms:140,value:100},{ms:210,value:40}],190,40),140);assert.equal(estimateLatency([{ms:100,value:45}],40,45),null);});
test('measured lag ranks rendered references near the matching camera time',()=>{const f=new ProjectionFeedback();f.model={w:2,h:2};f.latencyMs=240;f.captureCamera=()=>({w:2,h:2,data:new Uint8ClampedArray(16)});for(let t=500;t<=1000;t+=50)f.push(new Uint8ClampedArray(16),2,2,t);assert.equal(f.snapshot({},1000).refs[0].t,750);});
