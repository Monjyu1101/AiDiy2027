import {Vector3} from '../three.js'
import {MISSILES} from './weapons.js'

export const RECHARGE=30
const REPAIR=25,RADIUS=205
// Right, forward and altitude offsets in the departure frame. No combat RNG.
const slots=[[0,1750,0],[-2280,690,-140],[2300,-350,100],[0,-2450,-20]]
const delta=new Vector3()

export function makeSupplyGates(terrain,p) {
  return slots.map(([right,forward,height],id)=>{
    const pos=p.pos.clone().addScaledVector(p.right,right).addScaledVector(p.forward,forward)
    const dir=pos.clone().sub(p.pos).normalize()
    let top=0
    for(let x=-400;x<=400;x+=80)for(let z=-400;z<=400;z+=80)
      top=Math.max(top,terrain.at(pos.x+x,pos.z+z))
    pos.y=Math.max(pos.y+height,top+RADIUS+260)
    return {id,pos,dir,r:RADIUS,readyAt:0}
  })
}

export function updateSupply(sim) {
  const p=sim.player
  if(sim.result||!p.alive)return
  for(const gate of sim.supplyGates) {
    if(sim.time<gate.readyAt)continue
    // Both faces work. Intersect the actual flight segment with the open disc.
    const a=delta.subVectors(p.last,gate.pos).dot(gate.dir)
    const b=delta.subVectors(p.pos,gate.pos).dot(gate.dir)
    if(!(a<0&&b>=0||a>0&&b<=0))continue
    delta.copy(p.last).lerp(p.pos,a/(a-b))
    if(delta.distanceToSquared(gate.pos)>=gate.r*gate.r)continue
    const recovery=Math.max(0,Math.min(REPAIR,p.maxHp-p.hp))
    const ammo=Math.max(0,MISSILES-p.ammo)
    const cooled=p.jam||p.heat>0
    sim.lastSupply={time:sim.time,id:gate.id,recovery,ammo,cooled,hp:p.hp+recovery,stock:p.ammo+ammo}
    if(!recovery&&!ammo&&!cooled)return
    p.hp+=recovery
    p.ammo+=ammo
    p.heat=0
    p.jam=false
    gate.readyAt=sim.time+RECHARGE
    sim.emit('supply',sim.lastSupply)
    return
  }
}
