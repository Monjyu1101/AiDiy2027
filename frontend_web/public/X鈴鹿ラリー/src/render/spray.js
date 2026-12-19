import * as T from '../three.js'
import {V,rgb,texture,TAU,basic} from './art.js'
import {frame,locate,clamp,random,mix,delta,smooth} from '../sim/track.js'

function cloud(){
  const rng=random(8291)
  return texture(128,128,c=>{
    for(let j=0;j<120;j++){
      const a=rng()*TAU,r=Math.sqrt(rng())*43
      const x=64+Math.sin(a)*r,y=64+Math.cos(a)*r
      const g=c.createRadialGradient(x,y,0,x,y,11+15*rng())
      g.addColorStop(0,'rgba(255,255,255,.28)');g.addColorStop(1,'rgba(255,255,255,0)')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    }
    c.globalCompositeOperation='destination-in'
    const g=c.createRadialGradient(64,64,2,64,64,64)
    g.addColorStop(0,'white');g.addColorStop(1,'rgba(255,255,255,0)')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  },{alpha:true})
}

export function dirtSpray(scene){
  const rng=random(9091)
  const dust=basic(cloud(),{transparent:true,depthWrite:false,side:T.FrontSide})
  const geo=new T.PlaneGeometry()
  const opacity=new T.InstancedBufferAttribute(new Float32Array(790),1)
  geo.setAttribute('strength',opacity)
  dust.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float strength; varying float density;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n density=strength;')
    shader.fragmentShader='varying float density;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=density;\n#include <opaque_fragment>')
  }
  const chunks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),1650)
  const plumes=new T.InstancedMesh(geo,dust,790)
  const traces=new T.InstancedMesh(new T.PlaneGeometry(),basic(null,{color:'#452717',transparent:true,opacity:.174,depthWrite:false}),1000)
  for(const mesh of [chunks,plumes,traces]){
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    scene.add(mesh)
  }
  plumes.renderOrder=2;traces.renderOrder=1
  const chips=['#61351c','#85502f','#443023','#ca9050','#9f6332','#42291b'].map(rgb)
  const clouds=['#edb477','#d98b51','#b67343','#ce955f'].map(rgb)
  const fliers=[],marks=[],spray=[],streams=new Map()
  const temp=new T.Object3D(),axis=V(0,0,1)
  // Test the whole billboard against a cone containing the camera frustum.
  // Rejected particles keep ageing in world space for view changes and replays.
  const forward=V(),rel=V()
  let prev=null,now=0,reduced=false,cone=0
  function onScreen(point,eye,radius){
    rel.subVectors(point,eye)
    const along=rel.dot(forward)+radius
    return along>0&&along*along>rel.lengthSq()*cone
  }
  function spawn(b,s,d,age,force,land){
    const f=frame(s),k=rng()<.5?-1:1,rear=1.34
    const x=d+k*.886-rear*b.drift
    const ground=locate(s-rear,x,.14)
    const out=k*(.75+5.9*rng()**2+land*4)-b.drift*13
    const kick=(3+14*rng())*force
    const y=(2.5+7.1*rng()**2+land*4)*force
    // Dirt retains part of the vehicle's forward velocity on release.
    const speed=b.v*.5-kick
    fliers.push({ground,age,t:.42+.46*rng(),size:(.014+.05*rng()**2)*force,vy:y+speed*f.grade,
      vx:speed*f.tx-out*f.tz,vz:speed*f.tz+out*f.tx,spin:rng()*32,color:chips[Math.floor(rng()*chips.length)]})
  }
  function emit(b,local,dt,dist,reset){
    const s=b.s,d=b.d
    let old=streams.get(b.id)
    const land=old&&b.landing>old.landing+.04?b.landing:0
    if(!old||reset||Math.abs(old.s-s)>9){
      old={s:s-b.v*Math.min(dt,.11),d,air:b.air,landing:0,trace:s-.8}
      streams.set(b.id,old)
    }
    const ds=Math.max(0,s-old.s)
    const speed=clamp(b.v/26,.08,1)
    const force=clamp(.46+b.gas*.4+Math.abs(b.drift)*1.62+.42*b.brake+.63*b.landing+(b.off?.4:0),.35,1.69)*speed
    if(b.v>1.2&&b.air<.064&&dist<106){
      const cap=local?1:reduced?(dist<18?.33:dist<45?.11:.032):dist<38?.47:.16
      const n=Math.floor((ds*8.85*force+land*64)*cap+rng())
      for(let i=0;i<n;i++){
        const f=rng()
        spawn(b,mix(old.s,s,f),mix(old.d,d,f),dt*(1-f),force,land)
      }
      // Keep the player's spray dense. Distant wheel tracks overlap at low
      // resolution, where fewer, denser dust puffs give the same coverage.
      const density=reduced&&!local?(dist<21?.63:.38):1
      const count=Math.floor((ds*(local?2.2:1.12)+land*13)*density+rng())
      for(let i=0;i<count;i++){
        const k=rng()<.5?-1:1,f=rng(),at=mix(old.s,s,f)-1.55
        const p=frame(at)
        const x=mix(old.d,d,f)+k*.9-b.drift*1.75
        const base=locate(at,x,.18)
        const sideways=k*(1.7+4.1*rng()+land*3.5)-b.drift*9
        spray.push({base,x:4*p.tx-sideways*p.tz,z:4*p.tz+sideways*p.tx,rise:.37+rng()*1.59,
          age:dt*(1-f),t:(.67+rng()*.45)*(local?1:.83),theta:rng()*TAU,
          color:clouds[Math.floor(rng()*4)],force,local,alpha:force*(local?.84:.49)/Math.sqrt(density)})
      }
      if(local||dist<(reduced?21:42)){
        if(old.air>.06||old.trace<old.s-2)old.trace=old.s
        while(old.trace+.74<s){
          const a=frame(old.trace-1.32)
          for(const k of [-1,1]){
            const pos=locate(old.trace-1.32,mix(old.d,d,clamp((old.trace-old.s)/(ds||1),0,1))+k*.867-b.drift*1.34,.023)
            marks.push({pos,age:0,rot:new T.Euler(Math.atan(a.grade),a.yaw-Math.atan2(b.side,b.v),Math.atan(a.bank),'YXZ')})
          }
          old.trace+=.74
        }
      }
    }else old.trace=s
    old.s=s;old.d=d;old.landing=b.landing;old.air=b.air
  }
  return (state,camera,menu,lite=false)=>{
    reduced=lite
    camera.getWorldDirection(forward)
    cone=1/(1+(1+camera.aspect**2)*Math.tan(camera.fov*Math.PI/360)**2)
    const diff=state.elapsed-now
    const reset=prev!==state||diff<0||diff>.22
    const dt=reset?1/30:diff
    now=state.elapsed;prev=menu?null:state
    if(reset||menu){streams.clear();fliers.length=spray.length=marks.length=0}
    for(const mesh of [chunks,plumes,traces]){mesh.count=0;mesh.visible=!menu}
    if(menu)return
    for(const arr of [fliers,spray,marks])for(const o of arr)o.age+=dt
    if(dt>0)for(const b of state.field.all){
      const dist=Math.abs(delta(b.s,state.me.s))
      if(dist<115)emit(b,!b.id,dt,dist,reset)
    }
    const keep=(list,n,age)=>{
      let kept=0
      for(let i=Math.max(0,list.length-n);i<list.length;i++)if(list[i].age<(list[i].t||age))list[kept++]=list[i]
      list.length=kept
    }
    keep(fliers,1650);keep(spray,790);keep(marks,1000,3)
    for(const o of fliers){
      const a=o.age
      temp.position.set(o.ground.x+o.vx*a,o.ground.y+a*(o.vy-8.7*a),o.ground.z+o.vz*a)
      if(!onScreen(temp.position,camera.position,.25))continue
      const distance=rel.length()
      if(distance<.9)continue
      temp.rotation.set(a*o.spin,o.spin-a*14,o.spin+a*10)
      const size=o.size*(1-smooth((a/o.t-.66)*3))*smooth((distance-.9)/2.2)
      temp.scale.set(size*.79,size,size*(1.09+.042*o.spin))
      temp.updateMatrix()
      chunks.setColorAt(chunks.count,o.color);chunks.setMatrixAt(chunks.count++,temp.matrix)
    }
    for(const o of marks){
      if(!onScreen(o.pos,camera.position,.7))continue
      temp.position.copy(o.pos);temp.rotation.copy(o.rot);temp.rotateX(-Math.PI/2)
      temp.scale.set(.235*(1-smooth((o.age-2)/1)),.79,1);temp.updateMatrix()
      traces.setMatrixAt(traces.count++,temp.matrix)
    }
    for(const o of spray){
      const a=o.age
      temp.position.set(o.base.x+o.x*a,o.base.y+o.rise*a+o.force*.18,o.base.z+o.z*a)
      if(!onScreen(temp.position,camera.position,7.8))continue
      const distance=rel.length()
      const alpha=o.alpha*(1-a/o.t)**1.66*smooth((distance-.53)/2.86)
      if(distance<.53||alpha<(reduced?.016:.004))continue
      temp.quaternion.copy(camera.quaternion);temp.rotateOnAxis(axis,o.theta+a*.88)
      const size=(1.04+4.42*Math.sqrt(a))*o.force
      temp.scale.set(size*1.23,size,1);temp.updateMatrix()
      opacity.setX(plumes.count,alpha)
      plumes.setColorAt(plumes.count,o.color);plumes.setMatrixAt(plumes.count++,temp.matrix)
    }
    opacity.needsUpdate=true
    for(const mesh of [chunks,plumes,traces]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}
