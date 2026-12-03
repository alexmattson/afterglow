// Geometry utilities, independent of the browser and upstream iPlay.
export function validCorners(p) {
  if (p.length !== 4 || p.some(q => q.length !== 2 || q.some(v => !Number.isFinite(v) || v < 0 || v > 1))) return false;
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
  const c = p.map((a,i) => cross(a,p[(i+1)%4],p[(i+2)%4]));
  const area = Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%4][1]-a[1]*p[(i+1)%4][0],0))/2;
  return area >= .01 && (c.every(v=>v>0.0001) || c.every(v=>v<-.0001));
}
export function inQuad(x,y,p) {
  let sign=0;
  for(let i=0;i<4;i++){
    const a=p[i], b=p[(i+1)%4];
    const v=(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
    if(Math.abs(v)<1e-9) continue;
    if(sign && Math.sign(v)!==sign) return false;
    sign=Math.sign(v);
  }
  return true;
}
export function buildLookup(w,h,gw,gh,corners,map) {
  if(!validCorners(corners)) throw new Error('Select four non-crossing corners that cover the projection.');
  const cell = new Int16Array(w*h).fill(-1), px=new Float32Array(w*h), py=new Float32Array(w*h), counts=new Uint32Array(gw*gh);
  let area=0;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const nx=(x+.5)/w, ny=(y+.5)/h, i=y*w+x;
    if(!inQuad(nx,ny,corners)) continue;
    const p=map(nx,ny);
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1) continue;
    px[i]=p.x; py[i]=p.y;
    const c=Math.min(gh-1,Math.floor(p.y*gh))*gw+Math.min(gw-1,Math.floor(p.x*gw));
    cell[i]=c; counts[c]++; area++;
  }
  return {cell,px,py,counts,area};
}
