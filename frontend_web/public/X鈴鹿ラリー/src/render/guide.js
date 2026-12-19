import * as T from '../three.js'
import {road,locate,frame,clamp} from '../sim/track.js'
import {V,texture,basic} from './art.js'

export function racingLine(parent){
  const map=texture(96,128,c=>{
    c.fillStyle='#ffffff'
    c.beginPath()
    c.moveTo(48,4);c.lineTo(88,62);c.lineTo(88,111);c.lineTo(48,55);c.lineTo(8,111);c.lineTo(8,62)
    c.closePath();c.fill()
  },{alpha:true})
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1.34,3.35),
    basic(map,{transparent:true,depthWrite:false,opacity:.83,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),32)
  mesh.frustumCulled=false
  parent.add(mesh)
  const obj=new T.Object3D()
  const slow=new T.Color('#ff3548'),ok=new T.Color('#41fbd5'),caution=new T.Color('#ffbd39')
  return (b,on)=>{
    mesh.visible=!!on
    if(!on)return
    const start=Math.ceil((b.s+6)/5)*5
    const line=s=>road(s).line*.65
    for(let i=0;i<mesh.count;i++){
      const s=start+5*i,p=road(s),f=frame(s)
      const t=clamp((s-b.s-4)/6,.25,1)*clamp((156-(s-b.s))/40,.01,1)
      obj.position.copy(locate(s,line(s),.062))
      const drift=Math.atan((line(s+2)-line(s-2))/4)
      obj.rotation.set(Math.atan(f.grade),f.yaw-drift,Math.atan(f.bank),'YXZ')
      obj.rotateX(-Math.PI*.5)
      obj.scale.setScalar(t)
      obj.updateMatrix()
      mesh.setMatrixAt(i,obj.matrix)
      const error=b.v-p.safe
      mesh.setColorAt(i,error>-.6?slow:error>-5?caution:ok)
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true
  }
}
