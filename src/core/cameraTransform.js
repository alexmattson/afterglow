// cameraTransform.js — applies rotation + flip to the webcam frame before
// detection/sampling. Owns no state besides what settings provides.

import { settings } from './settings.js';

export class CameraTransform {
  /**
   * Draw `video` into `targetCtx` (assumed sized to w×h), applying current
   * rotation/flip settings centered on (w/2, h/2). The drawn frame is what
   * the motion detector samples.
   */
  static draw(targetCtx, video, w, h) {
    const rot = settings.get('cameraRotation') | 0; // 0/90/180/270
    const flipH = !!settings.get('cameraFlipH');
    const flipV = !!settings.get('cameraFlipV');

    targetCtx.save();
    targetCtx.translate(w / 2, h / 2);
    if (rot) targetCtx.rotate((rot * Math.PI) / 180);
    targetCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    // For 90/270 rotations the source needs to be drawn with swapped w/h
    if (rot === 90 || rot === 270) {
      targetCtx.drawImage(video, -h / 2, -w / 2, h, w);
    } else {
      targetCtx.drawImage(video, -w / 2, -h / 2, w, h);
    }
    targetCtx.restore();
  }
}
