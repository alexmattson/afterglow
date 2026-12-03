// MediaPipe palm detection model uses 2016 fixed-size SSD anchors.
export const SIZE=192;
export const MAX_HANDS=24;
export const ANCHORS=[];
for(const [n,repeats] of [[24,2],[12,6]]) for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let i=0;i<repeats;i++)ANCHORS.push([(x+.5)/n,(y+.5)/n]);
export function searchTiles(detail=true){
  if(!detail)return [{x:0,y:0,w:1,h:1}];
  // 30% overlap, to avoid losing hands at the tile boundaries.
  return [0,.4].flatMap(y=>[0,.4].map(x=>({x,y,w:.6,h:.6})));
}
export function letterbox(width,height){
  const scale=Math.min(SIZE/width,SIZE/height);
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  return {x:Math.floor((SIZE-w)/2),y:Math.floor((SIZE-h)/2),w,h};
}
const sigmoid=x=>1/(1+Math.exp(-x));
export function decodePalms(boxes,scores,fit,tile,threshold=.35){
  if(boxes.length!==ANCHORS.length*18||scores.length!==ANCHORS.length)throw Error(`Unexpected palm model output: ${boxes.length}/${scores.length}`);
  const result=[];
  for(let i=0;i<ANCHORS.length;i++){
    const confidence=sigmoid(scores[i]);if(confidence<threshold||!Number.isFinite(confidence))continue;
    const off=i*18, [ax,ay]=ANCHORS[i];
    const x=(boxes[off]+ax*SIZE-fit.x)/fit.w,y=(boxes[off+1]+ay*SIZE-fit.y)/fit.h;
    const w=boxes[off+2]/fit.w,h=boxes[off+3]/fit.h;
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0||x<0||x>1||y<0||y>1)continue;
    result.push({x:tile.x+x*tile.w,y:tile.y+y*tile.h,w:w*tile.w,h:h*tile.h,confidence});
  }
  return result;
}
function iou(a,b){const w=Math.max(0,Math.min(a.x+a.w/2,b.x+b.w/2)-Math.max(a.x-a.w/2,b.x-b.w/2));const h=Math.max(0,Math.min(a.y+a.h/2,b.y+b.h/2)-Math.max(a.y-a.h/2,b.y-b.h/2));const i=w*h;return i/(a.w*a.h+b.w*b.h-i||1);}
export function mergePalms(candidates,max=MAX_HANDS){
  const kept=[];
  for(const p of [...candidates].sort((a,b)=>b.confidence-a.confidence)){
    if(kept.some(q=>iou(p,q)>.30 || (Math.abs(p.x-q.x)<Math.min(p.w,q.w)*.40&&Math.abs(p.y-q.y)<Math.min(p.h,q.h)*.40)))continue;
    kept.push(p);if(kept.length===max)break;
  }
  return kept;
}
export function restoreRegions(regions,crop){return regions.map(p=>({...p,x:crop.x+p.x*crop.w,y:crop.y+p.y*crop.h,w:p.w*crop.w,h:p.h*crop.h}));}
