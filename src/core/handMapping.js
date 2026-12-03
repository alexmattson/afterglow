import {inQuad} from './projectionMath.mjs';
// The palm region is the primary input. Compatibility landmark inference uses
// the palm centroid rather than a fingertip; no pointing gesture is needed.
export function mapHands(regions,calibrator){
  return regions.flatMap(hand=>{
    let center=hand;
    if(Array.isArray(hand)){
      const palm=[0,5,9,13,17].map(i=>hand[i]).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
      if(!palm.length)return [];
      const x=palm.reduce((s,p)=>s+p.x,0)/palm.length,y=palm.reduce((s,p)=>s+p.y,0)/palm.length;
      const xs=palm.map(p=>p.x),ys=palm.map(p=>p.y);
      center={x,y,w:Math.max(.018,Math.max(...xs)-Math.min(...xs)),h:Math.max(.018,Math.max(...ys)-Math.min(...ys))};
    }
    if(!center||!Number.isFinite(center.x)||!Number.isFinite(center.y)||!inQuad(center.x,center.y,calibrator.src))return [];
    const p=calibrator.map(center.x,center.y);
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x< -1e-7||p.x>1+1e-7||p.y< -1e-7||p.y>1+1e-7)return [];
    const w=Math.max(.012,Math.min(.4,center.w||.025)),h=Math.max(.012,Math.min(.4,center.h||.025));
    const edgeX=calibrator.map(center.x+w/2,center.y),edgeY=calibrator.map(center.x,center.y+h/2);
    const radius=Math.max(.06,Math.min(.18,Math.max(Math.hypot(edgeX.x-p.x,edgeX.y-p.y),Math.hypot(edgeY.x-p.x,edgeY.y-p.y))*1.5||.06));
    return [{rawX:center.x,rawY:center.y,x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y)),w,h,radius,confidence:Array.isArray(hand)?1:hand.confidence??1}];
  });
}
