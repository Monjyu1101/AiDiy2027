import * as T from '../three.js'
import {Batch,basic,group,plane,texture} from './art.js'
import {clamp,wrap} from '../sim/track.js'

const white='#f1f7ff',amber='#ffbf31',ink='#090e17',aqua='#6fefff'
const face='Bahnschrift, "Arial Narrow", Arial, sans-serif'
function text(c,label,x,y,size,color=white,align='left',width=500){
  c.fillStyle=color
  c.textAlign=align
  c.font='bold '+size+'px '+face
  c.fillText(label,x,y,width)
}

// The steering rim frames this pod. Keep all numerals and the top row of
// shift lights within the open part of the wheel, even on full lock.
function cluster(parent){
  const screen=texture(640,288,()=>{})
  screen.generateMipmaps=false
  screen.minFilter=T.LinearFilter
  const c=screen.image.getContext('2d')
  const background=c.createLinearGradient(0,0,0,288)
  background.addColorStop(0,'#202c3b');background.addColorStop(.48,'#08121b');background.addColorStop(1,'#010407')
  plane(parent,basic(screen),0,-.225,-.644,.218,.098)
  let key=''
  return (b,revs)=>{
    const speed=Math.round(b.v*3.6),rpm=Math.round(revs/100)
    const gas=Math.round(22*b.gas),brake=Math.round(22*b.brake)
    const id=[b.gear,speed,rpm,gas,brake].join('/')
    if(id===key)return
    key=id
    c.fillStyle=background;c.fillRect(0,0,640,288)
    for(let i=0;i<16;i++){
      const color=i<10?'#50f596':i<14?amber:'#ff423b'
      const on=rpm>i*5
      c.fillStyle=on?color:'#334252'
      c.shadowBlur=on?12:0;c.shadowColor=color
      c.fillRect(11+i*39,9,32,19)
    }
    c.shadowBlur=0
    c.fillStyle=rpm>=75?'#ff492f':amber
    c.beginPath();c.roundRect(12,45,146,188,10);c.fill()
    text(c,String(b.gear),84,211,181,ink,'center',132)
    text(c,String(speed),510,217,220,white,'right',339)
    text(c,'km/h',622,214,38,white,'right',103)
    text(c,'RPM',619,82,29,'#9db1c8','right')
    text(c,String(rpm*100),621,132,45,aqua,'right',112)
    c.fillStyle='#2f4050';c.fillRect(13,252,605,15)
    c.fillStyle='#ff4d48';c.fillRect(308-brake*13.4,252,brake*13.4,15)
    c.fillStyle='#60f2b6';c.fillRect(324,252,gas*13.4,15)
    c.fillStyle=white;c.fillRect(313,245,6,28)
    screen.needsUpdate=true
  }
}

function tach(parent,trim){
  const pod=group(parent,-.327,-.314,-.733)
  pod.rotation.y=.19
  const dial=texture(384,384,c=>{
    c.translate(192,192)
    c.fillStyle=ink;c.beginPath();c.arc(0,0,191,0,Math.PI*2);c.fill()
    for(let i=0;i<=40;i++){
      const a=(i/40-.5)*4.6
      c.save();c.rotate(a)
      const color=i>=35?'#ff5146':white
      c.fillStyle=color;c.fillRect(-3,-174,6,i%5?12:27)
      c.restore()
      if(!(i%5))text(c,String(i/5),116*Math.sin(a),16-116*Math.cos(a),45,color,'center')
    }
    text(c,'×1000',0,93,24,'#91a4b7','center')
  },{alpha:true})
  const glass=basic(dial,{alphaTest:.5})
  plane(pod,glass,0,0,.009,.128,.128)
  const pivot=group(pod,0,0,.013)
  const needle=new Batch()
  needle.box('#ff4f34',0,.022,0,.0038,.074,.002)
  needle.tube('#b8c3ce',[0,0,0],[0,0,.003],.009,.007,12)
  needle.build(pivot,new T.MeshBasicMaterial({vertexColors:true}))
  const bezel=new Batch()
  bezel.tube('#111820',[0,0,-.052],[0,0,.007],.08,.072,32)
  bezel.ring('#919ca4',0,0,.008,.066,.004,[0,0,0],40)
  bezel.ring('#1b242e',0,0,.012,.063,.002,[0,0,0],40)
  bezel.build(pod,trim)
  return revs=>{pivot.rotation.z=2.3-clamp(revs/8000,0,1.03)*4.6}
}

// The navigator's trip meter uses the same distance as the course markers.
function tripMeter(parent,trim){
  const panel=group(parent,.463,-.315,-.722)
  panel.rotation.y=-.13
  const plate=new Batch()
  plate.box('#070b11',0,0,0,.249,.132,.023)
  plate.box('#343e49',0,0,.012,.238,.122,.008)
  plate.box('#0b1016',0,0,.017,.231,.115,.005)
  for(const x of [-.106,.106])for(const y of [-.046,.046]){
    plate.tube('#a4adbc',[x,y,.02],[x,y,.022],.004,.003,6)
    plate.box('#131820',x,y,.0225,.004,.001,.001,[0,0,x*9])
  }
  const display=texture(512,152,()=>{})
  plane(panel,basic(display),0,.019,.021,.188,.056)
  const c=display.image.getContext('2d')
  const colors=['#e74633','#ffbc28','#5dcae8','#d9e0e1','#d9e0e1']
  colors.forEach((color,i)=>{
    const x=(i-2)*.038
    plate.tube('#8b949c',[x,-.034,.02],[x,-.034,.025],.011,.009,10)
    plate.tube('#26323e',[x,-.034,.025],[x,-.034,.026],.007)
    plate.tube(color,[x,-.034,.026],[x,-.024,.043],.003,.0045,8)
  })
  plate.build(panel,trim)
  let last=-1
  return (b,aspect)=>{
    // Compact the navigator's console on 4:3 windows. Do this before
    // skipping an unchanged distance so a paused resize stays correct.
    const narrow=clamp((1.55-aspect)/.22,0,1)
    panel.position.x=.463-.037*narrow
    panel.scale.setScalar(.94-.28*narrow)
    panel.visible=aspect>1.275
    const dist=Math.floor(wrap(b.s)/10)
    if(last===dist)return
    last=dist
    c.fillStyle='#081617';c.fillRect(0,0,512,152)
    text(c,'TRIP',18,66,39,'#acc9c9')
    text(c,'km',19,117,39,'#acc9c9')
    text(c,(dist/100).toFixed(2),493,127,136,'#a5f7d5','right',340)
    display.needsUpdate=true
  }
}

export function instruments(parent,trim){
  const pod=new Batch()
  pod.loft('#252d37',[[-.941,-.319,.32,.086],[-.758,-.274,.239,.092],[-.679,-.261,.171,.102],[-.662,-.265,.159,.102]],.35,28)
  pod.box('#151c23',0,-.229,-.656,.275,.136,.02)
  pod.box('#080d12',0,-.225,-.648,.239,.111,.006)
  for(const k of [-1,1]){
    for(const y of [-.184,-.266]){
      const x=.128*k
      pod.tube('#8998a6',[x,y,-.646],[x,y,-.641],.0045,.0038,6)
      pod.tube('#222532',[x,y,-.641],[x,y,-.6405],.002,.002,6)
    }
  }
  pod.build(parent,trim)
  const speed=cluster(parent),needle=tach(parent,trim),trip=tripMeter(parent,trim)
  return (b,aspect)=>{
    const revs=b.displayRpm??b.rpm
    speed(b,revs);needle(revs);trip(b,aspect)
  }
}
