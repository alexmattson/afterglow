// Generated artwork is bundled locally. Never fetch artwork during a game.
const images=new Map();
export function artUrl(name){return `${import.meta.env?.BASE_URL||'/'}art/${name}.webp`;}
export function preloadArt(name){if(typeof Image==='undefined')return null;if(!images.has(name)){const i=new Image();i.decoding='async';i.src=artUrl(name);images.set(name,i);}return images.get(name);}
export function drawArt(ctx,name,w,h,shade=.14){const i=preloadArt(name);if(!i||!i.complete||!i.naturalWidth)return false;
 const scale=Math.max(w/i.naturalWidth,h/i.naturalHeight),dw=i.naturalWidth*scale,dh=i.naturalHeight*scale;
 ctx.drawImage(i,(w-dw)/2,(h-dh)/2,dw,dh);if(shade){ctx.fillStyle=`rgba(5,15,42,${shade})`;ctx.fillRect(0,0,w,h);}return true;}
export function preloadWorlds(){for(const s of ['forest','reef','candy','space','dino','snow'])preloadArt(s);}
