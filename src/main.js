// main.js — bootstrap: splash, motion engine, scene manager, loops, UI.

import { MotionEngine } from './motion/motionEngine.js';
import { runProjectionSetup } from './ui/projectionSetup.js';
import { GameLoop } from './core/gameLoop.js';
import { ParticlePool } from './core/particlePool.js';
import { SceneManager } from './core/sceneManager.js';
import { audio } from './core/audio.js';
import { ClipRecorder } from './core/clipRecorder.js';
import { MenuMusic } from './core/menuMusic.js';
import { RippleLayer } from './core/rippleLayer.js';
import { settings } from './core/settings.js';
import { ThreeRenderer } from './core/threeRenderer.js';
import { DetectionShadowLayer } from './core/detectionShadowLayer.js';
import { SettingsPanel } from './ui/settingsPanel.js';
import { CameraPreview } from './ui/cameraPreview.js';
import { NavArrows } from './ui/navArrows.js';
import { HUD } from './ui/hud.js';
import { GameGallery } from './ui/gameGallery.js';
import { clearProfile } from './core/calibrationProfile.js';
import { preloadWorlds } from './core/art.js';
import { GAMES } from './games/catalog.js';

const $ = (id) => document.getElementById(id);

const splash = $('splash');
const splashError = $('splash-error');
const splashGrant = $('splash-grant');
const stage = $('stage');
const canvas = $('game-canvas');
const canvas3d = $('game-3d-canvas');
const titleEl = $('game-title');
const hudEl = $('hud');
const labelEl = $('game-label');
const previewWrap = $('preview-wrap');
const previewCanvas = $('preview-canvas');
const previewToggleZone = $('preview-toggle-zone');
const navLeft = $('nav-left');
const navRight = $('nav-right');
const settingsZone = $('settings-zone');

// alpha:true is the default — important so the 3D layer behind shows through.
const ctx = canvas.getContext('2d');

const viewport = { w: 0, h: 0, dpr: 1 };
const motion = new MotionEngine();
const particles = new ParticlePool(600);
const loop = new GameLoop();
const hud = new HUD({ titleEl, hudEl, labelEl });
const ripples = new RippleLayer({ motion, viewport });
const three = new ThreeRenderer(canvas3d);
const detectionShadow = new DetectionShadowLayer({ motion, viewport });
const scene = new SceneManager({
  canvas,
  ctx,
  motion,
  particles,
  audio,
  hud,
  ripples,
  three,
  viewport,
});
scene.registerGames(GAMES);
if (import.meta.env.DEV) window.__scene = scene; // automated tests drive long sequences

let preview = null;
let navArrows = null;
let settingsPanel = null;
let gallery=null, previewTimer=null, resumeTimer=null, reconfiguring=false, menuPaused=false;
function resumeAfterProjectionSettles(){clearTimeout(resumeTimer);motion.pause();resumeTimer=setTimeout(()=>{if(!document.hidden&&!gallery.visible&&!reconfiguring&&gallery.menu.hidden&&!settingsPanel.open)motion.resume();},400);}
const resetInput=()=>{motion.projectorInput.clearHistory();motion.signal.level=0;motion.signal.grid.fill(0);motion.signal.points.forEach(p=>p.alive=false);motion._prevBlobs.length=0;};
function drawScenePreview(index){
  scene.load(index);scene.render3D();ctx.clearRect(0,0,viewport.w,viewport.h);scene.render(0);gallery.capture(index,canvas,canvas3d);
}
function schedulePreviews(){
  clearTimeout(previewTimer);if(!gallery?.visible)return;
  const next=GAMES.findIndex((g,i)=>!g.cinematic&&!gallery.captures.has(i));if(next<0)return;
  previewTimer=setTimeout(()=>{if(!gallery.visible)return;try{drawScenePreview(next);}catch(e){console.warn('Preview failed',e);gallery.captures.add(next);}schedulePreviews();},160);
}
function showGallery(){
  if(!gallery)return;
  clearTimeout(previewTimer);clearTimeout(resumeTimer);motion.pause();resetInput();loop.pause();menuPaused=false;
  if(scene.current&&!GAMES[scene.index].cinematic){try{scene.render3D();ctx.clearRect(0,0,viewport.w,viewport.h);scene.render(loop.time);gallery.capture(scene.index,canvas,canvas3d);}catch{}}
  if(GAMES[scene.index]?.cinematic&&scene.current)scene.unload();
  gallery.show();schedulePreviews();syncMusic();
}
function playGame(i){
  clearPointers();clearTimeout(previewTimer);gallery.hide();syncMusic();settingsPanel?.close();menuPaused=false;resetInput();
  const feedback=motion.projectorInput.hands.feedback;feedback.history=[];feedback.lastSnapshot=-Infinity;
  scene.load(i);resizeCanvas();audio.resume();
  // Seed reference images before camera inference resumes. No hand input from the gallery is carried over.
  scene.render3D();ctx.clearRect(0,0,viewport.w,viewport.h);scene.render(0);feedback.captureRender(canvas,canvas3d);
  loop.resume();resumeAfterProjectionSettles();
}
async function reconfigure(reset){
  if(reconfiguring)return;
  if(previewMode){
    reconfiguring=true;
    try{await motion.start();}catch(e){reconfiguring=false;alert(`${e.message} You can keep previewing games.`);return;}
    previewMode=false;clearPointers();
  }
  if(reset)clearProfile();reconfiguring=true;clearTimeout(previewTimer);clearTimeout(resumeTimer);gallery.suspend();syncMusic();settingsPanel?.close();motion.pause();loop.pause();resetInput();
  try{await runProjectionSetup(motion);calibratedViewport=[window.innerWidth,window.innerHeight];reconfiguring=false;showGallery();}
  catch(e){console.error('Recalibration failed',e);alert('Calibration stopped. Restart setup to continue.');location.reload();}
}


function resizeCanvas() {
  const dpr = 1; // projector output: avoid Retina 4x pixel cost
  const rect = canvas.getBoundingClientRect();
  viewport.dpr = dpr;
  viewport.w = rect.width;
  viewport.h = rect.height;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  three.resize(rect.width, rect.height);
  scene.resize(rect.width, rect.height);
}

function showError(msg) {
  splashError.textContent = msg;
  splashError.hidden = false;
  splashGrant.textContent = 'Retry setup';
}

async function startApp() {
  if (splashGrant.disabled) return;
  splashError.hidden = true;
  splashGrant.disabled = true;
  splashGrant.textContent = 'Starting…';
  settingUp = true; syncMusic();
  console.log('[wiggle] startApp');

  try {
    audio.ensure();
    audio.resume();
    console.log('[wiggle] requesting camera…');
    await motion.start();
    await runProjectionSetup(motion);
    calibratedViewport = [window.innerWidth, window.innerHeight];
    console.log('[wiggle] camera ready');
  } catch (err) {
    console.error('[wiggle] motion.start failed', err);
    motion.stop();
    settingUp = false; syncMusic();
    splashGrant.disabled = false;
    splashGrant.textContent = 'Retry setup';
    showError(err.message || 'Failed to start camera.');
    return;
  }

  splash.hidden = true;
  stage.hidden = false;
  settingUp = false;

  requestAnimationFrame(() => {
    resizeCanvas();
    boot();
  });
}

// Review games with the mouse as a hand: no camera, no calibration.
const music = new MenuMusic(audio);
audio.setMuted(!settings.get('sound'));
// Music belongs to the welcome screen and the game gallery only.
let settingUp = false;
function syncMusic() {
  const menu = !document.hidden && !settingUp && !reconfiguring && (!splash.hidden || !!gallery?.visible);
  if (menu) music.play(); else music.stop();
}
// Browsers only allow sound after the first click or key press.
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => { if (audio.ctx) audio.resume(); else syncMusic(); });
const recorder = new ClipRecorder(motion);
let previewMode = false;
const pinned = [];
let pointer = null;
const toStage = e => ({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
const overGame = e => previewMode && !gallery?.visible && !e.target.closest?.('button,nav,input,select,dialog,.settings-overlay');
function pushPointers() { if (previewMode) motion.setPointers([...(pointer ? [pointer] : []), ...pinned]); }
function clearPointers() { pointer = null; pinned.length = 0; }
document.addEventListener('pointermove', e => { if (!previewMode) return; pointer = overGame(e) ? toStage(e) : null; pushPointers(); });
document.addEventListener('pointerdown', e => {
  if (!overGame(e)) return;
  const p = toStage(e);
  if (e.shiftKey) {
    const near = pinned.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) < .05);
    if (near >= 0) pinned.splice(near, 1); else pinned.push(p);
  }
  pointer = p; pushPointers();
});
document.addEventListener('pointerup', e => { if (previewMode && e.pointerType !== 'mouse') { pointer = null; pushPointers(); } });
document.documentElement.addEventListener('pointerleave', () => { if (previewMode) { pointer = null; pushPointers(); } });

function startPreview() {
  previewMode = true;
  settings.set('showCamera', false);
  audio.ensure();
  audio.resume();
  splash.hidden = true;
  stage.hidden = false;
  requestAnimationFrame(() => { resizeCanvas(); boot(); });
}

let booted = false;
let calibratedViewport = null;
function boot() {
  if (booted) return;
  booted = true;

  preview = new CameraPreview({
    wrap: previewWrap,
    canvas: previewCanvas,
    toggleZone: previewToggleZone,
    video: motion.videoElement,
  });
  preview.init().then(() => {
    preview.start();
    applyShowCamera();
  });

  settingsPanel = new SettingsPanel({
    container: document.body,
    motion,
    audio,
    onRecalibrate:()=>reconfigure(true),
  });

  // Apply initial settings
  audio.setMuted(!settings.get('sound'));
  settings.subscribe((key) => {
    if(key==='sound'||key==='*')if(gallery)gallery.sound.textContent=settings.get('sound')?'♪ Sound on':'♪ Sound off';
    if (key === 'sound' || key === '*') audio.setMuted(!settings.get('sound'));
    if (key === 'showCamera' || key === '*') applyShowCamera();
  });

  navArrows = new NavArrows({
    leftEl: navLeft,
    rightEl: navRight,
    motion,
    // Force a full resize after every scene switch — guarantees the new game
    // sees current canvas dimensions and transforms.
    onPrev: () => { playGame((scene.index+GAMES.length-1)%GAMES.length); },
    onNext: () => { playGame((scene.index+1)%GAMES.length); },
  });

  preloadWorlds();
  gallery=new GameGallery({games:GAMES,onSelect:playGame,onHome:showGallery,onReset:()=>reconfigure(true),onRelearn:()=>reconfigure(false),onSettings:()=>settingsPanel.toggle(),onSound:()=>settings.set('sound',!settings.get('sound')),soundEnabled:()=>settings.get('sound'),preview:()=>previewMode});
  navLeft.hidden=true;navRight.hidden=true;
  resizeCanvas();

  // Start render loop. Per-frame errors in one game must not freeze the loop —
  // log and keep going so the user can still navigate to a different scene.
  loop.start((dt, t, fps) => {
    // Defensive size check — guaranteed to keep the canvas at the right size
    // even when ResizeObserver / window.resize miss an event (devtools toggling,
    // mobile address-bar collapsing, DPR change, etc.).
    const r = canvas.getBoundingClientRect();
    if (Math.abs(r.width - viewport.w) > 1 || Math.abs(r.height - viewport.h) > 1) {
      resizeCanvas();
    }

    // The browser overlays are not part of the rendered canvas reference.
    // While controls are shown, suspend interaction and do not score false hits.
    const blocked=settingsPanel.open||(!previewMode&&(!gallery.menu.hidden||settings.get('showCamera')));
    if(blocked&&!menuPaused){menuPaused=true;clearTimeout(resumeTimer);motion.pause();resetInput();}
    if(!blocked&&menuPaused){menuPaused=false;resetInput();motion.projectorInput.hands.feedback.history=[];motion.projectorInput.hands.feedback.lastSnapshot=-Infinity;resumeAfterProjectionSettles();}
    particles.setDegradeFromFps(fps);
    try { navArrows.update(dt); } catch (e) { console.error('[wiggle] nav err', e); }
    try { if(!blocked)scene.update(dt, t); } catch (e) { console.error('[wiggle] update err', e); }
    try { if(!blocked&&!GAMES[scene.index]?.cinematic)ripples.update(dt); } catch (e) { console.error('[wiggle] ripple update err', e); }
    try { detectionShadow.update(dt); } catch (e) { console.error('[wiggle] shadow update err', e); }
    // 3D pass first (renders behind), then 2D overlay (HUD/particles/ripples)
    try { scene.render3D(); } catch (e) { console.error('[wiggle] 3d err', e); }
    // Clear 2D canvas so the 3D layer behind shows through.
    ctx.clearRect(0, 0, viewport.w, viewport.h);
    // Layer order on the 2D canvas: blue shadow → game scene → ripples
    const cinematic=!!GAMES[scene.index]?.cinematic;
    try { if(!cinematic)detectionShadow.render(ctx); } catch (e) { console.error('[wiggle] shadow render err', e); }
    try { scene.render(t); } catch (e) { console.error('[wiggle] render err', e); }
    try { if(!cinematic)ripples.render(ctx); } catch (e) { console.error('[wiggle] ripple render err', e); }
    // A hand-region cursor on top of every scene confirms actual input.
    if((previewMode&&!cinematic)||(motion.projectorInput.mode==='hands'&&settings.get('showDebugOverlay'))){
      ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.fillStyle='#24e69c';
      for(const p of motion.signal.points)if(p.alive){ctx.beginPath();ctx.arc(p.x*viewport.w,p.y*viewport.h,Math.max(10,Math.min(35,(p.radius||.06)*viewport.h*.45)),0,Math.PI*2);ctx.fill();ctx.stroke();}
      ctx.restore();
    }
    if(recorder.active){ctx.save();ctx.fillStyle='#ff4658';ctx.beginPath();ctx.arc(26,viewport.h-26,9,0,Math.PI*2);ctx.fill();ctx.restore();}
    // Include the score/title in the actual projection reference rather than a DOM overlay.
    if(!cinematic)hud.draw(ctx,viewport.w,viewport.h);
    // Capture the composited canvas layers while the WebGL buffer is valid.
    try { motion.projectorInput.hands.feedback.captureRender(canvas,canvas3d); } catch(e) { console.warn('[feedback] capture failed',e); }
  });

  showGallery();

  // Background pause
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', () => {
    if (calibratedViewport && (Math.abs(window.innerWidth-calibratedViewport[0])>2 || Math.abs(window.innerHeight-calibratedViewport[1])>2)) {
      if(reconfiguring)return;motion.projectorInput.disable(); motion.stop(); loop.stop(); window.location.reload(); return;
    }
    resizeCanvas();
  });
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 200));

  // ResizeObserver catches every size change including ones that don't fire a
  // window resize event (devtools docking, OS scaling change, container reflow).
  // This was the root of the "not full screen" issue.
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => resizeCanvas());
    ro.observe(canvas);
  }

  // S key — settings panel
  document.addEventListener('keydown', (e) => {
    if(reconfiguring)return;
    if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !previewMode && !['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)) {
      e.preventDefault(); if (recorder.active) recorder.stop(); else if (!gallery.visible) recorder.start(() => scene.current?.constructor.title || '');
    } else if (e.key === 'c' || e.key === 'C') {
      if (e.target && ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)) return;
      e.preventDefault(); reconfigure(true);
    } else if ((e.key==='h'||e.key==='H')&&!['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)) { e.preventDefault();showGallery();
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !gallery.visible && !settingsPanel.open && !['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)) {
      e.preventDefault();playGame((scene.index+GAMES.length+(e.key==='ArrowLeft'?-1:1))%GAMES.length);
    } else if (e.key === 's' || e.key === 'S') {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
      settingsPanel.toggle();
    } else if (e.key === 'Escape' && settingsPanel.open) {
      settingsPanel.close();
    }
  });

  // Long-press top-centre as an alternative way to open settings (mobile).
  let settingsTimer = null;
  settingsZone.addEventListener('pointerdown', () => {
    if (settingsTimer) clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => { settingsPanel.toggle(); settingsTimer = null; }, 700);
  });
  const cancelSettingsTimer = () => { if (settingsTimer) { clearTimeout(settingsTimer); settingsTimer = null; } };
  settingsZone.addEventListener('pointerup', cancelSettingsTimer);
  settingsZone.addEventListener('pointercancel', cancelSettingsTimer);
  settingsZone.addEventListener('pointerleave', cancelSettingsTimer);

  window.addEventListener('beforeunload', () => {
    motion.stop();
    loop.stop();
  });
}

document.addEventListener('visibilitychange', syncMusic);
function onVisibility() {
  if (document.hidden) {
    motion.pause();
    loop.pause();
    if (preview) preview.pause();
  } else {
    if(!gallery?.visible&&!reconfiguring&&!menuPaused){loop.resume();resumeAfterProjectionSettles();}
    else if(!gallery?.visible&&!reconfiguring)loop.resume();
    if (preview) preview.resume();
  }
}

function applyShowCamera() {
  if (!preview) return;
  const want = settings.get('showCamera');
  // CameraPreview toggle uses an internal hidden flag. Force-align it.
  const isHidden = previewWrap.classList.contains('hidden');
  if (want && isHidden) preview.toggle();
  else if (!want && !isHidden) preview.toggle();
}

splashGrant.addEventListener('click', startApp);
const previewDialog = $('preview-dialog');
$('preview-games').addEventListener('click', () => { previewDialog.returnValue = ''; previewDialog.showModal(); });
previewDialog.addEventListener('close', () => { if (previewDialog.returnValue === 'preview') startPreview(); });
$('welcome-fullscreen').addEventListener('click',async()=>{try{await document.documentElement.requestFullscreen();}catch{showError('Use your browser’s fullscreen shortcut before starting setup.');}});

// Allow the user to start by pressing Enter on the splash, too.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !splash.hidden && !previewDialog.open && e.target.tagName !== 'BUTTON') startApp();
});
