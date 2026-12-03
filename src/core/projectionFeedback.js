import {inQuad} from './projectionMath.mjs';

// A palm score alone cannot distinguish a real hand from projected artwork.
// Learn the camera's spatial/color response to known static projection colors,
// then verify candidates against timestamped rendered frames (not just the
// current game frame, which is newer than the camera exposure).
const clamp=(v,lo=0,hi=255)=>Math.max(lo,Math.min(hi,v));
export const CALIBRATION_COLORS=['#000000','#808080','#ffffff','#ff0000','#00ff00','#0000ff','#404040','#c0c0c0'];
// Light adds linearly; camera-encoded pixel values do not. Mix in linear light.
const LIN=Float32Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const encode=v=>v<=0?0:v>=1?255:255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055);
const median=a=>{a.sort((x,y)=>x-y);return a.length?a[a.length>>1]:0;};

export class FeedbackModel {
  // frames follow CALIBRATION_COLORS; the last two greys are optional.
  constructor(width,height,calibrator,frames){
    this.w=width;this.h=height;this.n=width*height;
    this.u=new Float32Array(this.n);this.v=new Float32Array(this.n);this.inside=new Uint8Array(this.n);
    this.base=new Float32Array(this.n*3);this.weights=new Float32Array(this.n*9);
    const greys=[[128,frames[1]],[64,frames[6]],[192,frames[7]]].filter(g=>g[1]),curve=greys.map(()=>[[],[],[]]);
    let contrast=0,count=0;
    for(let i=0;i<this.n;i++){
      const x=(i%width+.5)/width,y=(Math.floor(i/width)+.5)/height;
      if(!inQuad(x,y,calibrator.src))continue;
      const p=calibrator.map(x,y);if(p.x<0||p.x>1||p.y<0||p.y>1)continue;
      this.inside[i]=1;this.u[i]=p.x;this.v[i]=p.y;
      for(let c=0;c<3;c++){
        const o=i*4+c,j=i*3+c,black=LIN[frames[0][o]],range=Math.max(0,LIN[frames[2][o]]-black);this.base[j]=black;
        const a=[3,4,5].map(k=>Math.max(0,LIN[frames[k][o]]-black));const sum=a.reduce((s,v)=>s+v,0);
        for(let k=0;k<3;k++)this.weights[j*3+k]=range*(sum>.002?a[k]/sum:(k===c?1:0));
        // Clipped or very dark pixels say nothing about the brightness curve.
        if(range>.03&&frames[2][o]<250)greys.forEach((g,n)=>curve[n][c].push((LIN[g[1][o]]-black)/range));
        contrast+=Math.max(0,frames[2][o]-frames[0][o]);count++;
      }
    }
    this.contrast=contrast/Math.max(1,count);
    // One display brightness curve per channel: robust medians, interpolated.
    this.curve=[0,1,2].map(c=>{
      const pts=[[0,0],[255,1]];greys.forEach((g,n)=>{if(curve[n][c].length)pts.push([g[0],clamp(median(curve[n][c]),0,1)]);});
      if(pts.length===2)return LIN;
      pts.sort((a,b)=>a[0]-b[0]);for(let k=1;k<pts.length;k++)pts[k][1]=Math.max(pts[k][1],pts[k-1][1]);
      // Interpolate against the standard curve so few samples still bend smoothly.
      return Float32Array.from({length:256},(_,v)=>{let k=1;while(pts[k][0]<v)k++;const [x0,y0]=pts[k-1],[x1,y1]=pts[k];return y0+(y1-y0)*(LIN[v]-LIN[x0])/(LIN[x1]-LIN[x0]);});
    });
  }
  // Linear-light prediction for one camera pixel showing display colour rgb.
  linear(i,rgb,out=[0,0,0]){
    for(let c=0;c<3;c++){
      const j=i*3+c,k=j*3;let v=this.base[j];
      for(let q=0;q<3;q++){const t=clamp(rgb[q]),lo=t|0,curve=this.curve[c];v+=this.weights[k+q]*(curve[lo]+(curve[Math.min(255,lo+1)]-curve[lo])*(t-lo));}
      out[c]=v;
    }return out;
  }
  expected(i,rgb,gain){return this.linear(i,rgb).map((v,c)=>encode(gain?v*gain[c]:v));}
}
// Downsampled, timestamped projector images. Each detection is verified using
// the exact camera frame submitted for inference, even if the worker is slow.
function sample(ref,u,v){
  const x=clamp(u*ref.w-.5,0,ref.w-1),y=clamp(v*ref.h-.5,0,ref.h-1),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(ref.w-1,x0+1),y1=Math.min(ref.h-1,y0+1),fx=x-x0,fy=y-y0;
  const data=ref.data,out=[0,0,0];for(let c=0;c<3;c++)out[c]=(data[(y0*ref.w+x0)*4+c]*(1-fx)+data[(y0*ref.w+x1)*4+c]*fx)*(1-fy)+(data[(y1*ref.w+x0)*4+c]*(1-fx)+data[(y1*ref.w+x1)*4+c]*fx)*fy;
  return out;
}
// Auto-exposure and white balance multiply light, so correct with a gain.
// The median ignores the minority of samples covered by people.
function gains(model,observed,ref){
  const ratio=[[],[],[]];for(let y=8;y<model.h;y+=22)for(let x=8;x<model.w;x+=22){
    const i=y*model.w+x;if(!model.inside[i])continue;const p=model.linear(i,sample(ref,model.u[i],model.v[i]));
    for(let c=0;c<3;c++){const o=observed[i*4+c];if(p[c]>.02&&o>8&&o<250)ratio[c].push(LIN[o]/p[c]);}
  }return ratio.map(a=>a.length>=6?clamp(median(a),.4,2.5):1);
}
function centerOf(hand){
  if(!Array.isArray(hand))return hand;
  const ps=[0,5,9,13,17].map(i=>hand[i]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));if(!ps.length)return null;
  const xs=ps.map(p=>p.x),ys=ps.map(p=>p.y);return {x:xs.reduce((a,b)=>a+b,0)/ps.length,y:ys.reduce((a,b)=>a+b,0)/ps.length,w:Math.max(.018,Math.max(...xs)-Math.min(...xs)),h:Math.max(.018,Math.max(...ys)-Math.min(...ys))};
}
export function checkCandidate(model,observed,refs,hand,tolerance=24){
  const p=centerOf(hand);if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return {accepted:false,score:0};
  const indices=new Set();
  // Palm core, not a broad box that includes surrounding projected graphics.
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    if(dx*dx+dy*dy>5)continue;
    const x=Math.floor((p.x+dx*Math.max(.008,p.w||.025)*.18)*model.w),y=Math.floor((p.y+dy*Math.max(.008,p.h||.025)*.18)*model.h);
    if(x>=0&&x<model.w&&y>=0&&y<model.h&&model.inside[y*model.w+x])indices.add(y*model.w+x);
  }
  if(!indices.size||!refs.length)return {accepted:false,score:0};
  // A confident detection needs less proof that something physical is there.
  const needed=(hand.confidence??0)>=.6?.18:.32;
  let best=1;
  for(const ref of refs){
    let different=0;
    for(const i of indices){
      let min=Infinity,limit=tolerance;
      // Tolerate slight corner errors / projector blur (one low-res pixel).
      for(const [dx,dy] of [[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
        const pred=model.expected(i,sample(ref,model.u[i]+dx/ref.w,model.v[i]+dy/ref.h),ref.gain);
        const o=i*4;let err=0;for(let c=0;c<3;c++)err+=Math.abs(observed[o+c]-pred[c]);
        // Dark areas hide dim hands: a small difference there is already meaningful.
        const allowed=tolerance*(.45+.55*Math.min(1,(pred[0]+pred[1]+pred[2])/330));
        if(err/3/allowed<min/limit){min=err/3;limit=allowed;}if(min<=limit)break;
      }
      if(min>limit)different++;
    }
    best=Math.min(best,different/indices.size);
    if(best<needed)break;
  }
  // If ANY plausible recent projection image explains the palm core, reject.
  return {accepted:best>=needed,score:best};
}
export class ProjectionFeedback {
  constructor(){this.enabled=true;this.tolerance=24;this.history=[];this.model=null;this.rejected=0;this.accepted=0;this.lastSnapshot=-Infinity;this.latencyMs=130;this.latencyMeasured=false;}
  reset(){this.model=null;this.history=[];this.lastSnapshot=-Infinity;this.rejected=0;this.accepted=0;this.latencyMs=130;this.latencyMeasured=false;}
  _canvas(which,w,h){
    const key=which+'Canvas';if(!this[key]){this[key]=document.createElement('canvas');this[which+'Ctx']=this[key].getContext('2d',{willReadFrequently:true});}
    const c=this[key];if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;return this[which+'Ctx'];
  }
  cameraSize(video){return [480,Math.max(1,Math.round(480*video.videoHeight/video.videoWidth))];}
  captureCamera(video){const [w,h]=this.cameraSize(video),ctx=this._canvas('camera',w,h);ctx.drawImage(video,0,0,w,h);return {w,h,data:ctx.getImageData(0,0,w,h).data};}
  setCalibration(calibrator,frames,w,h){this.model=new FeedbackModel(w,h,calibrator,frames);this.history=[];this.lastSnapshot=-Infinity;return this.model.contrast;}
  push(data,w,h,t=performance.now()){this.history.push({data,w,h,t});this.history=this.history.filter(r=>t-r.t<=600).slice(-20);this.lastSnapshot=t;}
  captureColor(color,t=performance.now()){const w=320,h=180,ctx=this._canvas('reference',w,h);ctx.fillStyle=color;ctx.fillRect(0,0,w,h);this.push(ctx.getImageData(0,0,w,h).data,w,h,t);}
  captureRender(canvas,canvas3d,t=performance.now()){
    if(!this.enabled||!this.model||t-this.lastSnapshot<30)return;
    const w=320,h=Math.max(1,Math.round(320*canvas.height/canvas.width)),ctx=this._canvas('reference',w,h);
    ctx.fillStyle='#0a0e1a';ctx.fillRect(0,0,w,h);ctx.drawImage(canvas3d,0,0,w,h);ctx.drawImage(canvas,0,0,w,h);
    this.push(ctx.getImageData(0,0,w,h).data,w,h,t);
  }
  snapshot(video,t=performance.now()){
    if(!this.enabled||!this.model)return null;
    const frame=this.captureCamera(video);if(frame.w!==this.model.w||frame.h!==this.model.h)return {invalid:true};
    // Only frames the camera could plausibly be showing may explain a candidate.
    // Every extra frame is another chance for moving artwork to excuse a real hand.
    const spread=this.latencyMeasured?75:170,far=r=>Math.abs(t-r.t-this.latencyMs);
    const past=this.history.filter(r=>r.t<=t).sort((a,b)=>far(a)-far(b));
    let refs=past.filter(r=>far(r)<=spread);
    if(!refs.length)refs=past.filter(r=>t-r.t<=500).slice(0,2); // slow rendering
    // A static setup target may be older, so keep its last reference.
    if(!refs.length&&this.history.length&&this.staticTarget)refs.push(this.history.at(-1));
    if(!refs.length)return {invalid:true};
    const selected=refs.slice(0,this.latencyMeasured?5:10);
    return {data:frame.data,refs:selected};
  }
  filter(hands,snapshot){
    if(!this.enabled||!this.model){this.rejected=0;this.accepted=hands.length;return hands;}
    if(!snapshot||snapshot.invalid){this.rejected=hands.length;this.accepted=0;return [];}
    if(!hands.length){this.rejected=0;this.accepted=0;return [];}
    const refs=snapshot.refs.map(r=>({...r,gain:gains(this.model,snapshot.data,r)}));
    const kept=hands.filter(h=>checkCandidate(this.model,snapshot.data,refs,h,this.tolerance).accepted);
    this.rejected=hands.length-kept.length;this.accepted=kept.length;return kept;
  }
}
