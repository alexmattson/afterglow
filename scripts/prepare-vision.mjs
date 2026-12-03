import { cp, mkdir, readdir } from 'node:fs/promises';
const source=new URL('../node_modules/@mediapipe/tasks-vision/wasm/',import.meta.url);
const target=new URL('../public/mediapipe-wasm/',import.meta.url);
await mkdir(target,{recursive:true});
for(const name of await readdir(source))await cp(new URL(name,source),new URL(name,target));
// Hand detector runtime: one build covers WebGPU and the WASM fallback.
const ort=new URL('../node_modules/onnxruntime-web/dist/',import.meta.url),ortTarget=new URL('../public/ort/',import.meta.url);
await mkdir(ortTarget,{recursive:true});
for(const name of ['ort.webgpu.min.mjs','ort-wasm-simd-threaded.asyncify.mjs','ort-wasm-simd-threaded.asyncify.wasm'])await cp(new URL(name,ort),new URL(name,ortTarget));
