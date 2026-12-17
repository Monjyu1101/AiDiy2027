import {Vector3} from '../three.js'
import {clamp,damp,TAU} from '../math.js'
import {plane,advance,autopilot} from './flight.js'
import {intercept,fire,launch,visible} from './weapons.js'

const aim=new Vector3(),offset=new Vector3(),gun=new Vector3()
const Y=new Vector3(0,1,0)

export function bandit(sim,spawn) {
  const {id,x,y,z,heading,leader}=spawn
  const a=plane(id,x,y,z,heading,158+sim.random()*47)
  const difficulty=sim.config.difficulty,stage=sim.mission.approach
  const skill=sim.mission.pace*sim.difficulty.skill*(leader?1.24:1)
  // A visible FLR marker identifies the aircraft with a single decoy.
  // No die roll: fire at close range, damage it first, or bait the decoy.
  const guard=leader||
    (difficulty===2&&(id%2===1||stage>1&&id===2))||
    (difficulty===1&&(stage===1&&id===2||stage===2&&id%3===2||stage===3&&id%2===1))
  const initial=sim.mission.approach===1&&id<=2 ? 3.8+id : 1.7+id*.46
  Object.assign(a,{
    leader,skill,style:id%3,ammo:leader?3:1,range:0,facing:0,tracked:0,
    counter:guard?1:0,decoyTime:0,
    hp:leader?172:100,maxHp:leader?172:100,
    fireWait:2.82+sim.random()*1.65,launchWait:4.31+sim.random()*2.12,
    salvo:0,side:id%2?-1:1,phase:'merge',clock:initial,
    evade:new Vector3(),initial:a.forward.clone(),cool:0,
    radar:false,pattern:sim.random()*TAU,age:0
  })
  return a
}

function breakAway(sim,e) {
  const s=sim.random()>.5 ? 1:-1
  e.phase='break'
  e.clock=2.45+sim.random()*1.84
  e.cool=e.clock+1.84
  e.evade.crossVectors(e.forward,Y).multiplyScalar(s)
  e.evade.addScaledVector(e.forward,.38)
  e.evade.y=.25+sim.random()*.28
  e.evade.normalize()
}
function hunt(sim,e,ray,dt) {
  const p=sim.player
  if (e.clock<=0 && e.phase!=='hunt') {
    e.phase='hunt'
    e.clock=7.5+sim.random()*6
  }
  if (e.cool<=0 && (e.range<422 || (e.tracked&&e.range<1310&&e.leader)||e.decoyTime>1.83))breakAway(sim,e)
  if(e.phase==='merge') {
    ray.copy(e.initial)
    ray.y=Math.sin(sim.time*.91+e.pattern)*.076
  } else if (e.phase==='break') {
    ray.copy(e.evade)
  } else {
    const weave=Math.sin(e.age*1.17+e.pattern)
    ray.subVectors(p.pos,e.pos)
    ray.addScaledVector(p.velocity,clamp(e.range/680,0,1.94)*(.65+.16*weave))
    if(e.range>1450 && e.style!==0) {
      // The high element crosses above the merge, its wingman tries to
      // stay low on the opposite side. This separates the attack angles.
      const flank=e.style===1?1:-1
      ray.addScaledVector(p.right,flank*Math.min(1430,e.range*.33))
      ray.y+=e.style===1?-347:721
      if(e.range>2900&&e.style===1)ray.addScaledVector(p.forward,-860)
    }
    if(e.clock<1.8||e.tracked>0) {
      ray.addScaledVector(e.right,weave*clamp(e.range*.4,99,710))
      ray.y+=Math.cos(e.age*1.3)*185
    }
    if(e.clock<=0) e.clock=6.4+sim.random()*3.6
    if(ray.lengthSq()>.1) ray.normalize()
    else ray.copy(e.forward)
  }
  if(e.pos.y>5550) ray.y-=.75
  const t=sim.terrain
  let top=0
  for(let i=1;i<=4;i++) {
    const dist=i*e.speed*.79
    const future=t.at(e.pos.x+e.forward.x*dist,e.pos.z+e.forward.z*dist)
    top=Math.max(top,future)
  }
  if(top>e.pos.y-385 || e.agl<395) {
    ray.y=Math.max(ray.y,clamp((top+560-e.pos.y)/445,.12,1.86))
  }
  ray.normalize()
  const rate=(.393+.144*e.skill)*(e.phase==='break'?1.33:1)*clamp(e.skill,.69,1.39)
  autopilot(e,ray,rate,dt,1.25)
  const speed=(e.phase==='break'?226:e.range>1900?202:e.range<620?158:176)
    +(e.leader?16:0)+Math.sin(e.age*.49+e.pattern)*12
  e.throttle=clamp((speed-e.speed)/40,0,1)
  e.speed=damp(e.speed,speed,1.28,dt)
}

function attack(sim,e,dt) {
  const p=sim.player
  e.fireWait-=dt
  e.launchWait-=dt
  e.radar=false
  if(e.phase==='break'||e.range>3430||e.range<220||!p.alive) return
  const facing=offset.subVectors(p.pos,e.pos).normalize().dot(e.forward)
  if (facing<.798) return
  if(!visible(sim.terrain,e.pos,p.pos)) return
  const locked=facing>.927&&e.range<2690
  if(locked) {
    sim.threat=true
    e.radar=true
  }
  if (e.ammo>0 && sim.rockets && sim.hostileWait<=0 && e.launchWait<=0 && locked && e.range>817) {
    launch(sim,e,p)
    e.launchWait=18
    return
  }
  if(e.range>1530||e.fireWait>0) return
  if(e.salvo===0) e.salvo=3+Math.floor(sim.random()*3)
  intercept(e.pos,p,814,gun).sub(e.pos).normalize()
  if(gun.dot(e.forward)<.82) return
  fire(sim,e,gun,814,e.leader?7:5.5,(.031/e.skill)*sim.difficulty.spread)
  e.salvo--
  e.fireWait=e.salvo===0?(1.91+sim.random()*.65)/e.skill:.166
}

export function updateBandit(sim,e,dt) {
  e.age+=dt
  e.clock-=dt
  e.cool-=dt
  e.decoyTime=Math.max(0,e.decoyTime-dt)
  hunt(sim,e,aim,dt)
  advance(e,sim.terrain,dt,7.6)
  if(e.agl<138) {
    e.pos.y+=138-e.agl
    e.path.y=Math.max(.21,e.path.y)
    e.path.normalize()
  }
  attack(sim,e,dt)
}

// The demonstrator uses the same turn, lock, heat, projectile and damage
// paths as a player. It never writes directly to enemy health or score.
export function demoInput(sim) {
  const p=sim.player,e=sim.target
  const missileSafe=e&&e.range>497&&e.range<3820&&e.tracked===0
  const burst=sim.gunReady && e?.range<858 && p.heat<.84 && e.tracked===0 && sim.time>2.36
  const useMissile=sim.time>2.41 && sim.time-sim.demoShot>7.7 && missileSafe && sim.locked
  if(useMissile) sim.demoShot=sim.time
  return {
    pitch:0,roll:0,yaw:0,follow:sim.time>1.27,gun:!!burst,missile:!!useMissile,
    throttle:e?(e.range>2350&&p.speed<271?1:e.range<782&&p.speed>157?-.81:p.speed<181?.62:0):0,
    flare:!!sim.incoming && sim.incoming.distance<887 && !p.flareWait
  }
}
