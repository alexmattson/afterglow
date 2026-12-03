// Turns per-frame detections into stable hands. Detections flicker: real hands
// drop out for a frame or two and projected artwork produces one-frame ghosts.
// Strong detections start tracks quickly, weak ones need repeated evidence, and
// confirmed tracks coast briefly through misses (the ideas behind ByteTrack/SORT).
export const TRACKING={
  strong:.5,          // score that counts as strong evidence for a new hand
  strongHits:2,       // detections needed when at least one is strong
  weakHits:4,         // detections needed when all are weak
  window:6,           // results over which a new hand must gather its evidence
  coastMs:220,        // how long a confirmed hand survives without detections
  coastMaxMs:450,     // upper limit when inference itself is slow
  gate:.06,           // base match distance, fraction of camera width
  gateSpeed:.9,       // extra match distance per second since the last match
  gateMax:.16,
};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

// 1€ filter: heavy smoothing when still, little lag when moving fast.
export class OneEuro {
  constructor(minCutoff=2,beta=8,dCutoff=2){Object.assign(this,{minCutoff,beta,dCutoff,x:null,dx:0});}
  static alpha(cutoff,dt){const tau=1/(2*Math.PI*cutoff);return 1/(1+tau/dt);}
  next(x,dt){
    if(this.x===null||!(dt>0)){this.x=this.x??x;return this.x;}
    this.dx+=OneEuro.alpha(this.dCutoff,dt)*((x-this.x)/dt-this.dx);
    this.x+=OneEuro.alpha(this.minCutoff+this.beta*Math.abs(this.dx),dt)*(x-this.x);
    return this.x;
  }
}

export class HandTracks {
  constructor(options={}){this.o={...TRACKING,...options};this.nextId=1;this.reset();}
  reset(){this.tracks=[];this.lastT=null;this.interval=66;}
  // hands: output of mapHands (rawX/rawY in camera space, x/y in game space).
  // remap(rawX,rawY,w,h) maps a predicted position, or returns null off-screen.
  update(hands,t,{aspect=16/9,remap}={}){
    const o=this.o;
    if(this.lastT!==null){const gap=t-this.lastT;if(gap<=0)return this.alive();this.interval+=.2*(clamp(gap,10,250)-this.interval);}
    this.lastT=t;
    for(const k of this.tracks){
      const dt=(t-k.t)/1000;k.px=k.rawX+k.vx*dt;k.py=k.rawY+k.vy*dt;k.matched=false;
    }
    const strong=h=>(h.confidence??1)>=o.strong,free=new Set(hands);
    // Strong detections choose their track first; weak ones only fill what is left.
    this._match([...free].filter(strong),free,t,aspect);
    this._match([...free],free,t,aspect);
    for(const k of this.tracks){
      k.evidence=(k.evidence<<1|(k.matched?1:0))&((1<<o.window)-1);
      if(!k.matched)this._coast(k,t,remap);
      else if(!k.confirmed){
        let hits=0;for(let b=k.evidence;b;b>>=1)hits+=b&1;
        if(hits>=(k.strong?o.strongHits:o.weakHits))k.confirmed=true;
      }
    }
    const limit=clamp(this.interval*2.5,o.coastMs,o.coastMaxMs);
    this.tracks=this.tracks.filter(k=>!k.lost&&(k.confirmed?t-k.hitT<=limit:(k.evidence&7)!==0));
    for(const h of free)this.tracks.push({
      id:this.nextId++,hand:h,rawX:h.rawX,rawY:h.rawY,vx:0,vy:0,t,hitT:t,evidence:1,strong:strong(h),confirmed:false,coasting:false,
      fx:new OneEuro(),fy:new OneEuro(),x:h.x,y:h.y,outT:null,
    });
    for(const k of this.tracks)if(k.hitT===t)this._output(k,k.hand,t);
    return this.alive();
  }
  _match(candidates,free,t,aspect){
    const o=this.o,pairs=[];
    for(const k of this.tracks){
      if(k.matched)continue;
      const gate=Math.min(o.gateMax,Math.max(o.gate,k.hand.w*1.2)+o.gateSpeed*(t-k.hitT)/1000);
      for(const h of candidates){
        const d=Math.hypot(k.px-h.rawX,(k.py-h.rawY)/aspect);
        // Prefer established hands when a ghost sits beside one.
        if(d<=gate)pairs.push({k,h,cost:d+(k.confirmed?0:.02)});
      }
    }
    pairs.sort((a,b)=>a.cost-b.cost);
    for(const {k,h} of pairs){
      if(k.matched||!free.has(h))continue;
      free.delete(h);k.matched=true;
      const dt=Math.max(.008,(t-k.hitT)/1000),vx=(h.rawX-k.hand.rawX)/dt,vy=(h.rawY-k.hand.rawY)/dt;
      k.vx+=.5*(clamp(vx,-3,3)-k.vx);k.vy+=.5*(clamp(vy,-3,3)-k.vy);
      k.hand=h;k.rawX=h.rawX;k.rawY=h.rawY;k.t=t;k.hitT=t;k.coasting=false;
      k.strong=k.strong||(h.confidence??1)>=o.strong;
    }
  }
  _coast(k,t,remap){
    const decay=Math.exp(-(t-k.t)/90);
    k.rawX=k.px;k.rawY=k.py;k.vx*=decay;k.vy*=decay;k.t=t;k.coasting=true;
    if(!remap)return;
    const p=remap(k.rawX,k.rawY,k.hand.w,k.hand.h);
    if(!p){k.lost=true;return;}
    this._output(k,p,t);
  }
  _output(k,p,t){const dt=(t-(k.outT??t))/1000;k.x=k.fx.next(p.x,dt);k.y=k.fy.next(p.y,dt);k.outT=t;}
  alive(){return this.tracks.filter(k=>k.confirmed);}
}
