// The last calibration step: follow one circle to three spots. It shows where the
// app sees each hand, so it is always obvious whether tracking is working.
import {drawArt} from './art.js';
export const SPOTS=[[.25,.62],[.75,.62],[.5,.7]];
export const HOLD=.7,TIMEOUT=45;
const TAU=Math.PI*2,ease=t=>t*t*(3-2*t);
export class HandCheck {
  constructor(){this.done=0;this.fill=0;this.move=1;this.age=0;this.finished=0;this.lastHand=-Infinity;this.lastMaybe=-Infinity;this.pulse=0;}
  get complete(){return this.done===SPOTS.length;}
  get over(){return this.finished>1.8||(!this.complete&&this.age>TIMEOUT);}
  // The circle slides from the spot just completed to the next one.
  target(){
    const to=SPOTS[Math.min(this.done,SPOTS.length-1)],from=SPOTS[Math.max(0,this.done-1)],k=ease(Math.min(1,this.move));
    return [from[0]+(to[0]-from[0])*k,from[1]+(to[1]-from[1])*k];
  }
  // hands: accepted positions in screen units. raw: detections before filtering.
  update(hands,raw,dt,aspect){
    this.age+=dt;this.pulse=Math.max(0,this.pulse-dt*1.6);
    if(hands.length)this.lastHand=this.age;else if(raw)this.lastMaybe=this.age;
    if(this.complete){this.finished+=dt;return null;}
    if(this.move<1){this.move+=dt/.6;return null;}
    const [x,y]=this.target();
    this.touching=hands.some(p=>Math.hypot((p.x-x)*aspect,p.y-y)<.16);
    this.fill=Math.max(0,this.fill+(this.touching?dt:-dt*.6)/HOLD);
    if(this.fill<1)return null;
    this.done++;this.fill=0;this.touching=false;this.pulse=1;
    if(!this.complete)this.move=0;
    return this.complete?'complete':'hit';
  }
  message(){
    if(this.complete)return ['It works!','Your hands are being tracked.'];
    if(this.touching)return ['Got it, hold still…','The ring is filling up'];
    if(this.age-this.lastHand<.6)return ['I can see your hand!','Move it onto the glowing circle'];
    if(this.age-this.lastMaybe<.6)return ['I might see a hand…','Spread your fingers and hold still'];
    if(this.age>8)return ['I can’t see a hand yet','Reach in front of the screen, or add some light'];
    return ['Put your hand on the circle','A blue ring will follow your hand when I see it'];
  }
  // Same storybook look as the welcome screen and games: forest art, dark glass
  // panels, glossy glowing orbs.
  draw(c,w,h,hands){
    const u=h/100,t=this.age;
    const ring=(x,y,r,color,lw,to=1)=>{c.beginPath();c.arc(x,y,r,-TAU/4,-TAU/4+TAU*to);c.strokeStyle=color;c.lineWidth=lw;c.lineCap='round';c.stroke();};
    const glow=(x,y,r,color)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color+'cc');g.addColorStop(.45,color+'55');g.addColorStop(1,color+'00');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
    const orb=(x,y,r,light,dark)=>{
      const g=c.createRadialGradient(x-r*.35,y-r*.45,r*.05,x,y,r*1.05);g.addColorStop(0,'#ffffff');g.addColorStop(.2,light);g.addColorStop(1,dark);
      c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.strokeStyle='#ffffffcc';c.lineWidth=Math.max(1.5,r*.07);c.stroke();
      c.beginPath();c.arc(x,y,r*.78,Math.PI*1.1,Math.PI*1.6);c.strokeStyle='#ffffffb0';c.lineWidth=r*.07;c.lineCap='round';c.stroke();
    };
    const tick=(x,y,r)=>{c.beginPath();c.moveTo(x-r*.4,y+r*.04);c.lineTo(x-r*.08,y+r*.34);c.lineTo(x+r*.43,y-r*.3);c.strokeStyle='#fff';c.lineWidth=r*.19;c.lineCap=c.lineJoin='round';c.stroke();};
    const sparkle=(x,y,r,a)=>{c.globalAlpha=a;c.fillStyle='#fff8ca';c.beginPath();for(let k=0;k<8;k++){const d=k%2?r*.3:r,q=k*TAU/8;c[k?'lineTo':'moveTo'](x+Math.cos(q)*d,y+Math.sin(q)*d);}c.closePath();c.fill();c.globalAlpha=1;};
    c.save();c.fillStyle='#16294f';c.fillRect(0,0,w,h);drawArt(c,'forest',w,h,.3);
    c.textAlign='center';c.textBaseline='middle';
    const [title,detail]=this.message(),seen=this.age-this.lastHand<.6,good=this.complete||this.touching;
    const px=w*.16,pw=w*.68,py=4*u,ph=25*u;
    c.beginPath();c.roundRect(px,py,pw,ph,3.4*u);c.fillStyle='#07162be0';c.fill();c.strokeStyle=good?'#7dffb9aa':'#9bdcff66';c.lineWidth=.35*u;c.stroke();
    c.fillStyle=good?'#8affc0':'#fff';c.font=`900 ${7.4*u}px system-ui`;c.fillText(title,w/2,py+9.2*u,pw*.92);
    c.fillStyle='#c4e8ff';c.font=`650 ${3.6*u}px system-ui`;c.fillText(detail,w/2,py+18.4*u,pw*.92);
    for(let i=0;i<SPOTS.length;i++){const x=w/2+(i-1)*7*u,y=py+ph,on=i<this.done;orb(x,y,2.5*u,on?'#6ff0ab':'#4d6aa6',on?'#12824f':'#142850');if(on)tick(x,y,2.5*u);}
    for(let i=0;i<this.done;i++){
      const x=SPOTS[i][0]*w,y=SPOTS[i][1]*h,fresh=i===this.done-1?this.pulse:0,r=(9+fresh*3)*u;
      glow(x,y,r*2,'#4dffa6');orb(x,y,r,'#6ff0ab','#0f7d4b');tick(x,y,r);
      if(fresh)for(let k=0;k<16;k++){const q=k*TAU/16,d=(1-fresh)*26*u+r;sparkle(x+Math.cos(q)*d,y+Math.sin(q)*d,(k%2?2:3.2)*u*fresh,fresh);}
    }
    if(!this.complete){
      const [tx,ty]=this.target(),x=tx*w,y=ty*h,r=(12+Math.sin(t*4)*.6)*u;
      glow(x,y,r*2.1,this.touching?'#4dffa6':'#a273ff');
      orb(x,y,r,this.touching?'#6ff0ab':'#9a86ff',this.touching?'#0f7d4b':'#6a2bb8');
      for(let k=0;k<6;k++){const q=t*.8+k*TAU/6;sparkle(x+Math.cos(q)*r*1.42,y+Math.sin(q)*r*1.42,(1.1+.5*Math.sin(t*5+k))*u,.85);}
      if(this.fill>0){ring(x,y,r+3*u,'#07162bb0',3.4*u);ring(x,y,r+3*u,'#ffe58b',2.4*u,Math.min(1,this.fill));}
      c.font=`950 ${9.5*u}px system-ui`;c.lineWidth=1.4*u;c.lineJoin='round';c.strokeStyle='#1c1450';c.strokeText(String(this.done+1),x,y+.6*u);c.fillStyle='#fff';c.fillText(String(this.done+1),x,y+.6*u);
    }
    if(seen)for(const p of hands){const x=p.x*w,y=p.y*h;ring(x,y,7*u,'#07162bc0',2.4*u);ring(x,y,7*u,'#a9f4ff',1.3*u);ring(x,y,8.6*u,'#a9f4ff66',.6*u);}
    const note=`${hands.length===1?'1 hand':`${hands.length} hands`} seen  ·  click anywhere to stop`;c.font=`700 ${2.6*u}px system-ui`;const nw=c.measureText(note).width+5*u;
    c.beginPath();c.roundRect(w/2-nw/2,92.5*u,nw,5.2*u,2.6*u);c.fillStyle='#07162bc8';c.fill();c.fillStyle='#d3e6ff';c.fillText(note,w/2,95.2*u);
    c.restore();
  }
}
