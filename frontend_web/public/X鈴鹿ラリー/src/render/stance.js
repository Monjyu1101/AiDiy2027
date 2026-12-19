import {clamp,smooth} from '../sim/track.js'

// Model axes: +X is right, -Z is forward. Express the road plane along
// the rotated axles, even when the tyres slide across the racing line.
export function carStance(b,p){
  const yaw=b.drift||0, c=Math.cos(yaw),s=Math.sin(yaw)
  const ground=Math.atan(p.grade*c+p.bank*s)
  const bank=Math.atan((p.bank*c-p.grade*s)*Math.cos(ground))

  // The simulation follows the midpoint of the car. A nose-down arc can
  // put the front tyres underground while its midpoint is still in flight.
  // Allow the wheels to extend, then bound pitch by their remaining gap.
  const air=Math.max(0,b.air||0)
  const drop=.059*smooth(air*3)
  const limit=Math.atan((air-drop)/1.56)
  const free=(b.pitch??ground)-ground
  const tilt=clamp(free*smooth(air/.63),-limit,limit)
  // The unsprung axles meet the road first. Let the chassis continue to
  // pitch on its springs, without driving the hubs through the surface.
  const dive=clamp((free-tilt)*.22,-.041,.041)
  return {ground,bank,pitch:ground+tilt,drop,dive}
}
