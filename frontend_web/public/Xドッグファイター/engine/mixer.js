import {clamp,randomSource} from './math.js'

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
const quiet=.00001
const powers=v=>Math.pow(v*.1,1.18)
const level=v=>powers(v)*1.27

function decode(c,bank) {
  const n=new DataView(bank).getUint32(0,true)
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(bank,4,n)))
  const pcm=new Int16Array(bank.slice(4+n))
  if(index.version!==1||index.rate!==32000)throw Error('Unsupported sound bank')
  const samples=Object.create(null)
  for(const [name,[offset,length]] of Object.entries(index.index)) {
    if(length<=0||offset<0||2*(length+offset)>pcm.length)throw Error('Invalid sample range')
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
  constructor(c,settings,bank) {
    this.c=c
    this.settings=settings
    this.active=new Set()
    this.duckTo=-1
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
    this.master=gain(c,this.bass,.5)
    this.cabinTone=filter(c,this.master,'lowpass',16700)
    this.warning=gain(c,this.master)
    this.weapon=gain(c,this.cabinTone)
    this.cannon=gain(c,this.weapon)
    this.ambience=gain(c,this.cabinTone)
    this.music=gain(c,this.bass)
    this.config()
    this.createEngine()
  }
  config() {
    const c=this.c,t=c.currentTime,v=this.settings
    smoothTo(this.master.gain,level(v.volume),t,.041)
    smoothTo(this.warning.gain,powers(v.alarm)*1.47,t)
    smoothTo(this.weapon.gain,powers(v.weapon)*1.37,t)
    smoothTo(this.ambience.gain,powers(v.engine)*1.27,t)
    smoothTo(this.bass.gain,[2.6,0,-7.5][v.range],t,.092)
    smoothTo(this.limiter.threshold,[-9,-13,-21][v.range],t,.08)
    smoothTo(this.limiter.ratio,[5.3,4.1,8.6][v.range],t,.08)
    smoothTo(this.trim.gain,[.346,.329,.208][v.range],t,.06)
    this.nextUpdate=-1
  }
  duck(seconds=.54,depth=.41) {
    const t=this.c.currentTime
    this.duckTo=Math.max(t+seconds,this.duckTo)
    if(this.duckDepth==null||depth<this.duckDepth)this.duckDepth=depth
    const p=this.music.gain
    p.cancelScheduledValues(t)
    smoothTo(p,this.duckDepth,t,.045)
    smoothTo(p,1,this.duckTo,.38)
    const g=this.cannon.gain
    g.cancelScheduledValues(t)
    smoothTo(g,this.duckDepth<.48?.58:.76,t,.026)
    smoothTo(g,1,this.duckTo,.18)
  }
  play(name,volume,pan=0,rate=1,delay=0,endPan=null,bus=this.weapon,start=0,duration=0) {
    const data=this.samples?.[name]
    if(!data||!this.settings.volume||volume<=0||this.active.size>=48)return
    const c=this.c,at=c.currentTime+delay
    const src=c.createBufferSource()
    const output=c.createStereoPanner()
    const amp=gain(c,output,volume)
    src.buffer=data
    src.playbackRate.value=rate
    const length=Math.min(duration||data.duration,data.duration-start)
    if(start>0){
      amp.gain.setValueAtTime(quiet,at)
      amp.gain.linearRampToValueAtTime(volume,at+.027)
    }
    output.pan.setValueAtTime(clamp(pan,-1,1),at)
    if(endPan!=null)output.pan.linearRampToValueAtTime(clamp(endPan,-1,1),at+length*.84/rate)
    output.connect(bus)
    src.connect(amp)
    src.onended=()=>{this.active.delete(src);src.disconnect();amp.disconnect();output.disconnect()}
    this.active.add(src)
    src.start(at,start,length)
    return src
  }
  createEngine() {
    const c=this.c,rand=randomSource(135467)
    this.motor=gain(c,this.ambience,0)
    this.rumble=gain(c,this.motor,.24)
    this.wind=gain(c,this.motor,.02)
    this.pressure=gain(c,this.motor,.03)
    this.after=gain(c,this.motor,0)
    this.rain=gain(c,this.motor,0)
    this.rpm=gain(c,this.motor,.04)
    this.spool=gain(c,this.motor,.02)
    const drone=filter(c,this.rumble,'highpass',31,.79)
    this.bassTone=filter(c,drone,'lowpass',260,.73)
    this.windTone=filter(c,filter(c,this.wind,'highpass',340),'lowpass',4430,.62)
    const burner=filter(c,filter(c,this.after,'highpass',92),'lowpass',1290,.86)
    const rainCut=filter(c,filter(c,this.rain,'highpass',2280),'lowpass',10300)
    this.jet=filter(c,this.pressure,'bandpass',717,.78)
    const noise=c.createBuffer(2,Math.round(c.sampleRate*4.08),c.sampleRate)
    const brown=c.createBuffer(2,noise.length,c.sampleRate)
    for(let k=0;k<2;k++) {
      const white=noise.getChannelData(k),low=brown.getChannelData(k)
      let residue=0
      for(let i=0;i<white.length;i++) {
        const sample=rand()*2-1
        white[i]=sample
        residue=residue*.982+sample*.091
        low[i]=residue
      }
      // Match both ends of the loop without a one-sample click.
      for(const data of [white,low]) {
        for(let i=0;i<90;i++) {
          const end=data.length-1-i
          data[end]=data[end]*(i/90)+data[0]*(1-i/90)
        }
      }
    }
    this.noises=[noise,brown]
    this.loops=[]
    for(const [buffer,destination,speed]of [[brown,this.bassTone,.99],[noise,this.windTone,.873],
      [noise,this.jet,.781],[brown,burner,1.073],[noise,rainCut,.756]]) {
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
    // Dual slow modulation simulates compressor turbulence on acceleration.
    for(const [hz,depth]of [[6.73,.027],[14.71,.019],[1.54,.033]]){
      const mod=c.createOscillator()
      mod.frequency.value=hz
      mod.connect(gain(c,this.rumble.gain,depth))
      mod.start()
    }
  }
  fly(sim,cabin=0) {
    const c=this.c,t=c.currentTime
    if(!sim) {
      if(this.flying) {
        smoothTo(this.motor.gain,quiet,t,.13)
        smoothTo(this.cabinTone.frequency,16700,t,.23)
      }
      this.flying=false
      return
    }
    if(this.flying&&t<this.nextUpdate)return
    this.nextUpdate=t+.022
    this.flying=true
    this.cabin=cabin
    if(this.duckTo<=t)this.duckDepth=null
    const p=sim.player,boost=Math.max(0,p.throttle)
    const speed=clamp((p.speed-60)/325,0,1)
    const power=clamp(.21+speed*.54+p.throttle*.37,.09,1.16)
    const fast=clamp(1-p.agl/300,0,1)
    const stress=clamp((Math.abs(p.g)-1)/8,0,1)
    const duck=t<this.duckTo?.61:1
    smoothTo(this.motor.gain,duck*(.83-.13*cabin),t,.099)
    smoothTo(this.cabinTone.frequency,16500-13310*cabin,t,.103)
    smoothTo(this.rumble.gain,.159+.199*power+.053*boost,t,.134)
    smoothTo(this.bassTone.frequency,138+power*387,t,.195)
    smoothTo(this.wind.gain,.013+speed*speed*.107+fast*.051+stress*.055,t,.132)
    smoothTo(this.windTone.frequency,1350+speed*4910,t,.11)
    smoothTo(this.pressure.gain,.022+.053*power,t,.188)
    smoothTo(this.jet.frequency,315+power*737,t,.176)
    smoothTo(this.rpm.gain,.032+.044*power+.015*boost,t,.16)
    smoothTo(this.spool.gain,.019+.016*power,t,.21)
    smoothTo(this.after.gain,.075+boost*.68,t,boost>.61?.174:.34)
    smoothTo(this.rain.gain,sim.mission.sky===2?.071*(1-.63*cabin):0,t,.43)
    for(const {src,speed:base} of this.loops)smoothTo(src.playbackRate,base*(.85+.26*power),t,.17)
    for(const {low,src,f}of this.partials) {
      const pilot=low?46+speed*39+power*13:282+power*482+speed*86
      smoothTo(src.frequency,pilot*f,t,low?.188:.352)
    }
  }
}
