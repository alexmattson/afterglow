import { validCorners } from './projectionMath.mjs';
export const PROFILE_KEY='iplay.projection.v7';
const OLD_KEY='iplay.projection.v6'; // same corners, but saved with the old palm detector
const modes=['yolox','yolox-max','palm','palm-fast','gpu','cpu'];
const bounded=(v,lo,hi,fallback)=>Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):fallback;
export function normalizeProfile(p){
  if(!p||!Array.isArray(p.corners)||!p.corners.every(Array.isArray)||!validCorners(p.corners))return null;
  if(!Array.isArray(p.viewport)||p.viewport.length!==2||!p.viewport.every(v=>Number.isFinite(v)&&v>0))return null;
  if(!Array.isArray(p.camera)||p.camera.length!==2||!p.camera.every(v=>Number.isFinite(v)&&v>0))return null;
  return {corners:p.corners.map(a=>[...a]),viewport:[...p.viewport],camera:[...p.camera],device:typeof p.device==='string'?p.device:'',backend:modes.includes(p.backend)?p.backend:'yolox',confidence:bounded(p.confidence,.2,.65,.25),tolerance:bounded(p.tolerance,10,55,24),filter:p.filter!==false,fullframe:p.fullframe===true};
}
export function readProfile(storage=globalThis.localStorage){try{const now=storage.getItem(PROFILE_KEY);if(now)return normalizeProfile(JSON.parse(now));const old=JSON.parse(storage.getItem(OLD_KEY));return normalizeProfile(old&&{...old,backend:'yolox'});}catch{return null;}}
export function writeProfile(p,storage=globalThis.localStorage){try{const clean=normalizeProfile(p);if(!clean)return false;storage.setItem(PROFILE_KEY,JSON.stringify(clean));return true;}catch{return false;}}
export function clearProfile(storage=globalThis.localStorage){try{storage.removeItem(PROFILE_KEY);storage.removeItem(OLD_KEY);return true;}catch{return false;}}
export function profileMatches(p,viewport,camera,device=''){
  return !!p&&p.viewport.every((v,i)=>Math.abs(v-viewport[i])<=2)&&p.camera.every((v,i)=>v===camera[i])&&(!p.device||!device||p.device===device);
}
