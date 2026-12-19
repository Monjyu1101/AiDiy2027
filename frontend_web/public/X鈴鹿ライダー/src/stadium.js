import * as T from 'three'
import {Batch,V,TAU,plane,lambert,basic,group,texture,lettering,sponsorBoard,trackGroup,phong} from './art.js'
import {locate,frame,random,delta,clamp} from './track.js'

const steel='#8092a0',cream='#f1eee4',ink='#142235',red='#ed2b44',lemon='#caff2f',glass='#325272'
function crowdMap(){
  const rng=random(233)
  return texture(1024,512,c=>{
    c.fillStyle='#41516c';c.fillRect(0,0,1024,512)
    const shirts=['#dedfd5','#fdf5f7','#8491b6','#182944','#cf3446','#ead55a','#437ba8','#ee745b','#f7ece3']
    for(let y=0;y<20;y++){
      c.fillStyle='#253244';c.fillRect(0,y*26,1024,4)
      for(let x=0;x<52;x++){
        const i=x*20+rng()*5,j=y*26+rng()*6
        if(rng()>.92)continue
        c.fillStyle=shirts[Math.floor(rng()*shirts.length)]
        c.fillRect(i,j+8,16,20)
        c.fillStyle='#e6b592';c.fillRect(i+3,j,10,10)
        c.fillStyle=rng()>.21?'#2c2532':rng()>.5?'#fcfbf4':'#db3842'
        c.fillRect(i+2,j-2,12,6)
      }
    }
    for(let x=0;x<1024;x+=512){
      c.fillStyle='#8b9093';c.fillRect(x,0,46,512)
      c.fillStyle='#495366'
      for(let i=0;i<40;i++)c.fillRect(x,i*13,46,2)
    }
  },{wrap:true})
}
function ferris(parent,pos,yaw,radius=37){
  const base=group(parent,pos.x,pos.y,pos.z)
  base.rotation.y=yaw
  const tower=new Batch(),wheel=new Batch(),hub=group(base,0,radius+9,0)
  const cabins=[],mat=lambert(null)
  for(let i of [-1,1]){
    for(let j of [-1,1]){
      tower.tube(cream,[i*17,-6,j*9],[0,radius+9,j*3],1.5,.78)
      tower.tube(red,[i*17,-6,j*9],[i*12,10,j*8],1.55,1.26)
    }
    wheel.ring(red,0,0,i*2,radius,.62,[0,0,0],72,6)
    wheel.ring(cream,0,0,i*1.95,radius-3.7,.37,[0,0,0],72,6)
    wheel.ring(red,0,0,i*2,radius*.55,.24,[0,0,0],54,6)
  }
  const car=new Batch()
  car.box('#e63439',0,-2.91,0,2.75,1.53,3.04)
  car.box('#314670',0,-1.53,0,2.62,1.39,2.91)
  car.box(cream,0,-.78,0,2.89,.29,3.16)
  car.tube(ink,[0,-.86,0],[0,0,0],.14)
  const geo=car.geometry()
  for(let i=0;i<36;i++){
    const a=i/36*TAU,d=a+TAU/36
    for(let k of [-1,1]){
      const start=V(Math.cos(a)*radius,Math.sin(a)*radius,2*k)
      wheel.tube(i%4===0?red:cream,[0,0,k*2],start,i%4===0?.28:.136,undefined,5)
      wheel.tube(cream,start,V(Math.cos(d)*(radius-3.7),Math.sin(d)*(radius-3.7),2*k),.16,undefined,4)
    }
    const g=new T.Mesh(geo,mat)
    g.position.set(Math.cos(a)*radius,Math.sin(a)*radius,0)
    hub.add(g);cabins.push(g)
  }
  tower.build(base,mat)
  wheel.tube(cream,[0,0,-4],[0,0,4],5.75)
  wheel.tube(red,[0,0,-4.2],[0,0,4.2],4.88)
  wheel.build(hub,mat)
  return (t,eye)=>{
    base.visible=eye.distanceToSquared(pos)<850**2
    if(!base.visible)return
    hub.rotation.z=t*.046
    cabins.forEach(car=>car.rotation.z=-hub.rotation.z)
  }
}
export function stadium(parent){
  const rng=random(821)
  const mat=lambert(null)
  // The two sponsor designs repeat on the pit fascia and overhead gates.
  const signs=[
    lettering('SUZUKA',cream,ink,red),
    lettering('SUZUKA RIDER',ink,lemon,ink),
    sponsorBoard('AiDiy','brand'),
    lettering('MIE    JAPAN',cream,'#2344ae',lemon),
    sponsorBoard('AI＋DIY','concept')
  ].map(map=>lambert(map,{vertexColors:false}))
  const crowd=lambert(crowdMap())
  const groups=[]
  const make=(s,d=0)=>{
    const g=trackGroup(parent,frame(s))
    g.position.copy(locate(s,d))
    groups.push(g);return g
  }
  function seating(s,side,width,rows,roof){
    const g=make(s,side*20),stand=new Batch(),fans=new Batch()
    const high=rows*.58,deep=rows*.98
    stand.box('#8b9298',side*deep/2,.55,0,deep,4.38,width)
    stand.box(steel,side*deep,high/2,0,.4,high+5,width)
    stand.box(cream,.06,2.31,0,.3,.7,width)
    const seats=(x,y,z)=>V(side*x,y,z*side)
    fans.quad(seats(0,2.96,width/2),seats(0,2.96,-width/2),seats(deep,high+2.96,-width/2),seats(deep,high+2.96,width/2),'#ffffff',[0,0,width/32,1])
    for(let i=-width/2;i<width/2;i+=12){
      stand.tube(cream,seats(.6,2.98,i),seats(deep,high+3.1,i),.073)
      if(roof){
        stand.box(steel,side*(deep-1),high*.5+4,i,.44,high+11,.44)
        stand.tube('#bcc8d2',seats(deep-1,high+5,i),seats(-1,high+8,i),.24)
        stand.tube(cream,seats(deep*.7,high+10,i),seats(-1,high+8,i),.19)
      }
    }
    if(roof){
      stand.box('#d8e2eb',side*deep/2,high+9.1,0,deep+5,.55,width,[0,0,.085*side])
      stand.box(cream,side*-2.12,high+8,0,.42,1.21,width)
      stand.box('#23478a',side*-2.4,high+7.6,0,.3,.51,width)
    }
    fans.build(g,crowd);stand.build(g,mat,true)
  }
  for(let j=-2;j<=2;j++)seating(j*76,-1,75,23,true)
  for(let [s,k] of [[460,-1],[635,-1],[934,1],[1231,1],[1575,1],[1870,1],[2118,-1],[2741,1],[3632,1],[5205,-1],[5450,-1]])seating(s,k,68,11,false)
  // Put the AiDiy logo one building ahead of the grid, below the timing panel.
  for(const [i,label] of [[-2,0],[-1,1],[0,4],[1,2],[2,3]]){
    const g=make(68*i),b=new Batch(),letters=new Batch()
    b.box('#bcc2c4',32,4.1,0,19,12.2,68)
    b.box(cream,31.8,10.37,0,20,.83,68)
    b.box('#eef0f1',31,13.2,0,17,5.1,68)
    b.box('#c3d2dc',29,16.15,0,21,.72,68)
    b.box('#1c3143',22.5,13.06,0,.85,3.7,67.98)
    b.box(glass,21.95,13.22,0,.32,3.46,67.98)
    b.box('#24314b',21.6,9.8,0,.26,.38,68)
    b.box('#eff1ef',20.34,10.9,0,3.5,.76,68)
    b.box(red,18.58,15.96,0,.49,.45,68)
    b.box('#ccd4df',15,-.17,0,16,.18,68)
    for(let j=-34;j<34;j+=4.25){
      b.box(ink,22.37,2.35,j+2.12,.5,4.74,3.76)
      b.box('#628baa',22.36,7.99,j+2.12,.54,2.05,4.05)
      b.box(steel,21.66,13.3,j,.38,4,.19)
      b.box(red,21.95,4.87,j+2.12,.28,.35,4.25)
      b.box(cream,19.8,11.42,j,.16,1.58,.135)
    }
    // Set the strip below the canopy, clear of the wire fence.
    letters.quad(V(21.42,7.49,-34),V(21.42,7.49,34),V(21.42,9.61,34),V(21.42,9.61,-34),cream,[0,0,4,1])
    letters.build(g,signs[label])
    b.build(g,mat,true)
  }
  for(const s of [151,-165]){
    const g=make(s),b=new Batch()
    b.box('#536173',23,14,0,6,32,7)
    b.box(cream,22.8,22,0,6.7,15.5,8)
    for(let h of [17,21,25,29]){
      b.box('#22385a',22.8,h,0,7.1,2.64,8.41)
      b.box('#e1e2de',22.8,h+1.48,0,8,.41,9)
    }
    b.tube(steel,[23,29,0],[23,38,0],.12)
    b.build(g,mat,true)
    plane(g,signs[0],22.8,31.8,0,9,1.74)
  }
  for(let [s,label] of [[55,0],[902,2],[1665,1],[2065,3],[2890,0],[3551,4],[4410,1],[5135,2],[5482,0]]){
    const g=make(s),b=new Batch()
    const h=s===55?8.4:7.5
    for(let k of [-1,1]){
      b.box('#818a95',k*12,4,0,.73,10.6,1.22)
      b.box(cream,k*12,h,0,1,4.6,1.62)
      for(let j=-12;j<12;j+=3)b.tube(steel,[j,h-1,k*.52],[j+3,h+1,k*.52],.092)
    }
    b.box('#353943',0,h,0,25,2.3,1.18)
    b.box('#d7e3e8',0,h+1.27,0,25,.18,1.41)
    b.box('#d7e3e8',0,h-1.26,0,25,.1,1.41)
    plane(g,signs[label],0,h,.639,25,2.32)
    if(s===55){
      b.box('#16212c',0,h-1.98,0,5.7,1.39,.42)
      for(let j=-2;j<=2;j++){
        b.tube('#7a1b32',[j,h-2,.215],[j,h-2,.3],.369)
        b.tube('#2cceb2',[j,h-2,.301],[j,h-2,.32],.218)
      }
    }
    b.build(g,mat,true)
  }
  const flagMat=[red,cream,lemon,'#295bdf'].map(color=>basic(lettering('SR',color===lemon||color===cream?ink:cream,color,false,256,160)))
  for(let side of [-1,1]){
    for(let i=0;i<14;i++){
      const s=i*24-165,g=make(s),h=side>0?19.6:27,x=side>0?24:-39
      const b=new Batch()
      b.tube(steel,[x,h-7,0],[x,h+1,0],.089,.067,6)
      b.build(g,mat)
      plane(g,flagMat[i%4],x+1.49,h,0,3.31,1.98,[0,.44,.02])
    }
  }
  // A moving landmark on the inside of the eastern loop.
  const spin=ferris(parent,locate(-385,92),-.93,31)
  return (t,eye)=>{
    spin(t,eye)
    for(const g of groups)g.visible=eye.distanceToSquared(g.position)<505**2
  }
}
