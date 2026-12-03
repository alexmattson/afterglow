import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coverage,COVER_W,COVER_H} from '../src/experiences/livingPaintSim.js';
test('only the part of the page a child can reach counts as painted',()=>{const p=new Uint8Array(COVER_W*COVER_H*4),rows=Math.floor(COVER_H*2/3);assert.equal(coverage(p,1/3),0);for(let y=0;y<rows;y++)for(let x=0;x<COVER_W;x++)p[(y*COVER_W+x)*4]=255;assert.equal(coverage(p,1/3),1);p.fill(0);for(let y=rows;y<COVER_H;y++)for(let x=0;x<COVER_W;x++)p[(y*COVER_W+x)*4]=255;assert.equal(coverage(p,1/3),0);});
test('every page has its ink, colour and depth picture',()=>{for(const i of[1,2,3])for(const k of['ink','color','depth'])assert(readFileSync(new URL(`../public/art/paint${i}-${k}.webp`,import.meta.url)).length>5000);});
