<div align="center">

<img src="docs/images/welcome.jpg" alt="The Afterglow welcome screen: Make your world come to life, over a glowing enchanted forest with pictures of four games" width="100%">

# Afterglow

### Point a laptop at a screen. The screen becomes a game you play with your hands.

[The games](#the-games) · [How it works](#how-it-works) · [Try it](#try-it) · [Set up your room](docs/guide.md)

</div>

## What it is

Afterglow turns any projector wall or TV into an interactive game. Put a laptop where its webcam can see the screen, and the picture starts reacting to people's hands. Several people can play at once.

**You need:** a laptop with a webcam, and a projector or TV. That's all. There are no controllers, headsets, special sensors or touchscreen.

1. **Connect** the laptop to the projector or TV, and point its webcam at the whole picture.
2. **Press Start setup.** Afterglow finds the screen by itself and checks that it can see your hands.
3. **Pick a game** and reach out.

Nine games are built in. They are made for children, need almost no reading, and work for one player or a group. Hand tracking runs on your own computer, and video is never uploaded.

## The games

Each is a complete experience with its own look, rules, music and ending.

<img src="docs/images/gallery.jpg" alt="The Afterglow game gallery showing all nine games" width="100%">

### Deep Glow
*Stir a dark sea until it shines.*

<img src="docs/images/deep-glow.jpg" alt="A huge glowing whale swimming through dark water with jellyfish, fish and ribbons of light" width="100%">

Hands push real simulated water, and the water carries light. Everyone's movement adds up. Fish come, then jellyfish, mantas and dolphins, and finally a whale as wide as the wall.

### Moon Garden
*Pour moonlight, grow a garden, and find out what the hill really is.*

<img src="docs/images/awakening.gif" alt="Animation: light spirals into the hill, the hill turns to face you, opens its eyes, and an aurora spreads as its antlers grow" width="100%">

Hold out your hands and flowers grow wherever the moonlight lands. When the meadow is full, everything goes quiet. The light lifts off the flowers and streams into the hill behind them, and the hill turns around and opens its eyes. Touch its nose.

### Paper Trail
*You are the hands of a paper theatre.*

| | |
|:---:|:---:|
| <img src="docs/images/paper-trail.jpg" alt="Pim the paper hedgehog crossing a folded paper bridge in a sunny cardboard meadow"> | <img src="docs/images/paper-trail-wood.jpg" alt="Pim in a dark paper wood, lit by a child's hand acting as a lantern"> |
| <img src="docs/images/paper-trail-dragon.jpg" alt="A patchwork paper dragon, half of it still crumpled and grey"> | <img src="docs/images/paper-trail-moon.jpg" alt="Pim riding the dragon to a smiling paper Moon while friends ride on clouds"> |

Pim the hedgehog has a letter for the lonely Moon. Pim walks; the children make the way possible. Fold down bridges, blow a boat across the river, be the lantern in the wood, hold an umbrella, and smooth out a furious crumpled dragon until it bursts into colour.

### Wet Paint
*A storybook has lost its colour. Pour it back.*

| | |
|:---:|:---:|
| <img src="docs/images/wet-paint.jpg" alt="Thick blue paint swept across an ink drawing, revealing a full-colour valley underneath"> | <img src="docs/images/wet-paint-finale.jpg" alt="A flock of paper birds in the players' colours flying over floating islands"> |

Thick paint with brush ridges that mixes like pigment, not light. Where it soaks in, the drawing comes alive. Watch out for the ink blots, which eat colour until you paint them into paper birds. Finished pages open up into 3D.

### Carry the Sun
*Take a lost baby sun home before the ship falls apart.*

| | |
|:---:|:---:|
| <img src="docs/images/carry-the-sun.jpg" alt="A brass spaceship cockpit with a small smiling sun in a glass dome, steering through asteroids"> | <img src="docs/images/carry-the-sun-planet.jpg" alt="The cockpit window filled by a glowing ringed black hole"> |

The wall is the windscreen. Steer together, patch leaks, chase sparks and keep the little sun warm. Things go wrong in more places than one person can reach, so the crew has to split up and shout.

### Harbour Light
*Keep the flame alive. Bring everyone home.*

| | |
|:---:|:---:|
| <img src="docs/images/harbour-light-dusk.jpg" alt="A stone lighthouse and a village of small houses at sunset"> | <img src="docs/images/harbour-light.jpg" alt="The lighthouse beam crossing a night sea to guide a small boat"> |

Gather the last sunlight, then guide small boats through a storm with beams from your own hands. Every boat has a crew, and someone waiting for them on the quay.

### The Quiet Bird
*Teach a small bird to sing.*

| | |
|:---:|:---:|
| <img src="docs/images/the-quiet-bird.jpg" alt="A small round bird on a nest in a cavern of glowing crystals reflected in water"> | <img src="docs/images/quiet-bird-sings.jpg" alt="The bird singing while arcs of light join the crystals"> |

A crystal cavern that is one big instrument. Whatever you touch lands on the beat and fits the chord, so nobody can play a wrong note. Holding crystals together opens harmonies one child can't reach. The finale plays the room's own tune back.

### Don't Drop the Dragon
*Two sides. One egg. Keep it in the air.*

| | |
|:---:|:---:|
| <img src="docs/images/dont-drop-the-dragon.jpg" alt="A yeti and a mushroom giant on floating ledges keeping a dragon egg in the air between them"> | <img src="docs/images/dragon-hatched.jpg" alt="The hatched baby dragon flying between the two sides"> |

A rally where both sides want the same thing. The egg hatches, the dragon grows, and at sunrise its enormous mother comes looking for it. Play in teams, or alone against a guardian who adapts to keep it close.

### Soccer
*A night match with the whole stadium watching.*

<img src="docs/images/soccer.jpg" alt="Animal players around a goal as confetti falls and the crowd celebrates" width="100%">

Animal team-mates, keepers, a crowd that cares, and a ball you push with your hands. Pass to the animals to charge up a comet shot.

## Why we built it

Screens usually make children sit still, alone, looking down. Afterglow asks them to stand up, reach out and do something together.

- **Everyone plays at once.** Anyone who walks up is in. There is nothing to hand around and no turns to wait for.
- **No reading needed.** Worlds explain themselves by reacting. If nobody works out what to do, they gently show it.
- **Nobody loses.** Danger is real, but failing changes the story instead of ending it. A wrecked boat gets towed home. A dropped dragon gets another chance.
- **Made for small people.** Everything a child has to touch sits in the lower two thirds of the picture, unless the point is to make them jump.
- **It scales with the room.** One child can finish alone. Six children get more to do at the same time.
- **Every world ends with a payoff.** Each one builds for a few minutes towards something enormous.
- **The camera stays private.** Hand detection runs on your own computer. Video is never uploaded.

## How it works

```mermaid
flowchart LR
    A[Webcam sees the wall] --> B[Find hands<br/>on this computer]
    B --> C{Real hand or<br/>projected art?}
    C -->|Hand| D[Track and smooth<br/>each hand]
    C -->|Art| X[Ignore]
    D --> E[World reacts]
    E --> F[Projector]
    F -. the camera sees this too .-> A
```

The hard part is the dotted line. The camera is looking at the same picture the projector is painting, and that picture is full of bright moving things. Most commercial systems we looked at avoid this with infrared or depth sensors. Afterglow does it with an ordinary webcam:

1. **It finds your screen.** A short pattern of coded markers works out exactly where the picture is in the camera's view.
2. **It learns your room.** Eight colours and two brightness changes teach it how your projector, wall and camera behave, and how much delay there is.
3. **It looks for hands.** A small neural network runs on the graphics chip, about 30 ms a frame on an M1.
4. **It ignores its own pictures.** Each possible hand is compared with what the app was showing at that moment. If the artwork explains it, it isn't a hand.
5. **It remembers.** Tracking bridges dropped frames and ignores one-frame flickers, so light follows a hand instead of jumping around.

### Under the hood

| | |
|---|---|
| **Rendering** | three.js with HDR bloom, filmic tone mapping, real-time fluid and paint simulation on the GPU |
| **Hand detection** | YOLOX nano through ONNX Runtime Web on WebGPU, in a worker, with a CPU fallback |
| **Sound** | Scores and effects synthesised live with Web Audio, with no audio files |
| **Performance** | Built for 60 frames a second on an M1 MacBook. Worlds lower their own resolution if hand tracking needs the graphics chip |
| **Tests** | 180 automated tests, including whole stories played from start to finish by simulated hands |
| **Stack** | Vite and plain JavaScript. No game engine, no framework, no server |

## Try it

You need [Node.js](https://nodejs.org) and Chrome.

```bash
git clone git@github.com:alexmattson/afterglow.git
cd afterglow
npm install
npm run build
npm run preview
```

Open **http://localhost:4173**.

**No projector handy?** Choose **Preview games**. The camera stays off and your mouse becomes a hand. Shift-click leaves a second hand in place.

**On a real wall:** mirror your display to a projector or TV, point the webcam at the whole picture, go fullscreen and choose **Start setup**. The setup finishes with a hand check that shows you exactly what the camera can see.

The [guide](docs/guide.md) covers room setup, calibration, shortcuts, measuring tracking and the rules for building a new world.

## Where it stands

Afterglow is a working prototype. All nine worlds play from start to finish, and tracking has been measured with a simulated camera and projector. What it needs now is time in real rooms with real children, which no simulation can replace.

**What we want to learn next**

- What children do in the first ten seconds, with nobody explaining
- How it holds up in bright rooms, on different projectors and with a crowd
- Whether an inexpensive infrared camera makes tracking rock solid in difficult rooms ([our research so far](reports/Reliable%20hand%20tracking%20for%20projection%20games.md))

**Where it could go:** classrooms, libraries, children's hospitals, museums, waiting rooms, birthday parties and living rooms. Anywhere with a blank wall and children who have been sitting too long.

## Credits

Afterglow grew out of [iPlay](https://github.com/seancreative/iplay) by Sean Tan, whose floor-projection games and motion engine were the starting point. Sean's original commit is kept in this repository's history.

| What | Source |
|---|---|
| Sea creatures, stadium animals and keeper, yeti and mushroom giant | [Quaternius](https://quaternius.com), CC0 |
| Boats and their animal crews | [Kenney](https://kenney.nl) Watercraft Kit and Cube Pets, CC0 |
| Asteroids | [Poly Haven](https://polyhaven.com), CC0 |
| Hand detection model | [YOLOX-Body-Head-Hand](https://github.com/PINTO0309/PINTO_model_zoo/tree/main/426_YOLOX-Body-Head-Hand) by Katsuya Hyodo, Apache-2.0 |
| Fallback hand models | MediaPipe palm detection from [OpenCV Zoo](https://github.com/opencv/opencv_zoo), and MediaPipe Tasks, Apache-2.0 |
| Painted backdrops, storybook pages and paper cut-outs | Made for Afterglow with Google Gemini |
| Other 3D models | Made for Afterglow in Blender |

Built by Alex Mattson with [Claude Code](https://claude.com/claude-code).

## License

No license has been chosen yet, so please ask before reusing the code. Third-party assets keep the licenses listed above.
