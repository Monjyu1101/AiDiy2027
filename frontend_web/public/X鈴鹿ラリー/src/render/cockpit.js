import * as T from '../three.js'
import {Batch,texture,plane,V,group,basic,phong} from './art.js'
import {random,clamp,delta,smooth,under} from '../sim/track.js'
import {daylight} from './earth.js'
import {instruments} from './instruments.js'
import {steering} from './steering.js'
import {rearMirror} from './mirror.js'

const black='#10141a',charcoal='#2f3741',steel='#9ba5af',cream='#e4e8df',gold='#f2b227'

// The A-pillars follow the edges of the viewport, but the wheel, dashboard
// and mirrors keep a fixed physical size relative to the driver's eye.
function frame(parent,paint,trim){
  const shell=new Batch(),cage=new Batch(),rubber=new Batch()
  rubber.box(black,0,.557,-.924,2.65,.116,.294)
  cage.tube('#646e75',[-1.09,.49,-.946],[1.09,.49,-.946],.031,.031,16)
  rubber.tube('#161923',[-1.09,.494,-.911],[1.09,.494,-.911],.03,.03,16)
  for(const k of [-1,1]){
    const base=V(k*1.048,-.37,-.933),top=V(k*.788,.548,-.928)
    const at=(t,x=0,z=0)=>base.clone().lerp(top,t).add(V(k*x,0,z))
    rubber.tube(black,at(0,-.054,-.05),at(1,-.049,-.05),.036,.033,12)
    rubber.tube(charcoal,at(0,-.024,-.036),at(1,-.022,-.036),.035,.03,12)
    shell.tube('#ffffff',at(0,-.019,-.022),at(1,-.018,-.022),.041,.034,16)
    cage.tube(cream,at(0),at(1),.035,.035,16)
    rubber.tube('#232830',at(.14),at(.82),.042,.042,16)
    for(const p of [.14,.24,.69,.8]){
      rubber.tube(black,at(p),at(p+.026),.044,.044,16)
      cage.tube(p===.14||p===.8?steel:'#50565d',at(p+.008),at(p+.015),.045,.045,16)
      cage.box('#717981',...at(p+.012,0,.043).toArray(),.022,.014,.01,[0,0,k*.32])
    }
    rubber.tube('#11141b',at(0,.071,-.074),at(1,.093,-.072),.055,.047,10)
    cage.tube('#424b56',at(.92),V(k*.485,.49,-.924),.03)
    rubber.tube(black,[.51*k,.495,-.925],[.715*k,.495,-.925],.045)
    rubber.box(black,k*1.093,-.453,-.938,.487,.29,.335)
  }
  rubber.build(parent,phong(9,'#212027'))
  shell.build(parent,paint);cage.build(parent,trim)
}

function bonnet(parent,paint,trim){
  const shell=new Batch(),vents=new Batch(),wiper=new Batch()
  shell.loft('#ffffff',[[-2.29,-.42,.92,.055,.29],[-1.93,-.394,1,.069,.29],[-1.49,-.362,1.024,.076,.29],[-.86,-.323,1.05,.072,.29]],.35,24)
  for(const k of [-1,1]){
    const x=.29+k*.512
    for(let i=0;i<5;i++){
      vents.box(black,x,-.306-i*.006,-1.56-i*.08,.24,.048,.027,[.55,0,0])
      vents.box('#41454a',x,-.284-i*.006,-1.552-i*.08,.224,.006,.011,[.55,0,0])
    }
    shell.tube('#ededef',[.29+k*.66,-.347,-2.19],[.29+k*.742,-.261,-1.106],.013,.019,10)
    const pos=.29+.445*k
    wiper.tube(black,[pos-.16,-.265,-1.072],[pos+.12,-.234,-1.106],.007,.005,8)
    wiper.tube('#252c33',[pos-.163,-.26,-1.072],[pos+.12,-.231,-1.106],.003)
    wiper.tube('#070a0f',[pos-.252,-.237,-1.118],[pos+.394,-.248,-1.139],.006)
    for(const sign of [-1,1])wiper.tube(black,[pos+.07,-.231,-1.119],[pos+.07+sign*.183,-.242,-1.128],.004,.003,5)
    wiper.box('#303841',pos+.07,-.231,-1.117,.065,.012,.022)
    const latch=.29+k*.79
    vents.tube(steel,[latch,-.352,-2.06],[latch,-.325,-2.06],.029,.027,14)
    vents.box(black,latch,-.323,-2.06,.012,.006,.046)
  }
  shell.build(parent,paint);vents.build(parent,trim);wiper.build(parent,trim)
}

function dashboard(parent,trim){
  const housing=new Batch(),details=new Batch()
  housing.loft('#292e35',[[-1.18,-.442,1.66,.157],[-1.04,-.396,1.63,.14],[-.885,-.371,1.62,.123],[-.817,-.39,1.61,.137],[-.794,-.45,1.6,.17]],.24,36)
  housing.box('#10141b',0,-.504,-.843,3.5,.38,.19)
  housing.build(parent,phong(11,'#34312e'))
  const weave=texture(512,128,c=>{
    c.fillStyle='#13191f';c.fillRect(0,0,512,128)
    for(let j=0;j<32;j++)for(let i=-2;i<129;i++){
      c.fillStyle=(i+j)%4===0?'#343e46':'#252e37'
      c.fillRect(4*i,4*j,(i+j)%4===0?7:3,3)
    }
  },{wrap:true})
  weave.repeat.set(6,1)
  plane(parent,phong(29,'#485361',{vertexColors:false,map:weave}),0,-.369,-.744,2.7,.136)
  details.box('#090d12',0,-.295,-.765,3,.024,.054)
  details.box('#58626c',0,-.293,-.738,3,.003,.005)
  details.box('#0a0f15',0,-.438,-.737,3,.015,.033)
  for(let x=-.9;x<.92;x+=.116){
    for(const y of [-.308,-.428]){
      details.tube('#78828e',[x,y,-.745],[x,y,-.74],.0038,.0034,6)
      details.tube('#172028',[x,y,-.74],[x,y,-.739],.0018,.0018,6)
    }
  }
  for(const x of [-.61,.286,.65]){
    details.tube(black,[x,-.335,-.822],[x,-.335,-.72],.053,.05,26)
    details.ring('#656e75',x,-.335,-.719,.05,.004,[0,0,0],32,7)
    details.ring('#262d34',x,-.335,-.717,.044,.005,[0,0,0],32,6)
    for(let i=-3;i<=3;i++){
      const w=2*Math.sqrt(.041**2-(i*.011)**2)
      details.box('#454f5b',x,-.335+i*.011,-.712,w,.0037,.014,[.28,0,0])
    }
    details.box('#81888f',x,-.335,-.705,.026,.006,.007)
  }
  for(const x of [-.64,.635]){
    for(let j=0;j<5;j++)details.box('#0e1319',x,-.256,-.97+j*.018,.318,.013,.01)
  }
  for(const x of [-.213,.213]){
    details.tube(black,[x,-.34,-.75],[x,-.34,-.724],.028,.024,14)
    details.ring('#929baa',x,-.34,-.722,.022,.003,[0,0,0],18)
    details.tube(x<0?'#d64233':gold,[x,-.34,-.722],[x,-.34,-.703],.016,.014,14)
    details.box('#242830',x,-.338,-.702,.004,.02,.002,[0,0,.35])
  }
  details.build(parent,trim)
}

// A faint sun strip and grit near the edges. Leave the swept centre clear.
function windscreen(parent){
  const rng=random(6312)
  const map=texture(1536,864,(c,w,h)=>{
    const tint=c.createLinearGradient(0,0,0,h*.29)
    tint.addColorStop(0,'#03131bc9');tint.addColorStop(.5,'#02293949');tint.addColorStop(1,'#05364900')
    c.fillStyle=tint;c.fillRect(0,0,w,h)
    const shade=c.createRadialGradient(.5*w,.47*h,h*.45,.5*w,.47*h,h*.97)
    shade.addColorStop(0,'#09102500');shade.addColorStop(1,'#070e23a6')
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    for(let i=0;i<1800;i++){
      const u=rng(),v=rng(),pos=Math.hypot((u-.5)*1.42,(v-.5))
      if(pos<.47||v>.73)continue
      const r=(.4+3*rng()**4)*clamp((pos-.47)*6,0,1)
      c.fillStyle=rng()<.51?'rgba(75,49,23,.31)':'rgba(250,231,169,.31)'
      c.beginPath();c.ellipse(u*w,v*h,r,.68*r,u-.5,0,Math.PI*2);c.fill()
    }
    for(let i=0;i<17;i++){
      c.strokeStyle='rgba(255,249,215,.031)';c.lineWidth=.5+rng()*2
      c.beginPath();c.arc(w*.407,h*.887,h*(.715+rng()*.065),-2.68,-2.15);c.stroke()
    }
  },{alpha:true})
  plane(parent,basic(map,{transparent:true,depthWrite:false}),0,0,-.99,2.146,1.24)
}

export function cockpit(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.025,6)
  const sky=new T.HemisphereLight('#dde9ff','#ada092',1.64)
  const sun=new T.DirectionalLight('#fff0d6',2.2)
  const fill=new T.DirectionalLight('#bad9ff',.84)
  fill.position.set(.62,.45,.78)
  scene.add(sky,sun,fill)
  const rig=group(scene),surround=group(rig)
  const paint=phong(53,'#a8b1bc',{combine:T.MixOperation,reflectivity:.105})
  const trim=phong(28,'#535866')
  frame(surround,paint,trim)
  bonnet(rig,paint,trim)
  dashboard(rig,trim)
  windscreen(surround)
  const gauge=instruments(rig,trim)
  const {steer,team}=steering(rig)
  paint.color.set('#ff263c')
  team.color.copy(paint.color)
  const mirror=rearMirror(rig,trim)
  function draw(renderer,b,aspect,road,background){
    if(camera.aspect!==aspect){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
    }
    surround.scale.x=aspect/(16/9)
    steer(b)
    rig.rotation.z=b.lean*.13
    rig.position.x=clamp(-(b.side||0)*.002,-.012,.012)
    rig.position.y=clamp(.135*(b.travel||0)-.061*(b.force||0),-.013,.012)
    const {x,z,tx,tz,yaw}=road
    const bridge=smooth((Math.abs(delta(b.s,under))-8)/12)
    const light=daylight(x-tz*b.d,z+tx*b.d)*(.12+.88*bridge)
    sky.intensity=1.75*(.68+.32*light)
    sun.intensity=2.43*light
    const a=yaw+1.01
    sun.position.set(-Math.sin(a),.86,Math.cos(a))
    paint.envMap=background
    paint.reflectivity=.105*(.36+.64*light)
    paint.envMapRotation.y=yaw
    gauge(b,aspect)
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,camera)
    renderer.autoClear=true
  }
  draw.mirror=mirror
  return draw
}
