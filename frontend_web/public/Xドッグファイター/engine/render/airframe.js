import {MeshBuilder,plus,minus,times,between} from './mesh.js'
import {TAU,lerp} from '../math.js'

// Local coordinates in metres, nose down -Z. The four versions share the
// same outline, wing root, tail and nozzle positions. Only the near version
// carries the pilot, fairings, detailed flaps, pylons and turbine petals.
const white=0xd1d9df,blue=0x112e52,red=0xff4823
export const LIVERIES = [
  {name:'蒼翼',code:'AZURE', body:white, stripe:red, spine:blue, trim:0x6385a3,glass:0xb57439},
  {name:'夜鷹',code:'NIGHT', body:0x394553, stripe:0x4ce5ff, spine:0x101929, trim:0x627183,glass:0x5994ad},
  {name:'飛燕',code:'BLAZE', body:0xcd3024, stripe:0xffd578, spine:0x52172a, trim:0xf67a40, glass:0xa65a2d},
]
export const HOSTILE={body:0x606a72, stripe:0xff4540, spine:0x402633, trim:0x252634,glass:0xb56241}
export const LEADER={body:0x22232b, stripe:0xffc35b, spine:0x971e1f, trim:0xb79061, glass:0xb26428}

const carbon=0x162031,black=0x080f1b,metal=0x727984,seam=0x394354
const alloy=1,canopy=2,light=3,hot=4,solid=5,tail=6
const pow=(v,n)=>Math.sign(v)*Math.pow(Math.abs(v),n)
const ring=(n,x,z,y,rx,ry,exponent=1)=>Array.from({length:n},(_,i)=>{
  const a=TAU*i/n
  return [x+rx*pow(Math.cos(a),exponent),y+ry*pow(Math.sin(a),exponent),z]
})

export function airframe(colors,level=0,opponent=false) {
  const near=level===0, mid=level<=1, detailed=level<=2
  const b=new MeshBuilder(), glass=new MeshBuilder()
  const {body,stripe,spine,trim}=colors
  const n=[28,14,8,4][level]
  const loft=(x,profiles,c,tag=0,count=n)=>{
    const curves=profiles.map(([z,y,w,h,k])=>ring(count,x,z,y,w,h,k))
    b.skin(curves,c,tag)
    return curves
  }
  const line=(a,z,r,c,tag=solid)=>b.pipe(a,z,r,r,c,tag,5,false)
  if (!detailed) {
    // A silhouette with genuine volume even when viewed head-on.
    const nose=[0,.15,-10],aft=[0,.1,8],top=[0,1.2,-3],belly=[0,-1,1]
    for(const s of [-1,1]) {
      const shoulder=[2*s,.2,-1],tailRoot=[1.94*s,0,7]
      b.face([nose,shoulder,top],body,solid)
      b.face([nose,shoulder,belly],body,solid)
      b.face([shoulder,top,aft,tailRoot],spine,solid)
      b.face([shoulder,belly,aft,tailRoot],body,solid)
      b.face([shoulder,[7.05*s,0,2.1],[7.05*s,0,3.33],[s*1.8,0,3.9]],body,solid)
      b.face([[1.7*s,0,4.2],[2.9*s,3.3,6.73],[3*s,3.3,8],[2*s,0,7.8]],spine,solid)
      b.face([[s*1.53,0,4.1],[4.83*s,-.1,7.32],[4.55*s,0,8.47],[s,0,7.58]],body,solid)
      b.face([[s*.46,-.6,8],[s*1.7,-.5,8],[s*1.1,.5,8]],0xff9658,hot)
    }
    return {hull:b.build()}
  }

  const fuselage=[
    [-10.3,.03,.023,.023],[-9.64,.06,.251,.23],[-8.55,.04,.53,.48],
    [-7.35,0,.705,.675],[-6.05,-.01,.81,.79],[-4.7,-.01,1.04,.87,.78],
    [-3.45,-.03,.95,.93,.8],[-2,.01,1.61,.94,.67],[-.15,.06,1.98,.89,.66],
    [2.4,.051,1.97,.777,.66],[4.1,.08,1.83,.66,.68],[5.35,.04,1.53,.56,.7],
    [6.48,.07,1.04,.412,.8],[7.5,.05,.38,.25],[8.35,0,.16,.128],[8.7,0,.01,.01]
  ]
  const keep=mid?fuselage:fuselage.filter((_,i)=>[0,3,5,8,10,12,15].includes(i))
  loft(0,keep,(j,i)=> {
    const z=keep[j][0],sunny=Math.sin(TAU*i/n)
    if (z< -7.36) return 0x96a6b2
    if (z< -7.3) return 0xa7b3c0
    if (sunny>(z>0?.63:.36) && z<7.6) return spine
    return body
  })
  if (mid) {
    loft(0,[[-7.45,0,.704,.671],[-7.408,0,.709,.675]],seam,solid)
    loft(0,[[-10.86,.03,.009,.009],[-10.2,.03,.041,.041]],metal,alloy,8)
    loft(0,[[-4,.59,.72,.4],[-2.14,.63,.879,.58],[.63,.6,.885,.53],
      [2.95,.55,.715,.37],[5.65,.41,.37,.26],[7.23,.247,.16,.1]],spine)
  }

  // One-piece raised canopy on a shaped sill. A second shell contains the
  // seat, helmet, visor and instrument cowl, visible through the gold glass.
  const cockpit=[
    [-7.11,.64,.064,.085],[-6.61,.668,.414,.344],[-5.91,.715,.61,.649],
    [-5.18,.743,.715,.893],[-4.44,.761,.762,.982],[-3.63,.763,.772,.968],
    [-2.92,.759,.735,.79],[-2.12,.719,.635,.485],[-1.72,.67,.54,.29]
  ]
  if (mid) {
    loft(0,[[-7.41,.57,.07,.095],[-6.73,.59,.495,.257],[-5.61,.646,.78,.359],
      [-4.32,.65,.855,.39],[-2.58,.72,.862,.427],[-1.19,.7,.84,.418]],spine)
    const curves=cockpit.map(([z,y,w,h])=>ring(n,0,z,y,w,h))
    glass.skin(curves,colors.glass,canopy)
    for(const [z,y,w,h] of [cockpit[2],cockpit[6]]) {
      loft(0,[[z-.057,y,w+.018,h+.014],[z+.052,y,w+.027,h+.036]],carbon,alloy)
    }
    if (near) {
      b.box(0,1.02,-3.87,.68,.78,.43,black,solid)
      b.box(0,1.339,-3.91,.48,.34,.38,seam,solid)
      b.ellipsoid([0,1.095,-4.44],[.366,.311,.29],0x555640,solid)
      b.ellipsoid([0,1.403,-4.54],[.24,.251,.23],0xd7d2bc,solid)
      b.ellipsoid([0,1.412,-4.66],[.231,.151,.179],0x122035,alloy)
      b.ellipsoid([0,1.276,-4.72],[.123,.108,.12],0x45413c,solid)
      b.ellipsoid([0,1.02,-5.64],[.49,.17,.39],black,solid)
      for(const s of [-1,1]) {
        line([.29*s,1.07,-4.53],[.178*s,1.02,-4.96],.087,0x514f38)
        line([.18*s,1.217,-4.31],[.15*s,1.01,-4.75],.035,0x97855f)
      }
    }
  } else {
    loft(0,[cockpit[0],cockpit[3],cockpit[5],cockpit[8]],colors.glass,alloy)
  }

  for (const s of [-1,1]) {
    const x=s*1.065
    if(mid) {
      // Canted intakes with recessed dark lips, blended shoulders and
      // twin variable area exhausts. The intake narrows toward the fan.
      const ducts=[ring(n,1.64*s,-3.38,-.489,.689,.636,.38),
        ring(n,1.485*s,-2.76,-.433,.818,.743,.39),...[ 
        [-.89,-.25,1.07,.81,.54],[1.87,-.17,1.071,.9,.74],[4.4,-.103,1.029,.936,.89],
        [5.51,-.088,.96,.928],[6.12,-.078,.877,.839]].map(([z,y,rx,ry,k])=>ring(n,x,z,y,rx,ry,k))]
      for(const p of ducts[0]) {
        p[2]-=.38*(p[1]+.489)
        p[0]+=.28*s*(p[1]+.489)
      }
      b.skin(ducts,body)
      const lip=ducts[0], inset=lip.map(p=>between([1.64*s,-.489,-3.82],p,.876))
      b.skin([lip,inset],trim,alloy)
      const inner=inset.map(p=>plus(between([1.64*s,-.47,-3.5],p,.88),[0,0,.54]))
      b.skin([inset,inner],0x344051,solid)
      b.face(inner,black,solid)
      const engine=[ [5.82,-.08,.927,.89],[5.923,-.08,.943,.92],[6.17,-.08,.884,.866],
        [6.69,-.08,.888,.867],[6.82,-.08,.855,.859],[7.05,-.08,.845,.839],
        [7.92,-.08,.759,.748],[8.009,-.08,.741,.739] ]
      const nozzle=loft(x,engine,(j,i)=> j===0||j===1||j===4||j===7?seam:(i%2?0x9b9185:0x756d67),alloy)
      const inside=ring(n,x,8.007,-.08,.683,.683)
      const core=ring(n,x,7.55,-.08,.563,.563)
      b.skin([nozzle.at(-1),inside,core],0x51413a,alloy)
      b.face(core,0xff8c33,hot)
      if (near) {
        for(let j=0;j<n;j+=2) {
          const a=TAU*j/n, c=TAU*(j+1.78)/n
          const p=(a,z,r)=>[x+Math.cos(a)*r,-.08+Math.sin(a)*r,z]
          b.face([p(a,6.86,.869),p(c,6.86,.869),p(c,7.98,.766),p(a,7.98,.766)],
            j%4?0x8e8071:0xa09488,alloy)
          line(p(a,6.81,.873),p(a+.03,7.944,.777),.016,seam,alloy)
          line(p(a,7.57,.565),p(a,7.63,.201),.025,0xffcf70,hot)
        }
        loft(x,[[7.57,-.08,.23,.23],[7.87,-.08,.03,.03]],0xfff9da,hot,12)
      }
    } else {
      const m=loft(x,[[-3.31,-.3,.885,.66,.4],[2.41,-.13,1,.96],[6.21,-.08,.86,.85],[7.98,-.08,.76,.76]],body)
      b.face(m[0],black,solid)
      b.face(m.at(-1),0xffaa41,hot)
    }

    const makeWing=(rows,c,tag=0)=>{
      const profiles=rows.map(([u,y,z0,z1,h])=>{
        const point=(t,dy)=>[u*s,y+dy*h,lerp(z0,z1,t)]
        if (!mid) return [point(0,0),point(.38,1),point(1,0),point(.44,-.8)]
        return [point(0,0),point(.09,.61),point(.37,1),point(.77,.58),point(1,0),point(.8,-.42),point(.33,-.61),point(.05,-.32)]
      })
      b.skin(profiles,c,tag)
      b.face(profiles.at(-1),c,tag)
    }
    // Continuous leading edge extensions flow from nose strakes into the wing.
    makeWing([[.74,.09,-6.04,3.7,.44],[1.48,.125,-4.35,3.96,.433],
      [2.014,.117,-2.8,3.91,.26],[2.65,.09,-1.14,3.86,.178],
      [6.97,-.112,opponent?1.96:2.42,3.36,.077]],body)
    makeWing([[1.42,-.09,3.36,7.83,.186],[2.1,-.05,4.02,8.26,.127],
      [4.816,-.219,7.08,8.425,.047]],body)
    if (mid) {
      // Stripe follows the cambered top surface, along the wing's 37% chord.
      for (const [u,v,c] of [[2.44,6.96,stripe]]) {
        const p=(xx,t,delta=0)=>{
          const q=(xx-2.65)/4.32
          const z0=lerp(-1.14,opponent?1.96:2.42,q),z1=lerp(3.86,3.36,q)
          const y=lerp(.09,-.112,q)+lerp(.178,.077,q)*(1-Math.abs(.37-t)*1.05)
          return [s*xx,y+.021+delta,lerp(z0,z1,t)]
        }
        b.face([p(u,.29),p(u,.37),p(v,.37),p(v,.29)],c,solid, [0,1,0])
        b.face([p(u,.37),p(u,.46),p(v,.46),p(v,.37)],c,solid, [0,1,0])
        for(const t of [.094,.77]) {
          line(p(2.64,t,-.013),p(6.97,t,-.013),.013,seam)
        }
        line(p(4.87,.78),p(4.87,.995,-.043),.012,seam)
        line(p(2.82,.08),p(2.82,.93),.009,seam)
      }
      b.pipe([s*6.99,-.097,2.02],[s*6.99,-.097,3.7],.113,.081,trim,alloy,9)
      b.pipe([s*6.99,-.097,1.734],[s*6.99,-.097,2.02],.014,.112,metal,alloy,9)
      b.ellipsoid([s*7.047,-.075,2.22],[.063,.058,.167],s>0?0x3dffd2:0xff2922,light,8,4)
      // Ventral fins, rudder root fairings, brake hinges.
      b.face([[1.43*s,-.62,4.21],[1.78*s,-1.57,5.78],[1.73*s,-1.51,6.16],[1.41*s,-.53,6.08]],trim)
      loft(1.75*s,[[2.59,.35,.052,.065],[3.5,.387,.263,.285],[5.11,.36,.282,.339],
        [6.64,.25,.232,.315],[7.92,.12,.055,.075]],trim,alloy,10)
      if(near) {
        for(let k=0;k<6;k++) {
          const z=-2.8+k*.109
          line([1.538*s,.381,z],[1.83*s,.287,z+.135],.025,carbon)
        }
        for(const u of [2.96,4.83,6.14]) {
          b.pipe([s*u,-.025,3.16],[s*u,-.042,3.95-(u-2.96)*.114],.075,.035,trim,alloy,7)
        }
        for(const u of [3.16,4.57,5.86]) {
          const z=(u-3)*.36+.46
          b.box(u*s,-.195,z+1,.143,.367,1.3,trim,alloy)
          const length=u>5?2.63:3.69
          const y=u>5?-.354:-.402
          const point=dz=>[u*s,y,z+dz]
          // The outer stations release first, right and left in turn.
          // The last pair is carried inboard, beneath the fuselage.
          const rack=opponent?solid:10+(u>5?8:u>4?6:4)-(s<0?1:0)
          b.pipe(point(-1.12),point(-.58),.017,.119,seam,rack,8)
          b.pipe(point(-.58),point(length-1.12),.118,.118,white,rack,8)
          b.pipe(point(-.33),point(-.232),.122,.122,0xffbc35,rack,8)
          for(const a of [-1,1]) {
            b.face([point(length-1.85),plus(point(length-1.37),[.266*a,-.216,0]),
              plus(point(length-1.05),[.266*a,-.216,0]),point(length-1.18)],metal,rack)
          }
        }
      }
    }

    // Twin outward canted fins. Root and cap are wider than the rudder.
    const rows=mid ? [0,.14,.6,.72,.85,.965,1] : [0,.72,.92,1]
    const fin=(t,z,k=0)=>{
      const f=lerp(2.51,6.444,t), r=lerp(7.55,7.91,t)
      return [(1.7+t*(opponent?1.52:1.08)+k*lerp(.133,.054,t))*s,
        .324+t*(opponent?2.95:3.35),lerp(f,r,z)]
    }
    for(let i=1;i<rows.length;i++) {
      const a=rows[i-1],d=rows[i], c=d>=.85&&d<1?stripe:spine
      for(const side of [-1,1]) {
        const edge=(t,z)=>fin(t,z,side)
        b.face([edge(a,0),edge(a,1),edge(d,1),edge(d,0)],c,tail)
      }
      for(const z of [0,1]) b.face([fin(a,z,-1),fin(a,z,1),fin(d,z,1),fin(d,z,-1)],trim,alloy)
    }
    b.face([fin(1,0,-1),fin(1,0,1),fin(1,1,1),fin(1,1,-1)],trim,alloy)
    if (mid) {
      line(fin(.08,.74,1.03),fin(.93,.74,1.03),.018,seam)
      line(fin(.09,.74,1.04),fin(.09,1,1.04),.015,seam)
      line(fin(1,-.035),fin(1,1.082),.052,spine)
      b.ellipsoid(fin(1,1.061),[.056,.058,.101],0xe1efff,light,8,4)
    }
  }
  if (near) {
    b.face([[0,1.03,.44],[0,1.523,1.25],[0,1.493,1.53],[0,1.0,1.68]],spine)
    b.ellipsoid([0,1.043,1.797],[.1,.073,.12],0xff5239,light,8,4)
  }
  return {hull:b.build(),glass:mid?glass.build():null}
}
