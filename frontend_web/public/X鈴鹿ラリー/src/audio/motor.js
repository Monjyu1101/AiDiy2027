// Four strokes, two firing pulses per revolution. Small differences in the
// collector paths keep a growl beneath the main second-order engine note.
// The same DSP also renders loop samples when AudioWorklet isn't available.
const tau=Math.PI*2
const spacing=[.269,.233,.262,.236]
const balance=[1,.63,.91,.68]
const collector=[1,.12,.64,.21]
const decay=(rate,time)=>Math.exp(-1/(rate*time))
const soft=x=>x/(1+Math.abs(x))

class Resonance {
  constructor(rate,hz,q){
    const w=tau*hz/rate,a=Math.sin(w)/(2*q)
    this.c=a/(1+a)
    this.p=2*Math.cos(w)/(1+a)
    this.q=(a-1)/(1+a)
    this.u=this.v=0
  }
  step(x){
    const y=this.c*x+this.u
    this.u=this.p*y+this.v
    this.v=this.q*y-this.c*x
    return y
  }
}
export class Motor {
  constructor(rate=48000,seed=23453){
    this.rate=rate
    this.seed=seed
    this.rpm=1750
    this.gas=0
    this.gear=1
    this.cylinder=0
    this.until=0
    this.pulse=this.rattle=this.intake=this.lurch=0
    this.slowNoise=this.flutter=this.ignition=0
    this.hiss=this.chuff=this.wake=0
    this.flutterLevel=this.hunt=this.surge=this.jitter=0
    this.blip=this.cut=this.pop=this.overrun=0
    this.collector=0
    this.exhaust=new Float32Array(Math.ceil(rate*.02))
    this.offset=0
    this.near=Math.round(rate*.00134)
    this.far=Math.round(rate*.00423)
    this.long=Math.round(rate*.00612)
    this.sub=new Resonance(rate,111,1.22)
    this.pipes=new Resonance(rate,153,.78)
    this.tank=new Resonance(rate,191,1.36)
    this.bark=new Resonance(rate,354,1.7)
    this.snarl=new Resonance(rate,760,2.11)
    this.airbox=new Resonance(rate,459,2.85)
    this.valve=new Resonance(rate,1200,2.57)
    this.hollow=new Resonance(rate,512,2.55)
    this.head=new Resonance(rate,745,2.9)
    this.grit=new Resonance(rate,1740,1.05)
    this.air=new Resonance(rate,3700,.64)
    this.click=new Resonance(rate,Math.min(rate*.4,5840),.76)
    this.fadePressure=decay(rate,.00038)
    this.fadeRattle=decay(rate,.000115)
    this.fadeIntake=decay(rate,.00132)
    this.fadeCollector=decay(rate,.0022)
    this.fadePop=decay(rate,.012)
    this.fadeChuff=decay(rate,.0015)
    this.fadeHiss=decay(rate,.088)
    this.drag=1-decay(rate,.019)
    this.relief=1-decay(rate,.012)
    this.wakeFollow=1-decay(rate,.00071)
    this.fadeBlip=decay(rate,.067)
    this.fadeShift=decay(rate,.023)
    this.pitchFollow=1-decay(rate,.013)
    this.loadFollow=1-decay(rate,.025)
    this.idleFollow=1-decay(rate,.0052)
    this.flutterFollow=1-decay(rate,.013)
    this.sparkFollow=1-decay(rate,.0042)
  }
  noise(){
    let x=this.seed
    x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x
    return x/2147483648
  }
  sync(gear,load=0){
    this.gear=gear
    this.gas=load
    this.ignition=1
    this.hiss=this.flutterLevel=0
    this.cut=this.blip=this.pop=this.lurch=this.overrun=0
  }
  process(buffer,rpm,load,brake,gear){
    if(this.gear!==gear){
      if(gear>this.gear){this.cut=.07;this.blip=0}
      else{this.blip=1;this.cut=0}
      this.gear=gear
      this.lurch=1
    }
    const {rate,exhaust}=this,n=exhaust.length
    const tick=1/rate
    const target=Math.max(850,Math.min(15200,rpm))
    // Fuel left in the hot manifold gives a short crackle on a hard lift.
    if(this.gas>.69&&load<.19&&this.rpm>4750&&this.overrun===0){
      this.overrun=.39;this.hiss=.44
    }
    for(let i=0;i<buffer.length;i++){
      const noise=this.noise()
      this.slowNoise+=this.idleFollow*(noise-this.slowNoise)
      this.flutter+=this.flutterFollow*(this.slowNoise-this.flutter)
      this.rpm+=(target-this.rpm)*this.pitchFollow
      this.gas+=(load-this.gas)*this.loadFollow
      const lift=this.blip
      this.blip*=this.fadeBlip
      const cut=this.cut>0
      if(cut){
        this.cut-=tick
        if(this.cut<=0)this.pop=.34+.23*this.gas
      }
      this.overrun=Math.max(0,this.overrun-tick)
      this.ignition+=(Number(!cut)-this.ignition)*this.sparkFollow
      const throttle=Math.min(1,this.gas+lift*.75)*(.28+.72*this.ignition)
      const revs=(this.rpm+lift*940)*(1+this.flutter*.75)
      const speed=revs/8300
      this.until-=revs/(120*rate)
      if(this.until<=0){
        const j=this.cylinder
        this.cylinder=(j+1)&3
        // Compensate the previous timing offset so the growl does not
        // pull the firing order away from the displayed engine speed.
        const uneven=this.noise()*.01
        this.until+=spacing[j]*(1+this.noise()*.043)+uneven-this.jitter
        this.jitter=uneven
        if(j===0)this.hunt=this.noise()
        const amp=balance[j]*(1+this.noise()*.45)*(.23+.63*this.ignition+throttle*.22)
        this.pulse+=amp
        this.rattle+=amp
        this.intake+=amp
        this.collector+=amp*collector[j]
        this.chuff+=amp*(.8+.65*this.noise())
        if(this.overrun>.015&&this.overrun<.32&&this.gas<.2&&this.noise()>.905)this.pop=.58+this.noise()*.23
        else if(brake>.38&&speed>.54&&this.noise()>.991)this.pop=.17+this.noise()*.055
      }
      this.pulse*=this.fadePressure
      this.rattle*=this.fadeRattle
      this.intake*=this.fadeIntake
      this.collector*=this.fadeCollector
      this.pop*=this.fadePop
      this.chuff*=this.fadeChuff
      this.flutterLevel+=this.relief*(this.hiss-this.flutterLevel)
      this.surge+=this.drag*(this.hunt-this.surge)
      this.hiss*=this.fadeHiss
      this.wake+=this.wakeFollow*(noise-this.wake)
      this.lurch*=this.fadeShift
      const k=this.offset
      const a=exhaust[k<this.near?k+n-this.near:k-this.near]
      const b=exhaust[k<this.far?k+n-this.far:k-this.far]
      const c=exhaust[k<this.long?k+n-this.long:k-this.long]
      const burst=this.pop*(1.17*noise+.34+1.85*this.wake)
      const pressure=this.pulse*(1+.72*noise+1.65*this.wake)+burst
      const pipe=pressure-.39*a+.31*b-.17*c
      exhaust[k]=pipe
      this.offset=k+1===n?0:k+1
      const air=noise*(.023+.47*this.chuff+.026*speed+this.flutterLevel)+this.slowNoise*.81
      const punch=this.sub.step(this.collector+this.lurch*.52+air*.7)*1.02+this.tank.step(.42*pipe+.65*this.collector+.42*air)*.88
      const bark=this.bark.step(pipe+.54*air)*.55+this.snarl.step(pipe+air*.58)*.66
      const growl=this.airbox.step(this.intake+air*.68)
      const edge=this.grit.step(this.rattle+air*.74+burst)*.91+this.air.step(.56*air+this.rattle)*.44
      const hiss=this.click.step(.38*air+.37*this.rattle)
      const rasp=this.pipes.step(this.wake*(.34+2.22*this.chuff+.36*throttle)+burst)
      const valve=this.valve.step(this.rattle+pressure*.7+this.chuff*noise*.58)+this.hollow.step(this.intake+.42*pressure+.38*air)
      const head=this.head.step(air*.3+this.intake+.62*pipe)
      // Let the head and valve train trade emphasis over each cycle.
      const raw=punch*(1.05+.38*this.surge)+rasp+growl*(.09+throttle*.27)+
        bark*(.5+.33*throttle)+edge*(.42+.21*speed+throttle*.36)+
        valve*(.17+.37*throttle+.33*this.surge)+head*(.17+throttle*.52-.34*this.surge)
      const level=.57+throttle*.37+speed*.1
      buffer[i]=(soft(raw*(1.5+.69*throttle))+.41*hiss)*.455*level
    }
  }
}
