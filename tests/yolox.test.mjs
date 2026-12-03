import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeHands,fitInput,toTensor} from '../public/yolox-math.mjs';
import {HandTracker} from '../src/core/handTracker.js';
const W=64,H=32,rows=(8*4+4*2+2*1);
test('YOLOX output decodes hands only, undoing strides and letterboxing',()=>{
  const d=new Float32Array(rows*8),fit=fitInput(100,100,W,H);assert.deepEqual(fit,{x:16,y:0,w:32,h:32});
  const row=1*8+4;d.set([.5,.5,Math.log(1),Math.log(.5),.9,0,0,.8],row*8);      // hand, stride 8, cell (4,1)
  d.set([.5,.5,0,0,.9,.9,0,0],(2*8+3)*8);                                          // body: ignored
  d.set([.5,.5,0,0,.9,0,0,.9],0);                                                  // hand in the padding: ignored
  const [p,...rest]=decodeHands(d,W,H,fit,.25);assert.equal(rest.length,0);
  assert(Math.abs(p.x-(36-16)/32)<1e-6);assert(Math.abs(p.y-12/32)<1e-6);assert(Math.abs(p.w-.25)<1e-6);assert(Math.abs(p.h-.125)<1e-6);assert(Math.abs(p.confidence-.72)<1e-6);
  assert.throws(()=>decodeHands(new Float32Array(8),W,H,fit));
});
test('model input is planar BGR',()=>assert.deepEqual([...toTensor(new Uint8ClampedArray([1,2,3,255,4,5,6,255]),new Float32Array(6))],[3,6,2,5,1,4]));
test('YOLOX failure falls back to the palm detector, then to compatibility mode',()=>{const t=new HandTracker();let next;t.init=async p=>{next=p;};t.worker={};t.recover('x');assert.equal(next,'palm');t.preference='palm';t.recover('x');assert.equal(next,'cpu');});
