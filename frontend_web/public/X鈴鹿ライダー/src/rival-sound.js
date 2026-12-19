import {clamp,delta} from './track.js'

// Each rider keeps a voice, so swapping places does not swap engine pitch.
// A small bank of harmonics gives each set of pipes a different firing pattern.
function exhaust(ctx,phases,index){
  const n=32,re=new Float32Array(n),im=new Float32Array(n)
  for(let k=1;k<n;k++){
    const level=(k<3?.52:1)*Math.exp(-.095*k)/(1+.07*k)
    for(const [i,phase] of phases.entries()){
      const angle=2*Math.PI*k*(phase+index*.002)
      const gain=level*(i%2?.81:1)
      re[k]+=gain*Math.cos(angle)
      im[k]+=gain*Math.sin(angle)
    }
  }
  return ctx.createPeriodicWave(re,im)
}

export class RivalSound{
  constructor(ctx,output,noise){
    this.ctx=ctx
    this.output=output
    this.noise=noise
    this.voices=[]
    this.waves=[[0,.256,.51,.755],[0,.38,.63,.75],[0,.34,.672],[0,.248,.486,.753]].map((p,i)=>exhaust(ctx,p,i))
  }
  create(id){
    const c=this.ctx
    const motor=c.createOscillator(),amp=c.createGain(),filter=c.createBiquadFilter()
    const air=c.createBiquadFilter(),rush=c.createGain(),pan=c.createStereoPanner()
    motor.setPeriodicWave(this.waves[id%4]);motor.start()
    amp.gain.value=rush.gain.value=0
    filter.type='lowpass';filter.frequency.value=1200;filter.Q.value=-3
    air.type='bandpass';air.frequency.value=880+(id%4)*115;air.Q.value=.6
    this.noise.connect(air);air.connect(rush);rush.connect(pan)
    motor.connect(filter);filter.connect(amp);amp.connect(pan);pan.connect(this.output)
    return this.voices[id]={motor,amp,filter,pan,rush,audible:false}
  }
  mute(voice){
    if(!voice?.audible)return
    const now=this.ctx.currentTime
    for(const g of [voice.amp.gain,voice.rush.gain]){
      g.setTargetAtTime(0,now,.016)
      g.setValueAtTime(0,now+.128)
    }
    voice.audible=false
  }
  stop(){this.voices.forEach(v=>this.mute(v))}
  update(race,view,back=false){
    const b=race.me,c=this.ctx,now=c.currentTime
    const to=(param,v,t=.038)=>param.setTargetAtTime(v,now,t)
    let total=0
    // Ease the pack level as each bike enters or leaves earshot.
    for(const o of race.all)if(o.id)total+=clamp((20-Math.abs(delta(o.s,b.s)))/12,0,1)
    const field=(view===1?.78:1)/Math.sqrt(1+Math.max(0,total-1)*.33)
    for(let i=1;i<Math.max(this.voices.length,race.all.length);i++){
      const o=race.all[i]
      let voice=this.voices[i]
      const z=o?delta(o.s,b.s):Infinity
      if(Math.abs(z)>57){this.mute(voice);continue}
      voice=voice||this.create(i)
      const x=o.d-b.d
      const distance=Math.hypot(x,z,1.3)
      const relative=((o.v-b.v)*z+(o.side-b.side)*x)/distance
      const doppler=clamp(338/(338+relative),.72,1.36)
      const pitch=o.rpm/120*doppler*(.973+.012*(i%5))
      const proximity=clamp((56-distance)/32,0,1)/(1+distance*.185)
      const presence=(.91+.09*clamp((2-z)/4,0,1))*field
      const pass=clamp((Math.abs(o.v-b.v)-1.7)/15,0,1)*clamp(1-distance/13,0,1)
      const pan=clamp((back?-x:x)/Math.max(1.85,Math.abs(z)*.61),-.94,.94)
      if(!voice.audible){
        voice.amp.gain.cancelScheduledValues(now)
        voice.rush.gain.cancelScheduledValues(now)
        voice.motor.frequency.setValueAtTime(pitch,now)
        voice.pan.pan.setValueAtTime(pan,now)
      }else{
        to(voice.motor.frequency,pitch,.017)
        to(voice.pan.pan,pan,.024)
      }
      to(voice.filter.frequency,Math.min(620+proximity*3200+o.gas*520,c.sampleRate*.46))
      to(voice.amp.gain,proximity*presence*(.095+.062*o.gas+.055*pass))
      to(voice.rush.gain,.31*presence*pass,.026)
      voice.audible=true
    }
  }
}
