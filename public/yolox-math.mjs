// Decoding for YOLOX-Body-Head-Hand: rows of [cx,cy,w,h,objectness,body,head,hand].
import {mergePalms} from './palm-math.mjs';
const STRIDES=[8,16,32],HAND=7;
export function fitInput(width,height,W,H){
  const scale=Math.min(W/width,H/height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  return {x:Math.floor((W-w)/2),y:Math.floor((H-h)/2),w,h};
}
// The model expects BGR planes with values 0-255.
export function toTensor(rgba,out){
  const n=rgba.length/4;
  for(let i=0,o=0;i<n;i++,o+=4){out[i]=rgba[o+2];out[n+i]=rgba[o+1];out[2*n+i]=rgba[o];}
  return out;
}
export function decodeHands(data,W,H,fit,threshold=.25){
  const found=[];let row=0;
  for(const s of STRIDES){
    const gw=W/s,gh=H/s;
    for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++,row++){
      const o=row*8,confidence=data[o+4]*data[o+HAND];
      if(!(confidence>=threshold))continue;
      const x=((data[o]+gx)*s-fit.x)/fit.w,y=((data[o+1]+gy)*s-fit.y)/fit.h,w=Math.exp(data[o+2])*s/fit.w,h=Math.exp(data[o+3])*s/fit.h;
      if(![x,y,w,h].every(Number.isFinite)||x<0||x>1||y<0||y>1)continue;
      found.push({x,y,w,h,confidence});
    }
  }
  if(row*8!==data.length)throw Error(`Unexpected hand model output: ${data.length}`);
  return mergePalms(found);
}
