import * as T from 'three'
import {Batch,V,TAU,phong,basic,plane,texture,shadowMap,group,rgb} from './art.js'
import {frame} from './track.js'
import {Posture} from './posture.js'
import {limbs} from './limbs.js'
import {paint,numbers} from './race.js'

const ink='#121724',carbon='#262939',black='#10121b',white='#fff7eb',gold='#f8a932',
  steel='#a7acbf',titanium='#686979',leather='#202034',ice='#c9fcff'
const mats={
  enamel:phong(80,'#c3c9da'),rubber:phong(15,'#252835'),metal:phong(36,'#9c9da2'),
  fabric:phong(24,'#424455'),plastic:phong(66,'#727786'),
  luminous:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
  glass:phong(112,'#cdf3ff',{transparent:true,opacity:.65,depthWrite:false}),
  shadow:basic(shadowMap(),{transparent:true,depthWrite:false,opacity:.84}),
  visor:phong(90,'#ffffff'),
  ghost:basic(null,{transparent:true,color:0x87ffff,opacity:.33,depthWrite:false,side:T.FrontSide})
}
function lacquer(mat,strength){
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 view = normalize(vViewPosition);
      vec3 reflection = inverseTransformDirection(reflect(-view,normal),viewMatrix);
      float fresnel = pow(1.-abs(dot(normal,view)),3.);
      float shine = smoothstep(.01,.15,reflection.y)*(1.-smoothstep(.13,.55,reflection.y));
      float stripe = smoothstep(.972,1.,sin(reflection.x*9.+reflection.z*6.))*.4;
      vec3 sky = mix(vec3(.08,.07,.12),vec3(.36,.62,1.),smoothstep(.0,.26,reflection.y));
      outgoingLight += ${strength.toFixed(2)}*(.028+fresnel*.48+shine*.35+stripe*.15)*sky;
      #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>String(strength)
}
lacquer(mats.enamel,1.25);lacquer(mats.visor,2.4);lacquer(mats.metal,.7)
const decalCache=new Map()
function decal(text,bg,fg,w=512,h=192){
  const key=text+bg+fg+w+h
  if(decalCache.has(key))return decalCache.get(key)
  const map=texture(w,h,c=>{
    c.fillStyle=bg
    c.beginPath()
    c.moveTo(w*.12,0);c.lineTo(w,0);c.lineTo(w*.88,h);c.lineTo(0,h);c.closePath();c.fill()
    c.fillStyle=fg;c.font='italic 1000 '+h*.92+'px Arial Black, Arial'
    c.textAlign='center';c.textBaseline='middle'
    c.fillText(text,w*.49,h*.55,w*.81)
  },{alpha:true})
  const m=basic(map,{alphaTest:.4})
  decalCache.set(key,m)
  return m
}
const sponsor=basic(texture(768,216,c=>{
  // White keyline keeps the same sticker legible against all seven liveries.
  c.beginPath()
  c.moveTo(72,6);c.lineTo(762,6);c.lineTo(696,210);c.lineTo(6,210);c.closePath()
  c.fillStyle='#0c1b37';c.fill()
  c.strokeStyle='#fffbed';c.lineWidth=9;c.stroke()
  c.save();c.translate(139,102);c.transform(1,0,-.25,1,0,0)
  c.beginPath()
  for(const [x,y] of [[0,-84],[17,-17],[87,0],[15,17],[0,84],[-15,17],[-71,0],[-15,-17]])c.lineTo(x,y)
  c.fillStyle='#cbf942';c.fill();c.restore()
  c.fillStyle='#fffbed';c.font='italic 900 214px Arial Black, Arial'
  c.textAlign='center';c.textBaseline='alphabetic'
  c.fillText('Astra',444,182,477)
},{alpha:true}),{alphaTest:.5})
const wheelCache=new Map()
function wheel(parent,front,color,detail){
  const key=front+color+detail
  const wh=group(parent,0,front?.307:.326,front?-.715:.715)
  if(wheelCache.has(key)){
    wh.add(...wheelCache.get(key).map(o=>o.clone()))
    return wh
  }
  const tire=new Batch(),mag=new Batch(),rim=new Batch()
  const rr=front?.307:.326,w=front?.067:.102
  const profile=[[-1,.235],[-1,.26],[-.87,.288],[-.68,rr-.014],[-.38,rr-.004],[0,rr],[.38,rr-.004],[.68,rr-.014],[.87,.288],[1,.26],[1,.235]]
  if(!detail)profile.splice(3,2)
  const segments=detail?52:20
  for(let i=0;i<=segments;i++){
    const a=TAU*i/segments,y=Math.cos(a),z=Math.sin(a)
    for(let j=0;j<profile.length;j++){
      const [x,r]=profile[j],n=V(x*1.4,y*(1-Math.abs(x)*.8),z*(1-Math.abs(x)*.8)).normalize()
      tire.vertex(V(x*w,y*r,z*r),n,rgb(Math.abs(x)>.86?'#151620':'#292936'))
      const ix=i*profile.length+j
      if(i&&j)tire.idx.push(ix,ix-profile.length-1,ix-1,ix,ix-profile.length,ix-profile.length-1)
    }
  }
  mag.ring(ink,0,0,0,.222,.026,undefined,segments,6)
  for(const s of [-1,1]){
    const d=s*w*.73
    mag.ring('#424354',d,0,0,.222,.012,undefined,segments,5)
    rim.ring(color,d*1.13,0,0,.229,.005,undefined,segments,4)
    if(detail){
      for(let i=0;i<3;i++){
        const a=i*TAU/3
        for(let j=0;j<6;j++){
          const t=a+j*.045,pt=b=>[s*w*1.008,Math.cos(b)*.256,Math.sin(b)*.256]
          rim.tube(j<4?'#fff5ce':color,pt(t),pt(t+.035),.008,.008,4)
        }
      }
    }
    if(front||s===1){
      const r=front?.147:.114
      mag.ring(steel,d,0,0,r,.015,undefined,segments,5)
      mag.ring(titanium,d,0,0,r-.025,.013,undefined,segments,5)
      for(let j=0;j<(detail?10:5);j++){
        const a=j*TAU/(detail?10:5)
        mag.tube(gold,[d,Math.cos(a)*.044,Math.sin(a)*.044],[d,Math.cos(a+.35)*(r-.015),Math.sin(a+.35)*(r-.015)],.008,.007,5)
        if(detail)mag.ball('#292634',d+s*.014,Math.cos(a)*r,Math.sin(a)*r,.004,.006,.006,null,5)
      }
    }
  }
  for(let j=0;j<7;j++){
    const a=j*TAU/7
    mag.tube('#353848',[0,0,0],[0,Math.cos(a)*.223,Math.sin(a)*.223],.021,.014,6)
  }
  mag.tube(steel,[-.131,0,0],[.131,0,0],.038)
  tire.build(wh,mats.rubber,true);mag.build(wh,mats.metal,true);rim.build(wh,mats.enamel)
  wheelCache.set(key,[...wh.children])
  return wh
}
function body(parent,color,id,detail){
  const pearl=new Batch(),frame=new Batch(),trim=new Batch(),glass=new Batch(),lamp=new Batch()
  const accent=id===0?'#163378':'#182035'
  // Engine, monocoque frame and sump
  frame.ball(titanium,0,.466,.012,.194,.192,.238)
  frame.ball(ink,0,.548,.061,.188,.14,.238)
  pearl.loft(color,[[-.54,.524,.054,.031],[-.431,.437,.146,.133],[-.31,.365,.201,.183],[.08,.317,.194,.133],[.31,.316,.123,.069],[.36,.345,.026,.012]])
  trim.loft(ink,[[-.414,.275,.123,.02],[-.325,.217,.186,.036],[.1,.216,.181,.038],[.3,.284,.13,.042]])
  pearl.loft(color,[[-.52,.77,.06,.033],[-.371,.863,.177,.091],[-.197,.881,.208,.143],[-.07,.845,.192,.13],[.09,.828,.117,.04]])
  trim.loft(leather,[[-.035,.816,.131,.024],[.14,.805,.154,.042],[.33,.841,.179,.055],[.49,.921,.16,.04]])
  // Front fairing, nose, ram air intake and curved screen
  pearl.loft(color,[[-1.002,.826,.083,.018],[-.96,.824,.177,.067],[-.818,.828,.264,.113],[-.662,.796,.284,.141],[-.527,.739,.27,.149],[-.324,.618,.204,.102]],.72)
  trim.loft(ink,[[-1.005,.81,.089,.018],[-.977,.812,.119,.041],[-.917,.815,.102,.033]])
  glass.loft('#51739d',[[-.92,.895,.101,.008],[-.825,.955,.159,.05],[-.674,1.017,.188,.072],[-.55,1.069,.176,.046],[-.504,1.102,.148,.014]],.9)
  // Tail, seat pad, LED strip and exhaust
  pearl.loft(color,[[.276,.849,.137,.044],[.464,.89,.181,.101],[.581,.931,.175,.101],[.827,.999,.127,.064],[.949,1.022,.075,.023]])
  trim.loft(ink,[[.374,.815,.146,.043],[.557,.852,.165,.061],[.792,.931,.121,.047],[.94,1.002,.077,.018]])
  trim.loft(white,[[.473,.959,.167,.014],[.587,1.015,.167,.017],[.827,1.052,.128,.013],[.943,1.043,.073,.007]])
  lamp.tube('#ff2641',[-.063,1.012,.951],[.063,1.012,.951],.011)
  frame.tube(steel,[.136,.275,.1],[.221,.45,.531],.043,.061)
  frame.tube('#555266',[.221,.45,.531],[.252,.59,.807],.076,.067)
  frame.tube('#e9be84',[.251,.577,.781],[.259,.602,.829],.07,.068)
  trim.tube(ink,[.259,.603,.829],[.26,.607,.841],.053)
  frame.tube(titanium,[-.114,.327,.715],[-.136,.327,.715],.098)
  trim.tube(black,[-.141,.433,.02],[-.141,.422,.715],.012)
  trim.tube(black,[-.141,.23,.02],[-.141,.233,.715],.011)
  for(const s of [-1,1]){
    frame.tube(steel,[s*.124,.326,.715],[s*.167,.482,.074],.042,.072,7)
    frame.tube('#626677',[s*.117,.335,.713],[s*.167,.357,.075],.035,.059,6)
    frame.tube(steel,[s*.172,.427,.122],[s*.172,.804,-.386],.066,.054,6)
    frame.tube(ink,[s*.125,.56,.111],[s*.099,.873,.618],.032)
    frame.tube(steel,[s*.18,.4,.278],[s*.26,.4,.278],.012)
    frame.tube(gold,[s*.108,.31,-.715],[s*.115,.914,-.473],.032,.038)
    frame.tube(steel,[s*.108,.33,-.702],[s*.109,.52,-.631],.022)
    frame.tube(ink,[s*.107,.314,-.719],[s*.109,.4,-.686],.043)
    frame.ball('#df3e27',s*.09,.306,-.571,.036,.075,.035,[.35,0,0],9)
    trim.tube(black,[s*.074,.896,-.463],[s*.347,.884,-.399],.019)
    frame.tube(steel,[s*.202,.909,-.48],[s*.35,.896,-.448],.009)
    pearl.loft(color,[[-.844,.79,.029,.078,s*.213],[-.659,.686,.051,.178,s*.229],[-.49,.575,.062,.214,s*.205],[-.267,.481,.043,.224,s*.182],[.009,.387,.024,.109,s*.175]],.55,12)
    const panel=(c,pts)=>trim.quad(...(s>0?pts:[...pts].reverse()).map(([x,y,z])=>V(s*x,y,z)),c)
    panel(white,[[.287,.744,-.702],[.271,.545,-.481],[.224,.368,-.081],[.247,.557,-.316]])
    panel(accent,[[.271,.545,-.481],[.216,.276,-.282],[.196,.263,.147],[.224,.368,-.081]])
    panel(ink,[[.281,.759,-.661],[.251,.596,-.31],[.228,.631,-.253],[.252,.767,-.485]])
    lamp.tube(ice,[s*.083,.834,-.994],[s*.214,.864,-.925],.009,.016)
    lamp.tube(ice,[s*.214,.864,-.925],[s*.255,.879,-.836],.016,.004)
    trim.tube(ink,[s*.055,.783,-.995],[s*.261,.778,-.894],.016)
    trim.box(ink,s*.252,.744,-.827,.14,.017,.107,[.05,s*.25,s*.12])
    trim.tube(white,[s*.174,.885,.497],[s*.126,.991,.847],.014,.009)
    frame.tube(steel,[s*.137,.325,.715],[s*.153,.325,.715],.019)
    if(detail){
      for(let j=0;j<6;j++)frame.ball(steel,s*.201,.469+.081*Math.sin(j*TAU/6),.065+.081*Math.cos(j*TAU/6),.009,.009,.009,null,6)
      frame.tube('#858c9a',[s*.235,.923,-.467],[s*.25,.925,-.425],.012)
      trim.tube('#323749',[s*.12,.508,-.654],[s*.085,.606,-.731],.016)
      plane(parent,sponsor,s*.263,.474,-.304,.406,.114,[0,s*(Math.PI/2-.155),s*.04,'YXZ'])
      plane(parent,decal(String(numbers[id]),white,ink,256,192),s*.177,.947,.632,.166,.094,[0,s*Math.PI/2,0])
    }
  }
  pearl.loft(color,[[-.982,.487,.04,.008],[-.858,.608,.089,.025],[-.739,.646,.094,.017],[-.584,.61,.086,.021],[-.497,.521,.073,.019]])
  if(detail){
    plane(parent,decal(String(numbers[id]),white,ink,256,192),0,.987,-.86,.197,.131,[-.846,Math.PI,0,'YXZ'])
    plane(parent,decal(String(numbers[id]),ink,white,256,192),0,.956,.907,.116,.052,[.42,0,0])
  }
  frame.build(parent,mats.metal,true);trim.build(parent,mats.plastic,true)
  pearl.build(parent,mats.enamel,true);lamp.build(parent,mats.luminous,false,false)
  glass.build(parent,mats.glass,false,false)
  const led=plane(parent,basic(null,{color:0xff1333}),0,1.019,.961,.123,.019)
  return led
}

function rider(parent,color,id,detail){
  const suit=new Batch(),shell=new Batch(),visor=new Batch(),armour=new Batch()
  const core=group(parent,0,.935,.252)
  const stripe=id===0?'#243e94':color
  // Soft armour and tailored leather panels
  suit.ball(ink,0,.012,.008,.197,.139,.186,[.15,0,0])
  suit.loft(leather,[[-.52,.265,.165,.108],[-.42,.258,.233,.156],[-.255,.166,.211,.165],[-.1,.088,.172,.14],[.04,.011,.174,.124]],.85)
  suit.loft(color,[[-.502,.278,.173,.111],[-.429,.29,.249,.154],[-.303,.239,.223,.165],[-.187,.18,.185,.131],[-.051,.116,.15,.073]])
  suit.loft(white,[[-.222,.208,.188,.119],[-.169,.179,.19,.121],[-.128,.145,.168,.127]])
  suit.loft(ink,[[-.47,.389,.049,.044],[-.384,.412,.103,.082],[-.23,.327,.114,.071],[-.086,.219,.076,.014]])
  suit.loft(color,[[-.436,.451,.063,.035],[-.349,.442,.082,.058],[-.23,.354,.084,.053],[-.098,.24,.069,.019]])
  suit.tube(leather,[0,.301,-.436],[0,.381,-.547],.11)
  for(let s of [-1,1]){
    suit.ball(ink,s*.148,-.044,-.018,.094,.097,.136)
    suit.ball(color,s*.215,.268,-.405,.105,.107,.112)
    armour.ball(white,s*.256,.302,-.41,.079,.073,.097)
    if(detail){
      suit.tube(white,[s*.159,.086,.083],[s*.124,.14,-.11],.008)
      suit.tube(color,[s*.172,.025,.116],[s*.101,.014,.173],.007)
      suit.tube(white,[s*.133,.207,-.163],[s*.19,.327,-.292],.013)
    }
  }
  const head=group(parent,0,1.4,-.374)
  shell.ball(white,0,.013,0,.156,.17,.19,[.02,0,0],detail?32:14)
  shell.loft(ink,[[-.223,-.062,.085,.031],[-.195,-.07,.123,.066],[-.107,-.084,.143,.076],[.066,-.082,.134,.061],[.128,-.059,.082,.041]])
  shell.ball(color,.001,.05,.022,.153,.139,.179,[.05,0,0],detail?28:12)
  shell.ball(ink,0,.06,.027,.078,.134,.181,[.08,0,0],detail?24:12)
  visor.loft('#142847',[[-.232,.012,.059,.034],[-.213,.012,.109,.053],[-.165,.017,.144,.063],[-.079,.022,.159,.068],[.006,.033,.158,.054],[.04,.039,.151,.019]],.86,detail?30:14)
  shell.loft(color,[[-.238,-.086,.062,.018],[-.206,-.094,.114,.037],[-.096,-.095,.142,.033],[.035,-.079,.134,.024]])
  for(let s of [-1,1]){
    shell.tube(ink,[s*.159,.021,-.031],[s*.164,.021,-.031],.027)
    shell.tube(steel,[s*.165,.021,-.031],[s*.166,.021,-.031],.013)
    shell.tube(white,[s*.141,.063,.065],[s*.082,.092,.159],.011)
    shell.tube(color,[s*.124,-.042,.083],[s*.057,-.013,.18],.014)
    shell.tube(ink,[s*.128,.124,-.095],[s*.076,.16,-.025],.011)
  }
  shell.loft(ink,[[.107,.09,.119,.017],[.191,.068,.097,.009],[.221,.068,.073,.005]])
  shell.build(head,mats.enamel,true)
  visor.build(head,mats.visor)
  armour.build(core,mats.plastic,true)
  suit.build(core,mats.fabric,true)
  if(detail){
    plane(head,decal('SUZUKA',white,ink),0,.017,.209,.095,.033)
    plane(core,decal(String(numbers[id]),white,ink,256,192),0,.381,-.193,.149,.114,[-.74,0,0])
    plane(core,decal('RIDER',ink,white),0,.148,.039,.193,.047,[-.8,0,0])
  }
  const pose=new Posture()
  const moveLimbs=limbs(parent,pose,mats.fabric,color,stripe,detail)
  function ride(b,t){
    pose.update(b,t)
    core.position.copy(pose.seat)
    core.quaternion.copy(pose.rotation)
    head.position.copy(pose.head)
    head.rotation.set(pose.euler.x*.34,-.32*pose.hang,.42*(b.lean||0),'ZXY')
    moveLimbs()
  }
  return {head,ride,pose}
}
function lowDetail(parent,color){
  const shape=new Batch()
  for(const z of [-.715,.715])shape.tube(black,[-.095,.32,z],[.095,.32,z],.32,.32,10)
  shape.ball(color,0,.597,-.12,.258,.362,.701,null,7)
  shape.tube(steel,[0,.31,.72],[0,.526,.03],.105,.12,5)
  shape.tube(color,[0,.72,.034],[0,.997,.912],.157,.088,6)
  shape.tube(ink,[0,.881,.265],[0,1.137,-.145],.187,.221,7)
  shape.ball(color,0,1.17,-.102,.297,.196,.307,null,7)
  shape.ball(white,0,1.36,-.374,.156,.162,.18,null,7)
  for(const s of [-1,1]){
    shape.tube(ink,[s*.17,.43,.26],[s*.239,.601,-.069],.066,.102,5)
    shape.tube(color,[s*.239,.601,-.069],[s*.14,.96,.279],.079,.105,5)
    shape.tube(color,[s*.284,.861,-.382],[s*.238,1.19,-.097],.072,.104,5)
  }
  return shape.build(parent,mats.plastic)
}
export function makeBike(parent,id=0,color=paint[id],ghost=false){
  const detail=!id&&!ghost,root=group(parent),pivot=group(root,0,.011,0)
  const rear=wheel(pivot,false,color,detail),front=wheel(pivot,true,color,detail)
  const led=body(pivot,color,id,detail)
  const {head,ride,pose}=rider(pivot,color,id,detail)
  if(ghost)root.traverse(o=>{if(o.isMesh){o.material=mats.ghost;o.castShadow=false;o.receiveShadow=false}})
  else {
    plane(root,mats.shadow,0,.014,.03,1.3,2.87,[-Math.PI/2,0,0])
    for(let d of [-.715,.715])plane(root,mats.shadow,0,.018,d,.43,.77,[-Math.PI/2,0,0])
  }
  const low=!detail&&!ghost?lowDetail(root,color):null
  return {root,pivot,head,pose,place(b,t=0,distance=0,alpha=1){
    if(ghost)mats.ghost.opacity=.33*alpha
    const p=frame(b.s),lean=b.lean||0
    root.position.set(p.x-p.tz*b.d,p.y+p.bank*b.d+.012,p.z+p.tx*b.d)
    root.rotation.set(Math.atan(p.grade),p.yaw-Math.atan2(b.side||0,b.v+4),Math.atan(p.bank),'YXZ')
    pivot.rotation.z=-lean
    if(low){
      low.visible=distance>31
      pivot.visible=!low.visible
      low.rotation.z=-lean
      low.position.y=.021+.081*(1-Math.cos(lean))
      if(low.visible)return
    }
    pivot.position.y=.012+.093*(1-Math.cos(lean))
    pivot.rotation.x=b.force||0
    ride(b,t)
    rear.rotation.x=front.rotation.x=-b.roll
    led.scale.y=b.brake>.15?.041:.012
    led.scale.x=b.brake>.15?.154:.109
  }}
}
