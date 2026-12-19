import {clamp,randomSource} from './math.js'
import {rainAmount} from './sim/weather.js'
import {effects} from './effects.js'

// Four independent buses. The warning bus bypasses the cockpit filter
// and ducks the engine and score before all signals reach the limiter.
export function gain(c,dest,value=1) {
  const node=c.createGain()
  node.gain.value=value
  node.connect(dest)
  return node
}
export function filter(c,dest,type,hz,q=.707) {
  const node=c.createBiquadFilter()
  node.type=type
  node.frequency.value=hz
  node.Q.value=q
  node.connect(dest)
  return node
}
export const smoothTo=(p,x,t,fade=.065)=>p.setTargetAtTime(x,t,fade)
// A finite ramp reaches digital silence. Starting from the current value
// also makes fast, repeated changes of the same control click-free.
export function fadeTo(param,value,t,duration) {
  const start=param.value
  param.cancelScheduledValues(t)
  if(!duration) {
    param.setValueAtTime(value,t)
    return
  }
  param.setValueAtTime(start,t)
  param.linearRampToValueAtTime(value,t+duration)
}
const quiet=.00001
const powers=v=>Math.pow(v*.1,1.18)

export function decode(c,bank) {
  const n=new DataView(bank).getUint32(0,true)
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(bank,4,n)))
  if(index.version!==1||index.rate!==32000)throw Error('Unsupported sound bank')
  const pcm=new Int16Array(bank.slice(4+n))
  const samples=Object.create(null)
  for(const name of effects) {
    const range=index.index?.[name]
    if(!Array.isArray(range)||range.length!==2||!range.every(Number.isSafeInteger))throw Error('Invalid sample: '+name)
    const [offset,length]=range
    if(length<=0||offset<0||2*(length+offset)>pcm.length)throw Error('Invalid sample range: '+name)
    const audio=c.createBuffer(2,length,index.rate)
    for(let k=0;k<2;k++) {
      const ch=audio.getChannelData(k)
      for(let i=0;i<length;i++)ch[i]=pcm[(offset+i)*2+k]/32768
    }
    samples[name]=audio
  }
  return samples
}

export class Mixer {
  constructor(c,bank) {
    this.c=c
    this.active=new Map()
    this.dips=[]
    this.nextUpdate=-1
    this.cabin=0
    this.flying=false
    if(bank) {
      try {this.samples=decode(c,bank)}
      catch(e) {console.warn('効果音を読み込めません',e.message)}
    }
    // A few ms of lookahead in the compressor followed by a smooth peak
    // ceiling. The output node also serves as a tap for local audio tests.
    const limit=this.limiter=c.createDynamicsCompressor()
    limit.threshold.value=-9
    limit.ratio.value=5.3
    limit.knee.value=8
    limit.attack.value=.0024
    limit.release.value=.212
    const ceiling=this.output=c.createWaveShaper()
    ceiling.curve=Float32Array.from({length:4097},(_,j)=>.885*Math.tanh((j/2048-1)*2.55))
    ceiling.oversample='2x'
    this.trim=gain(c,ceiling,.346)
    limit.connect(this.trim)
    ceiling.connect(c.destination)
    this.bass=filter(c,limit,'lowshelf',141)
    // The browser edition keeps the desktop battle mix at its default levels.
    this.bass.gain.value=2.6
    this.master=gain(c,this.bass,powers(6)*1.27)
    this.ui=gain(c,this.master)
    this.cabinTone=filter(c,this.master,'lowpass',16700)
    this.warning=gain(c,this.master,powers(8)*1.47)
    this.caution=gain(c,this.warning)
    this.weapon=gain(c,this.cabinTone,powers(8)*1.37)
    this.cannon=gain(c,this.weapon)
    this.ambience=gain(c,this.cabinTone,powers(7)*1.27)
    this.music=gain(c,this.bass)
    this.engineDuck=gain(c,this.ambience)
    this.createEngine()
  }
  duck(seconds,depth,channel='weapon') {
    const t=this.c.currentTime
    const until=t+seconds
    this.dips=this.dips.filter(d=>d.channel!==channel||d.depth<depth||d.until>until)
    this.dips.push({channel,depth,until})
    this.updateDucking(t)
  }
  release(channel) {
    const before=this.dips.length
    this.dips=this.dips.filter(d=>d.channel!==channel)
    if(before!==this.dips.length)this.updateDucking(this.c.currentTime)
  }
  updateDucking(t) {
    // The strongest cue wins only while it is playing. A quieter effect
    // may last longer, but must not prolong the depth of an earlier alert.
    this.dips=this.dips.filter(d=>d.until>t)
    this.dips.sort((a,b)=>a.depth-b.depth)
    const music=this.music.gain,cannon=this.cannon.gain,engine=this.engineDuck.gain
    for(const param of [music,cannon,engine])param.cancelScheduledValues(t)
    let at=t
    for(const {until,depth} of this.dips) {
      if(until<=at)continue
      smoothTo(music,depth,at,at===t?.045:.14)
      smoothTo(cannon,depth<.48?.58:.76,at,.026)
      smoothTo(engine,depth<.48?.58:.74,at,.046)
      at=until
    }
    smoothTo(music,1,at,.32)
    smoothTo(cannon,1,at,.18)
    smoothTo(engine,1,at,.15)
  }
  // All one-shots, including synthesized tones and delayed effects, share
  // one lifetime. Starting a sortie preserves the sound toggle cue.
  track(src,amp,bus,at,pan=null) {
    this.active.set(src,{gain:amp.gain,bus,at})
    src.onended=()=>{
      this.active.delete(src)
      src.disconnect()
      amp.disconnect()
      pan?.disconnect()
    }
  }
  stopVoices(immediate,bus) {
    const t=this.c.currentTime
    for(const [src,voice] of this.active) {
      if(bus?voice.bus!==bus:!immediate&&voice.bus===this.ui)continue
      if(immediate||voice.at>=t)src.stop(t)
      else {
        fadeTo(voice.gain,0,t,.018)
        src.stop(t+.02)
      }
      this.active.delete(src)
    }
  }
  clearWarning() {
    // Leave lock, hit and success cues intact when a threat disappears.
    this.stopVoices(false,this.caution)
    this.release('alarm')
  }
  stopFlight(immediate=false) {
    const t=this.c.currentTime
    this.stopVoices(immediate)
    this.dips.length=0
    this.updateDucking(t)
    this.flying=false
    this.nextUpdate=-1
    fadeTo(this.motor.gain,0,t,immediate?0:.065)
    smoothTo(this.cabinTone.frequency,16700,t,.04)
  }
  play(name,volume,{pan=0,rate=1,delay=0,endPan=null,bus=this.weapon,start=0,
    pass=null,cutoff=0,priority=false}={}) {
    const data=this.samples?.[name]
    // Reserve four of the existing 48 slots for contact and destruction.
    // Long tails and scheduled enemy reports can occupy all other slots.
    if(!data||volume<=0||this.active.size>=(priority?48:44))return
    const length=data.duration-start
    if(length<=0)return
    const c=this.c,at=c.currentTime+delay
    const src=c.createBufferSource()
    const output=c.createStereoPanner()
    const amp=gain(c,output,volume)
    src.buffer=data
    src.playbackRate.value=rate
    if(start>0){
      amp.gain.setValueAtTime(quiet,at)
      amp.gain.linearRampToValueAtTime(volume,at+.027)
    }
    output.pan.setValueAtTime(clamp(pan,-1,1),at)
    if(pass)output.pan.linearRampToValueAtTime(pass.pan,at+pass.time)
    if(endPan!=null)output.pan.linearRampToValueAtTime(clamp(endPan,-1,1),at+length*.84/rate)
    output.connect(bus)
    src.connect(cutoff?filter(c,amp,'lowpass',cutoff,0):amp)
    this.track(src,amp,bus,at,output)
    src.start(at,start,length)
    return src
  }
  createEngine() {
    const c=this.c,rand=randomSource(135467)
    this.motor=gain(c,this.engineDuck,0)
    this.rumble=gain(c,this.motor,.24)
    this.windPan=c.createStereoPanner()
    this.windPan.connect(this.motor)
    this.wind=gain(c,this.windPan,.02)
    this.pressure=gain(c,this.motor,.03)
    this.after=gain(c,this.motor,0)
    this.rain=gain(c,this.motor,0)
    this.rpm=gain(c,this.motor,.04)
    this.spool=gain(c,this.motor,.02)
    this.buffet=gain(c,this.motor,0)
    const frame=gain(c,this.buffet)
    const flutter=c.createOscillator()
    flutter.frequency.value=16.4
    flutter.connect(gain(c,frame.gain,.57))
    flutter.start()
    this.vibration=filter(c,frame,'bandpass',187,1.8)
    const drone=filter(c,this.rumble,'highpass',31,.79)
    this.bassTone=filter(c,drone,'lowpass',260,.73)
    this.windTone=filter(c,filter(c,this.wind,'highpass',340),'lowpass',4430,.62)
    const burner=filter(c,filter(c,this.after,'highpass',92),'lowpass',1290,.86)
    const rainCut=filter(c,filter(c,this.rain,'highpass',1420),'lowpass',10300)
    this.jet=filter(c,this.pressure,'bandpass',717,.78)
    const noise=c.createBuffer(2,Math.round(c.sampleRate*4.08),c.sampleRate)
    const brown=c.createBuffer(2,noise.length,c.sampleRate)
    const rain=c.createBuffer(2,noise.length,c.sampleRate)
    const drops=randomSource(79531)
    const fall=Math.exp(-1/(.0024*c.sampleRate))
    for(let k=0;k<2;k++) {
      const white=noise.getChannelData(k),low=brown.getChannelData(k)
      const wet=rain.getChannelData(k)
      let residue=0,drop=0
      for(let i=0;i<white.length;i++) {
        const sample=rand()*2-1
        white[i]=sample
        residue=residue*.982+sample*.091
        low[i]=residue
        // Short, irregular impacts on the canopy above a steady wash.
        drop=drops()<209/c.sampleRate?drops()**3:drop*fall
        wet[i]=sample*(.57+2.55*drop)
      }
      // Match both ends of the loop without a one-sample click.
      for(const data of [white,low,wet]) {
        for(let i=0;i<90;i++) {
          const end=data.length-1-i
          data[end]=data[end]*(i/90)+data[0]*(1-i/90)
        }
      }
    }
    this.noises=[noise,brown]
    this.loops=[]
    for(const [buffer,destination,speed]of [[brown,this.bassTone,.99],[noise,this.windTone,.873],
      [noise,this.jet,.781],[brown,burner,1.073],[rain,rainCut,.84],[brown,this.vibration,.92]]) {
      const src=c.createBufferSource()
      src.buffer=buffer
      src.loop=true
      src.playbackRate.value=speed
      src.connect(destination)
      src.start(c.currentTime,rand()*3)
      this.loops.push({src,speed})
    }
    this.partials=[]
    for(const [group,f,volume,pan]of [
      [this.rpm,.984,.71,-.43],[this.rpm,1.014,.7,.43],[this.rpm,2.01,.55,.02],[this.rpm,3.047,.35,-.11],
      [this.spool,1,.47,-.55],[this.spool,1.021,.43,.45],[this.spool,1.967,.21,-.11],[this.spool,2.71,.087,.25]
    ]) {
      const src=c.createOscillator(),stereo=c.createStereoPanner()
      stereo.pan.value=pan
      stereo.connect(group)
      src.frequency.value=f*(group===this.rpm?62:358)
      src.connect(gain(c,stereo,volume))
      src.start()
      this.partials.push({low:group===this.rpm,src,f})
    }
    // Slow modulation simulates compressor turbulence on acceleration.
    for(const [hz,depth]of [[6.73,.027],[14.71,.019],[1.54,.033]]){
      const mod=c.createOscillator()
      mod.frequency.value=hz
      mod.connect(gain(c,this.rumble.gain,depth))
      mod.start()
    }
  }
  fly(sim,cabin=0,altitude) {
    const c=this.c,t=c.currentTime
    if(!sim) {
      if(this.flying) {
        fadeTo(this.motor.gain,0,t,.18)
        smoothTo(this.cabinTone.frequency,16700,t,.23)
      }
      this.flying=false
      return
    }
    if(this.flying&&t<this.nextUpdate)return
    if(!this.flying) {
      // An immediate restart can arrive before the previous fade finishes.
      const level=this.motor.gain.value
      this.motor.gain.cancelScheduledValues(t)
      this.motor.gain.setValueAtTime(level,t)
    }
    this.nextUpdate=t+.022
    this.flying=true
    this.cabin=cabin
    const p=sim.player,boost=Math.max(0,p.throttle)
    const speed=clamp((p.speed-60)/325,0,1)
    const power=clamp(.21+speed*.54+p.throttle*.37,.09,1.16)
    const fast=clamp(1-p.agl/300,0,1)
    const stress=clamp((Math.abs(p.g)-1)/8,0,1)
    const rain=rainAmount(sim.mission.sky,altitude??p.pos.y)
    const roll=(p.rollRate||0)*.093+Math.sin(p.bank||0)*.12+(p.yawRate||0)*.16
    smoothTo(this.windPan.pan,clamp(-roll,-.28,.28),t,.135)
    smoothTo(this.motor.gain,.83-.16*cabin,t,.099)
    smoothTo(this.cabinTone.frequency,16500-13600*cabin,t,.103)
    smoothTo(this.rumble.gain,.155+.184*power+.043*boost,t,.134)
    smoothTo(this.bassTone.frequency,138+power*387,t,.195)
    smoothTo(this.wind.gain,(.013+speed*speed*.099+fast*.057+stress*.059)*(1-.25*cabin),t,.132)
    smoothTo(this.windTone.frequency,1350+speed*4910,t,.11)
    smoothTo(this.pressure.gain,.022+.053*power,t,.188)
    smoothTo(this.jet.frequency,315+power*737,t,.176)
    smoothTo(this.rpm.gain,.032+.044*power+.015*boost,t,.16)
    smoothTo(this.spool.gain,(.023+.024*power)*(1+.22*cabin),t,.21)
    smoothTo(this.after.gain,.064+boost*.59,t,boost>.61?.174:.34)
    smoothTo(this.rain.gain,rain*(.08-.032*cabin),t,.31)
    smoothTo(this.buffet.gain,(stress*.225+(p.stall?.16:0))*(1+.33*cabin),t,.097)
    smoothTo(this.vibration.frequency,135+speed*114+stress*39,t,.12)
    for(const {src,speed:base} of this.loops)smoothTo(src.playbackRate,base*(.85+.26*power),t,.17)
    for(const {low,src,f}of this.partials) {
      const pilot=low?46+speed*39+power*13:282+power*482+speed*86
      smoothTo(src.frequency,pilot*f,t,low?.188:.352)
    }
  }
}
