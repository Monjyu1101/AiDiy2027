import {clamp,random,delta,under} from './track.js'
import {Powertrain,runningRpm} from './powertrain.js'
import {RivalSound} from './rival-sound.js'
import {Cues} from './cues.js'

export const mixDefaults={volume:35,engineVolume:85,rivalVolume:70,ambientVolume:75,cueVolume:75}
const units=['engineVolume','rivalVolume','ambientVolume','cueVolume']

// End at an exact value and cancel the previous fade if the rider resumes
// before it has completed.
function fade(param,value,t,tau=.007){
  param.cancelScheduledValues(t)
  if(tau)param.setTargetAtTime(value,t,tau)
  param.setValueAtTime(value,t+tau*8)
}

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
    this.resumeGate=ctx.createGain()
    comp.connect(this.resumeGate)
    this.resumeGate.connect(ctx.destination)
    const gain=(parent,value=0)=>{
      const g=ctx.createGain()
      g.gain.value=value;g.connect(parent)
      return g
    }
    const out=this.out=gain(comp,this.level)
    this.gate=gain(out)
    this.drive=gain(this.gate,1)
    this.buses=Object.fromEntries(units.map(k=>[k,gain(k==='cueVolume'?out:this.drive,this.mix[k]/mixDefaults[k])]))
    const {engineVolume:bike,rivalVolume:pack,ambientVolume:air,cueVolume:cues}=this.buses
    this.cues=new Cues(ctx,cues)
    const engine=this.engine=gain(bike)
    const helmet=this.helmet=ctx.createBiquadFilter()
    helmet.type='lowpass';helmet.frequency.value=Math.min(12200,ctx.sampleRate*.46);helmet.Q.value=-3
    helmet.connect(engine)
    this.motor=new Powertrain(ctx,helmet)
    // Share the buffer, but give the tyres, wind and passing bikes
    // different loop lengths and offsets so their noise is uncorrelated.
    const rng=random(1989),noise=ctx.createBuffer(2,48000*4,48000)
    for(let channel=0;channel<2;channel++){
      const samples=noise.getChannelData(channel)
      for(let i=0;i<samples.length;i++)samples[i]=rng()*2-1
    }
    const loop=(end,offset)=>{
      const source=ctx.createBufferSource()
      source.buffer=noise;source.loop=true;source.loopEnd=end;source.start(0,offset)
      return source
    }
    this.pack=new RivalSound(ctx,pack,loop(3.137,2.1))
    const wind=loop(4,0),tyres=loop(3.773,1.23)
    this.surface=ctx.createStereoPanner()
    this.surface.connect(air)
    const layer=(source,freq,q,parent=air,type='bandpass')=>{
      const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q
      source.connect(f)
      const g=gain(parent)
      f.connect(g)
      return {f,g}
    }
    this.wind=layer(wind,300,.15,air,'lowpass')
    this.road=layer(tyres,98,1.06,this.surface)
    this.grit=layer(tyres,1700,1.16,this.surface)
    this.scrub=layer(tyres,1210,1.9)
    this.crowd=layer(wind,690,1.12)
    // Preserve the 4.8 rad/m curb texture at audio rate, independent of FPS.
    this.curb=ctx.createOscillator()
    this.depth=gain(this.road.g.gain)
    this.curb.connect(this.depth)
    this.curb.start()
    this.echo=[]
    for(const [delay,pan,level] of [[.021,-.79,.15],[.034,.83,.12],[.076,-.27,.065]]){
      const reflection=ctx.createDelay(.2),filter=ctx.createBiquadFilter(),panner=ctx.createStereoPanner()
      reflection.delayTime.value=delay;filter.frequency.value=Math.min(3900,ctx.sampleRate*.46);panner.pan.value=pan
      const g=gain(bike)
      engine.connect(reflection);reflection.connect(filter);filter.connect(panner);panner.connect(g)
      this.echo.push({g,level})
    }
    if(!offline&&ctx.state==='suspended')await ctx.resume()
    if(ctx.state!=='closed')await this.motor.init()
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
  start(n){
    if(!this.cues)return
    const t=this.ctx.currentTime,g=this.drive.gain
    // Briefly make space for the existing signal without making it louder.
    g.cancelScheduledValues(t)
    g.setTargetAtTime(n ? .73 : .64,t,.012)
    g.setTargetAtTime(1,t+(n ? .105 : .19),.082)
    this.cues.start(n)
  }
  finish(){this.cues?.finish()}
  close(){
    const c=this.ctx
    if(!c||c.state==='closed')return
    const dispose=()=>c.close().catch(()=>{})
    if(!this.out||c.state!=='running'){dispose();return}
    fade(this.out.gain,0,c.currentTime,.0025)
    setTimeout(dispose,36)
  }
  resetEngine(){
    this.motor.stop()
    this.prevGear=this.prevHit=0
    this.contact=null
  }
  recover(){
    // Suppress the cascade of downshift noises while the original race
    // model settles after a return to the track. Leave the bike untouched.
    this.recovering=!!this.prevGear
    this.resetEngine()
  }
  mute(immediate=false){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    if(immediate){
      // The compressor retains the last 6 ms across context suspension.
      // Let that buffer and any fading cue drain behind a silent output.
      const g=this.resumeGate.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(0,t)
      g.setValueAtTime(0,t+.05)
      g.linearRampToValueAtTime(1,t+.06)
    }
    fade(this.gate.gain,0,t,immediate?0:.007)
    fade(this.drive.gain,1,t,.02)
    this.cues.stop(immediate)
    this.pack.stop()
    this.resetEngine()
    this.recovering=false
  }
  impact(race,back){
    const b=race.me
    // Several physics contacts with the same bike can describe one rub.
    const near=o=>Math.abs(o.s-b.s)<3.2&&Math.abs(o.d-b.d)<1.8
    if(this.contact&&!near(this.contact))this.contact=null
    if(!this.prevGear||b.hit<=this.prevHit+.02)return
    const other=race.all.find(o=>o!==b&&o.hit&&near(o))
    if(other&&other===this.contact)return
    this.contact=other
    const side=other?Math.sign(other.d-b.d):b.off?Math.sign(b.d):0
    const strength=other
      ? .2+Math.abs(b.v-other.v)*.029+Math.abs(b.side-other.side)*.072
      : b.v/48
    this.cues.hit(back?-side:side,clamp(strength,.24,1),b.off)
  }
  update(race,view,t,preThrottle=0,back=false){
    if(!this.ctx)return
    const now=this.ctx.currentTime,fresh=!this.prevGear&&!this.recovering
    if(fresh)fade(this.gate.gain,1,now)
    const to=(param,value,tau=.034)=>{
      if(fresh)param.setValueAtTime(value,now)
      else param.setTargetAtTime(value,now,tau)
    }
    const b=race.me,helmet=view===1
    const waiting=preThrottle>0&&b.v<1
    const rev=waiting ? .78*Math.sin(t*9.3)+.22*Math.sin(t*16.7) : 0
    const effort=waiting?preThrottle*(.67+.18*rev):b.gas
    if(b.gear===1)this.recovering=false
    const gear=this.recovering?1:b.gear
    const rpm=waiting?1750+preThrottle*(5500+1100*rev):
      this.recovering?Math.max(b.v*490,1750+4200*b.gas):runningRpm(b)
    this.motor.update(rpm,effort,b.brake,gear)
    to(this.engine.gain,helmet ? .785 : .815)
    to(this.helmet.frequency,Math.min(helmet?4800:12200,this.ctx.sampleRate*.46))
    const speed=b.v/82,rolling=clamp(b.v/14,0,1),tow=clamp(b.slip,0,1)
    to(this.wind.g.gain,.62*speed**1.57*(helmet?1.14:1)*(1-.35*tow))
    to(this.wind.f.frequency,(265+b.v*14)*(1-.18*tow))
    const lean=clamp((Math.abs(b.lean)-.53)/.48,0,1)
    const slide=clamp((Math.abs(b.side)-.6)/4.4,0,1)
    const strain=clamp(lean*.62+slide*.5+b.brake*.72,0,1)
    to(this.scrub.g.gain,b.curb||b.off?0:.16*strain**1.5*clamp(b.v/26,0,1),.022)
    to(this.scrub.f.frequency,870+460*strain+5*b.v)
    to(this.surface.pan,b.curb||b.off ? Math.sign(b.d)*(back?-.32:.32) : 0)
    to(this.road.g.gain,(.21*speed+(b.curb ? .38 : 0)+(b.off ? .35 : 0))*rolling,.012)
    to(this.curb.frequency,b.v*4.8/(2*Math.PI),.012)
    to(this.depth.gain,b.curb ? .24*rolling : 0,.012)
    to(this.grit.g.gain,(b.off ? .46 : b.curb ? .17 : .019+.032*b.brake)*rolling)
    const stands=clamp(1-Math.abs(delta(b.s,0))/335,0,1)
    const bridge=clamp(1-Math.abs(delta(b.s,under))/56,0,1)
    to(this.crowd.g.gain,.073*stands)
    for(const {g,level} of this.echo)to(g.gain,level*(.48+stands*.9+bridge*2.9))
    this.pack.update(race,view,back)
    if(this.prevGear&&gear!==this.prevGear){
      this.cues.sample('clack',.22,gear>this.prevGear?1.06:.87,this.buses.engineVolume)
    }
    this.impact(race,back)
    this.prevGear=gear;this.prevHit=b.hit
  }
}
