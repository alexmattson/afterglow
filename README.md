# Wiggle

Webcam-driven motion mini-games. 8 playful scenes, one shared frame-difference motion engine, vanilla JS + Canvas 2D, no ML libraries.

Built mobile-first. Wraps to an Android APK with Capacitor without a code rewrite.

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:5173` on the same machine. The camera works on `localhost` and on HTTPS hosts; **plain `http://<lan-ip>` will not grant camera permission on Android.** To test on a phone, deploy `npm run build` output to any HTTPS host (Netlify, Vercel, GitHub Pages, Cloudflare Pages) or use an HTTPS tunnel.

## Controls

- **Tap** the arrow in the top-left or top-right corner to switch games.
- **Wave** your hand in either top corner for ~0.7 s — a glow fills as you charge — to switch hands-free. A cooldown after each switch prevents accidental skips during gameplay.
- **Long-press (≈1.5 s)** the bottom-left area to hide or re-show the camera preview. The motion engine keeps running regardless of preview visibility.
- **Long-press the top centre** to open the small settings panel (sound on/off, sensitivity).

## The 8 games

1. **Flower Grow** — keep moving and a flower blooms from seed to full bloom.
2. **Fish Swim** — fish dart away from local motion. Calm aquarium.
3. **Pop the Balloons** — wave over balloons to pop them. Combo multiplier.
4. **Blow Out the Candles** — sustained motion near a candle extinguishes it.
5. **Catch the Fireflies** — scatter fireflies toward the jar in the corner.
6. **Whack-a-Critter** — 30 second timed round. Hit critters as they pop up.
7. **Soccer Striker** — kick the ball into the goal. Motion direction → impulse.
8. **Magic Sparkle Trail** — zen mode. Paint with movement.

## Architecture

- `src/motion/motionEngine.js` — the only camera consumer. Frame-difference on a downscaled 128×96 canvas at ~18 Hz. Exposes a single read-only signal: `level`, `centroid`, `grid` (16×12), `delta`.
- `src/core/gameLoop.js` — `requestAnimationFrame` loop with dt clamping. Decoupled from the motion sampling timer.
- `src/core/particlePool.js` — single pre-allocated pool (~600 particles). Games never `new` per frame. Pool auto-degrades when fps drops.
- `src/core/sceneManager.js` — owns the active game. Fully tears down on switch — no orphaned timers, no growing arrays.
- `src/core/audio.js` — procedural Web Audio sfx, no audio assets.
- `src/ui/cameraPreview.js` — bottom-left PiP, long-press toggle, mirrored.
- `src/ui/navArrows.js` — tap-or-wave nav with charge-up + post-switch cooldown.
- `src/ui/hud.js` — minimal score/timer overlay (per game).
- `src/games/*.js` — one file per game. Each implements `init/update/render/destroy/resize`.

### Performance budget (targets)

| Metric | Target | Floor |
|---|---|---|
| Cold load | < 3 s | 5 s |
| Frame rate | 60 fps | 30 fps |
| JS heap | < 90 MB | 130 MB |
| Motion sample cost | < 4 ms | 8 ms |
| Gzipped bundle | < 400 KB | 700 KB |

The motion engine and particle pool are the two pieces to keep an eye on. The sample loop is allocation-free; the particle pool sweeps a flat array.

## Android APK (Capacitor)

This project is preconfigured for Capacitor. Install the optional deps and run:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/preferences
npm run build
npx cap add android
npx cap copy android
npx cap open android
```

Then in Android Studio, build the APK as usual.

You will need to:

- Add `<uses-permission android:name="android.permission.CAMERA" />` to `android/app/src/main/AndroidManifest.xml`.
- Lock the activity to portrait: `android:screenOrientation="portrait"` on the main `<activity>`.
- (Optional) Wire `@capacitor/preferences` into `cameraPreview.js` and the per-game `readBest/writeBest` helpers to persist toggle + best scores natively. The current code uses `localStorage` which works fine inside the WebView but Preferences survives clears better.

## Notes

- Built for vanilla JS + Canvas 2D. No framework, no game engine.
- No machine-learning or vision libraries. Motion = frame difference, period.
- All art is procedural (gradients + `Path2D`). The total asset footprint is the source code.
- Auto-calibration nudges the motion threshold up/down gently based on average motion, so noisy cameras and dim rooms both work.
