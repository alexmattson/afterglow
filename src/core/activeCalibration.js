import { ProjectionCalibrator } from './projectionCalibrator.js';
import { validCorners } from './projectionMath.mjs';

// Three complementary pairs: top/bottom, left/right, and diagonals.
// Each marker has a unique temporal signature; ordinary stationary objects do not.
export const MARKER_INSET=.12;
export const MARKER_SIZE=.085;
export const MARKERS=[[.12,.12],[.88,.12],[.88,.88],[.12,.88]];
export const CODES=[[1,1,1],[1,-1,-1],[-1,-1,1],[-1,1,-1]];
const median=values=>{values.sort((a,b)=>a-b);return values[Math.floor(values.length/2)]||0;};
const lum=(data,i)=>.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2];
export function drawMarkerPattern(ctx,w,h,pair,polarity){
  ctx.fillStyle='#202020';ctx.fillRect(0,0,w,h);
  MARKERS.forEach(([x,y],i)=>{ctx.fillStyle=CODES[i][pair]===polarity?'#ffffff':'#202020';ctx.fillRect((x-MARKER_SIZE/2)*w,(y-MARKER_SIZE/2)*h,MARKER_SIZE*w,MARKER_SIZE*h);});
}
// Invert the camera-to-marker-square homography at an arbitrary marker-space point.
function inverseAt(m,u,v){
  const a=m[0]-u*m[6],b=m[1]-u*m[7],c=u-m[2],d=m[3]-v*m[6],e=m[4]-v*m[7],f=v-m[5],det=a*e-b*d;
  return Math.abs(det)<1e-10?[NaN,NaN]:[(c*e-b*f)/det,(a*f-c*d)/det];
}
export function cornersFromMarkers(centers){
  if(!validCorners(centers))throw Error('Corner markers did not form a valid screen.');
  const c=new ProjectionCalibrator();centers.forEach((p,i)=>c.setCorner(i,...p));
  if(!c.matrix)throw Error('Screen perspective could not be solved.');
  const lo=-MARKER_INSET/(1-2*MARKER_INSET),hi=1-lo;
  const corners=[[lo,lo],[hi,lo],[hi,hi],[lo,hi]].map(([x,y])=>inverseAt(c.matrix,x,y));
  // Permit minor rounding at image edges, never extrapolate an off-camera screen.
  if(corners.some(p=>p.some(v=>!Number.isFinite(v)||v<-.008||v>1.008)))throw Error('Part of the screen is outside the camera. Aim at all four edges.');
  const bounded=corners.map(p=>p.map(v=>Math.max(0,Math.min(1,v))));
  if(!validCorners(bounded))throw Error('Detected screen is too small or distorted.');
  return bounded;
}
export function detectScreenMarkers(frames,w,h){
  if(frames.length!==6||frames.some(f=>f.length!==w*h*4))throw Error('Incomplete marker capture.');
  const n=w*h,ds=[];
  for(let k=0;k<3;k++){
    const d=new Float32Array(n);const samples=[];
    for(let i=0;i<n;i++){d[i]=lum(frames[k*2],i)-lum(frames[k*2+1],i);if(i%17===0)samples.push(d[i]);}
    const offset=median(samples);for(let i=0;i<n;i++)d[i]-=offset;ds.push(d);
  }
  const centers=[],strengths=[];
  for(const code of CODES){
    const score=new Float32Array(n);let peak=0;
    for(let i=0;i<n;i++){score[i]=Math.min(...ds.map((d,k)=>d[i]*code[k]));peak=Math.max(peak,score[i]);}
    if(peak<18)throw Error('Corner marker contrast is too low. Reduce glare or adjust the camera.');
    const cutoff=Math.max(12,peak*.33),seen=new Uint8Array(n),components=[],queue=new Int32Array(n);
    for(let i=0;i<n;i++){
      if(seen[i]||score[i]<cutoff)continue;
      let head=0,tail=1,sx=0,sy=0,weight=0,minX=w,maxX=0,minY=h,maxY=0;queue[0]=i;seen[i]=1;
      while(head<tail){const p=queue[head++],x=p%w,y=(p/w)|0,v=score[p];sx+=(x+.5)*v;sy+=(y+.5)*v;weight+=v;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
        for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&!seen[q]&&score[q]>=cutoff){seen[q]=1;queue[tail++]=q;}
      }
      const bw=maxX-minX+1,bh=maxY-minY+1;
      if(tail>=6&&tail<=n*.04&&bw>=2&&bh>=2&&tail/(bw*bh)>.22)components.push({x:sx/weight/w,y:sy/weight/h,weight,contrast:weight/tail});
    }
    components.sort((a,b)=>b.weight-a.weight);const best=components[0];
    if(!best||components[1]?.weight>best.weight*.65)throw Error('A corner marker is missing or ambiguous. Clear the screen and try again.');
    centers.push([best.x,best.y]);strengths.push(best.contrast);
  }
  return {corners:cornersFromMarkers(centers),centers,contrast:Math.min(...strengths)};
}
// A small robust central patch gives a latency estimate without depending on
// the entire screen remaining at one exposure. Called only during setup.
export function patchBrightness(frame,point){
  const {w,h,data}=frame,values=[],cx=Math.floor(point[0]*w),cy=Math.floor(point[1]*h);
  for(let y=Math.max(0,cy-4);y<=Math.min(h-1,cy+4);y++)for(let x=Math.max(0,cx-4);x<=Math.min(w-1,cx+4);x++)values.push(lum(data,y*w+x));
  return median(values);
}
export function estimateLatency(samples,initial,final){
  if(Math.abs(final-initial)<20)return null;
  const threshold=initial+(final-initial)*.45;
  const hit=samples.find(s=>final>initial?s.value>=threshold:s.value<=threshold);
  return hit?Math.max(0,Math.min(450,hit.ms)):null;
}
