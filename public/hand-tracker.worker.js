// Classic worker: MediaPipe's WASM loader can use importScripts here.
let detector;
self.onmessage = async ({data}) => {
  if (data.type === 'init') {
    try {
      const root = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
      const {FilesetResolver, HandLandmarker} = await import(root + '/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('mediapipe-wasm',self.location.href).href);
      const options = delegate => ({canvas:new OffscreenCanvas(1,1),baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate},runningMode:'VIDEO',numHands:12,minHandDetectionConfidence:.3,minHandPresenceConfidence:.3,minTrackingConfidence:.3});
      let backend='GPU';
      try { detector=await HandLandmarker.createFromOptions(files,options(backend)); }
      catch { backend='CPU';detector=await HandLandmarker.createFromOptions(files,options(backend)); }
      self.postMessage({type:'ready',backend});
    } catch(e) {self.postMessage({type:'error',error:e.message||String(e)});}
  } else if (data.type==='frame') {
    const start=performance.now();
    try {
      const result=detector.detectForVideo(data.bitmap,data.timestamp);
      self.postMessage({type:'result',epoch:data.epoch,landmarks:result.landmarks,ms:performance.now()-start});
    } catch(e) {self.postMessage({type:'error',error:e.message||String(e)});}
    finally {data.bitmap.close();}
  }
};
