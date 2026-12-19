import {Motor} from './motor.js'

class Exhaust extends AudioWorkletProcessor {
  static get parameterDescriptors(){
    return [['rpm',1750],['load',0],['brake',0],['gear',1],['epoch',0]].map(([name,defaultValue])=>({name,defaultValue,automationRate:'k-rate'}))
  }
  constructor(){
    super()
    this.motor=new Motor(sampleRate)
    this.epoch=0
  }
  process(_inputs,outputs,p){
    const gear=Math.round(p.gear[0])
    if(p.epoch[0]!==this.epoch){
      this.epoch=p.epoch[0]
      this.motor.sync(gear,p.load[0])
    }
    this.motor.process(outputs[0][0],p.rpm[0],p.load[0],p.brake[0],gear)
    return true
  }
}
registerProcessor('suzuka-exhaust',Exhaust)
