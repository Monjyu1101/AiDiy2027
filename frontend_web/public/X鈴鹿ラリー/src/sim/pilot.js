import {road,clamp} from './track.js'
export function drive(race){
  const b=race.me
  const r=road(b.s+b.v*.12)
  let target=r.line*.63
  for(const o of race.all){
    if(o===b||o.s<b.s||o.s>b.s+22)continue
    if(Math.abs(o.d-target)<2.44){
      target=clamp(o.d+(b.d>o.d?2.86:-2.86),-4.8,4.8)
    }
  }
  return {
    gas:1,brake:clamp((b.v-r.safe+.77)*.87,0,1),
    steer:clamp((target-b.d)*.24-b.side*.108+r.k*b.v*b.v*.036,-1,1)
  }
}
