import { CameraTransform } from './cameraTransform.js';
import { HandTracker } from './handTracker.js';
import { buildLookup } from './projectionMath.mjs';

// Fast frame differencing is independent of optional AI. All modes share the
// exact same calibrated mask and game-coordinate lookup.
export class ProjectorInput {
  constructor(w,h,gw,gh){
    Object.assign(this,{w,h,gw,gh,ready:false,mode:'fast',lastTime:-1,trackingHz:0,sampleMs:0});
    this.hands=new HandTracker();
    this.canvas=document.createElement('canvas'); this.canvas.width=256; this.canvas.height=192;
    this.ctx=this.canvas.getContext('2d');
    this.person=new Uint8Array(w*h); this.previous=new Uint8Array(w*h);
    this.rgb=new Uint8Array(w*h*3); this.hold=new Float64Array(w*h); this.active=new Uint8Array(w*h);
    this.changed=new Uint8Array(w*h); this.lastInference=-Infinity;
  }
  async initHands(preference){await this.hands.init(preference); }
  async init(){
    if(this.segmenter) return;
    const { FilesetResolver, ImageSegmenter } = await import('@mediapipe/tasks-vision');
    const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm');
    const options=delegate=>({baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',delegate},runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true});
    try { this.segmenter=await ImageSegmenter.createFromOptions(files,options('GPU')); }
    catch { this.segmenter=await ImageSegmenter.createFromOptions(files,options('CPU')); }
  }
  configure(calibrator,mode='fast'){
    if(mode==='hands'&&!this.hands.ready) throw new Error('Hand detector is not ready.');
    if(mode!=='hands'&&mode!=='fast'&&!this.segmenter) throw new Error('Person detector is not ready. Use Fast motion or wait for AI to load.');
    if(!calibrator.matrix) throw new Error('Invalid perspective mapping.');
    this.lookup=buildLookup(this.w,this.h,this.gw,this.gh,calibrator.src,(x,y)=>calibrator.map(x,y));
    if(this.lookup.area<100) throw new Error('Projection is too small in the camera view.');
    this.mode=mode; this.hands.crop=calibrator.src; this.clearHistory(); this.ready=true;
  }
  clearHistory(){
    this.hands.reset();
    this.previous.fill(0); this.rgb.fill(0); this.hold.fill(0); this.active.fill(0); this.person.fill(0); this.changed.fill(0);
    this.hasPrevious=false; this.lastTime=-1; this.lastError=null; this.lastInference=-Infinity; this.lastFrameAt=0; this.trackingHz=0; this.sampleMs=0;
  }
  disable(){this.ready=false;this.clearHistory();}
  sample(video,data,threshold){
    if(!this.ready) {this.active.fill(0);return this.active;}
    const now=performance.now();
    if(video.currentTime===this.lastTime){if(now-this.lastFrameAt>350){this.active.fill(0);this.trackingHz=0;}return this.active;}
    if(this.lastFrameAt){const hz=1000/Math.max(1,now-this.lastFrameAt);this.trackingHz=this.trackingHz?this.trackingHz*.8+hz*.2:hz;}
    this.lastFrameAt=now; this.lastTime=video.currentTime;
    const useAI=this.mode!=='fast';
    // Inference is optional, at most 6 Hz, on a smaller image. Fast mode never
    // loads or invokes MediaPipe and therefore cannot be blocked by inference.
    if(useAI && now-this.lastInference>=160){
      this.lastInference=now;
      try {
        CameraTransform.draw(this.ctx,video,this.canvas.width,this.canvas.height);
        this.segmenter.segmentForVideo(this.canvas,now,result=>{
          const mask=result.confidenceMasks?.[1];
          if(!mask) throw new Error('Person confidence mask unavailable.');
          const values=mask.getAsFloat32Array();
          this.person.fill(0);
          for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++){
            const i=y*this.w+x;if(this.lookup.cell[i]<0)continue;
            const mx=Math.min(mask.width-1,Math.floor((x+.5)*mask.width/this.w));
            const my=Math.min(mask.height-1,Math.floor((y+.5)*mask.height/this.h));
            this.person[i]=values[my*mask.width+mx]>=.35?1:0;
          }
        });this.lastError=null;
      }catch(err){this.lastError=err.message||String(err);this.person.fill(0);this.active.fill(0);this.hold.fill(0);this.hasPrevious=false;return this.active;}
    }
    // Compare all three channels rather than brightness alone; a moving hand
    // can change hue without changing luminance much. Ignore pixels outside ROI.
    const first=!this.hasPrevious, w=this.w, h=this.h;
    let count=0;
    this.changed.fill(0);
    for(let i=0;i<this.active.length;i++){
      if(this.lookup.cell[i]<0)continue;
      const o=i*4,j=i*3,r=data[o],g=data[o+1],b=data[o+2];
      const diff=Math.max(Math.abs(r-this.rgb[j]),Math.abs(g-this.rgb[j+1]),Math.abs(b-this.rgb[j+2]));
      this.rgb[j]=r;this.rgb[j+1]=g;this.rgb[j+2]=b;
      if(!first && diff>=threshold){this.changed[i]=1;count++;}
    }
    // A large simultaneous lighting/exposure jump is not a physical hit.
    const flash=!useAI&&count>this.lookup.area*.72;
    for(let i=0;i<this.active.length;i++){
      const inside=this.lookup.cell[i]>=0, person=!useAI||this.person[i];
      if(!inside||!person||flash){this.hold[i]=0;this.active[i]=0;this.previous[i]=0;continue;}
      const x=i%w,y=(i/w)|0;
      const neighbors=(x>0?this.changed[i-1]:0)+(x<w-1?this.changed[i+1]:0)+(y>0?this.changed[i-w]:0)+(y<h-1?this.changed[i+w]:0);
      if((!first&&this.changed[i]&&neighbors>=1)||(useAI&&!this.previous[i]))this.hold[i]=now+140;
      this.active[i]=(this.mode==='presence'||this.hold[i]>now)?1:0;
      this.previous[i]=1;
    }
    this.hasPrevious=true;this.sampleMs=performance.now()-now;
    return this.active;
  }
}
