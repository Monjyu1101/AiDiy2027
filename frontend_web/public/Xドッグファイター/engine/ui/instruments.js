import {RAD,DEG,TAU,mod,clamp,pad,lerp,clock} from '../math.js'
import {ICE,WHITE,SKY,GOLD,RED,DIM,DARK,BG,FAINT,INK,JP} from './ink.js'
import {FLARE_WAIT} from '../sim/weapons.js'
import {bearing} from '../sim/flight.js'
import {supplyRing} from './supply.js'
import {WIDTH} from '../world.js'

const ticks=['N','NE','E','SE','S','SW','W','NW']
const TAU90=TAU*.25
export function cockpitPanel(g,sim,w,h,chart,radius) {
  const p=sim.player,c=g.c
  const cx=w*.5,s=h*.5,k=Math.min(h/768,w/1000)
  const centre=h*.916
  const shift=Math.min(s*1.18,cx-117*k)
  const rpm=clamp(58+p.speed*.09+p.throttle*13,30,100)
  const temps=[p.speed/380,(p.agl%1000)/1000,rpm/100,(p.g+5)/17]
  for (let i=0;i<4;i++) {
    const x=cx+(i<2?-1:1)*s*.666, y=h*.5+s*(.738+(i%2)*.204)
    const a=temps[i]*Math.PI*1.74+Math.PI*.65
    g.line(x,y,x+Math.cos(a)*s*.071,y+Math.sin(a)*s*.071,WHITE,1.72)
    g.dot(x,y,s*.008,RED)
  }
  // On a tall display the digital screens take the two outer dials'
  // space. Give them opaque bezels so the needles cannot show through.
  if(shift-s*.666<110*k) {
    for(const sign of [-1,1]) {
      const panel=cx+sign*shift
      g.panel(panel-110*k,centre-66*k,220*k,132*k,'#111c28',9)
      g.panel(panel-105*k,centre-61*k,210*k,122*k,'#04101c',5)
    }
  }
  radar(g,sim,chart,cx-shift,centre-2,52*k,radius)
  c.save()
  c.translate(cx+shift,centre)
  c.scale(k,k)
  armaments(g,p,102,53,true)
  c.restore()
  // Central attitude display. It remains readable even against bright cloud.
  c.save()
  c.translate(cx,centre)
  c.scale(k,k)
  g.rect(-155,-59,310,124,'#041416')
  c.save()
  c.beginPath();c.arc(0,-1,50,0,TAU);c.clip()
  c.rotate(-p.bank)
  const level=clamp(p.pitch*59,-46,46)
  g.rect(-72,-75,144,75+level,'#145884')
  g.rect(-72,level,144,93,'#734626')
  g.line(-65,level,65,level,'#dbf7ff',1.8)
  for(let i=-6;i<=6;i++) if(i!==0) {
    const x=i%2?11:19
    g.line(-x,level+i*11,x,level+i*11,WHITE,1.02)
  }
  c.restore()
  g.arc(0,-1,51,'#769697',2)
  g.linePath([-37,0,-15,0,-10,7,0,0,10,7,15,0,37,0],GOLD,2.8)
  g.text('HDG',-131,-35,12,ICE)
  g.text(pad(Math.round(bearing(p))%360,3),-131,-12,23,ICE)
  g.text('FLR  '+(p.flareWait?p.flareWait.toFixed(1):'RDY'),-131,27,14,p.flareWait?GOLD:ICE)
  g.text('ENG',130,-35,12,ICE,'right')
  g.text(Math.round(rpm)+'%',130,-12,23,ICE,'right')
  for(let i=0;i<10;i++) for(let j=0;j<2;j++)g.rect(73+i*6,14+12*j,4,7,i<rpm/10?i>7?GOLD:ICE:'#263f42')
  c.restore()
}
export function compass(g,p,x,y) {
  const ctx=g.c
  const a=bearing(p)
  const grad=ctx.createLinearGradient(x-206,y,x+206,y)
  grad.addColorStop(0,'#08192900')
  grad.addColorStop(.34,'#06162999')
  grad.addColorStop(.66,'#06162999')
  grad.addColorStop(1,'#08192900')
  g.rect(x-206,y-16,412,41,grad)
  for(let i=Math.ceil((a-42)/5)*5;i<a+42;i+=5) {
    const px=x+(i-a)*4.82
    const v=mod(i,360)
    const d=v%15===0
    g.line(px,y+11,px,y+(d?21:16),d?WHITE:FAINT,1.5)
    if(d&&Math.abs(i-a)>8.7)g.text(v%45===0?ticks[v/45]:pad(v,3),px,y+1,14,WHITE,'center',2.6)
  }
  g.poly([x-26,y-13,x+26,y-13,x+26,y+12,x+5,y+12,x,y+18,x-5,y+12,x-26,y+12],BG,ICE,1.4)
  g.text(pad(Math.round(a)%360,3),x,y+1,19,ICE,'center')
}

export function airspeed(g,p,x,y,side,compact) {
  const left=side<0
  const value=left?p.speed*3.6:p.pos.y
  const flag=left?p.stall:p.low
  const accent=flag?GOLD:ICE
  const step=left?25:50
  const bx=x-53
  if (!compact) {
    const tx=x-side*60
    const grad=g.c.createLinearGradient(tx,y-102,tx,y+102)
    grad.addColorStop(0,'#0b182600')
    grad.addColorStop(.45,'#0319287a')
    grad.addColorStop(.55,'#0319287a')
    grad.addColorStop(1,'#0b182600')
    g.rect(tx-10,y-102,20,204,grad)
    g.line(tx,y-99,tx,y+99,'#00253786',3.4)
    g.line(tx,y-99,tx,y+99,'#b1ffefe0',1.28)
    for (let i=Math.max(0,Math.ceil(value/step-6));i<value/step+6;i++) {
      const ty=y-(i-value/step)*16.25
      if(Math.abs(y-ty)<18)continue
      const length=i%4===0?13:6
      g.line(tx,ty,tx-side*length,ty,'#00253792',3.4)
      g.line(tx,ty,tx-side*length,ty,ICE,1.3)
      if(i%4===0&&Math.abs(y-ty)<83) g.text(Math.round(i*step),tx-17*side,ty,12,WHITE,left?'left':'right',2)
    }
  }
  g.poly([bx,y-17,bx+106,y-17,bx+106+(left?9:0),y,bx+106,y+17,bx,y+17,bx-(left?0:9),y],BG,accent,1.35)
  g.text(pad(value,left?3:1),x+8,y+2,25,accent,'right')
  g.text(left?'km/h':'m',x+14,y+5,13,WHITE)
  if(compact)return
  g.text(left?'S P D':'A L T',x,y-31,14,WHITE,'center',3)
  g.text(left?'M '+(p.speed/340).toFixed(2):'AGL '+pad(p.agl,1),x,y+35,15,flag?GOLD:WHITE,'center',3)
  g.text(left?p.g.toFixed(1)+' G':(p.climb>=0?'+':'')+Math.round(p.climb)+' m/s',x,y+55,13,WHITE,'center',2.7)
}

export function attitude(g,p,camera,x,y,h,full) {
  const c=g.c
  const pp=.5*h*camera.projectionMatrix.elements[5]
  c.save()
  c.translate(x,y)
  if(full) {
    c.beginPath()
    c.rect(-h*.235,-h*.209,h*.47,h*.386)
    c.clip()
  }
  c.rotate(-p.bank)
  const pitch=p.pitch*DEG
  const level=Math.round(pitch/5)*5
  const wide=full?152:125
  const tall=full?178:104
  c.beginPath()
  c.rect(-wide-32,-tall,wide*2+64,tall*2)
  c.clip()
  for(let i=level-20;i<=level+20;i+=5) {
    if(Math.abs(i)>90) continue
    const yy=pp*Math.tan((pitch-i)*RAD)
    if(Math.abs(yy)>tall-10)continue
    const w=i===0?wide:i%10===0?wide*.76:wide*.57
    const inner=full?42:60
    if(w<=inner)continue
    c.globalAlpha=(full?.87:.57)*clamp((tall-Math.abs(yy))/50,.2,1)
    if(i<0)c.setLineDash([5,4])
    for(const sign of [-1,1]) {
      const a=inner*sign,b=w*sign
      const end=yy+(i>=0?6:-6)
      g.linePath([a,yy,b,yy,b,end],INK,3)
      g.linePath([a,yy,b,yy,b,end],ICE,1.4)
      if(full&&i%10===0) {
        c.setLineDash([])
        g.text(i,b+sign*9,yy,13,ICE,sign>0?'left':'right',2.3)
        if(i<0)c.setLineDash([5,4])
      }
    }
  }
  c.restore()
  if(!full)return
  const radius=205
  for(let i=-60;i<=60;i+=15) {
    const sin=Math.sin(i*RAD),cos=Math.cos(i*RAD),a=radius+(i%30===0?10:5)
    g.line(x+radius*sin,y-radius*cos,x+a*sin,y-a*cos,INK,3.1)
    g.line(x+radius*sin,y-radius*cos,x+a*sin,y-a*cos,ICE,1.5)
  }
  const r=clamp(-p.bank,-1.05,1.05)
  c.save()
  c.translate(x,y)
  c.rotate(r)
  g.poly([-6,-radius+14,0,-radius+2,6,-radius+14],ICE,INK)
  c.restore()
}

export function radar(g,sim,map,x,y,r,scale=5200) {
  const c=g.c,p=sim.player
  const ratio=r/scale
  c.save()
  c.translate(x,y)
  g.dot(0,0,r+4,'#061525d9')
  g.arc(0,0,r+3,'#a8d3e483',1)
  c.beginPath()
  c.arc(0,0,r,0,TAU);c.clip()
  c.save()
  c.rotate(-p.heading)
  if(map?.naturalWidth) {
    const size=WIDTH*ratio
    c.globalAlpha=.42
    c.drawImage(map,-size/2-p.pos.x*ratio,-size/2-p.pos.z*ratio,size,size)
    c.globalAlpha=1
  }
  g.text('N',0,-r+13,14,WHITE,'center',2)
  for(let i=0;i<36;i++) {
    const angle=i*TAU/36,s=Math.sin(angle),k=Math.cos(angle),d=r-(i%9===0?9:4)
    g.line(s*d,k*d,s*r,k*r,FAINT,1.35)
  }
  c.restore()
  g.poly([0,0,-r*.51,-r,r*.51,-r],'#76fff10f')
  for(const s of [-1,1])g.line(0,0,s*r*.51,-r,'#9fdcd76b',1)
  g.arc(0,0,r*.5,'#a5ece15c',1)
  g.arc(0,0,r*.2,'#a5ece14d',1)
  g.line(-r,0,r,0,'#b3edd85e',1)
  g.line(0,-r,0,r,'#b3edd85e',1)
  const sin=Math.sin(p.heading),cos=Math.cos(p.heading)
  function mark(t,color,size,angle,selected=false,supply=false) {
    const dx=(t.x-p.pos.x)*ratio,dz=(t.z-p.pos.z)*ratio
    const d=Math.hypot(dx,dz)
    const k=Math.min(1,(r-7)/Math.max(1,d))
    const x=k*(dx*cos+dz*sin),y=k*(-dx*sin+dz*cos)
    if(supply) {
      supplyRing(g,x,y,size,color)
      return
    }
    if(selected)g.arc(x,y,9.3,color,1.75)
    if(angle!=null) g.fighter(x,y,size,color,angle-p.heading)
    else g.dot(x,y,size,color)
  }
  for(const gate of sim.supplyGates)
    mark(gate.pos,gate.readyAt>sim.time?'#8495ab':undefined,4.7,null,false,true)
  for(const m of sim.missiles)mark(m.pos,m.friendly?ICE:RED,3.25)
  for(const e of sim.enemies) {
    if(!e.alive)continue
    mark(e.pos,sim.target===e?GOLD:'#ff6643',.71,e.heading,sim.target===e)
  }
  g.fighter(0,0,.92,ICE)
  c.restore()
  g.pill((scale/1000).toFixed(1)+' km',x,y+r,12,WHITE,BG,60)
}

export function armaments(g,p,x,y,compact=false) {
  const width=compact?205:231
  const h=compact?107:133
  const l=x-width
  g.panel(l,y-h,width,h,BG,11)
  const hp=p.hp<=28?RED:p.hp<=53?GOLD:ICE
  const heat=p.jam?RED:p.heat>.72?GOLD:ICE
  g.rect(l+13,y-h+14,3,19,hp)
  g.text('ARMOR',l+24,y-h+24,15,WHITE)
  g.text(p.hp+'%',x-16,y-h+24,19,hp,'right')
  const w=width-31
  for(let i=0;i<20;i++) {
    const a=l+16+i*(w/20)
    g.rect(a,y-h+40,w/20-1.7,6,i<p.hp*.2?hp:'#355367')
  }
  const line=y-h+66
  g.text('MSL',l+16,line,15,WHITE)
  const missiles=clamp(p.ammo,0,8)
  for(let i=0;i<8;i++) {
    const xx=l+67+i*(w-96)/8
    g.poly([xx,line+6,xx+3,line-5,xx+6,line-8,xx+8,line-5,xx+5,line+6],i<missiles?ICE:'#3a566d')
  }
  g.text(pad(missiles),x-16,line+1,20,p.ammo?ICE:RED,'right')
  g.text('GUN',l+16,line+24,15,WHITE)
  g.rect(l+68,line+20,w-102,6,'#3a566d')
  g.rect(l+68,line+20,(w-102)*p.heat,6,heat)
  g.text(p.jam?'HOT':Math.round(p.heat*100)+'%',x-16,line+24,14,heat,'right')
  if(!compact) {
    g.text('FLR',l+16,line+48,15,WHITE)
    g.rect(l+68,line+44,w-102,5,'#3a566d')
    g.rect(l+68,line+44,(w-102)*(1-p.flareWait/FLARE_WAIT),5,p.flareWait?GOLD:ICE)
    g.text(p.flareWait?p.flareWait.toFixed(1)+'s':'RDY',x-16,line+48,14,p.flareWait?GOLD:ICE,'right')
  }
}

