import {handCrop} from './core/handTracker.js';
import {score,matchPoints,falseTracksPerMinute,percentile} from './core/clipScore.js';
const $=id=>document.getElementById(id),view=$('view'),ctx=view.getContext('2d');
let clip=null,frames=[],at=0,image=null;
const load=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Unreadable frame'));i.src=src;});
const done=()=>frames.filter(f=>f.labels);
function draw(){
  if(!image)return;ctx.drawImage(image,0,0,view.width,view.height);const f=frames[at];
  const ring=(x,y,r,c,w=4)=>{ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.arc(x*view.width,y*view.height,r,0,7);ctx.stroke();};
  if($('show').checked){for(const p of f.raw){ctx.strokeStyle='#ffd75b';ctx.lineWidth=2;ctx.strokeRect((p[0]-p[2]/2)*view.width,(p[1]-p[3]/2)*view.height,p[2]*view.width,p[3]*view.height);}for(const p of f.kept)ring(p[0],p[1],6,'#55db91');for(const k of f.tracks)ring(k[1],k[2],26,'#55aaff',3);}
  for(const l of f.labels||f.draft||[]){ring(l[0],l[1],16,'#ff4f8b',5);ring(l[0],l[1],3,'#fff',3);}
  $('status').textContent=`Frame ${at+1} of ${frames.length} · ${f.game} · ${done().length} confirmed`;
}
async function go(i){if(!frames.length)return;at=Math.max(0,Math.min(frames.length-1,i));image=await load(frames[at].image);view.width=image.width;view.height=image.height;draw();}
function confirm(){const f=frames[at];if(!f)return;f.labels=f.labels||f.draft||[];go(at+1);}
$('file').onchange=async e=>{
  try{clip=JSON.parse(await e.target.files[0].text());if(clip.version!==1)throw Error();frames=clip.results.filter(r=>r.image);if(!frames.length)throw Error();$('out').replaceChildren();await go(0);}
  catch{frames=[];clip=null;$('status').textContent='That is not a usable tracking clip.';}
};
view.onclick=e=>{
  const f=frames[at];if(!f)return;const r=view.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height,list=f.labels||(f.draft=f.draft||[]);
  const hit=list.findIndex(l=>Math.hypot(l[0]-x,(l[1]-y)*r.height/r.width)<.012);if(hit>=0)list.splice(hit,1);else list.push([+x.toFixed(5),+y.toFixed(5)]);draw();
};
$('show').onchange=draw;$('next').onclick=confirm;$('prev').onclick=()=>go(at-1);
document.onkeydown=e=>{if(e.key==='ArrowRight')confirm();else if(e.key==='ArrowLeft')go(at-1);};
const pct=v=>v===null?'–':Math.round(v*100)+'%';
function table(rows){const t=document.createElement('table');for(const [i,r] of rows.entries()){const tr=t.insertRow();for(const c of r){const el=document.createElement(i?'td':'th');el.textContent=c;tr.append(el);}}return t;}
const row=(name,s,ms)=>[name,`${s.found} of ${s.total}`,pct(s.recall),s.extra,ms??''];
const HEAD=['','Hands found','Share found','False hits','Median ms'];
$('score').onclick=()=>{
  if(!clip)return;const L=done(),aspect=view.width/view.height,of=k=>score(L.map(f=>({labels:f.labels,points:f[k].map(p=>k==='tracks'?[p[1],p[2]]:p)})),aspect);
  const widths=L.flatMap(f=>matchPoints(f.labels,f.raw,aspect).pairs.map(([,j])=>f.raw[j][2]*view.width)),ms=clip.results.map(r=>r.ms);
  const notes=document.createElement('p'),rate=clip.results.length/(clip.durationMs/1000);
  notes.textContent=`${L.length} confirmed frames · recorded with ${clip.backend} · ${rate.toFixed(1)} results per second`+(widths.length?` · median hand box ${Math.round(percentile(widths,.5))} px wide`:'')+(L.length&&L.every(f=>!f.labels.length)?` · empty clip: ${falseTracksPerMinute(clip).toFixed(1)} false hands per minute`:'');
  $('out').replaceChildren(notes,table([HEAD,row('Detector',of('raw'),percentile(ms,.5)),row('After artwork filter',of('kept')),row('Hands sent to games',of('tracks'))]));
};
$('run').onclick=async()=>{
  const L=done();if(!L.length){$('progress').textContent='Confirm some frames first.';return;}
  $('run').disabled=true;const rows=[HEAD];
  try{
    for(const [kind,name,detail] of [['yolox','YOLOX 960'],['yolox-max','YOLOX 1280'],['palm','Palm, tiled',true]]){
      const worker=new Worker('/hand-detector.worker.js',{type:'module'}),reply=()=>new Promise((res,rej)=>{worker.onmessage=e=>e.data.type==='error'?rej(Error(e.data.error)):res(e.data);worker.onerror=e=>rej(Error(e.message));});
      try{
        $('progress').textContent=`Loading ${name}…`;let wait=reply();worker.postMessage({type:'init',kind});await wait;const out=[],ms=[];
        for(const [i,f] of L.entries()){
          $('progress').textContent=`${name}: frame ${i+1} of ${L.length}`;const img=await load(f.image),c=handCrop(clip.crop,img.width,img.height);
          const bitmap=await createImageBitmap(img,Math.round(c.x*img.width),Math.round(c.y*img.height),Math.round(c.w*img.width),Math.round(c.h*img.height));
          wait=reply();worker.postMessage({type:'frame',bitmap,epoch:0,detail,threshold:clip.threshold},[bitmap]);const r=await wait;ms.push(r.ms);out.push({labels:f.labels,points:r.regions.map(p=>[c.x+p.x*c.w,c.y+p.y*c.h])});
        }
        rows.push(row(name,score(out,view.width/view.height),Math.round(percentile(ms,.5))));
      }finally{worker.terminate();}
    }
    $('out').replaceChildren(table(rows));$('progress').textContent='Before the artwork filter and tracking.';
  }catch(e){$('progress').textContent='Stopped: '+e.message;}finally{$('run').disabled=false;}
};
$('save').onclick=()=>{if(!clip)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(clip)],{type:'application/json'}));a.download='labelled-clip.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);};
