// Scoring for recorded clips. Labels and detections are camera-normalized.
export function matchPoints(labels,points,aspect=16/9,radius=.025){
  const pairs=[];labels.forEach((l,i)=>points.forEach((p,j)=>{const d=Math.hypot(l[0]-p[0],(l[1]-p[1])/aspect);if(d<=radius)pairs.push([d,i,j]);}));
  pairs.sort((a,b)=>a[0]-b[0]);const li=new Map(),pj=new Set();
  for(const [,i,j] of pairs)if(!li.has(i)&&!pj.has(j)){li.set(i,j);pj.add(j);}
  return {found:li.size,missed:labels.length-li.size,extra:points.length-pj.size,pairs:[...li]};
}
export function score(frames,aspect){
  let found=0,missed=0,extra=0;for(const f of frames){const m=matchPoints(f.labels,f.points,aspect);found+=m.found;missed+=m.missed;extra+=m.extra;}
  return {found,total:found+missed,extra,recall:found+missed?found/(found+missed):null,precision:found+extra?found/(found+extra):null};
}
// For a clip with nobody in view, every track is false.
export function falseTracksPerMinute(clip){return new Set(clip.results.flatMap(r=>r.tracks.map(t=>t[0]))).size/(clip.durationMs/60000);}
export const percentile=(a,q)=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:null;};
