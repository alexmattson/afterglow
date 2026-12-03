import {ProjectionFeedback} from './projectionFeedback.js';
// Main-thread GPU is the compatibility baseline. Worker is an optional fast
// path, with automatic recovery if frame processing fails after startup.
const MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const CDN='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';
export function handCrop(quad,w,h){
  if(!quad||!w||!h)return {x:0,y:0,w:1,h:1};
  const xs=quad.map(p=>p[0]),ys=quad.map(p=>p[1]);
  const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
  const padX=Math.max(.08,dx*.2),padY=Math.max(.08,dy*.2);
  const x=Math.max(0,Math.min(...xs)-padX),y=Math.max(0,Math.min(...ys)-padY);
  return {x,y,w:Math.min(1,Math.max(...xs)+padX)-x,h:Math.min(1,Math.max(...ys)+padY)-y};
}
export function restoreLandmarks(hands,crop){return (hands||[]).map(hand=>hand.map(p=>({...p,x:crop.x+p.x*crop.w,y:crop.y+p.y*crop.h})));}
export class HandTracker {
  constructor(){this.epoch=0;this.busy=false;this.ready=false;this.backend='';this.preference='yolox';this.threshold=.28;this.crop=null;this.feedback=new ProjectionFeedback();this.reset();}
  reset(){this.epoch++;this.landmarks=[];this.rawLandmarks=[];this.pendingFeedback=null;this.resultAt=-Infinity;this.frameAt=-Infinity;this.lastVideoTime=-1;this.lastSubmit=-Infinity;this.hz=0;this.ms=0;this.error=null;this.frames=0;}
  async init(preference='yolox'){
    if(this.ready&&this.preference===preference)return;
    if(this.initializing)return this.initializing;
    this.preference=preference;
    this.initializing=this._init(preference);
    try{await this.initializing;}finally{this.initializing=null;}
  }
  async _init(preference){
    this._dispose();this.reset();this.backend='Loading…';
    try{
      if(this._yolox(preference)){
        try{await this._detectorWorker(preference);}
        catch(e){console.warn('YOLOX startup failed, using the palm detector',e);this._dispose();this.preference='palm';await this._detectorWorker('palm');}
      }else if(this._regions(preference))await this._detectorWorker('palm');
      else if(preference==='worker'){
        try{await this._worker();}catch(e){console.warn('Hand worker startup failed',e);this._dispose();await this._main('GPU');}
      }else await this._main(preference==='cpu'?'CPU':'GPU');
      this.ready=true;this.reset();
    }catch(e){this._dispose();this.fail(e?.message||String(e));throw e;}
  }
  async _main(delegate){
    const {FilesetResolver,HandLandmarker}=await import('@mediapipe/tasks-vision');
    let files;
    try{files=await FilesetResolver.forVisionTasks(new URL(`${import.meta.env.BASE_URL}mediapipe-wasm/`,location.href).href.replace(/\/$/,''));
      // Resolver returns paths without checking availability; ensure the loader exists.
      const check=await fetch(files.wasmLoaderPath,{method:'HEAD'});if(!check.ok||check.headers.get('content-type')?.includes('text/html'))throw Error('Local WASM missing');
    }catch{files=await FilesetResolver.forVisionTasks(CDN);}
    const options=d=>({baseOptions:{modelAssetPath:MODEL,delegate:d},runningMode:'VIDEO',numHands:12,minHandDetectionConfidence:.3,minHandPresenceConfidence:.3,minTrackingConfidence:.3});
    try{this.detector=await HandLandmarker.createFromOptions(files,options(delegate));this.backend=`Direct / ${delegate}`;}
    catch(e){if(delegate==='CPU')throw e;console.warn('Hand GPU startup failed',e);this.detector=await HandLandmarker.createFromOptions(files,options('CPU'));this.backend='Direct / CPU';}
  }
  // Detectors that return hand boxes rather than 21 landmarks.
  _yolox(p=this.preference){return p.startsWith('yolox');}
  _regions(p=this.preference){return this._yolox(p)||p.startsWith('palm');}
  async _detectorWorker(kind){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')throw Error('Hand detection worker unavailable. Try compatibility mode in Chrome.');
    const worker=new Worker(`${import.meta.env.BASE_URL}hand-detector.worker.js`,{type:'module'});this.worker=worker;
    this.backend=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Hand model initialization timed out')),90000);
      const fail=e=>{clearTimeout(timer);reject(Error(e?.message||String(e)));};
      worker.onerror=fail;worker.onmessage=({data})=>{if(data.type==='ready'){clearTimeout(timer);resolve(data.backend);}else if(data.type==='error')fail(data.error);};
      worker.postMessage({type:'init',kind});
    });
    worker.onmessage=({data})=>{if(this.worker!==worker)return;if(data.type==='result'){this.busy=false;if(data.epoch===this.epoch){const c=this.pendingCrop;this.accept(data.regions.map(p=>({...p,x:c.x+p.x*c.w,y:c.y+p.y*c.h,w:p.w*c.w,h:p.h*c.h})),data.ms);}}else if(data.type==='error')this.recover(data.error);};
    worker.onerror=e=>{if(this.worker===worker)this.recover(e.message||'Hand detection worker failed');};
  }
  async _worker(){
    if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined')throw Error('Worker camera processing unavailable');
    const worker=new Worker(`${import.meta.env.BASE_URL}hand-tracker.worker.js`);this.worker=worker;
    const backend=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Hand worker initialization timed out')),15000);
      const fail=e=>{clearTimeout(timer);reject(Error(e?.message||String(e)));};
      worker.onerror=fail;worker.onmessage=({data})=>{if(data.type==='ready'){clearTimeout(timer);resolve(data.backend);}else if(data.type==='error')fail(data.error);};
      worker.postMessage({type:'init'});
    });
    this.backend=`Worker / ${backend}`;
    worker.onmessage=({data})=>{if(this.worker!==worker)return;if(data.type==='result'){this.busy=false;if(data.epoch===this.epoch)this.accept(restoreLandmarks(data.landmarks,this.pendingCrop),data.ms);}else if(data.type==='error')this.recover(data.error);};
    worker.onerror=e=>{if(this.worker===worker)this.recover(e.message||'Worker failed');};
  }
  accept(landmarks,ms){const now=performance.now();if(Number.isFinite(this.resultAt)){const hz=1000/Math.max(1,now-this.resultAt);this.hz=this.hz?this.hz*.7+hz*.3:hz;}this.rawLandmarks=landmarks||[];this.landmarks=this.feedback.filter(this.rawLandmarks,this.pendingFeedback);this.resultAt=now;this.frameAt=this.busyFrameAt??now;this.busyFrameAt=null;this.ms=ms;this.frames++;this.error=null;}
  fail(message){this.busy=false;this.landmarks=[];this.rawLandmarks=[];this.pendingFeedback=null;this.resultAt=-Infinity;this.error=message;this.hz=0;}
  recover(message){
    console.warn('Hand inference failed:',message);
    const next=this.worker&&this._yolox()?'palm':this.worker?(this.preference.startsWith('palm')?'cpu':'gpu'):this.backend.includes('GPU')?'cpu':null;
    if(!next){this.fail(message);return;}
    this.ready=false;this.fail(message);this.init(next).catch(e=>this.fail(e.message||String(e)));
  }
  submit(video){
    const now=performance.now();
    if(!this.ready||this.error||video.readyState<2||!video.videoWidth||!video.videoHeight)return;
    if(this.busy){if(now-this.pendingAt>5000)this.recover('Hand inference stalled');return;}
    if(video.currentTime===this.lastVideoTime||now-this.lastSubmit<(this.worker?25:65))return;
    this.lastVideoTime=video.currentTime;this.lastSubmit=now;
    // Copy the actual visible camera frame, never an offscreen video texture.
    // Crop with generous padding so small hands occupy more of the model input.
    const c=handCrop(this.crop,video.videoWidth,video.videoHeight);
    const sx=Math.floor(c.x*video.videoWidth),sy=Math.floor(c.y*video.videoHeight),sw=Math.min(video.videoWidth-sx,Math.ceil(c.w*video.videoWidth)),sh=Math.min(video.videoHeight-sy,Math.ceil(c.h*video.videoHeight));
    const crop={x:sx/video.videoWidth,y:sy/video.videoHeight,w:sw/video.videoWidth,h:sh/video.videoHeight};
    const scale=Math.min(1,(this.preference==='yolox'?960:this._yolox()?1280:this._regions()?1920:960)/Math.max(sw,sh));
    try{
      if(!this.canvas){this.canvas=document.createElement('canvas');this.ctx=this.canvas.getContext('2d');}
      const w=Math.max(1,Math.round(sw*scale)),h=Math.max(1,Math.round(sh*scale));
      if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
      this.ctx.drawImage(video,sx,sy,sw,sh,0,0,w,h);
      this.pendingFeedback=this.feedback.snapshot(video,now);
      this.onFrame?.(video,now);
      if(this.worker){
        this.busy=true;this.pendingAt=now;this.busyFrameAt=now;this.pendingCrop=crop;const epoch=this.epoch,worker=this.worker;
        createImageBitmap(this.canvas).then(bitmap=>{if(epoch!==this.epoch||worker!==this.worker){bitmap.close();if(worker===this.worker)this.busy=false;return;}try{worker.postMessage({type:'frame',bitmap,timestamp:now,epoch,detail:this.preference==='palm',threshold:this.threshold},[bitmap]);}catch(e){bitmap.close();this.recover(e.message);}}).catch(e=>{if(worker===this.worker)this.recover(e.message);});
      }else{const start=performance.now(),result=this.detector.detectForVideo(this.canvas,now);this.accept(restoreLandmarks(result.landmarks,crop),performance.now()-start);}
    }catch(e){this.recover(e.message||String(e));}
  }
  fresh(){return !this.error&&performance.now()-this.resultAt<=Math.min(750,Math.max(350,this.ms*2+100));}
  raw(){return this.fresh()?this.rawLandmarks:[];}
  current(){return this.fresh()?this.landmarks:[];}
  _dispose(){this.worker?.terminate();this.worker=null;try{this.detector?.close();}catch{}this.detector=null;this.ready=false;this.busy=false;}
  close(){this._dispose();this.reset();}
}
