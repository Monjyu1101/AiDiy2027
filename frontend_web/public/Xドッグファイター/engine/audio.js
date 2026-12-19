import {clamp} from './math.js'
import {flightWarning} from './sim/alerts.js'
import {lightningPhase} from './sim/weather.js'
import {Mixer,filter,gain,fadeTo} from './mixer.js'
import {variants} from './effects.js'
import {asset} from './render/assets.js'

const floor=.00001

// No audio nodes or playback until a deliberate press on the speaker.
export class Sound {
  constructor() {
    this.enabled=false
    this.ctx=null
    this.suspended=false
    this.cool=new Map()
    this.axis=[1,0,0]
    this.resetFlight()
  }
  enable(bank) {
    if(this.enabled)return
    const c=this.ctx=new AudioContext({latencyHint:'interactive'})
    this.mix=new Mixer(c,bank)
    this.master=this.mix.master
    const song=this.music=new Audio(asset('skyline.ogg'))
    song.loop=true
    this.track=c.createMediaElementSource(song)
    // Web Audio controls music level even on mobile browsers where the
    // volume of a media element can only be changed by the user.
    this.fader=gain(c,this.mix.music,0)
    this.track.connect(this.fader)
    this.enabled=true
    this.pause(this.suspended)
    if(!this.suspended)this.ui('confirm')
  }
  disable() {
    this.enabled=false
    if(!this.ctx)return
    this.resetFlight(true)
    this.mix?.output.disconnect()
    this.music?.pause()
    this.track?.disconnect()
    this.ctx.close().catch(()=>{})
    this.ctx=this.mix=this.track=this.music=this.fader=this.master=null
  }
  pause(value) {
    this.suspended=value
    if(!this.enabled)return
    if(value) {
      this.resetFlight(true)
      this.music.pause()
      fadeTo(this.fader.gain,0,this.ctx.currentTime,0)
      this.ctx.suspend().catch(()=>{})
    } else {
      this.ctx.resume().catch(()=>{})
      if(this.music.paused) {
        this.music.play().then(()=>{
          if(this.enabled&&!this.suspended)fadeTo(this.fader.gain,.16,this.ctx.currentTime,.15)
        }).catch(()=>{})
      }
    }
  }
  resetFlight(immediate=false) {
    this.shots=this.blasts=0
    this.takes={}
    this.salvos=new WeakMap()
    this.lastShot=this.shotTime=-1
    this.alert=''
    this.cool.clear()
    this.axis[0]=1
    this.axis[1]=this.axis[2]=0
    this.mix?.stopFlight(immediate||this.suspended)
  }
  allow(id,gap) {
    const t=this.ctx.currentTime
    if(this.cool.get(id)>t)return false
    this.cool.set(id,t+gap)
    return true
  }
  tone(start,end,level,dur,type='sine',delay=0,bus=this.master,pan=0) {
    if(!this.enabled||this.suspended)return
    const c=this.ctx,t=c.currentTime+delay
    const side=pan?c.createStereoPanner():null
    if(side) {
      side.pan.value=clamp(pan,-1,1)
      side.connect(bus)
    }
    const a=gain(c,side||bus,0)
    const o=c.createOscillator()
    o.type=type
    o.frequency.setValueAtTime(start,t)
    o.frequency.exponentialRampToValueAtTime(end,t+dur)
    a.gain.setValueAtTime(0,t)
    a.gain.linearRampToValueAtTime(level,t+Math.min(.008,dur*.12))
    a.gain.exponentialRampToValueAtTime(floor,t+dur)
    o.connect(a)
    this.mix.track(o,a,bus,t,side)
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
    this.mix.track(src,a,bus,t,side)
    src.start(t,Math.random()*2)
    src.stop(t+dur+.03)
  }
  ui(id,bus=this.mix?.ui) {
    if(id==='confirm'||id==='go') {
      this.tone(587,588,.16,.18,'sine',0,bus)
      this.tone(880,883,.11,.21,'triangle',.056,bus)
      this.burst(3100,750,.058,.22,0,0,false,bus)
    }
    if(id==='go') {
      this.tone(1174,1175,.186,.46,'triangle',.12,bus)
      this.burst(231,1300,.21,.91,0,.074,true,bus)
      this.tone(145,68,.25,.39,'sine',0,bus)
    }
  }
  side(p,pos,distance) {
    const a=this.axis
    const dot=(pos.x-p.pos.x)*a[0]+(pos.y-p.pos.y)*a[1]+(pos.z-p.pos.z)*a[2]
    return clamp(dot/Math.max(1,distance),-.95,.95)
  }
  lateral(dir,observer) {
    if(!dir)return 0
    const a=this.axis
    const x=dir.x-(observer?.x||0),y=dir.y-(observer?.y||0),z=dir.z-(observer?.z||0)
    return (x*a[0]+y*a[1]+z*a[2])/(Math.hypot(x,y,z)||1)
  }
  take(name) {
    const i=this.takes[name]||0
    this.takes[name]=(i+1)%variants[name]
    return name+i
  }
  event(e,sim) {
    if(!this.enabled||this.suspended)return
    const p=sim.player,mix=this.mix,t=this.ctx.currentTime
    const origin=e.pos||e.target?.pos||e.plane?.pos||e.missile?.pos
    const distance=origin?p.pos.distanceTo(origin):0
    const pan=origin?this.side(p,origin,distance):0
    const near=clamp(1-distance/2900,0,1)
    switch(e.type) {
      case 'acquire':
        if(!flightWarning(sim)&&this.allow('acquire',.5))
          this.tone(542,467,.084,.16,'triangle',0,mix.warning)
        break
      case 'supply':
        this.tone(515,523,.078,.18,'triangle',0,mix.warning)
        this.tone(655,659,.09,.22,'sine',.075,mix.warning)
        this.tone(780,784,.09,.34,'sine',.15,mix.warning)
        break
      case 'lock':
        this.tone(1260,1260,.127,.27,'sine',0,mix.warning)
        this.tone(1600,1600,.105,.28,'triangle',.087,mix.warning)
        break
      case 'gun': {
        const n=this.shots++%3
        const gap=e.time-this.shotTime
        const first=this.lastShot<0||gap<=0||gap>.15
        const accent=first?.67:.406+.043*Math.sin(this.shots*4.1)
        // Respect actual shot spacing even when several rounds arrive
        // together in one late frame.
        const next=first?t:clamp(this.lastShot+gap,t,t+.12)
        const side=-p.side*.22
        if(mix.samples)mix.play('gun'+n,accent,{pan:side,rate:.968+n*.024,delay:next-t,bus:mix.cannon})
        else this.burst(3710,132,.51,.168,side,next-t,false,mix.cannon)
        this.shotTime=e.time
        this.lastShot=next
        break
      }
      case 'hostileGun': {
        // Keep a separate firing rhythm per aircraft, even when two volleys
        // cross in the same frame. Compress travel time for a timely cue.
        const last=this.salvos.get(e.plane)
        const gap=last?e.time-last.time:0
        const first=gap<=0||gap>=.35
        const travel=Math.min(.14,distance/11000)
        const at=first?t+travel:clamp(last.at+gap,t,t+travel+.12)
        if(e.plane)this.salvos.set(e.plane,{time:e.time,at})
        const vol=(.15+.33*clamp(1-distance/1800,0,1))*(first?1.12:1)
        const rate=(e.plane?.leader ? .9 : 1)+.039*Math.sin(e.time*31)
        const cutoff=11000/(1+(distance/700)**2)
        if(mix.samples)mix.play(this.take('report'),vol,{pan,rate,cutoff,delay:at-t,bus:mix.cannon})
        else this.burst(2670,133,vol,.23,pan,at-t,false,mix.cannon)
        break
      }
      case 'whiz': {
        if(!this.allow(pan<0?'whizL':'whizR',.075))break
        const close=distance<40
        const vol=.085+(close?.55:.46)*clamp(1-distance/119,0,1)
        const drift=this.lateral(e.dir,p.velocity)
        if(mix.samples)mix.play(this.take(close?'snap':'wake'),vol,{pan:pan*.68-drift*.48,pass:{time:close?.021:.044,pan},
          rate:1+.085*Math.sin(e.time*19),endPan:pan*.81+drift*.81})
        else this.burst(8700,740,vol,.18,pan,0,false,mix.weapon)
        break
      }
      case 'surface': {
        if(!this.allow('surface',.085))break
        const vol=.045+.23*clamp(1-distance/760,0,1)
        mix.play(e.water?'water':'earth',vol,{pan,rate:1+.1*Math.sin(e.time*13),delay:distance/7200})
        break
      }
      case 'launch':
        mix.duck(.36,.61)
        mix.play('rocket',1.04,{pan:e.missile.side*.32,endPan:pan*.4})
        if(!mix.samples)this.burst(1930,201,.74,1.61,e.missile.side*.5,0,false,mix.weapon)
        break
      case 'damage': {
        // The incoming vector points towards the aircraft. Combine the
        // source bearing with the actual contact point on the airframe.
        const side=.54*pan-.39*this.lateral(e.dir)
        const heavy=e.weapon==='missile'
        if(!heavy&&!this.allow(side<0?'hullL':'hullR',.042))break
        const vol=heavy?1.02:.72
        // A lethal hit is followed immediately by a destruction blast.
        const name=heavy&&p.hp!==0?'warhead':this.take('hull')
        if(mix.samples) {
          mix.play(name,vol,{pan:side,rate:1+.047*Math.sin(e.time*23),priority:true})
          // The contact is directional. The pressure wave fills the cabin.
          if(name==='warhead')mix.play('boom0',.6,{pan:side*.23,delay:.068,priority:true})
        } else this.burst(3800,95,vol,heavy?1.18:.42,side,0,false,mix.weapon)
        mix.duck(heavy?.61:.34,heavy?.48:.6)
        break
      }
      case 'hit': {
        const heavy=e.weapon==='missile'
        if(!heavy&&!this.allow('hit',.032))break
        const vol=(heavy?.62:.23)+near*.18
        if(mix.samples)mix.play(this.take('impact'),vol,{pan,rate:(heavy?.76:1)+.062*Math.sin(e.time*29),priority:true})
        else this.burst(5160,320,vol,.18,pan,0,false,mix.weapon)
        if(heavy&&e.target?.hp>0) {
          mix.play('boom1',.39+near*.4,{pan,rate:1.13,delay:.049,priority:true})
          mix.duck(.42,.59)
        }
        break
      }
      case 'destroyed':case 'kill':case 'burst': {
        const own=e.type==='destroyed'
        const minor=e.type==='burst'
        const v=minor?.11+near*.15:own?1.18:.52+.67*near
        mix.play('boom'+(this.blasts++%2),v,{pan:pan*.84,rate:(minor?1.33:.886)+.06*Math.sin(e.time),
          delay:Math.min(.143,distance/21400),priority:!minor})
        if(!mix.samples)this.burst(3900,103,v*.93,1.76,pan,0,false,mix.weapon)
        if(!minor)mix.duck(.62,.53)
        if(e.type==='kill') {
          this.tone(718,761,.142,.31,'triangle',.25,mix.warning)
          this.tone(978,1028,.111,.4,'sine',.32,mix.warning)
        }
        break
      }
      case 'flare':
        mix.play('flare',.78)
        if(!mix.samples)this.burst(6150,420,.47,.75,0,0,false,mix.weapon)
        break
      case 'counter':
        mix.play('flare',.29,{pan,rate:.943})
        this.tone(612,302,.14,.41,'triangle',0,mix.warning)
        break
      case 'overheat':case 'empty':this.tone(264,139,.139,.37,'square',0,mix.warning);break
      case 'evade': {
        const n=e.missile?this.lateral(e.missile.dir):p.bank>0?1:-1
        mix.play('missilePass',.28+near*.21,{pan:pan*.71-n*.4,delay:.058,endPan:pan+n})
        this.ui('confirm',mix.warning)
        break
      }
      case 'cooled':this.ui('confirm',mix.warning);break
      case 'sonic':
        mix.play('sonic',1.04,{delay:.015,bus:mix.ambience})
        mix.duck(.44,.48,'engine')
        break
      case 'incoming': {
        const vol=.19+.27*near
        const delay=Math.min(.16,distance/12500)
        if(mix.samples)mix.play('ignition',vol,{pan,delay,cutoff:8800/(1+(distance/1400)**2)})
        else this.burst(2410,130,vol,.96,pan,delay,false,mix.weapon)
        break
      }
      case 'finish':
        if(e.result.won) [440,554,659,880].forEach((n,i)=>this.tone(n,n,.207,.86,'triangle',.31+i*.107))
        else this.tone(278,55,.31,1.69,'triangle',.41)
        break
    }
  }
  warnings(sim) {
    // Use the current HUD state, not a queue of warnings from old ticks.
    // Throttling on the audio clock keeps the cadence stable at low fps.
    const mix=this.mix,bus=mix.caution,t=this.ctx.currentTime
    const alert=flightWarning(sim)
    const first=alert!==this.alert
    if(first&&this.alert)mix.clearWarning()
    this.alert=alert
    if(!alert)return
    if(alert==='incoming') {
      const m=sim.incoming
      const interval=clamp(m.distance/3030,.15,.51)
      if(!first&&t-this.lastAlert<interval)return
      if(!this.allow('missile',.13))return
      const pan=this.side(sim.player,m.pos,m.distance)*.44
      if(first) {
        this.tone(988,659,.15,.34,'triangle',0,bus,pan)
        this.tone(1040,864,.093,.26,'square',.072,bus,pan)
      } else {
        this.tone(779,1065,.138,.211,'triangle',0,bus,pan)
        this.tone(1040,1040,.063,.118,'square',.013,bus,pan)
      }
      this.lastAlert=t
      mix.duck(first?.65:.43,first?.31:.37,'alarm')
    } else if(alert==='low'&&this.allow('low',sim.player.clear<60?.86:1.45)) {
      this.tone(385,385,.079,.31,'square',0,bus)
      this.tone(385,385,.079,.27,'square',.17,bus)
      mix.duck(.43,.45,'alarm')
    } else if(alert==='stall'&&this.allow('stall',1.32)) {
      this.tone(622,493,.157,.29,'triangle',0,bus)
      this.tone(493,330,.157,.39,'triangle',.19,bus)
      mix.duck(.54,.46,'alarm')
    } else if(alert==='turn'&&first&&this.allow('turn',3)) {
      this.tone(466,466,.128,.27,'sine',0,bus)
      this.tone(349,349,.118,.44,'sine',.16,bus)
    }
  }
  passes(sim) {
    const p=sim.player,mix=this.mix
    if(!this.allow('traffic',.033))return
    let closest=null
    for(const e of sim.enemies) {
      if(!e.alive||e.range>654)continue
      const vx=e.velocity.x-p.velocity.x,vy=e.velocity.y-p.velocity.y,vz=e.velocity.z-p.velocity.z
      const x=e.pos.x-p.pos.x,y=e.pos.y-p.pos.y,z=e.pos.z-p.pos.z
      const v2=vx*vx+vy*vy+vz*vz
      if(v2<188*188)continue
      const eta=-(x*vx+y*vy+z*vz)/v2
      const rate=clamp(.86+Math.sqrt(v2)*.0004,.72,1.32)
      // The recorded Doppler inflection is 810 ms into the sample.
      const start=.81-eta*rate
      if(eta<.045||start<0)continue
      const miss=Math.hypot(x+eta*vx,y+eta*vy,z+eta*vz)
      if(miss>289||closest&&miss>=closest.miss)continue
      const a=this.axis
      const side=x*a[0]+y*a[1]+z*a[2],drift=vx*a[0]+vy*a[1]+vz*a[2]
      const panAt=dt=>clamp((side+drift*dt)/Math.max(34,Math.hypot(x+vx*dt,y+vy*dt,z+vz*dt)),-.95,.95)
      closest={miss,pan:panAt(0),pass:{time:eta,pan:panAt(eta)},endPan:panAt(eta+.86/rate),rate,start}
    }
    if(closest&&this.allow('pass',1.51)) {
      const {miss,...options}=closest
      mix.play('pass',.23+.64*(1-miss/289),{...options,bus:mix.ambience})
    }
  }
  fly(sim,cockpit=0,camera=null) {
    if(!this.enabled||this.suspended)return
    const t=this.ctx.currentTime
    this.mix.fly(sim,cockpit,camera?.position?.y)
    if(!sim) {
      if(this.alert)this.mix.clearWarning()
      this.alert=''
      return
    }
    if(camera) {
      const m=camera.matrixWorld.elements
      this.axis[0]=m[0];this.axis[1]=m[1];this.axis[2]=m[2]
    }
    if(this.lastShot>=0&&t-this.lastShot>.104&&(!sim.frameInput?.gun||sim.player.jam||sim.time-this.shotTime>.12)){
      if(t-this.lastShot<.45)this.mix.play('clack',.26,{pan:.1,rate:.93})
      this.lastShot=-1
    }
    this.passes(sim)
    this.warnings(sim)
    if(sim.mission.sky===2&&lightningPhase(sim.time)<.4&&this.allow('thunder',7)) {
      this.mix.play('thunder',.43,{pan:.32,rate:.96,delay:.83,endPan:-.26,bus:this.mix.ambience})
    }
  }
}
