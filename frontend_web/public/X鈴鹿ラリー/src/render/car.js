import * as T from '../three.js'
import {Batch,V,TAU,phong,basic,plane,texture,shadowMap,group,rgb} from './art.js'
import {frame,clamp,random} from '../sim/track.js'
import {carStance} from './stance.js'
import {numbers,riders} from '../sim/race.js'
import {clearCoat} from './reflections.js'

const ink='#10131a',carbon='#252937',rubber='#211e1e',aluminium='#bcc3c5',ivory='#fff9e6',gold='#ecac43'
const paint=phong(68,'#a6aeb6'),trim=phong(18,'#444244'),glass=phong(68,'#404850')
const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const blob=shadowMap()
clearCoat(paint)
clearCoat(glass,true)
const tinted=clearCoat(phong(68,'#404850',{
  transparent:true,opacity:.68,depthWrite:false,forceSinglePass:true
}),true)
const decals=new Map()
function logo(type,label='Astra'){
  const key=type+label
  if(decals.has(key))return decals.get(key)
  const square=type==='number',w=square?320:768,h=square?320:216
  const map=texture(w,h,c=>{
    if(square){
      c.fillStyle=ivory;c.fillRect(0,0,w,h)
      c.fillStyle=ink;c.fillRect(9,9,w-18,56)
      c.fillStyle='#ffce43';c.font='italic 900 40px Arial';c.textAlign='center'
      c.fillText('X SUZUKA',160,52)
      c.font='italic 1000 252px Arial Black, Arial';c.fillStyle='#111420'
      c.fillText(label,151,281,278)
    }else if(type==='visor'){
      c.fillStyle=ink;c.fillRect(0,0,w,h)
      c.fillStyle='#ffce43';c.fillRect(0,185,w,31)
      c.font='italic 1000 156px Arial Black, Arial';c.textAlign='center';c.fillStyle=ivory
      c.fillText(label,w/2,146,704)
    }else{
      c.beginPath();c.moveTo(72,6);c.lineTo(762,6);c.lineTo(696,210);c.lineTo(6,210);c.closePath()
      c.fillStyle='#0c1b37';c.fill();c.strokeStyle='#fffbed';c.lineWidth=10;c.stroke()
      c.translate(139,103);c.transform(1,0,-.25,1,0,0)
      c.beginPath()
      for(const [x,y] of [[0,-85],[17,-17],[84,0],[15,17],[0,84],[-15,17],[-77,0],[-15,-17]])c.lineTo(x,y)
      c.fillStyle='#d5fd43';c.fill();c.setTransform(1,0,0,1,0,0)
      c.fillStyle=ivory;c.font='italic 900 214px Arial Black, Arial';c.textAlign='center'
      c.fillText(label,444,182,477)
    }
  },{alpha:true})
  const m=basic(map,{alphaTest:.47})
  decals.set(key,m)
  return m
}
// Combine labels using the same material. A full set of number plates on
// four body panels costs a single draw, even when the field is packed.
const panel=new T.PlaneGeometry()
function patches(parent,material,locations){
  const batch=new Batch()
  for(const [x,y,z,w,h,angle] of locations)
    batch.add(panel,V(x,y,z),V(w,h,1),0xffffff,angle)
  return batch.build(parent,material,false,false)
}
const wheels=new Map()
function wheel(side,detail){
  const key=side+':'+detail
  if(wheels.has(key))return wheels.get(key).clone()
  const t=new Batch(),n=detail?30:14
  const axle=(color,x,r,len,seg=n)=>t.tube(color,[side*x,0,0],[side*(x+len),0,0],r,r,seg)
  axle(rubber,-.113,.338,.226)
  axle('#16151b',.109,.283,.009)
  axle('#605a52',.12,.214,.006)
  axle(ink,.128,.18,.004)
  axle(aluminium,.131,.073,.036,10)
  axle(ink,.169,.039,.013,8)
  if(detail){
    t.ring('#373131',side*.103,0,0,.302,.025,undefined,n,6)
    t.ring('#ebe6d7',side*.134,0,0,.205,.014,undefined,n,6)
    for(let i=0;i<n;i++){
      const a=i*TAU/n,cos=Math.cos(a),sin=Math.sin(a)
      t.box(i%3?'#35302e':'#443b32',0,.336*cos,.336*sin,.237,.035,.047,[a,0,i%2?.06:-.06])
    }
  }
  for(let i=0;i<(detail?12:6);i++){
    const a=i*TAU/(detail?12:6)
    t.box(ivory,side*.141,.127*Math.cos(a),.127*Math.sin(a),.034,.152,detail?.027:.044,[a,0,0])
    if(detail&&i%2===0)t.box('#433933',side*.17,.052*Math.cos(a),.052*Math.sin(a),.02,.017,.017,[a,0,0])
  }
  const mesh=new T.Mesh(t.geometry(),trim)
  mesh.castShadow=true
  wheels.set(key,mesh)
  return mesh.clone()
}
// Fine splatter gathers on the sills, behind the wheels, and on the hatch.
function silt(){
  const rng=random(54837)
  return texture(1024,256,c=>{
    const g=c.createLinearGradient(0,50,0,256)
    g.addColorStop(0,'rgba(136,78,33,0)');g.addColorStop(1,'rgba(107,67,41,.64)')
    c.fillStyle=g;c.fillRect(0,0,1024,256)
    for(let i=0;i<4600;i++){
      const x=rng()*1024,y=254-245*rng()**3.44
      const r=(.37+6.3*rng()**5)*(.41+y/245)
      c.fillStyle=['#422517','#976241','#bf8754','#683b20','#cd9f77'][i%5]
      c.globalAlpha=.25+rng()*.69
      c.beginPath();c.ellipse(x,y,r,r*(1+rng()*1.2),-.62,0,TAU);c.fill()
    }
  },{alpha:true})
}
const mudMap=silt()
const windshield='#09131f'
function rallyKit(trim,lenses){
  // A removable four-lamp pod, with recessed lenses, fixed to the grille.
  trim.box(ink,0,.382,-2.234,1.032,.046,.118)
  for(const x of [-.369,-.123,.123,.369]){
    const y=.515-.062*Math.abs(x)
    trim.tube(ink,[x,y,-2.17],[x,y,-2.295],.089,.117,20)
    trim.ring('#a6b0b8',x,y,-2.298,.097,.012,[0,0,0],20,6)
    trim.tube('#526270',[x,y,-2.29],[x,y,-2.301],.088,.087,18)
    lenses.ball('#ffdd87',x,y,-2.305,.079,.079,.015,null,16)
    lenses.ball('#fffbe2',x-.006,y+.012,-2.318,.059,.048,.009,null,14)
    for(const dx of [-.034,0,.034])lenses.box('#ffdb88',x+dx,y,-2.327,.006,.092,.003)
  }
  // The two seats and the cross brace are visible through the tinted windows.
  trim.box(ink,0,1.428,.546,1.316,.022,1.608)
  trim.box(ink,0,1.018,.269,1.598,.03,2.91)
  trim.box(carbon,0,1.057,-.559,1.51,.067,.354)
  for(const k of [-1,1]){
    trim.tube('#828894',[k*.627,1.394,.612],[-k*.654,1.032,1.43],.031,.031,8)
    trim.tube('#9b9aa0',[k*.627,1.394,.612],[k*.754,1.029,1.565],.028,.028,8)
    const x=k*.36
    trim.box(ink,x,1.2,.248,.415,.368,.14,[-.14,0,0])
    trim.ball('#16233a',x,1.047,.013,.23,.124,.172)
    for(const d of [-1,1])trim.tube('#d7212f',[x+d*.164,1.123,.015],[x+d*.109,1.01,-.189],.024,.025,6)
    trim.ball('#d9dde1',x,1.234,.029,.15,.165,.17,null,20)
    trim.ball('#131d31',x,1.237,-.053,.153,.071,.132,null,18)
    trim.ball('#28405b',x,1.253,-.066,.146,.035,.122)
    trim.ball('#df2735',x,1.354,.023,.043,.05,.13)
    trim.tube(ink,[x+k*.134,1.221,.013],[x+k*.159,1.221,.013],.045,.045,10)
    trim.tube(aluminium,[k*.58,.901,-1.821],[k*.58,.923,-1.821],.041,.041,12)
    trim.box(ink,k*.58,.924,-1.821,.014,.006,.073)
  }
  trim.ring(ink,-.36,1.089,-.285,.145,.018,[-.36,0,0],20,6)
}
function body(parent,col,id,detail){
  const shell=new Batch(),black=new Batch(),windows=new Batch(),lamps=new Batch(),stop=new Batch()
  const blue=id?'#151c32':'#163378',stripe=id?'#f1ede2':'#243e94'
  const num=String(numbers[id])
  // Stations along Z. The lower edge follows both real wheel openings.
  const stations=[[-2.13,.72,.765,.255],[-2.055,.89,.826,.23],[-1.84,.94,.878,.23],[-1.79,.94,.891,.43],
    [-1.71,.94,.906,.637],[-1.52,.94,.924,.774],[-1.32,.94,.937,.82],[-1.12,.94,.948,.774],
    [-.93,.94,.958,.637],[-.85,.94,.965,.43],[-.81,.94,.97,.24],[.81,.94,.994,.24],
    [.85,.94,.995,.43],[.93,.94,.995,.637],[1.12,.94,.995,.774],[1.32,.94,.995,.82],
    [1.52,.94,.994,.774],[1.71,.94,.99,.637],[1.79,.94,.982,.43],[1.84,.94,.978,.25],
    [2.01,.893,.962,.275],[2.083,.81,.938,.32]]
  const sections=stations.map(([z,w,y,base])=>[
    V(-w,base,z),V(-w,y-.085,z),V(-w*.9,y,z),V(0,y+.033,z),V(w*.9,y,z),V(w,y-.085,z),V(w,base,z)
  ])
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    for(let j=0;j<6;j++)shell.quad(a[j],b[j],b[j+1],a[j+1],col)
  }
  for(const [x,y,z,h] of [[.72,.507,-2.125,.495],[.81,.63,2.078,.613]])shell.box(col,0,y,z,x*2,h,.016)
  black.box(ink,0,.378,0,1.36,.37,4.08)
  black.box(carbon,0,.65,0,1.55,.29,3.8)
  // A-pillar to truncated hatch. Glass sits between painted metal pillars.
  const cabin=[[-1.02,.921,.84],[-.261,1.436,.684],[-.112,1.476,.678],[.56,1.49,.68],[1.18,1.462,.687],[1.414,1.413,.692],[1.891,.958,.844]]
  const rail=(i,k)=>V(cabin[i][2]*k,cabin[i][1],cabin[i][0])
  for(let i=1;i<cabin.length;i++){
    const glassPanel=i===1||i===6
    const target=glassPanel?windows:shell
    target.quad(rail(i-1,-1),rail(i,-1),rail(i,1),rail(i-1,1),glassPanel?windshield:col)
    if(glassPanel)for(const k of [-1,1])shell.tube(col,rail(i-1,k),rail(i,k),.051,.047,6)
  }
  const n=detail?16:8
  for(const k of [-1,1]){
    const at=(x,y,z)=>V(x*k,y,z)
    const panel=(batch,tone,...pts)=>batch.quad(...pts.map(q=>at(...q)),tone)
    panel(windows,windshield,[.856,.953,-.994],[.684,1.436,-.261],[.692,1.413,1.414],[.855,.971,1.89])
    panel(shell,col,[.692,1.413,1.414],[.855,.971,1.89],[.861,.978,1.235],[.713,1.406,.984])
    panel(black,ink,[.864,.945,.33],[.685,1.452,.345],[.685,1.452,.441],[.864,.945,.45])
    for(let i=2;i<=5;i++){
      shell.tube(col,rail(i-1,k),rail(i,k),.05,.049,7)
      black.tube(ink,rail(i-1,k).add(V(k*.012,-.037,0)),rail(i,k).add(V(k*.012,-.037,0)),.031,.031,5)
    }
    black.tube(ink,at(.865,.946,-.98),at(.865,.983,1.807),.025,.021,6)
    shell.box(blue,k*.94,.285,0,.08,.105,1.89)
    black.box(ink,k*.953,.209,0,.102,.062,1.75)
    panel(shell,blue,[.944,.328,-.86],[.944,.329,.885],[.944,.833,1.05],[.944,.534,-.86])
    panel(shell,ivory,[.945,.544,-.865],[.945,.677,.21],[.945,.878,.976],[.945,.799,-.53])
    panel(shell,stripe,[.946,.306,-.77],[.946,.326,.63],[.946,.402,.68],[.946,.37,-.79])
    black.box(ink,k*.951,.853,.33,.035,.042,.18)
    black.tube(ink,at(.95,.292,.49),at(.95,.89,.49),.006,.006,4)
    if(detail){
      black.tube(carbon,at(.847,.991,-.584),at(1.027,1.077,-.635),.032,.041,7)
      shell.ball(col,k*1.057,1.084,-.642,.123,.069,.091,null,10)
      black.box(ink,k*1.06,1.085,-.58,.188,.095,.042)
      black.box('#89959d',k*1.06,1.085,-.555,.154,.074,.009)
    }else{
      black.tube(ink,at(.84,1.01,-.584),at(1.012,1.07,-.635),.025,.035,5)
      shell.box(col,k*1.051,1.081,-.642,.185,.096,.089,[0,k*.19,0])
      black.box('#586571',k*1.057,1.081,-.589,.147,.073,.012,[0,k*.19,0])
    }
    for(const z of [-1.32,1.32]){
      // Raised composite flares wrap the fender, leaving a dark recessed well.
      const arc=(i,r,x)=>at(x,.355+r*Math.sin(i*Math.PI/n),z+r*Math.cos(i*Math.PI/n))
      for(let i=0;i<n;i++){
        for(const [r,R,x,X,c] of [[.423,.466,1.024,1.036,ink],[.466,.525,1.036,.994,col],[.525,.536,.994,.914,col]]){
          const a=arc(i,r,x),b=arc(i+1,r,x),u=arc(i+1,R,X),v=arc(i,R,X)
          ;(c===ink?black:shell).quad(a,b,u,v,c)
        }
        black.quad(arc(i,.424,.69),arc(i+1,.424,.69),arc(i+1,.424,1.025),arc(i,.424,1.025),ink)
      }
      black.box(ink,.899*k,.239,z+.405,.251,.306,.032,[-.17,0,0])
      shell.box(col,.898*k,.11,z+.43,.246,.035,.034,[-.17,0,0])
    }
    // Split headlamps and daytime running lights.
    black.box(ink,.602*k,.692,-2.123,.435,.176,.076,[0,-k*.22,0])
    for(const dx of [.493,.651]){
      if(detail)black.tube('#9ea8ac',at(dx,.683,-2.143),at(dx,.683,-2.19),.068,.064,12)
      lamps.tube('#efffff',at(dx,.683,-2.192),at(dx,.683,-2.201),.046,.045,10)
    }
    lamps.box('#ddf6ff',k*.6,.763,-2.183,.389,.023,.028)
    black.box(ink,.673*k,.399,-2.119,.243,.18,.071)
    black.box(ink,.663*k,.828,2.069,.431,.188,.078,[0,.12*k,0])
    stop.box('#ff291c',.666*k,.854,2.122,.38,.046,.025)
    stop.box('#ff3422',.819*k,.807,2.109,.048,.126,.024)
    stop.box('#ff7961',.666*k,.861,2.138,.359,.011,.008)
    for(let j=0;j<3;j++)stop.box('#ff5439',k*(.527+j*.071),.791,2.123,.04,.027,.018)
    lamps.box('#ffad45',.759*k,.773,2.116,.068,.021,.012)
    shell.box(blue,.731*k,.431,2.051,.28,.178,.11)
    // Wing uprights and endplates.
    black.tube(ink,at(.548,1.252,1.578),at(.548,1.528,1.913),.042,.032,6)
    black.box(carbon,.856*k,1.524,1.87,.041,.199,.414,[.19,0,0])
    shell.box(col,.88*k,1.571,1.872,.012,.054,.376,[.19,0,0])
    // Nearest opponents are often less than a car length from the glass.
    black.tube(ink,[k*.836,.979,1.908],[k*.683,1.416,1.438],.026,.026,6)
    if(!detail){
      black.box(ink,.68*k,.678,2.106,.317,.022,.012)
      black.box('#46494e',.695*k,.573,2.116,.278,.022,.015)
      black.box('#11131a',.692*k,.489,2.115,.25,.097,.01)
    }
    black.box('#838793',.548*k,1.554,2.044,.052,.021,.011)
    if(detail){
      for(let i=0;i<4;i++)black.box(ink,.485*k,.95-i*.014,-1.092-i*.122,.23,.028,.076,[.125,0,0])
      for(let i=0;i<3;i++)black.box(ink,k*(.285+i*.128),.291,1.98,.024,.17,.39)
      for(let j=0;j<6;j++)black.box('#a79883',.591*k,.336+j*.025,-2.161,.058,.008,.007)
    }
  }
  black.tube(ink,[-.801,1.008,1.867],[.801,1.008,1.867],.018,.018,6)
  black.tube(ink,[.028,1.005,1.887],[-.51,1.068,1.81],.014,.014,6)
  black.tube(ink,[-.719,1.084,1.796],[-.127,1.064,1.817],.011,.011,6)
  for(let i=0;i<7;i++){
    const y=1.022+i*.048,z=1.834-i*.0503,w=.79-i*.017
    black.tube('#303337',[-w,y,z],[w,y,z],.0018,.0018,3)
  }
  if(detail){
    // Windscreen surround, wipers and hatch defroster strips.
    for(const k of [-1,1]){
      black.tube(ink,[k*.805,.971,-.978],[k*.659,1.424,-.264],.021,.021,6)
      black.tube(ink,[k*.823,.988,-.945],[k*.018,1.028,-.88],.012,.012,5)
      black.tube(ink,[k*.301,.98,-.969],[k*.656,1.038,-.865],.009,.009,6)
      for(let i=0;i<3;i++){
        black.box(carbon,k*.48,.995-.013*i,-1.148-.125*i,.253,.024,.066,[.12,0,0])
      }
      // Sculpted lower bumper and retroreflective trim.
      shell.box(blue,k*.431,.425,2.095,.269,.173,.05,[0,0,.44*k])
      shell.box(blue,k*.725,.503,2.091,.296,.18,.07)
      shell.box(ivory,k*.691,.619,2.104,.312,.037,.019)
      black.box(ink,k*.732,.501,2.134,.208,.127,.021)
      for(const h of [.468,.507,.546])black.box('#57535a',k*.732,h,2.15,.178,.012,.021)
      black.box(ink,k*.671,.683,2.11,.334,.032,.011)
      black.tube(ink,[k*.871,.965,-.87],[k*.94,.904,-.775],.011,.011,5)
      black.box(ink,k*.951,.83,-.767,.008,.134,.016)
      black.box(ink,k*.85,.829,1.991,.045,.118,.154,[0,k*.44,0])
      // Side body creases, roof rails, and a thin contrasting beltline.
      black.tube(ink,[k*.902,.939,-.854],[k*.895,.963,1.68],.009,.009,5)
      shell.box(blue,k*.643,1.467,.621,.059,.029,1.38)
      black.box(ink,k*.425,1.573,-.035,.047,.048,.085)
    }
    black.box(ink,0,.485,2.095,.564,.217,.033)
    black.ring('#ff652a',.341,.322,2.16,.049,.013,[0,0,0],14,5)
    plane(parent,logo('visor','A S T R A'),0,1.56,2.046,.891,.072)
    black.box(ink,0,.689,-2.18,.486,.124,.026)
  }
  // Front intake, lower skid plate and rear diffuser.
  black.box(ink,0,.46,-2.148,1.026,.338,.054)
  black.box(ink,0,.707,-2.143,.78,.118,.063)
  black.box(carbon,0,.219,-2.023,1.826,.084,.38)
  shell.box(blue,0,.265,-2.17,1.648,.036,.08)
  if(detail){
    for(let j=0;j<9;j++)black.box('#52545b',0,.335+j*.032,-2.181,.885,.009,.01)
    for(let i=-2;i<=2;i++)black.box(ink,i*.178,.46,-2.186,.021,.313,.009)
    rallyKit(black,lamps)
    black.ring('#fb4734',-.564,.348,-2.235,.048,.013,[0,0,0],14,5)
    black.tube(ink,[.411,1.46,.607],[.411,1.86,.843],.009,.005,4)
  }
  black.box(ink,0,.26,1.98,1.738,.14,.284)
  black.tube(aluminium,[-.572,.33,1.995],[-.572,.33,2.178],.085,.085,16)
  black.tube(ink,[-.572,.33,2.178],[-.572,.33,2.183],.068,.067,16)
  black.box(carbon,0,1.559,1.868,1.739,.066,.321,[.16,0,0])
  shell.box(col,0,1.56,2.027,1.721,.069,.027)
  stop.box('#ff1a10',0,1.413,1.476,.55,.033,.033)
  black.box(ink,0,.804,2.105,.994,.136,.03)
  // Roof scoop, splitter and event decals.
  shell.loft(col,[[-.136,1.53,.245,.063],[.004,1.533,.25,.065],[.38,1.48,.18,.018]],.5,12)
  black.box(ink,0,1.538,-.14,.415,.062,.013)
  patches(parent,logo('number',num),[
    ...[-1,1].map(k=>[k*.953,.619,-.381,.545,.545,[0,k*Math.PI/2,0]]),
    [0,1.499,.78,.66,.66,[-Math.PI/2,0,0]],
    [.544,1.167,1.722,.264,.268,[-.813,0,0]]
  ])
  if(!id||detail){
    patches(parent,logo('sponsor'),[
      ...[-1,1].map(k=>[k*.953,.598,.359,.849,.24,[0,k*Math.PI/2,0]]),
      [0,.688,-2.197,.445,.123,[0,Math.PI,0]],
      [0,.953,-1.571,1.11,.421,[-Math.PI/2-.095,0,Math.PI]],
      [0,.81,2.126,.576,.162]
    ])
    plane(parent,logo('visor','ASTRA  •  RALLY'),0,1.392,-.371,1.344,.147,[-2.167,0,Math.PI])
    plane(parent,logo('visor','XSR   '+num),0,.495,2.118,.445,.126)
  }else{
    black.box(ink,0,.493,2.097,.636,.19,.032)
    patches(parent,logo('visor',riders[id]),[
      ...[-1,1].map(k=>[k*.953,.598,.359,.756,.187,[0,k*Math.PI/2,0]]),
      [0,.497,2.118,.549,.147],
      [0,1.392,-.371,1.344,.147,[-2.167,0,Math.PI]]
    ])
  }
  shell.build(parent,paint,true)
  windows.build(parent,detail?tinted:glass,true)
  black.build(parent,trim,true)
  lamps.build(parent,lit)
  const lights=stop.build(parent,lit.clone())
  return lights.material
}

export function makeCar(scene,id,col){
  const root=group(scene),pose=group(root),chassis=group(pose)
  const near=group(chassis),brake=body(near,col,id,!id)
  // Distant cars share one batch per body. Match the near car's hatch,
  // windscreen rake and wheelbase to avoid popping during overtakes.
  const far=group(chassis)
  if(id){
    const f=new Batch()
    f.loft(col,[[-2.12,.531,.841,.272],[-1.67,.587,.966,.337],[.79,.614,.975,.39],[1.89,.606,.965,.375],[2.09,.599,.844,.33]],.29,12)
    const front=(k,h)=>h?V(k*.683,1.469,-.258):V(k*.863,.904,-1.073)
    const rear=(k,h)=>h?V(k*.692,1.448,1.4):V(k*.871,.947,1.925)
    const pane='#394654'
    f.quad(front(-1,0),front(1,0),front(1,1),front(-1,1),pane)
    f.quad(rear(1,0),rear(-1,0),rear(-1,1),rear(1,1),pane)
    f.box(col,0,1.462,.56,1.414,.059,1.718)
    f.box(ink,0,.768,2.089,1.745,.196,.091)
    f.box(ink,0,.286,2.038,1.717,.137,.154)
    f.box(ink,0,.474,-2.127,1.16,.395,.071)
    f.box(ink,0,1.547,1.872,1.756,.092,.325)
    f.box(col,0,1.532,-.023,.471,.095,.267)
    for(const k of [-1,1]){
      f.quad(front(k,0),front(k,1),rear(k,1),rear(k,0),pane)
      f.tube(col,front(k,0),front(k,1),.064,.057,4)
      f.tube(col,rear(k,0),rear(k,1),.115,.088,4)
      f.box('#ff442d',k*.643,.821,2.142,.42,.067,.022)
      f.box('#fff9df',k*.597,.696,-2.134,.39,.104,.067)
      f.box('#182236',k*.962,.358,0,.05,.173,1.82)
      f.box(ink,k*.567,1.409,1.784,.077,.31,.122,[.66,0,0])
      for(const z of [-1.32,1.32]){
        f.tube(rubber,[k*.731,.354,z],[k*1.01,.354,z],.359,.359,9)
        f.tube('#a9a8a4',[k*1.01,.354,z],[k*1.018,.354,z],.193,.193,7)
      }
    }
    f.build(far,trim)
  }
  const grime=basic(mudMap,{transparent:true,depthWrite:false,opacity:0})
  patches(near,grime,[
    [0,.529,2.168,1.812,.629],
    ...[-1,1].map(k=>[k*.97,.488,0,1.71,.515,[0,k*Math.PI/2,0]])
  ])
  const hubs=[]
  for(const k of [-1,1])for(const z of [-1.32,1.32]){
    const pivot=group(pose,k*.872,.354,z),mesh=wheel(k,!id)
    pivot.add(mesh);hubs.push({pivot,mesh,z,k})
  }
  const patch=plane(root,basic(blob,{transparent:true,depthWrite:false,opacity:.92}),0,.024,0,3.18,5.47,[-Math.PI/2,0,0])
  const shade=plane(root,basic(blob,{transparent:true,depthWrite:false,opacity:.96}),0,.04,0,3.98,6.95,[-Math.PI/2,0,0])
  function place(b,t,distance=0){
    const p=frame(b.s),stance=carStance(b,p)
    root.position.set(p.x-p.tz*b.d,p.y+b.d*p.bank,p.z+p.tx*b.d)
    root.rotation.set(0,p.yaw,0)
    pose.position.y=b.air||0
    grime.opacity=clamp((b.s||0)/580+.22,0,.87)
    const yaw=b.drift||0,lean=b.lean||0
    pose.rotation.set(stance.pitch,-yaw,stance.bank,'YXZ')
    chassis.position.y=b.travel||0
    chassis.rotation.set((b.force||0)*.82+stance.dive,0,lean)
    const high=distance<72||!id
    far.visible=!high;near.visible=high
    if(high){
      brake.color.setScalar(.39+2.95*clamp(b.brake*4,0,1))
      for(const {pivot,mesh,z,k} of hubs){
        pivot.visible=true
        mesh.rotation.x=-(b.roll||0)
        pivot.rotation.y=z<0?clamp(-.24*(b.turn||0)+yaw*.68,-.41,.41):0
        pivot.position.y=.354-stance.drop
      }
    }else for(const {pivot} of hubs)pivot.visible=false
    shade.rotation.set(stance.ground,-yaw,stance.bank,'YXZ');shade.rotateX(-Math.PI/2)
    patch.quaternion.copy(shade.quaternion)
    patch.material.opacity=.92/(1+3*(b.air||0))
    shade.position.y=.051
    shade.material.opacity=1/(1+(b.air||0)*.27)
  }
  return {root,place}
}
