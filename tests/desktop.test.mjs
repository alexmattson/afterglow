import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {resolve,serve} from '../desktop/serve.js';
const base=mkdtempSync(path.join(tmpdir(),'afterglow-')),root=path.join(base,'web');mkdirSync(path.join(root,'ort'),{recursive:true});writeFileSync(path.join(root,'index.html'),'<h1>hi</h1>');writeFileSync(path.join(root,'ort/a.wasm'),'x');writeFileSync(path.join(base,'secret.txt'),'no');mkdirSync(path.join(base,'web-other'));writeFileSync(path.join(base,'web-other/a.txt'),'no');
test('desktop app serves its own files with the headers hand tracking needs',async()=>{const r=await serve(root,'app://afterglow/');assert.equal(await r.text(),'<h1>hi</h1>');assert.equal(r.headers.get('cross-origin-opener-policy'),'same-origin');assert.equal((await serve(root,'app://afterglow/ort/a.wasm')).headers.get('content-type'),'application/wasm');});
test('desktop app never serves anything outside its folder',async()=>{for(const u of['app://afterglow/../secret.txt','app://afterglow/%2e%2e%2fsecret.txt','app://afterglow/..%2fsecret.txt','app://afterglow/..%2fweb-other%2fa.txt','app://afterglow/missing.js','app://afterglow/%E0%A4%A'])assert.equal((await serve(root,u)).status,404,u);assert.equal(resolve(root,'nonsense'),null);});
