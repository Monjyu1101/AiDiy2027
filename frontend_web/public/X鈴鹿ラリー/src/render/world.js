import * as T from '../three.js'
import {frame,locate,delta,clamp,mix,smooth} from '../sim/track.js'
import {paint} from '../sim/race.js'
import {group} from './art.js'
import {makeCar} from './car.js'
import {carStance} from './stance.js'
import {cockpit} from './cockpit.js'
import {cameraBank,followLean} from './camera.js'
import {ground,roads} from './course.js'
import {environment} from './sky.js'
import {forest} from './forest.js'
import {dirtSpray} from './spray.js'
import {racingLine} from './guide.js'

export async function createWorld(canvas,loading){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.075,3600)
  const env=environment(scene,renderer)
  await loading('グラベルコースを準備しています')
  const land=group(scene),sampler=ground(land),circuit=group(land)
  roads(circuit)
  for(const part of circuit.children)if(part.isMesh)part.geometry.computeBoundingSphere()
  await loading('森とマシンを配置しています')
  const trees=forest(land,sampler),spray=dirtSpray(scene),guide=racingLine(land)
  const cars=paint.map((color,i)=>makeCar(scene,i,color)),hero=cars[0]
  const dash=cockpit()
  await loading('スタート地点を描画しています')
  const display={s:5240,d:-.75,brake:0,turn:-.39}
  let view=0,menu=true,roll=0,lean=0,previous=null,lastView=-1,lastTime=0
  let tier=0,scale=1.1,seconds=0,frames=0,stable=0
  function resize(){
    const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
    camera.aspect=w/h
    const budget=menu?1920:(tier?1520:1152)*scale
    const ratio=Math.min(devicePixelRatio,budget/Math.max(w,h))
    if(Math.floor(w*ratio)!==canvas.width||Math.floor(h*ratio)!==canvas.height){
      renderer.setDrawingBufferSize(w,h,ratio)
    }
    camera.updateProjectionMatrix()
  }
  function adapt(dt){
    if(dt>.115||dt<.002)return
    seconds+=dt
    frames++
    if(seconds<2.4)return
    const fps=frames/seconds,old=scale,quality=tier
    seconds=frames=0
    if(fps<42){
      stable=0
      if(tier){tier=0;scale=1.08}
      else scale=Math.max(.75,scale-.12)
    }else if(fps>56){
      if(++stable>=3){
        stable=0
        if(!tier&&scale>=1.24){tier=1;scale=.94}
        else scale=Math.min(tier?1.07:1.25,scale+.08)
      }
    }else stable=0
    if(old!==scale||quality!==tier){renderer.shadowMap.enabled=!!tier;resize()}
  }
  function shot(eye,aim,fov,angle=0){
    camera.fov=fov
    camera.updateProjectionMatrix()
    camera.position.copy(eye)
    camera.up.set(0,1,0)
    camera.lookAt(aim)
    camera.rotateZ(angle)
  }
  function showcase(t){
    previous=null
    roll=0
    const spin=Math.sin(t*.25),yaw=-.86+.088*spin
    const {s,d}=display
    hero.place(display,t)
    const eye=locate(s+Math.cos(yaw)*8.62,d+Math.sin(yaw)*8.62,1.68+.12*spin)
    const narrow=camera.aspect<1.08
    const width=narrow?.322:.488
    const fov=Math.max(narrow?31:26.7,2*Math.atan(width/camera.aspect)*180/Math.PI)
    shot(eye,locate(s+.04,d,.81),fov)
    camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.199,0,innerWidth,innerHeight)
    env.update(hero.root.position,true)
  }
  function follow(state,t,dt,back,reduced){
    const b=state.me,p=frame(b.s),speed=clamp(b.v/60,0,1)
    const mode=back?3:view
    const cut=state.elapsed<lastTime||state.elapsed-lastTime>.25||previous!==state||mode!==lastView
    lean=followLean(lean,b.lean,dt,cut)
    lastView=mode;previous=state;lastTime=state.elapsed
    roll=cameraBank(lean,p.bank,view,reduced?3:1,back)
    const air=b.air
    const shock=reduced?0:b.travel*.56+b.landing*Math.sin(t*55)*.035
    const narrow=smooth((1.12-camera.aspect)/.67)
    if(back){
      shot(locate(b.s-2.16,b.d,1.51+air),locate(b.s-17,b.d*.49,.89+air*.65),69,roll)
    }else if(view===1){
      const eye=locate(b.s+.28,b.d-.32,1.289+air+shock)
      const aim=locate(b.s+16,b.d*.78+b.side*.25+b.drift*4.8,.97+air)
      const stance=carStance(b,p)
      aim.y=mix(aim.y,eye.y+16*(stance.pitch+stance.dive)-.33,reduced?.18:.45)
      shot(eye,aim,63+speed*7+5*narrow,roll)
    }else{
      if(view===2){
        shot(locate(b.s-10.49,b.d*.84-b.side*.14,4.82+air*.53),
          locate(b.s+11,b.d*.62,.21+air*.32),49+speed*9+narrow*9,roll)
      }else{
        const eye=locate(b.s-7.55-speed*.73,b.d-b.side*.094-b.drift*1.5+smooth(air/1.91)*1.24,3.04+speed*.56+air*.49+shock)
        const aim=locate(b.s+11+speed*6,b.d*.69+b.side*.18,.39+air*.29)
        shot(eye,aim,48+speed*9+narrow*14,roll)
      }
      // In a tall window keep the car between the edges during a slide.
      if(narrow){
        camera.updateMatrixWorld()
        const center=locate(b.s,b.d,.73+air).project(camera)
        camera.setViewOffset(innerWidth,innerHeight,center.x*innerWidth*.42*narrow,0,innerWidth,innerHeight)
      }
    }
    env.update(locate(b.s+12,b.d))
  }
  function draw(state,t,dt,parked=false,back=false,showLine=true,reduced=false){
    if(menu!==parked){
      menu=parked;seconds=frames=0
      resize()
    }
    if(!menu)adapt(dt)
    camera.clearViewOffset()
    const b=state.me
    for(const [i,car] of cars.entries()){
      const o=state.all[i],gap=delta(o.s,b.s),distance=Math.abs(gap)
      // Cull only blockers that could occupy the chase camera itself.
      const blocker=!back&&view!==1&&gap< -2.6&&Math.abs(o.d-b.d)<2.19
      car.root.visible=i===0?menu||view!==1&&!back:!menu&&!o.retired&&distance<230&&!blocker
      if(car.root.visible&&!menu)car.place(o,t,distance*(tier?1:2.65))
    }
    if(menu)showcase(reduced?0:t)
    else follow(state,t,dt,back,reduced)
    spray(state,camera,menu,!tier)
    guide(b,showLine&&!back&&!menu)
    trees(camera.position,tier)
    sampler.update(camera.position)
    for(const part of circuit.children){
      if(!part.isMesh)continue
      const sphere=part.geometry.boundingSphere
      part.visible=camera.position.distanceTo(sphere.center)<sphere.radius+(tier?530:360)
    }
    renderer.render(scene,camera)
    if(view===1&&!menu&&!back){
      dash.mirror(renderer,scene,state,t,tier)
      dash(renderer,b,camera.aspect,frame(b.s),scene.background)
    }
  }
  resize()
  return {draw,resize,get roll(){return roll},setView(v){view=v}}
}
