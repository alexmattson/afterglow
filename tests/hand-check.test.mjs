import test from 'node:test';
import assert from 'node:assert/strict';
import {HandCheck,SPOTS} from '../src/core/handCheck.js';
import {REACH} from '../src/core/reach.js';
const run=(k,hands,s,raw=hands.length)=>{const out=[];for(let t=0;t<s;t+=.02){const e=k.update(hands,raw,.02,16/9);if(e)out.push(e);}return out;};
const at=i=>[{x:SPOTS[i][0],y:SPOTS[i][1]}];
test('holding each spot validates it, moves the circle on, then finishes',()=>{const k=new HandCheck();assert.deepEqual(run(k,at(0),.9),['hit']);assert.equal(k.done,1);run(k,[],.8);assert.deepEqual(k.target(),SPOTS[1]);assert.deepEqual(run(k,at(1),.9),['hit']);assert.deepEqual(run(k,at(2),1.5),['complete']);run(k,[],2);assert(k.over&&k.complete);});
test('passing over or no hand never validates, and the message says what is seen',()=>{const k=new HandCheck();run(k,at(0),.3);run(k,[],1);assert.equal(k.done,0);assert.equal(k.fill,0);run(k,[{x:.9,y:.9}],.2);assert.match(k.message()[0],/can see your hand/);run(k,[],1,1);assert.match(k.message()[0],/might/);run(k,[],9);assert.match(k.message()[0],/can’t see/);run(k,[],40);assert(k.over&&!k.complete);});
test('spots are within reach of small children',()=>assert(SPOTS.every(s=>s[1]-.16>=REACH)));
