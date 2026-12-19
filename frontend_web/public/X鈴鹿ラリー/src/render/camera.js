import {clamp,ease} from '../sim/track.js'

// Chase, cockpit, wide and rear view. Roll is measured in radians about the
// view axis. The camera follows the lateral weight transfer through a bend.
export const bankRatios=[
  [.49,.90,.31,.48],
  [.27,.6,.16,.31],
  [.084,.26,.04,.16],
  [0,0,0,0]
]
export function cameraBank(lean,bank,view,strength=0,back=false){
  const ratio=(bankRatios[strength]||bankRatios[0])[back?3:view]
  // Looking behind the car reverses the screen axes. Keep "up" aligned
  // with the car, including when the road surface itself is banked.
  return clamp((Math.atan(bank)-lean)*ratio*(back?-1:1),-1.02,1.02)
}
export function followLean(from,to,dt,cut=false){
  if(cut)return to
  return ease(from,to,14,dt)
}

// Preserve the view past the mirror in portrait. In smaller landscape
// windows, allow room on the right for the three control buttons.
export function mirrorLayout(width,height){
  const aspect=width/height,narrow=clamp((1.18-aspect)/.42,0,1)
  let x=.102*(1-narrow),scale=Math.min(1-.34*narrow,aspect*1.38)
  if(width<1000&&aspect>=.85){
    const buttons=width<=525?126:164
    const room=(.47*width-buttons)/height*2*.815*Math.tan(30.5*Math.PI/180)-.021
    scale=Math.min(scale,Math.max(.46,room/.204))
    x=clamp(room-.204*scale,0,x)
  }
  return {x,y:.403-.08*narrow,scale}
}

