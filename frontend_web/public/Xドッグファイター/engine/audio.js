import {clamp} from './math.js'
import {Mixer,filter,gain} from './mixer.js'
import {asset} from './render/assets.js'

const floor=.00001
const settings={volume:6,engine:7,alarm:8,weapon:8,range:0}

// No audio nodes or playback until a deliberate press on the speaker.
export class Sound {
  constructor() {
    this.enabled=false
    this.ctx=null
    this.axis=[1,0,0]
    this.suspended=false
  }
  enable(bank) {
    if(this.enabled)return
    const c=this.ctx=new AudioContext({latencyHint:'interactive'})
    this.cool=new Map()
    this.shots=this.blasts=0
    this.warnAt=this.nextGun=this.lastShot=-1
    this.mix=new Mixer(c,settings,bank)
    this.master=this.mix.master
    this.music=new Audio(asset('skyline.ogg'))
    this.music.loop=true
    this.music.volume=.16
    this.track=c.createMediaElementSource(this.music)
    this.track.connect(this.mix.music)
    this.enabled=true
    this.pause(this.suspended)
    if(!this.suspended)this.ui('confirm')
  }
  disable() {
    this.enabled=false
    if(!this.ctx)return
    this.mix?.output.disconnect()
    this.music?.pause()
    this.track?.disconnect()
    this.ctx.close().catch(()=>{})
    this.ctx=this.mix=this.track=this.music=this.master=null
  }
  pause(value) {
    this.suspended=value
    if(!this.enabled)return
    if(value) {
      this.music.pause()
      this.ctx.suspend().catch(()=>{})
    } else {
      this.ctx.resume().catch(()=>{})
      this.music.play().catch(()=>{})
    }
  }
  allow(id,gap) {
    const t=this.ctx.currentTime
    if(this.cool.get(id)>t)return false
    this.cool.set(id,t+gap)
    return true
  }
  tone(start,end,level,dur,type='sine',delay=0,bus=this.master) {
    if(!this.enabled||this.suspended)return
    const c=this.ctx,t=c.currentTime+delay
    const a=gain(c,bus,0)
    const o=c.createOscillator()
    o.type=type
    o.frequency.setValueAtTime(start,t)
    o.frequency.exponentialRampToValueAtTime(end,t+dur)
    a.gain.setValueAtTime(0,t)
    a.gain.linearRampToValueAtTime(level,t+Math.min(.008,dur*.12))
    a.gain.exponentialRampToValueAtTime(floor,t+dur)
    o.connect(a)
    o.start(t)
    o.stop(t+dur+.02)
  }
  burst(start,end,level,dur,pan=0,delay=0,brown=false,bus=this.master) {
    if(!this.enabled||this.suspended)return
    const c=this.ctx,t=c.currentTime+delay
    const side=c.createStereoPanner()
    side.pan.value=clamp(pan,-1,1)
    side.connect(bus)
    const a=gain(c,side,0)
    const f=filter(c,a,'lowpass',start,1.12)
    f.frequency.setValueAtTime(start,t)
    f.frequency.exponentialRampToValueAtTime(end,t+dur)
    const src=c.createBufferSource()
    src.buffer=this.mix.noises[brown?1:0]
    src.loop=true
    src.connect(f)
    a.gain.setValueAtTime(0,t)
    a.gain.linearRampToValueAtTime(level,t+.009)
    a.gain.exponentialRampToValueAtTime(floor,t+dur)
    src.start(t,Math.random()*2)
    src.stop(t+dur+.03)
  }
  ui(id) {
    if(id==='confirm'||id==='go') {
      this.tone(587,588,.16,.18)
      this.tone(880,883,.11,.21,'triangle',.056)
      this.burst(3100,750,.058,.22)
    }
    if(id==='go') {
      this.tone(1174,1175,.186,.46,'triangle',.12)
      this.burst(231,1300,.21,.91,0,.074,true)
      this.tone(145,68,.25,.39,'sine')
    }
  }
  side(p,pos,distance) {
    const a=this.axis
    const dot=(pos.x-p.pos.x)*a[0]+(pos.y-p.pos.y)*a[1]+(pos.z-p.pos.z)*a[2]
    return clamp(dot/Math.max(1,distance),-.95,.95)
  }
  event(e,sim) {
    if(!this.enabled||this.suspended)return
    const p=sim.player,mix=this.mix,t=this.ctx.currentTime
    const origin=e.pos||e.target?.pos||e.plane?.pos||e.missile?.pos
    const distance=origin?p.pos.distanceTo(origin):0
    const pan=origin?this.side(p,origin,distance):0
    const near=clamp(1-distance/2900,0,1)
    switch(e.type) {
      case 'lock':
        this.tone(1260,1260,.127,.27,'sine',0,mix.warning)
        this.tone(1600,1600,.105,.28,'triangle',.087,mix.warning)
        break
      case 'gun': {
        const n=this.shots++%3
        const first=t-this.lastShot>.19
        const accent=first?.67:.406+.043*Math.sin(this.shots*4.1)
        // Schedule the next round on the audio clock. Two fixed simulation
        // ticks in a late video frame must not pile up at the same instant.
        const next=first?t:Math.max(t,Math.min(t+.084,this.nextGun||t))
        this.nextGun=next+7/90
        if(mix.samples)mix.play('gun'+n,accent,p.side*.22,.968+n*.024,next-t,null,mix.cannon)
        else this.burst(3710,132,.51,.168,p.side*.26)
        this.lastShot=next
        break
      }
      case 'hostileGun':
        if(this.allow('enemy',.065))mix.play('gun1',.065+near*.17,pan,.829,distance/6500,null,mix.cannon)
        break
      case 'whiz':
        if(this.allow('whiz',.13))mix.play('zip',.16+.47*clamp(1-distance/108,0,1),pan,.8+.2*near,0,pan>.06?1:-1)
        break
      case 'launch':
        mix.duck(.36,.61)
        mix.play('rocket',1.04,e.missile.side*.32,1,0,pan*.4)
        if(!mix.samples)this.burst(1930,201,.74,1.61,p.ammo%2?.5:-.5)
        break
      case 'damage':
        if(this.allow('damage',.058))mix.play('strike',e.weapon==='missile'?.89:.61,Math.sin(e.time*172)*.74,.97+.06*Math.sin(t))
        if(e.weapon==='missile')mix.play('boom0',.93,.18,.924,.068)
        mix.duck(.48,.55)
        break
      case 'hit':
        if(this.allow('hit',.048))this.tone(683,381,.091,.097,'triangle')
        break
      case 'destroyed':case 'kill':case 'burst': {
        const own=e.type==='destroyed'
        const minor=e.type==='burst'
        const v=minor?.11+near*.15:own?1.18:.52+.67*near
        mix.play('boom'+(this.blasts++%2),v,pan*.84,(minor?1.33:.886)+.06*Math.sin(e.time),Math.min(.143,distance/21400))
        if(!mix.samples)this.burst(3900,103,v*.93,1.76,pan)
        if(!minor)mix.duck(.62,.53)
        if(e.type==='kill') {
          this.tone(718,761,.142,.31,'triangle',.25,mix.warning)
          this.tone(978,1028,.111,.4,'sine',.32,mix.warning)
        }
        break
      }
      case 'flare':
        mix.play('flare',.78,0,1)
        break
      case 'counter':
        mix.play('flare',.29,pan,.943)
        this.tone(612,302,.14,.41,'triangle',0,mix.warning)
        break
      case 'overheat':case 'empty':this.tone(264,139,.139,.37,'square',0,mix.warning);break
      case 'evade': {
        const n=p.bank>0?1:-1
        mix.play('zip',.39,-n*.4,.61,.16,n)
        this.ui('confirm')
        break
      }
      case 'cooled':this.ui('confirm');break
      case 'sonic':
        mix.play('sonic',1.04,0,1,.015,null,mix.ambience)
        mix.duck(.44,.48)
        break
      case 'incoming':
        mix.duck(1.09,.31)
        this.tone(988,659,.116,.36,'square',0,mix.warning)
        break
      case 'low':
        if(!sim.incoming&&this.allow('low',.8)) {
          this.tone(385,385,.079,.381,'square',0,mix.warning)
          this.tone(385,385,.079,.27,'square',.17,mix.warning)
        }
        break
      case 'finish':
        if(e.result.won) [440,554,659,880].forEach((n,i)=>this.tone(n,n,.207,.86,'triangle',.31+i*.107))
        else this.tone(278,55,.31,1.69,'triangle',.41)
        break
    }
  }
  passes(sim) {
    const p=sim.player,mix=this.mix
    if(!this.allow('traffic',.033))return
    for(const e of sim.enemies) {
      if(!e.alive||e.range>654)continue
      const vx=e.velocity.x-p.velocity.x,vy=e.velocity.y-p.velocity.y,vz=e.velocity.z-p.velocity.z
      const x=e.pos.x-p.pos.x,y=e.pos.y-p.pos.y,z=e.pos.z-p.pos.z
      const v2=vx*vx+vy*vy+vz*vz
      if(v2<188*188)continue
      const eta=-(x*vx+y*vy+z*vz)/v2
      if(eta<.09||eta>.81)continue
      const miss=Math.hypot(x+eta*vx,y+eta*vy,z+eta*vz)
      if(miss>289||!this.allow('pass',1.51))continue
      const a=this.side(p,e.pos,e.range)
      const b=clamp(a+(vx*this.axis[0]+vy*this.axis[1]+vz*this.axis[2])/205,-.98,.98)
      const volume=.23+.64*(1-miss/289)
      mix.play('pass',volume,a,.98,0,b,mix.ambience,.81-eta)
    }
  }
  fly(sim,cockpit=0,camera=null) {
    if(!this.enabled||this.suspended)return
    const t=this.ctx.currentTime
    this.mix.fly(sim,cockpit)
    if(!sim)return
    if(camera) {
      const m=camera.matrixWorld.elements
      this.axis[0]=m[0];this.axis[1]=m[1];this.axis[2]=m[2]
    }
    if(this.lastShot>=0&&t-this.lastShot>.104){
      if(t-this.lastShot<.32)this.mix.play('clack',.26,.1,.93)
      this.lastShot=-1
    }
    this.passes(sim)
    if(sim.incoming&&!sim.incoming.lured&&(this.warnAt==null||t>this.warnAt)) {
      this.tone(779,1065,.138,.211,'triangle',0,this.mix.warning)
      this.tone(1040,1040,.063,.118,'square',.013,this.mix.warning)
      this.mix.duck(.43,.37)
      this.warnAt=t+clamp(sim.incoming.distance/3030,.131,.512)
    }
    if(sim.mission.sky===2&&(sim.time+7)%18.5<.4&&this.allow('thunder',7)) {
      this.mix.play('thunder',.43,.32,.96,.83,-.26,this.mix.ambience)
    }
  }
}
