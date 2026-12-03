import {APP_NAME,LOGO} from '../core/brand.js';
import {artUrl} from '../core/art.js';
import {gameDetails} from '../games/catalog.js';
export class GameGallery {
 constructor({games,onSelect,onReset,onRelearn,onSettings,onHome,onSound,soundEnabled,preview=()=>false}){
  this.preview=preview;
  this.games=games;this.onSelect=onSelect;this.cards=[];this.captures=new Set();this.visible=false;
  this.el=document.createElement('section');this.el.id='game-gallery';this.el.className='game-gallery';this.el.hidden=true;
  this.el.innerHTML=`<header class="gallery-head"><div>${LOGO}<p>Reach out. Make magic.</p></div></header><div class="gallery-intro"><div><p class="gallery-eyebrow">YOUR INTERACTIVE PLAYGROUND</p><h1>Choose your game</h1><p>Sports, puzzles, music, art and more. Every game plays differently.</p></div></div><div class="gallery-grid" role="list"></div><footer class="gallery-footer">Built for big screens, little explorers and endless play. <span>Move your mouse for the control menu.</span></footer>`;
  const grid=this.el.querySelector('.gallery-grid');games.forEach((g,i)=>{const [art,desc,tag]=gameDetails(g);const b=document.createElement('button');b.type='button';b.className='game-card';b.setAttribute('aria-label',`Play ${g.title}`);b.innerHTML=`<div class="game-card-art"><img alt="" src="${artUrl(art)}"/><span class="game-type ${tag==='New'?'new':''}">${tag}</span><span class="card-play" aria-hidden="true">▶</span></div><div class="card-copy"><strong>${g.title}</strong><small>${desc}</small></div>`;b.addEventListener('click',()=>onSelect(i));grid.append(b);this.cards.push(b);});
  document.body.append(this.el);
  this.menu=document.createElement('nav');this.menu.className='projector-menu';this.menu.setAttribute('aria-label',`${APP_NAME} controls`);this.menu.hidden=true;document.body.append(this.menu);
  for(const [text,fn] of [['⌂ All games',onHome],['⚙ Settings',onSettings],['◉ Relearn screen',onRelearn],['↺ Reset calibration',onReset]]){const b=document.createElement('button');b.textContent=text;b.onclick=fn;this.menu.append(b);if(fn===onRelearn)this.relearn=b;if(fn===onReset)this.resetButton=b;}
  this.syncMode();
  this.sound=document.createElement('button');this.sound.onclick=()=>{onSound();this.sound.textContent=soundEnabled()?'♪ Sound on':'♪ Sound off';};this.sound.textContent=soundEnabled()?'♪ Sound on':'♪ Sound off';this.menu.append(this.sound);
  // In preview the mouse plays the game, so only the top edge reveals the menu.
  this._activity=e=>{if(this.enabled&&(this.visible||!this.preview()||this.nearMenu(e)))this.reveal();};document.addEventListener('pointermove',this._activity,{passive:true});document.addEventListener('pointerdown',this._activity,{passive:true});this.menu.addEventListener('focusin',()=>this.reveal());this.menu.addEventListener('pointerenter',()=>{this.hover=true;clearTimeout(this.timer);});this.menu.addEventListener('pointerleave',()=>{this.hover=false;this.reveal();});
 }
 syncMode(){const p=this.preview();this.relearn.textContent=p?'◉ Set up tracking':'◉ Relearn screen';this.resetButton.hidden=p;}
 nearMenu(e){return e.clientY<24;}
 show(){this.syncMode();this.enabled=true;this.visible=true;this.el.hidden=false;this.reveal();this.el.scrollTop=0;}
 hide(){this.visible=false;this.el.hidden=true;this.hover=false;this.hideMenu();}
 reveal(){if(!this.enabled)return;this.menu.hidden=false;clearTimeout(this.timer);if(!this.visible&&!this.hover)this.timer=setTimeout(()=>this.hideMenu(),2800);}
 hideMenu(){clearTimeout(this.timer);if(!this.visible)this.menu.hidden=true;}
 suspend(){this.enabled=false;this.visible=false;this.el.hidden=true;this.menu.hidden=true;clearTimeout(this.timer);}
 capture(index,canvas,three){try{const out=document.createElement('canvas');out.width=480;out.height=Math.max(1,Math.round(480*canvas.height/canvas.width));const ctx=out.getContext('2d');ctx.drawImage(three,0,0,out.width,out.height);ctx.drawImage(canvas,0,0,out.width,out.height);this.cards[index].querySelector('img').src=out.toDataURL('image/webp',.84);this.cards[index].querySelector('img').alt='Gameplay preview';this.captures.add(index);}catch(e){console.warn('Gallery preview capture failed',e);}}
}
