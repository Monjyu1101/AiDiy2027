import {clamp,smooth} from '../math.js'
import {FONT,INK} from './ink.js'

const MINT='#6dffaf',WAIT='#bbd2df'
export function supplyRing(g,x,y,r,color=MINT) {
  g.arc(x,y,r,INK,4)
  g.arc(x,y,r,color,2.1)
}

function badge(g,text,x,y,size,active) {
  const c=g.c,h=size*1.84,color=active?MINT:WAIT
  c.font='600 '+size+'px '+FONT
  const w=Math.ceil(c.measureText(text).width+size*1.6)
  const left=x-w/2,top=y-h/2
  g.panel(left,top,w,h,active?'#062b26e9':INK,5)
  g.text(text,x,y+1,size,color,'center')
}

// Only label one gate. Targets and the gunsight are painted over it.
export function supplyMarker(g,sim,camera,w,h,compact,cockpit,coords) {
  if(!sim.supplyGates.length||sim.result)return
  const p=sim.player,urgent=p.hp<=50||p.ammo<=2
  let nearest,visible
  for(const gate of sim.supplyGates) {
    const d=p.pos.distanceTo(gate.pos)
    const spot=coords(gate.pos,camera,w,h)
    if(urgent&&gate.readyAt<=sim.time&&(!nearest||d<nearest.d))nearest={spot,d}
    if(!spot.on||cockpit&&spot.y>h*.69||d>7500)continue
    if(!visible||d<visible.d)visible={gate,d,spot}
  }
  if(visible) {
    const {spot,gate,d}=visible
    const r=gate.r*camera.projectionMatrix.elements[5]*h/(2*spot.depth)
    const size=compact?21:15,y=spot.y-r*1.15-size*1.56
    const top=compact?h*.16+76:154
    const wait=Math.ceil(gate.readyAt-sim.time)
    if(y>top&&d>gate.r) {
      const label=wait>0?'再補給  '+wait+' 秒':'補給  '+Math.round(d)+' m'
      g.c.save()
      g.c.globalAlpha=smooth(top,top+25,y)*(1-smooth(5900,7500,d))
      badge(g,label,clamp(spot.x,5*size,w-5*size),y,size,wait<=0)
      g.c.restore()
    }
    if(wait<=0)return
  }
  if(!nearest||nearest.spot.on||nearest.d<300)return
  const a=nearest.spot.angle,s=compact?1.38:1
  const x=w*(.5+Math.sin(a)*.39),y=h*(.435-Math.cos(a)*(cockpit?.19:.23))
  const c=g.c
  c.save()
  c.translate(x,y)
  c.rotate(a)
  c.scale(s,s)
  g.poly([0,-18,7,-10,-7,-10],MINT,INK,1.8)
  supplyRing(g,0,0,6.4)
  c.restore()
}

export function supplyNotice(g,sim,x,y,compact) {
  const e=sim.lastSupply
  if(!e)return
  const age=sim.time-e.time
  const used=e.recovery||e.ammo||e.cooled
  const duration=used?2.45:1.45
  if(age<0||age>=duration)return
  const items=[]
  if(e.recovery)items.push('耐久 '+(e.hp-e.recovery)+'→'+e.hp)
  if(e.ammo)items.push('MSL '+(e.stock-e.ammo)+'→'+e.stock)
  if(e.cooled)items.push('機銃冷却')
  const message=used?'補給完了　'+items.join('　'):'耐久・弾薬は満タン'
  g.c.save()
  g.c.globalAlpha=1-smooth(duration-.42,duration,age)
  badge(g,message,x,y-8*(1-smooth(0,.15,age)),compact?22:18,true)
  g.c.restore()
}
