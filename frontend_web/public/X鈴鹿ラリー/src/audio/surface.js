import {clamp,random,delta} from '../sim/track.js'

// Sparse, independent left and right stone strikes. The tyre throws a
// stone against a liner, sometimes followed by a smaller ricochet. Bake
// at startup so the rate can follow wheel speed even at low frame rates.
export function gravel(rate,channel){
  const rng=random(9371+channel),length=Math.round(rate*4.3)
  const data=new Float32Array(length)
  function strike(start,level){
    // A short, inharmonic chip and a lower thump in the wheel well.
    const tone=(860+2650*rng())*2*Math.PI/rate
    const body=(192+265*rng())*2*Math.PI/rate
    const damp=Math.exp(-1/(rate*(.0008+.002*rng())))
    const ring=Math.exp(-1/(rate*(.0028+.006*rng())))
    let amp=level,tail=level,low=0
    for(let j=0;j<rate*.035;j++){
      const noise=rng()*2-1
      low+=.35*(noise-low)
      const grit=.32*Math.sin(tone*j)+.25*Math.sin(1.51*tone*j)+.56*noise
      data[(start+j)%length]+=amp*grit+tail*(.23*Math.sin(body*j)+.68*low)
      amp*=damp;tail*=ring
    }
  }
  for(let i=0;i<195;i++){
    const start=Math.floor(rng()*length),level=.072+.42*rng()**2
    strike(start,level)
    if(rng()<.59)strike(start+Math.round((.006+.025*rng())*rate),level*.54)
  }
  return data
}

export class Surface {
  constructor(ctx,output,noise){
    this.ctx=ctx
    const layer=(freq,q,type='lowpass',parent=output)=>{
      const f=ctx.createBiquadFilter(),g=ctx.createGain()
      f.type=type;f.frequency.value=freq;f.Q.value=q
      g.gain.value=0
      noise.connect(f);f.connect(g);g.connect(parent)
      return {f,level:g.gain}
    }
    this.wind=layer(300,-3)
    this.crowd=layer(690,1.12,'bandpass')
    this.road=layer(98,1.06,'bandpass')
    const pan=this.pan=ctx.createStereoPanner()
    pan.connect(output)
    this.grit=layer(1030,.69,'bandpass',pan)
    this.scrub=layer(485,2.1,'bandpass',pan)
    const stones=this.stones=ctx.createBufferSource(),ticks=ctx.createGain()
    const liner=this.liner=ctx.createBiquadFilter()
    liner.frequency.value=9600;liner.Q.value=-3
    this.stoneLevel=ticks.gain
    ticks.gain.value=0
    const rate=24000,left=gravel(rate,0)
    stones.buffer=ctx.createBuffer(2,left.length,rate)
    stones.buffer.copyToChannel(left,0)
    stones.buffer.copyToChannel(gravel(rate,1),1)
    stones.loop=true
    stones.connect(liner);liner.connect(ticks);ticks.connect(pan);stones.start()
  }
  mute(){
    const t=this.ctx.currentTime
    for(const layer of [this.wind,this.road,this.grit,this.scrub,this.crowd])layer.level.setTargetAtTime(0,t,.012)
    this.stoneLevel.setTargetAtTime(0,t,.012)
  }
  update(b,cabin,scale=1){
    const t=this.ctx.currentTime
    const to=(param,value,time=.038)=>param.setTargetAtTime(value,t,time)
    const speed=b.v/61
    const wheels=b.air>0?0:clamp(b.v/14,0,1)
    const drift=b.drift||0
    const slide=clamp(Math.abs(drift)*1.4+Math.abs(b.slide||0)*.65+b.brake*.41,0,1)
    const rough=b.off?1:b.curb?.58:0
    const ripple=.058*Math.sin(b.s*2.2)+.038*Math.sin(b.s*1.132)
    const impact=b.landing||0
    // Let gusts breathe at speed but settle promptly after a recovery or
    // a seek to the starting grid, even if the old wind was at full level.
    to(this.wind.level,(b.push>0?.83:.54)*speed**1.54*(cabin?.49:1)*(b.air>0?1.16:1),b.v<2?.022:.09)
    to(this.wind.f.frequency,(210+b.v*13)*(cabin?.73:1)*scale)
    to(this.road.level,wheels*(.18+.29*speed+.33*rough+ripple+.19*impact)*(cabin?1.23:1),.014)
    to(this.road.f.frequency,54+.93*b.v+rough*21)
    to(this.grit.level,wheels*(.059+.065*b.gas+.19*rough+.145*slide+.22*impact)*(cabin?.61:1),.014)
    to(this.grit.f.frequency,(850+speed*730+350*slide)*(cabin?.64:1)*scale)
    to(this.scrub.level,wheels*slide**1.43*(cabin?.21:.32),.018)
    to(this.scrub.f.frequency,(365+430*speed+110*slide)*(cabin?.79:1)*scale)
    to(this.stones.playbackRate,(.61+.64*speed)*scale,.045)
    to(this.liner.frequency,(cabin?2800:9600)*scale)
    to(this.stoneLevel,wheels*(.33+.35*speed+.44*rough+.49*slide+impact*.86)*(cabin?1.28:1),.012)
    to(this.pan.pan,clamp(-drift*.82+(b.curb?Math.sign(b.d)*.4:0),-.68,.68))
    const stands=clamp(1-Math.abs(delta(b.s,0))/335,0,1)
    to(this.crowd.level,(cabin?.024:.062)*stands)
    return stands
  }
}
