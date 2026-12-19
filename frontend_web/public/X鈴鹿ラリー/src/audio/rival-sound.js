import {clamp,delta,frame} from '../sim/track.js'

// Express the broadcast camera in the car's local road coordinates.
// A tracking shot follows the car. The photo-finish camera is stationary.
export function trackside(b,eye,fixed=false){
  const p=frame(b.s),dx=eye.x-p.x,dz=eye.z-p.z
  const d=-dx*p.tz+dz*p.tx,s=b.s+dx*p.tx+dz*p.tz
  const v=fixed?0:b.v,side=fixed?0:b.side||0
  const air=eye.y-(p.y+(s-b.s)*p.grade+d*p.bank)-.84
  const x=b.d-d,z=b.s-s,length=Math.hypot(x,z)||1
  return {s,d,v,air,side,rightX:z/length,rightZ:-x/length}
}

// Use the same signed circuit distance as the renderer, including when
// two cars are physically adjacent but the lap counter differs.
export function relativeSound(b,o,rear=false){
  const x=o.d-b.d,z=delta(o.s,b.s),height=(o.air||0)-(b.air||0)
  const distance=Math.hypot(x,z,height,1.3)
  const closing=((o.v-b.v)*z+((o.side||0)-(b.side||0))*x)/distance
  const doppler=clamp(338/(338+closing),.72,1.36)
  const across=b.rightX===undefined?x:x*b.rightX+z*b.rightZ
  const along=b.rightX===undefined?z:z*b.rightX-x*b.rightZ
  const pan=clamp(across/Math.max(1.85,Math.abs(along)*.64),-.95,.95)*(rear?-1:1)
  const proximity=clamp((56-distance)/32,0,1)/(1+distance*.185)
  const pass=clamp((Math.abs(o.v-b.v)-1.7)/15,0,1)*clamp(1-distance/13,0,1)
  return {z,distance,doppler,pan,proximity,pass}
}

// Each car keeps a voice, so swapping places does not swap engine pitch.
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
    voice.amp.gain.setTargetAtTime(0,this.ctx.currentTime,.012)
    voice.rush.gain.setTargetAtTime(0,this.ctx.currentTime,.012)
    voice.audible=false
  }
  stop(){this.voices.forEach(v=>this.mute(v))}
  update(race,view,b=race.me,pitchScale=1){
    const c=this.ctx,now=c.currentTime
    const to=(param,v,t=.038)=>param.setTargetAtTime(v,now,t)
    let total=0
    for(const o of race.all)if(o.id&&Math.abs(delta(o.s,b.s))<14)total++
    const field=(view===1?.72:1)/Math.sqrt(1+Math.max(0,total-1)*.33)
    for(let i=1;i<Math.max(this.voices.length,race.all.length);i++){
      const o=race.all[i]
      let voice=this.voices[i]
      if(!o||Math.abs(delta(o.s,b.s))>57){this.mute(voice);continue}
      voice=voice||this.create(i)
      const {z,doppler,pan,proximity,pass}=relativeSound(b,o,view===-1)
      const pitch=o.rpm/120*doppler*(.973+.012*(i%5))*pitchScale
      const presence=(z<0?1:.91)*field
      if(!voice.audible){
        voice.motor.frequency.setValueAtTime(pitch,now)
        voice.pan.pan.setValueAtTime(pan,now)
      }else{
        to(voice.motor.frequency,pitch,.017)
        to(voice.pan.pan,pan,.024)
      }
      to(voice.filter.frequency,(620+proximity*3200+o.gas*520)*(view===1?.58:1))
      to(voice.amp.gain,proximity*presence*(.095+.062*o.gas+.055*pass))
      to(voice.rush.gain,.26*presence*pass,.026)
      voice.audible=true
    }
  }
}
