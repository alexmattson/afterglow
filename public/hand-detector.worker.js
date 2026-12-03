// Module worker: all inference and decoding runs off the game/render thread.
// WebGPU when available, otherwise multi-threaded WASM (needs the COOP/COEP
// headers set in vite.config.js; without them it still runs on one thread).
import * as palm from './palm-math.mjs';
import * as yolox from './yolox-math.mjs';
import * as ort from './ort/ort.webgpu.min.mjs';
ort.env.wasm.wasmPaths=new URL('./ort/',import.meta.url).href;
ort.env.wasm.proxy=false;ort.env.logLevel='error';
ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,Math.max(1,(navigator.hardwareConcurrency||2)>>1)):1;
// On an M1 GPU: 960px takes about 28 ms per frame, 1280px about 56 ms.
const SIZES={yolox:['yolox-hand-544x960.onnx',960,544],'yolox-max':['yolox-hand-736x1280.onnx',1280,736]};
let kind,session,canvas,ctx,tensor,W,H;

async function open(file,w,h,providers){
  const url=new URL(`./models/${file}`,import.meta.url),response=await fetch(url);
  if(!response.ok)throw Error('Hand model missing: HTTP '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  await session?.release?.();session=null;
  session=await ort.InferenceSession.create(bytes,{executionProviders:providers,graphOptimizationLevel:'all'});
  W=w;H=h;canvas=new OffscreenCanvas(w,h);ctx=canvas.getContext('2d',{willReadFrequently:true});tensor=new Float32Array(w*h*3);
}
// The first runs compile shaders; do that before play starts.
async function warm(){for(let i=0;i<3;i++)await session.run({[session.inputNames[0]]:new ort.Tensor('float32',tensor,[1,3,H,W])});}
async function initYolox(){
  let gpu=false;
  try{gpu=!!(await navigator.gpu?.requestAdapter());}catch{}
  const attempts=[...(gpu?[['webgpu','GPU']]:[]),['wasm',`CPU x${ort.env.wasm.numThreads}`]];let error;
  for(const [provider,label] of attempts){
    try{
      await open(...SIZES[kind],[provider]);await warm();
      return `YOLOX ${W}px / ${label}`;
    }catch(e){error=e;console.warn(`Hand model failed on ${provider}`,e);}
  }
  throw error;
}
async function detectYolox(bitmap,threshold){
  const fit=yolox.fitInput(bitmap.width,bitmap.height,W,H);
  ctx.fillStyle='#727272';ctx.fillRect(0,0,W,H);ctx.drawImage(bitmap,fit.x,fit.y,fit.w,fit.h);
  yolox.toTensor(ctx.getImageData(0,0,W,H).data,tensor);
  const out=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',tensor,[1,3,H,W])});
  return yolox.decodeHands(out[session.outputNames[0]].data,W,H,fit,threshold);
}
async function detectPalm(bitmap,detail,threshold){
  const candidates=[],S=palm.SIZE;
  for(const tile of palm.searchTiles(detail)){
    const sx=Math.round(tile.x*bitmap.width),sy=Math.round(tile.y*bitmap.height),sw=Math.min(bitmap.width-sx,Math.round(tile.w*bitmap.width)),sh=Math.min(bitmap.height-sy,Math.round(tile.h*bitmap.height));
    const actual={x:sx/bitmap.width,y:sy/bitmap.height,w:sw/bitmap.width,h:sh/bitmap.height},fit=palm.letterbox(sw,sh);
    ctx.fillStyle='#000';ctx.fillRect(0,0,S,S);ctx.drawImage(bitmap,sx,sy,sw,sh,fit.x,fit.y,fit.w,fit.h);
    const rgba=ctx.getImageData(0,0,S,S).data;
    for(let i=0,j=0;i<rgba.length;i+=4){tensor[j++]=rgba[i]/255;tensor[j++]=rgba[i+1]/255;tensor[j++]=rgba[i+2]/255;}
    const outputs=Object.values(await session.run({[session.inputNames[0]]:new ort.Tensor('float32',tensor,[1,S,S,3])}));
    const boxes=outputs.find(t=>t.data.length===2016*18),scores=outputs.find(t=>t.data.length===2016);
    if(!boxes||!scores)throw Error('Palm model returned unexpected tensor shapes');
    candidates.push(...palm.decodePalms(boxes.data,scores.data,fit,actual,threshold));
  }
  return palm.mergePalms(candidates);
}
self.onmessage=async({data})=>{
  if(data.type==='init'){
    try{
      kind=data.kind;let backend;
      if(SIZES[kind])backend=await initYolox();
      else{await open('palm-192.onnx',palm.SIZE,palm.SIZE,['wasm']);backend=`Palm / CPU x${ort.env.wasm.numThreads}`;}
      self.postMessage({type:'ready',backend});
    }catch(e){self.postMessage({type:'error',error:e.message||String(e)});}
    return;
  }
  if(data.type==='frame'){
    const start=performance.now();
    try{const regions=SIZES[kind]?await detectYolox(data.bitmap,data.threshold):await detectPalm(data.bitmap,data.detail,data.threshold);self.postMessage({type:'result',epoch:data.epoch,regions,ms:performance.now()-start});}
    catch(e){self.postMessage({type:'error',error:e.message||String(e)});}
    finally{data.bitmap.close();}
  }
};
