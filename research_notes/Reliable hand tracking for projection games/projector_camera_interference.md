# Separating real foreground from projected imagery with an ordinary RGB camera (projector-camera interference)

Research status, read this first:

- Research was cut short. WebFetch was unavailable in this session and the shared web-search budget ran out part-way through, so the timing, content-design and optical-filter questions are thinner than the others.
- Each cited finding is tagged by how it was checked:
  - **[read]**: I opened the page or paper text and extracted the passage myself.
  - **[search-summary]**: the claim comes only from a search-result summary of the source; I did not read the source. Treat these as unverified.
- Anything from my own background knowledge with no source read this session is in the Gaps lists, marked **unverified**.
- "Browser practicality" refers to Chrome on an Apple-Silicon MacBook with JavaScript / WebGL / WebGPU and a consumer webcam.

## 1. What do classic and recent ProCam papers do to detect hands / touch over dynamic projected content with visible-light cameras?

### Takeaway
The literature has three visible-light families: (a) predicted-camera-image ("synthesized background") subtraction, (b) widget-local occlusion and shadow tests on known, mostly static projected buttons, and (c) probing with the projector's own light (briefly changed colours, embedded patterns, button-edge distortion). Family (a) is what the current filter does; it was demonstrated in 2001-2008 at 8 fps-class rates in dim, constant lighting with fixed cameras, and most later interactive systems, including a 2023 learning-based one, moved to IR or depth precisely to stop the camera seeing the projection.

### Cited Findings

Predicted-image subtraction (family a)

- Jaynes et al. (IEEE Vis 2001) build a predicted camera image from the framebuffer using projector-camera collineations plus a "straightforward color transfer function" and compare it with the captured frame to find shadows. [read] — [Jaynes et al., Dynamic Shadow Removal from Front Projection Displays](https://www.eecs.yorku.ca/~mbrown/pdf/vis01_jaynes.pdf)
- In that system the three colour channels are assumed independent, each fitted with a parametric curve; the authors say "only a rough estimate of the color transfer function" is needed; delta images are cleaned with a 3x3 median filter whose size is "directly related to the expected calibration error and expected image noise". [read] — [Jaynes et al.](https://www.eecs.yorku.ca/~mbrown/pdf/vis01_jaynes.pdf)
- Jaynes et al. assume the camera has an unoccluded view of the surface (camera mounted overhead), and report a visible boundary error "due to reprojection error as well as inter-frame latency". Handling "dynamic ambient illumination, surface inter-reflection" is listed as future work. [read] — [Jaynes et al.](https://www.eecs.yorku.ca/~mbrown/pdf/vis01_jaynes.pdf)
- Hilario and Cooperstock (McGill, 2004-2005): offline geometric calibration (projector-to-camera homographies) and colour calibration ("projector-to-camera color transfer matrices"), then online camera-view synthesis and pixel-wise comparison to detect occluders; improvements were "variable thresholding for dark regions and morphological smoothing for noise reduction". The lab lists "hand detection and tracking" as an application of occlusion detection. [read] — [McGill Shared Reality Lab project page](https://srl.mcgill.ca/projects/projector/)
- The same lab's follow-up (Audet and Cooperstock, PROCAMS 2007) dropped predicted-image comparison for stereo depth / tracking, stating "Existing shadow removal methods either cannot handle dynamic video playback at 60 fps or require special hardware". [read] — [McGill Shared Reality Lab project page](https://srl.mcgill.ca/projects/projector/)
- Liao, Yang and Zhang (CVPRW 2006 / IEEE PAMI 2008), "visual echo cancelation": calibrate a per-pixel geometric and photometric projector-to-camera mapping, predict the camera view of the projected image, and classify each camera pixel as echo (matches prediction) or non-echo foreground (hands, pen strokes). This is the closest published analogue of the current filter. [read] — [Liao, Yang, Zhang, Robust and Accurate Visual Echo Cancelation](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Their system ran at "about 8 fps on a NVIDIA GeForce 6800" with XGA projectors on a white matte surface covering about 500x500 camera pixels. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Their stated limitation: "Our system currently can only work at night or under weak constant environment light, it cannot deal with sun light, because it is too strong and it changes all the time". [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- The earlier Zhou, Zhang and Huang paper (ICIP 2004) "estimates the incident light and derive[s] the surface albedo based on both incident light and reflection", using geometric plus colour calibration. [read, abstract only] — [Microsoft Research publication page](https://www.microsoft.com/en-us/research/publication/visual-echo-cancellation-projector-camera-whiteboard-system/)
- VIRTOS (Homma and Nakajima, VISAPP 2014) classifies reference images for background subtraction under projection into three types: (1) memorised real background, (2) dynamically estimated background from recent frames, (3) "synthesized background: by predicting the color of each pixel from the mapping relation" learned at initialisation (citing Hilario 2004, Licsar 2010, Kale 2004, Audet 2012, Dai 2012). [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)
- VIRTOS's verdict on type (3): "In theory, method (3) enables the real-time production of any background with arbitrary colors and images. However, mapping all of the colors necessitates a large look-up table, which must be constructed in a complex initialization. Furthermore, it is difficult to adapt to ambient light changes without reconstructing the look-up table." [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)

Why colour / appearance-based hand detection fails under projection

- VIRTOS: "because the color of the hand or finger is overwhelmed by the projector's light, skin color extraction based on hue value does not work in most cases", and the hand's shadow "disrupts analysis of the hand/finger shape". [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)
- Kjeldsen, Pinhanez et al. (IBM Everywhere Displays, FG 2002) reportedly state that the hand's appearance changes drastically as it moves through the projection and that projected light overwhelms the inherent colour of surfaces; a companion paper describes a touch widget that looks for an in-pause-back motion pattern. An 81% correct-detection figure for button touches appeared in a search summary but could not be tied to the 2002 paper. [search-summary] — [Kjeldsen et al., Interacting with Steerable Projected Displays](https://scispace.com/pdf/interacting-with-steerable-projected-displays-1w32wtyn56.pdf); [Pinhanez et al., Applications of Steerable Projector-Camera Systems](https://lear.inrialpes.fr/people/triggs/events/iccv03/cdrom/procams03/pinhanez_kjeldsen_levas_pingali_podlaseck_sukaviriya.pdf)
- A 2015 projected-surface gesture paper motivates switching to a depth camera because colour-based hand detection is hurt by lack of illumination and "there can be interference from the projection system itself due to image projection". [read, abstract] — [KSII TIIS 2015, Implementation of Gesture Interface for Projected Surfaces](https://www.koreascience.kr/article/JAKO201508449474245.page)

Visible-light systems that worked, and their numbers

- VIRTOS: front projector plus "a single commodity camera" on a pale wall; a button touch is detected from the area of the hand's shadow, which "becomes very small when the button is touched"; response time about 150 ms; the slider "proved suitable as a controller for a Breakout-style game". [read] — [VIRTOS abstract](https://www.scitepress.org/Papers/2014/47286/)
- Everywhere Switch (Nozaki and Nakajima, VISAPP 2015): projected buttons at about 400 cm, single camera beside the projector; foreground (finger or shadow) extraction F > 0.97 and finger/shadow segmentation F about 0.8 under dim, semi-bright and bright conditions. They chose an ordinary camera because "sufficient accuracy cannot be expected from a depth camera in our assumed environmental conditions". [read] — [Everywhere Switch abstract](https://www.scitepress.org/Papers/2015/53076/); [paper text](https://scitepress.org/PublishedPapers/2015/53076/pdf/index.html)
- Hu et al., "Bare-fingers Touch Detection by the Button's Distortion in a Projector-Camera System": one standard camera and one projector; touch judged from distortion of the projected button on the finger; 1.00% missed and 2.08% false detections on a virtual keyboard. [search-summary] — [index record](https://manuscript.isc.ac/inventory/49/104238.htm)
- Dai and Chung, "Touchscreen Everywhere" (PROCAMS 2012; IEEE SMC-B 2013): a random binary structured-light pattern is embedded imperceptibly in the normal display; "the observed image data, plus the known projection content" decide whether a finger is present and touching; demonstrated on grey, yellow and textured surfaces in normal and dark ambient light. [read] — [project page](https://jwdai.github.io/Research/TouchEverywhere/TouchEverywhere.htm)
- Letessier and Bérard (UIST 2004): bare-finger tracking with Image Differencing Segmentation and fast rejection filters, 25 Hz with 80 ms average latency on commodity hardware. [search-summary] — [IIHM publication page](https://iihm.imag.fr/en/publication/LB04a)
- Bonfire (Kane et al., UIST 2009): pico-projectors with colour cameras; a secondary blog summary says adaptive Gaussian background modelling plus skin detection. [search-summary, secondary source] — [Bonfire paper](https://homes.cs.washington.edu/~matthai/pubs/uist09_bonfire.pdf)

Why the field moved to IR / depth (baselines only)

- Google Research (2023), learning-based touch detection for a lamp-form projector-camera system: "we remove the projected graphics from the infrared images using an infrared band-pass filter mounted in front of the infrared cameras", following PlayAnywhere, which analysed shadows from an IR illuminant. [read] — [Learning to Detect Touches on Cluttered Tables](https://ar5iv.labs.arxiv.org/html/2304.04687)
- DIRECT (Xiao, Hudson, Harrison, ISS 2016) merges depth and IR imagery; 15% better touch detection and 55% lower positional error than the next-best depth method; "requires no prior calibration or background capture". [read] — [DIRECT project page](https://www.chrisharrison.net/index.php/Research/DIRECT)
- VIRTOS: "It is easy to extract the foreground from infrared images ... However, infrared devices are costly." [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)

Learned photometric models (CompenNet / DeProCams line)

- DeProCams (Huang, Sayama, Ling, 2021) learns a projector-to-camera forward model that can "simulate the camera-captured image when a novel projector image is projected", with an explicit projector direct-light (occlusion) mask; trained for 1,000 iterations in about 5 minutes on a GTX 1080Ti; camera images 320x240. [read] — [DeProCams](https://ar5iv.labs.arxiv.org/html/2003.03040)
- DeProCams relighting accuracy with 50 training images, averaged over 23 setups: PSNR 27.98 dB / RMSE 0.0719 in direct-light regions and PSNR 26.18 dB / RMSE 0.0883 over the whole image; per-pixel thin-plate-spline plus structured light gets 27.67 dB / 0.0731 in direct-light regions but needs 42 extra structured-light images. [read] — [DeProCams, Table 2](https://ar5iv.labs.arxiv.org/html/2003.03040)
- DPCS (2025) replaces the network with differentiable path tracing, models the camera response as exposure gain, white-balance coefficients and per-channel gamma, and reports that 15 training samples beat prior methods using 100, at the cost of longer inference. [read] — [DPCS](https://ar5iv.labs.arxiv.org/html/2503.12174)
- GS-ProCams (2024) uses 2D Gaussian splatting with explicit projector response, surface materials and global illumination; "600 times faster and uses only 1/10 of the GPU memory" than NeRF-based ProCams, and works under ambient light with only an RGB camera and projector. [read] — [GS-ProCams](https://ar5iv.labs.arxiv.org/html/2412.11762)
- CompenNet: pre-trained on 500 sampling images on a white surface, then fine-tuned with as few as 32 images for a new setup. [read] — [CompenNet](https://ar5iv.labs.arxiv.org/html/1904.04335)

### Inferences
- The best published forward models still leave an RMSE of roughly 0.07-0.09 on a 0-1 scale (about 18-22 grey levels of 255) against a static, exposure-locked camera. The current filter's tolerance of 24 grey levels sits at that noise floor, so a hand that changes the pixel by less than about 10% is not separable by per-pixel difference alone. More calibration images will not fix this; extra cues (shadow, ratio consistency, spatial support, time) are needed.
- None of the learned ProCam models was built or evaluated for foreground detection, and all assume a static scene; they are sources of a better predicted image, not hand detectors.
- Browser practicality: families (a) and (b) are per-pixel arithmetic and fit a WebGL/WebGPU fragment shader easily at 480-960 px. The published systems that reported good numbers used widget-local tests on static buttons, which matches games with large dwell targets.

### Gaps
- I could not read Hilario and Cooperstock's 2004 paper or thesis, Summet et al. (TVCG 2007), Audet's direct-alignment papers, Licsar and Szirányi, or Kale 2004, so their accuracy figures are missing.
- Tele-Graffiti's hand/fingertip detection method under projector light was not found in any source reached. — [CMU RI page, not read in detail](https://www.ri.cmu.edu/publications/tele-graffiti-a-camera-projector-based-remote-sketching-system-with-hand-based-user-interface-and-automatic-session-summarization)
- Unverified background knowledge: Visual Panel (Zhang et al., 2001) tracks a fingertip on a sheet of paper, not on projected content; OmniTouch and WorldKit use depth cameras. I did not read these this session.
- Unverified: Borkowski, Letessier and Crowley's SPOD ("simple pattern occlusion detector") widgets monitor luminance in small projected regions; the only confirmation is that VIRTOS and Everywhere Switch cite the two Borkowski papers as pointing/dwell widget work.
- Nothing published for 2024-2026 on RGB-only hand detection over dynamic projection was found before the search budget ran out; absence here is not evidence that none exists.

## 2. How accurate must the geometric, photometric and temporal models be, and is a six-colour global calibration enough?

### Takeaway
Published predicted-image systems linearise the camera response first, model colour mixing per pixel (or use per-pixel lookup tables), lock exposure and white balance, tolerate about one pixel of misregistration by searching a small neighbourhood, and match each camera frame to the exact projected frame. A six-image calibration is the published minimum for the per-pixel linear mixing model, but only when camera and projector non-linearities are handled separately, which a single mid-grey sample does not do.

### Cited Findings

Photometric model

- Grossberg, Peri, Nayar and Belhumeur (CVPR 2004) recover their per-pixel radiometric model with "only six projected and captured images". A related Columbia patent describes a per-pixel 3x3 colour-mixing matrix computed from six images, and says four can sometimes suffice. [search-summary] — [Grossberg et al. CVPR 2004](https://www.cs.columbia.edu/~belhumeur/conference/projector-cvpr04.pdf); [US 7,663,640](https://patents.google.com/patent/US7663640)
- The Columbia group states: "We have determined the minimum number of images needed to perform such a radiometric calibration", and later added real-time adaptive updating for dynamic scenes. [read] — [Columbia CAVE, Project Anywhere](https://www1.cs.columbia.edu/CAVE/projects/pr_any/pr_any.php)
- Liao et al. write the camera colour as ambient plus colour-mixing matrix times the non-linear projector response, then passed through the camera response. Because of the two non-linearities a direct table would be prohibitively large; "if we find out the camera response curve g(), we can recover the irradiance value", after which "the resulting irradiance values are linear and additive". [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Their calibration: estimate the camera response curves, capture a black frame (ambient table), then project every intensity 0-255 of each pure primary; the result is a per-camera-pixel 256x3 table of linearised RGB. Prediction is LUT_R[r] + LUT_G[g] + LUT_B[b] - 2*ambient, and the captured frame is linearised before comparison. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- They note the linear-camera assumption "may not be true for most consumer cameras", and that photometric calibration "should be both color- and position-dependent". [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Treating R, G and B independently "is equivalent to assuming the color mixing matrix V is diagonal"; their error maps (bins <10, 10-25, 25-65, >65 grey levels) show the full model with visibly lower error than three independent transfer functions. [read] — [Liao, Yang, Zhang, Fig. 7](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- CompenNet's review: the compensation function involves "camera and the projector sensor radiometric responses, lens distortion/vignetting, defocus, surface material reflectance and inter-reflection"; non-linear methods used 9^3 = 729 sampling images (Sajadi et al.) and 5^3 = 125 (Grundhöfer and Iwai, thin-plate spline). [read] — [CompenNet related work](https://ar5iv.labs.arxiv.org/html/1904.04335)
- Grundhöfer and Iwai's method needs no radiometric pre-calibration of camera or projector and handles clipping with a luminance adjustment step. [search-summary] — [Disney Research page](https://studios.disneyresearch.com/2015/09/14/robust-error-tolerant-photometric-projector-compensation/)
- Projectors emit light at zero input (black offset) and luminance falls off toward the periphery; a fall-off "as large as 40-60%" within one projector is reported, while chrominance stays nearly constant spatially. [search-summary] — [Majumder and Stevens, TVCG 2003](https://www.cs.unc.edu/Research/ootf/publications/Majumder_TVCG03.pdf)
- Clipping: under low global illumination the captured surface image "suffers from camera gamut clipping due to the limitation of camera dynamic range" (CompenNet); Liao et al. say it is "very difficult to clearly capture the writing while keeping the projected contents not saturated". [read] — [CompenNet](https://ar5iv.labs.arxiv.org/html/1904.04335); [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)

Camera settings

- CompenNet: "The camera exposure mode, focus mode and white balance mode are set to manual, the global lighting is fixed during the data capturing and system validation." [read] — [CompenNet](https://ar5iv.labs.arxiv.org/html/1904.04335)
- Background Matting v2 (known-background network): "We recommend using our method with a simple-textured background, fixed exposure/focus/WB setting, and a tripod for the best result." [read] — [BGMv2](https://ar5iv.labs.arxiv.org/html/2012.07810)
- DeProCams: projector recalibration "is needed when the projector settings change, such as brightness, contrast and color profiles". [read] — [DeProCams](https://ar5iv.labs.arxiv.org/html/2003.03040)

Geometric model

- Jaynes et al. reach "sub-pixel accuracy, typically between 0.4 and 0.6 pixels" mean reprojection error and super-sample the predicted image. [read] — [Jaynes et al.](https://www.eecs.yorku.ca/~mbrown/pdf/vis01_jaynes.pdf)
- Liao et al. found "quite some false negatives in the identified echo pixels ... primarily due to the error in the geometric calibration and color quantization"; their fix is to search the predicted image "in a small neighborhood, typically less than 3x3" and accept a pixel as echo if any neighbour matches, followed by a 3x3 median filter on the foreground mask. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- They offer two geometric calibrations: a homography for flat surfaces and a direct per-pixel mapping "valid for any type of projector-camera configuration, even if the display surface is not planar". Their surface was "not very rigid" and the projector image unstable, and the neighbourhood search absorbed it. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- A standard Gray-code structured-light mapping used as the geometric baseline in DeProCams takes 42 images. [read] — [DeProCams](https://ar5iv.labs.arxiv.org/html/2003.03040)

Temporal model

- Liao et al.: display and capture run in different threads and "these delays vary due to many factors"; they draw a four-digit bar code in a corner of every projected image, keep projected frames in a circular buffer by ID, and decode the bar code in each camera frame to fetch the matching projector frame. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- In rolling-shutter cameras, "just-in-time exposure and readout of the individual scanlines creates a shear of the exposure intervals along the time axis". [read] — [Bradley et al., PROCAMS 2009](https://www.cs.ubc.ca/labs/imager/tr/2009/Bradley-PROCAMS-2009/)
- In Chrome, requestVideoFrameCallback reports presentationTime and expectedDisplayTime, may fire one v-sync late, and exposes captureTime only as additional metadata in WebRTC applications. [read] — [MDN, requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

### Inferences
- About the current filter (from reading its source): it already stores a per-pixel black level, a per-pixel 3x3 mixing weight and a per-pixel exponent, so it is a per-pixel model, not a global one. Its departures from the published recipe are: (1) it adds channel contributions in the camera's encoded space with one exponent that lumps projector gamma and camera response together, which is only exact for black, white and mid-grey; mixed and saturated colours will be mispredicted; (2) it fits the projector non-linearity from a single grey level, where Liao et al. sample all 256 levels per primary; (3) auto-exposure and auto-white-balance are corrected by a clamped additive offset per channel, whereas an exposure change is multiplicative in linear light; (4) the captured frame is never linearised.
- A realistic browser calibration that follows the literature: linearise the camera once (a grey ramp of perhaps 9-17 levels per primary instead of 256, interpolated), keep per-pixel black and 3x3 mixing in linear light, and estimate a per-frame gain per channel from unoccluded pixels (robust median of observed/predicted ratio) instead of an additive offset. This is tens of extra calibration frames, not hundreds.
- The neighbourhood search the filter uses (plus/minus one reference pixel at 320 px wide) matches Liao's "less than 3x3" advice only if residual misregistration is below about one reference pixel; with a corner-only homography and lens distortion, errors near the edges are likely larger, which argues for a dense structured-light map or a larger search radius near high-contrast artwork edges.
- A corner bar code or similar frame ID drawn by the game and read back from the camera frame would replace the measured-delay heuristic with exact frame matching. With an unsynchronised rolling-shutter webcam a camera row may integrate two consecutive rendered frames, so the prediction should allow a blend of adjacent frames; this blend point is an inference, not something a source stated.
- Browser practicality: all of this is ordinary shader work. The hard constraint is exposure locking (see section 4).

### Gaps
- No source read gives a numeric tolerance linking photometric error to hand-detection accuracy; the 18-22 grey-level floor above is my reading of DeProCams' RMSE.
- How large the lens distortion and homography residual are for a MacBook camera at 2-4 m was not researched.
- Unverified: typical webcam plus projector end-to-end latency ranges, and whether Chrome exposes per-frame capture timestamps for local getUserMedia streams on macOS.
- Fujii, Grossberg and Nayar (CVPR 2005) use a co-axial projector-camera and adapt with one-frame lag according to a third-party review; not read. [search-summary] — [paper record](https://mlanthology.org/cvpr/2005/fujii2005cvpr-projector)

## 3. Which cues are most robust for a hand that is itself lit by the projector and casts a shadow?

### Takeaway
The best-supported cue is the shadow: it is the one region whose colour does not depend on the projected content, and two commodity-camera systems built touch detection on it. Ratio (albedo) tests in linear light and brief active colour changes of a target are the next best supported; plain hue/skin colour is the worst.

### Cited Findings
- VIRTOS: "The key idea is that the shadow color does not depend on the projected color." When a large foreground covers a button, the button is briefly switched to a different colour; pixels that do not change are shadow, and a very small shadow area means touch. No morphology or shape analysis is needed. [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html)
- VIRTOS keeps a per-button reference image that is "continuously updated to account for changes in ambient light" and reports robustness to illumination differences. [read] — [VIRTOS abstract](https://www.scitepress.org/Papers/2014/47286/)
- Everywhere Switch separates foreground from the projected button, then splits it into finger and shadow regions and uses the ratio of their areas to time the touch; finger/shadow segmentation reached only F about 0.8 while foreground extraction exceeded 0.97. [read] — [Everywhere Switch](https://www.scitepress.org/Papers/2015/53076/)
- The shadow exists "due to the perspective difference between the projector and the camera"; the projection surface should be flat and light-coloured so the camera can see the shadow. [read] — [VIRTOS paper text](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html); [Everywhere Switch paper text](https://scitepress.org/PublishedPapers/2015/53076/pdf/index.html)
- Generic shadow test in background subtraction: "A shadow is detected if pixel is a darker version of the background"; the threshold Tau bounds how much darker (0.5 means more than twice darker is not shadow), after Prati et al., PAMI 2003. [read] — [OpenCV BackgroundSubtractorMOG2 docs](https://docs.opencv.org/4.x/d7/d7b/classcv_1_1BackgroundSubtractorMOG2.html)
- Albedo ratio: Liao et al. compute, per channel, captured / predicted for foreground pixels to recover marker colour; it "can sometime generate noisy color output in dark regions in which the albedo ratio is biased by the sensor noise or camera demosaicing", and they stabilise it with 61x61 neighbourhood voting. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Jaynes et al. detect shadows as regions darker than the predicted image and brighten them from a second projector; their demonstrations include a person moving in front of the display. [read] — [Jaynes et al.](https://www.eecs.yorku.ca/~mbrown/pdf/vis01_jaynes.pdf)
- Dark regions are the weak spot of comparison methods: McGill needed "variable thresholding for dark regions". [read] — [McGill project page](https://srl.mcgill.ca/projects/projector/)
- Pattern displacement / distortion: Dai and Chung probe "the 3D world immediately above the table surface" with an embedded pattern; Hu et al. use distortion of the projected button on the finger. [read / search-summary] — [Touchscreen Everywhere](https://jwdai.github.io/Research/TouchEverywhere/TouchEverywhere.htm); [Hu et al. index record](https://manuscript.isc.ac/inventory/49/104238.htm)
- Motion: Everywhere Displays-style widgets interpret the path of the hand (in-pause-back); related work separates hand from shadow by movement. [search-summary] — [Pinhanez et al. PROCAMS 2003](https://lear.inrialpes.fr/people/triggs/events/iccv03/cdrom/procams03/pinhanez_kjeldsen_levas_pingali_podlaseck_sukaviriya.pdf)
- Pointing (dwell) versus touch: Everywhere Switch describes pointing as a finger dwelling on a widget for a fixed time, used by Borkowski et al., Goto et al. and Kim et al. [read] — [Everywhere Switch paper text](https://scitepress.org/PublishedPapers/2015/53076/pdf/index.html)
- Known-background networks also break on shadows: BGMv2 "fails when the subject casts a substantial shadow on, or matches color with, the background ... and when the background is highly textured". [read] — [BGMv2](https://ar5iv.labs.arxiv.org/html/2012.07810)

### Inferences
- A fully shadowed pixel receives only ambient light plus projector black level, so it should look like the black calibration frame whatever the game draws. "Observed is close to the black frame while predicted is bright" is therefore a cheap, content-independent shadow detector the current filter could add; today a shadow is just "different from predicted" and is indistinguishable from a hand. A hand candidate with an adjacent shadow blob on the side away from the projector is much stronger evidence than a palm score alone.
- For games that only need a palm centre and dwell, the shadow can itself be the input signal when the hand is close to the surface (shadow and hand nearly coincide); the offset between them grows with hand height, which also gives a rough hover cue.
- A ratio test (observed / predicted per channel in linear light) should be more exposure-tolerant than the filter's absolute difference: a hand over the surface gives a spatially coherent, non-unit ratio, while exposure drift gives a global ratio. This is an inference from Liao's albedo equation, not a published hand detector.
- VIRTOS's brief colour flip suits arcade targets: when a candidate sits on a target, pulse the target's colour for one or two frames and check which pixels follow.
- Suggested ranking for this setup: shadow test, then spatially coherent ratio deviation, then active colour pulse on targets, then temporal persistence / dwell, with hue-based skin tests last.
- Browser practicality: all are per-pixel or small-region statistics, trivially real-time.

### Gaps
- No paper read quantifies shadow-based detection for many simultaneous hands, for floor projection with standing players (whose bodies cast large shadows), or with the camera far off the projector axis.
- Shadow visibility depends on ambient level and projector/camera geometry; with a TV instead of a projector there is no cast shadow at all, so this cue is projector-only (my reasoning, unverified by a source).
- Texture/edge-mismatch cues and parallax of ordinary (non-pattern) content on a raised hand: no source found.

## 4. Cheap optical tricks: polarisers, channel / narrow-band separation, fill light, exposure locking

### Takeaway
A polariser on the camera is well supported for LCD TVs but should not be expected to work for a projector on a matte wall or floor, because ordinary screens depolarise the light and many 3LCD projectors polarise green orthogonally to red and blue anyway. Locking exposure and white balance is standard practice in every ProCam paper read, but in Chrome on macOS it is only implemented for UVC (external USB) cameras.

### Cited Findings

Polarisation

- "Polarized light reflected from an ordinary motion picture screen typically loses most of its polarization, but the loss is negligible if a silver screen or aluminized screen is used." [read] — [Wikipedia, Polarized 3D system](https://en.wikipedia.org/wiki/Polarized_3D_system)
- All LCD (3LCD) and LCoS projectors contain internal linear polarisers; DLP output is unpolarised, so a polariser costs about 50% of the light without selectivity. [read] — [Projector Reviews, Passive 3D Projection part 5](https://www.projectorreviews.com/home-theater-and-projectors-the-technical-side/passive-3d-projection-part-5/)
- "Most and perhaps all of the Epson 2D 1080p projectors using their 3LCD design have the orientation of the polarization of the green primary color rotated 90 degrees from that of the red and blue colors"; some Sony SXRD models are reported similar; Panasonic 3LCD models with "Smooth Screen" appear to depolarise their output. [read] — [Projector Reviews, part 5](https://www.projectorreviews.com/home-theater-and-projectors-the-technical-side/passive-3d-projection-part-5/)
- Diffuse reflection is largely depolarised by multiple subsurface scattering, while specular reflection preserves polarisation. [search-summary] — [Embedded polarizing filters to separate diffuse and specular reflection](https://arxiv.org/pdf/1811.02608); [SPIDeRS](https://arxiv.org/pdf/2312.04553)
- For LCD panels: Eldridge et al. describe a vision-based tabletop whose LCD "allows for total removal of screen interference by utilising the polarising nature of LCD technology". A patent places a polariser over the camera lens to block the view of an LCD screen and notes it works best with highly polarised LCDs. [search-summary] — [ACU research bank record](https://acuresearchbank.acu.edu.au/items/cce752eb-306d-40a4-9338-6151557b01f4); [US 9,445,154](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/9445154)
- PolarTrack notes current displays emit polarised light, through the LC stack on LCDs or through an anti-reflection polariser on OLEDs. [search-summary] — [Microsoft Research, PolarTrack](https://microsoft.com/en-us/research/uploads/prod/2018/04/2018-PolarTrack.pdf)
- Practitioner report: a forum user fixing projection "echo" under normal light says "many years ago i did something using linear polarizing filters, one for the projector and one for the camera twisted of 90 degrees". Single anecdote; screen material not stated. [read] — [TroikaTronix forum thread](https://community.troikatronix.com/topic/3538/7-days-to-go-and-still-i-cant-make-this-work/17)

Wavelength separation

- Dolby 3D / Infitec puts filters in the projector that pass different narrow bands of red, green and blue for each eye, with complementary dichroic glasses; unlike polarised systems it "works with conventional projection screens". [read] — [Wikipedia, Dolby 3D](https://en.wikipedia.org/wiki/Dolby_3D)
- The practice answer in the same forum thread, and in the 2023 Google system, is an IR-pass filter on the camera with IR lighting, so the camera cannot see the projection at all. [read] — [TroikaTronix forum thread](https://community.troikatronix.com/topic/3538/7-days-to-go-and-still-i-cant-make-this-work/17); [Learning to Detect Touches on Cluttered Tables](https://ar5iv.labs.arxiv.org/html/2304.04687)

Exposure / white-balance locking

- Chromium added macOS support for the UVC controls brightness, colorTemperature, contrast, exposureMode, exposureTime, focusDistance, focusMode, saturation, sharpness and whiteBalanceMode in a commit dated 22 February 2023. [read] — [Chromium commit dfbffb18](https://chromium.googlesource.com/chromium/src/+/dfbffb185da65a3fab8a11f2f1ee2485dcd98063)
- A May 2022 webrtchacks article said manual exposure worked in Chrome on Windows, Linux and Android and left macOS out; controls depend on platform camera APIs and on the hardware, so getCapabilities() must be checked at runtime. [search-summary] — [webrtchacks](https://webrtchacks.com/?p=3807); [MDN, getCapabilities](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getCapabilities)

Ambient / fill light

- Evidence cuts both ways. Liao et al.'s predicted-image system only works "at night or under weak constant environment light". An earlier remote-sketching system instead raised ambient lighting so real ink was clearly darker than projected ink. Everywhere Switch reports stable foreground extraction across dim, semi-bright and bright rooms. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf); [Everywhere Switch](https://www.scitepress.org/Papers/2015/53076/)
- A practitioner tracking people under projection mounts the camera overhead and down-lights the area, then tunes a threshold to cut the feedback loop. [read] — [TroikaTronix forum thread](https://community.troikatronix.com/topic/3538/7-days-to-go-and-still-i-cant-make-this-work/17)

### Inferences
- TV mode: a linear polariser film on the webcam, rotated to extinction, is the cheapest high-value trick and is physically well grounded for LCD TVs. It needs enough ambient light on the hands, costs about one stop, and does nothing in software, so it is fully browser-compatible.
- Projector mode: do not rely on a camera polariser. On matte paint or flooring most polarisation is lost; with typical 3LCD units one polariser angle cannot extinguish green together with red and blue; DLP is unpolarised. A crossed pair (one on the projector, one on the camera) only helps to the extent the surface preserves polarisation.
- Reserving a colour channel (for example drawing games without blue and sensing in blue) or fitting complementary comb filters to projector and camera follow the same principle as IR separation and are consistent with the Dolby 3D mechanism, but I found no published ProCam evaluation; projector primaries leak into other camera channels, so the leak would still have to be predicted and subtracted.
- Constant, diffuse, steady fill light makes the hand carry a content-independent component and should help a hand detector; bright or changing ambient light hurts the predicted-image model and weakens shadows. A fixed lamp with exposure locked is the consistent reading of the evidence, but no source measured it.
- Exposure locking: the 2023 Chromium change covers UVC devices. An external USB webcam is therefore the practical route to manual exposure and white balance in Chrome on a Mac.

### Gaps
- Unverified: whether a MacBook's built-in camera exposes exposureMode / exposureTime / whiteBalanceMode through Chrome. It is not an external UVC device, so I expect not, but this must be tested with getCapabilities() on the actual machine.
- The W3C implementation-status table could not be loaded. — [w3c/mediacapture-image implementation status](https://github.com/w3c/mediacapture-image/blob/main/implementation-status.md)
- Unverified: HP Labs' ConnectBoard used wavelength-multiplexed filters so a camera behind a see-through screen does not see the projector; my search for it returned nothing relevant.
- No measurement found of residual polarisation after reflection from typical walls, floors or matte projection screens, nor of polariser-on-camera contrast for current OLED/LCD TVs.
- No controlled study found of fill-light level or direction versus hand-detection rate in a ProCam setup.

## 5. Timing tricks: reference frames, synchronisation, DLP timing, high frame rate

### Takeaway
True time-multiplexing (camera exposes only while the projector shows black or a known pattern) is published and effective but needs hardware sync; what a browser and consumer webcam can do is software frame tagging and slow, multi-frame probes.

### Cited Findings
- Purdue mixed-reality table: "the projector is synchronized with the camera, so it displays black while the camera takes a snapshot", using an electronic sync box that drives both devices. [search-summary] — [Purdue VR 2006 paper](https://www.cs.purdue.edu/homes/dxu/pubs/VR06.pdf)
- Liao et al. on that class of approach: it "requires modifications in hardware and it is usually difficult to synchronize a large network of projectors and camera in practice"; they used software frame IDs (bar codes) instead. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Unsynchronised structured light (SIGGRAPH Asia 2015) decodes patterns when projector and camera run "independently, at constant, but possibly different, frame rates", and "works both with global and rolling shutter cameras". [read, abstract] — [SIGGRAPH archive](https://history.siggraph.org/learning/unsynchronized-structured-light/)
- Consumer cameras lack sync hardware and have rolling shutters; strobe illumination or sub-frame optical-flow warping can compensate. [read, abstract] — [Bradley et al., PROCAMS 2009](https://www.cs.ubc.ca/labs/imager/tr/2009/Bradley-PROCAMS-2009/)
- Screen-camera communication work reports that unsynchronised links force the effective screen frame rate down to half the camera capture rate unless imperfect frames are specially decoded. [search-summary] — [LightSync, MobiCom 2013](https://unpaywall.org/10.1145%2F2500423.2500437)
- Single-chip DLP projectors show colours sequentially through a spinning colour wheel synchronised to the DMD; LED and laser models have no wheel; three-chip DLP has none. [read] — [Wikipedia, Digital light processing](https://en.wikipedia.org/wiki/Digital_light_processing)
- VIRTOS's colour flip is a slow, unsynchronised timing trick that works with a commodity camera: about 150 ms touch response. [read] — [VIRTOS abstract](https://www.scitepress.org/Papers/2014/47286/)
- Browser timing hooks: requestVideoFrameCallback gives presentationTime, expectedDisplayTime and presentedFrames per video frame; captureTime is listed only for WebRTC use. [read] — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

### Inferences
- Feasible in a browser: (1) a frame-ID marker rendered in a corner and decoded from the camera, replacing delay estimation; (2) target-local colour pulses held for several display frames so an unsynchronised 30 fps rolling-shutter webcam catches at least one clean frame; (3) occasional short full-screen grey or black "reference flashes" held for about 100 ms during natural pauses to re-estimate gain and ambient.
- Not feasible without hardware: per-frame black-frame insertion synced to exposure, exploiting DLP colour-wheel or PWM timing, and imperceptible embedded patterns, all of which need exposure control at the millisecond level and a sync signal.
- With a colour-wheel DLP projector and auto-exposure choosing a short shutter in a bright scene, a rolling-shutter webcam will likely record colour bands that no static photometric model predicts; a longer locked exposure avoids this. This is my reasoning from the colour-sequential mechanism, not a sourced measurement.

### Gaps
- Searches on DLP colour-wheel / rolling-shutter banding and on slope-disparity-gating touch sensing were not performed (budget exhausted).
- Unverified: Tsuji et al. (IEEE VR / TVCG 2021) sense touch on a projected screen with a synchronised laser-scanning projector and rolling-shutter camera ("slope disparity gating") that images only a thin layer above the surface; and Cotting et al. (ISMAR 2004) embed imperceptible patterns using DLP mirror timing with a synchronised camera. Both would be examples of visible-light approaches that need hardware sync.
- blue-c's use of shuttered projection for camera capture was not confirmed by the sources found.
- High-frame-rate consumer webcams (60-120 fps) in Chrome and what they buy here: not researched.

## 6. Content-design mitigations

### Takeaway
I found no measured, published design guidance for projected-game artwork under camera tracking; what exists is indirect: the systems that work project simple, static, known widgets on pale flat surfaces, and comparison methods are weakest in dark regions, on highly textured backgrounds and where foreground matches the background colour.

### Cited Findings
- VIRTOS and Everywhere Switch use static virtual buttons "indicated by a specific projected color" on a "pale-colored flat wall" / "flat lightly colored surface", chosen so the button is visible and the finger's shadow observable. [read] — [VIRTOS](https://scitepress.org/PublishedPapers/2014/47286/pdf/index.html); [Everywhere Switch](https://scitepress.org/PublishedPapers/2015/53076/pdf/index.html)
- Everywhere Switch selects projection areas by low RGB variance and high brightness in camera blocks. [read] — [Everywhere Switch paper text](https://scitepress.org/PublishedPapers/2015/53076/pdf/index.html)
- Predicted-image comparison needs special handling in dark projected regions (McGill: variable thresholds), and ratio cues are noisy there (Liao et al.). [read] — [McGill project page](https://srl.mcgill.ca/projects/projector/); [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- High-frequency content (text, drawings) is where misregistration hurts most, which is why Liao et al. added neighbourhood matching. [read] — [Liao, Yang, Zhang](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/Robust-and-Accurate-Visual-Echo-Cancelation.pdf)
- Known-background segmentation fails when the subject "matches color with the background" and "when the background is highly textured"; a simple-textured background is recommended. [read] — [BGMv2](https://ar5iv.labs.arxiv.org/html/2012.07810)
- The VIRTOS colour-change scheme reportedly fails when the user wears a black or very dark glove. [search-summary] — [VIRTOS paper](https://www.scitepress.org/Papers/2014/47286/pdf/index.html)

### Inferences
- These point the same way for game art: keep interaction zones large, static or slow-moving, flat-coloured and mid-to-bright (bright enough that a shadow and an albedo ratio are measurable, not so bright the camera clips); keep fine texture, text, particles and fast sprites away from detection zones or exclude a margin around their edges; avoid skin-like oranges and pinks where a ratio test must distinguish a hand.
- Very dark backgrounds are a trade-off, not a free win: they reduce the projected light on the hand (hand looks more like itself if there is ambient light) but remove the shadow cue and push the comparison into sensor noise.
- Because the app renders the content, it can also compute a per-region "detectability" map each frame (local contrast and motion of the rendered frame) and lower trust in hand candidates over busy regions; this is a design idea, not a published result.

### Gaps
- No vendor documentation (Lumo Play, Po-Motion, MotionMagix and similar) was reached; the search returned only patents and one forum thread.
- No user study or ablation measuring detection rate against background brightness, saturation, texture or motion was found.

## 7. Modern learning-based options

### Takeaway
Networks conditioned on a known background exist and are fast on desktop GPUs, and their training recipes (misalignment, colour jitter and synthetic shadow augmentation of the background input) map directly onto this problem, but none has been trained or evaluated on projector-lit hands, and their documented failure cases (shadows, textured backgrounds, colour match) are exactly this scenario.

### Cited Findings
- Background Matting v2 takes the frame plus a captured background image; HD at 60 fps and 4K at 30 fps on an RTX 2080 Ti; the MobileNetV2 variant has 5.0 M parameters (19 MB) and reaches HD at about 100 fps on the same GPU. [read] — [BGMv2](https://ar5iv.labs.arxiv.org/html/2012.07810)
- Its training perturbs only the background input 30% of the time with rotation (plus/minus 1 degree), translation (plus/minus 1%), brightness, contrast and saturation (0.82-1.18) and hue (plus/minus 0.1), and adds artificial shadows: "This small misalignment between input I and background B increases model's robustness on real-life captures." [read] — [BGMv2 appendix](https://ar5iv.labs.arxiv.org/html/2012.07810)
- Its limits: fails with substantial cast shadows, colour match with the background, and highly textured backgrounds; handheld use needs per-frame homography alignment and "is limited to small motion". [read] — [BGMv2](https://ar5iv.labs.arxiv.org/html/2012.07810)
- The official repository offers ONNX exports marked experimental and reported slower than PyTorch; no browser benchmark was found. [search-summary] — [BackgroundMattingV2 repository](https://github.com/PeterL1n/BackgroundMattingV2)
- BSUV-Net 2.0, a video-agnostic background-subtraction network, improves F-score by about 5% on unseen CDNet-2014 / LASIESTA videos via spatio-temporal augmentation; its real-time variant runs at about 29 fps. [read] — [BSUV-Net 2.0](https://ar5iv.labs.arxiv.org/html/2101.09585)
- Learned ProCam forward models can supply the predicted background: DeProCams trains in about 5 minutes from tens of images on a desktop GPU; DPCS needs as few as 15 samples; all assume a fixed viewpoint or static scene and manual camera settings. [read] — [DeProCams](https://ar5iv.labs.arxiv.org/html/2003.03040); [DPCS](https://ar5iv.labs.arxiv.org/html/2503.12174); [CompenNet](https://ar5iv.labs.arxiv.org/html/1904.04335)
- The only recent learning-based interactive ProCam system found avoids the problem optically (IR band-pass) and runs its touch network on-device at 30 fps. [read] — [Learning to Detect Touches on Cluttered Tables](https://ar5iv.labs.arxiv.org/html/2304.04687)

### Inferences
- The most promising learned design for this app is a small two-input network (camera crop plus predicted-camera crop, optionally their ratio) trained on synthetic composites: real hand cut-outs re-lit by random "projected" textures, pasted over the predicted background with misalignment, gain / gamma error, blur, delay (wrong-frame) and synthetic shadows. BGMv2's augmentation list is a ready template. This is a proposal, not a published result.
- The same projection-style augmentation could be used to fine-tune a palm detector so it stops firing on artwork; no published evidence found either way.
- Browser practicality: a MobileNet-scale two-input segmentation net at 256-480 px is plausible on Apple-Silicon WebGPU, but I have no measured browser numbers; published speeds are desktop-GPU PyTorch figures. Runtime performance is another researcher's scope.

### Gaps
- No dataset or pretrained model of hands under projector illumination was found.
- No published real-time change-detection network conditioned on a rendered or predicted frame for ProCam foreground detection was found before the search budget ran out.
- BGMv2 / BSUV-Net behaviour when the "background" changes every frame (as it does here) is untested in the sources read; both were designed for static or slowly varying backgrounds.
