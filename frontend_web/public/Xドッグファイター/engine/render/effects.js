import * as T from '../three.js'
import {randomSource,lerp,sat,smooth,TAU,clamp} from '../math.js'
import {Flares,Ribbons,GLOW,PUFF,FLAME,RING,FLASH} from './batches.js'
import {Weather} from './weather.js'
import {Ordnance} from './ordnance.js'

const tmp=new T.Vector3(),tmp2=new T.Vector3(),delta=new T.Vector3()
const SMOKE=0xfff7ed,BURN=0xff7322,SPARK=0xffba38
const jitter=(rng,r)=>r*(2*rng()-1)
const MAX_PARTICLES=620
const STEP=1/40

// Curved strips are kept in world space. Maximum length is bounded by a
// fixed sample count. Birth time is independent of the display frame rate.
class Trail {
  constructor(life,width,tint) {
    this.life=life
    this.width=width
    this.tint=tint
    this.samples=[]
    this.last=-1
    this.used=false
  }
  point(pos,t,opacity) {
    this.used=true
    if(t-this.last<STEP) return
    this.last=t
    this.samples.push({p:pos.clone(),t,opacity})
  }
  draw(ribbons,t) {
    while(this.samples.length && t-this.samples[0].t>this.life) this.samples.shift()
    for(let i=1;i<this.samples.length;i++) {
      const prev=this.samples[i-1],next=this.samples[i]
      const f=sat((t-prev.t)/this.life)
      if(next.t-prev.t>.17)continue
      const a=prev.opacity*(1-f)*(1-f)
      const w=this.width*(.74+f*2.8)
      ribbons.put(prev.p,next.p,w,this.tint,a,1,w*.96)
    }
  }
}

export class Effects {
  constructor(view) {
    this.view=view
    this.flares=new Flares(view.scene,view.assets)
    this.streaks=new Ribbons(view.scene)
    this.weather=new Weather(view)
    this.rounds=new Ordnance(view)
    this.pool=[]
    this.live=[]
    this.trails=new Map()
    this.reset()
  }
  reset() {
    this.time=0
    this.lastSmoke=-1
    this.random=randomSource(514717)
    this.pool.push(...this.live)
    this.live.length=0
    this.trails.clear()
    this.flares.begin()
    this.flares.submit()
    this.streaks.begin()
    this.streaks.submit()
  }
  spawn(p,v,style,color,size,growth,life,amount=1,gravity=0,drag=0) {
    if(this.live.length>=MAX_PARTICLES)return
    const e=this.pool.pop()||{p:new T.Vector3(),v:new T.Vector3(),origin:new T.Vector3()}
    e.p.copy(p)
    e.origin.copy(p)
    e.v.copy(v)
    e.style=style
    e.color=color
    e.size=size
    e.growth=growth
    e.amount=amount
    e.life=life
    e.birth=this.time
    e.gravity=gravity
    e.drag=drag
    e.seed=this.random()*4
    this.live.push(e)
  }
  burst(p,scale=1,v=null) {
    const rnd=this.random
    tmp.set(0,1,0)
    this.spawn(p,tmp,GLOW,0xffde8a,178*scale,88*scale,.49,2.85)
    this.spawn(p,tmp,FLASH,0xffc866,175*scale,307*scale,.36,1.18)
    this.spawn(p,tmp,RING,0xffde97,13*scale,147*scale,.54,.78)
    for(let i=0;i<18;i++) {
      delta.set(jitter(rnd,1),jitter(rnd,1),jitter(rnd,1)).normalize()
        .multiplyScalar(scale*(9+rnd()*61))
      tmp2.copy(p).addScaledVector(delta,.25)
      if(v) delta.addScaledVector(v,.259)
      this.spawn(tmp2,delta,PUFF,i%3===0?0x282b33:0x494248,scale*(15+rnd()*32),scale*79,2.4+rnd()*1.74,.94,-9,.43)
      delta.y+=16
      this.spawn(tmp2,delta,FLAME,i%3===0?0xffda61:0xff5a0d,scale*(29+rnd()*14),scale*33,.45+rnd()*.94,1.16,-8,1.1)
    }
    for(let i=0;i<38;i++) {
      delta.set(jitter(rnd,1),jitter(rnd,1),jitter(rnd,1)).normalize()
        .multiplyScalar(scale*(77+220*rnd()))
      if(v)delta.addScaledVector(v,.37)
      this.spawn(p,delta,'debris',i%2===0?SPARK:BURN,.94*scale,0,.51+rnd()*2.4,1.25,42,1.16)
    }
  }
  event(e,sim) {
    this.time=sim.time
    const p=sim.player,rnd=this.random
    if(e.type==='kill'||e.type==='destroyed') {
      this.burst(e.target.pos,e.type==='destroyed'?1.33:1.22,e.target.velocity)
    } else if(e.type==='burst') this.burst(e.pos,.38)
    else if(e.type==='gun') {
      for(const sign of [-1,1]) {
        tmp2.copy(p.pos).addScaledVector(p.forward,7.48).addScaledVector(p.right,sign*1.43)
        this.spawn(tmp2,p.velocity,GLOW,0xffb536,4.45,2,.052,1.85)
      }
    } else if(e.type==='launch'||e.type==='incoming') {
      tmp.copy(e.missile.dir).multiplyScalar(71)
      this.spawn(e.missile.pos,tmp,GLOW,0xffcb7a,11,15,.32,2.3)
    } else if(e.type==='hit'&&e.target.alive) {
      const hit=e.target
      tmp.copy(hit.velocity).multiplyScalar(.68)
      this.spawn(hit.pos,tmp,GLOW,0xffca5b,43,4,.19,2)
      for(let i=0;i<7;i++) {
        delta.set(jitter(rnd,141),jitter(rnd,141),jitter(rnd,141)).addScaledVector(hit.velocity,.7)
        this.spawn(hit.pos,delta,'debris',SPARK,.7,0,.16+rnd()*.34,1.2,24,2.6)
      }
    } else if(e.type==='flare'||e.type==='counter') {
      const p=e.target||sim.player
      for(const sign of [-1,1]) for(let i=0;i<7;i++) {
        tmp.copy(p.pos).addScaledVector(p.right,sign*1.82).addScaledVector(p.forward,-3)
        delta.copy(p.velocity).multiplyScalar(.47+rnd()*.29)
          .addScaledVector(p.right,sign*(12+i*9.1)).addScaledVector(p.up,jitter(rnd,42)-14)
        this.spawn(tmp,delta,'decoy',0xffc460,e.target?8.8:4.4,6,2.91+rnd()*.69,1.68,20,1.12)
      }
    }
  }
  trail(key,life,w,color) {
    let trail=this.trails.get(key)
    if(!trail) {
      trail=new Trail(life,w,color)
      this.trails.set(key,trail)
    }
    return trail
  }
  wake(p,hero,cam,t) {
    if(!p.alive)return
    const dist=cam.position.distanceTo(p.pos)
    if(!hero&&dist>6500) return
    if(hero&&dist<8.5) return
    const thrust=clamp(.2+p.throttle*.64+smooth(153,365,p.speed)*.32,.01,1)
    const rear=tmp.subVectors(cam.position,p.pos).normalize().dot(p.forward)
    const force=Math.abs(p.g-1)
    const dense=smooth(1.4,7.8,force)
    for(const sign of [-1,1]) {
      tmp.copy(p.pos).addScaledVector(p.right,sign*6.98).addScaledVector(p.forward,-3.13).addScaledVector(p.up,-.11)
      const trail=this.trail('wing:'+(p.trailId||p.id)+':'+sign,hero?.85:1.93,hero?.41:2.2,0xe1effa)
      trail.point(tmp,t,hero?.18+dense*.64:.42)
      if(hero) {
        if(dense>.014) {
          tmp.addScaledVector(p.right,-sign*2.38).addScaledVector(p.forward,1.66).addScaledVector(p.up,.23)
          this.flares.put(tmp,5.76,0xe5f3fe,dense*.23,PUFF,sign*.64+t*.26,1.67)
        }
        if(rear<-.2) {
          tmp.copy(p.pos).addScaledVector(p.right,sign*1.065).addScaledVector(p.forward,-8.19).addScaledVector(p.up,-.08)
          const f=smooth(.22,.95,-rear)
          this.flares.put(tmp,4.36+thrust*2.26,0xff581b,(.82+thrust*.27)*f,GLOW)
          this.flares.put(tmp,5.32+thrust*7.33,0xff732d,(.53+thrust*.47)*f,FLASH,0,.69)
        }
      }
    }
    if(!hero&&rear<-.22) this.flares.put(p.pos,Math.max(10,dist*.012),BURN,.87)
    if(p.hp<p.maxHp*.52 && t-this.lastSmoke>.057) {
      tmp.copy(p.pos).addScaledVector(p.forward,-7.8)
      delta.copy(p.velocity).multiplyScalar(.041)
      this.spawn(tmp,delta,PUFF,0x302f33,4,24,1.29,.81,-15)
    }
  }
  update(sim,t,camera) {
    this.time=t
    const {streaks, flares,live,pool,trails}=this
    this.weather.update(sim,camera,t)
    streaks.begin()
    flares.begin()
    const pixel=2/(camera.projectionMatrix.elements[5]*this.view.canvas.height)
    streaks.mesh.material.uniforms.uPixel.value=pixel*2.6
    for(const trail of trails.values())trail.used=false
    if(!sim.result) {
      this.wake(sim.player,true,camera,t)
      for(const e of sim.enemies) this.wake(e,false,camera,t)
      if(t-this.lastSmoke>.057) this.lastSmoke=t
    }
    for (const b of sim.bullets) {
      if(sim.result)break
      tmp.copy(b.pos).addScaledVector(b.v,-Math.min(b.age,.042))
      const dist=tmp.distanceTo(camera.position)
      const width=.19+pixel*dist*1.97
      streaks.put(tmp,b.pos,width,b.friendly?0xffc027:0xff391b,.92,0,width*.72)
      flares.put(b.pos,width*2.92,b.friendly?0xffd037:0xff672f,.97)
    }
    this.rounds.begin()
    for(const m of sim.missiles) {
      if(sim.result)break
      const distance=m.pos.distanceTo(camera.position)
      const w=Math.max(.48,pixel*distance*2.21)
      if(distance<178)this.rounds.put(m)
      const blend=smooth(12,122,distance)
      tmp.copy(m.pos).addScaledVector(m.dir,-2.06-4.94*blend)
      if(blend>0)streaks.put(tmp,m.pos,w,m.friendly?0xfff7dc:0xff7d53,blend,1,.26*w)
      flares.put(tmp,.689+blend*w*6.75,m.friendly?0xff9128:0xff4026,1.36+blend*1.34)
      const s=this.trail('m'+m.id,3.59,5,SMOKE)
      s.point(tmp,t,.83)
    }
    this.rounds.submit()
    let keep=0
    for(const a of live) {
      const sec=Math.max(0,t-a.birth),f=sec/a.life
      if (f>=1) {pool.push(a);continue}
      live[keep++]=a
      const shift=a.drag>0?(1-Math.exp(-a.drag*sec))/a.drag:sec
      a.p.copy(a.origin).addScaledVector(a.v,shift)
      a.p.y-=a.gravity*sec*sec*.5
      if (a.style==='decoy') this.trail(a,1.45,2.19,0xfff2dd).point(a.p,t,.61*(1-f))
    }
    live.length=keep
    for(const [key,trail] of trails) {
      trail.draw(streaks,t)
      if(!trail.used&&!trail.samples.length) trails.delete(key)
    }
    for (let group=0;group<2;group++) for (const a of live) {
      if((a.style===PUFF)!==(group===0)) continue
      const sec=Math.max(0,t-a.birth),f=sec/a.life
      const size=a.size+a.growth*(1-(1-f)*(1-f))
      const amount=(1-f)*a.amount
      if (a.style==='debris') {
        tmp.copy(a.p).addScaledVector(a.v,-.082*Math.exp(-a.drag*sec))
        streaks.put(tmp,a.p,a.size,a.color,amount)
        flares.put(a.p,5*a.size,a.color,amount)
      } else if(a.style==='decoy') {
        flares.put(a.p,size,a.color,amount*1.51)
        flares.put(a.p,size*3.4,BURN,.44*amount)
      } else {
        const fade=smooth(0,size*.26,a.p.distanceTo(camera.position))
        flares.put(a.p,size,a.color,amount*fade,a.style,a.seed+f*.19,a.style===FLASH?size*.061:size)
      }
    }
    streaks.submit()
    flares.submit()
  }
}
