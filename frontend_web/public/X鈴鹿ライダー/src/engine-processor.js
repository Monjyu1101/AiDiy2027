import {Motor} from './motor.js'

class Exhaust extends AudioWorkletProcessor {
  static get parameterDescriptors(){
    return [['rpm',1750],['load',0],['brake',0],['gear',0],['revision',0]].map(([name,defaultValue])=>({name,defaultValue,automationRate:'k-rate'}))
  }
  constructor(){
    super()
    this.motor=new Motor(sampleRate)
  }
  process(_inputs,outputs,p){
    const out=outputs[0][0],gear=Math.round(p.gear[0])
    if(!gear){out.fill(0);return true}
    if(this.revision!==p.revision[0]){
      this.revision=p.revision[0]
      this.motor.sync(p.rpm[0],p.load[0],gear)
    }
    this.motor.process(out,p.rpm[0],p.load[0],p.brake[0],gear)
    return true
  }
}
registerProcessor('suzuka-exhaust',Exhaust)
