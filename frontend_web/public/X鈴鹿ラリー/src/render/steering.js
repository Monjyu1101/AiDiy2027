import * as T from '../three.js'
import {Batch,TAU,V,basic,group,plane,texture,phong} from './art.js'
import {clamp} from '../sim/track.js'

const leather='#171a21',navy='#182538',cloth='#e4e6df',gold='#ffb41c',steel='#949da1'

// Gloves are modelled around the grip, with the four fingers curling over
// the back of the rim and a separate thumb braced on the spoke.
function glove(hand,panels,k){
  const at=(x,y,z)=>[x*k,y,z]
  const seam=(a,b,r,color=cloth)=>hand.tube(color,at(...a),at(...b),r,r,6)
  hand.tube(leather,at(.193,-.019,.026),at(.213,-.056,.052),.041,.044,16)
  hand.tube(cloth,at(.199,-.031,.035),at(.202,-.036,.039),.043,.043,16)
  hand.ball(navy,...at(.186,.016,.011),.035,.055,.034,[.06,.08,k*.34],18)
  hand.ball(cloth,...at(.193,.012,.032),.029,.044,.016,[-.06,.18,k*.31],16)
  panels.ball('#ffffff',...at(.199,.009,.04),.017,.039,.01,[-.04,0,k*.31],14)
  for(let i=0;i<4;i++){
    const y=.06-i*.018,x=.174+i*.005
    const tip=at(x-.016,y-.002,-.025),knuckle=at(x+.012,y,.009)
    hand.tube(i<2?cloth:navy,tip,knuckle,.009,.013,10)
    hand.ball(i<2?cloth:navy,...knuckle,.013,.012,.017,null,11)
    hand.tube(navy,at(x+.013,y,.018),at(x+.004,y,.023),.006,.004,7)
  }
  hand.ball(navy,...at(.157,.025,.022),.016,.035,.017,[-.12,.03,k*.54],16)
  hand.ball(cloth,...at(.153,.038,.028),.012,.023,.013,[0,.08,k*.54],14)
  seam([.19,-.019,.048],[.173,.032,.043],.0018,navy)
  for(let i=0;i<3;i++)seam([.193,.016-.007*i,.05],[.205,.021-.007*i,.048],.0015)
}

export function steering(parent){
  const wheel=group(parent,0,-.284,-.51)
  const body=new Batch(),piping=new Batch(),hands=new Batch(),patches=new Batch(),paddle=new Batch()
  const arms=[]
  const metal=phong(39,'#6a6e71')
  const fabric=phong(9,'#252b34')
  const team=phong(17,'#353a44')
  const rim=new Batch()
  rim.ring(leather,0,0,0,.178,.018,[0,0,0],80,12)
  rim.build(wheel,fabric)
  // Suede seam, contrasting cross-stitches and a centre alignment band.
  piping.ring('#392827',0,0,.014,.168,.0016,[0,0,0],72,5)
  const point=(angle,r,z)=>[Math.sin(angle)*r,Math.cos(angle)*r,z]
  for(let i=-37;i<=37;i++){
    const a=i*.035
    piping.tube('#b35934',point(a-.012,.166,.014),point(a+.011,.17,.016),.0007,.0007,4)
  }
  for(const a of [-.32,-.061,-.039,0,.039,.061,.32]){
    const color=Math.abs(a)>.3?'#34363b':Math.abs(a)>.05?'#110f14':gold
    piping.tube(color,point(a-.021,.178,0),point(a+.021,.178,0),.0187,.0187,18)
  }
  for(const k of [-1,1]){
    // Mount paddles to the steering column behind the rotating rim.
    paddle.box('#59636e',k*.137,-.264,-.552,.036,.091,.012,[0,0,k*.28])
    paddle.box('#222b36',k*.137,-.264,-.544,.031,.087,.008,[0,0,k*.28])
    paddle.box(steel,k*.128,-.236,-.539,.015,.003,.002,[0,0,k*.28])
    if(k>0)paddle.box(steel,k*.128,-.236,-.539,.003,.015,.002,[0,0,k*.28])
    body.box(steel,k*.113,-.006,-.005,.134,.042,.014,[0,0,.083*k])
    body.box('#272e38',k*.109,-.005,.004,.14,.037,.014,[0,0,.083*k])
    body.box('#10141c',k*.101,.002,.009,.073,.064,.013,[0,0,k*.125])
    for(const i of [-1,1]){
      const x=.1*k+i*.015,y=i*k*.003+.005
      body.tube('#818992',[x,y,.015],[x,y,.019],.012,.011,12)
      body.tube('#070811',[x,y,.019],[x,y,.02],.01,.01,12)
      body.tube(i<0?(k<0?'#ec4432':'#18a9ff'):gold,[x,y,.02],[x,y,.024],.008,.007,12)
    }
    body.tube('#151a21',[k*.054,-.024,.005],[k*.104,-.145,0],.012,.018,9)
    glove(hands,patches,k)
    const sleeve=new Batch()
    sleeve.tube(navy,[0,0,0],[0,1,0],.038,.066,16)
    sleeve.tube('#263247',[0,.04,0],[0,.22,0],.04,.046,16)
    sleeve.tube('#acb7c0',[0,.08,0],[0,.108,0],.042,.043,16)
    sleeve.tube('#374d75',[0,.29,0],[0,.36,0],.048,.05,16)
    arms.push({mesh:sleeve.build(parent,fabric),elbow:V(.274*k,-.497,-.256),wrist:V(.207*k,-.044,.043)})
  }
  paddle.build(parent,metal)
  body.tube('#0a0f16',[0,0,-.052],[0,0,.008],.06,.065,36)
  body.tube('#353e48',[0,0,.008],[0,0,.016],.065,.062,36)
  body.tube('#10141b',[0,0,.016],[0,0,.019],.051,.049,32)
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    body.tube(steel,point(a,.058,.016),point(a,.058,.019),.0045,.004,6)
    body.tube('#23282d',point(a,.058,.019),point(a,.058,.0195),.002,.002,6)
  }
  body.build(wheel,metal)
  piping.build(wheel,phong(22,'#353333',{emissive:'#100b02'}))
  hands.build(wheel,fabric);patches.build(wheel,team)
  const badge=texture(384,128,c=>{
    c.fillStyle='#0a111a';c.fillRect(0,0,384,128)
    c.fillStyle='#f0f3eb';c.font='italic 900 111px Arial';c.fillText('Astra',10,103,244)
    c.fillStyle=gold;c.fillText('63',264,103,110)
  })
  plane(wheel,basic(badge),0,.016,.021,.084,.028)
  const axis=V(0,1,0),dir=V()
  function steer(b){
    wheel.rotation.z=clamp(-.59*(b.turn||0)+(b.drift||0)*.43,-.56,.56)
    // Keep the elbows down and the cuffs attached to the rotating hands.
    for(const {mesh,wrist,elbow} of arms){
      mesh.position.copy(wrist).applyQuaternion(wheel.quaternion).add(wheel.position)
      dir.copy(elbow).sub(mesh.position)
      mesh.scale.y=dir.length()
      mesh.quaternion.setFromUnitVectors(axis,dir.normalize())
    }
  }
  return {steer,team}
}
