import * as T from '../three.js'
import {road,frame,wrap,delta,clamp,mix,smooth,over,under,LENGTH,segment,sections,random,locate} from '../sim/track.js'
import {Batch,V,lambert,phong,basic,texture,lettering,sponsorBoard,plane,trackGroup,surfaceTexture,group,rgb} from './art.js'

const deck=s=>Math.abs(delta(s,over))<64
import {jumps} from '../sim/track.js'
import {earth,verge,shadeSoil} from './earth.js'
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
    height=mix(height-1.42,hills,slope)
    height+=smooth((Math.abs(z)-350)/165)*31*slope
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
  const geo=new T.PlaneGeometry(210,210,44,44)
  geo.rotateX(-Math.PI/2)
  geo.translate(a*210+105,0,b*210+105)
  const pts=geo.attributes.position,colors=[]
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),z=pts.getZ(i)
    const v=sampler(x,z)
    const p=road(v.s),across=(x-p.x)*-p.tz+(z-p.z)*p.tx
    const cut=v.s>4150&&v.s<4455&&across<0?10*smooth((-across-3)/9):0
    pts.setY(i,v.height-cut)
    const c=rgb('#4e6636').lerp(rgb('#839642'),clamp(.28+.26*Math.sin(x*.039+z*.071)+.22*rng(),0,1))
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
    for(const m of tiles)m.visible=eye.distanceToSquared(m.geometry.boundingSphere.center)<550**2
  }
  return sampler
}

const point=(p,x,h=0)=>V(p.x-p.tz*x,p.y+x*p.bank+h,p.z+p.tx*x)
export function bankHeight(s,k){
  const relief=.5+.5*Math.sin(s*.039+2*k)*Math.cos(s*.013)
  const end=smooth((Math.abs(delta(s,over))-64)/28)*smooth((Math.abs(delta(s,under))-29)/28)
  return end*(.17+relief**2*5.6)
}
export function roads(parent){
  const dirt=lambert(earth(),{side:T.FrontSide})
  const green=lambert(verge())
  const objects=lambert(null)
  shadeSoil([dirt,green])
  const rng=random(411)
  const sign=lambert(lettering('SUZUKA  RALLY','#fff6e6','#132823','#ffb329'))
  const chicane=basic(texture(256,128,c=>{
    c.fillStyle='#ffbb29';c.fillRect(0,0,256,128)
    c.fillStyle='#171a19'
    for(let i=0;i<2;i++){
      c.beginPath()
      for(const [x,y] of [[8,0],[76,0],[120,64],[76,128],[8,128],[52,64]])c.lineTo(i*128+x,y)
      c.closePath();c.fill()
    }
  }))
  const jumpSign=basic(texture(320,224,c=>{
    c.fillStyle='#161d1d';c.fillRect(0,0,320,224)
    c.fillStyle='#ffbf2f';c.fillRect(7,7,306,210)
    c.fillStyle='#181f20';c.beginPath();c.moveTo(31,128);c.lineTo(157,37);c.lineTo(217,88);c.lineTo(217,128);c.fill()
    c.lineWidth=14;c.strokeStyle='#181f20';c.beginPath();c.moveTo(184,28);c.lineTo(269,28);c.lineTo(269,95);c.moveTo(269,28);c.lineTo(219,68);c.stroke()
    c.font='1000 69px Arial Black,Arial';c.textAlign='center';c.fillText('JUMP',160,196,276)
  }))
  const row=Array.from({length:LENGTH+1},(_,s)=>{
    const p=frame(s)
    p.s=s
    p.w=p.width+.11*Math.sin(s*.61)+.07*(rng()-.5)
    p.l=bankHeight(s,-1);p.r=bankHeight(s,1)
    p.edge=.38+.23*Math.cos(s*.51)+rng()*.19
    return p
  })
  for(let start=0;start<LENGTH;start+=112){
    const soil=new Batch(),shoulder=new Batch(),props=new Batch(),sponsor=new Batch()
    for(let i=start;i<Math.min(LENGTH,start+112);i++){
      const p=row[i],q=row[i+1],kink=Math.abs(p.k)>.006
      const fade=smooth((Math.abs(delta(i,under))-11)/10)
      const color=rgb('#fff9ed').multiplyScalar((.45+.55*fade)*(.937+.063*Math.cos(i*.061)))
      soil.quad(point(p,-p.w),point(p,p.w),point(q,q.w),point(q,-q.w),color,[0,i/14,1,(i+1)/14])
      for(const k of [-1,1]){
        const h=k===1?p.r:p.l,H=k===1?q.r:q.l
        const a=p.w,b=q.w
        const band=(batch,x,y,u,v,c,uv,dh=0,dH=0,X=x,U=u)=>{
          const l=point(p,k*(a+x),y),r=point(p,k*(a+u),v)
          const L=point(q,k*(b+X),y+dh),R=point(q,k*(b+U),v+dH)
          if(k===1)batch.quad(l,r,R,L,c,uv)
          else batch.quad(r,l,L,R,c,uv)
        }
        const edge=p.edge,t=(i+3*k)/12
        const strip=(a,b)=>[k===1?a:b,t,k===1?b:a,t+1/12]
        band(shoulder,0,0,edge,.042,'#fff9ed',strip(.012,.125),0,0,0,q.edge)
        band(shoulder,edge,.042,2.55,.085,deck(i)?'#cdbfab':'#fff9ed',strip(.125,deck(i)?.016:.42),0,0,q.edge)
        if(!deck(i)){
          band(shoulder,2.55,.085,5.8,h,'#fff9ed',strip(.42,.98),0,H-h)
          band(shoulder,5.8,h,10,h*.94+.24,'#f5ffe9',strip(.98,.43),H-h,(H-h)*.94)
          band(shoulder,10,h*.94+.24,15,-2.6,'#d9e5d3',strip(.43,.98),(H-h)*.94,0)
        }else{
          band(props,2.55,.09,2.55,-1.47,'#433631')
          band(props,2.61,-1.45,-a,-1.45,'#2f2924')
          for(const y of [.39,.83])band(props,2.16,y,2.16,y+.225,'#966541')
          if(i%3===0)props.tube('#443827',point(p,k*(a+2.31),-.18),point(p,k*(a+2.31),1.18),.144,.144,5)
        }
        // Reflector stakes and sparse striped tape rather than track walls.
        const ribbon=i%120>=10&&!deck(i)&&(k*p.k<-.004||Math.abs(delta(i,0))<112||Math.sin(i*.027+k)> .79)
        if(i%5===0&&(ribbon||i%15===0)){
          const post=(y)=>point(p,k*(a+1.86),y)
          props.tube('#493e2c',post(-.02),post(1.03),.065,.06,5)
          props.tube('#fff7cf',post(.71),post(1.03),.076,.076,5)
          props.tube('#ff4a16',post(.83),post(.94),.078,.078,5)
        }
        if(ribbon)band(props,1.86,.72,1.86,.824,i%2?'#ff5526':'#fff2d3')
        if(!deck(i)&&i%120<10){
          const f=i%120/10
          const side=(v,y)=>point(v,k*(v.w+2.3),y)
          sponsor.quad(side(p,.12),side(q,.12),side(q,1.245),side(p,1.245),'#ffffff',
            k===1?[1-f,0,.9-f,1]:[f,0,f+.1,1])
        }
        if(kink&&p.k*k<0&&i%24===0){
          const xy=(d,y)=>point(p,k*(a+1.59),y).addScaledVector(V(p.tz,0,-p.tx),d)
          const face=new Batch()
          face.quad(xy(1,.96),xy(-1,.96),xy(-1,1.94),xy(1,1.94),'#fff',k<0?[0,0,1,1]:[1,0,0,1])
          face.build(parent,chicane)
          props.tube('#473126',xy(0,-.09),xy(0,1.42),.071,.071,5)
        }
      }
    }
    soil.build(parent,dirt);shoulder.build(parent,green)
    props.build(parent,objects);sponsor.build(parent,sign)
  }
  for(const {s} of jumps)for(const k of [-1,1]){
    const p=frame(s-47),g=trackGroup(parent,p),x=(p.width+1.39)*k
    plane(g,jumpSign,x,1.51,0,1.56,1.11,[0,-k*.22,0])
    new Batch().box('#4b3726',x,.6,-.15,.127,1.74,.121).build(g,objects)
  }
  const foot=trackGroup(parent,frame(under)),posts=new Batch()
  for(const k of [-1,1]){
    for(let z=-8;z<=8;z+=4)posts.box('#655444',k*10.53,4.26,z,.71,10.2,.71)
    posts.box('#514130',k*10.53,8.78,0,1.1,1.18,19)
    for(let z=-8;z<=4;z+=4)posts.tube('#9f7952',[k*10.53,1,z],[k*10.53,8.9,z+4],.22,.22,5)
  }
  posts.build(foot,objects,true)
  const arch=trackGroup(parent,frame(-13)),truss=new Batch()
  for(const k of [-1,1]){
    truss.box('#172825',8*k,3,0,.85,6.3,.84)
    for(let i=0;i<9;i++)truss.box(i%2?'#eeb032':'#f6f2e2',8*k,i*.53+.38,.437,.83,.23,.04)
  }
  truss.box('#172825',0,6,0,16.9,1.96,.91)
  truss.box('#ffa41e',0,5.05,0,16.9,.15,1)
  truss.build(arch,objects,true)
  // The arch uses a two-sided illuminated board, separate from the
  // vertex-tinted fabric panels along the verges.
  const banner=basic(texture(2048,256,c=>{
    c.fillStyle='#101e20';c.fillRect(0,0,2048,256)
    c.save();c.transform(1,0,-.19,1,26,0)
    for(let i=0;i<5;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?'#f8f2df':'#263436'
      for(const x of [16,1724])c.fillRect(x+62*i,j*64,63,65)
    }
    c.fillStyle='#ffb126'
    for(let i=0;i<2;i++)for(const x of [344,1616])c.fillRect(x+43*i,0,23,256)
    c.restore()
    c.textBaseline='middle';c.textAlign='center'
    c.font='italic 1000 176px Arial Black, Arial'
    c.fillStyle='#fff9e8';c.fillText('SUZUKA',762,140,624)
    c.fillStyle='#ffbc26';c.fillText('RALLY',1348,140,481)
  }))
  plane(arch,banner,0,6,.47,14.3,1.76)
  plane(arch,banner,0,6,-.47,14.3,1.76,[0,Math.PI,0])
  const check=new Batch()
  for(let i=0;i<28;i++)for(let j=0;j<2;j++){
    const x=-7+i*.5
    check.quad(locate(j*.51,x,.018),locate(j*.51,x+.5,.018),locate(j*.51+.51,x+.5,.018),locate(j*.51+.51,x,.018),(i+j)%2?'#ece4c8':'#352d24')
  }
  check.build(parent,objects)
  stageBanners(parent,objects)
}

// Keep the existing start arch, jump warnings and chevrons independent.
// High banners sit in gaps between jumps, beyond the landing zones.
function stageBanners(parent,objects){
  const sign=(label,style,compact)=>basic(sponsorBoard(label,style,compact))
  const mark=sign('AiDiy','brand',true)
  const high=[
    [348,sign('アイデアを、走らせよう。','race')],
    [890,sign('AiDiy','brand')],
    [3375,sign('AI＋DIY','concept')],
    [4252,sign('このゲームも、AI＋DIY。','race')],
    [5700,sign('次は、あなたがつくる番。','race')]
  ]
  for(const [s,face] of high){
    const p=frame(s),g=trackGroup(parent,p),b=new Batch()
    const x=p.width+2.86,w=2*x-.35
    for(const k of [-1,1]){
      b.tube('#614425',[k*x,-.5,0],[k*x,8.1,0],.19,.15,8)
      for(const y of [5.45,7.68])b.tube('#ded2b2',[k*x,y-.085,0],[k*x,y+.085,0],.21,.21,8)
    }
    b.box('#2d302a',0,6.56,0,w+.1,2.36,.14)
    b.build(g,objects)
    for(const k of [-1,1])plane(g,face,0,6.56,k*.084,w,2.22,[0,k>0?0:Math.PI,0])
  }
  // Shorter panels on the outside of bends face the approaching driver.
  // The lowest edge of the board is above the route arrows.
  const sides=[
    [15,-1,mark,5.1,1.05,4.54,3.18],[15,1,sign('AI＋DIY','concept',true),5.1,1.05,4.54,3.18],
    [631,-1,sign('日本語ファースト')],
    [1339,-1,sign('使うほど育つ')],
    [1800,1,sign('AiDiy AIDE','space')],
    [2283,-1,sign('AI と開発する場所','code')],
    [2977,-1,sign('AiDiy Code','code')],
    [3648,1,sign('フォルダは銀河、','space'),8.8,1.27],
    [3789,1,sign('ファイルは星。','space')],
    [4880,1,mark]
  ]
  for(const [s,k,face,w=8.8,angle=1.21,y=3.12,setback=3.55] of sides){
    const p=frame(s),g=group(parent),b=new Batch()
    g.position.copy(locate(s,k*(p.width+setback)))
    g.rotation.y=p.yaw-k*angle
    const h=1.84
    for(const x of [-w*.36,w*.36])b.box('#52391f',x,(y-.7)/2,0,.16,y+.7,.2)
    b.box('#352e24',0,y,0,w+.18,h+.18,.19)
    plane(g,face,0,y,.112,w,h)
    b.build(g,objects)
  }
}
