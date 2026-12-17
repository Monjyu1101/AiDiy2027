import {clamp,random,delta,under} from './track.js'
import {Powertrain} from './powertrain.js'
import {RivalSound} from './rival-sound.js'
import {Cues} from './cues.js'

export const mixDefaults={volume:35,engineVolume:85,rivalVolume:70,ambientVolume:75,cueVolume:75}
const units=['engineVolume','rivalVolume','ambientVolume','cueVolume']

export class Sound {
  constructor(){
    this.ctx=null
    this.level=.35
    this.mix={...mixDefaults}
    this.prevGear=0
    this.prevHit=0
  }
  async init(offline=null){
    if(this.ctx){
      if(this.ctx.state==='suspended'&&!this.offline)await this.ctx.resume()
      return
    }
    const ctx=this.ctx=offline||new AudioContext({latencyHint:'interactive'})
    this.offline=!!offline
    const comp=ctx.createDynamicsCompressor()
    comp.threshold.value=-16;comp.knee.value=10
    comp.ratio.value=5;comp.attack.value=.005;comp.release.value=.18
    comp.connect(ctx.destination)
    const gain=(parent,value=0)=>{
      const g=ctx.createGain()
      g.gain.value=value;g.connect(parent)
      return g
    }
    const out=this.out=gain(comp,this.level)
    this.buses=Object.fromEntries(units.map(k=>[k,gain(out,this.mix[k]/mixDefaults[k])]))
    const {engineVolume:bike,rivalVolume:pack,ambientVolume:air,cueVolume:cues}=this.buses
    this.cues=new Cues(ctx,cues)
    const engine=this.engine=gain(bike)
    const helmet=this.helmet=ctx.createBiquadFilter()
    helmet.type='lowpass';helmet.frequency.value=12500;helmet.Q.value=-3
    helmet.connect(engine)
    this.motor=new Powertrain(ctx,helmet)
    const rng=random(1989),noise=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate)
    for(let channel=0;channel<2;channel++){
      const samples=noise.getChannelData(channel)
      for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1
    }
    const source=ctx.createBufferSource()
    source.buffer=noise;source.loop=true;source.start()
    this.pack=new RivalSound(ctx,pack,source)
    const layer=(freq,q,type='lowpass')=>{
      const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q
      source.connect(f)
      const g=gain(air)
      f.connect(g)
      return {f,g}
    }
    this.wind=layer(300,.15)
    this.road=layer(98,1.06,'bandpass')
    this.grit=layer(1700,1.16,'bandpass')
    this.crowd=layer(690,1.12,'bandpass')
    this.echo=[]
    for(const [delay,pan,level] of [[.021,-.79,.15],[.034,.83,.12],[.076,-.27,.065]]){
      const reflection=ctx.createDelay(.2),filter=ctx.createBiquadFilter(),panner=ctx.createStereoPanner()
      reflection.delayTime.value=delay;filter.frequency.value=3900;panner.pan.value=pan
      const g=gain(bike)
      engine.connect(reflection);reflection.connect(filter);filter.connect(panner);panner.connect(g)
      this.echo.push({g,level})
    }
    if(!offline&&ctx.state==='suspended')await ctx.resume()
    await this.motor.init()
  }
  volume(value,mix){
    this.level=clamp(value,0,1)
    if(mix)for(const k of units)this.mix[k]=mix[k]??mixDefaults[k]
    if(!this.ctx)return
    const t=this.ctx.currentTime
    this.out.gain.setTargetAtTime(this.level,t,.034)
    for(const k of units)this.buses[k].gain.setTargetAtTime(this.mix[k]/mixDefaults[k],t,.034)
  }
  click(){this.cues?.click()}
  pass(streak){this.cues?.pass(streak)}
  start(n){this.cues?.start(n)}
  finish(){this.cues?.finish()}
  mute(){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    for(let n of [this.engine,this.wind.g,this.road.g,this.grit.g,this.crowd.g])n.gain.setTargetAtTime(0,t,.031)
    this.pack.stop();this.prevGear=0
  }
  update(race,view,t,preThrottle=0){
    if(!this.ctx)return
    const now=this.ctx.currentTime
    const to=(param,value,tau=.034)=>param.setTargetAtTime(value,now,tau)
    const b=race.me,helmet=view===1
    const waiting=preThrottle>0&&b.v<1
    const effort=waiting?preThrottle*(.67+.2*Math.sin(t*12)):b.gas
    const launch=1900+4050*b.gas*(.56+.44*b.v/12)
    const rpm=waiting?1750+preThrottle*(5500+1250*Math.sin(t*12)):
      b.gear===1&&b.v<12?Math.min(b.rpm,launch):b.rpm
    this.motor.update(rpm,effort,b.brake,b.gear)
    to(this.engine.gain,(.86)*(helmet?.97:1))
    to(this.helmet.frequency,helmet?4800:12200)
    const speed=b.v/82
    to(this.wind.g.gain,(.62)*speed**1.57*(helmet?1.14:1))
    to(this.wind.f.frequency,265+b.v*14)
    const rumble=b.curb?.38+.23*Math.sin(b.s*4.8):0
    to(this.road.g.gain,(.21*speed+rumble+(b.off?.35:0))*clamp(b.v/14,0,1),.012)
    to(this.grit.g.gain,b.v>4?b.off?.5:b.curb?.18:.019+.048*b.brake:0)
    const stands=clamp(1-Math.abs(delta(b.s,0))/335,0,1)
    const bridge=clamp(1-Math.abs(delta(b.s,under))/56,0,1)
    to(this.crowd.g.gain,.073*stands)
    for(const {g,level} of this.echo)to(g.gain,level*(.48+stands*.9+bridge*2.9))
    this.pack.update(race,view)
    if(this.prevGear&&b.gear!==this.prevGear){
      this.cues.sample('clack',.235,b.gear>this.prevGear?1.06:.87,this.buses.engineVolume)
    }
    if(b.hit>this.prevHit+.02)this.cues.sample('hit',.47)
    this.prevGear=b.gear;this.prevHit=b.hit
  }
}
