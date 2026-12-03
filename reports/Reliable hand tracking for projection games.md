# Make the projection invisible to the camera

Give the software about two to four focused weeks. If it then misses the targets below, buy a near-infrared camera kit for roughly $100–155 instead of tuning further. The current design asks an ordinary webcam to tell real hands from moving artwork. No commercial product found in this research does that: those with documented sensing use infrared, depth, light grids or LiDAR, and one vendor, LUMOplay, says webcams "do not work well" when facing the display ([LUMOplay](https://help.lumoplay.com/hc/en-us/articles/360002783613-Web-Cameras)). The present code also has fixable faults. It shrinks hands to about 3–10 pixels before detection, resets a button press on one missed detection, and models the projector's light too crudely. Fix those in this order: record and score test clips, give the detector more pixels per hand, add a proper tracker, then repair the artwork filter. The best licence-clean detector to try first is PINTO's Apache-2.0 YOLOX body/head/hand model. Do not plan around locking camera exposure from the page: stock Chrome on macOS almost certainly does not allow it. **Nothing recommended here has been tested on your rig.**

**How to read the evidence.** Linked claims come from pages the researchers opened, unless marked **†**, which means only a search-result summary was seen. "Code" means I checked your source for this report. "Inference" and "estimate" mark reasoning, not findings. All effort figures and pass/fail targets are my estimates. Prices were observed on 2 December 2026, and almost all are †.

## Three faults stack up in the current pipeline

**Hands arrive too small.** The estimate in the notes holds up (code). `searchTiles` cuts the crop into a 2×2 grid, each tile 60% of its width and height, and `letterbox` fits each into 192×192. From a 1920×1080 crop, each 1152×648 tile becomes 192×108. That is a scale of 0.167, and 44% of the model's input is black padding. **A hand 20–60 px wide in the camera reaches the model at 3.3–10 px**, or 2–6 px in single-pass mode. The 20–60 px range is itself an assumption that you should measure.

The crop rarely helps, because `handCrop` adds at least 20% padding per side. If the screen fills 80% of the frame, the crop is the whole frame. If it fills 40%, hands still reach only about 6–18 px. The detector's finest anchor grid has 8-px cells, so many palms are about one cell wide or smaller.

Google scopes the model to "prominently displayed hands" from a smartphone camera ([model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)). A third-party port puts its training range at under 2 m ([depthai_hand_tracker](https://github.com/geaxgx/depthai_hand_tracker)); Google publishes no distance limit.

**Misses and false hits are passed almost straight to the games.** You already match hand IDs by nearest neighbour and blend 85% new position with 15% old (code, `motionEngine.js`). There is no motion prediction, no confirmation period and no bridging of a missed detection. Button dwell is 0.14 s, and `press()` deletes its progress the first time the zone looks empty (code, `arcade.js`).

That multiplies errors. If a press needs three consecutive detections and each succeeds 60% of the time, only about 22% of attempts succeed first time. The opposite also holds: if inference takes longer than 0.14 s, one false detection persists long enough to press a button. Both are arithmetic from the code, not measurements. The 33 ms polling loop combined with a 50 ms submission gate also appears to cap tracking near 15 Hz.

**The artwork filter works near its noise floor.** Predicting the camera's view of the projection and subtracting it is an established method. Its closest published analogue ran at about 8 fps and worked only "at night or under weak constant environment light" ([Liao et al.](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)). A later learned model, with fixed camera settings, still left a whole-image error (RMSE) of about 0.088 on a 0–1 scale ([DeProCams](https://ar5iv.labs.arxiv.org/html/2003.03040)). That is about 22 of 255 grey levels, close to your tolerance of 24. The metrics differ, so treat the comparison as indicative.

Your version adds colour channels in camera-encoded values, fits its curve from one mid-grey, and corrects exposure drift with an additive offset capped at ±35 (code). Exposure changes multiply light rather than add to it. The filter also rejects a hand if **any** of up to ten recent frames explains it, which favours rejecting real hands over busy, moving art (inference).

## Software first: six steps, with a stop rule

Do step 1 before changing any algorithm. Without it, you cannot tell improvement from luck.

| Order | Change | Expected benefit | Effort | How to tell it worked |
|---|---|---|---|---|
| 1 | Record 5–10 minutes of real 1080p play, plus empty-scene clips of every game. Label hand centres on several hundred frames. Log raw detections, filter decisions and timing. | None directly; it makes every later step measurable | 1–2 days | The same clip gives the same score twice |
| 2 | Free setup changes: camera nearer and as square-on as possible, screen filling the frame, steady diffuse light on players, matte pale surface, flat artwork around targets | More pixels per hand and a cleaner signal | Half a day | Median hand width rises; recall improves on a repeat clip |
| 3 | Give the detector more pixels, then replace it | Probably the largest gain in missed hands | 3–5 days | At least 90% of labelled hands found, at no more false hits than today |
| 4 | Add a real tracker and forgiving dwell | Less flicker, fewer lost presses and one-frame ghosts | 2–4 days | Fewer than one false track per minute on empty clips; gaps under 200 ms no longer cancel a press |
| 5 | Repair the artwork filter | Fewer artwork hits without deleting real hands | 3–5 days | Few true hands rejected, reported separately from artwork rejected |
| 6 | Speed up the runtime, as far as step 3 requires | Lower delay and room for more pixels | 1–4 days | 95th-percentile inference under 33 ms; measured flash-to-response time falls |

All six cost $0 unless you need a lamp or mount. If time is short, do steps 1, 3 and 4.

**Step 3: run a resolution test before changing models.** Feed the existing palm model square crops around labelled hands at several scales. If recall jumps, resolution is the bottleneck. If not, the model is wrong for this view.

Brute-force tiling gets expensive. Covering a full 1080p frame with 384-px square tiles at 25% overlap takes 28 passes and still gives only 10–30 px hands. By contrast, one 736×1280 pass gives about 13–40 px. PINTO ships its [YOLOX-Body-Head-Hand](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/426_YOLOX-Body-Head-Hand) model at that size, as ONNX, with hand AP of 43.1 (S) and 46.5 (M) on the author's data. Small-object scores are lower, so expect improvement rather than a cure.

There is evidence that the palm model itself is weak on ordinary images. The WiLoR authors' benchmark gives MediaPipe 15.4 AP50 on COCO-WholeBody, against 62.5 for their own detector ([WiLoR](https://arxiv.org/html/2409.12259v2)). No candidate has been evaluated under projector light.

Licences decide what you can ship:

| Model | Use here | Licence position |
|---|---|---|
| PINTO YOLOX body/head/hand | First candidate | README says Apache-2.0; cleanest ready-made option |
| [RTMO](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmo) body pose | Parallel trial: wrists and ankles, no fixed person cap | Apache-2.0 code; [weights need a dataset-terms check](https://github.com/Tau-J/rtmlib) |
| [PINTO DEIMv2-Wholebody34](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34) | Offline comparison; also detects feet | Unresolved: README says Apache-2.0, but [upstream now bars commercial use](https://github.com/Intellindust-AI-Lab/DEIMv2/blob/main/LICENSE.md) |
| [PINTO YOLOv9-Wholebody25](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/459_YOLOv9-Wholebody25) | Only if GPL suits you | GPLv3 |
| Ultralytics YOLO | Avoid for closed source without a paid licence | [AGPL-3.0, including fine-tuned weights](https://www.ultralytics.com/license) |
| [WiLoR detector](https://github.com/rolpotamias/WiLoR) | Non-commercial offline yardstick; do not ship | CC-BY-NC-ND |

If ready-made models plateau, fine-tune an Apache-2.0 base such as [D-FINE](https://github.com/Peterande/D-FINE) on your own frames. Empty-scene game footage supplies free examples of "not a hand". Vendor guidance suggests at least 1,500 images and 10,000 labelled instances per class ([Ultralytics](https://docs.ultralytics.com/yolov5/tutorials/tips-for-best-training-results/)). A few hundred frames is therefore an experiment, not a promise.

**Step 4: treat tracking as a separate layer.** ByteTrack's useful idea is that strong detections start tracks, while weak ones may only extend existing tracks ([ByteTrack](https://ar5iv.labs.arxiv.org/html/2110.06864)). SORT adds a probation period that suppresses false tracks ([SORT](https://ar5iv.labs.arxiv.org/html/1602.00763)).

Reasonable starting values, all inference, are: start at a score of 0.5–0.6, extend at 0.25, require two or three hits in five frames, and bridge gaps for 150–300 ms. Match by centre distance, because a small fast hand can move more than its own width between frames. Finish with a [1€ filter](https://gery.casiez.net/1euro/), which smooths slow motion while limiting lag in fast motion. In the games, let dwell drain gradually rather than reset, and use a larger exit zone than entry zone. Show a glow under each tracked hand so players can correct themselves.

**Step 5: use cues that do not depend on the artwork.** Work in linear light, sample several grey levels, and replace the additive offset with a per-channel gain. Compare only the frames nearest the measured delay. Liao's system went further and drew an ID code into each projected frame, so that it could be matched exactly.

Then add a shadow test: "the shadow color does not depend on the projected color" ([VIRTOS](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)). A pixel that should be bright but matches your black calibration frame is probably shadowed by something real. This works only with a projector, and large body shadows on floors are untested.

**Step 6: remove known bottlenecks.** The worker pins ONNX Runtime Web 1.22 to one thread and runs each tile separately (code); [npm's current version is 1.31.1](https://www.npmjs.com/package/onnxruntime-web?activeTab=versions). Multi-threading needs a [cross-origin-isolated page](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html), so host the runtime and model files yourself. An older Google test of another runtime found threads gave a further 1.8–2.9× ([TensorFlow](https://blog.tensorflow.org/2020/09/supercharging-tensorflowjs-webassembly.html)). Try WebGPU for the larger model, but benchmark it: no browser timings for these models were found.

Delay matters most in Pong and other continuous games. In one mouse-pointing study, 75 ms of lag was measurably harmful and 225 ms degraded performance substantially ([MacKenzie & Ware](https://www.yorku.ca/mack/CHI93b.html)). Your current total is plausibly 120–250 ms (estimate). Until it falls, favour large occupancy zones over precise paddles.

**The stop rule:** after steps 1–5, run a fresh clip with new players, lighting and games. If recall stays below about 90%, or false tracks exceed one per minute, stop tuning RGB and move to infrared.

## A near-infrared kit is the cheapest fix for the root cause

The camera should see only infrared light that you supply, not the picture. The design dates back over 20 years: flood the area with infrared, put an infrared-pass filter on the camera, subtract the empty scene and find blobs ([Disney patent](https://patents.google.com/patent/US7775883B2/en)). Reactrix gave the same reason, choosing infrared "so that the video display output is not detected" ([Reactrix patent](https://patents.google.com/patent/US7259747B2/en)).

| Part | Observed price | Check before buying |
|---|---|---|
| [Arducam OV9281 USB camera](https://www.arducam.com/product/arducam-120fps-global-shutter-usb-camera-board-1mp-720p-ov9281-uvc-webcam-module-with-low-distortion-m12-lens-without-microphones-for-computer-laptop-android-device-and-raspberry-pi/) † | $49.99 | No infrared-blocking filter in the lens; free-running, since one 130° variant needs an external trigger |
| One or two [850 nm floodlights](https://www.ebay.com/p/10033800484) † | about $23–41 each | Wide beam, and same wavelength as the filter |
| [850 nm pass filter](https://www.adorama.com/zwo-ir850-1-25-inch-850-nm-ir-pass-filter/p/zzwo850ir125) † | $26 | This is a 1.25-inch astronomy part, so you must make a mount |

**Benefit.** This removes the main source of artwork false hits and drops the palm model from the main path. With the listed 70° lens at 3 m, a 9 cm hand would span about 27 px (calculated), which is ample for blob detection.

**Effort.** Allow about a day to assemble and three to five days to code (estimate). You can reuse the corner calibration and the `_findBlobs` code. You will need a camera picker, because `getUserMedia` currently requests only `facingMode: 'user'` at no more than 30 fps. You will also need true empty-scene subtraction and more than today's 128×96 sampling grid.

**What it will not do.** It sees bodies and sleeves as well as hands, and people who touch may merge into one blob. A study of an under-floor camera system noted that whole-body blobs made precise selection hard ([iGameFloor](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)). Mount the camera by the projector, looking square at the surface, not behind the players. Design for "something is in this zone". RGB hand models may also struggle on infrared images ([TU Delft](https://repository.tudelft.nl/record/uuid:11aa2386-4439-4813-a169-e42396215ea5) †). Sunlight can swamp the signal. Follow the floodlight maker's eye-safety distance, especially with children, because 850 nm light is barely visible.

**Acceptance test.** With nobody present, alternate full black, full white and your busiest game. The infrared image should change by no more than its normal sensor noise. If the picture shows through, test an infrared-blocking filter over the projector lens, as Disney's design specified. If that fails, return the kit.

### Other hardware makes sense for narrower goals

| Option | Cost | Choose it when | Main catch | Pass test |
|---|---|---|---|---|
| Phone as a better-placed webcam ([iPhone](https://support.apple.com/en-us/102546) or [Android 14+](https://source.android.com/docs/core/camera/webcam) †) | $0 if owned; about half a day | You want a placement trial before spending | Still sees the artwork; assume no exposure lock | Better recall on the same scripted session |
| Polarising film on the webcam | Price not researched; about an hour | Your display is an LCD TV | Supported for LCDs †, but not expected to work on a matte projection | Rotating the film blacks out the TV while hands stay visible |
| [RPLIDAR C1](https://www.waveshare.com/rplidar-c1.htm) † | $79.99; about 3–6 days | Wall touch or floor stepping matters more than mid-air hands | 10 Hz and [0.72° steps](https://files.waveshare.com/wiki/RPLIDAR-C1/SLAMTEC_rplidar_datasheet_C1_v1.0_en.pdf), so 2–3 points per hand at 3 m (calculated); players block one another | At least 95% of scripted touches register at the far corners |
| [Orbbec Gemini 2](https://store.orbbec.com/products/gemini-2) † depth camera | $234; about 1–2 weeks | You need height above the surface, or must ignore heads and torsos | Needs a local helper program sending positions to the page | Hand at 3 cm triggers; hand at 15 cm does not |
| [IR touch frame](https://www.newegg.com/55-no-limited-ir-touch/p/33X-0034-00001/questions) † | about $314 at 55 inches; about 1–3 days | A TV is the main display | [One report of multi-touch not reaching macOS](https://developer.apple.com/forums/thread/829408); a paid driver may be needed | All expected touches arrive on your Mac |

The LiDAR is cheaper than the infrared kit and also ignores the projection. I rank it second because it changes the input from "hand over a target" to "object crossing a thin plane". Chrome can read [serial devices](https://developer.chrome.com/docs/capabilities/serial) directly, but the JavaScript driver found was tested only on the older A1 model †.

**The notes disagree about RealSense.** One file infers that all active-infrared depth cameras are blind to projection. LUMOplay's own support page reports that the D415, D435 and D435i lack the needed filter and [can see bright projections](https://help.lumoplay.com/hc/en-us/articles/360033119953-Intel-RealSense-not-tracking-high-powered-laser-or-laser-hybrid-projectors). I trust the field report. If you choose RealSense, buy only an "f" model, such as the [D435f at $399](https://store.realsenseai.com/). Its macOS support is community-run †, so Orbbec is the better Mac choice. LUMOplay [lists the Gemini 2](https://help.lumoplay.com/hc/en-us/articles/360012200513-Supported-cameras-sensors) among its supported sensors, although its software is Windows-only. Orbbec states macOS support †.

Skip thermal cameras, radar and pressure floors for now. They cost more for less detail, track too few people, or take too much labour.

## Assume Chrome cannot lock exposure on your Mac

The two notes describe different moments in the same history. In February 2023 Chromium [added macOS exposure and white-balance controls](https://chromium.googlesource.com/chromium/src/+/dfbffb185da65a3fab8a11f2f1ee2485dcd98063) for USB (UVC) cameras. In April 2023 it [put them behind a feature that is off by default](https://chromium.googlesource.com/chromium/src/+/a2dbd2045d6825aeb9e72c6d9dc8bbeae325cf05), after crashes with unusual cameras. The [source read on 2 December 2026](https://chromium.googlesource.com/chromium/src/+/refs/heads/main/media/capture/video/mac/uvc_control_mac.mm) still has that switch off, and it needs a USB vendor and product ID to find the camera.

So the claim that a USB webcam alone gives manual exposure in Chrome is out of date. The source evidence is strong, but nobody ran the check on your Mac. Settle it in the console, once per camera, after choosing that camera as Chrome's default in its camera settings (the printed label confirms which one you got):

```js
const s = await navigator.mediaDevices.getUserMedia({video: true});
const t = s.getVideoTracks()[0];
console.log(t.label, t.getCapabilities(), t.getSettings());
t.stop();
```

A usable lock needs `exposureMode` to include `"manual"` and an `exposureTime` range. White balance needs `whiteBalanceMode` to include `"manual"`. If they are missing, the page cannot lock them. If present, apply `exposureMode` first and `exposureTime` in a second call, then confirm that brightness stays fixed when the screen goes from black to white.

This qualifies every camera recommendation:

| Camera | What to assume |
|---|---|
| Built-in MacBook camera | No lock. Use steady light, avoid full-screen brightness swings and correct gain in software. |
| iPhone through Continuity Camera | No lock from Chrome (inference: it is unlikely to use the USB control path). Treat the notes' "phone with locked exposure" as unsupported. |
| Android phone or USB webcam | No lock in stock Chrome. A native tool such as [`uvcc`](https://webrtchacks.com/bad-lighting-fix-with-javascript-webcam-exposure/) may set it outside the browser if the device offers the control. |
| OV9281 infrared camera | Same limit. Infrared still removes the artwork, but bodies entering may shift auto-exposure. Check `uvcc`, and build in gain correction regardless. |

Launching Chrome with `--enable-features=ExposeAllUvcControls` is a possible private-rig experiment. The flag spelling was inferred and never tested, and the feature was disabled because of crashes. Do not make it a user requirement.

The advice on room light also looks contradictory. Dim, constant light suits the subtraction filter, while a hand detector needs to see hands. iGameFloor needed strong ambient light for its webcams. For your RGB setup, use moderate, diffuse light that never changes during a session, and choose the level by scoring clips. For infrared, dim the room if you like, but keep sunlight out.

## Short local tests settle the biggest unknowns

The research ended early when its search budget ran out. Open-source projector projects, recent user reports and macOS camera effects were barely covered, so "none found" does not mean "none exist".

| Still unverified | Quick test | What the result decides |
|---|---|---|
| Real hand size in your camera image | Measure 30 hands across near, far and corner positions (30 min) | Under about 20 px: move the camera before changing models |
| Whether resolution or the model causes misses | Run the palm model on labelled crops at several scales (half a day) | Better tiling or a new detector |
| Whether the filter deletes real hands | Compare `rawLandmarks` with `landmarks` on labelled frames (1 hour) | Whether step 5 should come before step 4 |
| Whether PINTO's model runs fast enough in Chrome | Load it in WASM and WebGPU; time 300 frames after warm-up (half a day) | Model size and the scope of step 6 |
| Whether exposure can be locked | Run the console check above for each camera (5 min each) | Software gain correction or a true lock |
| True end-to-end delay | Flash a square and time its appearance in the camera; film hand and cursor together at high frame rate (1 hour) | Whether Pong-style games are viable |
| Whether your projector leaks 850 nm light | With the kit, run the black/white/game test (30 min) | Keep or return the kit |
| Whether the OV9281 works in Chrome on Apple Silicon at useful rates | Open it with `getUserMedia` and count delivered frames (15 min) | Keep or return the kit; the maker claims only general Mac support † |
| Whether infrared separates skin, clothes and floor | Test bare hands, dark sleeves and several players (1 hour) | Simple blobs, or infrared plus depth |

Run the first three this week. They need no purchase and could change the order of the software work.

## Conclusion

The useful shift is to stop treating this as a search for a better hand model. Your games mostly need to know that something real has occupied a large zone, steadily, for a fraction of a second. That is an easier problem than finding twelve hands in moving coloured light, and it is the one shipped systems solve.

The software work keeps its value either way. Test clips, tracking, forgiving dwell and occupancy-based games all carry over to infrared, LiDAR or depth. The projection-subtraction filter does not, so give it the tightest time limit. If you already know you will ask players to install hardware, do steps 1 and 4, skip the filter work, and order the infrared kit now.
