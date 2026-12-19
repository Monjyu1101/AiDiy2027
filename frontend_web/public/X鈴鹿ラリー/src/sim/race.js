import {Comeback,PASS_WIDTH} from './comeback.js'
import {LENGTH,road,frame,ease,clamp,mix,random} from './track.js'

export const STEP=1/120
export const riders=['YOU','AOI','REN','NOA','HARU','KAI','RIN','SORA']
export const paint=['#ff263c','#00cbff','#ffb300','#c75bff','#43ef8c','#eeefff','#ff6332','#425dff']
export const numbers=[63,48,93,31,84,11,26,62]
export const gears=[0,16,25,34,44,53,64]
export function timeText(t){
  if(!(t>=0 && Number.isFinite(t)))return '—:——.———'
  const ms=Math.floor(t*1000)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
const empty={gas:0,brake:0,steer:0}
function vehicle(i){
  return {id:i,s:i*6.45,d:i?(i%2?2.8:-2.8):0,v:0,side:0,lean:0,turn:0,gear:1,rpm:1800,
    gas:0,brake:0,shift:0,off:false,curb:false,slip:0,hit:0,contactSpeed:0,contactSide:0,finished:0,retired:false,roll:0,
    force:0,mistake:0,bias:0,target:0,pace:0,reaction:0,attack:0,style:0,seed:0,
    brace:0,drift:0,slide:0,air:0,vertical:0,pitch:0,flight:0,
    landing:0,travel:0,spring:0,apex:0,takeoff:0,jumpAge:20,jump:0,recordJump:0,jumps:0}
}
function engine(b,dt,accel=1,gain=0,slip=b.slip) {
  b.shift=Math.max(0,b.shift-dt)
  if(!b.shift && b.v>gears[b.gear]*.961 && b.gear<6){
    b.gear++;b.shift=.09
  }else if(!b.shift && b.gear>1 && b.v<gears[b.gear-1]*.8){
    b.gear--;b.shift=.08
  }
  b.rpm=ease(b.rpm,clamp(b.v/gears[b.gear]*8100,1350+2350*b.gas+Math.min(1,b.air)*b.gas*2500,8200),28,dt)
  // Shift the top end of the power curve under throttle. The speedometer,
  // tyre motion and collision solver continue to use the actual speed.
  const loadSpeed=b.v/(1+gain*b.gas)
  const drag=.43+loadSpeed*loadSpeed*.00115
  const drive=(b.shift?.18:1)*b.gas*(10.75-Math.max(0,loadSpeed-18)*.112)*accel
  const brake=b.brake*12.85+(b.gas<.1?1.2:0)
  // A tow reduces aerodynamic drag, with little effect off the line.
  const tow=Math.min(2.3,b.v*b.v*.00034)*slip
  const ceiling=(61+2*slip)*(1+gain)
  b.v=clamp(b.v+dt*((b.air>0?0:drive+tow-brake-road(b.s).grade*9.81)-drag),0,Math.max(ceiling,b.v-dt*2))
  b.roll+=dt*b.v/.354
  b.hit=Math.max(0,b.hit-dt)
}
function advance(b,dt){
  const p=road(b.s)
  b.brace=ease(b.brace,b.brake,b.brake>b.brace?7:4.4,dt)
  const prev=b.s
  b.s+=Math.sqrt(Math.max(0,b.v*b.v-b.side*b.side))*dt/clamp(1-p.k*b.d,.84,1.22)
  suspension(b,prev,dt)
}

// Vertical motion is integrated in world coordinates. A falling surface can
// lose contact but can never pull the car down faster than gravity.
function suspension(b,prev,dt){
  const a=frame(prev),p=frame(b.s),speed=(b.s-prev)/dt
  const ground=p.y+p.bank*b.d,old=a.y+a.bank*b.d
  const rise=(ground-old)/dt
  const lift=speed*(a.grade-p.grade)/dt
  const up=b.air>0?b.vertical:rise+lift*dt*.5
  const gap=old+b.air+dt*(up-4.905*dt)-ground
  b.jumpAge+=dt
  b.landing=Math.max(0,b.landing-dt*2.6)
  const slope=Math.atan(p.grade)
  if(gap>0&&(b.air>0||lift>10.5)){
    if(b.air===0){b.apex=0;b.takeoff=prev;b.pitch=Math.atan(a.grade)}
    b.apex=Math.max(b.apex,gap)
    b.air=gap
    b.vertical=up-9.81*dt
    b.flight+=dt
    b.pitch=ease(b.pitch,Math.atan2(b.vertical,Math.max(speed,1))-.028,4.5,dt)
  }else{
    if(b.flight>.14){
      const impact=clamp((rise-up)/11,.08,1)
      b.spring=-2.7*impact
      b.landing=impact
      const length=b.s-b.takeoff
      // Do not score a shallow skim over a ripple as a full jump.
      if(length>5&&b.flight>.34&&b.apex>.16){
        b.jump=length;b.jumpAge=0;b.jumps++;b.recordJump=Math.max(length,b.recordJump)
      }
    }
    b.air=b.flight=0
    b.vertical=rise
    b.pitch=ease(b.pitch,slope,24,dt)
  }
  const ripple=(.008*Math.sin(b.s*1.8)+.006*Math.sin(b.s*3.35+b.d))*(b.curb||b.off?3:1)
  const rest=b.air>0?.065:ripple
  b.spring+=((rest-b.travel)*330-b.spring*16)*dt
  b.travel=clamp(b.travel+b.spring*dt,-.105,.08)
  const slip=clamp(p.k*b.v*b.v/13,-1,1)
  const yaw=slip*(.083+.074*b.gas+.095*b.brake)+b.side*.022+b.turn*.05+.35*b.slide
  // During a jump the tyre forces cannot rotate the car to follow the road.
  if(!b.air)b.drift=ease(b.drift,clamp(yaw,-.52,.52)*clamp(b.v/7,0,1),6.6,dt)
}
function playerStep(race,inputs,dt){
  const {me:b,comeback}=race
  const r=road(b.s), turn=clamp(inputs.steer,-1,1), brake=clamp(inputs.brake,0,1)
  const hand=!!inputs.handbrake
  const safe=road(b.s+Math.max(2,b.v*.125)).safe
  comeback.update(race,safe,dt)
  const gain=brake||hand?0:comeback.gain
  b.slip=ease(b.slip,comeback.drafting&&b.v>23?1:0,comeback.drafting?2:4,dt)
  b.turn=ease(b.turn,turn,turn?9:11,dt)
  b.limit=safe*(1+gain)
  const auto=clamp((b.v-b.limit*.956+1)*.66,0,1)
  // A short pull locks the rear wheels. The grip comes back progressively
  // as the lever is released, so opposite lock helps straighten the exit.
  b.slide=ease(b.slide,hand&&!b.air?b.turn*clamp((b.v-5)/12,0,1):0,hand?11:3.75,dt)
  b.brake=Math.max(brake,auto,hand?1:0)
  b.gas=clamp(inputs.gas,0,1)*(1-b.brake)
  engine(b,dt,1,gain,b.slip*comeback.towScale)
  const v=b.v
  const speedFactor=clamp(v/13,0,1)
  // Front grip supplies some centripetal force. Steering adds lateral load
  // and lets you choose entry, apex and exit. Excess speed pushes you out.
  const demand=r.k*v*v
  const assist=.64
  const friction=(b.off?7:16.2)-b.brake*2.4-Math.abs(b.slide)*2.75
  const leanForce=clamp(assist*demand+b.turn*(14.9-Math.min(4.6,Math.abs(demand)*.22)),-friction,friction)
  const residual=clamp((b.air>0?0:leanForce)-demand,-32,32)
  b.v=Math.max(0,b.v-Math.max(Math.abs(residual)-16,0)*dt*.57)
  const drag=b.air>0?.07:2.42*(1-.67*Math.abs(b.slide))
  b.side=clamp(b.side+(residual*speedFactor-b.side*drag)*dt,-v*.35,v*.35)
  b.d+=dt*b.side
  const bank=Math.atan2(leanForce,156)
  b.lean=ease(b.lean,clamp(bank*speedFactor,-1.04,1.04),8.4,dt)
  b.force=ease(b.force,(b.gas-b.brake)*.032,8,dt)
  b.curb=Math.abs(b.d)>r.width-1.03 && Math.abs(b.d)<r.width-.13
  b.off=Math.abs(b.d)>=r.width-.13
  if(b.off){
    b.v=Math.max(0,b.v-dt*(7.4+Math.max(0,b.v-9)*1.58))
    b.side-=Math.sign(b.d)*dt*13*speedFactor
    b.mistake+=dt
  }
  if(Math.abs(b.d)>r.width+1.64){
    if(!b.hit){
      b.contactSpeed=Math.abs(b.side)
      b.contactSide=Math.sign(b.d)
    }
    b.d=Math.sign(b.d)*(r.width+1.62)
    b.side=-Math.sign(b.d)*Math.min(v*.1,4.2)
    if(!b.hit){b.v*=.7;b.hit=.47}
  }
  advance(b,dt)
}
function botStep(b,others,dt,clock){
  const player=others[0],gapToPlayer=player.s-b.s
  const pulse=Math.sin(b.s*.0067+b.seed)+.45*Math.sin(b.s*.0171-b.seed)
  // Keep the first few grid rows staggered until the pack is up to speed.
  const launch=clamp((7-clock)/4,0,1)
  const catchup=clamp(Math.sign(gapToPlayer)*Math.max(0,Math.abs(gapToPlayer)-28)/1900,-.034,.022)
  const pace=.91+b.pace+pulse*.019+catchup
  const target=road(b.s+b.v*(.16+b.style*.048)).safe*pace
  const p=road(b.s)
  let line=p.line*(.6+b.style*.12)+b.bias*.73+Math.sin(b.s*.009+b.seed)*.94
  let blocking=0,tow=0,closest=41,leader=null,spaceLeft=6,spaceRight=6,force=0
  // Scan the pack in track coordinates and keep space for cars alongside.
  for(const o of others){
    if(o===b||o.finished)continue
    const gap=o.s-b.s
    if(gap< -5||gap>38)continue
    const dx=o.d-b.d
    if(gap>2&&gap<25&&Math.abs(dx)<1.65&&b.v>22)tow=1
    if(gap>=0&&gap<closest&&Math.abs(dx)<2.25){closest=gap;leader=o}
    if(gap<6){
      if(dx<0)spaceLeft=Math.min(spaceLeft,-dx)
      else spaceRight=Math.min(spaceRight,dx)
    }
    if(gap>-6.2&&gap<9&&Math.abs(dx)<3.65){
      const sign=Math.sign(dx)||Math.sign(o.id-b.id)
      const future=dx+(o.side-b.side)*.23
      const projected=gap+(o.v-b.v)*.26
      const weight=clamp((8-Math.abs(projected))*.4,0,1)
      const clearance=o.id===0?3.02:2.67
      const pressure=clamp(clearance-sign*future,0,clearance)
      force-=sign*weight*pressure*(o.id===0?5.8:3.3)
      if(gap>2.4&&Math.abs(future)<2.16&&b.v>o.v-.12)blocking=Math.max(blocking,weight*.64)
    }
  }
  if(leader&&closest<26){
    const dx=b.d-leader.d
    const closing=b.v-leader.v
    const passDist=clamp(12+closing*1.1+3*b.style,9,25)
    if(closest<passDist){
      if(!b.attack){
        let prefer=Math.abs(dx)>.63?Math.sign(dx):Math.abs(leader.d)>2?-Math.sign(leader.d):Math.sign(road(b.s+45).line-leader.d)||1
        if((prefer<0?spaceLeft:spaceRight)<1.9||Math.abs(leader.d+prefer*2)>5.8)prefer*=-1
        b.attack=prefer
      }
      const side=clamp(leader.d+2.96*b.attack,-4.8,4.8)
      line=mix(line,side,clamp((passDist-closest)*.18,0,1))
      if(closest<6.1&&Math.abs(dx)<2.15&&closing>-.25)blocking=clamp((6.1-closest)/3+.12,0,1)
    }else{
      b.attack=0
      if(b.v>37&&Math.abs(p.k)<.004)line=mix(line,leader.d,.51)
    }
  }else b.attack=0
  if(spaceLeft<1.5)line=Math.max(line,b.d+1.5-spaceLeft)
  if(spaceRight<1.5)line=Math.min(line,b.d-1.5+spaceRight)
  line=mix(line,b.id%2?2.8:-2.8,launch)
  b.target=ease(b.target,clamp(line,-4.65,4.65),9,dt)
  b.slip=ease(b.slip,tow,3,dt)
  b.gas=clock<b.reaction?0:clamp((target-b.v)*.67,0,1)*(1-blocking)
  b.brake=Math.max(blocking,clamp((b.v-target+.22)*.65,0,1))
  const power=.993+b.style*.021+catchup*.54-pulse*.01
  engine(b,dt,mix(power,1.008+b.style*.011,launch))
  b.side=b.air>0?clamp(b.side-p.k*b.v*b.v*dt,-4.4,4.4):ease(b.side,clamp((b.target-b.d)*2.18+force,-5.3,5.3)*clamp(b.v/18,0,1),force?10:6,dt)
  b.d=clamp(b.d+dt*b.side,-5.05,5.05)
  b.lean=ease(b.lean,clamp(Math.atan(p.k*b.v*b.v/158)+b.side*.008,-1.04,1.04),7,dt)
  advance(b,dt)
}

// All eight cars use the same line-crossing rule, including a photo
// finish in which several axles cross during the same physics tick.
function cross(car,prev,time,dt){
  if(!car.finished&&car.s>=LENGTH){
    car.finished=time-dt*clamp((car.s-LENGTH)/(car.s-prev||1),0,1)
  }
}
export class Race {
  constructor(seed=416){
    const rand=random(seed)
    this.all=Array.from({length:numbers.length},(_,i)=>{
      const o=vehicle(i)
      o.pace=rand()*.055-.032
      o.bias=rand()*3-1.5
      o.style=rand()*2-1
      o.seed=rand()*6.28
      o.reaction=.07+rand()*.18
      o.target=o.d
      return o
    })
    this.me=this.all[0]
    this.comeback=new Comeback(this.all.length)
    // Keep finishers in the classification, but take them out of the
    // scene and sound field after they have coasted beyond the finish.
    this.field={me:this.me,all:this.all.slice()}
    this.elapsed=0
    this.topSpeed=0
    this.passes=0
    this.contacts=0
    this.lastContact=-2
    this.streak=0
    this.ahead=this.all.map(()=>true)
  }
  get done(){return !!this.me.finished}
  get displayTime(){return this.me.finished||this.elapsed}
  get rank(){
    const b=this.me
    let rank=1
    for(const o of this.all){
      if(o===b)continue
      if(o.finished?!b.finished||o.finished<b.finished:!b.finished&&o.s>b.s)rank++
    }
    return rank
  }
  step(inputs=empty,dt=STEP){
    if(this.done)return
    const b=this.me,prev=b.s
    this.elapsed+=dt
    playerStep(this,inputs,dt)
    this.topSpeed=Math.max(this.topSpeed,b.v)
    cross(b,prev,this.elapsed,dt)
    for(let i=1;i<this.all.length;i++){
      const o=this.all[i],before=o.s
      if(o.finished){
        if(o.retired)continue
        o.gas=0
        o.v=Math.max(18,o.v-2.6*dt)
        o.rpm=Math.max(1350,o.v/gears[o.gear]*8100)
        advance(o,dt)
        if(o.s>LENGTH+240){
          o.retired=true
          this.field.all=this.field.all.filter(car=>car!==o)
        }
        continue
      }
      botStep(o,this.all,dt,this.elapsed)
      cross(o,before,this.elapsed,dt)
    }
    for(let i=0;i<this.all.length;i++){
      const a=this.all[i]
      for(let j=i+1;j<this.all.length;j++){
        const o=this.all[j],ds=o.s-a.s,dx=o.d-a.d
        if(a.finished||o.finished||Math.abs(ds)>4.22||Math.abs(dx)>PASS_WIDTH||Math.abs(a.air-o.air)>1.45)continue
        // A direct rear-end contact compresses the gap along the road.
        // Side-by-side contacts instead separate the two fenders.
        if(Math.abs(ds)>3.1 && Math.abs(dx)<1.75){
          const front=ds>0?o:a,tail=ds>0?a:o
          const closing=tail.v-front.v
          if(closing>.04){
            if(!i&&!a.hit&&closing>2.2){
              a.contactSpeed=closing
              a.contactSide=dx*.32
              if(this.elapsed-this.lastContact>.9){this.contacts++;this.lastContact=this.elapsed}
            }
            tail.v=Math.max(0,front.v+closing*.12-.6)
            front.v+=Math.min(2.1,closing*.24)
            if(closing>2.2)a.hit=o.hit=.34
          }
          tail.s=Math.max(tail===b?prev:0,Math.min(tail.s,front.s-4.22))
          continue
        }
        const dir=dx>=0?1:-1, push=(2.01-Math.abs(dx))*.54
        a.d-=dir*push;o.d+=dir*push
        if(!a.hit&&!o.hit && (i||this.elapsed-this.lastContact>.9)){
          if(i===0){
            // Use closing speed before the collision response for the sound.
            a.contactSpeed=Math.max(0,(a.side-o.side)*dir)
            a.contactSide=dir
            this.contacts++
            this.lastContact=this.elapsed
          }
          a.side-=dir*1.1;o.side+=dir*1.1
          const back=ds>0?a:o
          back.v*=.958
          a.hit=o.hit=.52
        }
      }
    }
    // A pass only sounds once the cars have cleared one another.
    const clean=!b.off&&this.elapsed-this.lastContact>1.25
    if(!clean)this.streak=0
    for(let i=1;i<this.all.length;i++){
      const gap=this.all[i].s-b.s
      if(gap< -2.6&&this.ahead[i]){
        this.ahead[i]=false
        this.passes++
        if(clean)this.streak++
      }else if(gap>2.6)this.ahead[i]=true
    }
  }
  recover(){
    if(this.done)return
    const b=this.me
    b.v=Math.min(b.v,12)
    b.d=b.turn=b.lean=b.side=b.brace=b.force=b.hit=0
    b.contactSpeed=b.contactSide=0
    b.gas=b.brake=b.shift=0
    b.gear=1
    b.rpm=Math.max(1350,b.v/gears[1]*8100)
    b.displayRpm=b.rpm
    b.off=b.curb=false
    b.slip=b.air=b.vertical=b.flight=b.apex=b.drift=b.slide=b.spring=b.travel=b.landing=0
    b.pitch=Math.atan(road(b.s).grade)
    b.jumpAge=20
    this.streak=0
  }
}
