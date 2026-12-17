import {Bone,Float32BufferAttribute,Skeleton,SkinnedMesh,Sphere,Uint16BufferAttribute,Vector3} from 'three'
import {Batch} from './art.js'

const up=new Vector3(0,1,0)
const ink='#121724',black='#10121b',white='#fff7eb',leather='#202034',sole='#2d3043'

// One skinned draw for eight articulated limb segments, the two knee sliders,
// boots and gloves. Each segment is authored along +Y then posed between joints.
export function limbs(parent,pose,material,color,stripe,detail){
  const parts=new Batch(),bones=[],links=[],indices=[],weights=[]
  const res=detail?14:8
  function bind(make,from=null,to=null,length=1){
    const index=bones.length,bone=new Bone()
    bones.push(bone)
    if(from)links.push({bone,from,to,length})
    make()
    while(weights.length/4<parts.pos.length/3){
      indices.push(index,0,0,0)
      weights.push(1,0,0,0)
    }
  }
  const tube=(c,lo,hi,r1,r2)=>parts.tube(c,[0,lo,0],[0,hi,0],r1,r2,detail?12:8)
  const joint=(c,y,xr,yr,zr)=>parts.ball(c,0,y,0,xr,yr,zr,null,res)
  bind(()=>{
    for(const s of [-1,1]){
      // Boots rest on the pegs, gloves wrap the actual bar ends.
      parts.ball(ink,s*.211,.445,.235,.066,.066,.134,[.18,0,0],res)
      parts.ball(white,s*.204,.451,.314,.063,.061,.071,null,res)
      parts.ball(sole,s*.212,.403,.225,.066,.025,.132,[.18,0,0],res)
      parts.ball(ink,s*.301,.89,-.399,.07,.056,.071,null,res)
      parts.ball(white,s*.304,.924,-.409,.055,.037,.055,null,res)
      if(detail)for(let i=0;i<4;i++)parts.tube(black,[s*(.255+.028*i),.9,-.428],[s*(.255+.028*i),.856,-.449],.013)
    }
  })
  for(const {sign:s,shoulder,elbow,wrist,hip,knee,ankle,arm,leg} of pose.sides){
    bind(()=>{
      joint(ink,0,.103,.113,.111)
      tube(leather,0,.444,.114,.081)
      tube(color,.078,.344,.115,.096)
      tube(white,.167,.216,.113,.106)
      tube(stripe,.31,.365,.1,.095)
    },hip,knee,leg.upper)
    bind(()=>{
      joint(black,0,.091,.086,.09)
      parts.tube(ink,[s*.043,-.012,-.013],[s*.094,-.012,-.013],.072,.061,detail?20:12)
      parts.ball(white,s*.094,-.012,-.013,.018,.05,.05,null,res)
    },knee)
    bind(()=>{
      tube(leather,0,.38,.081,.05)
      tube(white,.133,.37,.082,.06)
      tube(color,.166,.222,.084,.08)
      tube(ink,.292,.377,.073,.061)
    },knee,ankle,leg.lower)
    bind(()=>{
      joint(color,.018,.098,.103,.092)
      tube(color,.015,.303,.091,.067)
      tube(white,.126,.194,.09,.081)
      tube(ink,.233,.288,.079,.075)
    },shoulder,elbow,arm.upper)
    bind(()=>{
      joint(black,0,.076,.072,.073)
      joint(white,.046,.082,.043,.082)
      tube(leather,0,.272,.068,.051)
      tube(stripe,.055,.176,.073,.062)
      tube(white,.163,.207,.066,.061)
      tube(ink,.211,.276,.064,.058)
    },elbow,wrist,arm.lower)
  }
  const geo=parts.geometry()
  geo.setAttribute('skinIndex',new Uint16BufferAttribute(indices,4))
  geo.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
  const mesh=new SkinnedMesh(geo,material)
  mesh.add(...bones)
  mesh.bind(new Skeleton(bones))
  mesh.boundingSphere=new Sphere(new Vector3(0,.836,0),1.03)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  const axis=new Vector3()
  return function update(){
    for(const {bone,from,to,length} of links){
      bone.position.copy(from)
      if(!to)continue
      axis.subVectors(to,from)
      bone.scale.y=axis.length()/length
      bone.quaternion.setFromUnitVectors(up,axis.normalize())
    }
  }
}
