import * as T from '../three.js'
import {random,clamp} from '../sim/track.js'
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const TAU=Math.PI*2
export const rgb=c=>new T.Color(c)
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
export function texture(w,h,draw,{wrap=false,alpha=false,aniso=4}={}){
  const cn=document.createElement('canvas')
  cn.width=w;cn.height=h
  draw(cn.getContext('2d',{alpha}),w,h)
  const map=new T.CanvasTexture(cn)
  map.colorSpace=T.SRGBColorSpace
  if(wrap)map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=aniso
  return map
}
export function shadowMap(){
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [f,a] of [[0,.92],[.34,.76],[.7,.26],[1,0]])g.addColorStop(f,'rgba(7,8,24,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  },{alpha:true})
}
export function lettering(label,fg='#fff',bg='#182136',accent=false,w=1024,h=128){
  return texture(w,h,c=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    if(accent){
      c.fillStyle=accent
      for(let i=0;i<3;i++){
        c.beginPath()
        const x=w*(i*.041+.02)
        c.moveTo(x,h);c.lineTo(x+w*.04,0);c.lineTo(x+w*.068,0);c.lineTo(x+w*.028,h);c.fill()
      }
    }
    c.font='italic 1000 '+h*.78+'px Arial Black, Arial, Yu Gothic, sans-serif'
    c.fillStyle=fg;c.textBaseline='middle';c.textAlign='center'
    c.fillText(label,w*(accent?.56:.5),h*.555,w*(accent?.77:.95))
  },{wrap:true})
}
// Each board is painted once. Fit the actual glyphs, including the dots
// and descender in AiDiy, so the same design works with local JP fonts.
const sponsorColors={
  brand:['#081c38','#ffffff','#53ffe2'],
  concept:['#111922','#e2ff47','#ffffff'],
  code:['#1645b4','#ffffff','#92faff'],
  space:['#281955','#ffffff','#bbabff'],
  paper:['#fffef4','#10234a','#00ab99'],
  race:['#c7193b','#ffffff','#ffcd48']
}
export function sponsorBoard(label,style='paper',compact=false){
  const [bg,ink,accent]=sponsorColors[style]
  const latin=/^[a-zA-Z +＋]+$/.test(label)
  return texture(1024,160,(c,w,h)=>{
    c.fillStyle=bg;c.fillRect(0,0,w,h)
    // Paired slashes echo the circuit's original SUZUKA boards.
    const edge=latin?118:54
    for(const x of [0,w]){
      c.save()
      c.translate(x,h/2)
      if(x)c.rotate(Math.PI)
      c.transform(1,0,-.31,1,0,0)
      c.fillStyle=accent
      c.fillRect(-30,-h/2,edge*.57+30,h)
      c.fillStyle=ink
      c.fillRect(edge*.7,-h/2,edge*.14,h)
      c.restore()
    }
    c.font=latin?'italic 1000 124px "Arial Black", Arial, sans-serif':
      '900 122px "Noto Sans JP", "Yu Gothic", Meiryo, "Hiragino Sans", sans-serif'
    // Use the strong full-width plus in Japanese copy and the Latin plus
    // in the large mark to keep the symbol aligned with the capitals.
    const text=latin?label.replace('＋','+'):label
    const m=c.measureText(text)
    const split=style==='brand'?2:style==='concept'?3:0
    const width=compact?w*.695:style==='brand'?w*.41:style==='concept'?w*.52:w-2*edge-48
    const sx=Math.min(1.53,width/m.width),sy=h*(latin?.74:.70)/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent||122)
    c.translate((w-sx*m.width)/2,(h+sy*(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent))/2)
    c.scale(sx,sy)
    c.fillStyle=ink
    if(split){
      const first=text.slice(0,split)
      c.fillText(first,0,0)
      c.fillStyle=accent
      c.fillText(text.slice(split),c.measureText(first).width,0)
    }else c.fillText(text,0,0)
  },{wrap:true,aniso:8})
}
export function surfaceTexture(base,grain,seed,size=512,asphalt=false){
  const rng=random(seed)
  return texture(size,size,c=>{
    const img=c.createImageData(size,size),data=img.data
    for(let i=0;i<data.length;i+=4){
      const n=(rng()+rng()-1)*grain
      for(let k=0;k<3;k++)data[i+k]=base[k]+n
      data[i+3]=255
    }
    c.putImageData(img,0,0)
    for(let i=0;i<size*7;i++){
      c.fillStyle=rng()>.5?'rgba(255,252,238,0.035)':'rgba(20,18,35,0.06)'
      c.fillRect(rng()*size,rng()*size,1+rng()*2,1+rng()*(asphalt?60:4))
    }
    if(asphalt){
      const g=c.createLinearGradient(0,0,size,0)
      for(let i=0;i<=32;i++)g.addColorStop(i/32,'rgba(21,17,31,'+(.06+.17*Math.exp(-(((i-16)/6)**2))+rng()*.06)+')')
      c.fillStyle=g;c.fillRect(0,0,size,size)
      for(let i=0;i<64;i++){
        const x=rng()*size
        c.fillStyle='rgba(8,5,11,0.05)'
        c.fillRect(x,0,rng()*3, size)
      }
    }
  },{wrap:true,aniso:8})
}
const cache=new Map()
function geometry(name,create){
  if(!cache.has(name))cache.set(name,create())
  return cache.get(name)
}
const unit=V(0,1,0)
const matProto=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
export class Batch {
  constructor(){
    this.pos=[];this.norm=[];this.col=[];this.uv=[];this.idx=[]
  }
  vertex(v,n,c,u=0,w=0){
    this.pos.push(v.x,v.y,v.z)
    this.norm.push(n.x,n.y,n.z)
    this.col.push(c.r,c.g,c.b)
    this.uv.push(u,w)
  }
  quad(a,b,c,d,color,uv=[0,0,1,1],normal){
    const i=this.pos.length/3
    const n=normal||b.clone().sub(a).cross(d.clone().sub(a)).normalize(),v=rgb(color)
    this.vertex(a,n,v,uv[0],uv[1]);this.vertex(b,n,v,uv[2],uv[1])
    this.vertex(c,n,v,uv[2],uv[3]);this.vertex(d,n,v,uv[0],uv[3])
    this.idx.push(i,i+1,i+2,i,i+2,i+3)
    return this
  }
  add(geo,center,size,color,rotation=null){
    const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[0,0,0])))
    const count=this.pos.length/3
    const {position:p,normal:n,uv}=geo.attributes
    const v=V(),dir=V(),co=rgb(color)
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).multiply(size).applyQuaternion(q).add(center)
      dir.fromBufferAttribute(n,i).divide(size).normalize().applyQuaternion(q)
      this.vertex(v,dir,co,uv?.getX(i)||0,uv?.getY(i)||0)
    }
    if(geo.index)for(let i=0;i<geo.index.count;i++)this.idx.push(count+geo.index.getX(i))
    else for(let i=0;i<p.count;i++)this.idx.push(count+i)
    return this
  }
  box(c,x,y,z,w,h,l,rot){
    return this.add(geometry('cube',()=>new T.BoxGeometry()),V(x,y,z),V(w,h,l),c,rot)
  }
  ball(c,x,y,z,w,h,l,rot,res=14){
    const g=geometry('ball'+res,()=>new T.SphereGeometry(1,res,Math.ceil(res*.67)))
    return this.add(g,V(x,y,z),V(w,h,l),c,rot)
  }
  tube(c,from,to,r,r2=r,res=10){
    const a=Array.isArray(from)?V(...from):from,b=Array.isArray(to)?V(...to):to
    const dir=b.clone().sub(a),len=dir.length()
    if(len<.00001)return this
    const q=new T.Quaternion().setFromUnitVectors(unit,dir.normalize())
    const ratio=r2/r,g=geometry('cyl'+res+'_'+ratio,()=>new T.CylinderGeometry(ratio,1,1,res))
    return this.add(g,a.clone().lerp(b,.5),V(r,len,r),c,q)
  }
  ring(c,x,y,z,r,t,rot=[0,Math.PI/2,0],seg=40,minor=8){
    const g=geometry('ring'+[seg,minor,r,t],()=>new T.TorusGeometry(r,t,minor,seg))
    return this.add(g,V(x,y,z),V(1,1,1),c,rot)
  }
  // Closed superelliptical sections along Z, useful for layered fairings and sewn leathers.
  loft(color,rows,power=.75,count=20){
    const start=this.pos.length/3,segments=[]
    const pow=x=>Math.sign(x)*Math.abs(x)**power
    for(let j=0;j<rows.length;j++){
      const [z,y,w,h,x=0]=rows[j]
      const row=[]
      for(let i=0;i<count;i++){
        const a=i/count*TAU
        row.push(V(x+w*pow(Math.cos(a)),y+h*pow(Math.sin(a)),z))
      }
      segments.push(row)
    }
    segments.forEach((row,j)=>row.forEach((pt,i)=>{
      const across=row[(i+1)%count].clone().sub(row[(i+count-1)%count])
      const along=segments[Math.min(j+1,rows.length-1)][i].clone().sub(segments[Math.max(j-1,0)][i])
      this.vertex(pt,across.cross(along).normalize(),rgb(color),i/count,j/(rows.length-1))
      const a=start+j*count+i,b=start+j*count+(i+1)%count
      if(j)this.idx.push(a-count,b-count,b,a-count,b,a)
    }))
    for(let i=2;i<count;i++){
      const e=start+(rows.length-1)*count
      this.idx.push(start,start+i,start+i-1,e,e+i-1,e+i)
    }
    return this
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx)
    return g
  }
  build(parent,material=matProto(),cast=false,receive=true){
    if(!this.idx.length)return
    const mesh=new T.Mesh(this.geometry(),material)
    mesh.castShadow=cast;mesh.receiveShadow=receive
    parent.add(mesh)
    return mesh
  }
}
export const basic=(map,opts={})=>new T.MeshBasicMaterial({map,side:T.DoubleSide,...opts})
export const lambert=(map,opts={})=>new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,...opts})
export const phong=(shininess=50,specular='#666666',opts={})=>new T.MeshPhongMaterial({shininess,specular,vertexColors:true,side:T.DoubleSide,...opts})
export function plane(parent,mat,x,y,z,w,h,angle=[0,0,0]){
  const mesh=new T.Mesh(geometry('panel',()=>new T.PlaneGeometry()),mat)
  mesh.scale.set(w,h,1);mesh.position.set(x,y,z);mesh.rotation.set(...angle)
  parent.add(mesh);return mesh
}
export function trackGroup(parent,p){
  const g=group(parent,p.x,p.y,p.z)
  g.rotation.set(Math.atan(p.grade),p.yaw,Math.atan(p.bank),'YXZ')
  return g
}
