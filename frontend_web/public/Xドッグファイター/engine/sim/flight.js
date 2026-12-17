import {Vector3,Quaternion,Euler} from '../three.js'
import {DEG,RAD,PI,clamp,damp,lerp,smooth,sat,mod} from '../math.js'
import {obstacleTop} from '../objects.js'

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0),Z=new Vector3(0,0,1)
const moveQ=new Quaternion(),levelQ=new Quaternion(),tilt=new Quaternion()
const euler=new Euler(0,0,0,'YXZ')
const aim=new Vector3(),lateral=new Vector3(),back=new Vector3(),axis=new Vector3()
export const SPEED={min:58,stall:85,cruise:196,max:382}
export const LIMIT=12800
export const CEILING=8350

export function plane(id,x,y,z,bearing,speed) {
  const p={
    id,pos:new Vector3(x,y,z),last:new Vector3(x,y,z),q:new Quaternion().setFromAxisAngle(Y,-bearing),
    forward:new Vector3(),right:new Vector3(),up:new Vector3(),velocity:new Vector3(),path:new Vector3(),
    speed,throttle:0,heading:bearing,bank:0,pitch:0,climb:0,g:1,agl:y,clear:y,
    pitchRate:0,rollRate:0,yawRate:0,afk:0,low:false,stall:false,autoPull:false,
    outside:false,turning:false,hp:100,maxHp:100,alive:true,recovery:0
  }
  basis(p)
  p.path.copy(p.forward)
  p.velocity.copy(p.forward).multiplyScalar(speed)
  return p
}

export function basis(p) {
  p.forward.set(0,0,-1).applyQuaternion(p.q)
  p.right.copy(X).applyQuaternion(p.q)
  p.up.copy(Y).applyQuaternion(p.q)
  p.bank=-Math.atan2(p.right.y,p.up.y)
  p.pitch=Math.asin(clamp(p.forward.y,-1,1))
  p.heading=Math.atan2(p.forward.x,-p.forward.z)
}
export const bearing=p=>mod(p.heading*DEG,360)

// Turn along the shortest great circle, with a finite turn rate. Choose
// a stable axis at the antipode, e.g. an enemy directly at six o'clock.
export function guide(vector,dir,limit,guideAxis=Y) {
  const a=Math.acos(clamp(vector.dot(dir),-1,1))
  if(a<=limit) return vector.copy(dir)
  axis.crossVectors(vector,dir)
  if(axis.lengthSq()<1e-9) {
    axis.copy(guideAxis).addScaledVector(vector,-guideAxis.dot(vector))
    if(axis.lengthSq()<1e-9) axis.crossVectors(X,vector)
  }
  return vector.applyAxisAngle(axis.normalize(),limit).normalize()
}

export function autopilot(p,direction,turn,dt,bankLimit=1.22) {
  back.copy(p.forward)
  guide(back,direction,turn*dt,Y)
  lateral.crossVectors(back,Y).normalize()
  const angle=Math.atan2(lateral.dot(direction),back.dot(direction))
  const bank=clamp(angle*2.75,-bankLimit,bankLimit)
  const pitch=Math.asin(clamp(back.y,-1,1))
  const yaw=Math.atan2(-back.x,-back.z)
  levelQ.setFromEuler(euler.set(pitch,yaw,-bank,'YXZ'))
  // Point the nose at the reachable direction, ease only the roll component.
  moveQ.setFromUnitVectors(p.forward,back)
  p.q.premultiply(moveQ).slerp(levelQ,1-Math.exp(-4.8*dt)).normalize()
  basis(p)
}

function clearance(p,terrain,seconds) {
  const x=p.pos.x+p.velocity.x*seconds,z=p.pos.z+p.velocity.z*seconds
  const y=p.pos.y+p.velocity.y*seconds
  return y-Math.max(terrain.at(x,z),obstacleTop(x,z,y))
}

export function advance(p,terrain,dt,response=11) {
  p.last.copy(p.pos)
  const prev=p.path.dot(p.up)
  p.path.lerp(p.forward,1-Math.exp(-response*dt)).normalize()
  p.velocity.copy(p.path).multiplyScalar(p.speed)
  p.pos.addScaledVector(p.velocity,dt)
  p.climb=p.velocity.y
  const g=p.up.y+(p.path.dot(p.up)-prev)*p.speed/(dt*9.81)
  p.g=damp(p.g,clamp(g,-5,12),8,dt)
  p.agl=p.pos.y-terrain.at(p.pos.x,p.pos.z)
  p.clear=clearance(p,terrain,0)
}

function manual(p,input,assist,dt) {
  const {roll,pitch,yaw}=input
  const power=clamp((p.speed-35)/125,.285,1)*(1-.19*smooth(245,380,p.speed))
  p.rollRate=damp(p.rollRate,roll*2.49*power,10.7,dt)
  p.pitchRate=damp(p.pitchRate,pitch*1.065*power,9.9,dt)
  p.yawRate=damp(p.yawRate,yaw*.616*power,11,dt)
  if (Math.abs(roll)+Math.abs(pitch)+Math.abs(yaw)>.02) p.afk=0
  else p.afk+=dt
  p.q.multiply(moveQ.setFromAxisAngle(X,p.pitchRate*dt))
  p.q.multiply(moveQ.setFromAxisAngle(Y,-p.yawRate*dt))
  p.q.multiply(moveQ.setFromAxisAngle(Z,-p.rollRate*dt))
  if (assist===0) {
    // Coordinated turns: banking alone changes course. The stick controls
    // the desired bank angle and pitch, including when flying upside down.
    const target=roll*1.28
    const bankError=Math.atan2(Math.sin(target-p.bank),Math.cos(target-p.bank))
    const correction=clamp(bankError*4.65,-2.59,2.59)
    p.q.multiply(moveQ.setFromAxisAngle(Z,(p.rollRate-correction)*dt))
    const rate=.745*Math.sin(p.bank)*power
    p.q.premultiply(moveQ.setFromAxisAngle(Y,-rate*dt))
  }
  if (assist<2) {
    const ease=assist===0 ? smooth(.75,1.65,p.afk) : smooth(3,4.2,p.afk)
    if(ease>0) {
      levelQ.setFromAxisAngle(Y,-p.heading)
      p.q.rotateTowards(levelQ,Math.min(1.24,Math.abs(p.bank)*1.88+Math.abs(p.pitch)*1.24)*ease*dt)
    }
  }
  p.q.normalize()
  basis(p)
}

export function updatePlayer(p,input,dt,terrain,assist,centre,target) {
  p.throttle=damp(p.throttle,input.throttle,6,dt)
  const drag=(p.speed-SPEED.cruise)*.054
  p.speed=clamp(p.speed+dt*(p.throttle*(p.throttle>0?79:112)-p.forward.y*24-drag),SPEED.min,SPEED.max)
  p.stall=p.speed<SPEED.stall
  const radius=Math.hypot(p.pos.x-centre.x,p.pos.z-centre.z)
  p.outside=radius>LIMIT-1500 || p.pos.y>CEILING-520
  if(radius>LIMIT || p.pos.y>CEILING) p.turning=true
  if(radius<LIMIT-420 && p.pos.y<CEILING-160) p.turning=false
  const danger=Math.min(clearance(p,terrain,.57),clearance(p,terrain,1.14),clearance(p,terrain,1.88))
  p.low=p.clear<135 || danger<76
  if (assist===0 && (danger<55 || p.clear<42)) p.autoPull=true
  else if (assist!==0 || (danger>198 && p.clear>118)) p.autoPull=false
  const auto=p.turning||p.autoPull||input.level||target
  if(auto) {
    p.pitchRate=p.yawRate=p.rollRate=p.afk=0
    let turn=1.14
    if(p.turning) {
      aim.set(centre.x-p.pos.x,2100-p.pos.y,centre.z-p.pos.z).normalize()
      turn=1.05
    } else if(input.level) {
      aim.set(Math.sin(p.heading),0,-Math.cos(p.heading))
    } else if(target) {
      const dist=target.pos.distanceTo(p.pos)
      aim.copy(target.pos).sub(p.pos).addScaledVector(target.velocity,clamp(dist/1290,.03,1.19)).normalize()
      turn=.766*clamp(p.speed/145,.55,1)
    }
    if (p.autoPull) {
      if (!p.turning) aim.copy(p.forward)
      aim.y=.89
      aim.normalize()
      turn=1.52
      p.speed=Math.max(121,p.speed)
    }
    autopilot(p,aim,turn,dt,input.level ? 0 : 1.24)
  } else manual(p,input,assist,dt)
  if(p.stall) {
    const down=aim.set(0,-1,0)
    autopilot(p,down,.57*sat((SPEED.stall-p.speed)/20),dt,.63)
  }
  advance(p,terrain,dt,11.2)
  if (p.clear<6 && assist===0) {
    // The assisted setting shields against terrain but costs speed. Use
    // the collision surface only here, never teleport across the map.
    p.pos.y+=7-p.clear
    p.path.y=Math.max(.16,p.path.y)
    p.path.normalize()
    p.speed=Math.max(124,p.speed*.94)
    p.clear=7
    p.autoPull=true
  }
  return p.clear<5
}
