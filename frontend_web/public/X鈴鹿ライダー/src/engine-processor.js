import {Motor} from './motor.js'

class Exhaust extends AudioWorkletProcessor {
  static get parameterDescriptors(){
    return [['rpm',1750],['load',0],['brake',0],['gear',1]].map(([name,defaultValue])=>({name,defaultValue,automationRate:'k-rate'}))
  }
  constructor(){
    super()
    this.motor=new Motor(sampleRate)
  }
  process(_inputs,outputs,p){
    this.motor.process(outputs[0][0],p.rpm[0],p.load[0],p.brake[0],Math.round(p.gear[0]))
    return true
  }
}
registerProcessor('suzuka-exhaust',Exhaust)
