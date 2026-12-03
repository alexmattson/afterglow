# Existing interactive projection systems: sensing methods and interaction-design practice (as of Dec 2026)

**Status of these notes.** Research was cut short: the shared web-search budget ran out part-way through and the coordinator then asked for wrap-up. Everything under "Cited Findings" was either read directly on the linked page (marked **[read]**) or comes only from a search-result summary of the linked page (marked **[snippet]**, lower confidence, not opened). Anything from my own background knowledge with no source read in this session is confined to "Gaps" and labelled **UNVERIFIED**. Open-source projects and the HCI latency/dwell literature were not reached at all.

---

## 1. Which sensors and tracking methods do commercial systems use?

### Takeaway
Every commercial product for which I found direct evidence separates sensing from the visible projection: near-infrared cameras with IR illumination, depth cameras (structured light / ToF / active stereo), IR light grids or laser curtains, or LiDAR. I found no vendor that ships a plain RGB webcam aimed at the projection, and the one vendor that tolerates webcams (LUMOplay) explicitly says not to use them when the camera faces the display.

### Cited Findings

**Reactrix (patent family, the archetype for interactive floors)**
- US 7,259,747 "Interactive video display system" (Reactrix, priority 2001; Google lists it as expired 2024-01-07): the user "is illuminated with infrared light that is not visible to the human eye" and "a camera that is sensitive to infrared light" captures them. **[read]** — [Google Patents US7259747B2](https://patents.google.com/patent/US7259747B2/en)
- Same patent, on why: if the display uses visible light, "the camera must photograph in a non-visible wavelength, such as infrared, so that the video display output is not detected"; "the problem of the display interfering with the camera is avoided." **[read]** — [US7259747B2](https://patents.google.com/patent/US7259747B2/en)
- Algorithm: adaptive background model (average/median of recent frames, or weighted running average with a small weight), per-pixel absolute difference against a threshold to classify object vs background; then an "influence image" around objects drives interaction with virtual items. **[read]** — [US7259747B2](https://patents.google.com/patent/US7259747B2/en)
- IR light source placed near the camera to minimise the camera's view of shadows; ambient-light shadows removed by strobing the IR source and subtracting ambient-only frames; patterned IR illumination (random dots/checkerboard) to make people stand out from a similar-brightness background. **[read]** — [US7259747B2](https://patents.google.com/patent/US7259747B2/en)
- Related family members describe a self-contained box (camera, illuminator, computer, projector), time-of-flight cameras, an IR LED cluster illuminator and strobed lighting synchronised with camera exposure. **[snippet]** — [US20050122308A1](https://patents.google.com/patent/US20050122308A1/en), [US8159682](https://patents.google.com/patent/US8159682), [US8300042B2](https://patents.google.com/patent/US8300042B2/en)

**GestureTek / Vivid Group**
- GestureTek states GroundFX is covered by US 5,534,917 ("video image based control system"). **[snippet]** — [GestureTek GroundFX page](https://gesturetek.com/wordpress/gesturefx/productsolutions-groundfx/)
- US 5,534,917 itself: a video camera views a participant in front of a background; the digitiser outputs a binary bitmap (1 where the background is obscured); predefined "areas of interest" are ANDed with that bitmap; output depends on the *proportion of the area occupied*, with a minimum occupied threshold "to constitute a noise filter"; analogous to an on/off switch. No tracked hand positions. **[read]** — [Google Patents US5534917A](https://patents.google.com/patent/US5534917A/en)
- A later GestureTek/Qualcomm patent uses IR emitters projecting a light plane over a projected desktop with a camera detecting reflected IR. **[snippet]** — [US8373657](https://patents.google.com/patent/US8373657)

**Disney (patent, comparable floor design)**
- "Video actuated interactive environment": floor viewed from above by an IR video camera, lit by IR LEDs, with a filter in the projector's light path to remove its residual IR; frames compared against a stored reference frame. **[snippet]** — [US 7,775,883](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/7775883)

**LUMOplay / Lumo Interactive (formerly Po-Motion; software-only, user supplies hardware)**
- Current recommended sensors are depth cameras: Orbbec Astra 2 ("best performing"), Orbbec Gemini 2 (short range/wide FOV); Orbbec Astra 1 is end-of-life ("plan to replace this camera by 2027"); Kinect for Xbox One only for skeletal/photo-booth apps. Article updated 2026-11-24. **[read]** — [Supported cameras & sensors](https://help.lumoplay.com/hc/en-us/articles/360012200513-Supported-cameras-sensors)
- RealSense: only the "f" models (D435f, D455f) are supported because they have "a built-in bandpass filter to block visible light from the sensor. No other RealSense camera will work"; other D400 models "not recommended for installations where the camera is pointed at the display". **[read]** — [Supported cameras & sensors](https://help.lumoplay.com/hc/en-us/articles/360012200513-Supported-cameras-sensors)
- Known issue: D415/D435/D435i lack band-pass filters, so with high-brightness (especially laser) projectors "the camera can see the projection, causing distortion and poor performance". **[read]** — [RealSense not tracking with laser projectors](https://help.lumoplay.com/hc/en-us/articles/360033119953-Intel-RealSense-not-tracking-high-powered-laser-or-laser-hybrid-projectors)
- LUMO's patents: US 9,241,124 describes an IR image-capturing device plus an RGB one, an IR light source, a lens with an IR filter "filtering out light other than IR light", used by "Po-Motion Interactive Software"; motion detection compares adjacent video frames. **[read]** — [US9241124B2](https://patents.google.com/patent/US9241124B2/en); patent list at [LUMO Interactive patents](https://help.lumoplay.com/hc/en-us/articles/360003742474-LUMO-Interactive-patents)
- US 9,993,733: capture IR "by removing any IR filter and adding a visible light filter" so the device "can separate the movement of the IR object from movement within the projected effect"; sun or candles act as IR "light noise". **[read]** — [US9993733B2](https://patents.google.com/patent/US9993733B2/en)
- A RealSense case study calls the D435 "the standard in many LUMOplay applications" (older than, and now contradicted by, LUMOplay's own 2026 support page above). **[read]** — [RealSense case study](https://www.realsenseai.com/?p=29184)
- LUMOplay for Mac was discontinued in 2018; software is Windows-only. **[read]** — [Sunsetting LUMOplay for Mac](https://help.lumoplay.com/hc/en-us/articles/360003252074-Sunsetting-LUMOplay-for-Mac)

**MotionMagix / TouchMagix**
- "MagixSense USB Sensor" is a "2D Infrared camera engineered by Touchmagix"; alternative is Orbbec Astra Pro 3D ("Alternative for Xtion/Kinect/Carmine 1.08"). **[read via WebFetch summary]** — [TouchMagix floor/wall page](https://www.touchmagix.com/interactive-floor-interactive-wall)
- MotionMagix Pro: works with "MagixSense 2D or 3D sensors", lists auto-calibration, "auto-ambient light adaption", "advanced foot & hand tracking", projector of 4000 lumens or above. **[read]** — [MotionMagix Pro](https://motionmagix.com/?p=1989)
- MagixBox uses an integrated 3D depth camera (60° x 49.5° FOV, up to 20 ft). **[snippet]** — [MotionMagix](https://motionmagix.com/?p=923)

**Motioncube (LavaVision, Poland)**
- Camera is "a depth camera or an IR camera with an illuminator (depending on the interaction method)", mounted next to the ceiling projector; surface "light, matte, even"; play area 2–4 m wide. **[read]** — [Motioncube floor](https://explore.motioncube.io/en/how-it-works/surfaces/floor)
- Uses Orbbec Astra 2 (structured light) for foot tracking, ball impact on walls, IR-pen recognition, automatic calibration and play-area detection. **[read]** — [Orbbec case study](https://www.orbbec.com/?p=34767)

**EyeClick (BEAM Pro / SE / Mobile, Obie)**
- Describes the sensor only generically: "a short-throw projector and a motion-sensing camera or depth sensor"; "depth-mapping data is processed in real time"; wall version uses "an optical motion sensor". No public statement of IR vs depth type found. **[read]** — [EyeClick floor projectors](https://eyeclick.com/surface/interactive-floor-projectors), [EyeClick wall projectors](https://eyeclick.com/surface/interactive-wall-projectors)
- Sold as one pre-calibrated unit; ceiling at least 8 ft (2.4 m); image about 10 x 6.6 ft (Pro) at 8 ft; 4,000-lumen (Pro) or 6,000-lumen (SE) laser projector; requires "smooth, light-colored, non-reflective play surface". **[read]** — [EyeClick FAQ](https://eyeclick.com/resources/faq), [BEAM page](https://eyeclick.com/projectors/beam-interactive-projector)

**Tovertafel (Tover, ceiling unit over a table)**
- User manual parts list includes "Infrared LED / LED indicator (behind window)" and "Camera"; "Sensors in the Tovertafel detect the movements made by users"; sensor is calibrated via an "adjust sensor" menu using a supplied A4 calibration marker. **[read]** — [Tover user manual (PDF)](https://api.my.tover.care/articles/16/207010175ToverBV_UserManual_US_v2.0.pdf)
- Wikipedia: origin in 2009 TU Delft PhD research; company founded 2015. **[read via WebFetch summary]** — [Wikipedia: Tovertafel](https://en.wikipedia.org/wiki/Tovertafel)

**ActiveFloor / WizeFloor**
- ActiveFloor kit includes "a tracking camera that registers movement", a vinyl floor (min 3.2 x 2 m), about 2.7 m ceiling height; "dimmed lighting is recommended". Sensor type not stated. **[read]** — [ActiveFloor FAQ](https://activefloor.com/faq/)
- WizeFloor is an all-in-one unit with PC, projectors, cameras, speakers and vinyl flooring; sensor type not stated. **[snippet]** — [TechLearning, BETT 2023](https://techlearning.com/news/wizefloor-shows-how-it-can-turn-any-floor-interactive-at-bett-2023)

**Lü Interactive Playground (wall)**
- Patent US 11,845,002: motion sensing module "includes a Kinect motion sensor having a camera, an infrared emitter and an infrared depth sensor"; ToF or stereo sensors are alternatives; the sensor sits away from the wall, aimed at it, and is calibrated to a plane defined by the surface's corners; contact = an object intersecting that plane (balls, touches). **[read]** — [US11845002B2](https://patents.google.com/patent/US11845002B2/en)
- Product page: "movement-detecting camera"; "sunlight through windows can affect camera detection". **[read]** — [Lü Üno](https://play-lu.com/uno/)
- Vendor/reseller descriptions say ceiling-mounted 3D cameras, and that wall projection avoids floor-projection shadow/occlusion problems. **[snippet]** — [Lü community spaces](https://play-lu.com/community-spaces/), [Benz Sport](https://www.benz-sport.de/en/content/benz-lue)

**MultiBall (LYMB.iO, wall)**
- Not camera-based for impacts: a stainless-steel frame containing a "sensor grid" around the image; "our own infrared sensors"; "Unlike camera-based tracking systems, our technology ... processes inputs within 40 milliseconds"; touches tracked to 2.5 cm; usable outdoors/bright rooms; a separate motion tracker in the console follows players. **[read]** — [MultiBall technology](https://multi-ball.com/pages/technology), [MultiBall hardware](https://multi-ball.com/pages/multiball-hardware)

**Luminvision (AdVis)**
- "IR motion-tracking cameras" in its tracking kit (up to 16 per PC); AdVis 3 "tracks with cameras, LiDAR and TUIO"; "LiDAR suits bright rooms, walls and very large floors". **[read]** — [Luminvision hardware](https://luminvision.co.uk/hardware.html), [Luminvision FAQ](https://luminvision.co.uk/faq.html)

**Vertigo Systems (living floor), OMi (omiVista/Mobii), Funtronic**
- Vertigo: "real-time motion detection with touch-free-camerasensor"; boxed version works from 3–6 m install height. Sensor type not stated. **[read]** — [living floor](https://www.vertigo-systems.de/en/products/interactive-floor/living-floor), [floor-in-a-box](https://www.vertigo-systems.de/en/products/interactive-floor/interactive-floor-projection-in-a-box)
- OMi: pages read give no sensor detail (ceiling or mobile laser-projector assembly with a sensor). **[read]** — [omiVista](https://omi.uk/sen/omivista-interactive-floor-table/)
- Funtronic: "projector, motion sensors, speakers and a computer in one device"; install height 2–4.5 m; advises limiting sunlight. Sensor type not stated. **[read]** — [Funtronic](https://funtronic.eu/en/funtronic-interactive-floor), [Funtronic FAQ](https://funtronic.eu/en/faq)

**Touch-enabled projectors**
- Epson BrightLink finger touch: a Touch Unit emits an IR laser curtain just over the surface; an IR camera in the projector sees where a finger breaks it. **[snippet]** — [Epson installation addendum (PDF)](https://www.epson.co.nz/d/pub/epson/techtips/installation%20manual%20addendum%20-%20rev_c.pdf)
- Epson failure causes: obstacles in the laser path, "decorative lights", IR remotes/mice/microphones, clothing or body within 1 cm of the surface, people within 10 cm of the screen; recalibration needed. Touch Unit is a Class 1 laser product; children should be accompanied. **[read]** — [Epson troubleshooting](https://files.support.epson.com/docid/cpd5/cpd59335/source/troubleshooting/reference/problem_finger_touch.html), [Epson safety](https://files.support.epson.com/docid/cpd5/cpd50663/source/interactive/reference/finger_touch_safety.html)
- Sony Xperia Touch (2017): IR light array plus 60 fps camera, 23-inch touch area, up to 10 touch points. **[snippet]** — [GSMArena review](https://www.gsmarena.com/sony_xperia_touch_review-news-25540.php)
- Lazertouch: a sensor detects interference when a finger touches a laser beam; crowdfunded, claims unverified. **[snippet]** — [Digital Trends](https://www.digitaltrends.com/cool-tech/lazertouch-touch-screen-projector/)

**LiDAR / professional installations**
- Modulo Kinetic media server lists as supported tracking inputs: 2D LiDAR (Hokuyo UST-10LX/20LX, Leuze ROD 4, Slamtec RPLidar S3/A3), 3D LiDAR (Ouster), depth cameras (Azure Kinect, Orbbec, ZED 2i), TUIO. **[read, table of contents]** — [Modulo Kinetic manual](https://support.modulo-pi.com/modulo-kinetic-manual/v5/en/topic/interactivity-with-2d-and-3d-lidars)
- Patent: touchscreen display system using one LiDAR per wall for touch. **[snippet]** — [US 11,467,695](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11467695)

### Inferences
- The industry has converged on "make the projector invisible to the sensor" (IR band-pass, depth, light grid, LiDAR) rather than "explain the projection away in software". Reactrix stated this rationale in 2001 and LUMOplay's 2025–26 RealSense notes show the problem recurs whenever a sensor lacks a visible-light blocking filter.
- Trend 2001→2026: 2D IR camera + IR floodlight → consumer depth cameras (Kinect, then Orbbec/RealSense) → LiDAR and sensor frames for bright rooms and ball walls.
- Vendors of turnkey units (EyeClick, ActiveFloor, Funtronic, OMi, Vertigo) keep the sensor type vague in public material; patents and software-only vendors are the better evidence.

### Gaps
- Exact sensor type for EyeClick BEAM/Obie, ActiveFloor, WizeFloor, Vertigo, OMi, Funtronic: not stated on pages read; no teardowns or EyeClick patents located (search budget exhausted).
- Puppy Cube / Hachi Infinite: nothing verified. UNVERIFIED recollection: Puppy Cube uses an IR laser plane + camera, Hachi Infinite a ToF depth sensor.
- Sony, Epson-addendum, Disney, GestureTek-GroundFX and WizeFloor items above rest on search snippets only.
- ActiveFloor intro manual (reported to mention ghost touches and recalibration) could not be opened.

---

## 2. Does any shipped product or documented project reliably use a visible-light webcam + ML hand/pose model looking at the projection?

### Takeaway
I found none. The only vendor documentation that addresses webcams facing a projection says it does not work well, and the only research system read that used webcams with projected content needed a special geometry (camera under a glass floor) and controlled lighting. This is a negative result from an incomplete search, not proof of absence.

### Cited Findings
- LUMOplay: "LUMOplay does not officially support web cameras"; "Web cameras do not work well in any setup where the camera is facing the display"; they work for wall installations in stable, adequate light "but will not operate in darkness". **[read]** — [Web Cameras](https://help.lumoplay.com/hc/en-us/articles/360002783613-Web-Cameras)
- LUMOplay calibration wizard: "For installations where the camera is pointed at the projection screen (e.g. Floor, Wall (Close-up), or Wall Ball) you should not use a USB webcam; use a 3D camera". **[read]** — [3 - Camera](https://help.lumoplay.com/hc/en-us/articles/360051710414-3-Camera)
- LUMOplay: webcams "offer inferior performance when compared to 3D cameras"; if unavoidable, Logitech C920 or Brio 4K. Webcam mode exposes only sensitivity, noise reduction, delay, brightness and contrast, and the user tunes until "blue blobs" appear only on real motion, i.e. motion/blob detection, not hand tracking. **[read]** — [Supported cameras](https://help.lumoplay.com/hc/en-us/articles/360012200513-Supported-cameras-sensors), [6 - Calibrate](https://help.lumoplay.com/hc/en-us/articles/360051710934-6-Calibrate)
- LUMOplay's skeletal-tracking apps require Kinect for Xbox One and a user-facing camera, not a display-facing one. **[read]** — [Skeletal tracking article](https://help.lumoplay.com/hc/en-us/articles/360060291594)
- iGameFloor (Aarhus, 2007): webcams tracked limb contact points from *below* a glass floor with bottom projection; needed strong ambient light from above ("at least 300 lumen ambient light", as written) or "the dark areas in the projected interface will be tracked as input"; required per-environment calibration for ambient light and shadows; had dead spots where the projector lens reflected. Once tuned, it tracked 30+ contact points for about 15 users. **[read]** — [Grønbæk et al., INTERACT 2007 (PDF)](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- Same paper on the earlier iFloor: a ceiling webcam tracked people only in a 1 m band *around* the 3 x 4 m projection, not on it. **[read]** — [same PDF](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- Luminvision says AdVis "will work with any camera, as long as it is suitable for the floor set-up", but ships IR cameras. **[read]** — [Luminvision FAQ](https://luminvision.co.uk/faq.html)

### Inferences
- The project's current approach (RGB palm detector plus subtraction of known rendered frames) has no commercial precedent I could find; the nearest precedents either moved the camera out of the projected-light path, restricted tracking to outside the image, or switched wavelength.
- Where RGB cameras do work in shipped systems, the camera faces the players and the display is elsewhere (LUMOplay "Wall (Full Body)" and TV setups). A TV instead of a projector does not remove the problem if the camera still looks at the screen behind the hands.
- An RGB motion/occupancy signal (frame differencing in regions) is what webcam-tolerant software falls back to; nobody documented tracking 12 discrete hands this way.

### Gaps
- No search was possible for GitHub or forum projects using MediaPipe/MoveNet with a projector; existence and results of such DIY projects are unknown.
- UNVERIFIED recollection: classic research on RGB cameras viewing projections (DigitalDesk, IBM Everywhere Displays, Letessier & Bérard's finger tracking, Hilario & Cooperstock's occlusion detection by predicted-image comparison) relied on frame differencing or predicted-image comparison and reported sensitivity to lighting; EnhancedDesk moved to a thermal IR camera for this reason. None were re-read here.

---

## 3. Open-source and DIY landscape

### Takeaway
Not researched: the search budget ran out before this question was reached, so there are no verified findings on TSPS, Community Core Vision, reacTIVision/TUIO, OpenPTrack, Kinect/Orbbec/RealSense toolkits or p5.js/ml5/MediaPipe projection projects.

### Cited Findings
- TUIO remains a live interchange protocol in commercial tools: both Luminvision AdVis 3 and Modulo Kinetic accept TUIO input. **[read]** — [Luminvision FAQ](https://luminvision.co.uk/faq.html), [Modulo Kinetic manual](https://support.modulo-pi.com/modulo-kinetic-manual/v5/en/topic/interactivity-with-2d-and-3d-lidars)
- A university lab's projector games use a ceiling-mounted Kinect V2 with depth maps aligned to the projection by homography calibration. **[snippet]** — [Penn State VAR Lab](https://var.psu.edu/?p=7096)
- Forum advice for IR floor tracking: place the IR light close to the camera/on the same axis so the camera does not see IR shadows; low ceilings force wide-angle lenses. **[snippet]** — [vvvv forum: interactive floor for 300 m2](https://forum.vvvv.org/t/interactive-floor-for-300m2/11069)
- Hobby use of a 2D 360° LiDAR as a floor-projection input device. **[snippet]** — [Hackaday.io project 181878](https://hackaday.io/project/181878-lidar-as-an-input-device)
- Camera-plus-projector paper-programming setup guidance: bright projection on a black background is easier; detection thresholds must be tuned per lighting. **[snippet]** — [PhET paper-land device setup](https://phetsims.github.io/paper-land/setup/device-setup)

### Inferences
- DIY builders appear to follow the same sensor choices as vendors (Kinect-class depth, IR, LiDAR); the snippets found contain no webcam-on-projection success story.

### Gaps
- Maintenance status in 2025–26, sensing method and authors' lessons for every named toolkit: not checked. UNVERIFIED recollection: TSPS, CCV and reacTIVision are largely dormant IR-blob/background-subtraction tools from the 2008–2016 era; OpenPTrack is multi-depth-camera people tracking; TouchDesigner has maintained Kinect/Orbbec operators and a community MediaPipe plugin typically used with user-facing cameras.

---

## 4. What interaction model do successful floor/wall games use, and what design practices do vendors recommend?

### Takeaway
Shipped games are built on "something is present or moving in this region" (feet, bodies, balls) with large targets and time-out/dwell selection, not on identified, precisely tracked hands. Vendor guidance stresses obvious, large, immediate feedback, sound, high-contrast content, shadow-aware layout and limits on crowding.

### Cited Findings
- Region-occupancy is the original model: GestureTek's patent triggers on the proportion of a predefined area occupied, with a minimum-occupancy threshold as a noise filter; Reactrix classifies pixels as object/background and derives an "influence image". **[read]** — [US5534917A](https://patents.google.com/patent/US5534917A/en), [US7259747B2](https://patents.google.com/patent/US7259747B2/en)
- Depth-based systems define touch as crossing a calibrated plane or a thin depth band: Lü detects when an object "intersects with the plane" of the wall; LUMOplay sets a detection range whose far limit is the floor/wall and near limit 1–2 m closer (0.5–1 m for wall ball). **[read]** — [US11845002B2](https://patents.google.com/patent/US11845002B2/en), [LUMOplay 6 - Calibrate](https://help.lumoplay.com/hc/en-us/articles/360051710934-6-Calibrate)
- Dwell/time-out selection: iGameFloor's "general selection principle used is time-out based, i.e. sticking to a selection for a few seconds starts the invocation of an action", borrowed from EyeToy Play. **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- ActiveFloor's manual reportedly says the floor is activated with feet, hands or objects and that to activate something you "keep your foot still for two seconds". **[snippet; PDF not opened]** — [ActiveFloor intro manual](https://activefloor.com/wp-content/uploads/2024/09/intromanural_mobile_eng.pdf)
- Contact points beat silhouettes: with whole-body shadow blobs "it is quite hard to conduct precise selections", large blobs make it "hard to separate user's contours from each other", and edge-of-blob cursors allow cheating (waving a hand to fake a jump). Tracking only the centre of a small contact point lets a user "hit a button ... even though other users are standing close". **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- Children's expectations: children stamped and double-stamped on icons expecting click behaviour, and expected mid-air gestures to be seen; the authors call for "standard audio/visual cues ... such that the interface doesn't lead to wrong expectations". **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- Presence feedback: iFloor drew a projected string from each tracked person to the shared cursor so "people were made aware" they were being tracked. **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- LUMOplay design tips: give a clear call to action with an idle animation ("move to start", footprints); "bodystorm" interactions with mock-ups before building; think about "where shadows will fall while players are moving" so players can always see their targets; effects "should not be too small" and should appear just in front of the person; "Audio is your friend". **[read]** — [Design tips and tricks](https://help.lumoplay.com/hc/en-us/articles/4409238964627-Design-tips-and-tricks)
- Content styling: sharp outlines, saturated and contrasting colours; avoid earth tones and near-shades; avoid a lot of pure white and black; test on the real projector. **[read]** — [Choosing the right colors](https://help.lumoplay.com/hc/en-us/articles/360002854853-Choosing-the-right-colors-for-projection), [Design tips](https://help.lumoplay.com/hc/en-us/articles/4409238964627-Design-tips-and-tricks)
- Crowding: "Interactions will not be clear if too many people are interacting in a small space." **[read]** — [What kind of interactivity is possible?](https://help.lumoplay.com/hc/en-us/articles/4417239703187-What-kind-of-interactivity-is-possible)
- Accuracy vs ambience: LUMOplay separates "games requiring accuracy" (ideal floor 305 x 191 cm, camera within 3.65 m) from "ambient effects (like water ripples, scatters, or reveals)" that tolerate a camera up to 4.26 m away and floors up to 450 x 281 cm. **[read]** — [How to install an interactive floor](https://help.lumoplay.com/hc/en-us/articles/4409179688723-How-to-install-an-interactive-floor), [Where should the camera be installed?](https://help.lumoplay.com/hc/en-us/articles/4407716627731-Where-should-the-camera-be-installed)
- Tunable trade-offs exposed to installers: sensitivity (reduce if it reacts with nothing moving), noise reduction (too much loses accuracy), delay (helps slow small motion, adds lag). **[read]** — [6 - Calibrate](https://help.lumoplay.com/hc/en-us/articles/360051710934-6-Calibrate)
- Input vocabulary named by vendors is body-scale: EyeClick "hands, feet, or body" and soft balls; Motioncube steps, jumps, hand movement, IR pens, balls, robots; MultiBall any ball over 2.5 cm. **[read]** — [EyeClick llms.txt](https://eyeclick.com/llms.txt), [Motioncube floor](https://explore.motioncube.io/en/how-it-works/surfaces/floor), [MultiBall technology](https://multi-ball.com/pages/technology)

### Inferences
- Game types that survive weak sensing are those needing only occupancy of big regions: popping, revealing, scattering, kicking a ball by overlap, stepping on tiles, big column or card buttons with dwell. Games needing continuous precise position (Pong paddles, rhythm timing) are the most exposed to jitter and latency; they would be more robust driven by "centroid of activity within a lane/zone" than by a per-hand detection.
- For the project's games, treating each button as an occupancy region with a fill-up dwell indicator and hysteresis (must be clearly empty before re-arming) matches both the GestureTek noise-threshold idea and the EyeToy/iGameFloor time-out model.
- Showing players what the system sees (a blob, glow or trail under each detected hand) is a recurring practice (LUMOplay's blue blobs in test mode, iFloor's string) and helps players self-correct.

### Gaps
- No vendor source read gives numeric target sizes, dwell durations (beyond the unverified ActiveFloor two seconds and iGameFloor's "a few seconds") or hysteresis values for children.
- Snibbe & Raffle's CHI 2009 "Social Immersive Media" best-practice paper, Kinect Human Interface Guidelines and Ultraleap touchless guidelines were not reached. UNVERIFIED recollection only: these recommend large targets, progress-ring dwell or push/swipe alternatives, and continuous visible response.

---

## 5. HCI research on latency, jitter, false activations and designing for sensing errors

### Takeaway
Not researched in this session; I have no verified numbers on tolerable latency, jitter or false-activation rates. The only sourced data points are vendor claims and one paper's qualitative observations.

### Cited Findings
- MultiBall markets 40 ms input processing as matching "the speed of human perception" and contrasts it with camera-based tracking. Vendor claim. **[read]** — [MultiBall technology](https://multi-ball.com/pages/technology)
- LUMOplay's "Delay" setting improves sensitivity to slow, small motion but "can also introduce lag", and is not to be changed without a technician. **[read]** — [6 - Calibrate](https://help.lumoplay.com/hc/en-us/articles/360051710934-6-Calibrate)
- Mismatch between what users expect to be sensed and what is sensed (stamping, mid-air gestures) was a main usability finding with children on iGameFloor. **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- A gallery installation tuned response timing empirically for hours so it was "responsive enough for people to notice". **[read]** — [About the LUMOplay SDK](https://help.lumoplay.com/hc/en-us/articles/360039036474-About-the-LUMOplay-SDK)

### Inferences
- Vendors treat false positives ("reacting when nothing is moving") as the primary tuning target and accept reduced sensitivity to remove them.

### Gaps
- All of the following is UNVERIFIED recollection and must be checked before use: direct-touch latency perception thresholds in the tens of milliseconds (Ng et al. 2012; Jota et al. 2013; Deber et al. 2015); pointing performance degrading above roughly 75–100 ms lag (MacKenzie & Ware 1993); jitter/latency trade-off (Pavlovych & Stuerzlinger 2009); "Midas touch" and dwell (Jacob 1990; Müller-Tomfelde 2007 suggesting roughly 350–600 ms dwell); dwell vs other mid-air selection on large displays (Hespanhol et al. 2012; Yoo et al. 2015); designing for sensing limits (Bellotti et al. 2002; Benford et al. 2005; Rogers & Muller 2006; the KidsRoom lessons); children's larger target needs (Anthony et al. 2012); iGYM's "peripersonal circle" forgiving hit area.

---

## 6. Sensor placement and calibration in practice; advice for a laptop-webcam setup

### Takeaway
Commercial systems put the sensor next to the projector, looking perpendicular at the surface from about 2.4–3.7 m, centred on the image, and calibrate with a four-corner mask plus an empty-scene reference capture. Off-axis views, long distances, glossy or patterned surfaces, sunlight and moved equipment are the documented failure causes.

### Cited Findings
- LUMOplay placement: camera centred directly above the display (or centred on the long edge), no further than 3.65 m for accurate tracking; "If your camera is installed at an angle, it may interfere with the accuracy of the tracking"; cameras do not track well under 1 m. **[read]** — [Where should the camera be installed?](https://help.lumoplay.com/hc/en-us/articles/4407716627731-Where-should-the-camera-be-installed)
- Camera distance equal to display width (Astra 2) or half the width (Gemini 2); ceiling at least 240 cm; standard floors 183 x 114 cm minimum to 450 x 281 cm maximum per camera; larger areas need multiple "seamed" cameras. **[read]** — [How to install an interactive floor](https://help.lumoplay.com/hc/en-us/articles/4409179688723-How-to-install-an-interactive-floor), [Multiple camera support](https://help.lumoplay.com/hc/en-us/articles/360016021734-Multiple-camera-support)
- Calibration steps: drag four mask handles onto projected corner markers; capture a "gradient correction"/reference image with the play area cleared; redo full calibration if anything moved or hardware was reconnected; mounts "can sag or shift over time". **[read]** — [4 - Mask](https://help.lumoplay.com/hc/en-us/articles/360052477013-4-Mask), [5 - Gradient Correction](https://help.lumoplay.com/hc/en-us/articles/360051710574-5-Gradient-Correction), [7 - Normal vs Advanced Calibration](https://help.lumoplay.com/hc/en-us/articles/360052477553-7-Normal-vs-Advanced-Calibration), [Best practices](https://help.lumoplay.com/hc/en-us/articles/360023928333-Best-practices)
- Shadow management on side-throw portable rigs: flip the image so its bottom is the edge furthest from the projector; "this helps reduce the impact of shadows on players". Motioncube says of walls that "the player's shadow does not disturb detection" with its depth/IR sensing. **[read]** — [Portable interactive floor guide](https://help.lumoplay.com/hc/en-us/articles/360042794093-Portable-interactive-floor-guide), [Motioncube wall](https://explore.motioncube.io/en/how-it-works/surfaces/wall)
- Surface: light, unpatterned, matte; light grey is best (Marley dance floor, Screen Goo); EyeClick warns glossy floors "may require ambient light adjustment". **[read]** — [Best surface for projection](https://help.lumoplay.com/hc/en-us/articles/7692196679187-What-s-the-best-surface-for-projection), [EyeClick floor page](https://eyeclick.com/surface/interactive-floor-projectors)
- Light: IR/depth cameras fail in direct sunlight ("IR cameras will not work in daylight"; Lü: sunlight through windows affects detection; Funtronic and ActiveFloor advise limiting sunlight/dimming). Webcams are the opposite: they need "stable, adequate light" and do not work in darkness. **[read]** — [LUMOplay wall guide](https://help.lumoplay.com/hc/en-us/articles/4409171859859-Interactive-wall-or-window-guide), [Lü Üno](https://play-lu.com/uno/), [Funtronic FAQ](https://funtronic.eu/en/faq), [ActiveFloor FAQ](https://activefloor.com/faq/), [LUMOplay Web Cameras](https://help.lumoplay.com/hc/en-us/articles/360002783613-Web-Cameras)
- A ceiling camera sees people "in perspective and not directly from above", making contours hard to separate and positions imprecise relative to the actual contact point. **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- For webcam-based vision next to projection, ambient light on the play surface must be strong enough to dominate projector light, and should be indirect to avoid glare. **[read]** — [Grønbæk et al. 2007](https://cs.au.dk/~kgronbak/homepage/pubs/Interact2007-accepted-final4.pdf)
- Turnkey mounting heights: EyeClick at least 2.4 m; Funtronic 2–4.5 m; Vertigo box 3–6 m; ActiveFloor about 2.7 m; Tovertafel ceiling-mounted over a table. **[read]** — sources as cited in section 1.

### Inferences
- A laptop on a table 2–4 m back views a floor obliquely and a wall with players' bodies between camera and hands; both conflict with the perpendicular, co-located placement every vendor specifies. The closest achievable equivalent is the camera as high and as near the projector axis as possible, with the projection filling most of the frame.
- For an RGB camera the lighting advice inverts relative to IR systems: keep steady, diffuse room light on the play area (iGameFloor) rather than dimming, accept a washed-out image or use a brighter projector, and prefer darker, lower-brightness game backgrounds so hands are lit mainly by room light.
- If hardware change is allowed, the lowest-effort alignment with industry practice is a depth camera or an IR-pass-filtered camera with IR illumination; note LUMOplay's own stack is Windows-only and its recommended Astra-class cameras are native-SDK devices, so browser support would need separate investigation by the hardware researcher.

### Gaps
- No source read gives guidance specific to laptop-webcam or home/classroom side-mounted setups; the inferences above are extrapolations.
- Whether shipped systems expose latency compensation or automatic recalibration when lighting changes (beyond MotionMagix's "auto-ambient light adaption" claim) was not established.
