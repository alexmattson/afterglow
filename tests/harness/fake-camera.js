// TEMPORARY: simulated projector + camera.
(()=>{
const Q={x:.14,y:.12,w:.72,h:.72},W=1920,H=1080,cam=document.createElement('canvas');cam.width=W;cam.height=H;const c=cam.getContext('2d');
const ring=Array.from({length:12},()=>{const k=document.createElement('canvas');k.width=1280;k.height=720;return{k,t:-1};});let n=0;
const img=new Image();img.src='/_sim.jpg';const truth=window.__truth=[];window.__person=false;
const S=.5,hands=[[.625,.53],[.8,.45]];
function tick(){
  const now=performance.now(),r=ring[n++%12],x=r.k.getContext('2d'),pat=document.querySelector('.cal-pattern'),stage=document.getElementById('stage');
  x.fillStyle='#334';x.fillRect(0,0,1280,720);
  if(pat&&!pat.hidden)x.drawImage(pat,0,0,1280,720);else if(!stage.hidden){x.drawImage(document.getElementById('game-3d-canvas'),0,0,1280,720);x.drawImage(document.getElementById('game-canvas'),0,0,1280,720);}
  r.t=now;const old=ring.filter(q=>q.t>0&&now-q.t>=100).sort((a,b)=>b.t-a.t)[0]||r;
  c.globalAlpha=1;c.fillStyle='#2a2622';c.fillRect(0,0,W,H);c.globalAlpha=.8;c.drawImage(old.k,Q.x*W,Q.y*H,Q.w*W,Q.h*H);c.globalAlpha=1;
  if(window.__person&&img.width){const w=img.width*S,h=img.height*S,px=W*(.5+.22*Math.sin(now/1500))-w/2,py=H*.5;c.filter='brightness(.7)';c.drawImage(img,px,py,w,h);c.filter='none';truth.push([now,...hands.map(q=>[(px+q[0]*w)/W,(py+q[1]*h)/H])]);}
  else truth.push([now]);
  requestAnimationFrame(tick);
}
navigator.mediaDevices.getUserMedia=async()=>{requestAnimationFrame(tick);return cam.captureStream(30);};
const real=URL.createObjectURL;URL.createObjectURL=b=>{if(b.type==='application/json')window.__clip=b;return real.call(URL,b);};
const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)return;click.call(this);};
})();
