// Records test clips: the exact camera frames the detector saw (two per second)
// plus every detection, filter decision and track. Open the file in lab.html to
// label hands and score changes. Everything stays on this computer.
const STILL_MS=500,MAX_STILLS=480;
const box=p=>{
  if(Array.isArray(p)){const q=[0,5,9,13,17].map(i=>p[i]).filter(Boolean),xs=q.map(a=>a.x),ys=q.map(a=>a.y);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);return [(x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0,1];}
  return [p.x,p.y,p.w,p.h,p.confidence??1];
};
const round=a=>a.map(v=>+v.toFixed(5));
const toDataUrl=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob);});
export class ClipRecorder {
  constructor(motion){this.motion=motion;this.active=false;}
  start(title){
    if(this.active)return;
    const hands=this.motion.projectorInput.hands;
    this.active=true;this.title=title;this.t0=performance.now();this.lastStill=-Infinity;this.stills=new Map();this.results=[];
    this.meta={version:1,recordedAt:new Date().toISOString(),backend:hands.backend,threshold:hands.threshold,filter:hands.feedback.enabled,tolerance:hands.feedback.tolerance,latencyMs:hands.feedback.latencyMs,crop:hands.crop,corners:this.motion.calibrator.src};
    this.motion.recorder=this;hands.onFrame=(video,t)=>this.frame(video,t);
  }
  frame(video,t){
    if(t-this.lastStill<STILL_MS||this.stills.size>=MAX_STILLS)return;
    this.lastStill=t;
    const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;c.getContext('2d').drawImage(video,0,0);
    this.stills.set(t,new Promise(r=>c.toBlob(r,'image/jpeg',.9)));
    this.meta.width=c.width;this.meta.height=c.height;
  }
  result(tracker,tracks){
    this.results.push({t:tracker.frameAt,ms:Math.round(tracker.ms),game:this.title(),raw:tracker.rawLandmarks.map(p=>round(box(p))),kept:tracker.landmarks.map(p=>round(box(p))),tracks:tracks.map(k=>[k.id,...round([k.rawX,k.rawY])])});
  }
  async stop(){
    if(!this.active)return;
    this.active=false;this.motion.recorder=null;this.motion.projectorInput.hands.onFrame=null;
    const parts=[JSON.stringify(this.meta).slice(0,-1),`,"durationMs":${Math.round(performance.now()-this.t0)},"results":[`];
    for(let i=0;i<this.results.length;i++){
      const r=this.results[i],still=this.stills.get(r.t),blob=still&&await still;
      parts.push((i?',':'')+JSON.stringify({...r,t:Math.round(r.t-this.t0),...(blob?{image:await toDataUrl(blob)}:{})}));
    }
    parts.push(']}');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:'application/json'}));
    a.download=`afterglow-clip-${this.meta.recordedAt.slice(0,19).replace(/[T:]/g,'-')}.json`;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);this.stills=null;this.results=null;
  }
}
