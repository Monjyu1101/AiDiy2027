import {Motor} from './motor.js'
import {clamp} from '../sim/track.js'

export class Powertrain {
  constructor(ctx,parent){
    this.ctx=ctx
    this.epoch=0
    this.out=ctx.createBiquadFilter()
    this.out.type='highpass';this.out.frequency.value=41;this.out.Q.value=-2
    this.out.connect(parent)
  }
  async init(){
    const ctx=this.ctx
    if(ctx.audioWorklet){
      try{
        // A data URL also works when this HTML is opened directly from disk.
        await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(ENGINE_SOURCE))
        if(ctx.state==='closed')return
        const node=new AudioWorkletNode(ctx,'suzuka-exhaust',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]})
        this.node=node
        node.onprocessorerror=()=>{node.disconnect();this.node=null;this.fallback()}
        node.connect(this.out)
        return
      }catch(error){this.workletError=String(error)}
    }
    this.fallback()
  }
  fallback(){
    if(this.loops||this.ctx.state==='closed')return
    const ctx=this.ctx,rate=24000,n=rate,fade=1200
    const motor=new Motor(rate)
    this.loops=[1550,3300,5350,7800].map(rpm=>{
      const a=new Float32Array(n+fade)
      motor.process(a,rpm,.77,0,1)
      motor.process(a,rpm,.77,0,1)
      const wave=ctx.createBuffer(1,n,rate)
      const samples=wave.getChannelData(0)
      samples.set(a.subarray(0,n))
      for(let i=0;i<fade;i++)samples[i]=a[i+n]+(a[i]-a[i+n])*i/fade
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      gain.gain.value=0;gain.connect(this.out)
      source.buffer=wave;source.loop=true;source.connect(gain);source.start()
      return {source,gain,rpm}
    })
  }
  update(rpm,load,brake,gear,sync=false){
    const now=this.ctx.currentTime
    if(this.node){
      const p=this.node.parameters
      p.get('rpm').setValueAtTime(rpm,now)
      p.get('load').setValueAtTime(load,now)
      p.get('brake').setValueAtTime(brake,now)
      p.get('gear').setValueAtTime(gear,now)
      if(sync||!this.epoch)p.get('epoch').setValueAtTime(++this.epoch,now)
    }else if(this.loops){
      let upper=this.loops.findIndex(loop=>loop.rpm>=rpm)
      if(upper<0)upper=this.loops.length-1
      upper=Math.max(1,upper)
      const low=this.loops[upper-1].rpm,high=this.loops[upper].rpm
      const t=clamp((rpm-low)/(high-low),0,1)
      this.loops.forEach((loop,i)=>{
        const mix=i===upper?t:i===upper-1?1-t:0
        loop.source.playbackRate.setTargetAtTime(clamp(rpm/loop.rpm,.5,2),now,.02)
        loop.gain.gain.setTargetAtTime(Math.sqrt(mix)*(.47+load*.56),now,.018)
      })
    }
  }
}
