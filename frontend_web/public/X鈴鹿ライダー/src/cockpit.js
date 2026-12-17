import * as T from 'three'
import {V,group,Batch,plane,texture,basic,phong,TAU} from './art.js'
import {timeText} from './race.js'
import {clamp} from './track.js'

const alloy='#8e94aa',black='#161822',rubber='#242638',red='#f02336'
function display(){
  let context
  const map=texture(768,320,c=>{context=c})
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  const c=context
  const text=(value,x,y,size,color='#fff',align='left',family='Arial')=>{
    c.fillStyle=color;c.font='900 '+size+'px '+family
    c.textAlign=align;c.textBaseline='alphabetic';c.fillText(value,x,y)
  }
  const leds=[]
  let last=''
  return {map,leds,update(b,time){
    const speed=Math.round(b.v*3.6),level=Math.round(b.rpm/500)
    const t=timeText(time).slice(0,-2)
    const key=[speed,b.gear,t,level,b.brake>.3].join('/')
    if(key===last)return
    last=key
    c.fillStyle='#06131e';c.fillRect(0,0,768,320)
    c.fillStyle='#153345';c.fillRect(0,256,768,64)
    for(let i=0;i<30;i++){
      const x=14+i*24.65
      c.fillStyle=i>=level?'#26414a':i>25?'#ff3042':i>21?'#ffbb2d':'#bafa37'
      c.fillRect(x,41,20,35)
      if(i%4===0&&i<28)text(String(i/2),x,32,29,'#ecf0ea')
    }
    text('15',752,32,29,'#ff4250','right')
    c.fillStyle=level>=28?'#ff3750':'#c5ff41'
    c.fillRect(16,91,145,151)
    text(b.gear,87,222,157,'#0a1621','center')
    text(speed,452,220,147,'#fff','right','Arial Narrow,Arial')
    text('km/h',462,218,32,'#cdf8ff')
    text('LAP',741,120,28,'#71d6ee','right')
    text(t,742,181,51,'#fff','right','Arial Narrow, Arial')
    text('TCS  3',21,301,35,'#ebf6fa')
    text(b.brake>.3?'BRAKE':'RACE',234,301,35,b.brake>.3?'#ff7384':'#bcff46')
    text('SR   /   R 1000',740,301,35,'#dfecfa','right')
    for(let i=0;i<leds.length;i++){
      leds[i].material.color.set(i<level-15?i>9?'#ff2742':i>5?'#ffbb34':'#90ff57':'#1f333b')
    }
    map.needsUpdate=true
  }}
}
export function cockpit(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,16/9,.03,6)
  const rig=group(scene),housing=group(rig,0,-.335,-.832)
  const bezel=new Batch(),frame=new Batch(),carbon=new Batch(),panels=new Batch(),glass=new Batch()
  const mat=phong(35,'#555462'),powder=phong(19,'#292b33')
  const dash=display()
  housing.rotation.x=-.03
  bezel.box(black,0,0,-.012,.461,.21,.052)
  bezel.box('#525663',0,0,-.008,.44,.188,.052)
  bezel.box('#0a1016',0,0,.001,.43,.18,.047)
  for(let side of [-1,1]){
    bezel.tube(black,[side*.224,-.084,-.017],[side*.224,.071,-.017],.026)
    for(let j of [-1,1]){
      bezel.tube(alloy,[side*.222,j*.076,.008],[side*.222,j*.076,.015],.008,.006,6)
    }
  }
  bezel.build(housing,powder)
  plane(housing,basic(dash.map),0,0,.026,.413,.172)
  for(let i=0;i<14;i++){
    const led=plane(housing,basic(null),-.149+.023*i,.099,.02,.017,.009)
    dash.leds.push(led)
  }
  // Polycarbonate screen, dark gasket and carbon brackets.
  const rim=t=>V(.552*t,-.109-.205*t*t,-.97+.26*t*t)
  for(let i=0;i<36;i++){
    const x=i/18-1,y=(i+1)/18-1,a=rim(x),b=rim(y)
    glass.quad(a,b,V(b.x,-.45,b.z),V(a.x,-.45,a.z),'#80b9ca')
    carbon.tube('#586f7e',a,b,.0026,.0026,5)
    if(i%4===0&&Math.abs(x)>.3)frame.ball(alloy,a.x,a.y-.049,a.z,.005,.005,.006,null,7)
  }
  glass.build(rig,phong(93,'#ceeaff',{transparent:true,opacity:.115,depthWrite:false}))
  const hands=[]
  for(let s of [-1,1]){
    carbon.tube(black,[s*.158,-.461,-.673],[s*.451,-.319,-.813],.055,.033)
    carbon.tube(black,[s*.429,-.33,-.796],[s*.64,-.216,-.532],.033,.032)
    panels.loft(red,[[-.84,-.338,.034,.02,s*.437],[-.671,-.331,.062,.046,s*.511],[-.504,-.262,.103,.037,s*.557],[-.338,-.31,.061,.058,s*.517]])
    panels.tube('#f5f5f2',[s*.469,-.317,-.78],[s*.583,-.215,-.535],.009)
    frame.tube(alloy,[s*.062,-.436,-.571],[s*.237,-.409,-.564],.034)
    carbon.tube(black,[s*.15,-.395,-.613],[s*.54,-.381,-.551],.025)
    carbon.tube(rubber,[s*.287,-.375,-.604],[s*.508,-.367,-.563],.037)
    frame.tube('#929cac',[s*.183,-.375,-.655],[s*.51,-.321,-.617],.011)
    frame.tube(black,[s*.201,-.403,-.66],[s*.46,-.395,-.62],.02)
    carbon.box(black,s*.265,-.344,-.593,.076,.127,.079,[.2,s*.12,0])
    for(let i=0;i<3;i++)frame.tube(['#fc1133','#ffe851','#40e9a8'][i],[s*.264,-.303-i*.034,-.558],[s*.264,-.301-i*.034,-.544],.012)
    for(let j=0;j<3;j++){
      const path=new T.QuadraticBezierCurve3(V(s*(.175+j*.02),-.391,-.71),V(s*.318,-.149+j*.033,-.83),V(s*.506,-.335,-.64))
      for(let i=0;i<12;i++)carbon.tube(black,path.getPoint(i/12),path.getPoint((i+1)/12),.005,.005,5)
    }
    // Fork tops and adjusters
    for(let [y,h,r,c] of [[-.467,.082,.055,black],[-.41,.021,.048,'#ddaa52'],[-.392,.01,.038,alloy],[-.385,.01,.026,'#2b62ce'],[-.378,.01,.015,'#dddddd']])
      frame.tube(c,[s*.154,y,-.576],[s*.154,y+h,-.576],r,r,14)
    const hand=group(rig,s*.397,-.329,-.575)
    hands.push(hand)
    const glove=new Batch()
    glove.ball(black,0,0,0,.108,.074,.098)
    glove.tube(black,[0,-.013,0],[s*.159,-.045,.202],.083,.112)
    glove.tube(red,[s*.04,-.009,.073],[s*.099,-.033,.135],.094,.105)
    glove.tube('#e9edef',[s*.078,-.022,.096],[s*.097,-.025,.121],.098,.101)
    glove.ball(red,0,.031,.018,.093,.049,.081)
    for(let i=0;i<4;i++){
      const x=s*(i-1.5)*.044
      glove.ball('#f0f2ed',x,.049,-.007,.022,.022,.041,[.1,0,0],9)
      glove.ball(black,x,.056,-.021,.019,.019,.028,[.1,0,0],9)
      glove.tube(black,[x,.021,-.028],[x,-.033,-.093],.024,.02)
    }
    glove.build(hand,mat)
  }
  carbon.box(black,0,-.46,-.585,.337,.039,.139)
  carbon.tube('#343747',[0,-.48,-.623],[0,-.417,-.623],.077)
  frame.tube(alloy,[0,-.417,-.623],[0,-.412,-.623],.047,.047,10)
  panels.ball(red,0,-.56,-.347,.32,.151,.24)
  panels.build(rig,phong(64,'#828995'));frame.build(rig,mat)
  carbon.build(rig,powder)
  const key=new T.DirectionalLight('#fff4df',1.88)
  key.position.set(2,4,2)
  scene.add(key,new T.HemisphereLight('#f3faff','#674958',1.88))
  const draw=(renderer,b,time,aspect,t,dusk,strength=0,pose)=>{
    dash.update(b,time)
    camera.zoom=clamp(aspect/.67,.43,1)
    camera.setViewOffset(aspect,1,0,-.2*(1-camera.zoom),aspect,1)
    const bump=(b.off?.004:b.curb?.002:.00046)*Math.sin(t*94)
    rig.position.x=-.052*pose.hang
    rig.position.y=.046+bump-.024*pose.rise+.017*pose.tuck-.012*Math.abs(pose.hang)
    rig.rotation.z=-b.lean*[.10,.2,.195,.075][strength]
    hands[1].rotation.x=b.gas*.15
    key.color.set(dusk?'#ffb071':'#fff4df')
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=true
  }
  return draw
}
