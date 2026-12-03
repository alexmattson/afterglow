import test from 'node:test';
import assert from 'node:assert/strict';
import {matchPoints,score,falseTracksPerMinute} from '../src/core/clipScore.js';
test('each label matches one detection; leftovers count as false',()=>{const m=matchPoints([[.5,.5],[.2,.2]],[[.501,.5],[.505,.5],[.9,.9]]);assert.deepEqual([m.found,m.missed,m.extra],[1,1,2]);});
test('scores combine frames, and empty frames only add false hits',()=>{const s=score([{labels:[[.5,.5]],points:[[.5,.5]]},{labels:[],points:[[.1,.1]]}]);assert.equal(s.recall,1);assert.equal(s.precision,.5);assert.equal(score([]).recall,null);});
test('false tracks are counted once per identity',()=>assert.equal(falseTracksPerMinute({durationMs:30000,results:[{tracks:[[1,.1,.1]]},{tracks:[[1,.1,.1],[2,.3,.3]]}]}),4));
