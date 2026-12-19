import * as T from '../three.js'
import {Batch,basic,group,plane} from './art.js'
import {locate} from '../sim/track.js'
import {mirrorLayout} from './camera.js'

// A low-resolution rear camera shares the world and its existing shadow
// map. Only redraw when driving in the cockpit and when the image changes.
export function rearMirror(parent,trim){
  const mount=group(parent,.102,.403,-.822)
  const housing=new Batch()
  housing.tube('#151c24',[0,.034,-.022],[.026,.113,-.071],.012)
  housing.tube('#49505a',[0,.04,-.024],[.008,.062,-.037],.017)
  housing.box('#0b0f13',0,0,-.013,.407,.106,.028)
  housing.box('#3e4751',0,0,.001,.396,.094,.006)
  housing.box('#121923',0,0,.004,.392,.091,.005)
  housing.box('#21272e',0,-.054,.002,.04,.012,.019)
  housing.build(mount,trim)
  const target=new T.WebGLRenderTarget(384,88,{colorSpace:T.SRGBColorSpace})
  target.texture.repeat.x=-1
  target.texture.offset.x=1
  const mirror=basic(target.texture,{color:'#d7e1eb'})
  plane(mount,mirror,0,0,.007,.38,.084)
  const camera=new T.PerspectiveCamera(24,.38/.084,.18,152)
  let last=-Infinity,previous
  return (renderer,scene,state,t,tier)=>{
    const {x,y,scale}=mirrorLayout(innerWidth,innerHeight)
    mount.position.x=x
    mount.position.y=y
    mount.scale.setScalar(scale)
    const dt=t-last
    if(previous===state&&dt>=0&&dt<1/(tier===0?15:25))return
    previous=state;last=t
    const b=state.me,h=b.air||0
    camera.position.copy(locate(b.s-2.17,b.d,1.52+h))
    camera.lookAt(locate(b.s-16,b.d*.68,.67+h*.58))
    const renderTarget=renderer.getRenderTarget()
    const shadows=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(renderTarget)
    renderer.shadowMap.autoUpdate=shadows
  }
}
