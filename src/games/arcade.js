// Projection arcade: shared logical coordinates and large, forgiving hand controls.
import {drawArt,preloadArt} from '../core/art.js';
import {REACH} from '../core/reach.js';
const W=1200,H=700,TOP=Math.ceil(700*REACH),TAU=Math.PI*2;
const C=['#50e2ff','#ff699e','#ffd66b','#a98bff','#77efa7','#ff975c','#f9f4ff'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const inside=(p,r)=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h;
function rect(c,x,y,w,h,fill,stroke='#ffffff32',r=16){c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w/2,h/2));c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2;c.stroke();}}
function circle(c,x,y,r,fill,stroke){c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke();}}
function text(c,s,x,y,size=26,color='#fff',align='center'){c.font=`800 ${size}px system-ui,sans-serif`;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y);}
function jewel(c,x,y,w,h,color){const g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#ffffff');g.addColorStop(.23,color);g.addColorStop(1,'#25355c');rect(c,x,y,w,h,g,'#ffffff99',8);rect(c,x+5,y+5,w-10,Math.max(3,h*.12),'#ffffff60',null,3);}
function button(c,r,label,active=false,color='#50e2ff'){rect(c,r.x,r.y,r.w,r.h,active?color:'#142b50e8',active?'#fff':color,18);text(c,label,r.x+r.w/2,r.y+r.h/2,Math.min(29,r.w/5),active?'#101b36':'#fff');}
const HOLD=.8; // seconds a hand must pause to pick something
class Arcade {
 static hud=null;
 constructor(deps){Object.assign(this,deps);this.held=new Map();this.picks=new Map();this.fx=[];this.age=0;}
 init(){this.held.clear();this.picks.clear();this.fx=[];this.age=0;preloadArt(this.constructor.art);}
 get hands(){return this.motion.signal.points.filter(p=>p.alive).map(p=>({x:p.x*W,y:p.y*H}));}
 // Dwell filters one-frame glitches. Progress drains instead of resetting when a
 // detection drops out, and a fired control re-arms only after a short clear gap.
 press(id,over,dt,repeat=0){
  const v=this.held.get(id)||{t:0,next:.14,fired:false,away:0};
  if(!over){
   if(!this.held.has(id))return false;
   v.away+=dt;
   if(v.fired?v.away>=.12-1e-8:(v.t-=dt)<=0)this.held.delete(id);
   return false;
  }
  v.away=0;v.t+=dt;this.held.set(id,v);
  if(v.t+1e-8<v.next)return false;
  v.fired=true;v.next=repeat?v.t+repeat:Infinity;return true;
 }
 // A fired control is released from slightly outside its edge, so a hand resting
 // on the boundary cannot chatter.
 zone(id,r,dt,repeat=0){const m=this.held.get(id)?.fired?14:0;return this.press(id,this.occupied(m?{x:r.x-m,y:r.y-m,w:r.w+2*m,h:r.h+2*m}:r),dt,repeat);}
 // Hold to pick: for choosing ONE thing among neighbours. Hands cross other targets
 // on the way, so only a hand that pauses on a target charges it. After a pick the
 // target stays blocked until it has been clear for a moment.
 pick(id,r,dt,enabled=true){
  const v=this.picks.get(id)||{t:0,away:0,blocked:false,at:null},mx=r.w*.07,my=r.h*.07;
  const hand=this.hands.find(p=>p.x>=r.x+mx&&p.x<=r.x+r.w-mx&&p.y>=r.y+my&&p.y<=r.y+r.h-my);
  this.picks.set(id,v);
  if(!hand){v.away+=dt;v.t=Math.max(0,v.t-dt*1.5);if(!v.t)v.at=null;if(v.away>=.3-1e-8)v.blocked=false;return false;}
  v.away=0;
  if(v.blocked||!enabled){v.t=0;v.at=null;return false;}
  if(!v.at||dist(v.at,hand)>45){v.at=hand;v.t*=.3;}
  v.t+=dt;if(v.t+1e-8<HOLD)return false;
  v.t=0;v.at=null;v.blocked=true;return true;
 }
 charge(c,id,x,y,r,color='#ffe58b'){const f=(this.picks.get(id)?.t||0)/HOLD;if(f<.08)return;c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+TAU*Math.min(1,f));c.lineWidth=12;c.lineCap='round';c.strokeStyle=color;c.stroke();}
 occupied(r){return this.hands.some(p=>inside(p,r));}
 sound(name='blip',i=0){if(name==='note')this.audio.adventure?.('note',i,1);else this.audio[name]?.();}
 burst(x,y,color=C[0],n=20){for(let i=0;i<n;i++){let a=Math.random()*TAU,s=80+Math.random()*250;this.fx.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.6+Math.random()*.35,color});}if(this.fx.length>250)this.fx.splice(0,this.fx.length-250);}
 tick(dt){this.age+=dt;this.fx=this.fx.filter(p=>{p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=90*dt;return p.life>0;});}
 render(c){c.save();c.scale(this.viewport.w/W,this.viewport.h/H);c.fillStyle='#101b36';c.fillRect(0,0,W,H);drawArt(c,this.constructor.art,W,H,.52);this.draw(c);for(const p of this.fx){c.globalAlpha=Math.min(1,p.life*2);circle(c,p.x,p.y,3+p.life*4,p.color);}c.globalAlpha=1;c.restore();}
 header(c,title,subtitle,tall=false){if(tall){rect(c,22,22,W-44,TOP-50,'#07162bdc','#9bdcff42',26);text(c,title,W/2,92,62,'#fff');text(c,subtitle,W/2,158,28,'#c4e8ff');return;}rect(c,22,16,W-44,80,'#07162bdc', '#9bdcff42',20);text(c,title,W/2,41,31,'#fff');text(c,subtitle,W/2,73,19,'#c4e8ff');}
 banner(c,title,subtitle){rect(c,290,265,620,165,'#101c3af5','#fff6',24);text(c,title,600,320,42,'#ffe69a');text(c,subtitle,600,375,23);}
 resize(){} destroy(){}
}
const COURT={top:TOP,bottom:650,mid:(TOP+650)/2};
export class NeonPong extends Arcade {
 static title='Neon Pong';static art='space';static description='Move your paddle with your hand. First to 7 wins!';static category='Paddle sport';
 init(){super.init();this.p=[COURT.mid,COURT.mid];this.score=[0,0];this.absent=[0,0];this.wait=1;this.over=0;this.serve(1);}
 serve(dir){this.ball={x:600,y:COURT.mid,vx:dir*300,vy:(Math.random()-.5)*200,r:17};this.wait=.85;}
 update(dt){this.tick(dt);if(this.over){this.over-=dt;if(this.over<=0){this.score=[0,0];this.serve(1);}return;}const hs=this.hands;for(let i=0;i<2;i++){const side=hs.filter(p=>i?p.x>680:p.x<520);this.absent[i]=side.length?0:this.absent[i]+dt;const target=side.length?side.reduce((a,b)=>Math.abs(a.y-this.p[i])<Math.abs(b.y-this.p[i])?a:b).y:(this.absent[i]>1.2&&i===1?this.ball.y: this.p[i]);this.p[i]=clamp(this.p[i]+clamp(target-this.p[i],-dt*(side.length?950:280),dt*(side.length?950:280)),COURT.top+75,COURT.bottom-75);}
 if(this.wait>0){this.wait-=dt;return;}const b=this.ball,old=b.x;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y-b.r<COURT.top){b.y=COURT.top+b.r;b.vy=Math.abs(b.vy);this.sound();}if(b.y+b.r>COURT.bottom){b.y=COURT.bottom-b.r;b.vy=-Math.abs(b.vy);this.sound();}
 for(let i=0;i<2;i++){const x=i?1110:90,edge=x+(i?-b.r-13:b.r+13);if((i?old<=edge&&b.x>=edge&&b.vx>0:old>=edge&&b.x<=edge&&b.vx<0)&&Math.abs(b.y-this.p[i])<75+b.r){b.x=edge;b.vx=(i?-1:1)*Math.min(560,Math.abs(b.vx)*1.045);b.vy=clamp((b.y-this.p[i])*5,-450,450);this.burst(x,b.y,C[i],13);this.sound('thud');}}
 if(b.x<-b.r||b.x>W+b.r){const i=b.x<0?1:0;this.score[i]++;this.burst(i?1050:150,350,C[i],55);this.sound('cheer');if(this.score[i]>=7){this.over=4;}else this.serve(i?-1:1);}}
 draw(c){this.header(c,`${this.score[0]}     NEON PONG     ${this.score[1]}`,'Move your hand up and down to steer your paddle',true);rect(c,45,COURT.top,1110,COURT.bottom-COURT.top,'#08152cd9','#73e6ff88',22);for(let y=COURT.top+10;y<COURT.bottom-10;y+=35)rect(c,597,y,6,16,'#c4ddff55',null,3);for(let i=0;i<2;i++){const x=i?1110:90;rect(c,i?690:48,COURT.top+4,460,COURT.bottom-COURT.top-8,i?'#ff699e12':'#50e2ff12',null,18);jewel(c,x-13,this.p[i]-75,26,150,C[i]);text(c,i?(this.absent[i]>1.2?'CPU':'PLAYER 2'):'PLAYER 1',i?970:230,COURT.bottom-22,20,C[i]);}circle(c,this.ball.x,this.ball.y,25,'#ffffff22');circle(c,this.ball.x,this.ball.y,17,'#fff','#50e2ff');if(this.wait>0&&!this.over)text(c,'GET READY',600,330,28,'#c4e8ff');if(this.over)this.banner(c,`PLAYER ${this.score[0]>=7?1:2} WINS!`,'Next match starting soon');}
}
const SHAPES=[[[0,0],[1,0],[2,0],[3,0]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[0,1],[1,1],[2,1]],[[2,0],[0,1],[1,1],[2,1]],[[1,0],[2,0],[0,1],[1,1]],[[0,0],[1,0],[1,1],[2,1]]];
export class BlockDrop extends Arcade {
 static title='Block Drop';static art='space';static description='Push, rotate and drop blocks to complete rows.';static category='Falling-block puzzle';
 init(){super.init();this.controls={left:{x:55,y:245,w:330,h:160},right:{x:815,y:245,w:330,h:160},rotate:{x:55,y:422,w:330,h:160},drop:{x:815,y:422,w:330,h:160}};this.reset();}
 reset(){this.board=Array.from({length:18},()=>Array(10).fill(0));this.score=0;this.lines=0;this.over=0;this.clock=0;this.next=Math.floor(Math.random()*7);this.spawn();}
 spawn(){const k=this.next;this.next=Math.floor(Math.random()*7);this.piece={x:3,y:0,shape:SHAPES[k].map(p=>[...p]),color:k+1};if(!this.valid(this.piece.x,this.piece.y,this.piece.shape)){this.over=3;this.sound('thud');}}
 valid(x,y,shape){return shape.every(([dx,dy])=>x+dx>=0&&x+dx<10&&y+dy>=0&&y+dy<18&&!this.board[y+dy][x+dx]);}
 move(dx){if(this.valid(this.piece.x+dx,this.piece.y,this.piece.shape)){this.piece.x+=dx;this.sound();return true;}return false;}
 rotate(){const p=this.piece,s=p.shape.map(([x,y])=>[-y,x]),minX=Math.min(...s.map(p=>p[0])),minY=Math.min(...s.map(p=>p[1]));for(const a of s){a[0]-=minX;a[1]-=minY;}for(const kick of [0,-1,1,-2,2])if(this.valid(p.x+kick,p.y,s)){p.x+=kick;p.shape=s;this.sound('sparkle');return true;}return false;}
 down(){const p=this.piece;if(this.valid(p.x,p.y+1,p.shape)){p.y++;return true;}for(const [x,y] of p.shape)this.board[p.y+y][p.x+x]=p.color;let kept=this.board.filter(row=>row.some(x=>!x)),n=18-kept.length;if(n){this.board=[...Array.from({length:n},()=>Array(10).fill(0)),...kept];this.lines+=n;this.score+=100*n*n;this.sound('cheer');this.burst(600,365,C[p.color-1],65);}else{this.score+=10;this.sound('thud');}this.spawn();return false;}
 update(dt){this.tick(dt);if(this.over>0){this.over-=dt;if(this.over<=0)this.reset();return;}const p=this.piece,hs=this.hands,px=450+p.x*30,py=110+p.y*30,ww=(1+Math.max(...p.shape.map(a=>a[0])))*30,hh=(1+Math.max(...p.shape.map(a=>a[1])))*30;const leftPush=hs.some(q=>q.x>px-54&&q.x<px+6&&q.y>py-12&&q.y<py+hh+12),rightPush=hs.some(q=>q.x>px+ww-6&&q.x<px+ww+54&&q.y>py-12&&q.y<py+hh+12);if(this.press('left',this.occupied(this.controls.left)||rightPush,dt,.23))this.move(-1);if(this.press('right',this.occupied(this.controls.right)||leftPush,dt,.23))this.move(1);if(this.zone('rotate',this.controls.rotate,dt))this.rotate();if(this.zone('drop',this.controls.drop,dt)){while(this.down()){}this.clock=0;return;}this.clock+=dt;if(this.clock>=Math.max(.35,.95-this.lines*.025)){this.clock=0;this.down();}}
 draw(c){this.header(c,`BLOCK DROP    ${this.score} PTS`,`Push the sides of the falling block or hold the large controls • ${this.lines} rows cleared`);rect(c,438,102,324,558,'#0a152de8','#9fdcff99',14);for(let y=0;y<18;y++)for(let x=0;x<10;x++){const v=this.board[y][x];if(v)jewel(c,451+x*30,111+y*30,28,28,C[v-1]);else rect(c,451+x*30,111+y*30,28,28,'#b5d6ff0d',null,3);}let ghost=this.piece.y;while(this.valid(this.piece.x,ghost+1,this.piece.shape))ghost++;for(const [x,y] of this.piece.shape){rect(c,451+(x+this.piece.x)*30,111+(y+ghost)*30,28,28,'#ffffff10','#ffffff40',4);jewel(c,451+(x+this.piece.x)*30,111+(y+this.piece.y)*30,28,28,C[this.piece.color-1]);}for(const [id,label] of [['left','◀ LEFT'],['right','RIGHT ▶'],['rotate','↻ ROTATE'],['drop','▼ DROP']])button(c,this.controls[id],label,this.occupied(this.controls[id]));text(c,'NEXT',982,132,20,'#a8d6ff');for(const [x,y] of SHAPES[this.next])jewel(c,925+x*28,151+y*28,26,26,C[this.next]);if(this.over)this.banner(c,'GREAT BUILDING!',`Score ${this.score} • New round soon`);}
}
const SYMBOLS=['☀','★','◆','♥','☾','✿','♬','✦'];
export class MemoryMatch extends Arcade {
 static title='Memory Match';static art='forest';static description='Remember where the matching symbols are hiding.';static category='Memory puzzle';
 init(){super.init();this.reset();}
 reset(){const values=Array.from({length:8},(_,i)=>i%4);for(let i=values.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[values[i],values[j]]=[values[j],values[i]];}this.cards=values.map((v,i)=>({v,matched:false,r:{x:57+i%4*275,y:TOP+6+Math.floor(i/4)*207,w:262,h:195}}));this.open=[];this.timer=0;this.moves=0;this.done=0;}
 update(dt){this.tick(dt);if(this.done){this.done-=dt;if(this.done<=0)this.reset();return;}const ready=this.timer<=0;if(!ready){this.timer-=dt;if(this.timer<=0)this.open=[];}for(let i=0;i<this.cards.length;i++){const o=this.cards[i];if(!this.pick('card'+i,o.r,dt,ready&&!o.matched&&!this.open.includes(i)&&this.open.length<2))continue;this.open.push(i);this.sound('note',o.v);if(this.open.length===2){this.moves++;const [a,b]=this.open;if(this.cards[a].v===this.cards[b].v){for(const j of this.open){this.cards[j].matched=true;const r=this.cards[j].r;this.burst(r.x+r.w/2,r.y+r.h/2,C[o.v],25);}this.sound('cheer');this.open=[];if(this.cards.every(x=>x.matched))this.done=5;}else this.timer=1.6;break;}}}
 draw(c){this.header(c,'MEMORY MATCH',`${this.cards.filter(x=>x.matched).length/2}/4 pairs • Hold your hand still on a card to flip it`,true);this.cards.forEach((o,i)=>{const r=o.r,show=o.matched||this.open.includes(i);rect(c,r.x,r.y,r.w,r.h,show?'#142951ef':'#254a76ef',show?C[o.v]:'#8fdcff',20);if(show){text(c,SYMBOLS[o.v],r.x+r.w/2,r.y+r.h/2,96,C[o.v]);if(o.matched)text(c,'MATCH!',r.x+r.w/2,r.y+r.h-22,16,'#9affc5');}else{text(c,'?',r.x+r.w/2,r.y+r.h/2,80,'#b9e5ff');this.charge(c,'card'+i,r.x+r.w/2,r.y+r.h/2,72);}});if(this.done)this.banner(c,'ALL MATCHED!',`${this.moves} turns • New board coming up`);}
}
export class ConnectFour extends Arcade {
 static title='Four in a Row';static art='candy';static description='Take turns dropping discs. Connect four to win.';static category='Strategy';
 init(){super.init();this.reset();}
 reset(){this.board=Array.from({length:6},()=>Array(7).fill(0));this.player=1;this.result=0;this.wait=0;this.winCells=[];this.pause=0;}
 // Buttons sit under the board, where small children can reach them.
 slot(i){return{x:148+i*130,y:560,w:124,h:92};}
 drop(col){if(this.result)return false;let y=5;while(y>=0&&this.board[y][col])y--;if(y<0)return false;this.board[y][col]=this.player;this.sound('thud');this.burst(210+col*130,146+y*74,C[this.player-1],12);for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){const cells=[[col,y]];for(const dir of [-1,1])for(let i=1;i<7;i++){const x=col+i*dx*dir,r=y+i*dy*dir;if(this.board[r]?.[x]!==this.player)break;cells.push([x,r]);}if(cells.length>=4){this.winCells=cells;this.result=this.player;this.wait=5;this.sound('cheer');return true;}}if(this.board[0].every(Boolean)){this.result=3;this.wait=4;return true;}this.player=3-this.player;return true;}
 update(dt){this.tick(dt);if(this.result){this.wait-=dt;if(this.wait<=0)this.reset();return;}this.pause=Math.max(0,this.pause-dt);let chosen=-1;for(let i=0;i<7;i++){const r=this.slot(i);if(this.pick('column'+i,r,dt,this.pause<=0&&!this.board[0][i])&&chosen<0)chosen=i;}if(chosen>=0){this.drop(chosen);this.pause=.8;}}
 draw(c){this.header(c,this.result?'FOUR IN A ROW':`PLAYER ${this.player}'S TURN`,'Hold your hand on an arrow to drop a disc • four in any direction wins');rect(c,135,104,930,450,'#182b58f5','#9cddff',23);for(let x=0;x<7;x++){const r=this.slot(x);button(c,r,'▲',false,C[this.player-1]);this.charge(c,'column'+x,r.x+r.w/2,r.y+r.h/2,36,'#fff');for(let y=0;y<6;y++){const v=this.board[y][x],win=this.winCells.some(([a,b])=>a===x&&b===y);circle(c,210+x*130,146+y*74,30,v?C[v-1]:'#091a36',win?'#fff': '#8ab3e055');if(v)circle(c,201+x*130,136+y*74,7,'#ffffff66');}}if(this.result)this.banner(c,this.result===3?'A DRAW!':`PLAYER ${this.result} WINS!`,'Next match starting soon');}
}
// A perfect maze (spanning tree); the target is always reachable.
export function generateMaze(cols=11,rows=7){const cells=Array.from({length:rows},()=>Array.from({length:cols},()=>({walls:[true,true,true,true],seen:false})));const dirs=[[0,-1],[1,0],[0,1],[-1,0]],stack=[[0,0]];cells[0][0].seen=true;while(stack.length){const [x,y]=stack.at(-1),options=dirs.map(([dx,dy],i)=>({x:x+dx,y:y+dy,i})).filter(p=>cells[p.y]?.[p.x]&&!cells[p.y][p.x].seen);if(!options.length){stack.pop();continue;}const n=options[Math.floor(Math.random()*options.length)];cells[y][x].walls[n.i]=false;cells[n.y][n.x].walls[(n.i+2)%4]=false;cells[n.y][n.x].seen=true;stack.push([n.x,n.y]);}return cells;}
export class MazeRescue extends Arcade {
 static title='Maze Rescue';static art='dino';static description='Guide a lost explorer through the maze to safety.';static category='Navigation';
 init(){super.init();this.level=1;this.reset();}
 reset(){this.cols=11;this.rows=5;this.cell=83;this.ox=143;this.oy=TOP+4;this.maze=generateMaze(this.cols,this.rows);this.x=0;this.y=0;this.anim={x:0,y:0};this.travel=0;this.done=0;}
 center(x,y){return{x:this.ox+(x+.5)*this.cell,y:this.oy+(y+.5)*this.cell};}
 step(i){if(this.maze[this.y][this.x].walls[i])return false;const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][i];this.x+=dx;this.y+=dy;this.travel=.28;this.sound('note',(this.x+this.y)%8);if(this.x===this.cols-1&&this.y===this.rows-1){this.done=3;this.burst(...Object.values(this.center(this.x,this.y)),C[2],70);this.sound('cheer');}return true;}
 update(dt){this.tick(dt);this.anim.x+=(this.x-this.anim.x)*Math.min(1,dt*12);this.anim.y+=(this.y-this.anim.y)*Math.min(1,dt*12);if(this.done){this.done-=dt;if(this.done<=0){this.level++;this.reset();}return;}this.travel=Math.max(0,this.travel-dt);if(this.travel>0)return;const hs=this.hands;for(let i=0;i<4;i++){const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][i],target=this.center(this.x+dx,this.y+dy);if(!this.maze[this.y][this.x].walls[i]&&hs.some(p=>dist(p,target)<this.cell*.47)){this.step(i);break;}}}
 draw(c){this.header(c,`MAZE RESCUE  •  LEVEL ${this.level}`,'Touch the next open square to reach the golden exit',true);rect(c,this.ox-10,this.oy-10,this.cols*this.cell+20,this.rows*this.cell+20,'#0a2339e8','#75dcae',18);const s=this.cell;for(let y=0;y<this.rows;y++)for(let x=0;x<this.cols;x++){const xx=this.ox+x*s,yy=this.oy+y*s,ws=this.maze[y][x].walls;c.strokeStyle='#70e4b4';c.lineWidth=5;c.beginPath();if(ws[0]){c.moveTo(xx,yy);c.lineTo(xx+s,yy);}if(ws[1]){c.moveTo(xx+s,yy);c.lineTo(xx+s,yy+s);}if(ws[2]){c.moveTo(xx,yy+s);c.lineTo(xx+s,yy+s);}if(ws[3]){c.moveTo(xx,yy);c.lineTo(xx,yy+s);}c.stroke();}const goal=this.center(this.cols-1,this.rows-1);circle(c,goal.x,goal.y,27,'#ffd66b','#fff');text(c,'★',goal.x,goal.y,35,'#47301c');for(let i=0;i<4;i++)if(!this.maze[this.y][this.x].walls[i]){const [dx,dy]=[[0,-1],[1,0],[0,1],[-1,0]][i],p=this.center(this.x+dx,this.y+dy);circle(c,p.x,p.y,23,'#8affad44','#8affad');text(c,['↑','→','↓','←'][i],p.x,p.y,26,'#e4ffed');}const p=this.center(this.anim.x,this.anim.y);circle(c,p.x,p.y,25,'#ffb961','#fff5cf');circle(c,p.x-8,p.y-4,4,'#20334d');circle(c,p.x+8,p.y-4,4,'#20334d');text(c,'•',p.x,p.y+8,17,'#20334d');if(this.done)this.banner(c,'RESCUED!','A new maze is waiting');}
}
export class RhythmRush extends Arcade {
 static title='Rhythm Rush';static art='snow';static description='Hit the glowing lanes in time with the falling notes.';static category='Rhythm';
 init(){super.init();this.pads=Array.from({length:4},(_,i)=>({x:60+i*274,y:500,w:258,h:150}));this.reset();}
 reset(){this.elapsed=0;this.score=0;this.combo=0;this.nextBeat=2.4;this.beat=0;this.notes=[];this.judgment='GET READY';this.done=0;this.pattern=[0,1,2,3,2,1,0,3,1,2,0,2,3,1,3,0];}
 update(dt){this.tick(dt);if(this.done){this.done-=dt;if(this.done<=0)this.reset();return;}this.elapsed+=dt;while(this.nextBeat-this.elapsed<1.9&&this.nextBeat<46){this.notes.push({lane:this.pattern[this.beat++%this.pattern.length],at:this.nextBeat});this.nextBeat+=.85;}for(let i=0;i<4;i++)if(this.zone('rhythm'+i,this.pads[i],dt)){const note=this.notes.filter(n=>n.lane===i&&Math.abs(n.at-this.elapsed)<.36).sort((a,b)=>Math.abs(a.at-this.elapsed)-Math.abs(b.at-this.elapsed))[0];if(note){this.notes.splice(this.notes.indexOf(note),1);this.combo++;this.score+=Math.abs(note.at-this.elapsed)<.16?100:60;this.judgment=Math.abs(note.at-this.elapsed)<.16?'PERFECT!':'NICE!';this.sound('note',i+2);this.burst(this.pads[i].x+129,565,C[i],25);}}
 this.notes=this.notes.filter(n=>{if(n.at<this.elapsed-.36){this.combo=0;this.judgment='TRY THE NEXT NOTE';return false;}return true;});if(this.elapsed>47){this.done=5;this.sound('cheer');}}
 draw(c){this.header(c,`RHYTHM RUSH   ${this.score} PTS   ×${this.combo}`,`${Math.max(0,Math.ceil(47-this.elapsed))}s • touch a pad when its note reaches the line`);for(let i=0;i<4;i++){const p=this.pads[i];rect(c,p.x,116,p.w,518,'#10254aeb',C[i]+'88',16);button(c,p,['1','2','3','4'][i],this.occupied(p),C[i]);}for(const n of this.notes){const y=560-(n.at-this.elapsed)*230;if(y<116||y>630)continue;const p=this.pads[n.lane];jewel(c,p.x+15,y-23,p.w-30,46,C[n.lane]);}rect(c,46,557,1108,6,'#fff9',null,3);text(c,this.judgment,600,148,25,'#fff4a8');if(this.done)this.banner(c,'GREAT PERFORMANCE!',`${this.score} points • Next song soon`);}
}
export class TeamReactor extends Arcade {
 static title='Team Reactor';static art='space';static description='Hold two separated energy pads at once to power the ship.';static category='Cooperative';
 init(){super.init();this.level=1;this.reset();}
 reset(){this.charge=0;this.time=18;this.done=0;this.success=false;const positions=[[220,440],[980,440],[300,345],[900,540],[280,540],[920,345]];const i=(this.level-1)%3;this.pads=[{x:positions[i*2][0],y:positions[i*2][1]},{x:positions[i*2+1][0],y:positions[i*2+1][1]}];}
 update(dt){this.tick(dt);if(this.done){this.done-=dt;if(this.done<=0){if(this.success)this.level++;this.reset();}return;}const hs=this.hands;this.active=this.pads.map(p=>hs.some(h=>dist(h,p)<100));this.time=Math.max(0,this.time-dt);if(this.active.every(Boolean)){this.charge=Math.min(1,this.charge+dt/Math.min(5,2.7+this.level*.25));}else this.charge=Math.max(0,this.charge-dt*.13);if(this.charge>=1||this.time<=0){this.success=this.charge>=1;this.done=3;if(this.success){this.burst(600,440,C[2],90);this.sound('cheer');}else this.sound('thud');}}
 draw(c){this.header(c,`TEAM REACTOR  •  LEVEL ${this.level}`,`Hold BOTH energy pads at once • ${Math.ceil(this.time)}s remaining`,true);for(let i=0;i<2;i++){const p=this.pads[i],on=this.active?.[i]&&!this.done;c.strokeStyle=on?C[i]:'#b8d7ff55';c.lineWidth=on?15:5;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(600,440);c.stroke();circle(c,p.x,p.y,105,on?C[i]:'#122b52',C[i]);circle(c,p.x,p.y,80,on?'#fff6':'#284878', '#fff8');text(c,on?'POWER!':'HOLD',p.x,p.y,30,on?'#10233d':'#fff');}circle(c,600,440,119,'#0b183c','#8fdaff');circle(c,600,440,92,'#263e69','#fff6');c.beginPath();c.arc(600,440,104,-Math.PI/2,-Math.PI/2+TAU*this.charge);c.lineWidth=13;c.strokeStyle='#ffe58b';c.stroke();text(c,`${Math.round(this.charge*100)}%`,600,440,44,'#fff6b4');text(c,'REACTOR',600,491,18,'#b8d7ff');if(this.done)this.banner(c,this.success?'SHIP POWERED!':'TRY TOGETHER AGAIN',this.success?'Next energy challenge incoming':'Two separate hands are needed');}
}
