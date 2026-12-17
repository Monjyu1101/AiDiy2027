import * as T from 'three'
import {road,frame,wrap,delta,clamp,mix,smooth,over,under,LENGTH,segment,sections,random,locate} from './track.js'
import {Batch,V,lambert,phong,basic,texture,lettering,plane,trackGroup,surfaceTexture,group,rgb} from './art.js'

const deck=s=>Math.abs(delta(s,over))<64
const pit=s=>Math.abs(delta(s,0))<218
const tint='#ffffff'
function terrainSampler(){
  const slots=new Map(),spacing=45
  for(let s=0;s<LENGTH;s+=7){
    const p=road(s),gx=Math.floor(p.x/spacing),gz=Math.floor(p.z/spacing)
    for(let i=gx-2;i<=gx+2;i++)for(let j=gz-2;j<=gz+2;j++){
      const k=i+j*128
      if(!slots.has(k))slots.set(k,[])
      slots.get(k).push({p,s})
    }
  }
  return (x,z)=>{
    const row=slots.get(Math.floor(x/spacing)+128*Math.floor(z/spacing))
    let dist=1e9,alt=1e9,height=0,s=0
    if(row)for(const item of row){
      const p=item.p,ds=(p.x-x)**2+(p.z-z)**2
      if(ds<dist){dist=ds;s=item.s}
      if(ds<alt&&!deck(item.s)){
        alt=ds;height=p.y+clamp((x-p.x)*-p.tz+(z-p.z)*p.tx,-14,14)*p.bank
      }
    }
    const d=Math.sqrt(alt),slope=smooth((d-15)/56)
    const hills=14+9*Math.sin(x*.013+z*.006)+5*Math.sin(z*.021)+4*Math.sin(x*.031-z*.017)
    height=mix(height-.85,hills,slope)
    height-=smooth((-z-339)/80)*53*slope
    return {dist:Math.sqrt(dist),s,height}
  }
}
export function ground(parent){
  const sampler=terrainSampler()
  const field=surfaceTexture([226,235,217],84,39)
  field.repeat.set(9,9)
  const surface=lambert(field,{side:T.FrontSide})
  const rng=random(695)
  const tiles=[]
  for(let a=-7;a<7;a++)for(let b=-3;b<3;b++){
  const geo=new T.PlaneGeometry(210,210,30,30)
  geo.rotateX(-Math.PI/2)
  geo.translate(a*210+105,0,b*210+105)
  const pts=geo.attributes.position,colors=[]
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),z=pts.getZ(i)
    const v=sampler(x,z)
    const p=road(v.s),across=(x-p.x)*-p.tz+(z-p.z)*p.tx
    const cut=v.s>4150&&v.s<4455&&across<0?10*smooth((-across-3)/9):0
    pts.setY(i,v.height-cut)
    const c=rgb('#73ad51').lerp(rgb('#b0c951'),clamp(.28+.26*Math.sin(x*.039+z*.071)+.22*rng(),0,1))
    colors.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,surface)
  mesh.receiveShadow=true
  parent.add(mesh)
  geo.computeBoundingSphere()
  tiles.push(mesh)
  }
  sampler.update=eye=>{
    for(const m of tiles)m.visible=eye.distanceToSquared(m.geometry.boundingSphere.center)<840**2
  }
  return sampler
}
function fenceMap(){
  return texture(256,128,c=>{
    c.clearRect(0,0,256,128);c.strokeStyle='#526071';c.lineWidth=1.5
    c.beginPath()
    for(let i=-10;i<=26;i++){
      c.moveTo(i*16,0);c.lineTo(i*16+128,128)
      c.moveTo(i*16,0);c.lineTo(i*16-128,128)
    }
    c.stroke()
    c.fillStyle='#46505f';c.fillRect(0,0,4,128);c.fillRect(0,0,256,3);c.fillRect(0,124,256,4)
  },{alpha:true,wrap:true})
}
const point=(p,x,y)=>V(p.x-p.tz*x,p.y+x*p.bank+y,p.z+p.tx*x)
const railing=(p,k)=>{
  let dist=17.5
  if(pit(p.s))dist=k===1?11.3:15.8
  if(p.k*k>.023)dist=13.45
  if(deck(p.s)||Math.abs(delta(p.s,under))<35)dist=13.3
  if(k===-1&&((p.s>3120&&p.s<3370)||(p.s>4180&&p.s<4425)))dist=12.32
  return dist
}
function band(batch,p,q,l,r,L,R,h1,h2,tone,uv){
  batch.quad(point(p,l,h1),point(p,r,h2),point(q,R,h2),point(q,L,h1),tone,uv)
}
export function roads(parent){
  const asphalt=surfaceTexture([94,94,103],42,5,1024,true)
  const roadMat=phong(21,'#49454b',{map:asphalt,side:T.FrontSide})
  const vergeMat=lambert(surfaceTexture([227,231,219],87,17))
  const edgeMat=lambert(null)
  const fenceMat=lambert(fenceMap(),{alphaTest:.32,transparent:false})
  const signMat=lambert(lettering('SUZUKA RIDER','#ffffff','#12263c','#d4fa36'))
  const rng=random(166)
  const row=[]
  for(let s=0;s<LENGTH;s+=2){
    const p=frame(s);p.s=s
    row.push(p)
  }
  row.push({...row[0],s:LENGTH})
  for(let side of [-1,1]){
    const a=row.map(p=>railing(p,side))
    for(let i=0;i<row.length;i++){
      let r=0
      for(let j=-9;j<=9;j++)r+=a[wrap(i+j,row.length-1)]/19
      row[i]['r'+side]=r
    }
  }
  const roadColors=[rgb('#ffffff'),rgb('#eae7ef'),rgb('#cecade')]
  for(let start=0;start<row.length-1;start+=100){
    const tarmac=new Batch(),edges=new Batch(),ground=new Batch(),mesh=new Batch(),banner=new Batch()
    for(let i=start;i<Math.min(row.length-1,start+100);i++){
      const p=row[i],q=row[i+1],w=p.width,u=q.width,s=p.s
      const cross=Math.abs(delta(s,under))
      const shadow=smooth((cross-10)/15)
      const c=rgb(tint).multiplyScalar(.55+.45*shadow)
      band(tarmac,p,q,-w,w,-u,u,0,0,c,[0,s/18,1,q.s/18])
      for(let side of [-1,1]){
        const left=side<0
        const a=w*side,b=u*side,ra=p['r'+side]*side,rb=q['r'+side]*side
        const carves=p.k*side>.0021||Math.abs(road(s+16).k)>.005||Math.abs(road(s-16).k)>.005
        const to=(a,b)=>left?[b,a]:[a,b]
        band(edges,p,q,...to(a-side*.24,a),...to(b-side*.24,b),.009,.009,'#fffdf2')
        const strip=(from,to,h1,h2,color)=>{
          const x=a+from*side,y=a+to*side
          band(edges,p,q,x,y,b+from*side,b+to*side,h1,h2,color)
        }
        if(carves){
          strip(0,1.16,0,.064,i%3===0?'#fff6eb':'#eb2635')
          strip(1.16,1.32,.064,0,i%3===0?'#d3ceb9':'#b31831')
          strip(1.32,2.1,0,0,'#159973')
        }else strip(0,2.1,0,-.009,pit(s)?'#73757b':'#508934')
        const gravel=p.k*side<-.0027
        band(ground,p,q,a+2.1*side,ra,b+2.1*side,rb,-.009,-.03,
          pit(s)||deck(s)?'#8a8d97':gravel?'#e6c097':i%12<6?'#92bd54':'#84b451',[0,s/8,1,q.s/8])
        const retaining=s>4180&&s<4425&&side===-1
        if(!deck(s)&&!retaining){
          band(ground,p,q,ra,ra+side*8,rb,rb+side*8,-.03,-2.2,'#8bbb51',[0,s/9,1,q.s/9])
        }
        const concrete=deck(s)||pit(s)||cross<40
        const color=concrete?'#ccd1cd':['#ebeee1','#eb3044','#f3f4ed','#1d9866'][Math.floor(i/4)%4]
        const wall=(batch,y1,y2,dx,tone,uv)=>{
          const a1=point(p,ra+dx*side,y1),a2=point(q,rb+dx*side,y1),a3=point(q,rb+dx*side,y2),a4=point(p,ra+dx*side,y2)
          if(left)batch.quad(a1,a2,a3,a4,tone,uv)
          else batch.quad(a2,a1,a4,a3,tone,uv)
        }
        wall(edges,-.88,1.16,.04,color)
        if(retaining){
          wall(edges,-10.4,.12,.43,i%2?'#969899':'#999c9e')
          wall(edges,-.72,-.05,.49,'#545d66')
          wall(edges,-3.71,-3.49,.46,'#889195')
        }
        wall(edges,-.04,.19,0,'#434856')
        band(edges,p,q,ra,ra+side*.48,rb,rb+side*.48,1.16,1.16,'#ede9d9')
        if(!deck(s) && (pit(s)||i%130<51||carves)&&!(s>3640&&s<4480&&side===1)&&!(s>5470&&s<5600)){
          wall(mesh,1.14,pit(s)?4.5:3.7,.19,tint,[0,0,.5,1])
          if(i%3===0)edges.tube('#445368',point(p,ra+side*.2,1.1),point(p,ra+side*.2,pit(s)?4.6:3.84),.054,.051,5)
        }
        if(i%60<16||pit(s)&&i%8<4){
          const j=left?i%4:3-i%4
          wall(banner,.21,1.15,-.019,tint,[j/4,0,(j+1)/4,1])
        }
        if(i%4===0&&!concrete)wall(edges,.29,.67,-.024,'#f8face')
        if(deck(s)){
          wall(edges,-2.34,.02,.31,'#667786')
          band(edges,p,q,0,ra+side*.32,0,rb+side*.32,-2.31,-2.31,'#27303b')
          wall(edges,-1.93,-1.56,.35,'#2a9996')
        }
      }
    }
    tarmac.build(parent,roadMat);ground.build(parent,vergeMat)
    edges.build(parent,edgeMat,true);mesh.build(parent,fenceMat);banner.build(parent,signMat)
  }
  const detail=new Batch()
  const tile=(s,x,w,len,c,h=.024)=>{
    const p=frame(s),q=frame(s+len)
    band(detail,p,q,x,x+w,x,x+w,h,h,c)
  }
  for(let i=0;i<32;i++)for(let j=0;j<2;j++)tile(0+j*.5,i*.5-8,.5,.5,(i+j)%2?'#faf9f2':'#181c26')
  for(let i=0;i<33;i++){
    const x=[-3,0,3][i%3],s=39-5.5*i
    tile(s,x-.8,1.6,.1,'#f3f3e8')
    for(let j of [-.8,.72])tile(s-1,x+j,.08,1,'#f3f3e8')
    tile(s+.14,x-.34,.68,.065,'#eaba42')
  }
  for(let m of [478,607,913,1214,1541,2107,2259,2720,3021,3630,3781,4782,5210]){
    for(let j=0;j<22;j++){
      let start=m-rng()*93-4,d=(rng()-.5)*8
      const w=.05+rng()*.14
      for(let k=0;k<13;k++){
        const end=start+1.7,r=road(start),rn=road(end)
        const dx=d+(rn.line-r.line)*.48+rng()*.021
        band(detail,frame(start),frame(end),d,d+w,dx,dx+w,.014,.014,rng()>.6?'#494851':'#505058')
        start=end;d=dx
      }
    }
  }
  detail.build(parent,edgeMat)
  // Distance boards, apex markers, bridge abutments
  const boards=Object.fromEntries([50,100,150,200].map(m=>[m,basic(lettering(String(m),'#162036','#fffffb',false,256,128))]))
  for(let [s,side,range] of [[465,-1,200],[903,1,100],[2104,-1,150],[2246,-1,50],[2710,1,100],[3000,-1,100],[3620,1,150],[4782,1,200],[5210,-1,200]]){
    for(let i=50;i<=range;i+=50){
      const g=trackGroup(parent,frame(s-i))
      plane(g,boards[i],side*10.9,1.13,0,2.4,1.2,[0,-side*.17,0])
      new Batch().box('#5a6063',side*10.9,.42,0,.081,1.22,.09).build(g,edgeMat)
    }
  }
  const bridge=trackGroup(parent,frame(under)),pillars=new Batch()
  for(let i of [-1,1]){
    pillars.box('#adacac',i*16,4.21,0,2,9.8,31)
    for(let j=-2;j<=2;j++)pillars.box('#dedbce',i*15,4.12,j*6,1.4,9.4,1.5)
  }
  pillars.build(bridge,edgeMat,true)
  return {row}
}
