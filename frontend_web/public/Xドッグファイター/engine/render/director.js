import * as T from '../three.js'
import {AircraftLibrary,Jet} from './aircraft.js'
import {Effects} from './effects.js'
import {SupplyGates} from './supply.js'
import {Cockpit} from './cockpit.js'
import {projectShadow} from './shadow.js'
import {clamp,damp,smooth,lerp,TAU,RAD} from '../math.js'

const origin=new T.Vector3(),aim=new T.Vector3(),local=new T.Vector3(),up=new T.Vector3()
const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
const adjust=new T.Quaternion()
export class Director {
  constructor(view) {
    this.view=view
    this.library=new AircraftLibrary(view.light)
    this.effects=new Effects(view)
    this.supplies=new SupplyGates(view.scene,view.light)
    this.interior=new Cockpit(view)
    this.hero=new Jet(view.scene,this.library)
    this.bandits=Array.from({length:6},()=>new Jet(view.scene,this.library,3))
    this.eye=0
    this.mode=0
    this.cameraQ=new T.Quaternion()
    this.fresh=true
    this.fov=56
    this.look=0
    this.blur=0
  }
  reset(mode=0,preserve=false) {
    if(!preserve)this.effects.reset()
    this.mode=mode
    this.eye=mode===1?1:0
    this.look=0
    this.fresh=true
  }
  camera(sim,dt,options) {
    const p=sim.player,c=this.view.camera
    const t=options.time??sim.time
    const cameraMode=this.mode
    const chase=cameraMode===0||cameraMode===1
    const rear=options.rear&&chase
    const dest=cameraMode===1&&!rear?1:0
    const lerpRate=Math.max(.001,dt)*2.14
    this.eye+=clamp(dest-this.eye,-lerpRate,lerpRate)
    const blend=smooth(0,1,this.eye)
    const zoom=options.zoom&&!rear
    let fov=(zoom?33:(rear?64:lerp(55.8,63,blend)))+p.throttle*4.1
    if (this.fresh) {
      this.cameraQ.copy(p.q)
      this.fov=fov
    }
    this.cameraQ.slerp(p.q,1-Math.exp(-dt*(10+23*blend)))
    if (chase&&!rear) {
      c.quaternion.copy(this.cameraQ).slerp(p.q,blend*.97)
      // Keep both wings in the frame even in a portrait embed.
      const fit=clamp(.835/c.aspect,1,2.65)
      c.position.set(0,lerp(5.14*fit,1.493,blend),lerp(24.5*fit,-4.53,blend))
      if(zoom) c.position.y+=1.15*(1-blend)
      c.position.applyQuaternion(c.quaternion).add(p.pos)
      c.quaternion.multiply(adjust.setFromAxisAngle(axisX,-.047*(1-blend)))
      if(options.shake!==false) {
        const vibration=sim.shake*.008+Math.max(0,Math.abs(p.g)-5)*.00019
        c.quaternion.multiply(adjust.setFromAxisAngle(axisX,vibration*Math.sin(118*t)))
        c.quaternion.multiply(adjust.setFromAxisAngle(axisZ,vibration*Math.sin(171*t)))
      }
    } else {
      const radius=(options.radius??20)*clamp(1/c.aspect,1,2.75)
      const yaw=options.yaw??(.46+t*.25)
      const pitch=options.pitch??.26
      const focus=options.focus||p
      if (rear) {
        local.set(0,4.27,-23)
      } else {
        local.set(radius*Math.sin(yaw)*Math.cos(pitch),radius*Math.sin(pitch),radius*Math.cos(yaw)*Math.cos(pitch))
        fov=options.fov??49
      }
      c.position.copy(local).applyQuaternion(focus.q).add(focus.pos)
      c.up.copy(focus.up).lerp(axisY,options.level??.48).normalize()
      aim.copy(focus.pos)
      c.lookAt(aim)
    }
    const ground=sim.terrain.at(c.position.x,c.position.z)
    c.position.y=Math.max(c.position.y,ground+3)
    this.fov=this.fresh?fov:damp(this.fov,fov,11,dt)
    c.fov=this.fov
    if(options.finish) {
      const wide=c.aspect>1.12
      c.setViewOffset(innerWidth,innerHeight,wide?-.18*innerWidth:0,
        wide?0:.21*innerHeight,innerWidth,innerHeight)
    } else if(c.view?.enabled)c.clearViewOffset()
    else c.updateProjectionMatrix()
    this.fresh=false
    this.cockpit=chase&&!rear?smooth(.51,.94,blend):0
  }
  show(sim,dt,options={}) {
    const view=this.view,cam=view.camera
    this.camera(sim,dt,options)
    const p=sim.player
    if(!p.alive || this.cockpit>.02 || cam.position.distanceTo(p.pos)<10.7) this.hero.hide()
    else this.hero.show(p,cam,view.canvas.height,sim.config.paint)
    for(let i=0;i<this.bandits.length;i++) {
      const jet=this.bandits[i], enemy=sim.enemies[i]
      if(!enemy?.alive) jet.hide()
      else {
        const scale=1+smooth(60,830,enemy.range)*.69
        jet.show(enemy,cam,view.canvas.height,enemy.leader?4:3,scale)
      }
    }
    this.supplies.update(sim,options.preview)
    this.effects.update(sim,options.time??sim.time,cam)
    view.light.set(sim.mission.sky)
    projectShadow(view.light.u,p)
    view.frame(options.time??sim.time,sim.mission.sky)
    if(this.cockpit>.005&&p.alive)this.interior.draw(sim,this.cockpit)
  }
}
