import {road,clamp} from './track.js'
export function drive(race){
  const b=race.me
  const r=road(b.s+b.v*.12)
  let target=r.line*.63
  for(const o of race.all){
    if(o===b||o.s<b.s||o.s>b.s+22)continue
    if(Math.abs(o.d-target)<1.28){
      target=clamp(o.d+(b.d>o.d?1.7:-1.7),-4.8,4.8)
    }
  }
  return {
    gas:1,brake:clamp((b.v-r.safe+.77)*.87,0,1),
    steer:clamp((target-b.d)*.24-b.side*.108+r.k*b.v*b.v*.035,-1,1)
  }
}
