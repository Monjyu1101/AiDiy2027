import {Vector3} from '../three.js'
import {supplyMarker} from './supply.js'
import {TAU,RAD,pad,clamp,lerp} from '../math.js'
import {SAFE_LAUNCH,canDeflect} from '../sim/weapons.js'
import {ICE,WHITE,SKY,GOLD,RED,DIM,DARK,BG,FAINT,INK} from './ink.js'

const screen=new Vector3(),cam=new Vector3(),point=new Vector3()
const warn='#ff6044',tracked='#ffe25c',threat='#ff8967'
const halfPi=Math.PI*.5
function coords(v,camera,w,h) {
  cam.copy(v).applyMatrix4(camera.matrixWorldInverse)
  screen.copy(v).project(camera)
  const x=(.5+.5*screen.x)*w,y=(.5-.5*screen.y)*h
  const angle=(Math.abs(cam.x)+Math.abs(cam.y)<.01&&cam.z>0)?Math.PI:Math.atan2(cam.x,cam.y)
  return {x,y,angle,depth:-cam.z,on:cam.z<-.2&&x>34&&x<w-34&&y>63&&y<h-72}
}

function brackets(g,x,y,r,color,width=2) {
  for(const sx of [-1,1]) for(const sy of [-1,1]) {
    const ox=x+sx*r,oy=y+sy*r
    const edge=[x+r*.47*sx,oy,ox,oy,ox,y+r*.47*sy]
    g.linePath(edge,INK,width+2.5)
    g.linePath(edge,color,width)
  }
}
function arrow(g,x,y,a,color,big) {
  const c=g.c
  c.save()
  c.translate(x,y);c.rotate(a)
  const s=big?1:.65
  c.scale(s,s)
  g.poly([0,-15,10,7,0,2,-10,7],color,INK,2.25)
  if(big)g.linePath([-8,11,0,7,8,11],color,2.33)
  c.restore()
}

function target(g,e,sim,camera,w,h,compact,cockpit) {
  const {x,y,on,angle}=coords(e.pos,camera,w,h)
  const selected=e===sim.target
  const locked=selected&&sim.locked
  const color=locked?tracked:selected?WHITE:e.leader?GOLD:warn
  const distance=e.range<10000?Math.round(e.range)+' m':(e.range/1000).toFixed(1)+' km'
  const dash=cockpit&&y>h*.685
  if(!on||dash||y<141&&Math.abs(x-w/2)<155) {
    const px=w/2+Math.sin(angle)*(selected?w*.32:w*.338)
    const py=Math.max(160,cockpit?h*(.425-.228*Math.cos(angle)):h*.467-Math.cos(angle)*(selected?h*.333:h*.367))
    arrow(g,px,py,angle,color,selected)
    if(selected) g.pill(distance,px,py+(Math.cos(angle)<-.3?-31:31),compact?18:14,WHITE)
    return
  }
  const projected=e.range>1?camera.projectionMatrix.elements[5]*h*5/e.range:30
  const r=clamp(projected,selected?20:12,48)
  if(selected) {
    if(locked) {
      g.arc(x,y,r+5.7,INK,4.5)
      g.arc(x,y,r+5.7,tracked,2.15)
    } else if(sim.lockTime>0) {
      g.arc(x,y,r+5.7,INK,4)
      g.arc(x,y,r+5.7,GOLD,2.8,-halfPi,sim.lockTime*TAU-halfPi)
    }
    brackets(g,x,y,r,color,2.46)
    const title=e.tracked?'追尾中':sim.blocked?'遮蔽':locked?(e.leader?'ACE  LOCK':'LOCK'):e.leader?'ACE':'TGT '+pad(e.id)
    // Place the target caption inward if the speed or altitude scale
    // would otherwise cover it. Keep the aircraft itself unobscured.
    const middle=Math.abs(y-h*.47)<129
    const inner=middle&&Math.abs(x-w*.5)>148
    const sign=(inner&&x>w*.5)||x>w-160?-1:1
    const lx=x+sign*(r+(compact?63:53))
    const tx=clamp(lx,60,w-60)
    const dy=clamp(y,Math.abs(tx-w*.5)<193?166:134,cockpit?h*.671-41:h-143)
    const labelSize=compact?18:14,labelWidth=compact?90:69
    g.pill(title,tx,dy-labelSize*.82,labelSize,locked?DARK:color,locked?tracked:BG,labelWidth)
    g.pill(distance,tx,dy+labelSize*.85,labelSize,WHITE,BG,labelWidth)
    if(e.hp<e.maxHp||e.leader) {
      g.rect(tx-labelWidth*.5,dy+labelSize*1.72,labelWidth,4,INK)
      g.rect(tx-labelWidth*.5,dy+labelSize*1.72,labelWidth*Math.max(0,e.hp/e.maxHp),4,color)
    }
    if(canDeflect(e)) {
      if(e.range>SAFE_LAUNCH)g.pill('FLR 装備',tx,dy+labelSize*3,labelSize-1,WHITE,'#983f25ea',labelWidth)
      else g.pill('接近成功',tx,dy+labelSize*3,labelSize-1,ICE,BG,labelWidth)
    }
  } else {
    brackets(g,x,y,r,color,1.94)
    if(!compact)g.text(e.leader?'ACE':pad(e.id),x,y-r-11,13,color,'center',3)
  }
}

function reticle(g,x,y,sim) {
  const color=sim.gunReady?tracked:ICE
  for (const [stroke,w] of [[INK,3.25],[color,1.65]]) {
    for(const s of [-1,1]) {
      g.line(x+s*9,y,x+s*29,y,stroke,w)
      g.line(x+s*9,y,x+s*9,y+3.6,stroke,w)
    }
    g.line(x,y-8,x,y-17,stroke,w)
    g.dot(x,y,w+.34,stroke)
  }
  if(sim.hitMark>0) {
    for(const i of [-1,1])for(const j of [-1,1])g.line(x+i*10,y+j*10,x+i*22,y+j*22,WHITE,3)
  }
}

export function targeting(g,sim,camera,w,h,compact,mode,cockpit=false) {
  supplyMarker(g,sim,camera,w,h,compact,cockpit,coords)
  const p=sim.player
  const here=coords(point.copy(p.pos).addScaledVector(p.forward,1450),camera,w,h)
  // Draw the lead cue behind the lock symbol. Both use the same camera as
  // the 3D target, including during roll and FOV transitions.
  const e=sim.target
  if(sim.inRange&&!sim.blocked&&e?.alive&&e.range<2110&&mode<2) {
    const pip=coords(sim.pip,camera,w,h),tgt=coords(e.pos,camera,w,h)
    if(pip.on&&tgt.on&&Math.hypot(pip.x-tgt.x,pip.y-tgt.y)>24) {
      g.c.setLineDash([4,5])
      g.line(tgt.x,tgt.y,pip.x,pip.y,'#e2fff7b3',1.44)
      g.c.setLineDash([])
      g.arc(pip.x,pip.y,8,INK,3.9)
      g.arc(pip.x,pip.y,8,sim.gunReady?GOLD:ICE,1.93)
      g.dot(pip.x,pip.y,2,ICE)
    }
  }
  if(here.on&&mode<2) {
    reticle(g,here.x,here.y,sim)
  }
  for(const enemy of sim.enemies) if(enemy.alive&&enemy!==e)target(g,enemy,sim,camera,w,h,compact,cockpit)
  if(e?.alive)target(g,e,sim,camera,w,h,compact,cockpit)
  for(const m of sim.missiles) {
    if(m.friendly||m.lured)continue
    const p=coords(m.pos,camera,w,h)
    if(p.on&&p.y>132&&(!cockpit||p.y<h*.68)) {
      g.poly([p.x,p.y-13,p.x+13,p.y,p.x,p.y+13,p.x-13,p.y],null,RED,2.5)
    } else {
      arrow(g,w/2+Math.sin(p.angle)*w*.19,h*.44-Math.cos(p.angle)*h*.206,p.angle,RED,true)
    }
  }
  return here
}
