# Afterglow guide

Setup, calibration, controls and how the parts work. For what Afterglow is and why, see the [README](../README.md).

Runs on a MacBook with its webcam and a projector or TV.

## Start

```sh
npm install
npm run dev
```

Open the local URL shown by Vite (normally http://localhost:5173) in Chrome. Mirror your display to the TV or projector (or use extended display with the browser on the projector), enter fullscreen, and click **Start setup**. No popup or second display is required. Allow camera access. Aim the built-in camera at the full projection and keep enough ambient lighting to see hands.

**Preview games** on the welcome screen opens the gallery without the camera or calibration, after a confirmation. The mouse acts as a hand; Shift-click leaves a second hand in place. Use the top edge of the window or H for the menu.

## Desktop app

`desktop/` wraps the same build as a Mac app, so people can play without Node.js, Chrome or a terminal. To make it:

```sh
npm install
npm --prefix desktop install
npm --prefix desktop run mac
```

This writes two disk images to `desktop/release/`: `arm64` for Apple silicon Macs (M1 and later) and `x64` for Intel Macs. They need macOS 13 or later. `npm --prefix desktop start` runs the app without packaging it.

To release a new version, change `version` in `desktop/package.json`, commit, then push a matching tag such as `v0.1.0`. GitHub builds both disk images and publishes them with the text in `desktop/release-notes.md`.

**Installing it:** open the disk image, drag Afterglow to Applications and open it. Allow the camera when macOS asks.

The app isn't signed with an Apple developer certificate, so macOS blocks a downloaded copy the first time. Try to open it once, then go to **System Settings > Privacy & Security**, scroll down and choose **Open Anyway**.

The games and the standard hand detector are inside the app and work offline. The older compatibility detectors still download their models.

## Four-step calibration wizard

1. **Prepare:** check the camera view and clear the play area. Click **Find my screen**. Afterglow displays three complementary pairs of coded corner markers to identify the actual screen in the camera image. The scan takes around six seconds. It estimates a perspective mapping from the marker centers and extrapolates to the outer screen corners. If a marker is missing, ambiguous, or the screen is partly outside the camera, it asks you to retry or select the corners manually.
2. **Find screen:** verify the green outline over a frozen camera image of the projected border. You can adjust manually, retry the scan, or use saved corners from the same camera and display configuration. Manual clicks use a frozen image, avoiding the recursive webcam-in-webcam view on a mirrored display.
3. **Learn screen:** leave the play area empty. Afterglow displays eight known colors (black, three grays, white, red, green, blue) to estimate the screen's spatial color response and contrast. Two further brightness transitions estimate display-to-camera delay. The hand detector then uses those measurements to compare suspected hands with actual projected game frames. The first use may take longer while downloading the model. If the measured delay is unreliable, the filter uses its default estimate. Avoid looking directly at a projector beam; keep people sensitive to brightness changes away during calibration.
4. **Test & play:** a glowing circle asks for a hand. Hold still on it until the ring fills; it turns green and the circle moves on, three spots in all. A blue ring follows every hand Afterglow can see, and the text says what to try if it sees none. Click to stop early. Technical numbers are under **Tracking details**. You can play anyway if the check does not finish.

Corner geometry, output size, camera identity/resolution and detector/filter preferences are saved locally when you start games. Matching saved corners can be reused, but auto-detection is the default. Camera frames, color response and measured delay are recalibrated each session, not persisted. Always verify the outline if the camera or projector moved.

Move the mouse to show the control menu (it hides after inactivity). **All games** opens the gallery; **Relearn screen** opens the wizard with the option to reuse saved corners; **Reset calibration** deletes saved corners and opens the wizard. **Settings** opens debugging, **Sound** toggles effects. H opens home; C resets calibration, S opens settings, left/right arrows switch titles during play. Tracking pauses while the gallery/menu/debug camera overlay is visible to prevent UI artwork from registering as hands; it resumes after the screen settles. Disable camera preview in Settings if gameplay is paused. If fullscreen dimensions change, restart setup.

## Projection feedback suppression

A lower hand confidence threshold (25% default) retains small candidates. The filter compares their camera pixels to rendered game frames from around the measured camera/projector delay, using calibrated perspective and a linear-light color model. Exposure changes are corrected as a per-channel gain, and dark areas use a tighter tolerance so dim hands are kept. Candidates explained by projected artwork are rejected. Physical foreground differences can pass. The artwork-rejection slider controls tolerance: higher rejects more, lower retains subtle hands. Disable the filter temporarily only to compare detector behavior. If lighting changes, relearn screen. This is experimental with ordinary RGB webcams: shadows, clipped/saturated camera channels, poor corner alignment, reflections, blur and exposure changes can still cause misses or false positives. No depth or actual wall-touch sensor is available.

## Game gallery and visual upgrade

The gallery opens any title with one click. The [README](../README.md#the-games) describes them.

Bubble Reef, Paper Fish, Maze Rescue, Memory Match, Four in a Row and Block Drop were cut because they did not meet the standard. Their modules remain in `src/games`.

### Flagship experiences

`src/experiences` holds every title; `src/cinema` holds what they share: the HDR renderer with bloom, a GPU fluid simulation, hand smoothing and a generative score. Set `static cinematic = true` to turn off the generic ripples, shadows and labels. They have no score and no losing: simple actions feed one shared world that changes.

Assets: sea creatures are Quaternius' CC0 Animated Fish Pack. The hill spirit and plants were modelled for this app in Blender (`assets-src/afterglow.blend`), and the backdrops were painted with Gemini. Paper Trail's cut-outs are original Gemini paper-collage sheets, cut apart into `public/art/trail`; its rules live in `paperTrailStory.js` with no graphics, so tests play the whole story. Wet Paint's pages are matched Gemini sets: a colour painting, its ink drawing and a depth map.

### Rules for new or changed games

- **Reach:** anything a child must touch stays below the top third (`src/core/reach.js`, enforced by `tests/reach.test.mjs`). Only targets meant to make them jump go above it.
- **Picking one of several things:** use `pick()` in `arcade.js`. Hands cross other targets on the way, so only a hand that pauses for 0.8 s picks. Use `press()`/`zone()` only where passing over a target is harmless.

## Technical notes

Detector: YOLOX-Body-Head-Hand nano (Apache-2.0, `public/models`), run by ONNX Runtime Web on WebGPU in a worker, with a multi-threaded CPU fallback. The default 960 px model takes about 28 ms per frame on an M1; "more detail" uses 1280 px at about 56 ms. The earlier palm model and MediaPipe landmarks remain as fallbacks. CPU threads need the COOP/COEP headers set in `vite.config.js`, so a production host must send them too. Webcam images are processed locally.

Tracking: `src/core/handTracks.js` confirms new hands over several detections, matches by predicted position, bridges dropouts of about 0.2 s and smooths with a 1€ filter.

## Measuring tracking

`tests/harness/tracking.mjs` runs calibration and real detection against a simulated camera and projector. Put a photo of a person with both hands visible at `tests/harness/person.jpg` (not included) and install `playwright-core` to use it.

1. During a game press **R** to start and stop a recording (a red dot shows). It saves a JSON file containing camera images; treat it as private.
2. With `npm run dev` running, open `/lab.html` and load the file. Click every real hand in each frame.
3. **Score this clip** shows what the detector found, what survived the artwork filter and what reached the games. **Re-run all detectors** compares models on the same frames.

Also record a clip with nobody in view: every hand in it is false.

References: https://github.com/PINTO0309/PINTO_model_zoo/tree/main/426_YOLOX-Body-Head-Hand ; https://huggingface.co/opencv/opencv_zoo/tree/main/models/palm_detection_mediapipe ; https://onnxruntime.ai/docs/tutorials/web/deploy.html ; https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker

## Verification

`npm test` covers calibration, detector decoding, tracking, the artwork filter, scoring, reach limits and game mechanics. The full calibration-to-game path has been run in Chrome with a simulated camera and projector. It has not been measured with a real projector and players; use the steps above for that.
