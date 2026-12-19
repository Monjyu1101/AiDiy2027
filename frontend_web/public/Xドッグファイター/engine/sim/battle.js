import {Vector3} from '../three.js'
import {RAD,clamp,randomSource} from '../math.js'
import {plane,updatePlayer} from './flight.js'
import {DIFFICULTY,MISSIONS,formation} from './missions.js'
import {MISSILES,moveShots,playerWeapons,lock} from './weapons.js'
import {bandit,updateBandit} from './pilots.js'
import {makeSupplyGates,updateSupply} from './supply.js'
export const HZ=90
export const DT=1/HZ
export const NEUTRAL=Object.freeze({pitch:0,roll:0,yaw:0,throttle:0,follow:false,gun:false,missile:false,
  flare:false,cycle:false,level:false})
const boolKeys=['missile','flare','cycle']

export function normalizeInput(raw={}) {
  const out={}
  for(const k of ['pitch','roll','yaw','throttle']) out[k]=Math.round(clamp(Number(raw[k])||0,-1,1)*127)/127
  for(const k of ['follow','gun','missile','flare','cycle','level']) out[k]=!!raw[k]
  return out
}

export class Battle {
  constructor(terrain,options={},onEvent=()=>{}) {
    const config=this.config={stage:0,difficulty:1,assist:0,paint:0,
      seed:90071,hp:100,baseScore:0,baseKills:0,...options}
    this.terrain=terrain
    this.random=randomSource(config.seed)
    this.onEvent=onEvent
    this.mission=MISSIONS[config.stage]
    this.difficulty=DIFFICULTY[config.difficulty]
    this.assist=config.assist
    this.time=this.ticks=this.serial=0
    this.frameInput=NEUTRAL
    this.pressed={}
    this.bullets=[]
    this.missiles=[]
    this.pip=new Vector3()
    this.target=null
    this.lockTime=this.manualLock=0
    this.locked=this.blocked=this.inRange=this.gunReady=false
    this.combo=this.bestCombo=this.comboTime=0
    this.result=null
    this.threat=false
    this.hostileWait=5.6
    this.incoming=null
    this.caution=0
    this.shake=0
    this.hitFlash=0
    this.hitMark=0
    this.demoShot=-10
    this.sonicAt=-10
    this.rockets=config.stage>0
    this.stats={kills:0,hits:0,rounds:0,fired:0,missileHits:0,flares:0,damage:0,gunKills:0,decoys:0,evades:0}
    this.score=config.baseScore
    const [x,y,z,a]=this.mission.start
    const p=this.player=plane(0,x,y,z,a*RAD,196)
    this.centre=new Vector3(x*.83,y,z*.74)
    Object.assign(p,{hp:config.hp,heat:0,jam:false,fireWait:0,ammo:MISSILES,
      trigger:0,launchWait:0,flareWait:0,side:1,agl:y-terrain.at(x,z)})
    this.supplyGates=makeSupplyGates(terrain,p)
    this.lastSupply=null
    this.enemies=formation(this.mission,terrain).map(o=>bandit(this,o))
    this.remaining=this.enemies.length
    lock(this,false,0)
  }
  emit(type,data={}) {this.onEvent({type,time:this.time,...data},this)}
  damage(target,power,weapon,projectile) {
    if(!target.alive||this.result) return
    const own=target===this.player
    if(own&&weapon!=='ground') power=Math.round(power*this.difficulty.damage)
    const loss=Math.min(target.hp,power)
    target.hp-=loss
    if(own) {
      this.stats.damage+=loss
      this.hitFlash=1
      this.shake=weapon==='missile'?1:.52
      this.emit('damage',{weapon,loss,pos:projectile?.pos,dir:projectile?.v||projectile?.dir})
    } else {
      this.hitMark=.19
      this.emit('hit',{target,weapon,loss})
    }
    if(target.hp>0)return
    target.alive=false
    if(own) {
      this.emit('destroyed',{target,weapon})
      this.finish(weapon==='ground'?'ground':'down')
    } else {
      this.remaining--
      this.stats.kills++
      if(weapon==='gun') this.stats.gunKills++
      this.combo=this.comboTime>0?this.combo+1:1
      this.bestCombo=Math.max(this.bestCombo,this.combo)
      this.comboTime=7
      const raw=(weapon==='gun'?1450:1000)+(target.leader?1000:0)+Math.min(4,this.combo-1)*150
      const value=Math.round(raw*this.difficulty.score)
      this.score+=value
      this.emit('kill',{target,weapon,value,combo:this.combo})
      if(!this.remaining)this.finish('clear')
    }
  }
  finish(reason) {
    if(this.result) return
    let bonus=0
    const won=reason==='clear'
    if(won) {
      bonus=Math.round((this.player.hp*6+Math.max(0,1350-this.time*8))*this.difficulty.score)
      this.score+=bonus
    }
    const style=Math.min(18,this.stats.gunKills*6)+Math.min(15,Math.max(0,this.bestCombo-1)*5)+this.stats.evades*3
    const efficiency=Math.max(0,this.stats.fired-this.stats.missileHits)
    const index=89-this.stats.damage*.58-Math.max(0,this.time-6*this.mission.count)*.29+style-efficiency*2.5
    const grade=won?(index>=100?'S':index>=78?'A':index>=55?'B':'C'):''
    this.result={reason,won,grade,time:this.time,score:this.score,kills:this.config.baseKills+this.stats.kills,
      subtotal:this.score-this.config.baseScore,bonus,hp:this.player.hp,combo:this.bestCombo,stats:{...this.stats}}
    this.emit('finish',{result:this.result})
  }
  step(input=NEUTRAL) {
    if(this.result)return
    const p=this.player
    this.ticks++
    this.time=this.ticks/HZ
    for(const key of boolKeys) this.pressed[key]=input[key]&&!this.frameInput[key]
    this.frameInput=input
    this.hostileWait-=DT
    this.shake=Math.max(0,this.shake-DT*2.94)
    this.hitFlash=Math.max(0,this.hitFlash-DT*2.15)
    this.hitMark=Math.max(0,this.hitMark-DT)
    this.caution=Math.max(0,this.caution-DT)
    this.comboTime=Math.max(0,this.comboTime-DT)
    let follow=null
    if(input.follow&&this.target?.alive) follow=this.target
    const low=p.low,stall=p.stall,turn=p.turning,speed=p.speed
    const crash=updatePlayer(p,input,DT,this.terrain,this.assist,this.centre,follow)
    if(crash) {
      this.damage(p,1000,'ground')
      return
    }
    if(!low&&p.low) this.emit('low')
    if(!stall&&p.stall) this.emit('stall')
    if(!turn&&p.turning) this.emit('turn')
    if(speed<340&&p.speed>=340&&this.time-this.sonicAt>5) {
      this.sonicAt=this.time
      this.emit('sonic')
    }
    this.threat=false
    for(const e of this.enemies) if(e.alive) updateBandit(this,e,DT)
    playerWeapons(this,input,this.pressed,DT)
    moveShots(this,DT)
    if(this.supplyGates.length)updateSupply(this)
  }
}
