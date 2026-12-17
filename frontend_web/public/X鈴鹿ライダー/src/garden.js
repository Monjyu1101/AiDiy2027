import * as T from 'three'
import {random,clamp,locate,road,wrap,over,delta} from './track.js'
import {Batch,V,texture,TAU,lambert,basic,shadowMap,rgb} from './art.js'
import {trees} from './assets.js'

// Layered cutouts are drawn once, then reused by the trackside groves.
function foliageAtlas(){
  const rng=random(7383),n=512
  return texture(n*4,n*2,c=>{
    function branch(x,y,a,h,r,w=1){
      const dx=x+Math.cos(a)*h,dy=y-Math.sin(a)*h
      c.lineWidth=r;c.lineCap='round';c.strokeStyle=w===1?'#563949':'#82595a'
      c.beginPath();c.moveTo(x,y);c.lineTo(dx,dy);c.stroke()
      if(r>3){
        branch(dx,dy,a-.2+rng()*.59,h*.72,r*.66)
        branch(dx,dy,a+.11-rng()*.63,h*.65,r*.52)
      }
    }
    function clump(x,y,r,palette){
      const {dark,mid,light,hi}=palette
      const bright=rng()
      function dot(x,y,w,h,color){
        c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill()
      }
      dot(x,y,r*.82,r*.68,dark)
      for(let j=0;j<24;j++){
        const a=rng()*TAU
        dot(x+Math.cos(a)*r*.84,y+Math.sin(a)*r*.64,r*.29,r*.24,dark)
      }
      for(let i=0;i<100;i++){
        const a=rng()*TAU,l=r*Math.sqrt(rng()),dx=Math.sin(a)*l,dy=Math.cos(a)*l*.83
        const tone=clamp(.53-dy/r*.51+dx/r*.09+bright*.14+rng()*.33-.19,0,1)
        const col=tone>.91?hi:tone>.64?light:tone>.29?mid:dark
        dot(x+dx,y+dy,r*.23,r*.13,col)
        for(let j=0;j<7;j++){
          c.fillStyle=rng()<.15?hi:col
          c.fillRect(x+dx+(rng()-.5)*r*.73,y+dy+(rng()-.5)*r*.46,1+rng()*4,1+rng()*4)
        }
      }
    }
    for(let type=0;type<8;type++){
      c.save()
      c.translate(type%4*n,Math.floor(type/4)*n)
      c.beginPath();c.rect(1,1,n-2,n-2);c.clip()
      const pal=[
        ['#a6476b','#df7794','#ffacc4','#ffe1ea'],['#bf6383','#ea91b4','#ffc2d9','#fff1ec'],
        ['#244834','#44713c','#75a542','#abcb5c'],['#143f36','#2c6540','#52904b','#81b455'],
        ['#123237','#265249','#397349','#75a153'],['#1a3538','#2a5640','#438954','#7fb468'],
        ['#406927','#7c8d24','#c89926','#ffe77e'],['#1f4837','#387339','#72a842','#b9d95c']
      ][type]
      const palette={dark:pal[0],mid:pal[1],light:pal[2],hi:pal[3]}
      if(type<6){
        const x=232+rng()*43
        branch(256,512,1.59,128,21)
        for(let j=0;j<11;j++)branch(x,417-rng()*73,.68+1.75*rng(),74,6+rng()*6)
        if(type>=4){
          for(let k=0;k<17;k++){
            const y=406-k*21
            for(let s of [-1,1])clump(256+s*rng()*y*.16,y,19+y*.15,palette)
          }
        }else{
          for(let i=0;i<38;i++){
            const a=i*2.4,r=Math.sqrt(rng())
            clump(256+Math.cos(a)*r*171,211+Math.sin(a)*r*125,36+rng()*38,palette)
          }
        }
      }else{
        for(let i=0;i<24;i++){
          clump(40+rng()*436,245+rng()*198,35+rng()*48,palette)
        }
        for(let i=0;i<1500;i++){
          const x=rng()*512,y=265+rng()*239
          c.fillStyle=['#518530','#679b41','#a1b741','#466b36'][Math.floor(rng()*4)]
          c.fillRect(x,y,3,38+rng()*42)
          c.fillStyle=type===6?'#ffcf42':rng()>.4?'#fff0ee':'#e985bb'
          c.fillRect(x,y,8+rng()*8,5+rng()*9)
        }
      }
      c.restore()
    }
  },{alpha:true})
}
export function garden(parent,sampler){
  const atlas=foliageAtlas()
  const treeMat=lambert(atlas,{alphaTest:.44,shadowSide:T.DoubleSide})
  const canopyMat=lambert(trees,{alphaTest:.45,shadowSide:T.DoubleSide})
  treeMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal *= faceDirection;')
  }
  treeMat.alphaToCoverage=true
  canopyMat.onBeforeCompile=treeMat.onBeforeCompile
  canopyMat.alphaToCoverage=true
  const shadow=basic(shadowMap(),{transparent:true,depthWrite:false,opacity:.6})
  const rng=random(53947)
  const groups=new Map()
  function chunk(x,z,near,painted){
    const id=Math.floor(x/156)+Math.floor(z/156)*128+Number(near)*10000+Number(painted)*30000
    if(!groups.has(id))groups.set(id,{leaves:new Batch(),sha:new Batch(),near,painted})
    return groups.get(id)
  }
  function tree(x,z,y,h,variant,detailed){
    const painted=variant<4
    const {leaves,sha}=chunk(x,z,detailed,painted)
    const r=h*(variant===4||variant===5?.32:.49)
    const a=rng()*TAU
    const u=variant%4/4,v=variant<4?.5:0
    const tone=rgb(variant===1?'#ffd4dc':variant===3?'#adcac1':'#ffffff').multiplyScalar(.76+rng()*.28)
    for(let i=0;i<(detailed?3:2);i++){
      const t=a+i*Math.PI/(detailed?3:2),dx=Math.cos(t)*r,dz=Math.sin(t)*r
      const left=variant<2?.001:.474,right=variant<2?.462:.999
      const uv=painted?[i===1?right:left,.013,i===1?left:right,.983]:[u+.001,v+.002,u+.249,v+.498]
      const dh=i===0?1:i===1?.88:.79
      leaves.quad(V(x-dx,y,z-dz),V(x+dx,y,z+dz),V(x+dx,y+h*dh,z+dz),V(x-dx,y+h*dh,z-dz),tone,uv,V(.09,.982,.1))
    }
    if(detailed&&variant<6)sha.quad(V(x-r,y+.22,z+r),V(x+r,y+.22,z+r),V(x+r,y+.22,z-r),V(x-r,y+.22,z-r),'#fff')
  }
  const isPink=s=>s>4930||s<410||s>848&&s<1050||s>1510&&s<1830||s>2460&&s<2980
  for(let i=0;i<4300;i++){
    const x=rng()*2530-1265,z=rng()*992-428
    const p=sampler(x,z)
    if(p.dist<41||p.height<1||Math.abs(delta(p.s,0))<240&&p.dist<110||z< -335&&x<970)continue
    const pink=isPink(p.s)&&p.dist<91&&rng()>.46
    const type=(pink?0:Math.sin(x*.03-z*.021)>.2?4:2)+Math.floor(rng()*2)
    tree(x,z,p.height-1.1,11+rng()*15,type,false)
  }
  for(let s=0;s<5821;s+=6.2+rng()*6.8){
    for(let k of [-1,1]){
      if(Math.abs(delta(s,0))<233||Math.abs(delta(s,over))<77)continue
      if(k===1&&s>3690&&s<4550)continue
      if(k===-1&&s>5170&&s<5510)continue
      const pos=locate(s,(22+rng()*13)*k),p=sampler(pos.x,pos.z)
      if(p.dist<19)continue
      const pink=isPink(s)&&rng()>.18
      const type=(pink?0:rng()>.68?4:2)+Math.floor(rng()*2)
      const h=(pink?9+rng()*5:8+rng()*12)*(s>5480&&s<5590?.7:1)
      tree(pos.x,pos.z,p.height-.8,h,type,true)
    }
  }
  for(let s=0;s<5821;s+=3){
    const k=Math.sin(s*.031)>0?1:-1
    if(Math.abs(delta(s,0))<255||Math.abs(delta(s,over))<90||Math.cos(s*.027)>.28)continue
    const p=locate(s,20.6*k)
    if(sampler(p.x,p.z).dist<17)continue
    tree(p.x,p.z,p.y-1,3.1+rng()*1.7,isPink(s)?7:6,true)
  }
  const grove=[]
  for(const {leaves,sha,near,painted} of groups.values()){
    const o=leaves.build(parent,painted?canopyMat:treeMat,near,false)
    o.geometry.computeBoundingSphere()
    const a=sha.build(parent,shadow,false,false)
    grove.push({mesh:o,ao:a,loc:o.geometry.boundingSphere.center,near})
  }
  return (eye,tier)=>{
    for(const {mesh,ao,loc,near} of grove){
      const d=eye.distanceToSquared(loc)
      mesh.visible=d<(tier===0?390000:660000)
      mesh.castShadow=near&&d<35000
      if(ao)ao.visible=d<35000
    }
  }
}
