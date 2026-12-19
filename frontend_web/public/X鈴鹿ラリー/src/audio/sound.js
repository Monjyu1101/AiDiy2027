import {clamp,random,delta,under} from '../sim/track.js'
import {Powertrain} from './powertrain.js'
import {RivalSound,relativeSound} from './rival-sound.js'
import {Cues} from './cues.js'
import {Surface} from './surface.js'
import {MenuMusic} from './music.js'
import {gears} from '../sim/race.js'

export const mixDefaults={volume:35,engineVolume:85,rivalVolume:70,ambientVolume:75,cueVolume:75,musicVolume:35}
const units=Object.keys(mixDefaults).filter(k=>k!=='volume')
const busLevel=(mix,k)=>mix[k]/(k==='musicVolume'?100:mixDefaults[k])

// Transparent below the knee. Rare coincident transients can get through
// the compressor's attack at full volume, so leave room at the DAC.
export function ceiling(x){
  const a=Math.abs(x)
  return a<=.65?x:Math.sign(x)*(.65+.26*Math.tanh((a-.65)/.26))
}

// The same revs drive the tachometer and the engine before launch. The
// mechanical simulation stays parked until the countdown actually ends.
export function engineDemand(b,t,preThrottle=0){
  if(preThrottle>0&&b.v<1){
    const surge=Math.sin(t*12)
    return {effort:preThrottle*(.67+.2*surge),rpm:1750+preThrottle*(5500+1250*surge)}
  }
  const launch=1900+4050*b.gas*(.56+.44*b.v/12)
  return {effort:b.gas,rpm:b.gear===1&&b.v<12?Math.min(b.rpm,launch):b.rpm}
}

export function audition(t){
  const v=3+12.3*Math.min(4.2,t)-Math.max(0,t-4.2)*16.5
  const gear=gears.findIndex(limit=>limit>v/.96)
  const flight=clamp((t-3.14)/.64,0,1)
  const b={id:0,s:160+3*t+6.15*t*t,d:0,gear,v,rpm:Math.max(3350,8100*v/gears[gear]),
    gas:t<4.2?1:0,brake:t>4.2?.74:0,hit:0,drift:t>4.2?-.34:0,
    air:4*flight*(1-flight),landing:flight===1?Math.max(0,.75-(t-3.78)*2.6):0}
  const other={id:1,s:b.s+(t-2.36)*19,d:2,v:v+19,gas:1,rpm:6900}
  return {me:b,all:[b,other]}
}

export class Sound {
  constructor(){
    this.ctx=null
    this.level=.35
    this.mix={...mixDefaults}
    this.prevGear=0
    this.prevHit=0;this.impact=0
  }
  async init(offline=null){
    if(this.ctx){
      this.music?.resume()
      if(this.ctx.state==='suspended'&&!this.offline)await this.ctx.resume()
      return
    }
    const ctx=this.ctx=offline||new AudioContext({latencyHint:'interactive'})
    this.offline=!!offline
    const comp=ctx.createDynamicsCompressor()
    comp.threshold.value=-16;comp.knee.value=10
    comp.ratio.value=5;comp.attack.value=.005;comp.release.value=.18
    const limiter=this.output=ctx.createWaveShaper()
    limiter.curve=Float32Array.from({length:4097},(_,i)=>ceiling(i/2048-1))
    comp.connect(limiter);limiter.connect(ctx.destination)
    const gain=(parent,value=0)=>{
      const g=ctx.createGain()
      g.gain.value=value;g.connect(parent)
      return g
    }
    const out=this.out=gain(comp,this.level)
    this.buses=Object.fromEntries(units.map(k=>[k,gain(out,busLevel(this.mix,k))]))
    if(!offline)this.music=new MenuMusic(ctx,this.buses.musicVolume)
    const {engineVolume:car,rivalVolume:pack,ambientVolume:air,cueVolume:cues}=this.buses
    this.cues=new Cues(ctx,cues)
    const engine=this.engine=gain(car)
    const cabin=this.cabin=ctx.createBiquadFilter()
    cabin.type='lowpass';cabin.frequency.value=12500;cabin.Q.value=-3
    const resonance=this.resonance=ctx.createBiquadFilter()
    resonance.type='peaking';resonance.frequency.value=172;resonance.Q.value=.9;resonance.gain.value=0
    cabin.connect(resonance);resonance.connect(engine)
    this.motor=new Powertrain(ctx,cabin)
    // Straight-cut transmission whine follows shaft speed, most audible
    // inside the car and when the wheels back-drive the engine on overrun.
    this.transmission=gain(engine)
    const shaft=this.shaft=ctx.createOscillator()
    shaft.connect(this.transmission);shaft.start()
    const rng=random(1989),noise=ctx.createBuffer(2,ctx.sampleRate*4,ctx.sampleRate)
    for(let channel=0;channel<2;channel++){
      const samples=noise.getChannelData(channel)
      for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1
    }
    const source=ctx.createBufferSource()
    source.buffer=noise;source.loop=true;source.start()
    this.pack=new RivalSound(ctx,pack,source)
    this.surfaceMix=gain(air,1)
    this.surface=new Surface(ctx,this.surfaceMix,source)
    this.echo=[]
    for(const [delay,pan,level] of [[.021,-.79,.15],[.034,.83,.12],[.076,-.27,.065]]){
      const reflection=ctx.createDelay(.2),filter=ctx.createBiquadFilter(),panner=ctx.createStereoPanner()
      reflection.delayTime.value=delay;filter.frequency.value=3900;panner.pan.value=pan
      const g=gain(car)
      engine.connect(reflection);reflection.connect(filter);filter.connect(panner);panner.connect(g)
      this.echo.push({g,level})
    }
    if(!offline&&ctx.state==='suspended')await ctx.resume()
    await this.motor.init()
  }
  volume(value,mix){
    this.level=clamp(value,0,1)
    if(mix)for(const k of units)this.mix[k]=clamp(mix[k]??mixDefaults[k],0,100)
    if(!this.ctx)return
    const t=this.ctx.currentTime
    this.out.gain.setTargetAtTime(this.level,t,this.level?.024:.012)
    for(const k of units)this.buses[k].gain.setTargetAtTime(busLevel(this.mix,k),t,this.mix[k]?.024:.012)
  }
  menu(active){this.music?.play(!!active&&this.level>0&&this.mix.musicVolume>0)}
  select(){this.cues?.select()}
  click(){this.cues?.click()}
  pass(streak){this.cues?.pass(streak)}
  ready(){this.cues?.ready()}
  push(){this.cues?.push()}
  start(n){this.cues?.start(n)}
  gate(e){this.cues?.gate(e)}
  finish(){this.cues?.finish()}
  mute(){
    if(!this.ctx)return
    if(this.prevGear){
      const t=this.ctx.currentTime
      this.engine.gain.setTargetAtTime(0,t,.012)
      for(const {g} of this.echo)g.gain.setTargetAtTime(0,t,.012)
      this.surface.mute();this.pack.stop()
    }
    if(this.prevGear||this.cues.active.size)this.cues.stop()
    this.prevGear=this.impact=this.prevHit=0
  }
  preview(t,view=0){
    this.update(audition(clamp(t,0,5)),view,t)
  }
  update(race,view,t,{drive=engineDemand(race.me,t),listener=race.me,rate=1}={}){
    if(!this.ctx)return
    const now=this.ctx.currentTime
    const to=(param,value,tau=.034)=>param.setTargetAtTime(value,now,tau)
    const b=race.me,cabin=view===1
    const outside=listener!==b?relativeSound(listener,b):null
    const scale=.58+.42*rate
    const pitch=scale*(outside?.doppler??1)
    const distance=outside?.distance??(view===2?11:0)
    const presence=1/(1+.039*Math.max(0,distance-6))
    const {effort,rpm}=drive
    this.motor.update(rpm*pitch,effort,b.brake,b.gear,!this.prevGear)
    to(this.engine.gain,(b.push>0?.94:.86)*(cabin?.87:1)*presence)
    to(this.cabin.frequency,(cabin?2050:11600*presence)*scale,.061)
    to(this.resonance.gain,cabin?3.9:0,.061)
    const speed=b.v/61
    to(this.shaft.frequency,(121+b.v*17.3)*pitch,.024)
    to(this.transmission.gain,(cabin?.052:.005)*speed*(.6+.36*effort+.83*b.brake))
    to(this.surfaceMix.gain,presence*(outside?.74:1))
    const stands=this.surface.update(b,cabin,scale)
    const impact=b.landing||0
    if(this.prevGear&&impact>0&&!this.impact){
      this.cues.sample('landing',(.16+.68*impact)*(cabin?1.13:1),(1.12-.29*impact)*pitch,this.surfaceMix)
    }
    this.impact=impact
    const bridge=clamp(1-Math.abs(delta(b.s,under))/56,0,1)
    for(const {g,level} of this.echo)to(g.gain,level*(.48+stands*.9+bridge*2.9)*(cabin?.46:1))
    this.pack.update(race,view,listener,scale)
    if(this.prevGear&&b.gear!==this.prevGear){
      this.cues.sample('clack',(cabin?.34:.2)*presence,(b.gear>this.prevGear?1.06:.87)*pitch,this.buses.engineVolume)
    }
    if(this.prevGear&&b.hit>0&&!this.prevHit)this.cues.contact(b,view,presence,pitch)
    this.prevGear=b.gear;this.prevHit=b.hit
  }
}
