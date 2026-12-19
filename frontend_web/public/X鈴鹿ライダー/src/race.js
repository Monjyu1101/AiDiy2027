import {Comeback,PASS_WIDTH} from './comeback.js'
import {LENGTH,road,ease,clamp,mix,random} from './track.js'

export const STEP=1/120
export const riders=['YOU','AOI','REN','NOA','HARU','KAI','RIN','SORA']
export const paint=['#ff263c','#00cbff','#ffb300','#c75bff','#43ef8c','#eeefff','#ff6332','#425dff']
export const numbers=[63,48,93,31,84,11,26,62]
export const COUNT=8
export const gears=[0,30,43,54,64,74,89]
export function timeText(t){
  if(!(t>=0 && Number.isFinite(t)))return '—:——.———'
  const ms=Math.floor(t*1000)
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
const empty={gas:0,brake:0,steer:0}
function vehicle(i){
  return {id:i,s:i*3.62,d:[0,3,-3][i%3],v:0,side:0,lean:0,turn:0,gear:1,rpm:1800,
    gas:0,brake:0,shift:0,off:false,curb:false,slip:0,hit:0,lap:1,finished:0,roll:0,
    sector:0,force:0,mistake:0,bias:0,target:0,pace:0,reaction:0,attack:0,style:0,seed:0,
    brace:0}
}
function engine(b,dt,accel=1,gain=0,slip=b.slip) {
  b.shift=Math.max(0,b.shift-dt)
  if(!b.shift && b.v>gears[b.gear]*.961 && b.gear<6){
    b.gear++;b.shift=.09
  }else if(!b.shift && b.gear>1 && b.v<gears[b.gear-1]*.8){
    b.gear--;b.shift=.08
  }
  b.rpm=ease(b.rpm,clamp(b.v/gears[b.gear]*14700,1750+4200*b.gas,14900),28,dt)
  // Shift the top end of the power curve under throttle. The speedometer,
  // tyre motion and collision solver continue to use the actual speed.
  const loadSpeed=b.v/(1+gain*b.gas)
  const drag=.34+loadSpeed*loadSpeed*.00061
  const drive=(b.shift?.18:1)*b.gas*(11.85-Math.max(0,loadSpeed-23)*.103)*accel
  const brake=b.brake*16.5+(b.gas<.1?1.2:0)
  // A tow reduces aerodynamic drag, with little effect off the line.
  const tow=Math.min(2.3,b.v*b.v*.00034)*slip
  const ceiling=(89+3*slip)*(1+gain)
  b.v=clamp(b.v+dt*(drive+tow-drag-brake-road(b.s).grade*6.5),0,Math.max(ceiling,b.v-dt*2))
  b.roll+=dt*b.v/.316
  b.hit=Math.max(0,b.hit-dt)
}
function advance(b,dt){
  const p=road(b.s)
  b.brace=ease(b.brace,b.brake,b.brake>b.brace?7:4.4,dt)
  b.s+=Math.sqrt(Math.max(0,b.v*b.v-b.side*b.side))*dt/clamp(1-p.k*b.d,.84,1.22)
}
function playerStep(race,inputs,dt){
  const {me:b,comeback}=race
  const r=road(b.s), turn=clamp(inputs.steer,-1,1), brake=clamp(inputs.brake,0,1)
  const safe=road(b.s+Math.max(2,b.v*.125)).safe
  comeback.update(race,safe,dt)
  const gain=brake?0:comeback.gain
  b.slip=ease(b.slip,comeback.drafting&&b.v>23?1:0,comeback.drafting?2:4,dt)
  b.turn=ease(b.turn,turn,turn?9:11,dt)
  b.limit=safe*(1+gain)
  const auto=clamp((b.v-b.limit*.956+1)*.66,0,1)
  b.brake=Math.max(brake,auto)
  b.gas=clamp(inputs.gas,0,1)*(1-b.brake)
  engine(b,dt,1,gain,b.slip*comeback.towScale)
  const v=b.v
  const speedFactor=clamp(v/13,0,1)
  // Rider balances a share of the centripetal demand. Steering adds lean
  // and lets you choose entry, apex and exit. Excess speed pushes you out.
  const demand=r.k*v*v
  const assist=.57
  const friction=(b.off?9:22.5)-b.brake*2.4
  const leanForce=clamp(assist*demand+b.turn*(17.7-Math.min(5.5,Math.abs(demand)*.22)),-friction,friction)
  const residual=clamp(leanForce-demand-b.d*.17*(1-Math.abs(b.turn)),-36,36)
  b.v=Math.max(0,b.v-Math.max(Math.abs(residual)-16,0)*dt*.57)
  const drag=2.8
  b.side=clamp(b.side+(residual*speedFactor-b.side*drag)*dt,-v*.35,v*.35)
  b.d+=dt*b.side
  const bank=Math.atan2(leanForce,11.5)
  b.lean=ease(b.lean,clamp(bank*speedFactor,-1.04,1.04),8.4,dt)
  b.force=ease(b.force,(b.gas-b.brake)*.032,8,dt)
  b.curb=Math.abs(b.d)>r.width-.23 && Math.abs(b.d)<r.width+1.18
  b.off=Math.abs(b.d)>=r.width+1.18
  if(b.off){
    b.v=Math.max(0,b.v-dt*(7.4+Math.max(0,b.v-9)*1.58))
    b.side-=Math.sign(b.d)*dt*13*speedFactor
    b.mistake+=dt
  }
  if(Math.abs(b.d)>r.width+4.5){
    b.d=Math.sign(b.d)*(r.width+4.46)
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
  const pace=.933+b.pace+pulse*.019+catchup
  const target=road(b.s+b.v*(.16+b.style*.048)).safe*pace
  const p=road(b.s)
  let line=p.line*(.6+b.style*.12)+b.bias*.73+Math.sin(b.s*.009+b.seed)*.94
  let blocking=0,tow=0,closest=41,leader=null,spaceLeft=6,spaceRight=6,force=0
  // Scan the pack in track coordinates and keep space for bikes alongside.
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
    if(gap>-4.2&&gap<8&&Math.abs(dx)<3.2){
      const sign=Math.sign(dx)||Math.sign(o.id-b.id)
      const future=dx+(o.side-b.side)*.23
      const projected=gap+(o.v-b.v)*.26
      const weight=clamp((6-Math.abs(projected))*.4,0,1)
      const clearance=o.id===0?2.45:1.96
      const pressure=clamp(clearance-sign*future,0,clearance)
      force-=sign*weight*pressure*(o.id===0?5.8:3.3)
      if(gap>1.65&&Math.abs(future)<1.48&&b.v>o.v-.12)blocking=Math.max(blocking,weight*.64)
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
      const side=clamp(leader.d+2.36*b.attack,-5.7,5.7)
      line=mix(line,side,clamp((passDist-closest)*.18,0,1))
      if(closest<4.7&&Math.abs(dx)<1.17&&closing>-.25)blocking=clamp((4.7-closest)/3+.12,0,1)
    }else{
      b.attack=0
      if(b.v>37&&Math.abs(p.k)<.004)line=mix(line,leader.d,.51)
    }
  }else b.attack=0
  if(spaceLeft<1.5)line=Math.max(line,b.d+1.5-spaceLeft)
  if(spaceRight<1.5)line=Math.min(line,b.d-1.5+spaceRight)
  line=mix(line,[0,3,-3][b.id%3],launch)
  b.target=ease(b.target,clamp(line,-5.7,5.7),9,dt)
  b.slip=ease(b.slip,tow,3,dt)
  b.gas=clock<b.reaction?0:clamp((target-b.v)*.67,0,1)*(1-blocking)
  b.brake=Math.max(blocking,clamp((b.v-target+.22)*.65,0,1))
  const power=.975+b.style*.021+catchup*.54-pulse*.01
  engine(b,dt,mix(power,.99+b.style*.011,launch))
  b.side=ease(b.side,clamp((b.target-b.d)*2.18+force,-5.3,5.3)*clamp(b.v/18,0,1),force?10:6,dt)
  b.d=clamp(b.d+dt*b.side,-6.1,6.1)
  b.lean=ease(b.lean,clamp(Math.atan(p.k*b.v*b.v/10.4)+b.side*.05,-1.04,1.04),7,dt)
  advance(b,dt)
}

export class Race {
  constructor(seed=416){
    const rand=random(seed)
    this.all=Array.from({length:COUNT},(_,i)=>{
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
    this.elapsed=0
    this.topSpeed=0
    this.contacts=0
    this.done=false
  }
  get standings(){
    return this.all.slice().sort((a,b)=>a.finished&&b.finished?a.finished-b.finished:a.finished?-1:b.finished?1:b.s-a.s)
  }
  get rank(){return 1+this.standings.indexOf(this.me)}
  get displayTime(){return this.me.finished||this.elapsed}
  step(inputs=empty){
    if(this.done)return
    const dt=STEP
    this.elapsed+=dt
    for(const b of this.all){
      const before=b.s
      if(b.finished){
        // Already across the line. Coast away and keep the actual finish time.
        b.brake=0;b.gas=0;b.v*=1-.17*dt
        b.roll+=dt*b.v/.316
        advance(b,dt)
        continue
      }
      if(!b.id)playerStep(this,inputs,dt)
      else botStep(b,this.all,dt,this.elapsed)
      if(b.s>=LENGTH){
        const fraction=clamp((LENGTH-before)/(b.s-before||1),0,1)
        b.finished=this.elapsed-dt*(1-fraction)
      }
    }
    this.topSpeed=Math.max(this.topSpeed,this.me.v)
    this.done=!!this.me.finished
    for(let i=0;i<this.all.length;i++){
      const a=this.all[i]
      for(let j=i+1;j<this.all.length;j++){
        const o=this.all[j],ds=o.s-a.s,dx=o.d-a.d
        if(a.finished||o.finished||Math.abs(ds)>1.96||Math.abs(dx)>PASS_WIDTH)continue
        const dir=dx>=0?1:-1, push=(.94-Math.abs(dx))*.54
        a.d-=dir*push;o.d+=dir*push
        if(!a.hit){
          if(!i)this.contacts++
          a.side-=dir*1.1;o.side+=dir*1.1
          const back=ds>0?a:o
          back.v*=.958
          a.hit=o.hit=.27
        }
      }
    }
  }
  recover(){
    const b=this.me
    b.v=Math.min(b.v,12);b.d=b.turn=b.lean=b.side=b.brace=0;b.hit=0
    b.off=b.curb=false;b.slip=0
  }
}
