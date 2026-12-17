import * as T from 'three'
import {frame,locate,delta,clamp,mix,smooth,LENGTH} from './track.js'
import {group} from './art.js'
import {makeBike} from './bike.js'
import {cameraBank,followLean} from './camera.js'
import {ground,roads} from './course.js'
import {environment,makePetals} from './sky.js'
import {paint} from './race.js'
import {cockpit} from './cockpit.js'
import {garden} from './garden.js'
import {stadium} from './stadium.js'
import {racingLine} from './guide.js'
import {landmarks} from './scenery.js'

export function createWorld(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.shadowMap.enabled=false
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const dashboard=cockpit()
  const camera=new T.PerspectiveCamera(50,1,.075,3600)
  const env=environment(scene,renderer)
  const land=group(scene),sampler=ground(land)
  const circuit=group(land)
  roads(circuit)
  for(const part of circuit.children)if(part.isMesh)part.geometry.computeBoundingSphere()
  const trees=garden(land,sampler)
  const architecture=stadium(land)
  const landmarksTick=landmarks(land,sampler)
  const guidance=racingLine(land)
  const petals=makePetals(scene)
  const bikes=paint.map((c,i)=>makeBike(scene,i,c))
  const hero=bikes[0]
  let tier=0,scale=1.08,view=0
  let period=0,frames=0,stable=0
  let headLean=0,previous=null,angle=-1,roll=0,lastTime=0
  const show={s:-238,d:-2.3,roll:0,v:0,lean:-.075,brake:0}
  function resize(){
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const ratio=Math.min(devicePixelRatio,[1152,1520,2160][tier]*scale/w)
    if(Math.floor(w*ratio)!==canvas.width||Math.floor(h*ratio)!==canvas.height){
      renderer.setPixelRatio(ratio)
      renderer.setSize(w,h,false)
    }
  }
  addEventListener('resize',resize)
  function adapt(dt){
    if(dt>.115||dt<.002)return
    period+=dt;frames++
    if(period<2.4)return
    const fps=frames/period
    period=frames=0
    const previous=scale,quality=tier
    if(fps<43){
      stable=0
      if(tier){tier=0;scale=1.04}
      else scale=Math.max(.72,scale-.12)
    }else if(fps>56){
      if(++stable>=3){
        stable=0
        if(tier===0&&scale>=1.24){tier=1;scale=.94}
        else scale=Math.min(tier===1?1.06:1.25,scale+.085)
      }
    }else stable=0
    if(previous!==scale||quality!==tier){renderer.shadowMap.enabled=tier>0;resize()}
  }
  function shot(eye,aim,fov,roll=0){
    camera.fov=fov;camera.updateProjectionMatrix()
    camera.position.copy(eye)
    camera.up.set(0,1,0)
    camera.lookAt(aim);camera.rotateZ(roll)
  }
  function draw(state,t,dt,menu=false,back=false,guide=false){
    if(!menu)adapt(dt)
    camera.clearViewOffset()
    let b=state.me
    bikes.forEach((bike,i)=>{
      const o=state.all[i]
      const distance=o?Math.abs(delta(o.s,b.s)):Infinity
      bike.root.visible=!!o&&(i===0?menu||view!==1&&!back:!menu&&distance<290)
      if(i&&o&&!back&&view===0&&delta(o.s,b.s)<-2.25&&Math.abs(o.d-b.d)<1.45)bike.root.visible=false
      if(bike.root.visible&&!menu)bike.place(o,t,distance*(tier===0?1.77:1))
    })
    if(menu){
      previous=null;roll=0
      const aspect=camera.aspect,portrait=aspect<1.08
      const drift=Math.sin(t*.39)
      const ref=(x,y,z)=>locate(show.s+z,show.d+x,y)
      hero.place(show,t)
      const eye=ref(-3.23+drift*.15,.74+.032*Math.sin(t*.23),2.67+drift*.12)
      const aim=ref(0,.82,.045)
      const fov=portrait?2*Math.atan(Math.max(.56,.37/aspect))*180/Math.PI:Math.max(29,2*Math.atan(.488/aspect)*180/Math.PI)
      shot(eye,aim,fov)
      camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.198,portrait?-innerHeight*.011:0,innerWidth,innerHeight)
      env.update(hero.root.position,true)
    }else{
      const p=frame(b.s),j=clamp(b.v/82,0,1)
      const current=back?3:view
      const jump=state.elapsed<lastTime||state.elapsed-lastTime>.25
      headLean=followLean(headLean,b.lean,dt,jump||previous!==state||angle!==current)
      angle=current;previous=state;lastTime=state.elapsed
      roll=cameraBank(headLean,p.bank,view,0,back)
      const eye=locate(b.s-4.92-j*.35,b.d-b.side*.06,1.84+j*.31)
      const aim=locate(b.s+8+j*6,b.d*.82+b.side*.14,.77)
      if(back){
        shot(locate(b.s-1.3,b.d,1.56),locate(b.s-16,b.d*.49,.96),67,roll)
      }else if(view===1){
        const pose=hero.pose.update(b,t,false)
        const sn=Math.sin(headLean),cs=Math.cos(headLean)
        const weight=.49
        // Follow the helmet through a tuck and hang-off, softening vertical
        // changes so the rider can read the racing line past the windscreen.
        const offset=mix(sn*1.04,pose.head.x*cs+pose.head.y*sn,weight)
        const height=mix(1.525-.77*(1-cs),pose.head.y*cs-pose.head.x*sn+.115,weight)
        shot(locate(b.s+.25+.091*pose.tuck,b.d+offset,height),
          locate(b.s+10+j*9,b.d*.77+b.side*.31+.21*pose.hang,.64),66+j*6,roll)
      }else{
        const narrow=smooth((1.04-camera.aspect)/.63)
        if(view===2)shot(locate(b.s-7.65,b.d*.84-b.side*.14,3.31),locate(b.s+11,b.d*.62,.03),50+j*12+narrow*5,roll)
        else shot(eye,aim,53+j*13+narrow*8,roll)
        if(narrow){
          // Keep the leaning bike and the racing line in a narrow viewport.
          camera.updateMatrixWorld()
          const anchor=locate(b.s,b.d+.65*Math.sin(b.lean),.86).project(camera)
          camera.setViewOffset(innerWidth,innerHeight,anchor.x*innerWidth*.36*narrow,0,innerWidth,innerHeight)
        }
      }
      env.update(locate(b.s+12,b.d))
    }
    const s=b.s%LENGTH
    const blossoms=menu||s>4930||s<405||s>848&&s<1075||s>1510&&s<1850||s>2480&&s<2980
    petals(camera.position,t,menu?190:blossoms?153:8)
    guidance(b,guide&&!back&&!menu)
    trees(camera.position,tier)
    architecture(t,camera.position)
    landmarksTick(t,camera.position)
    sampler.update(camera.position)
    for(const part of circuit.children){
      if(!part.isMesh)continue
      const sphere=part.geometry.boundingSphere
      part.visible=camera.position.distanceTo(sphere.center)<sphere.radius+(tier===0?360:530)
    }
    renderer.render(scene,camera)
    if(view===1&&!menu&&!back)dashboard(renderer,b,state.displayTime,camera.aspect,t,0,0,hero.pose)
  }
  resize()
  env.set(0)
  return {draw,resize,renderer,get roll(){return roll},setView(v){view=v}}
}
