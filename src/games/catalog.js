import DeepGlow from '../experiences/deepGlow.js';
import MoonGarden from '../experiences/moonGarden.js';
import Starship from '../experiences/starship.js';
import Lighthouse from '../experiences/lighthouse.js';
import Stadium from '../experiences/stadium.js';
import LivingPaint from '../experiences/livingPaint.js';
import Resonance from '../experiences/resonance.js';
import PaperTrail from '../experiences/paperTrail.js';
import Arena from '../experiences/arena.js';
// Everything here has to meet the standard of Deep Glow and Moon Garden. Older games
// that did not (Bubble Reef, Paper Fish, Maze Rescue, Memory Match, Four in a Row,
// Block Drop and the early motion games) keep their modules but are not in the launcher.
export const GAMES=[DeepGlow,MoonGarden,PaperTrail,Starship,Lighthouse,Stadium,LivingPaint,Resonance,Arena].filter(g=>!g.hidden);
const overrides=new Map([
  [DeepGlow,['card-deep','Stir a dark sea until it glows and a whale comes','Experience']],
  [MoonGarden,['card-garden','Pour moonlight, grow a garden, wake the hill','Experience']],
]);
export function gameDetails(g){return overrides.get(g)||[g.art||'forest',g.description||'Play together',g.category||'Game'];}
