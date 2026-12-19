import * as T from '../three.js'
import {random,clamp,locate,road,frame,over,under,delta,LENGTH} from '../sim/track.js'
import {Batch,V,texture,TAU,lambert,rgb} from './art.js'
import {stoneTexture} from './earth.js'
import {trees} from './assets.js'
import {bankHeight} from './course.js'

// Branchlets are baked once into a small atlas. Far silhouettes cost two
// crossed quads each. Close trees have tapering trunks and a third crown.
function conifers(){
  const rng=random(5771)
  return texture(1536,1024,c=>{
    // Needles on a sprig share three widths and one color. Draw each
    // width once, keeping the original seeded placement of every needle.
    function twig(x,y,d,l,depth,paths){
      const a=x+Math.cos(d)*l,b=y+Math.sin(d)*l
      paths[depth].moveTo(x,y);paths[depth].lineTo(a,b)
      if(depth===0)return
      for(let j=0;j<6;j++){
        const f=rng()*.9+.1
        twig(x+f*(a-x),y+f*(b-y),d+(j%2?-1:1)*(.4+rng()*.89),l*(1-f*.64)*(.38+.25*rng()),depth-1,paths)
      }
    }
    for(let k=0;k<3;k++){
      c.save();c.translate(k*512,0);c.beginPath();c.rect(0,0,512,1024);c.clip()
      const bark=c.createLinearGradient(241,0,271,0)
      bark.addColorStop(0,'#251f1c');bark.addColorStop(.63,'#584026');bark.addColorStop(1,'#95663c')
      c.fillStyle=bark;c.beginPath();c.moveTo(237,1024);c.lineTo(256,19);c.lineTo(276,1024);c.fill()
      const palette=[['#132d25','#1f4128','#315936','#538138','#92a642'],['#142d25','#1a3a30','#214b38','#3e734b','#759649'],['#1e3423','#374e22','#516d27','#82942d','#b5b945']][k]
      const bottom=[812,712,900][k]
      for(let y=bottom;y>20;y-=5+rng()*6){
        const u=y/bottom
        const span=(k===1?161:176)*u**.73+10
        for(let j=0;j<6;j++){
          const dx=(j%2?1:-1)*span*(.27+rng()*.92)
          const dy=Math.abs(dx)*(.07+.47*rng())+rng()*18
          const x=256+dx,h=y+dy
          const tone=clamp(Math.floor(rng()*1.9+1.13+dx*.0046-u),0,3)
          c.strokeStyle=palette[tone];c.lineWidth=5;c.beginPath();c.moveTo(256,y);c.lineTo(x,h);c.stroke()
          for(let n=0;n<11;n++){
            const f=n/11
            c.strokeStyle=palette[clamp(tone+Number(rng()>.75)+Number(f>.87),0,4)]
            const paths=[new Path2D(),new Path2D(),new Path2D()]
            twig(256+dx*f,y+f*dy,Math.sign(dx)*(rng()*.93+.39)+Math.PI/2,
              (10+32*rng())*(1-.37*f)*(.4+u*.91),2,paths)
            for(let depth=2;depth>=0;depth--){
              c.lineWidth=depth*1.7+.8
              c.stroke(paths[depth])
            }
          }
        }
      }
      c.restore()
    }
  },{alpha:true})
}
function grassAtlas(){
  return texture(512,256,c=>{
    const rng=random(15244)
    for(let j=0;j<1700;j++){
      const x=rng()*512,y=254-rng()*22
      const h=(16+rng()**2*206)*Math.min(x/98,(512-x)/98,.86+.14*Math.cos(x*.05))
      c.fillStyle=['#4b5e22','#96a43b','#c6b747','#335228','#a6b450','#486322'][j%6]
      c.beginPath();c.moveTo(x-5,y+25);c.lineTo(x+(rng()-.5)*h*.89,y-h);c.lineTo(x+4,y+26);c.fill()
      if(j%18===0){c.fillStyle='#ffd66d';c.fillRect(x,y-h*.79,7,8)}
    }
  },{alpha:true})
}
function brushAtlas(){
  const rng=random(1337)
  return texture(512,256,c=>{
    for(let i=0;i<68;i++){
      const base=83+rng()*346,angle=-1.57+(rng()-.5)*2.3
      const height=Math.min(56+rng()*180,(Math.cos(angle)>0?484-base:base-28)/Math.abs(Math.cos(angle)))
      const color=['#2c481f','#213c22','#4f712f','#3b5b27','#789433','#9baf42'][Math.floor(i/12)]
      c.strokeStyle=color;c.lineWidth=3
      const point=t=>[base+Math.cos(angle)*height*t,264+height*Math.sin(angle)*t+58*t*t]
      c.beginPath();c.moveTo(...point(0))
      for(let j=1;j<=14;j++)c.lineTo(...point(j/14))
      c.stroke()
      for(let j=1;j<=20;j++){
        const t=j/20,[x,y]=point(t)
        const length=(20+rng()*27)*Math.sin(t*Math.PI)**.69
        for(const k of [-1,1]){
          c.fillStyle=rng()<.4?'#678532':color
          c.beginPath();c.ellipse(x+k*length*.36,y-6,length*.52,1.9+rng()*3.65,-k*.52,0,TAU)
          c.fill()
          c.beginPath();c.moveTo(x,y-2);c.lineTo(x+k*length*.72,y-14)
          c.strokeStyle='rgba(231,236,131,.31)';c.lineWidth=1;c.stroke()
        }
      }
    }
    const shadow=c.createLinearGradient(0,123,0,256)
    shadow.addColorStop(0,'rgba(9,29,11,0)');shadow.addColorStop(1,'rgba(9,29,11,.76)')
    c.globalCompositeOperation='source-atop'
    c.fillStyle=shadow;c.fillRect(0,0,512,256)
  },{alpha:true})
}
export function forest(parent,sampler){
  const firs=lambert(conifers(),{alphaTest:.43}),oak=lambert(trees,{alphaTest:.47})
  const grass=lambert(grassAtlas(),{alphaTest:.46})
  const brush=lambert(brushAtlas(),{alphaTest:.43})
  const stone=lambert(stoneTexture())
  const rigid=lambert(null)
  for(const m of [firs,oak,grass,brush]){
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal *= faceDirection;')
    }
    m.alphaToCoverage=true
  }
  const rng=random(27743),groups=new Map(),up=V(.03,.997,.08)
  function chunk(x,z,mat){
    const id=Math.floor(x/96)+Math.floor(z/96)*128+mat.id*100000
    if(!groups.has(id))groups.set(id,{mat,b:new Batch()})
    return groups.get(id).b
  }
  function tree(x,z,y,h,type,close){
    const broad=type===3,mat=broad?oak:firs
    const atlas=chunk(x,z,mat)
    const r=h*(broad?.476:.257),a=rng()*TAU
    const tone=rgb(broad?'#d1dfa2':'#fff6e3').multiplyScalar((close?.76:.54)+rng()*.32)
    const n=close?3:2
    for(let j=0;j<n;j++){
      const theta=a+j*Math.PI/n,dx=r*Math.cos(theta),dz=r*Math.sin(theta)
      const u=broad?.474:type/3+.002,U=broad?.999:(type+1)/3-.001
      const top=y+h*(1-j*.061)
      atlas.quad(V(x-dx,y,z-dz),V(x+dx,y,z+dz),V(x+dx,top,z+dz),V(x-dx,top,z-dz),tone,[j===1?U:u,.007,j===1?u:U,.995],up)
    }
    if(close&&h>7){
      const trunk=chunk(x,z,rigid)
      trunk.tube(broad?'#483829':'#563c2b',[x,y-1.8,z],[x,y+h*.55,z],h*.0145,h*.0055,6)
    }
  }
  for(let s=0;s<LENGTH;s+=2.9+rng()*3.9){
    for(const k of [-1,1]){
      if(Math.abs(delta(s,over))<73||Math.abs(delta(s,under))<27)continue
      const p=road(s),setback=5.35+rng()*4.4,dist=p.width+setback
      const pos=locate(s,dist*k)
      if(sampler(pos.x,pos.z).dist<9.9)continue
      const y=pos.y+bankHeight(s,k)-1.01
      const glade=Math.sin(s*.0057+k*1.95)
      const broad=rng()>(glade>.24?.44:.93)
      const type=broad?3:rng()>.87?2:rng()>.42?1:0
      const h=(broad?9:13)+rng()*(broad?8:14)
      tree(pos.x,pos.z,y,h,type,true)
      if(rng()>.21){
        const q=locate(s+1,k*(p.width+3.88),bankHeight(s,k)*.43-.19)
        tree(q.x,q.z,q.y,2.2+rng()*3.1,rng()>.63?3:2,false)
      }
    }
  }
  for(let i=0;i<20900;i++){
    const x=rng()*2450-1225,z=rng()*1110-530
    const p=sampler(x,z)
    if(p.dist<17)continue
    const type=Math.sin(x*.016-z*.008)>.47&&rng()>.4?3:rng()>.68?1:0
    tree(x,z,p.height-1.55,12+rng()*20,type,false)
  }
  const rock=new T.DodecahedronGeometry(1,0)
  const face=new T.IcosahedronGeometry(1,1)
  const pos=face.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const r=.96+.14*Math.sin(5*x+3*z+y)+.085*Math.cos(7*y+2*x)
    pos.setXYZ(i,x*r+.14*y,y*r,z*r-.12*x)
  }
  face.computeVertexNormals()
  for(let s=0;s<LENGTH;s+=.82+rng()*1.13){
    if(Math.abs(delta(s,over))<68)continue
    for(const k of [-1,1]){
      const p=road(s),size=.28+rng()**2*.92
      const d=p.width+.8+rng()*1.85
      const q=locate(s,d*k,-.061)
      const patch=chunk(q.x,q.z,grass)
      const tone=rgb('#ffe7b4').multiplyScalar(.6+rng()*.62)
      for(let j=0;j<2;j++){
        const a=rng()*3.14,dx=Math.cos(a)*size*1.63,dz=Math.sin(a)*size*1.63
        patch.quad(V(q.x-dx,q.y-.15,q.z-dz),V(q.x+dx,q.y-.15,q.z+dz),V(q.x+dx,q.y+size,q.z+dz),V(q.x-dx,q.y+size,q.z-dz),tone,undefined,up)
      }
      if(rng()>.71){
        const tall=rng()>.86
        const r=locate(s,(p.width+(tall?3.19:1.02)+rng())*k,.017)
        const a=(tall?.81:.12)*(.55+rng())
        chunk(r.x,r.z,rigid).add(rock,r,V(a,a*.76,a*1.46),rng()>.5?'#736248':'#796c59',[0,rng()*TAU,.25])
      }
    }
  }
  // Gravel cuts, small ferns, occasional scree and stacked trunks vary the
  // silhouette of the hillside without placing obstacles on the racing line.
  for(let s=0;s<LENGTH;s+=1.36+rng()*.9){
    if(Math.abs(delta(s,over))<79||Math.abs(delta(s,under))<18)continue
    const p=frame(s)
    for(const k of [-1,1]){
      const bank=bankHeight(s,k),patch=Math.sin(s*.071+k*4)
      const rockFace=bank>1.2&&Math.sin(s*.023+2*k)>.13
      const x=2.54+rng()*3.3
      const q=locate(s,(p.width+x)*k,bank*(x-2.55)/3.25)
      if(rockFace&&rng()>.17){
        const base=locate(s,(p.width+4.64+rng()*.78)*k,bank*.38)
        const c=rgb(rng()>.48?'#877863':'#6d6456').multiplyScalar(.63+.4*rng())
        const h=bank*.39+rng()*.76
        chunk(base.x,base.z,stone).add(face,base,V(.78+rng()*.97,h,.73+rng()*1.37),c,
          [rng()*1.16,p.yaw+rng()*1.58,-k*.27])
      }
      if(patch>-.68||bank>1.45){
        const h=(.84+rng()**2*1.75)*(rockFace?.68:1),d=h*.92
        const b=chunk(q.x,q.z,brush)
        // Root each side of the frond in the bank even on steep cuts.
        const foot=(dx,dz)=>{
          const along=dx*p.tx+dz*p.tz,across=-dx*p.tz+dz*p.tx
          const f=clamp((x+k*across-2.55)/3.25,0,1)
          return q.y+p.grade*along+p.bank*across+f*bankHeight(s+along,k)-bank*(x-2.55)/3.25
        }
        for(let j=0;j<3;j++){
          const angle=j*1.041+s,dx=d*Math.sin(angle),dz=d*Math.cos(angle)
          const c=rgb('#ecefb6').multiplyScalar(.57+rng()*.53)
          const l=foot(-dx,-dz),r=foot(dx,dz)
          const sink=.22+h*.15+Math.max(0,(l+r)*.5-q.y)
          b.quad(V(q.x-dx,l-sink,q.z-dz),V(q.x+dx,r-sink,q.z+dz),V(q.x+dx,r+h,q.z+dz),V(q.x-dx,l+h,q.z-dz),c,undefined,up)
        }
      }
    }
  }
  for(const [start,k] of [[52,1],[306,-1],[849,-1],[1325,1],[1886,-1],[2540,1],[3120,-1],[3580,1],[4090,1],[4462,-1],[5030,1],[5555,-1]]){
    const w=road(start).width+3.72
    for(let j=0;j<3;j++){
      const s=start+7.31*j
      const at=(off,y,t)=>locate(s+t,(w+off)*k,bankHeight(s+t,k)*.39+y)
      const pos=at(0,0,0),stack=chunk(pos.x,pos.z,rigid)
      for(let level=0;level<3;level++)for(let i=0;i<4-level;i++){
        const x=(i+.5*level)*.458-.58,y=.13+level*.386
        const z=rng()*.46
        stack.tube(i%2?'#56351e':'#64432d',at(x,y,z-3),at(x,y,z+3),.231,.213,8)
        for(const e of [-1,1]){
          stack.tube('#dcaf77',at(x,y,z+e*3),at(x,y,z+e*3.019),.191,.191,9)
          stack.tube('#b88557',at(x,y,z+e*3.019),at(x,y,z+e*3.022),.118,.117,8)
        }
      }
    }
  }
  const all=[]
  for(const {mat,b} of groups.values()){
    const o=b.build(parent,mat,false,false)
    o.geometry.computeBoundingSphere()
    all.push({o,loc:o.geometry.boundingSphere.center,limit:mat===grass||mat===brush?151:mat===rigid||mat===stone?205:395})
  }
  return (eye,tier)=>{
    for(const {o,loc,limit} of all)o.visible=eye.distanceToSquared(loc)<(limit+(tier===2?56:tier===0&&limit===395?-64:0))**2
  }
}
