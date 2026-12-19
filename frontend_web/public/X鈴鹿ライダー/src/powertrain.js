import {Motor} from './motor.js'
import {clamp} from './track.js'

// Gradually couple the engine to the wheel in first gear. Closing the
// throttle just below 12 m/s should not drop the exhaust to idle.
export function runningRpm(b){
  if(b.gear!==1||b.v>=12)return b.rpm
  const clutch=1-b.v/12
  return b.rpm-clutch*Math.max(0,b.rpm-(1900+2250*b.gas))
}

export class Powertrain {
  constructor(ctx,parent){
    this.ctx=ctx
    this.current=null
    this.revision=0
    this.out=ctx.createBiquadFilter()
    this.out.type='highpass';this.out.frequency.value=41;this.out.Q.value=-2
    this.out.connect(parent)
  }
  async init(){
    const ctx=this.ctx
    if(ctx.audioWorklet){
      try{
        // An opaque file:// origin cannot load blob:null worklets in Chromium.
        await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(ENGINE_SOURCE))
        if(ctx.state==='closed')return
        const node=new AudioWorkletNode(ctx,'suzuka-exhaust',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]})
        this.node=node
        node.onprocessorerror=()=>{node.disconnect();this.node=null;this.fallback()}
        node.connect(this.out)
        this.apply()
        return
      }catch(error){this.workletError=String(error)}
    }
    if(ctx.state!=='closed')this.fallback()
  }
  fallback(){
    if(this.loops||this.ctx.state==='closed')return
    const ctx=this.ctx,rate=24000,n=rate,fade=1200
    const motor=new Motor(rate)
    this.shiftGain=ctx.createGain()
    this.shiftGain.connect(this.out)
    this.loops=[2100,5100,9000,13400].map(rpm=>{
      const a=new Float32Array(n+fade)
      motor.process(a,rpm,.77,0,1)
      motor.process(a,rpm,.77,0,1)
      const wave=ctx.createBuffer(1,n,rate)
      const samples=wave.getChannelData(0)
      samples.set(a.subarray(0,n))
      for(let i=0;i<fade;i++)samples[i]=a[i+n]+(a[i]-a[i+n])*i/fade
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      gain.gain.value=0;gain.connect(this.shiftGain)
      source.buffer=wave;source.loop=true;source.connect(gain);source.start()
      return {source,gain,rpm}
    })
    this.apply()
  }
  stop(){
    if(!this.current)return
    this.current=null
    const now=this.ctx.currentTime
    // Park the model after the output fade. Cancel this scheduled event
    // on a quick restart so that it cannot interrupt the new race.
    this.node?.parameters.get('gear').setValueAtTime(0,now+.075)
    for(const loop of this.loops||[])loop.gain.gain.setTargetAtTime(0,now,.012)
  }
  update(rpm,load,brake,gear){
    if(!this.current)this.revision++
    this.current={rpm,load,brake,gear}
    this.apply()
  }
  apply(){
    // The module or its fallback can become ready between render frames.
    if(!this.current)return
    const {rpm,load,brake,gear}=this.current
    const now=this.ctx.currentTime
    if(this.node){
      const p=this.node.parameters
      if(this.lastRevision!==this.revision){
        p.get('gear').cancelScheduledValues(now)
        p.get('revision').setValueAtTime(this.revision,now)
        this.lastRevision=this.revision
      }
      p.get('rpm').setValueAtTime(rpm,now)
      p.get('load').setValueAtTime(load,now)
      p.get('brake').setValueAtTime(brake,now)
      p.get('gear').setValueAtTime(gear,now)
    }else if(this.loops){
      // The loop samples are steady-state. Match the brief ignition cut
      // and throttle blip of the live model on genuine gear changes.
      if(this.loopGear!==gear||this.loopRevision!==this.revision){
        const g=this.shiftGain.gain
        g.cancelScheduledValues(now)
        if(this.loopRevision!==this.revision)g.setValueAtTime(1,now)
        else{
          const up=gear>this.loopGear
          g.setTargetAtTime(up ? .41 : 1.23,now,.005)
          g.setTargetAtTime(1,now+(up ? .063 : .024),up ? .014 : .052)
        }
        this.loopGear=gear
        this.loopRevision=this.revision
      }
      let upper=this.loops.findIndex(loop=>loop.rpm>=rpm)
      if(upper<0)upper=this.loops.length-1
      upper=Math.max(1,upper)
      const low=this.loops[upper-1].rpm,high=this.loops[upper].rpm
      const t=clamp((rpm-low)/(high-low),0,1)
      this.loops.forEach((loop,i)=>{
        const mix=i===upper?t:i===upper-1?1-t:0
        loop.source.playbackRate.setTargetAtTime(clamp(rpm/loop.rpm,.5,2),now,.02)
        loop.gain.gain.setTargetAtTime(Math.sqrt(mix)*(.49+load*.61),now,.018)
      })
    }
  }
}
