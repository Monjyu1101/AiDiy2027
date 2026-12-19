import {Vector3} from '../three.js'
import {clamp,lerp,sat} from '../math.js'
import {guide} from './flight.js'
import {obstacleTop} from '../objects.js'

export const GUN_SPEED=1080
export const GUN_RANGE=2140
export const LOCK_RANGE=4400
export const FLARE_WAIT=5.5
export const MISSILES=8
const rel=new Vector3(),drift=new Vector3(),lead=new Vector3(),dir=new Vector3()
const delta=new Vector3(),line=new Vector3(),seek=new Vector3(),offset=new Vector3()

// First positive t with |relative position + velocity*t| == projectile speed*t.
export function leadTime(origin,target,speed) {
  rel.subVectors(target.pos,origin)
  const a=speed*speed-target.velocity.lengthSq()
  const b=rel.dot(target.velocity)
  const c=rel.lengthSq()
  if(a<=.01) return Math.sqrt(c)/speed
  return (b+Math.sqrt(b*b+a*c))/a
}
export function intercept(origin,target,speed,out) {
  const t=leadTime(origin,target,speed)
  return out.copy(target.pos).addScaledVector(target.velocity,t)
}

// Closest point in the relative sweep. Both bodies can move farther than
// their collision radii in a single tick without tunnelling.
export function hit(a,b,target,radius) {
  delta.subVectors(a,target.last)
  line.subVectors(b,target.pos).sub(delta)
  const t=sat(-delta.dot(line)/Math.max(.00001,line.lengthSq()))
  return delta.addScaledVector(line,t).lengthSq()<=radius*radius
}

export function visible(terrain,a,b) {
  const n=Math.min(64,Math.ceil(a.distanceTo(b)/84))
  for(let i=1;i<n;i++) {
    const t=i/n,x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t)
    if(terrain.at(x,z)>=y-4) return false
  }
  return true
}

export function lock(sim,cycle,dt) {
  const p=sim.player
  const previous=sim.target
  let selected=null,rank=-Infinity,oldest=null
  for (const e of sim.enemies) {
    if(!e.alive) continue
    dir.subVectors(e.pos,p.pos)
    e.range=dir.length()
    e.facing=dir.dot(p.forward)/Math.max(.1,e.range)
    if(!oldest) oldest=e
    let value=e.facing-.000032*e.range
    if(e===previous) {
      value+=e.facing>.935 ? .093 : .021
      if(sim.manualLock>0) value+=8
    }
    if(e.tracked>0) value-=2.38
    if(value>rank) {rank=value;selected=e}
  }
  sim.manualLock-=dt
  if (cycle&&previous) {
    selected=sim.enemies.find(e=>e.id>previous.id&&e.alive)||oldest
    sim.manualLock=6
  }
  if(previous!==selected) {
    sim.lockTime=0
    sim.locked=false
    sim.target=selected
  }
  const e=sim.target
  sim.blocked=false
  sim.inRange=false
  sim.gunReady=false
  if(e) {
    sim.inRange=e.facing>=Math.cos(sim.difficulty.cone)&&e.range<=LOCK_RANGE&&e.range>=72
    if (sim.inRange) {
      sim.blocked=!visible(sim.terrain,p.pos,e.pos)
      if (!sim.blocked) {
        intercept(p.pos,e,GUN_SPEED,sim.pip)
        sim.gunReady=e.range<=GUN_RANGE &&
          dir.subVectors(sim.pip,p.pos).normalize().dot(p.forward)>Math.cos(sim.difficulty.gun)
      }
    }
  }
  if(!sim.inRange||sim.blocked) {
    sim.lockTime=0
    sim.locked=false
    return
  }
  sim.lockTime=Math.min(1,sim.lockTime+dt/sim.difficulty.lock)
  if(!sim.locked&&sim.lockTime>=1) {
    sim.locked=true
    sim.emit('lock')
  }
}

export function fire(sim,plane,aim,speed,power,spread) {
  const friendly=plane===sim.player
  const p=plane.pos.clone().addScaledVector(plane.forward,8)
  p.addScaledVector(plane.right,(plane.side||1)*1.42).addScaledVector(plane.up,-.31)
  plane.side=-(plane.side||1)
  const v=aim.clone()
  v.addScaledVector(plane.right,(sim.random()-.5)*spread*2)
  v.addScaledVector(plane.up,(sim.random()-.5)*spread*2).normalize().multiplyScalar(speed)
  sim.bullets.push({id:++sim.serial,friendly,pos:p,last:p.clone(),v,power,age:0,life:GUN_RANGE/speed})
  if(friendly) {
    sim.stats.rounds++
    sim.emit('gun')
  } else sim.emit('hostileGun',{plane})
}

export function launch(sim,plane,target) {
  const friendly=plane===sim.player
  const side=plane.ammo%2===0?1:-1
  const pos=plane.pos.clone().addScaledVector(plane.right,side*3.8)
    .addScaledVector(plane.up,-.93).addScaledVector(plane.forward,2.5)
  const dir=plane.forward.clone()
  const missile={id:++sim.serial,pos,last:pos.clone(),dir,age:0,side,launchRange:plane.pos.distanceTo(target.pos),
    speed:plane.speed+145,friendly,target,life:friendly?9.5:7.5,lured:false,distance:pos.distanceTo(target.pos)}
  sim.missiles.push(missile)
  plane.ammo--
  if(friendly) {
    sim.stats.fired++
    target.tracked++
    sim.locked=false
    sim.manualLock=0
    sim.lockTime=0
    plane.launchWait=.76
    sim.emit('launch',{missile})
  } else {
    sim.emit('incoming',{missile})
    sim.caution=2.5
    sim.hostileWait=sim.difficulty.skill>1?7:11
  }
}

export function playerWeapons(sim,input,pressed,dt) {
  const p=sim.player
  lock(sim,pressed.cycle,dt)
  p.fireWait-=dt
  p.launchWait=Math.max(0,p.launchWait-dt)
  p.flareWait=Math.max(0,p.flareWait-dt)
  if(pressed.flare&&p.flareWait===0) {
    p.flareWait=FLARE_WAIT
    sim.stats.flares++
    sim.emit('flare',{pos:p.pos.clone()})
  }
  if(p.flareWait>FLARE_WAIT-1.52) {
    for(const m of sim.missiles) if(!m.friendly&&!m.lured&&m.distance<1490) {
      m.target=null
      m.lured=true
      m.life=Math.min(m.life,m.age+.93)
      m.dir.addScaledVector(p.right,.38).addScaledVector(p.up,-.36).normalize()
      sim.stats.evades++
      sim.emit('evade',{missile:m})
    }
  }
  if(input.gun && !p.jam) {
    if(p.fireWait<=0) {
      dir.copy(p.forward)
      if(sim.gunReady) dir.subVectors(sim.pip,p.pos).normalize()
      fire(sim,p,dir,GUN_SPEED,13,.0035)
      p.fireWait=.073
      p.heat=Math.min(1,p.heat+.0274)
      if(p.heat>=1) {
        p.jam=true
        sim.emit('overheat')
      }
    }
  } else {
    p.heat=Math.max(0,p.heat-dt*(p.jam?.324:.456))
    if(p.jam&&p.heat<=.018) {
      p.jam=false
      sim.emit('cooled')
    }
  }
  if (pressed.missile) {
    p.trigger=1
    if(p.ammo===0) sim.emit('empty')
    else if(!sim.locked) sim.emit('acquire')
  }
  if (!input.missile) p.trigger=0
  if (p.trigger>0&&sim.locked&&p.launchWait===0&&p.ammo>0&&
      sim.target.tracked===0) {
    launch(sim,p,sim.target)
    p.trigger=0
  }
}

export const SAFE_LAUNCH=1000
export function canDeflect(e) {
  return !!e?.counter&&e.hp>e.maxHp*.5
}

function deflect(sim,m,e) {
  if(!m.friendly||!canDeflect(e)||m.launchRange<=SAFE_LAUNCH||m.distance>498||m.age<.42)return false
  e.counter--
  e.decoyTime=2.25
  e.tracked=Math.max(0,e.tracked-1)
  e.cool=0
  m.lured=true
  m.target=null
  m.life=m.age+.69
  m.dir.addScaledVector(e.right,e.side*.32).addScaledVector(e.up,-.22).normalize()
  sim.stats.decoys++
  sim.emit('counter',{target:e})
  return true
}

function blockedShot(sim,b) {
  const {x,y,z}=b.pos
  return y<0 || y<sim.terrain.at(x,z) || (y<315&&y<obstacleTop(x,z,y))
}

export function moveShots(sim,dt) {
  const p=sim.player
  const bullets=sim.bullets
  let next=0
  for(const b of bullets) {
    b.age+=dt
    if(b.age>b.life) continue
    b.last.copy(b.pos)
    b.pos.addScaledVector(b.v,dt)
    let used=blockedShot(sim,b)
    if(used&&b.pos.distanceToSquared(p.pos)<760*760) {
      sim.emit('surface',{pos:b.pos,water:b.pos.y<=0&&sim.terrain.at(b.pos.x,b.pos.z)<=0})
    }
    if(!used) {
      if(b.friendly) {
        for(const e of sim.enemies) {
          if(e.alive&&hit(b.last,b.pos,e,23)) {
            sim.stats.hits++
            sim.damage(e,b.power,'gun')
            used=true
            break
          }
        }
      } else if (p.alive && hit(b.last,b.pos,p,12)) {
        sim.damage(p,b.power,'gun',b)
        used=true
      } else if(p.alive&&!b.passed&&b.pos.distanceToSquared(p.pos)<119*119&&
          delta.subVectors(b.pos,p.pos).dot(line.subVectors(b.v,p.velocity))>0) {
        b.passed=true
        sim.emit('whiz',{pos:b.pos,dir:b.v})
      }
    }
    if(!used) bullets[next++]=b
  }
  bullets.length=next
  next=0
  const missiles=sim.missiles
  sim.incoming=null
  for(const m of missiles) {
    m.age+=dt
    m.last.copy(m.pos)
    m.speed=Math.min(m.friendly?863:525,m.speed+dt*(m.friendly?293:124))
    let enemy=m.target
    if(enemy?.alive&&deflect(sim,m,enemy))enemy=null
    if(enemy?.alive&&m.age>.087) {
      const t=leadTime(m.pos,enemy,m.speed)
      seek.subVectors(enemy.pos,m.pos).addScaledVector(enemy.velocity,t*.91).normalize()
      guide(m.dir,seek,(m.friendly?2.91:.51*sim.difficulty.skill)*dt)
    }
    m.pos.addScaledVector(m.dir,m.speed*dt)
    let dead=m.age>=m.life||blockedShot(sim,m)
    let contact=false
    if(enemy?.alive&&!dead) {
      m.distance=m.pos.distanceTo(enemy.pos)
      if(hit(m.last,m.pos,enemy,m.friendly?53:28)) {
        if(m.friendly) sim.stats.missileHits++
        sim.damage(enemy,m.friendly?100:23,'missile',m)
        contact=dead=true
      } else if(!m.friendly && (!sim.incoming||m.distance<sim.incoming.distance)) sim.incoming=m
    }
    if(dead||enemy&&!enemy.alive) {
      if(m.friendly&&enemy)enemy.tracked=Math.max(0,enemy.tracked-1)
      if(!contact) sim.emit('burst',{pos:m.pos.clone(),friendly:m.friendly})
    } else missiles[next++]=m
  }
  missiles.length=next
}
