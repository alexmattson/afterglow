import test from 'node:test';
import assert from 'node:assert/strict';
import {REACH} from '../src/core/reach.js';
import {NeonPong,BlockDrop,MemoryMatch,ConnectFour,MazeRescue,RhythmRush,TeamReactor} from '../src/games/arcade.js';
import {BubbleReef} from '../src/games/adventures.js';
import SoccerStriker from '../src/games/soccerStriker.js';
const deps=(points=[])=>({viewport:{w:1200,h:700},motion:{signal:{points},tryClick:()=>true},audio:{thud(){},cheer(){}},hud:{setScore(){}},particles:{burst(){},update(){}}});
const make=(F,points)=>{const g=new F(deps(points));g.init();return g;},line=700*REACH;
test('every control a child must touch sits below the reach line and on screen',()=>{
  const ok=(top,bottom,name)=>{assert(top>=line-.5,`${name} starts at ${top}`);assert(bottom<=700,name);};
  for(const r of Object.values(make(BlockDrop).controls))ok(r.y,r.y+r.h,'blocks');
  for(const c of make(MemoryMatch).cards)ok(c.r.y,c.r.y+c.r.h,'cards');
  const four=make(ConnectFour);for(let i=0;i<7;i++){const r=four.slot(i);ok(r.y,r.y+r.h,'columns');}
  const maze=make(MazeRescue);ok(maze.oy,maze.oy+maze.rows*maze.cell,'maze');
  for(const p of make(RhythmRush).pads)ok(p.y,p.y+p.h,'rhythm');
  const reactor=make(TeamReactor);for(reactor.level=1;reactor.level<=3;reactor.level++){reactor.reset();for(const p of reactor.pads)ok(p.y-100,p.y+100,'reactor');}
  const pong=make(NeonPong);for(let i=0;i<4000;i++){pong.wait=0;pong.over=0;pong.update(.016);assert(pong.ball.y-pong.ball.r>=line-1);assert(pong.p.every(y=>y-75>=line-.5));}
});
test('bubbles stay reachable; only the labelled jump bubble floats above',()=>{const g=make(BubbleReef);for(let i=0;i<3000;i++)g.update(.033);const high=g.targets.filter(o=>o.y-o.r<line-.5);assert.equal(high.length,1);assert(high[0].jump);});
test('soccer stays on the reachable pitch and a goal counts once',()=>{
  const g=make(SoccerStriker);g.ball.x=300;g.ball.vx=-900;g.ball.vy=0;for(let i=0;i<60;i++)g.update(.016);assert.deepEqual([g.home,g.away],[0,1]);
  for(let i=0;i<120;i++)g.update(.016);assert.equal(g.away,1);assert.equal(g.ball.x,600);
  g.ball.vy=-900;g.ball.vx=130;for(let i=0;i<300;i++){g.update(.016);assert(g.ball.y-g.ball.r>=line-.5);}
});
