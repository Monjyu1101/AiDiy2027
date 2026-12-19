import {random} from '../sim/track.js'

// Short one-shots. Pre-render mechanical sounds once and reuse their buffers.
export function mechanical(ctx){
  const rng=random(7106),rate=ctx.sampleRate
  const samples=(seconds,voice)=>{
    const wave=ctx.createBuffer(1,Math.ceil(seconds*rate),rate)
    const data=wave.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=voice(i/rate,rng()*2-1)
    return wave
  }
  const burst=(t,d)=>t<0?0:Math.exp(-t/d)
  const ring=(t,hz,d)=>Math.sin(t*2*Math.PI*hz)*burst(t,d)
  const metalRate=1-Math.exp(-18000/rate),dirtRate=1-Math.exp(-7600/rate)
  const axle=t=>t<0?0:Math.sin(2*Math.PI*(51*t+.92*(1-Math.exp(-91*t))))*burst(t,.076)
  const clack=samples(.23,(t,x)=>{
    const lock=t-.028
    return (.36*x+.42*Math.sin(t*4150))*burst(t,.009)+.52*ring(t,315,.016)+
      .31*x*burst(lock,.014)+.65*ring(lock,128,.035)+.23*ring(lock,729,.022)
  })
  let shell=0
  const hit=samples(.38,(t,x)=>{
    shell+=(x-shell)*metalRate
    const crunch=burst(t,.029)+.47*burst(t-.036,.014)+.22*burst(t-.083,.041)
    return (.8*shell+.28*x)*crunch+.68*ring(t,92,.06)+.31*ring(t,281,.043)+
      .36*ring(t-.036,153,.049)+.13*ring(t,1065,.039)
  })
  // Weight arrives at the two axles in succession. Keep the cabin thud
  // separate from the metallic contact cue and from the push air sweep.
  let dirt=0
  const landing=samples(.57,(t,x)=>{
    dirt+=(x-dirt)*dirtRate
    return .79*axle(t)+.5*axle(t-.046)+.29*ring(t,122,.048)+.14*ring(t-.09,163,.046)+
      dirt*(.94*burst(t,.045)+.53*burst(t-.047,.072))+.19*x*burst(t-.012,.074)
  })
  const boost=samples(.8,(t,x)=>x*burst(t,.19)*Math.min(1,t*30))
  let body=0,high=0
  const rub=samples(.34,(t,x)=>{
    body+=dirtRate*(x-body)
    high+=metalRate*(x-high)
    const rough=.42+.17*Math.sin(131*t)+.22*Math.sin(226*t)+.13*Math.sin(742*t)
    const envelope=Math.min(1,t*118)*burst(t,.087)
    return (high-body+.22*x)*rough*envelope+.12*ring(t-.014,452,.053)+.19*ring(t,198,.04)
  })
  return {clack,hit,landing,boost,rub}
}

export class Cues {
  constructor(ctx,destination){
    this.ctx=ctx
    this.output=destination
    this.sounds=mechanical(ctx)
    this.active=new Map()
    const delay=ctx.createDelay(.2),tail=ctx.createGain()
    delay.delayTime.value=.118;tail.gain.value=.092
    delay.connect(tail);tail.connect(destination)
    this.echo=delay;this.tail=tail
  }
  track(source,gain,pan=null){
    this.active.set(source,gain)
    source.onended=()=>{
      source.disconnect();gain.disconnect();pan?.disconnect()
      this.active.delete(source)
    }
  }
  stop(){
    const t=this.ctx.currentTime
    for(const [source,gain] of this.active){
      gain.gain.cancelAndHoldAtTime(t)
      gain.gain.linearRampToValueAtTime(0,t+.012)
      source.stop(t+.014)
    }
    this.active.clear()
    this.nextPass=0
    // Silence the old delay line until the final fade has passed through.
    const echo=this.tail.gain
    echo.cancelAndHoldAtTime(t)
    echo.linearRampToValueAtTime(0,t+.012)
    echo.setValueAtTime(0,t+.135)
    echo.linearRampToValueAtTime(.092,t+.155)
  }
  sample(which,level,rate=1,output=this.output,position=0){
    const c=this.ctx,player=c.createBufferSource(),gain=c.createGain()
    gain.gain.value=level;player.buffer=this.sounds[which]
    player.playbackRate.value=rate
    const pan=position?c.createStereoPanner():null
    if(pan){pan.pan.value=position;pan.connect(output)}
    this.track(player,gain,pan)
    player.connect(gain);gain.connect(pan||output);player.start()
  }
  contact(b,view,presence,pitch){
    const side=b.contactSide||0,force=Math.min(1,(b.contactSpeed??8)/10)
    const pan=side*(view===1?.73:view===-1?-.45:view===3?0:.45)
    const rate=pitch*(1.17-force*.39+.055*Math.sin(b.s*.22))
    this.sample('hit',(.11+.47*force)*presence,rate,this.output,pan)
    if(Math.abs(side)>.7){
      this.sample('rub',(.14+.28*Math.min(b.v/46,1))*presence,rate*.89,this.output,pan)
    }
  }
  note(frequency,duration,level,type='sine',delay=0,end=frequency){
    const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
    o.connect(g);g.connect(this.output);g.connect(this.echo)
    o.type=type
    o.frequency.setValueAtTime(frequency,t)
    if(end!==frequency)o.frequency.exponentialRampToValueAtTime(end,t+duration*.79)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(level,t+.004)
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    this.track(o,g)
    o.start(t);o.stop(t+duration+.02)
  }
  chime(f,level,delay=0){
    this.note(f,.37,level,'sine',delay)
    this.note(f*2.007,.155,level*.31,'sine',delay)
    this.note(f*.5,.26,level*.52,'triangle',delay)
  }
  click(){
    this.note(790,.062,.115,'triangle',0,536)
    this.note(262,.06,.17,'sine',0,137)
  }
  select(){
    const t=this.ctx.currentTime
    if(t<(this.nextSelect||0))return
    this.nextSelect=t+.052
    this.note(610,.057,.068,'triangle',0,474)
    this.note(1220,.038,.031,'sine',0,1034)
  }
  pass(streak){
    if(this.ctx.currentTime<(this.nextPass||0))return
    this.nextPass=this.ctx.currentTime+.49
    this.chime([440,554,659,830,880][Math.min(4,Math.max(0,streak-1))],.082)
  }
  ready(){this.chime(659,.11);this.chime(988,.15,.105)}
  push(){
    const t=this.ctx.currentTime,filter=this.ctx.createBiquadFilter()
    filter.type='bandpass';filter.Q.value=1.25;filter.connect(this.output)
    filter.frequency.setValueAtTime(280,t)
    filter.frequency.exponentialRampToValueAtTime(5200,t+.35)
    this.sample('boost',1.1,1,filter)
    this.note(126,.35,.22,'triangle',0,42)
    this.note(330,.29,.1,'sine',0,990)
  }
  start(n){
    if(n){
      this.note(622,.27,.19,'triangle')
      this.note(155,.18,.2,'sine',0,93)
    }else{
      this.note(933,.52,.23,'triangle')
      this.note(1398,.34,.091)
      this.note(186,.42,.23,'sine',0,46)
    }
  }
  gate(e){
    if(!e.hit){
      this.note(262,.245,.14,'triangle',0,113)
      this.note(140,.28,.128,'sine',0,74)
      return
    }
    const tones=[440,494,554,659,740,880,988,1109,1319]
    const f=tones[Math.min(e.streak-1,tones.length-1)]
    this.chime(f,.158)
    if(e.center)this.chime(f*1.5,.115,.081)
  }
  finish(){
    for(const [i,f] of [330,494,659,740,988].entries())this.chime(f,.215,i*.103)
    for(const f of [165,247,392,494])this.note(f,1.13,.085,'triangle',.415)
    this.note(119,.6,.28,'sine',.415,47)
  }
}
