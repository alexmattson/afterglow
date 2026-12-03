// motionEngine.js — session-calibrated, person-filtered projector input.
// Camera pixels outside the chosen quadrilateral never enter the motion mask.
// Per-cell activity and blob centroids are mapped into projector coordinates.
// The original game-facing signal / getMotionAt / getMotionInRect API is retained.

import { settings } from '../core/settings.js';
import { CameraTransform } from '../core/cameraTransform.js';
import { BackgroundManager } from '../core/backgroundManager.js';
import { ProjectionCalibrator } from '../core/projectionCalibrator.js';
import { mapHands } from '../core/handMapping.js';
import { HandTracks } from '../core/handTracks.js';
import { ProjectorInput } from '../core/projectorInput.js';

const SAMPLE_W = 128;
const SAMPLE_H = 96;
const GRID_W = 16;
const GRID_H = 12;

export class MotionEngine {
  constructor() {
    this.sampleRate = settings.get('sampleRate');
    this.sampleInterval = 1000 / this.sampleRate;

    this.video = document.createElement('video');
    this.video.autoplay = true;
    this.video.playsInline = true;
    this.video.muted = true;
    this.video.setAttribute('playsinline', '');
    this.video.setAttribute('muted', '');
    this.video.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0;pointer-events:none;';
    if (document.body) document.body.appendChild(this.video);
    else document.addEventListener('DOMContentLoaded',
      () => document.body.appendChild(this.video), { once: true });

    // Sample canvas — receives the camera-transformed frame.
    this.canvas = document.createElement('canvas');
    this.canvas.width = SAMPLE_W;
    this.canvas.height = SAMPLE_H;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    // Mask canvas — exposes the binary motion mask for debug preview.
    this.maskCanvas = document.createElement('canvas');
    this.maskCanvas.width = SAMPLE_W;
    this.maskCanvas.height = SAMPLE_H;
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });

    this.background = new BackgroundManager(SAMPLE_W, SAMPLE_H);
    this.background.reset(); // no persistent camera reference in projector mode
    this.calibrator = new ProjectionCalibrator();
    this.projectorInput = new ProjectorInput(SAMPLE_W, SAMPLE_H, GRID_W, GRID_H);

    this.gridW = GRID_W;
    this.gridH = GRID_H;
    this.grid = new Float32Array(GRID_W * GRID_H);
    this._cellAccum = new Float32Array(GRID_W * GRID_H);

    // Mask + visited buffers reused per frame.
    this.mask = new Uint8Array(SAMPLE_W * SAMPLE_H);
    this._visited = new Uint8Array(SAMPLE_W * SAMPLE_H);
    this._bfs = new Int32Array(SAMPLE_W * SAMPLE_H);

    this._maxPoints = 24;
    this._points = new Array(this._maxPoints);
    for (let i = 0; i < this._maxPoints; i++) {
      this._points[i] = {
        alive: false, id: -1,
        x: 0.5, y: 0.5,        // mapped projector-normalized
        rawX: 0.5, rawY: 0.5,   // raw webcam-normalized
        intensity: 0,
        cells: 0, aspect: 0, compactness: 0,
        size: 0,
        bx0: 0, by0: 0, bx1: 0, by1: 0,
        timestamp: 0,
        // smoothing state
        _smX: 0.5, _smY: 0.5,
      };
    }
    this._nextId = 1;
    this.handTracks = new HandTracks();
    this._trackEpoch = -1;
    this._trackFrames = 0;
    this._prevBlobs = []; // for id matching

    this.signal = {
      level: 0,
      centroid: { x: 0.5, y: 0.5 },
      grid: this.grid,
      gridW: GRID_W,
      gridH: GRID_H,
      delta: { x: 0, y: 0 },
      points: this._points,
    };

    this._lastCentroid = { x: 0.5, y: 0.5 };
    this._running = false;
    this._paused = false;
    this._timer = null;
    this._stream = null;
    this._ready = false;

    // Click debounce history
    this._clickHistorySize = 16;
    this._clickHistory = new Array(this._clickHistorySize);
    for (let i = 0; i < this._clickHistorySize; i++) this._clickHistory[i] = { x: 0, y: 0, expiresAt: -1 };
    this._clickCursor = 0;

    settings.subscribe((key) => {
      if (['cameraRotation','cameraFlipH','cameraFlipV','*'].includes(key) && this.projectorInput.ready) {
        this.projectorInput.disable(); this.signal.level=0; this.signal.grid.fill(0); this.signal.points.forEach(p=>p.alive=false);
        setTimeout(()=>window.location.reload(),0);
      }
      if (key === 'sampleRate' || key === '*') {
        this.sampleRate = settings.get('sampleRate');
        this.sampleInterval = 1000 / this.sampleRate;
      }
    });
  }

  get videoElement() { return this.video; }

  async start() {
    if (this._running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera API not available in this browser.');
    }
    try {
      this._stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });
    } catch (err) {
      throw new Error(this._friendlyError(err));
    }
    this.video.srcObject = this._stream;
    this.video.play().catch(() => {});
    await this._waitForVideo(2500);
    this._running = true;
    this._ready = true;
    this._tick();
  }

  _friendlyError(err) {
    const name = err && err.name;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'Camera permission was denied.';
    if (name === 'NotFoundError') return 'No camera found.';
    if (name === 'NotReadableError') return 'Camera is in use by another app.';
    return 'Could not access the camera.';
  }

  _waitForVideo(timeoutMs = 2500) {
    return new Promise(resolve => {
      let done = false;
      const finish = () => { if (done) return; done = true; this.video.play().catch(() => {}); resolve(); };
      if (this.video.readyState >= 2) return finish();
      this.video.addEventListener('loadedmetadata', finish, { once: true });
      this.video.addEventListener('loadeddata', finish, { once: true });
      this.video.addEventListener('canplay', finish, { once: true });
      setTimeout(finish, timeoutMs);
    });
  }

  pause() { this._paused = true; if (this._timer) { clearTimeout(this._timer); this._timer = null; } }
  resume() { if (!this._running || !this._paused) return; this._paused = false; this._tick(); }
  stop() {
    this._running = false;
    this._paused = false;
    this._ready = false;
    this.projectorInput.disable();
    this.projectorInput.hands.close();
    this.grid.fill(0); this.signal.level=0; this.signal.points.forEach(p=>p.alive=false);
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    if (this._stream) { this._stream.getTracks().forEach(t => t.stop()); this._stream = null; }
    this.video.srcObject = null;
  }

  /** Capture current transformed frame as the background reference. */
  captureBackground() {
    if (!this._ready || this.video.readyState < 2) return false;
    this._drawTransformedFrame();
    const img = this.ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
    this.background.capture(img);
    return true;
  }

  resetBackground() { this.background.reset(); }

  /** Returns the mask canvas (for debug preview). */
  getMaskCanvas() { return this.maskCanvas; }

  /** Returns the transformed sample canvas (for debug preview). */
  getSampleCanvas() { return this.canvas; }

  _tick() {
    if (!this._running || this._paused) return;
    const started=performance.now();
    try { this._sample(); } catch (e) { console.warn('[motion] tick error', e); }
    // Hand mode polls quickly so a new camera frame is picked up as soon as the detector is free.
    const interval=this.projectorInput.mode==='hands'?8:this.sampleInterval;
    this._timer = setTimeout(() => this._tick(), Math.max(1,interval-(performance.now()-started)));
  }

  _drawTransformedFrame() {
    CameraTransform.draw(this.ctx, this.video, SAMPLE_W, SAMPLE_H);
  }

  _sample() {
    if (!this.projectorInput.ready) return;
    if (!this._ready || this.video.readyState < 2) {
      this.grid.fill(0); this.signal.level=0; this.signal.points.forEach(p=>p.alive=false); return;
    }

    if(this.projectorInput.mode==='hands'){if(!this.setupVideo)this._sampleHands();return;}
    if(this.video.currentTime===this.projectorInput.lastTime && performance.now()-this.projectorInput.lastFrameAt<=350)return;
    this._drawTransformedFrame();
    const img = this.ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
    const data = img.data;
    const len = SAMPLE_W * SAMPLE_H;

    // Person motion inside the calibrated quadrilateral, sampled in camera space.
    const lookup = this.projectorInput.lookup;
    const activeMask = this.projectorInput.sample(this.video, data, settings.get('motionThreshold'));
    let totalActive = 0, sumX = 0, sumY = 0;
    this.grid.fill(0); this._cellAccum.fill(0);
    for (let i = 0; i < len; i++) {
      const cell = lookup.cell[i];
      const active = cell >= 0 && activeMask[i] ? 1 : 0;
      this.mask[i] = active;
      if (active) { this._cellAccum[cell]++; totalActive++; sumX += lookup.px[i]; sumY += lookup.py[i]; }
    }
    // Fill mask canvas (visible blue pixels for debug preview).
    const showMask = settings.get('showMaskPreview');
    if (showMask) {
      const maskImg = this.maskCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
      const md = maskImg.data;
      for (let i = 0; i < len; i++) {
        const o = i * 4;
        if (this.mask[i]) { md[o] = 110; md[o+1] = 200; md[o+2] = 255; md[o+3] = 220; }
        else { md[o] = 0; md[o+1] = 0; md[o+2] = 0; md[o+3] = 60; }
      }
      this.maskCtx.putImageData(maskImg, 0, 0);
    }

    // Normalize grid intensities.
    // Normalize each projector-space cell by its own camera sample count.
    for (let i = 0; i < this._cellAccum.length; i++) {
      this.grid[i] = Math.min(1, (this._cellAccum[i] / Math.max(1, lookup.counts[i])) * 1.4);
    }

    const level = Math.min(1, totalActive / (Math.max(1, lookup.area) * 0.18));
    let cx = 0.5, cy = 0.5;
    if (totalActive > 30) {
      cx = sumX / totalActive;
      cy = sumY / totalActive;
    }
    cx = this._lastCentroid.x * 0.5 + cx * 0.5;
    cy = this._lastCentroid.y * 0.5 + cy * 0.5;
    const dx = cx - this._lastCentroid.x;
    const dy = cy - this._lastCentroid.y;
    this._lastCentroid.x = cx;
    this._lastCentroid.y = cy;

    this.signal.level = level;
    this.signal.centroid.x = cx;
    this.signal.centroid.y = cy;
    this.signal.delta.x = dx * 6;
    this.signal.delta.y = dy * 6;

    // Find blobs via connected-component flood fill.
    this._findBlobs();
    for(const p of this._points){if(!p.alive)continue;const gx=Math.min(GRID_W-1,Math.floor(p.x*GRID_W)),gy=Math.min(GRID_H-1,Math.floor(p.y*GRID_H));this.grid[gy*GRID_W+gx]=Math.max(this.grid[gy*GRID_W+gx],p.intensity);}
  }

  _sampleHands(video=this.video) {
    const input=this.projectorInput, tracker=input.hands;
    tracker.submit(video);
    input.trackingHz=performance.now()-tracker.resultAt<=500?tracker.hz:0;
    input.sampleMs=tracker.ms;input.lastError=tracker.error;
    const tracks=this.handTracks;
    if(tracker.epoch!==this._trackEpoch){tracks.reset();this._trackEpoch=tracker.epoch;this._trackFrames=0;}
    if(!tracker.fresh()){tracks.reset();if(this._points.some(p=>p.alive))this._publishHands([]);return;}
    if(tracker.frames===this._trackFrames)return;
    tracks.update(mapHands(tracker.current(),this.calibrator),tracker.frameAt,{
      aspect:video.videoWidth/video.videoHeight||16/9,
      remap:(x,y,w,h)=>mapHands([{x,y,w,h}],this.calibrator)[0]||null,
    });
    this._trackFrames=tracker.frames;
    this.recorder?.result(tracker,tracks.alive());
    this._publishHands(tracks.alive().map(k=>({...k.hand,rawX:k.rawX,rawY:k.rawY,x:k.x,y:k.y,id:k.id})));
  }

  /** Preview mode: mouse positions in game space stand in for tracked hands. */
  setPointers(list) {
    this._publishHands(list.map((p,i)=>({rawX:p.x,rawY:p.y,x:p.x,y:p.y,w:.03,h:.04,radius:.06,id:i+1})));
  }

  _publishHands(found) {
    found=found.slice(0,this._maxPoints);
    this.grid.fill(0);this.mask.fill(0);
    let sx=0,sy=0;
    for(let i=0;i<this._points.length;i++){
      const p=this._points[i],h=found[i];
      if(!h){p.alive=false;p.intensity=0;continue;}
      const {x,y}=h;
      Object.assign(p,h,{_smX:x,_smY:y,alive:true,intensity:1,size:Math.max(.006,h.radius*h.radius),cells:32,aspect:1,compactness:1,bx0:h.rawX-h.w/2,by0:h.rawY-h.h/2,bx1:h.rawX+h.w/2,by1:h.rawY+h.h/2,timestamp:performance.now()/1000});
      sx+=x;sy+=y;
      // Grid-based games get the same hand-region signal, with a small hit radius.
      for(let gy=0;gy<GRID_H;gy++)for(let gx=0;gx<GRID_W;gx++){
        const dist=Math.hypot((gx+.5)/GRID_W-x,(gy+.5)/GRID_H-y);
        const k=gy*GRID_W+gx;this.grid[k]=Math.max(this.grid[k],Math.max(0,1-dist/Math.max(.12,h.radius)));
      }
    }
    const cx=found.length?sx/found.length:this._lastCentroid.x,cy=found.length?sy/found.length:this._lastCentroid.y;
    this.signal.level=found.length?Math.min(1,found.length*.5):0;
    this.signal.delta.x=found.length?(cx-this._lastCentroid.x)*6:0;
    this.signal.delta.y=found.length?(cy-this._lastCentroid.y)*6:0;
    this.signal.centroid.x=cx;this.signal.centroid.y=cy;this._lastCentroid={x:cx,y:cy};
  }

  _findBlobs() {
    const minA = Math.max(3,Math.min(settings.get('minBlobArea'), Math.round(this.projectorInput.lookup.area*.003)));
    const maxA = Math.min(settings.get('maxBlobArea'), Math.max(minA,Math.floor(this.projectorInput.lookup.area*.70)));
    const maxPts = Math.min(this._maxPoints, settings.get('maxHeads'));
    const smoothing = settings.get('blobSmoothing');

    const visited = this._visited;
    visited.fill(0);
    const mask = this.mask;
    const bfs = this._bfs;
    const w = SAMPLE_W;
    const h = SAMPLE_H;

    const found = [];
    for (let y = 0; y < h && found.length < this._maxPoints * 3; y++) {
      for (let x = 0; x < w; x++) {
        const start = y * w + x;
        if (!mask[start] || visited[start]) continue;

        let qStart = 0, qEnd = 0;
        bfs[qEnd++] = start;
        visited[start] = 1;
        let minX = x, maxX = x, minY = y, maxY = y;
        let sumX = 0, sumY = 0, area = 0;

        while (qStart < qEnd) {
          const idx = bfs[qStart++];
          const cy2 = (idx / w) | 0;
          const cx2 = idx - cy2 * w;
          area++;
          sumX += cx2; sumY += cy2;
          if (cx2 < minX) minX = cx2;
          if (cx2 > maxX) maxX = cx2;
          if (cy2 < minY) minY = cy2;
          if (cy2 > maxY) maxY = cy2;

          // 4-connected
          if (cx2 > 0)     { const n = idx - 1; if (mask[n] && !visited[n]) { visited[n] = 1; bfs[qEnd++] = n; } }
          if (cx2 < w - 1) { const n = idx + 1; if (mask[n] && !visited[n]) { visited[n] = 1; bfs[qEnd++] = n; } }
          if (cy2 > 0)     { const n = idx - w; if (mask[n] && !visited[n]) { visited[n] = 1; bfs[qEnd++] = n; } }
          if (cy2 < h - 1) { const n = idx + w; if (mask[n] && !visited[n]) { visited[n] = 1; bfs[qEnd++] = n; } }
        }

        if (area >= minA && area <= maxA) {
          const bbW = maxX - minX + 1;
          const bbH = maxY - minY + 1;
          const aspect = Math.min(bbW, bbH) / Math.max(bbW, bbH);
          const compact = area / (bbW * bbH);
          found.push({
            rawX: (sumX / area + .5) / w,
            rawY: (sumY / area + .5) / h,
            bx0: minX / w, by0: minY / h, bx1: (maxX + 1) / w, by1: (maxY + 1) / h,
            area, aspect, compact,
          });
        }
      }
    }

    // Sort by area desc and cap to maxPts
    found.sort((a, b) => b.area - a.area);
    if (found.length > maxPts) found.length = maxPts;

    // Match to previous blobs by nearest centroid for ID stability.
    const used = new Array(this._prevBlobs.length).fill(false);
    const assignments = new Array(found.length).fill(-1);
    for (let i = 0; i < found.length; i++) {
      let best = -1;
      let bestD2 = 0.04 * 0.04; // matching radius (normalized)
      for (let j = 0; j < this._prevBlobs.length; j++) {
        if (used[j]) continue;
        const p = this._prevBlobs[j];
        const dx = p.rawX - found[i].rawX;
        const dy = p.rawY - found[i].rawY;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = j; }
      }
      if (best !== -1) { used[best] = true; assignments[i] = best; }
    }

    const now = performance.now() * 0.001;
    for (let i = 0; i < this._maxPoints; i++) {
      const p = this._points[i];
      if (i >= found.length) { p.alive = false; continue; }
      const blob = found[i];
      const mapped = this.calibrator.map(blob.rawX, blob.rawY);
      mapped.x = Math.max(0, Math.min(1, mapped.x));
      mapped.y = Math.max(0, Math.min(1, mapped.y));

      // Continue ID from previous frame if matched
      let id;
      let smX = mapped.x, smY = mapped.y;
      if (assignments[i] !== -1) {
        const prev = this._prevBlobs[assignments[i]];
        id = prev.id;
        // smoothing
        const s = 1 - smoothing;
        smX = prev._smX * smoothing + mapped.x * s;
        smY = prev._smY * smoothing + mapped.y * s;
      } else {
        id = this._nextId++;
      }

      p.alive = true;
      p.id = id;
      p.rawX = blob.rawX;
      p.rawY = blob.rawY;
      p.x = smX;
      p.y = smY;
      p._smX = smX;
      p._smY = smY;
      p.bx0 = blob.bx0;
      p.by0 = blob.by0;
      p.bx1 = blob.bx1;
      p.by1 = blob.by1;
      p.size = blob.area / (SAMPLE_W * SAMPLE_H); // 0..1 fraction of frame
      p.cells = blob.area; // legacy field name (was grid cells, now pixel count)
      p.aspect = blob.aspect;
      p.compactness = blob.compact;
      // Small hands and feet must exceed original game hit thresholds.
      // Scale by calibrated area, not the entire webcam frame.
      p.intensity = Math.min(1, Math.max(.22, blob.area / Math.max(24, this.projectorInput.lookup.area * .012)));
      p.timestamp = now;
    }

    // Store current blobs for next frame's ID matching
    this._prevBlobs.length = 0;
    for (let i = 0; i < found.length; i++) {
      const p = this._points[i];
      this._prevBlobs.push({
        rawX: p.rawX, rawY: p.rawY,
        _smX: p._smX, _smY: p._smY,
        id: p.id,
      });
    }
  }

  // ---- Click debounce ----
  tryClick(normX, normY, cooldown, radius) {
    cooldown = cooldown != null ? cooldown : settings.get('clickCooldown');
    radius = radius != null ? radius : settings.get('clickRadius');
    if (!this.isClickReady(normX, normY, radius)) return false;
    this._recordClick(normX, normY, cooldown);
    return true;
  }

  isClickReady(normX, normY, radius) {
    radius = radius != null ? radius : settings.get('clickRadius');
    const now = performance.now() * 0.001;
    const r2 = radius * radius;
    for (let i = 0; i < this._clickHistorySize; i++) {
      const c = this._clickHistory[i];
      if (c.expiresAt < now) continue;
      const dx = normX - c.x;
      const dy = normY - c.y;
      if (dx * dx + dy * dy < r2) return false;
    }
    return true;
  }

  _recordClick(normX, normY, cooldown) {
    const slot = this._clickCursor;
    this._clickCursor = (this._clickCursor + 1) % this._clickHistorySize;
    const c = this._clickHistory[slot];
    c.x = normX; c.y = normY; c.expiresAt = performance.now() * 0.001 + cooldown;
  }

  // ---- Sampling helpers (unchanged API) ----
  getMotionAt(normX, normY, radius = 0.1) {
    if (normX < 0 || normX > 1 || normY < 0 || normY > 1) return 0;
    const minGx = Math.max(0, Math.floor((normX - radius) * GRID_W));
    const maxGx = Math.min(GRID_W - 1, Math.ceil((normX + radius) * GRID_W));
    const minGy = Math.max(0, Math.floor((normY - radius) * GRID_H));
    const maxGy = Math.min(GRID_H - 1, Math.ceil((normY + radius) * GRID_H));
    let total = 0, weight = 0;
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const cx = (gx + 0.5) / GRID_W;
        const cy = (gy + 0.5) / GRID_H;
        const dx = cx - normX;
        const dy = cy - normY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= radius) {
          const w = 1 - d / radius;
          total += this.grid[gy * GRID_W + gx] * w;
          weight += w;
        }
      }
    }
    return weight > 0 ? total / weight : 0;
  }

  getMotionInRect(x0, y0, x1, y1) {
    const minGx = Math.max(0, Math.floor(x0 * GRID_W));
    const maxGx = Math.min(GRID_W - 1, Math.ceil(x1 * GRID_W) - 1);
    const minGy = Math.max(0, Math.floor(y0 * GRID_H));
    const maxGy = Math.min(GRID_H - 1, Math.ceil(y1 * GRID_H) - 1);
    let total = 0, cells = 0;
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        total += this.grid[gy * GRID_W + gx];
        cells++;
      }
    }
    return cells > 0 ? total / cells : 0;
  }
}
