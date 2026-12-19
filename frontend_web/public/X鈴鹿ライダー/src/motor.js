// Four combustion events over two crank rotations, with unequal firing gaps.
// The same DSP also renders loop samples when AudioWorklet isn't available.
const tau=Math.PI*2
const spacing=[.279,.224,.287,.210]
const balance=[1,.66,.96,.74]
const collector=[1,.1,.49,.18]
const decay=(rate,time)=>Math.exp(-1/(rate*time))
const soft=x=>x/(1+Math.abs(x))

class Resonance {
  constructor(rate,hz,q){
    // Keep the high resonances below Nyquist even on a narrow-band output.
    const w=tau*Math.min(hz/rate,.45),a=Math.sin(w)/(2*q)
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
    this.phase=this.timing=0
    this.pulse=this.rattle=this.intake=this.lurch=0
    this.slowNoise=this.flutter=this.ignition=0
    this.blip=this.cut=this.pop=this.overrun=0
    this.collector=0
    this.exhaust=new Float32Array(Math.ceil(rate*.02))
    this.offset=0
    this.near=Math.round(rate*.00134)
    this.far=Math.round(rate*.00423)
    this.long=Math.round(rate*.00612)
    this.sub=new Resonance(rate,100,1.28)
    this.tank=new Resonance(rate,203,1.25)
    this.bark=new Resonance(rate,342,.92)
    this.snarl=new Resonance(rate,744,1.18)
    this.grit=new Resonance(rate,1740,1.05)
    this.air=new Resonance(rate,3700,.64)
    this.click=new Resonance(rate,6240,.76)
    this.fadePressure=decay(rate,.00047)
    this.fadeRattle=decay(rate,.000115)
    this.fadeIntake=decay(rate,.00132)
    this.fadeCollector=decay(rate,.0022)
    this.fadePop=decay(rate,.017)
    this.fadeBlip=decay(rate,.067)
    this.fadeShift=decay(rate,.023)
    this.pitchFollow=1-decay(rate,.013)
    this.loadFollow=1-decay(rate,.025)
    this.noiseFollow=1-decay(rate,.0052)
    this.flutterFollow=1-decay(rate,.013)
    this.ignitionFollow=1-decay(rate,.0042)
    this.noiseLevel=Math.sqrt(rate/48000)
  }
  noise(){
    let x=this.seed
    x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x
    return x/2147483648
  }
  // Enabling sound in gear or resuming a race is not a gear change.
  sync(rpm,load,gear){
    this.rpm=rpm
    this.gas=load
    this.gear=gear
    this.cut=this.blip=this.lurch=this.pop=this.overrun=0
    this.ignition=1
  }
  process(buffer,rpm,load,brake,gear){
    if(this.gear!==gear){
      if(gear>this.gear){this.cut=.065;this.blip=0}
      else{this.blip=1;this.cut=0}
      this.gear=gear
      this.lurch=1
    }
    const {rate,exhaust}=this,n=exhaust.length
    const tick=1/rate
    const target=Math.max(850,Math.min(15200,rpm))
    for(let i=0;i<buffer.length;i++){
      const noise=this.noise()*this.noiseLevel
      this.slowNoise+=this.noiseFollow*(noise-this.slowNoise)
      this.flutter+=this.flutterFollow*(this.slowNoise-this.flutter)
      this.rpm+=(target-this.rpm)*this.pitchFollow
      this.gas+=(load-this.gas)*this.loadFollow
      const lift=this.blip
      this.blip*=this.fadeBlip
      const cut=this.cut>0
      if(cut){
        this.cut-=tick
        if(this.cut<=0){this.pop=.48;this.overrun=.18}
      }
      this.ignition+=(Number(!cut)-this.ignition)*this.ignitionFollow
      const throttle=Math.min(1,this.gas+lift*.75)*(.28+.72*this.ignition)
      const revs=(this.rpm+lift*1020)*(1+this.flutter*.58)
      const speed=revs/14500
      const advance=revs/(120*rate)
      this.phase+=advance
      if(this.phase>=1)this.phase--
      this.until-=advance
      if(this.overrun>0)this.overrun-=tick
      if(this.until<=0){
        const j=this.cylinder
        this.cylinder=(j+1)&3
        // Jitter relative to the crank. Correct the previous offset so
        // the pitch stays centred on the actual RPM at steady speed.
        const timing=this.noise()*(.006+.016*(1-speed))
        this.until+=spacing[j]+timing-this.timing
        this.timing=timing
        const amp=balance[j]*(1+this.noise()*.19)*(.42+.51*this.ignition+throttle*.22)
        this.pulse+=amp
        this.rattle+=amp
        this.intake+=amp
        this.collector+=amp*collector[j]
        if(!cut&&speed>.54&&load<.2&&this.overrun<=0&&
          (this.gas>.55||brake>.45&&this.noise()>.989)){
          this.pop=.21+this.noise()*.055
          this.overrun=.2
        }
      }
      this.pulse*=this.fadePressure
      this.rattle*=this.fadeRattle
      this.intake*=this.fadeIntake
      this.collector*=this.fadeCollector
      this.pop*=this.fadePop
      this.lurch*=this.fadeShift
      const k=this.offset
      const a=exhaust[k<this.near?k+n-this.near:k-this.near]
      const b=exhaust[k<this.far?k+n-this.far:k-this.far]
      const c=exhaust[k<this.long?k+n-this.long:k-this.long]
      const burst=this.pop*(1.48*noise+.22)
      const pressure=this.pulse*(1+.22*noise)+burst
      const pipe=pressure-.27*a+.23*b-.16*c
      exhaust[k]=pipe
      this.offset=k+1===n?0:k+1
      const air=noise*(.024+.23*this.intake+.035*speed)+this.slowNoise*.96
      const punch=this.sub.step(this.collector+this.lurch*.52+air*.7)*1.23+this.tank.step(.4*pipe+.7*this.collector+.42*air)*.93
      const bark=this.bark.step(pipe+.54*air)*.43+this.snarl.step(pipe+air*.58)*.76
      const edge=this.grit.step(this.rattle+air*.74+burst)*1.14+this.air.step(.56*air+this.rattle)*.55
      const hiss=this.click.step(.38*air+.37*this.rattle)
      const phase=tau*this.phase
      const intake=Math.sin(phase*4)*(.033+.055*throttle)+Math.sin(phase*8+.5)*.023
      const raw=punch*.81+bark*(.65+.46*throttle)+edge*(.63+.355*speed+throttle*.49)
        +speed*intake*this.ignition
      const level=.57+throttle*.37+speed*.1
      buffer[i]=(soft(raw*(1.5+.69*throttle))+.35*hiss)*.48*level
    }
  }
}
