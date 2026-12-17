import {clamp,ease} from './track.js'

// Chase, rider, wide and rear view. Roll is measured in radians about the
// view axis. A rider's head follows most of the bike's lean into the corner.
export const bankRatios=[
  [.49,.90,.31,.48],
  [.27,.6,.16,.31],
  [.084,.26,.04,.16],
  [0,0,0,0]
]
export function cameraBank(lean,bank,view,strength=0,back=false){
  const ratio=(bankRatios[strength]||bankRatios[0])[back?3:view]
  // Looking over a shoulder reverses the screen axes. Keep "up" aligned
  // with the bike, including when the road surface itself is banked.
  return clamp((Math.atan(bank)-lean)*ratio*(back?-1:1),-1.02,1.02)
}
export function followLean(from,to,dt,cut=false){
  if(cut)return to
  return ease(from,to,14,dt)
}
