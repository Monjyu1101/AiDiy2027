import * as T from 'three'
import {Batch,V,TAU,group,lambert,texture,trackGroup,lettering,sponsorBoard,plane,basic} from './art.js'
import {road,frame,locate,delta,random,clamp,over} from './track.js'

const ivory='#f7f0d9',red='#dc2e3f',iron='#414557',indigo='#20366c',amber='#fdb635',graphite='#343343'
function tower(b,x,z,h=1){
  const rc='#b52325',roof='#213e4c',ornament='#eab253'
  b.box('#8e7d70',x,4,z,27,11,27)
  for(let i=0;i<5;i++){
    const y=i*6+10,w=19-1.75*i
    b.box(rc,x,y+2.8,z,w,5.6,w)
    b.box(ivory,x,y+2.8,z,w+.5,2.3,w+.5)
    for(let s of [-1,1]){
      for(let j=-2;j<=2;j++){
        b.box(rc,x+w*.237*j,y+2.7,z+s*(w*.5+.38),.61,3.9,.51)
        b.box(rc,x+s*(w*.5+.38),y+2.7,z+w*.237*j,.51,3.9,.61)
      }
      for(let j of [-1,1]){
        const pt=V(x+s*(w*.5+3),y+4.9,z+j*(w*.5+3))
        b.tube(roof,pt,V(x+s*(w*.5+4),y+6.7,z+j*(w*.5+4)),.7,.08,5)
      }
    }
    b.box(ornament,x,y+4.5,z,w+4,.4,w+4)
    b.tube(roof,[x,y+4.76,z],[x,y+8.5,z],(w+6)*.706,(w-4)*.66,4)
    b.box(roof,x,y+4.88,z,w+6,.63,w+6,[0,Math.PI/4,0])
  }
  b.tube(ornament,[x,40,z],[x,56,z],.79,.16)
  for(let i=0;i<9;i++)b.tube(ornament,[x,43+i,z],[x,43+i+.45,z],1.7-i*.084,.56,8)
}
function blimp(parent,mat){
  const air=group(parent),b=new Batch()
  b.ball(ivory,0,0,0,17,7.6,7.5,null,24)
  b.ball(red,0,-.1,0,17.3,2.5,7.8,null,22)
  b.box('#1c3341',.7,-7.55,0,7.5,2.09,2.4)
  b.box(ivory,.7,-8.23,0,7.8,.95,2.6)
  b.box(red,12,5,0,5,7.5,.62,[0,0,-.46])
  b.box(iron,13,0,0,5,.48,14,[0,-.13,0])
  b.build(air,mat)
  const logo=basic(lettering('RIDER',ivory,red,false,512,128))
  for(let side of [-1,1])plane(air,logo,0,0,side*7.85,13,3.25,[0,side===1?0:Math.PI,0])
  return air
}
function festival(b,rng,count){
  for(let i=0;i<count;i++){
    const z=(i-count*.5)*9
    const c=[ivory,red,indigo,ivory,amber][i%5]
    b.tube(c,[0,4,z],[0,6.86,z],5.9,.5,4)
    for(let k of [-1,1]){
      b.tube('#a0abb8',[k*3.8,-1,z],[k*3.8,4.3,z],.1)
      b.tube('#a0abb8',[0,-1,z+k*3.8],[0,4.3,z+k*3.8],.1)
    }
    b.box(iron,0,.49,z,3,1.36,3)
    for(let j=0;j<7;j++){
      const x=rng()*7-3.5,p=z+rng()*6-3
      b.tube([red,ivory,indigo,'#ffc22e'][j%4],[x,.62,p],[x,1.35,p],.21,.28,5)
      b.ball('#bc8569',x,1.55,p,.2,.22,.21,null,5)
    }
  }
}
function balloon(parent,c){
  const g=group(parent),b=new Batch()
  b.ball(c,0,0,0,8.6,9.5,8.6)
  b.ball('#ffebcc',0,1,0,8.79,5,8.79)
  b.tube(c,[0,-11,0],[0,-4,0],2,7.8,16)
  b.tube(ivory,[0,-10.5,0],[0,-9,0],2.6,3.91,16)
  b.box('#6e3e32',0,-15,0,2.62,2.5,2.62)
  for(let k of [-1,1])b.tube(iron,[k*2,-10,0],[k*1.1,-14,0],.066)
  b.build(g,lambert(null))
  return g
}
export function landmarks(parent,sampler){
  const rng=random(2671),mat=lambert(null),stationary=[]
  const plot=(pos,yaw=0,radius=580)=>{
    const g=group(parent,pos.x,pos.y,pos.z)
    g.rotation.y=yaw;stationary.push([g,radius])
    return g
  }
  const wind=[]
  for(const [x,z,h] of [[789,-451,63],[634,-431,75],[492,-418,60],[332,-363,70],[174,-369,62],[42,-382,58],[-72,-367,69]]){
    const b=new Batch(),g=plot(V(x,-7,z),.93,800)
    b.tube('#e4eeed',[0,-24,0],[0,h,0],2.4,1.22)
    b.box(ivory,0,h,0,3.22,3.1,6)
    b.build(g,mat)
    const rot=group(g,0,h,3.2),blades=new Batch()
    blades.ball(ivory,0,0,0,1.84,1.84,1.84)
    for(let i=0;i<3;i++){
      const a=i*TAU/3,x=Math.sin(a),y=Math.cos(a)
      blades.tube('#f2f5ee',[0,0,0],[x*8,y*8,0],.62,1.41,6)
      blades.tube(ivory,[x*8,y*8,0],[x*26,y*26,0],1.41,.45,6)
      blades.tube('#fd624c',[x*26,y*26,0],[x*28,y*28,0],.45,.27,6)
    }
    blades.build(rot,mat);wind.push(rot)
  }
  // A hilltop temple, paired torii, and a village at the outer edge of the hairpin.
  const templePos=V(410,sampler(410,282).height-2,282)
  const temple=plot(templePos,0)
  const tb=new Batch()
  tower(tb,0,0)
  for(let n=0;n<14;n++){
    const x=(rng()-.5)*170,z=rng()*76+19,w=9+rng()*9
    tb.box(n%3?ivory:'#bea792',x,1,z,w,12,12)
    tb.tube('#364657',[x,7,z],[x,12,z],w*.83,2,4)
  }
  tb.build(temple,mat)
  for(let [x,z] of [[394,214],[466,120]]){
    const base=plot(V(x,sampler(x,z).height,z))
    const b=new Batch()
    for(let j of [-1,1]){
      b.tube('#d82c1e',[j*7,-7,0],[j*6,16,0],.84,.65)
      b.tube(iron,[j*7,-7,0],[j*6.7,2,0],.89)
      b.tube(graphite,[j*8,16,0],[j*11.2,16.87,0],.66,.58,6)
    }
    b.box(red,0,15,0,20,1.13,1.26)
    b.box(red,0,12.4,0,17.45,.98,.91)
    b.box(graphite,0,16,0,17,1.1,1.46)
    b.box(amber,0,13.57,0,1.56,2.14,1)
    b.build(base,mat)
  }
  for(let [s,d,n] of [[749,-26,6],[1867,-28,5],[234,25,6],[2817,24,4],[3358,24,5],[4034,-27,4],[5024,-29,4]]){
    const p=locate(s,d),g=plot(p,frame(s).yaw,270),b=new Batch()
    festival(b,rng,n);b.build(g,mat,true)
  }
  // Corner names and the distance markers have separate, unchanged artwork.
  // Longer lines use the wide boards on open approaches, well above the fence.
  const boards={
    hill:lettering('鈴 鹿　 風 の 丘',ivory,'#165763',amber),
    cherry:lettering('SAKURA   桜','#ffffff','#ea558b',ivory),
    start:sponsorBoard('アイデアを、走らせよう。','race'),
    japan:sponsorBoard('日本語ファースト'),
    improve:sponsorBoard('使うほど育つ'),
    aide:sponsorBoard('AiDiy AIDE','space'),
    develop:sponsorBoard('AI と開発する場所','code'),
    code:sponsorBoard('AiDiy Code','code'),
    design:sponsorBoard('日本語で設計し、'),
    grow:sponsorBoard('AIと育てる'),
    galaxy:sponsorBoard('フォルダは銀河、','space'),
    stars:sponsorBoard('ファイルは星。','space'),
    example:sponsorBoard('このゲームも、AI＋DIY。','race'),
    next:sponsorBoard('次は、あなたがつくる番。','race')
  }
  const panels=[
    [339,-1,'start',21],[648,-1,'japan',18],[878,1,'cherry'],[1155,1,'hill'],
    [1422,-1,'improve'],[1718,1,'aide'],[1977,-1,'develop',19],[2303,-1,'hill'],
    [2687,1,'cherry'],[2972,-1,'code'],[3291,1,'design',18],[3626,1,'grow'],
    [3750,1,'galaxy',18],[4077,-1,'stars',18],[4668,1,'example',21],[4832,1,'aide'],
    [5164,-1,'cherry'],[5541,-1,'next',23]
  ]
  const faces=Object.fromEntries(Object.entries(boards).map(([key,map])=>[key,basic(map)]))
  for(const [s,side,label,w=16] of panels){
    const scenic=label==='hill'||label==='cherry',wide=w>16
    const pos=locate(s,side*(scenic?21.1:19.85))
    if(sampler(pos.x,pos.z).dist<18)continue
    const angle=scenic?1.115:w>19?1.18:1.03
    const g=plot(pos,frame(s).yaw-side*angle,375),b=new Batch()
    const h=wide?3.18:2.51,y=scenic?4.88:wide?5.7:5.42
    b.box(iron,0,y,0,w+.3,h+.27,.37)
    const post=scenic?5:4
    for(const x of [-post,post])b.box(iron,x,1,0,.34,scenic?9:9.9,.4)
    plane(g,faces[label],0,y,.21,w,h)
    b.build(g,mat,true)
  }
  for(const [s,k] of [[36,-1],[210,1],[476,-1],[840,1],[1345,-1],[2276,-1],[3155,1],[3718,1],[4853,1],[5462,-1]]){
    const g=plot(locate(s,k*19.5),frame(s).yaw-k*.48,420),b=new Batch()
    b.tube('#7a8991',[0,-3,0],[0,22,0],.31,.17,6)
    b.box('#393e4d',0,22,0,4.66,1.94,.52)
    for(let i=-2;i<=2;i++)for(let j of [-.4,.4])b.box('#fff7cc',i*.88,22+j,.36,.74,.57,.11)
    b.build(g,mat)
  }
  const ship=blimp(parent,mat)
  const balloons=['#d9424e','#22bdcb','#ffb321'].map(c=>balloon(parent,c))
  return (t,eye)=>{
    for(const [g,r] of stationary)g.visible=eye.distanceToSquared(g.position)<r*r
    for(let i=0;i<wind.length;i++)wind[i].rotation.z=-t*(.64+i*.025)+i*2.42
    ship.position.set(-793+Math.sin(t*.014)*176,81+Math.sin(t*.16)*4,201+Math.cos(t*.014)*120)
    ship.rotation.y=-1.13+.34*Math.cos(t*.014)
    ship.visible=eye.distanceToSquared(ship.position)<580**2
    for(let i=0;i<balloons.length;i++){
      const b=balloons[i]
      b.position.set(814+i*71+Math.sin(t*.017)*44,107+Math.sin(t*.06+i)*11+i*8,-38-i*71)
      b.visible=eye.distanceToSquared(b.position)<660**2
    }
  }
}
