import {randomSource} from './math.js'
import {CITIES,FIELD,BRIDGE} from './world.js'

const rand=randomSource(5160137)
export const TOWERS=[-781,1024]
export const TOWN_PLAN=CITIES.map(c=>{
  const towers=[]
  const lots=[]
  const nx=Math.floor(c.w/116), nz=Math.floor(c.h/122)
  const grove=randomSource(8751+Math.abs(c.x))
  for(let row=0;row<nz;row++) for(let col=0;col<nx;col++) {
    const u=(col+.5)/nx-.5, v=(row+.5)/nz-.5
    const cx=c.x+u*c.w,cz=c.z+v*c.h
    const business=rand()+Math.max(0,.59-Math.hypot(u,v))
    const radial=Math.hypot(u,v)
    const active=radial<.389||radial<.453+grove()*.135
    const greenspace=active&&grove()<.074+Math.max(0,radial-.28)*.31
    lots.push({x:cx,z:cz,active,greenspace,dense:radial<.341})
    const blocks=business>1.04 ? 1:2
    for(let i=0;i<blocks;i++) {
      if (blocks===2&&rand()<.17) continue
      const w=blocks===1?34+rand()*39:26+rand()*15
      const d=30+rand()*47
      const h=blocks===1?67+rand()*rand()*149:12+rand()*31
      const x=cx+(blocks===1?0:(i-.5)*49)+rand()*6-3
      const z=cz+rand()*13-6
      const block={x,z,w,d,h,style:Math.floor(rand()*6),aerial:rand()>.75}
      if(active&&!greenspace)towers.push(block)
    }
  }
  return {...c,nx,nz,towers,lots}
})

export const HANGARS=Array.from({length:7},(_,i)=>({
  x:FIELD.x-209,z:FIELD.z-930+i*202,w:104,h:20,d:131
}))
export const CONTROL={x:FIELD.x-179,z:FIELD.z+521,w:39,h:79,d:39}

function inBlock(x,z,t) { return Math.abs(x-t.x)<t.w/2+4 && Math.abs(z-t.z)<t.d/2+4 }

// The player can pass beneath the suspended span. The air above and below the
// deck is represented separately. Small trim such as antennas is cosmetic.
export function obstacleTop(x,z,y) {
  if (Math.abs(z-BRIDGE.z)<30 && x>=BRIDGE.x1 && x<=BRIDGE.x2) {
    if (TOWERS.some(t=>Math.abs(t-x)<18) && Math.abs(z-BRIDGE.z)>12) return 313
    if (y>=BRIDGE.alt-13) return BRIDGE.alt+2
  }
  if (Math.abs(x-FIELD.x)<300 && Math.abs(z-FIELD.z)<1210) {
    if (inBlock(x,z,CONTROL)) return FIELD.alt+CONTROL.h
    if (HANGARS.some(t=>inBlock(x,z,t))) return FIELD.alt+21
  }
  for(const c of TOWN_PLAN) {
    if (Math.abs(x-c.x)>c.w/2+10||Math.abs(z-c.z)>c.h/2+10) continue
    for(const t of c.towers) if (inBlock(x,z,t)) return c.alt+t.h
  }
  return 0
}
