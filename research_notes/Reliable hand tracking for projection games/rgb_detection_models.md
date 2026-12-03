# RGB ML models for detecting small, distant hands (or wrists / arms / bodies) from one webcam in real time — state as of 2 Dec 2026

Reading conventions for these notes:
- "(fetched)" = I read the page/PDF itself. "(search snippet)" = the fact came from a search-result summary of that URL and I did not open the page; treat as less certain.
- "UNVERIFIED" = from memory or indirect evidence, not backed by a source I read in this session.
- Research was cut short: the web-search budget ran out and several fetches failed (arXiv, ai.google.dev, deepwiki). Unanswered items are listed under each "Gaps" heading and consolidated at the end.

---

## 1. Documented operating limits of MediaPipe's palm detector / HandLandmarker; evidence beyond ~1–2 m; newer Google hand models

### Takeaway
Google's own model card scopes MediaPipe Hands to "prominently displayed hands" from a smartphone camera in mobile-AR use, with a 192×192 detector and a 224×224 landmark model; Google publishes no maximum distance, but practitioners put the palm detector's useful range at under ~2 m, and an independent benchmark shows it collapsing on small in-the-wild hands (AP50 15.4 vs 62.5 for a modern detector). No new or "full-range" hand detection model was shipped in MediaPipe/LiteRT through v1.2.3 (Nov 2026).

### Cited Findings
- Intended use is "Predicting landmarks within the crop of prominently displayed hands in images or videos captured by a smartphone camera"; domain is mobile AR, gesture recognition, hand control. (fetched) — [MediaPipe Hands model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)
- Out-of-scope uses explicitly include "Counting the number of hands in a crowd" and hands with gloves, occlusion, held objects or decoration. (fetched) — [MediaPipe Hands model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)
- Stated limitations: "trained on limited datasets and is meant for experimental usage"; not tested in in-the-wild conditions "including low-end devices, low light, motion blur"; quality "can degrade in extreme conditions". (fetched) — [MediaPipe Hands model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)
- Training images were mostly captured on front and back smartphone cameras through an AR application. The card gives no distance or minimum-hand-size figure. (fetched) — [MediaPipe Hands model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)
- Detector: single-shot detector, input 192×192×3, output 2016×18 anchor tensor. Tracker: regression model on a 224×224×3 crop. Licence Apache 2.0. (fetched) — [MediaPipe Hands model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)
- BlazePalm design: detects palms rather than hands; hands span a ~20× scale range relative to the frame; square anchors; encoder-decoder feature extractor for small objects; focal loss; reported AP 95.7% (86.22% baseline) on Google's own data. Landmark model trained on ~30K real images plus synthetic renders. (fetched) — [Google Research blog, hand tracking](https://research.google/blog/on-device-real-time-hand-tracking-with-mediapipe/)
- Docs: palm detection default confidence 0.5; in video mode palm detection is only re-run when the landmark model loses the hand. (search snippet) — [Hand Landmarker guide](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker)
- Docs list a single HandLandmarker (full) bundle, 192×192 / 224×224, float16, marked "Latest". (search snippet) — [Hand Landmarker guide](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)
- MediaPipe releases up to v1.2.3 (11 Nov, marked Latest; v1.0.0 on 28 Jul) contain API migrations, LiteRT upgrades and bug fixes for hand/pose/holistic tasks; no release note mentions a new palm/hand detection model. A "full-range face detector" is mentioned, but nothing equivalent for hands. (fetched; the page omits years) — [MediaPipe releases](https://github.com/google-ai-edge/mediapipe/releases)
- Third-party statement: "The palm detector model from Google Mediapipe was trained to detect hands that are less than 2 meters away from the camera"; padding makes it worse; the project recommends its body-first workaround "when the person can be at more than 1.5 meter from the camera". (fetched; not a Google source) — [geaxgx/depthai_hand_tracker](https://github.com/geaxgx/depthai_hand_tracker)
- Forum practitioner: the model was "trained pretty close to the camera"; lowering thresholds and cropping to where hands are larger helps. (search snippet, anecdotal) — [TouchDesigner forum](https://forum.derivative.ca/t/mediapipe-hand-tracking-issues/493236)
- Motion-capture project: with the Tasks API, HandLandmarker runs on the full frame and, because hands are a small share of a full-body frame, detection rate "drops significantly" versus the old Holistic pipeline. No numbers given. (fetched) — [freemocap/skellytracker PR #85](https://github.com/freemocap/skellytracker/pull/85)
- Independent hand-detection benchmark (AP50 / mAP): MediaPipe 15.43 / 3.72 on COCO-WholeBody, 8.72 / 1.80 on Oxford-Hands, 53.09 / 12.01 on WHIM; the paper says popular detectors such as MediaPipe and OpenPose "fail significantly to detect multiple hands and challenging poses". (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- Long-range gesture work reports that prior vision-based gesture recognition topped out around 7 m, and reaches 25 m only by detecting the person first, cropping, and super-resolving. (search snippet) — [URGR paper](https://arxiv.org/abs/2311.15361)

### Inferences
- From reading the current implementation's tiling code: "detail" mode uses a 2×2 grid of tiles each 60% × 60% of the cropped frame, letterboxed to 192×192. On a 1920-px-wide crop each tile is ~1152 px wide, a scale of ~0.17, so a 20–60 px hand reaches the model at roughly 3–10 px (2–6 px in single-pass mode). The 2016 anchors are 24×24 and 12×12 grids, i.e. the finest cell is 8 px. The detector is being asked to find palms smaller than one anchor cell. This alone plausibly explains most misses and why a low threshold (0.25–0.28) produces false positives on artwork.
- If the "~20× scale span" is read against a 192-px input, the smallest designed-for hand is on the order of 10 px at the model input (~5% of the frame side). Hands at 1–3% of frame width are outside the design envelope unless tiles are a few hundred pixels wide.
- More tiles of the same model would improve scale, but the WiLoR benchmark suggests the palm model also generalises poorly to unusual views, so replacing the model is likely worth more than re-tiling it.

### Gaps
- No Google-authored statement of maximum distance or minimum hand size was found; the "2 m" figure is third-party.
- I could not open the BlazePalm paper (arXiv 2006.10214) for detector training-set details.
- I did not find a google-ai-edge GitHub issue that specifically discusses far-hand limits.

---

## 2. Alternative hand detectors that handle small hands better (YOLO-family, DETR-family, pipeline detectors, benchmarks, licences)

### Takeaway
The strongest ready-made, browser-plausible options are PINTO0309's multi-class body-part detectors (hand, left/right hand, foot, wrist, ankle, body in one pass; ONNX; 640×640 or larger), and WiLoR's 7 MB / 25 MB YOLO-style hand detector, which is the best-documented but non-commercial. Licensing is the main trap: Ultralytics models are AGPL-3.0 including fine-tuned weights, and DEIMv2 upstream now carries a custom non-commercial licence.

### Cited Findings
**PINTO0309 DEIMv2-Wholebody34 (model 472)**
- 34 classes including body, hand, hand_left, hand_right, wrist, foot, ankle, elbow, shoulder, knee, head orientation classes (including back views). (fetched) — [PINTO 472 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34)
- Variants and overall AP@.5:.95: Atto 320×320 18.9; Femto 416×416 25.4; Pico 640×640 36.9; N 640×640 39.4; S 640×640 54.3; X 640×640 54.7–54.9. (fetched) — [PINTO 472 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34)
- Per-class AP (Hand / Foot / Wrist / Ankle / Body): Pico 0.445 / 0.326 / 0.159 / 0.178 / 0.534; N 0.486 / 0.370 / 0.171 / 0.197 / 0.574; S 0.675 / 0.528 / 0.316 / 0.349 / 0.678; X ≈ 0.669 / 0.548 / 0.338 / 0.355 / 0.689. Small-object AP is 0.351 (S) and 0.195 (Pico). (fetched) — [PINTO 472 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34)
- Training data: COCO-Hand plus CD-COCO distortions plus the author's own data, all re-annotated by hand (1,034,735 annotations); dataset not published. The author claims strong resistance to motion blur, noise, backlight and halation, and says comparisons with other datasets are not reliable. README states Apache 2.0. ONNX only; download via `download.sh` / `url.txt`; no latency or file sizes given. (fetched) — [PINTO 472 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34)
- Upstream DEIMv2 (COCO versions): Atto 0.5M params / 0.8 GFLOPs; Femto 1.0M / 1.7; Pico 1.5M / 5.2; N 3.6M / 6.8; S 9.7M / 49.5; X 50.3M / 200. Atto–N use HGNetv2; S/M use ViT-Tiny distilled from DINOv3; L/X use DINOv3-S. (fetched) — [DEIMv2 repo](https://github.com/Intellindust-AI-Lab/DEIMv2)
- LICENCE CONFLICT: the upstream `LICENSE.md` is now a custom "DEIMv2 License", copyright 2026, stating "No rights are granted for Commercial Use"; weights are covered. (fetched twice) — [DEIMv2 LICENSE.md](https://github.com/Intellindust-AI-Lab/DEIMv2/blob/main/LICENSE.md); contradicted by mirrors and derived weights that still list Apache-2.0 (search snippet) — [LibreYOLO DEIMv2 weights](https://huggingface.co/LibreYOLO/LibreDEIMv2femto)
- DINOv3 uses a custom Meta licence (royalty-free use/modify/distribute grant, redistribution only under the same agreement, prohibited military and similar end uses); it does not mention commercial use explicitly. (fetched) — [DINOv3 LICENSE.md](https://github.com/facebookresearch/dinov3/blob/main/LICENSE.md)

**PINTO0309 YOLOX-Body-Head-Hand (model 426)**
- 3 classes. Hand AP: N 33.6, T 39.0, S 43.1, M 46.5, L 48.1, X 49.5; small-object AP 0.278 (N) to 0.389 (X). Files at 128×160, 256×320, 384×640, 480×640, 736×1280. ONNX (with or without embedded NMS) and TFLite float32/float16/INT8. Trained on re-annotated COCO-Hand (14,667 images; 18,087 hand labels). README states Apache 2.0 and says recognition improved "at short, medium, and long distances". (fetched) — [PINTO 426 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/426_YOLOX-Body-Head-Hand)
- YOLOX upstream is Apache-2.0; Nano 0.91M params at 416, Tiny 5.06M at 416, S 9.0M at 640. (fetched) — [YOLOX repo](https://github.com/Megvii-BaseDetection/YOLOX)

**PINTO0309 YOLOv9-Wholebody25 (model 459)**
- 25 classes including Hand, Hand_Left, Hand_Right, Foot. Hand mAP50 / mAP50-95: N 0.516 / 0.272; T 0.670 / 0.401; S 0.767 / 0.500; C 0.804 / 0.577; E 0.840 / 0.638. Foot: N 0.462 / 0.236 to E 0.835 / 0.590. Any export resolution (examples 480×640, 736×1280). Folder is GPLv3. (fetched) — [PINTO 459 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/459_YOLOv9-Wholebody25)

**WiLoR hand detector**
- Anchor-free one-stage DarkNet + PANet detector predicting box, handedness and keypoints; trained on WHIM, >2M auto-labelled in-the-wild images from >1,400 YouTube videos, ego- and exo-centric. Two sizes: S 7 MB (~175 FPS on RTX 4090) and M 25 MB (138 FPS). (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- Benchmark (AP50 / mAP) on COCO-WholeBody, Oxford-Hands, WHIM: WiLoR-S 46.96/18.56, 75.21/38.16, 91.80/46.50; WiLoR-M 62.48/25.97, 82.64/48.98, 96.06/53.79; ContactHands (819 MB, 3 FPS) 50.29/16.67, 70.02/36.41, 93.42/49.44; ViTDet (1400 MB, 1 FPS) 41.64/13.21, 67.56/29.77, 84.76/35.42; OpenPose 37.05/9.06, 20.74/4.41, 76.8/34.25. (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- Weights: `detector.pt` at `huggingface.co/spaces/rolpotamias/WiLoR/resolve/main/pretrained_models/detector.pt`; loaded via the Ultralytics library; models are CC-BY-NC-ND. (fetched) — [WiLoR repo](https://github.com/rolpotamias/WiLoR)

**Other released hand detectors**
- HaGRIDv2: 1,086,158 FullHD images, 65,977 subjects, gestures shown "at a distance of 0.5 to 4 meters", mostly indoor with varied lighting. Released hand detectors: YOLOv10x (mAP 88.8) and YOLOv10n (87.9). Dataset under a CC BY-SA 4.0 variant; no model licence stated; ONNX not mentioned. (fetched) — [hukenovs/hagrid](https://github.com/hukenovs/hagrid)
- Bingsu/adetailer: hand_yolov8n (mAP50 0.767), hand_yolov8s (0.794), hand_yolov9c (0.810), trained on Roboflow AnHDet and hand-detection-fuao9 for "2D / realistic" (anime and real) images; card tag apache-2.0, created with the Ultralytics library. (fetched) — [Bingsu/adetailer](https://huggingface.co/Bingsu/adetailer); a mirror declares agpl-3.0 (search snippet) — [JCTN mirror](https://huggingface.co/JCTN/adetailer/blob/main/README.md)
- MMPose RTMDet-nano hand detector: 320×320, AP 76.0, 0.31 GFLOPs, ONNX zip at `download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/rtmdet_nano_8xb32-300e_hand-267f9c8f.zip`. (fetched) — [MMPose RTMPose project](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose); [rtmlib](https://github.com/Tau-J/rtmlib)
- 100DOH detector: Faster R-CNN X101-FPN, 90.3% box AP on 100DOH; Hands23 detector on Detectron2 (257K images, 401K hands). Both heavy two-stage models. (search snippet) — [hand_detector.d2](https://github.com/ddshan/hand_detector.d2); [hands23_detector](https://github.com/EvaCheng-cty/hands23_detector)
- HaMeR is MIT-licensed and bundles ViTPose and Detectron2 code; a later paper costs the ViTPose+HaMeR pipeline at (484·P + 244·H) GFLOPs for P people and H hands. (fetched README; search snippet for FLOPs) — [HaMeR repo](https://github.com/geopavlakos/hamer); [HandOS](https://arxiv.org/abs/2412.01537)
- Ultralytics Hand Keypoints dataset: 26,768 images annotated with MediaPipe, CC BY-NC-SA 4.0; no pretrained hand-keypoint weights, only a training recipe. (fetched) — [Ultralytics hand-keypoints](https://docs.ultralytics.com/datasets/pose/hand-keypoints/)

**General-purpose detector bases and licences**
- YOLO26: n 2.4M params, 40.9 mAP, 38.9 ms CPU ONNX; s 9.5M, 48.6, 87.2 ms; NMS-free head optional; STAL label assignment aimed at small objects (no small-object numbers given). AGPL-3.0 or Enterprise. (fetched) — [YOLO26 docs](https://docs.ultralytics.com/models/yolo26/)
- P2 small-object heads for YOLO26 ship only as YAML, with no pretrained weights; release date sources disagree (Sept vs Oct 2025). (search snippet) — [YOLO26 docs](https://docs.ultralytics.com/models/yolo26/)
- "All Ultralytics YOLO trained models fall under the AGPL-3.0 License by default", including fine-tuned and from-scratch weights; commercial, closed-source or internal business use needs an Enterprise licence. (fetched) — [Ultralytics licence](https://www.ultralytics.com/license)
- Ultralytics export list includes ONNX, LiteRT (.tflite) and Core ML; TF.js is not in the current list. (fetched) — [Ultralytics export docs](https://docs.ultralytics.com/modes/export/)
- YOLO27 is announced but "not yet available"; preliminary YOLO27n 42.6 mAP (3.0M params), with a design change that keeps a fine prediction map for small objects. (fetched) — [YOLO27 docs](https://docs.ultralytics.com/models/yolo27)
- D-FINE: Apache-2.0; N 4M params / 42.8 AP / 7 GFLOPs; S 10M / 48.5 / 25; ONNX export script; COCO-format custom training. (fetched) — [D-FINE repo](https://github.com/Peterande/D-FINE)
- RF-DETR: Apache-2.0 for Nano (30.5M params, 384×384, 48.4 AP), Small (512), Medium (576), Large (704), all Seg sizes, and a Keypoint preview; Atto/Femto/Pico/XL/2XL are under Roboflow's PML 1.0. Exports to ONNX, TFLite/LiteRT, Core ML. (fetched) — [RF-DETR repo](https://github.com/roboflow/rf-detr); [RF-DETR exports](https://rfdetr.roboflow.com/latest/exports/)
- LibreYOLO: MIT-licensed training/inference library covering YOLOX, YOLOv9, RF-DETR, D-FINE with ONNX export; pretrained weights keep upstream licences. (search snippet) — [libreyolo on PyPI](https://pypi.org/project/libreyolo/)

### Inferences
- PINTO's detectors are the only found models that are (a) trained deliberately on small, blurred, back-view and partially visible bodies, (b) output hands and feet and bodies together, and (c) ship as ONNX at wide resolutions. Their AP numbers are on the author's own hard validation set and cannot be compared with WiLoR or HaGRID numbers.
- For DEIMv2-Wholebody34, the jump from N (hand AP 0.49) to S (0.68) coincides with the switch to the DINOv3-distilled backbone and roughly 7× the FLOPs. N/Pico are the WASM-class options; S probably needs WebGPU.
- Licence-clean ranking for a product: YOLOX-based PINTO model and D-FINE / RF-DETR-Nano / YOLOX fine-tunes (Apache-2.0) > PINTO DEIMv2 N/Pico (PINTO says Apache-2.0, upstream now non-commercial; unclear which applies to weights trained before the change) > YOLOv9 (GPLv3) > Ultralytics (AGPL) > WiLoR (NC-ND).
- HaGRID and adetailer hand detectors are trained on gesture-posed or illustration-style hands and are unlikely to cover back-of-hand, overhead views; RTMDet-nano hand at 320 px has the same input-scale problem as the palm detector. These are low-priority.
- WiLoR's detector is best used as a yardstick or offline teacher, not shipped.

### Gaps
- No evidence found that any of these ONNX graphs has been run in ONNX Runtime Web; DETR-style graphs should be checked for unsupported ops. UNVERIFIED.
- No file sizes or browser latencies for PINTO models.
- I could not check whether PINTO has released a newer wholebody/hand model after 472, or confirm other families in the zoo (RT-DETRv2-, DEIM-Wholebody28).
- YOLOv10 upstream licence (AGPL-3.0, UNVERIFIED from memory), and the training set of the RTMDet-nano hand model (OneHand10K per the MMPose table as summarised; a search snippet said Halpe) are not confirmed.
- No dedicated published benchmark for hands under ~32 px was found beyond the WiLoR table and PINTO's AP-small.

---

## 3. Body / whole-body pose as a proxy (wrists, ankles/feet)

### Takeaway
Body pose is the better-conditioned problem at this scale because a person is roughly ten times larger than a hand, and multi-person models with no person cap exist under permissive licences (RTMO, RTMPose) with ONNX weights. Google's browser-native options are documented for different conditions: MoveNet MultiPose is capped at 6 people and "most suitable" at 3–6 ft; BlazePose is single-person and assumes a visible head.

### Cited Findings
- MoveNet MultiPose Lightning: detects "up to 6 people"; "Most suitable for detecting the pose of multiple people who are 3ft ~ 6ft away from a device's webcam"; targets fitness movement; input is dynamic (H, W multiples of 32, larger side recommended 256, size trades speed for accuracy); COCO training images with three or more people were filtered out; average OKS on COCO val is only 0.39–0.47 versus 0.78–0.93 on its fitness set; 24–40 ms at 256×256 on 2019-era laptop GPUs in TF.js. (fetched) — [MoveNet MultiPose model card](https://storage.googleapis.com/movenet/MoveNet.MultiPose%20Model%20Card.pdf)
- TF.js API: `multiPoseMaxDimension` default 256, recommended range 128–512; built-in tracking; 54 FPS WebGL on a 2019 15" MacBook Pro; speed is independent of the number of people. (fetched) — [tfjs-models MoveNet README](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection/src/movenet)
- BlazePose's person detector is a face detector used as a proxy, on the assumption that "the head should be visible for our single-person use case"; 33-keypoint topology adds hand and foot points; trained for fitness, yoga, dance. (fetched) — [Google Research blog, BlazePose](https://research.google/blog/on-device-real-time-body-pose-tracking-with-mediapipe-blazepose/)
- BlazePose model card says it tracks only one person; Pose Landmarker has a `num_poses` option (default 1); the Holistic paper's evaluation used single persons at 2–4 m. (search snippets) — [Pose Landmarker guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker); [BlazePose GHUM Holistic paper](https://arxiv.org/abs/2206.11678)
- RTMO (one-stage, no separate person detector), body7-trained, COCO AP: t 416×416 57.4; s 640×640 68.6; m 72.6; l 74.8. ONNX zips under `download.openmmlab.com/mmpose/v1/projects/rtmo/onnx_sdk/` (e.g. `rtmo-s_8xb32-600e_body7-640x640-dac2bf74_20231211.zip`). Latency 8.9 / 12.4 / 19.1 ms for s / m / l on a V100. "RTMO runs faster than RTMPose on images with more than 4 persons." (fetched) — [MMPose RTMO project](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmo)
- RTMPose top-down, 256×192 crops: t 3.34M params, 0.36 GFLOPs, 3.2 ms on i7-11700 ONNX Runtime; s 5.47M, 0.68, 4.48 ms; m 13.59M, 1.93, 11.06 ms (COCO AP 68.5 / 72.2 / 75.8). Pipeline timings assume person detection every 5 frames. (fetched) — [MMPose RTMPose project](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose)
- ONNX weights are listed for YOLOX person detectors (nano/tiny 416, s/m 640, HumanArt+COCO), RTMPose 17-keypoint and 26-keypoint (Halpe26, includes feet) models, DWPose and RTMW 133-keypoint whole-body models (hands and feet), and ViTPose++. rtmlib and RTMPose code are Apache-2.0, with a warning that weights trained on non-commercial datasets such as COCO-WholeBody need separate review. (fetched) — [rtmlib](https://github.com/Tau-J/rtmlib)
- Whole-body accuracy at 256×192: DWPose-t 48.5, -s 53.8, -m 60.6, -l 63.1; RTMW-m 58.2, -l 66.0 whole AP. (fetched) — [MMPose RTMPose project](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose)
- YOLO26-pose at 640: n 57.2 AP, 2.9M params, 40.3 ms CPU ONNX; s 63.0, 10.4M, 85.3 ms; m 68.8. COCO keypoints 9/10 are wrists, 15/16 ankles. AGPL-3.0. (fetched) — [YOLO26 docs](https://docs.ultralytics.com/models/yolo26/); [Ultralytics pose docs](https://docs.ultralytics.com/tasks/pose/)
- The only official 1280-px pose weights found: YOLOv8x-pose-p6, 71.6 AP versus 69.2 for YOLOv8x-pose at 640, at about 4× the FLOPs (1066 vs 263 B) and 99M params. (fetched) — [YOLOv8 docs](https://docs.ultralytics.com/models/yolov8/)
- YOLO27 pose previews (n 60.3, s 66.7) are not released. (fetched) — [YOLO27 docs](https://docs.ultralytics.com/models/yolo27)
- RF-DETR Keypoint (preview, Apache-2.0): 71.8 AP, 40.7M params, 576×576. (fetched) — [RF-DETR repo](https://github.com/roboflow/rf-detr)
- Browser precedents: a TypeScript port of rtmlib runs YOLO detectors plus RTMW/RTMW3D on ONNX Runtime Web (wasm, WebGL, WebGPU, WebNN), reports ~200 ms per frame at 416×416 on wasm, and warns that attention-heavy YOLOv12n is slower on WebGPU than wasm. (fetched) — [rtmlib-ts](https://github.com/GOH23/rtmlib-ts). RTMPose-s with an RTMDet-nano detector, and RTMPose-m with a YOLO11n detector, have been run in-browser with ONNX Runtime Web. (search snippets) — [EZ-MMLA RTMPose tool](https://mmla.gse.harvard.edu/tools/rtmpose/); [HPE-in-sports-analysis](https://github.com/codebreakre/HPE-in-sports-analysis)
- Practitioner evidence for wrists at distance: a MoveNet-first pipeline is demonstrated with a person 5 m from the camera, using wrist keypoints as crop centres. (fetched) — [depthai_hand_tracker](https://github.com/geaxgx/depthai_hand_tracker)
- Small-person evidence: keypoint accuracy degrades quickly for low-resolution people; one study downsampled people from 256 px to 24 px height and found standard estimators fall sharply. (search snippets; exact numbers not read) — [Tiny People Pose](https://www.robots.ox.ac.uk/~vgg/publications/2018/Neumann18a/neumann18a.pdf); [Super-resolution in HPE](https://arxiv.org/abs/2107.02108)
- Sapiens (0.3B+ params, 1024×768 native) and Sapiens2 (0.4B–5B) are far beyond browser scale; Sapiens2 has its own licence. (search snippet) — [Sapiens2 paper](https://arxiv.org/abs/2604.21681)

### Inferences
- MoveNet MultiPose fails two stated requirements (up to ~12 hands means more than 6 people is possible; 2–4 m exceeds its 3–6 ft sweet spot), and its low COCO OKS suggests weak generalisation outside fitness footage. It is still the cheapest experiment because it is TF.js-native and accepts up to 512-px input.
- RTMO-s/m or a YOLOX-tiny + RTMPose-s top-down pair are the permissive, uncapped candidates. Top-down has a structural advantage for small people because each person is resampled to 256×192, but its cost grows with people (about 4.5 ms native CPU per person for RTMPose-s) and it needs a person detector that still fires on partial bodies.
- A wrist keypoint is not the palm centre. Extrapolating along the elbow→wrist vector by a fraction of forearm length gives a hand point without a second model; this is adequate for large touch targets.
- For floor projection, ankles (COCO 15/16) or Halpe26 foot keypoints may be more useful than wrists.
- PINTO's detectors offer a third route: wrists and ankles as detected boxes without a pose model, but their wrist/ankle AP is low (0.16–0.35), so hand/foot boxes are the more reliable outputs.

### Gaps
- No quantitative wrist-accuracy-versus-distance or versus-person-pixel-height study was read in full; per-joint numbers for small people are missing.
- No browser FPS numbers for RTMO or YOLO26-pose with 6–12 people.
- RTMO parameter counts and AP by person size not retrieved. BlazePose model card not read directly.
- Whether Sapiens2 or SAM-family licences allow commercial use is unverified.

---

## 4. Viewpoint (overhead, behind, oblique), partial bodies, and coloured non-uniform lighting

### Takeaway
Standard pose and hand models are trained on front/side views and are known to degrade on top-down views and when only part of a body is visible; fixes in the literature come from adding view-specific (often synthetic) training data. I found no model or dataset for RGB hand detection from overhead, and no direct evidence on projector-coloured lighting.

### Cited Findings
- Pose datasets and methods "focus predominantly on side- and front-view scenarios"; adding synthetic extreme-view data (RePoGen) to COCO improves top- and bottom-view pose without hurting common views. Code and the RePo/RePoGen datasets are released. (fetched abstract and project page; no AP numbers read) — [RePoGen paper](https://arxiv.org/abs/2307.06737); [RePoGen project page](https://mirapurkrabek.github.io/RePoGen-paper/)
- Top-view pose benchmarks are scarce: PoseFES (ceiling fisheye) is described as the only top-view pose dataset; COCO-trained ViTPose variants score roughly 62–78 on top-view sets, and rotation augmentation helps substantially. (search snippet, table layout ambiguous) — [Omnidirectional top-view HPE](https://arxiv.org/abs/2304.08186)
- MediaPipe Holistic's hand-ROI heuristic from pose (wrist, index, pinky) was designed for hands parallel to the camera and struggles otherwise. (search snippet) — [Moryossef 2024](https://arxiv.org/abs/2405.03545)
- BlazePose assumes a visible head; MoveNet emits low confidence for keypoints outside the frame. (fetched) — [BlazePose blog](https://research.google/blog/on-device-real-time-body-pose-tracking-with-mediapipe-blazepose/); [MoveNet MultiPose model card](https://storage.googleapis.com/movenet/MoveNet.MultiPose%20Model%20Card.pdf)
- PINTO's detectors include explicit head-orientation classes for back and side views and were trained with images whose aspect ratio was heavily distorted plus CD-COCO degradations (noise, contrast, blur, haze, backlight). (fetched) — [PINTO 472 README](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34)
- WiLoR's training set mixes egocentric and third-person views and was built for diverse illumination and occlusion. (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- Top-view hand datasets found are depth or time-of-flight, not RGB (a projector-depth touch system with 20K synthetic depth images; a ToF tabletop set). An RGB bird's-eye workbench study simply reused MediaPipe. (search snippets) — [Projector-depth system](https://arxiv.org/abs/1812.11090); [DFKI top-view hand pose](https://www.dfki.de/fileadmin/user_upload/import/8298_paper_ICPRAM.pdf); [Manual demonstrations](https://arxiv.org/abs/2304.09789)
- Existing hand datasets are mostly bare hands in ordinary photos; inpainting-based synthetic variation helps a YOLOv8n hand detector only under multi-stage training schedules. (fetched abstract) — [Generative data for hand detection, 2026](https://arxiv.org/abs/2606.01896)

### Inferences
- Models that need a whole, upright person (BlazePose, top-down pose with a person detector) are the most exposed when only arms enter the frame; part detectors (hand/foot boxes) and segmentation are the least dependent on body context.
- A camera at laptop height looking at a floor or wall from 2–4 m sees players mostly from behind or obliquely, not from directly overhead, so the gap is smaller than in the ceiling-fisheye literature; behind-view wrists are frequently occluded by the torso.
- Since no off-the-shelf model is validated for this view-plus-lighting combination, a small labelled set from the real setup is needed at least for evaluation, whichever model is chosen.

### Gaps
- No source found on detector or pose robustness under strongly coloured, moving projector light or with projected artwork on skin. The planned search for this did not run.
- No RGB overhead hand-detection dataset or pretrained model found.
- RePoGen and PoseFES numbers were not read from the papers.

---

## 5. Slicing/tiling (SAHI), higher input resolution, and two-stage person→crop→hand pipelines

### Takeaway
All three measurably help small objects, at a cost roughly proportional to pixels processed. Published slicing gains are about +5–7 AP from inference alone and +13–14 AP when the detector is also fine-tuned on slices; the person-first two-stage pattern is the standard way hand pipelines reach distant hands.

### Cited Findings
- SAHI: sliced inference raised AP by 6.8% (FCOS), 5.1% (VFNet), 5.3% (TOOD) on VisDrone/xView; with slicing-aided fine-tuning the cumulative gains were 12.7%, 13.4% and 14.5%; works on any detector without retraining. (search snippet of abstract) — [SAHI paper](https://arxiv.org/abs/2202.06934)
- Slicing means multiple forward passes plus stitching; a 2026 follow-up says fixed slice sizes cause redundant computation and reports 20–25% time savings from adaptive slicing. (search snippets) — [Voxel51 tutorial](https://docs.voxel51.com/tutorials/small_object_detection.html); [ASAHI](https://arxiv.org/abs/2604.19233)
- Ultralytics' SAHI guide (example 256×256 slices, 0.2 overlap, merged by NMS or NMM) is now marked deprecated in favour of a built-in `tile` argument for train/val/predict. (fetched) — [Ultralytics SAHI guide](https://docs.ultralytics.com/guides/sahi-tiled-inference/)
- For many small objects, train "at native or higher resolution" (example 1280 instead of 640) and infer at the training size. (fetched) — [Ultralytics training tips](https://docs.ultralytics.com/yolov5/tutorials/tips-for-best-training-results/)
- Doubling input side for pose (640→1280, YOLOv8x) bought +2.4 AP for about 4× FLOPs. (fetched) — [YOLOv8 docs](https://docs.ultralytics.com/models/yolov8/)
- MediaPipe Holistic: pose runs at 256×256, which is too coarse for hand ROIs, so lightweight re-crop models refine the region at higher resolution for ~10% of the downstream model's cost. (search snippet) — [Holistic blog](https://research.google/blog/mediapipe-holistic-simultaneous-face-hand-and-pose-prediction-on-device/)
- "Body Pre Focusing": MoveNet wrist keypoints define the crop on which the palm detector runs, enabling hand detection demonstrated at 5 m. (fetched) — [depthai_hand_tracker](https://github.com/geaxgx/depthai_hand_tracker)
- A pose-keypoint→hand-crop stage was added to a mocap tracker to restore hand detection lost on full frames; the first attempt was "still not as good as holistic". (fetched) — [skellytracker PR #85](https://github.com/freemocap/skellytracker/pull/85)
- WiLoR's own training labels were produced by detecting people first, then running hand detectors on the person crops. (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- Long-range gesture recognition (to 25 m) uses person detection → crop → super-resolution → classifier. (search snippet) — [URGR paper](https://arxiv.org/abs/2311.15361)
- COCO defines "small" objects as under 32×32 px. (UNVERIFIED in this session; standard definition) — [COCO detection evaluation](https://cocodataset.org/#detection-eval)

### Inferences
- Scale arithmetic for this setup (hands 20–60 px in a 1920×1080 frame): a single 640-px pass shrinks them to ~7–20 px; a 1280-px pass or two side-by-side 640-px tiles gives ~13–40 px; native-resolution tiles keep 20–60 px. Even the best case sits around the COCO "small" boundary, where the PINTO models score AP-small 0.2–0.39. Cropping to the projection quadrilateral before resizing is free resolution.
- For a single-stage detector, a sensible budget is 2–3 overlapping 640-px tiles over the cropped play area, or one 736×1280 pass (PINTO ships this size). That is 2–4× the cost of one 640 pass, which is why a nano/pico model on WASM or a small model on WebGPU is the realistic envelope.
- Two-stage costs scale with people, not pixels: one 640 body pass plus N small crops. With 6–12 players this is comparable to tiling, but it fails when the first stage misses a partial body.
- Slicing-aided fine-tuning matters: a detector trained at one object scale and then tiled sees objects at a different scale; training on tiles from the real setup aligns them.

### Gaps
- No hand-specific measurement of recall gain from tiling or from person-first cropping was found; the SAHI numbers are for aerial imagery.
- Exact SAHI slice sizes and timing were not read from the paper.

---

## 6. Feasibility of fine-tuning a small detector on frames from the actual setup

### Takeaway
Fine-tuning is feasible with permissive tooling (D-FINE, YOLOX, RF-DETR all document COCO-format custom training and ONNX export), and it is the only route that directly addresses projector light, projected-art false positives and the camera angle. Vendor guidance asks for far more data than a few hundred frames, so expect to rely on pretrained weights, auto-labelling by larger teacher models and augmentation; I found no source quantifying gains for a dataset of this size and domain.

### Cited Findings
- Recommended data volume: ≥1,500 images and ≥10,000 labelled instances per class; images representative of deployment lighting and angles; every instance labelled; "about 0-10% background images" to cut false positives; pretrained weights recommended for small-to-medium datasets; optional layer freezing; start at 300 epochs. (fetched) — [Ultralytics training tips](https://docs.ultralytics.com/yolov5/tutorials/tips-for-best-training-results/)
- Fine-tuned Ultralytics weights are AGPL-3.0. (fetched) — [Ultralytics licence](https://www.ultralytics.com/license)
- D-FINE custom training: COCO-format folders, edit `custom_detection.yml`, optional start from Objects365 weights (which may carry dataset terms and can overfit very simple category sets); ONNX export via `tools/deployment/export_onnx.py`. (fetched) — [D-FINE repo](https://github.com/Peterande/D-FINE)
- DEIMv2 has the same custom-dataset and export workflow, but under its non-commercial licence. (fetched) — [DEIMv2 repo](https://github.com/Intellindust-AI-Lab/DEIMv2)
- RF-DETR is described as "designed for fine-tuning", trainable in Colab or on Roboflow, with ONNX/TFLite/LiteRT export; custom resolutions must be divisible by patch size × windows. (fetched) — [RF-DETR repo](https://github.com/roboflow/rf-detr); [RF-DETR exports](https://rfdetr.roboflow.com/latest/exports/)
- A custom `.tflite` detector with metadata can be loaded by the MediaPipe Object Detector task (web included); stock models are EfficientDet-Lite0 320×320, Lite2 448×448, SSD MobileNetV2 256×256. (fetched) — [MediaPipe Object Detector docs](https://developers.google.com/edge/mediapipe/solutions/customization/object_detector)
- Slicing-aided fine-tuning roughly doubled the gain from sliced inference alone. (search snippet) — [SAHI paper](https://arxiv.org/abs/2202.06934)
- Copy-Paste augmentation: random pasting of object instances "is good enough" and gave +1.5 box AP on COCO over prior state of the art and +3.6 mask AP on LVIS rare classes. (fetched abstract) — [Copy-Paste paper](https://arxiv.org/abs/2012.07177)
- Synthetic hand-region edits improved a YOLOv8n hand detector only directionally and only with a two- or three-stage schedule (synthetic+real, then real-only at lower learning rate). (fetched abstract) — [Generative data for hand detection, 2026](https://arxiv.org/abs/2606.01896)
- Large-scale auto-labelling works for hands: a detector trained on 2M machine-labelled images (ensemble of MediaPipe, OpenPose, ContactHands on person crops) beat all of its teachers. (fetched) — [WiLoR paper](https://arxiv.org/html/2409.12259v2)
- SAM 3 segments all instances of a short noun phrase, has 848M parameters, runs in ~30 ms per image on an H200 GPU, and has gated checkpoints. (search snippet) — [SAM 3 paper](https://arxiv.org/abs/2511.16719)

### Inferences
- A practical recipe: record sessions on the real rig; pseudo-label with an ensemble of heavy teachers offline (PINTO DEIMv2-S/X, WiLoR detector, a whole-body pose model, SAM 3 with the prompt "hand"); hand-correct a few hundred frames; fine-tune a small Apache-licensed student (D-FINE-N/S or YOLOX-Tiny/S) at tile scale.
- The app already renders the artwork, so empty-play-area camera frames of real games are unlimited free hard negatives, and they are exactly the false-positive class. This should exceed the 0–10% background guidance only cautiously.
- Compositing augmentation is cheap here: paste hand/arm cut-outs onto captured empty-projection frames and tint them with the measured per-session colour response. Evidence that pasting works is generic (Copy-Paste), not hand-specific.
- Starting from PINTO or WiLoR weights rather than COCO weights should need less data, subject to their licences.
- Expect a few hundred frames to be enough for evaluation and a first fine-tune of a pretrained hand detector, not for training from scratch. This is judgement, not a sourced result.

### Gaps
- No reported result for fine-tuning on hundreds to low thousands of domain frames for hands.
- MediaPipe Model Maker details (architectures, ~100 images per class, maintenance status) could not be read and are UNVERIFIED.
- Low-data Copy-Paste gains (+10 box AP at 10% of COCO, from memory) were not confirmed by the abstract. UNVERIFIED.
- Labelling-tool comparison (CVAT, Roboflow, Label Studio, autodistill) not researched.

---

## 7. Person / hand segmentation as "any limb over the surface"

### Takeaway
Segmentation is viable only as a complement. Google's selfie models are 256-px, close-subject models; matting models are portrait-oriented and one is GPL; instance-segmentation detectors (RF-DETR-Seg, YOLO-seg) are the closest fit to full-body, multi-person scenes. Nothing found was evaluated on projected-light scenes, where the "background" is itself moving imagery.

### Cited Findings
- MediaPipe Image Segmenter models: SelfieSegmenter 256×256 and landscape 144×256 (person vs background, intended for background replacement and video calls); SelfieMulticlass 256×256 with classes background, hair, body-skin, face-skin, clothes, others (217.76 ms CPU / 71.24 ms GPU on Pixel 6); DeepLab-V3 257×257; HairSegmenter 512×512. No limitations listed. (fetched) — [Image Segmenter guide](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter)
- Robust Video Matting: MobileNetV3 and ResNet50 variants; ONNX and TF.js (MobileNetV3 int8) available; browser webcam demo; recommended downsample ratio 0.25 at 1080p; GPL-3.0. (fetched) — [RVM repo](https://github.com/PeterL1n/RobustVideoMatting)
- MODNet: "real-time portrait matting"; code, models and demos Apache 2.0; community ONNX conversion. (fetched) — [MODNet repo](https://github.com/ZHKKKe/MODNet)
- RF-DETR-Seg (Apache-2.0): Nano 312×312, 40.3 mask AP, 33.6M params; Small 384×384, 43.1. (fetched) — [RF-DETR repo](https://github.com/roboflow/rf-detr)
- YOLO26-seg: mask mAP 33.9 (n) to 47.0 (x) at 640, AGPL. (fetched) — [YOLO26 docs](https://docs.ultralytics.com/models/yolo26/)
- Person segmentation weights person_yolov8n-seg (mask mAP50 0.761) and -s/-m exist alongside the adetailer hand detectors. (fetched) — [Bingsu/adetailer](https://huggingface.co/Bingsu/adetailer)
- EdgeTAM: prompt-driven on-device video segmentation, 16 FPS on iPhone 15 Pro Max, Apache 2.0. (search snippet) — [EdgeTAM paper](https://arxiv.org/abs/2501.07256)
- SAM 3: concept-prompted segmentation at server scale (848M params). (search snippet) — [SAM 3 paper](https://arxiv.org/abs/2511.16719)

### Inferences
- RVM's working resolution at the recommended ratio is about 480×270 for a 1080p frame, and the selfie models work at 256 px, so a 20–60 px hand is a handful of mask pixels unless these are run on tiles. Arms and legs are larger and more likely to survive.
- A mask gives "something human is over this cell", which suits bubble-popping, painting and soccer, but not per-hand identity or dwell on a specific target without extra tracking.
- The multiclass body-skin channel would miss sleeves and gloves and is likely to be disturbed by coloured light; the binary person channel is the safer signal.
- SAM-family models are useful here as offline labellers (section 6), not as the runtime model.

### Gaps
- No evidence on any of these models for subjects at 2–4 m seen from behind, for partial limbs only, or under projector illumination.
- PP-HumanSeg, BiRefNet and Sapiens segmentation were not researched. RVM training-data scope and MODNet input size/speed not confirmed.

---

## 8. Ranked shortlist of candidates (synthesis)

### Takeaway
Try a multi-class small-body-part detector first (hands and feet as boxes, no dependence on a full body), keep multi-person body pose as the parallel track for wrists/ankles, and plan a fine-tuned Apache-licensed student for the real rig as the durable answer. Every ranking below is my judgement from the cited facts; none of these has been tested on this setup.

### Cited Findings
| Rank | Candidate | Output used | Input | Weights | Licence | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| 1a | PINTO DEIMv2-Wholebody34, variants N or Pico (WASM class) and S (GPU class) | hand, hand L/R, foot, body boxes (wrist/ankle weaker) | 640×640 | ONNX via `download.sh` in [folder 472](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/472_DEIMv2-Wholebody34) | README says Apache 2.0; [upstream now non-commercial](https://github.com/Intellindust-AI-Lab/DEIMv2/blob/main/LICENSE.md); S also inherits [DINOv3 terms](https://github.com/facebookresearch/dinov3/blob/main/LICENSE.md) | Hand AP 0.445 / 0.486 / 0.675 (Pico / N / S) |
| 1b | PINTO YOLOX-Body-Head-Hand, S or M | hand, body boxes | 384×640, 480×640, 736×1280 | ONNX and TFLite in [folder 426](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/426_YOLOX-Body-Head-Hand) | Apache 2.0 (cleanest) | Hand AP 43.1 / 46.5; AP-small 0.34–0.36 |
| 1c | PINTO YOLOv9-Wholebody25, T or S | hand, foot, body boxes | any, e.g. 480×640, 736×1280 | ONNX in [folder 459](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/459_YOLOv9-Wholebody25) | GPLv3 | Hand mAP50 0.670 / 0.767 |
| 2a | RTMO-s (or -m) | wrists, ankles for unlimited people | 640×640 | [OpenMMLab ONNX zips](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmo) | Apache-2.0 code; check dataset terms per [rtmlib](https://github.com/Tau-J/rtmlib) | COCO AP 68.6 / 72.6 |
| 2b | YOLOX-tiny (HumanArt) person detector + RTMPose-s (17 kpt) or RTMPose-s Halpe26 (adds feet) | wrists, ankles, feet | 416×416 + 256×192 per person | ONNX links in [rtmlib](https://github.com/Tau-J/rtmlib) | Apache-2.0 code | RTMPose-s 72.2 AP, 4.48 ms/person native CPU |
| 2c | YOLO26n-pose / s-pose | wrists, ankles | 640×640 | `yolo26n-pose.pt` exported to ONNX or LiteRT, [docs](https://docs.ultralytics.com/tasks/pose/) | AGPL-3.0 | 57.2 / 63.0 AP |
| 2d | MoveNet MultiPose Lightning (quick experiment only) | wrists, ankles, ≤6 people | larger side 256–512 | TF.js, [README](https://github.com/tensorflow/tfjs-models/tree/master/pose-detection/src/movenet) | Apache 2.0 (UNVERIFIED) | Documented for 3–6 ft, 6 people |
| 3 | Two-stage: rank-2 pose → forearm-extrapolated hand point, optionally confirmed by a rank-1 detector or the existing palm model on an upscaled wrist crop | hand centre | 640 + small crops | as above | as above | Pattern used by [Holistic](https://research.google/blog/mediapipe-holistic-simultaneous-face-hand-and-pose-prediction-on-device/) and [depthai_hand_tracker](https://github.com/geaxgx/depthai_hand_tracker) |
| 4 | Fine-tuned student on rig data: D-FINE-N/S, or YOLOX-Tiny/S; RF-DETR-Nano if GPU budget allows | hand, arm, foot, person | 640 tiles or 736×1280 | train from [D-FINE](https://github.com/Peterande/D-FINE), [YOLOX](https://github.com/Megvii-BaseDetection/YOLOX), [RF-DETR](https://github.com/roboflow/rf-detr) | Apache-2.0 | D-FINE-N 4M params, 42.8 COCO AP |
| 5 | Person instance segmentation: RF-DETR-Seg-Nano or person_yolov8n-seg; MediaPipe selfie on tiles | limb masks | 312–640 | [RF-DETR](https://github.com/roboflow/rf-detr), [adetailer](https://huggingface.co/Bingsu/adetailer), [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) | Apache / mixed | No projection-scene evidence |
| — | WiLoR detector (S 7 MB, M 25 MB): benchmark yardstick and offline teacher only | hand boxes | 640 presumably (UNVERIFIED) | [`detector.pt`](https://github.com/rolpotamias/WiLoR) | CC-BY-NC-ND, Ultralytics dependency | [AP50 62.5 vs MediaPipe 15.4](https://arxiv.org/html/2409.12259v2) |

### Inferences
- Rank 1 over rank 2 because part detectors do not need a whole visible person and give hands and feet directly; rank 2 is kept close because bodies are much larger targets and pose gives per-player association.
- Not recommended as primary: RTMDet-nano hand (320 px, close-up training data likely), HaGRID YOLOv10 and adetailer hand models (gesture/illustration domains), BlazePose (single person, needs head), Sapiens/ViTPose-H/SAM 3 at runtime (size).
- If the product is commercial or closed-source, 1b, 2a/2b and 4 are the only rows without a licence question.
- First experiment I would run: record 5–10 minutes of real play, then score 1a-N, 1b-S, 2a and the current palm tiling offline on the same frames with WiLoR and DEIMv2-X as reference labels, before any browser porting.

### Gaps
Consolidated list of what was not reached or could not be verified:
- Whether any shortlisted ONNX graph loads and runs acceptably in ONNX Runtime Web (WASM or WebGPU); file sizes; browser FPS.
- Which licence governs PINTO's DEIMv2-derived weights after the upstream relicensing; DINOv3 commercial-use position; Sapiens2, SAM 3, YOLOv10 and MoveNet licences.
- Any measurement of these models under projector lighting, on projected artwork (false positives), from behind/oblique views, or on arms-only entries.
- Wrist/ankle accuracy as a function of person pixel height or distance.
- Hand-specific gains from tiling or person-first cropping; gains from fine-tuning on a few hundred to a few thousand frames.
- MediaPipe Model Maker status and requirements; BlazePalm paper training details; a Google statement on hand-detection range.
- Newer PINTO releases after model 472; RT-DETRv2/RTMDet/YOLO12 hand models; BodyHands, ContactHands, EgoHands, TV-Hand detectors with usable weights; PP-HumanSeg and BiRefNet.
- YOLO26 release date (sources conflict) and YOLO27 availability and licence (unreleased as of this writing).
