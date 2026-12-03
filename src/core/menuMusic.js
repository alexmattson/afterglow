// Original menu theme, synthesized live (no audio files). A 32-bar loop at
// 108 BPM in D major that builds from pads and chimes to a full groove.
const BPM=108,STEP=60/BPM/4,BAR=16;
const LEVEL=1.7;
const hz=m=>440*2**((m-69)/12);
// [bass note, chord tones]: two four-bar phrases.
const A=[[38,[62,66,69,73,76]],[35,[59,62,66,69,73]],[43,[59,62,67,71,74]],[45,[57,62,64,69,76]]];
const B=[[40,[59,62,67,71,74]],[42,[57,61,66,69,76]],[43,[59,62,66,71,74]],[45,[61,64,69,71,76]]];
// Eight sections of four bars. Letters switch layers on.
const FORM=[[A,'pc'],[A,'pcb'],[A,'pcbdm'],[B,'pcbdm'],[A,'pcbdmh'],[B,'pcbdmh'],[B,'pch'],[A,'pcbd']];
const ARP=[0,2,4,3,1,3,4,2];
// Lead melodies as [bar, step, midi, length in steps].
const LEAD={
  a:[[0,0,78,3],[0,4,81,2],[0,6,78,2],[0,10,76,4],[1,0,74,3],[1,4,78,2],[1,6,76,2],[1,10,73,4],[2,0,74,3],[2,4,79,2],[2,6,78,2],[2,8,74,2],[2,12,71,3],[3,0,76,6],[3,8,74,2],[3,10,76,2],[3,12,78,3]],
  b:[[0,0,79,3],[0,4,78,2],[0,6,76,4],[0,12,74,3],[1,0,76,3],[1,4,78,2],[1,6,81,5],[1,12,78,3],[2,0,83,3],[2,4,81,2],[2,6,78,4],[2,12,74,3],[3,0,76,4],[3,6,73,2],[3,8,76,2],[3,10,81,5]],
};

export class MenuMusic {
  constructor(audio){this.audio=audio;this.wanted=false;this.timer=null;this.bus=null;}
  play(){
    this.wanted=true;this.audio.ensure();
    const ctx=this.audio.ctx;if(!ctx||this.bus)return;
    if(ctx.state!=='running'){this.audio.resume();ctx.addEventListener('statechange',()=>{if(this.wanted)this.play();},{once:true});return;}
    this.build(ctx,this.audio.master);
    this.step=0;this.next=ctx.currentTime+.08;
    this.bus.gain.setValueAtTime(.0001,ctx.currentTime);this.bus.gain.exponentialRampToValueAtTime(LEVEL,ctx.currentTime+1.2);
    const pump=()=>{
      // After a throttled or sleeping tab, restart cleanly instead of rushing missed notes.
      if(this.next<ctx.currentTime)this.next=ctx.currentTime+.05;
      while(this.next<ctx.currentTime+.35){this.schedule(this.step++,this.next);this.next+=STEP;}
    };
    pump();this.timer=setInterval(pump,100);
  }
  stop(fade=.7){
    this.wanted=false;clearInterval(this.timer);this.timer=null;
    const bus=this.bus;this.bus=null;if(!bus)return;
    const t=this.ctx.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setValueAtTime(Math.max(.0001,bus.gain.value),t);bus.gain.exponentialRampToValueAtTime(.0001,t+fade);
    setTimeout(()=>bus.disconnect(),fade*1000+100);
  }
  build(ctx,destination){
    this.ctx=ctx;this.bus=ctx.createGain();this.bus.connect(destination);
    // Everything melodic passes a dotted-eighth echo and a generated hall.
    this.send=ctx.createGain();const delay=ctx.createDelay(1),feedback=ctx.createGain(),tone=ctx.createBiquadFilter();
    delay.delayTime.value=STEP*3;feedback.gain.value=.36;tone.type='lowpass';tone.frequency.value=2600;
    this.send.connect(delay).connect(tone).connect(feedback).connect(delay);tone.connect(this.bus);
    const n=ctx.sampleRate*2,ir=ctx.createBuffer(2,n,ctx.sampleRate);
    for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)**3.2;}
    const hall=ctx.createConvolver(),wet=ctx.createGain();hall.buffer=ir;wet.gain.value=.5;this.send.connect(hall).connect(wet).connect(this.bus);
    this.noise=ctx.createBuffer(1,ctx.sampleRate*.3,ctx.sampleRate);const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }
  voice(type,f,t,len,level,{attack=.005,pan=0,send=0,cutoff=0,detune=0}={}){
    const {ctx}=this,o=ctx.createOscillator(),g=ctx.createGain(),p=ctx.createStereoPanner();
    o.type=type;o.frequency.value=f;o.detune.value=detune;p.pan.value=pan;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(level,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.02,len));
    let head=o;if(cutoff){const l=ctx.createBiquadFilter();l.type='lowpass';l.frequency.value=cutoff;o.connect(l);head=l;}
    head.connect(g).connect(p).connect(this.bus);if(send){const s=ctx.createGain();s.gain.value=send;p.connect(s).connect(this.send);}
    o.start(t);o.stop(t+len+.1);return o;
  }
  hit(t,len,level,frequency,type='highpass',pan=0){
    const {ctx}=this,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner();
    s.buffer=this.noise;f.type=type;f.frequency.value=frequency;p.pan.value=pan;g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);
    s.connect(f).connect(g).connect(p).connect(this.bus);s.start(t);s.stop(t+len+.02);
  }
  schedule(step,t){
    const bar=Math.floor(step/BAR),s=step%BAR,[phrase,layers]=FORM[Math.floor(bar/4)%FORM.length],[root,chord]=phrase[bar%4],on=l=>layers.includes(l);
    if(s%2)t+=STEP*.12; // light swing
    if(s===0)chord.slice(0,4).forEach((m,i)=>{for(const detune of [-7,7])this.voice('sawtooth',hz(m),t,STEP*BAR*1.12,.045,{attack:.45,cutoff:950+i*120,detune,pan:(i-1.5)*.32,send:.3});});
    if(on('c')&&s%2===0){const i=(s/2+bar*3)%8,m=chord[ARP[i]]+12;this.voice('triangle',hz(m),t,.42,s%8?.085:.12,{pan:i%2?.45:-.45,send:.45});this.voice('sine',hz(m+12),t,.2,.018,{pan:i%2?.45:-.45,send:.4});}
    if(on('b')){const hits={0:[0,3],3:[0,2],6:[12,2],8:[0,3],11:[7,2],14:[12,2]}[s];if(hits){const f=hz(root+hits[0]);this.voice('triangle',f,t,STEP*hits[1],.26,{cutoff:700});this.voice('sine',f,t,STEP*hits[1],.18);}}
    if(on('d')){
      if(s===0||s===8||(s===6&&bar%2)){const o=this.voice('sine',120,t,.24,.42);o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);}
      if(s===4||s===12){this.hit(t,.15,.13,1700,'bandpass');this.hit(t+.012,.1,.08,2300,'bandpass',.2);}
      this.hit(t,s%4===2?.09:.035,s%4===2?.05:.028,8200,'highpass',s%4?.25:-.25);
      if(bar%4===3&&s>=12)this.voice('sine',hz([74,71,69,66][s-12]),t,.16,.12,{send:.3});
    }
    if(on('m')||on('h')){
      for(const [b,at,m,len] of LEAD[phrase===A?'a':'b'])if(b===bar%4&&at===s){
        if(on('m')){this.voice('triangle',hz(m),t,STEP*len*1.5,.12,{attack:.012,send:.5});this.voice('sine',hz(m*1+12),t,.3,.03,{send:.5});}
        if(on('h'))this.voice('sine',hz(m-12),t,STEP*len*1.5,.06,{attack:.02,pan:-.3,send:.6});
      }
    }
    if(s===0&&bar%4===0)for(let i=0;i<6;i++)this.voice('sine',hz([86,90,93,98,102,105][i]),t+i*.055,.5,.022,{pan:i*.28-.7,send:.8});
  }
}
