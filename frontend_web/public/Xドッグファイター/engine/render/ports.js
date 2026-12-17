import * as T from '../three.js'
import {MeshBuilder,up} from './mesh.js'
import {atmosphere} from './light.js'
import {shadows} from './shadow.js'
import {FIELD,BRIDGE} from '../world.js'
import {TOWN_PLAN,TOWERS,HANGARS,CONTROL} from '../objects.js'
import {lerp,randomSource,TAU} from '../math.js'

const ivory=0xe6e3d1,grey=0x86959d,concrete=0xa7a498,slate=0x505662,
  vermilion=0xd74123,ink=0x253448,tarmac=0x41464f,gold=0xffd552
const windows=1,glow=2,beacon=3
const districtColors=[0x6c8b9f,0xd4ccc0,0xb2a8a3,0x87acbd,0xd0c0aa,0x526779]
const roofs=[0x818e8f,0xc5b4aa,0x9f9d84,0xa5adaf,0xbd866b,0x677478]

function tile(b,x,y,z,w,d,c,tag=0) {
  b.face([[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]],c,tag,up)
}

function district(c,near) {
  const b=new MeshBuilder()
  const y=c.alt
  const random=randomSource(3451+Math.abs(c.x))
  if(near) {
    const w=c.w/c.nx,h=c.h/c.nz
    // A connected street network follows the occupied lots. No opaque
    // foundation across the whole settlement: hills and parks stay green.
    for(let i=0;i<c.lots.length;i++) {
      const {x,z,active,greenspace,dense}=c.lots[i]
      if(active) {
        if(!greenspace&&dense)tile(b,x,y+.36,z,w-12,h-12,random()<.6?0x908f83:0x858677)
        for(const side of [-1,1]) {
          if(side===1||!i||i%c.nx===0||!c.lots[i-1].active) {
            const u=x+w*.5*side
            tile(b,u,y+.74,z,13,h+12,tarmac)
            tile(b,u,y+.91,z,.93,h-27,0xbcba87)
          }
          if(side===1||!c.lots[i-c.nx]?.active) {
            const v=z+h*.5*side
            tile(b,x,y+1.07,v,w-12,13,tarmac)
            tile(b,x,y+1.24,v,w-24,.82,0xc3bf89)
          }
        }
      }
      if(greenspace||!active) {
        // Clusters of trees in park blocks and at the edge of the forest.
        const count=4+Math.floor(random()*6)
        for(let k=0;k<count;k++) {
          const px=x+(random()-.5)*w*.78,pz=z+(random()-.5)*h*.78
          const r=5+random()*8
          const leaves=random()<.6?0x4e7c39:0x306542
          const top=[px,y+r*1.92,pz],rim=[[px-r,y,pz],[px,y,pz+r],[px+r,y,pz],[px,y,pz-r]]
          for(let j=0;j<4;j++)b.face([rim[j],rim[(j+1)%4],top],leaves)
        }
      }
    }
  }
  for (const {x,z,w,h,d,style,aerial} of c.towers) {
    if(!near&&h<51) continue
    const color=districtColors[style]
    if(near) {
      tile(b,x,y+.51,z,w+13,d+12,0x858786)
      tile(b,x-4,y+.66,z+4,w+9,d+9,0x454941)
    }
    b.box(x,y+h/2-4,z,w,h+8,d,color,near?windows:0,roofs[style])
    if(near) {
      if (h>76) b.box(x,y+h-3,z,w+.66,6,d+.66,ivory)
      if(h>42||style%2===0)b.box(x+2,y+h+2,z-4,w*.41,5,d*.44,style%2?grey:ivory)
      if(h>56) {
        b.box(x,y+7,z,w+4,12,d+4,0x4b5360,0,concrete)
        if(style%3===1)b.box(x+w*.29,y+h+2,z+d*.31,8,7,8,slate)
      }
      if(aerial&&h>84) {
        b.pipe([x,y+h,z],[x,y+h+28,z],1.68,.62,slate,0,5)
        b.box(x,y+h+28,z,1.95,1.95,1.95,vermilion,beacon)
      }
    }
  }
  return b.build()
}
function airport(near) {
  const b=new MeshBuilder()
  const {x,z,alt:y,length:L}=FIELD
  const road=(u,v,w,d,c,h=.73,k=0)=>tile(b,x+u,y+h,z+v,w,d,c,k)
  road(0,0,78,L,tarmac)
  road(-129,0,27,L-180,slate)
  road(-186,-282,171,1530,concrete)
  for(const sign of [-1,1]) {
    road(sign*35,0,1.64,L-26,ivory,1.33)
    road(-65,sign*1070,121,26,slate,.66)
    if(near) {
      road(-65,sign*403,122,31,slate,.67)
      for(let i=0;i<12;i++) road((i-5.5)*5,sign*1134,3.54,48,ivory,1.32)
      for(const side of [-1,1]) {
        road(side*17,sign*884,8,47,ivory,1.33)
        for(let i=0;i<4;i++) road(side*17,sign*(599-i*43),6,22,ivory,1.33)
      }
      for(let i=0;i<35;i++) road(sign*40,(i-17)*67,2.43,3.11,0xffefb6,1.58,glow)
    }
  }
  for(let i=0;i<=30;i++) road(0,(i-15)*65,2.7,29,ivory,1.29)
  for(const t of HANGARS) {
    b.box(t.x,y+9,t.z,t.w,24,t.d,0x969c9a,0,ivory)
    if(near) {
      for(const side of [-1,1]) b.box(t.x+52,y+9.1,t.z+side*29,1,16,52,slate)
      b.box(t.x,y+22,t.z,15,3.5,t.d,grey)
    }
  }
  const a=CONTROL
  b.box(a.x,y+26,a.z,21,62,21,ivory)
  b.box(a.x,y+56,a.z,35,6,35,slate)
  b.box(a.x,y+66,a.z,32,14,32,0x21435b)
  b.box(a.x,y+75,a.z,39,4,39,ivory)
  b.pipe([a.x,y+74,a.z],[a.x,y+101,a.z],1.6,.93,slate,0,5)
  b.box(a.x,y+101,a.z,3,4,3,vermilion,beacon)
  if(near) {
    b.ellipsoid([x-206,y+31,z+795],[16,16,16],0xe5e7ea,0,12,8)
    b.box(x-206,y+11,z+795,19,25,19,grey)
    for (let j=0;j<7;j++) {
      b.box(x-188,y+8,z+902+j*35,72,16,25,j%3===0?grey:concrete)
      b.box(x-187,y+17,z+902+j*35,72,3,26,slate)
    }
    for (let j=0;j<4;j++) {
      b.pipe([x-271,y+29*j,z+1054],[x-271,y+29*(j+1),z+1054],5-j*.81,4.19-j*.81,j%2===0?vermilion:ivory,0,6)
    }
    b.box(x-271,y+117,z+1054,4,5,4,vermilion,beacon)
  }
  return b.build()
}
function bridge(near) {
  const b=new MeshBuilder()
  const {x1,x2,z,alt:y}=BRIDGE
  const span=x2-x1,mid=(x1+x2)/2
  b.box(mid,y-4,z,span,8,48,vermilion,0,tarmac)
  tile(b,mid,y+1,z,span,2.9,ivory)
  for(const x of TOWERS) {
    for(const s of [-1,1]) {
      b.box(x,148,z+21*s,26,330,15,vermilion)
      b.box(x,9,z+21*s,49,23,37,concrete)
      b.box(x,314,z+21*s,5,4,5,0xff6641,beacon)
    }
    for(const h of [45,188,281]) b.box(x,h,z,23,17,49,vermilion)
  }
  for(const side of [-21,21]) {
    b.box(mid,y+1,z+side,span,3,3,0xe9ded3)
    for(let section=0;section<3;section++) {
      const first=[x1,...TOWERS][section],last=[...TOWERS,x2][section]
      const count=near?36:11
      let prev=null
      for(let k=0;k<=count;k++) {
        const t=k/count
        const v=section===0 ? t*t : section===2 ? (1-t)*(1-t):Math.pow(2*t-1,2)
        const height=section===1 ? 111+192*v:62+241*v
        const p=[lerp(first,last,t),height,z+side]
        if(prev) b.pipe(prev,p,near?2.56:4.2,near?2.56:4.2,0xe6714c,0,4,false)
        if (near&&height>63) b.box(p[0],(height+y)/2,p[2],1.57,height-y,1.57,0x8b634e)
        prev=p
      }
    }
  }
  for (const x of [x1+286,x2-267]) b.box(x,25,z,31,65,32,concrete)
  return b.build()
}

function vessel(x,z,scale=1) {
  const b=new MeshBuilder()
  const pt=(u,y,v)=>[x+u*scale,y*scale,z+v*scale]
  const top=[pt(-13,12,98),pt(13,12,98),pt(16,12,-58),pt(0,12,-106),pt(-16,12,-58)]
  const bottom=[pt(-10,-2,96),pt(10,-2,96),pt(12,-2,-55),pt(0,-2,-93),pt(-12,-2,-55)]
  for(let j=0;j<5;j++) b.face([top[j],top[(j+1)%5],bottom[(j+1)%5],bottom[j]],0x302e34)
  b.face(top,0x6b5846)
  for(let i=0;i<6;i++)for(let j=0;j<4;j++) {
    b.box(...pt((j-1.5)*6.5,18,-55+i*20),6*scale,12*scale,18*scale,
      [0x984732,0xb99567,0x597b87,0xd6ccaf][(i*3+j)%4])
  }
  b.box(...pt(0,21,70),21*scale,18*scale,21*scale,ivory)
  b.box(...pt(0,31,70),29*scale,4*scale,16*scale,slate)
  b.box(...pt(0,34,70),31*scale,1.5*scale,17*scale,ivory)
  b.box(...pt(0,34,87),9*scale,12*scale,8*scale,vermilion)
  for(const s of [-1,1]) {
    b.face([pt(0,.68,-101),pt(19*s,.75,-56),pt(30*s,.71,126),pt(14*s,.82,55)],0xc6dbe3)
  }
  return b.build()
}

const vertex=`
attribute vec4 paint;
varying vec3 vWorld,vN;
varying vec4 vPaint;
void main() {
  vPaint=paint;
  vN=normal;
  vWorld=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragment=atmosphere+shadows+`
varying vec4 vPaint;
varying vec3 vN;
void main() {
  vec3 ray=vWorld-cameraPosition;
  float d=length(ray);
  ray/=d;
  vec3 n=normalize(vN);
  if(dot(n,ray)>0.)n=-n;
  float sun=max(0.,dot(n,uSun));
  vec3 base=vPaint.rgb;
  vec3 color=base*(uAmbient*(.39+.22*n.y)+uKey*sun*.78*uStrength);
  if (vPaint.a>1.5) {
    color=mix(base*.77,base*1.63,vPaint.a>2.5?step(.38,sin(uTime*6.)):.74);
  } else if (vPaint.a>.5 && abs(n.y)<.4 && d<4800.) {
    vec2 uv=vec2(vWorld.x+vWorld.z,vWorld.y)*vec2(.187,.235);
    float windowMask=smoothstep(.06,.18,fract(uv.x))*smoothstep(.16,.33,fract(uv.y));
    float phase=fract(sin(dot(floor(uv),vec2(.12,12.42)))*857.7);
    vec3 glass=mix(vec3(.064,.152,.207),uHorizon,.21+.35*max(0.,ray.y));
    glass+=vec3(1.,.7,.27)*uDusk*step(.74,phase);
    color=mix(color,glass,windowMask*(1.-smoothstep(1700.,4800.,d)));
  }
  gl_FragColor=vec4(air(color*aircraftShade(vWorld),ray,d),1.);
}`

export class Ports {
  constructor(scene,light) {
    const shader=new T.ShaderMaterial({uniforms:light.u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
    this.sets=[]
    const add=(base,fine,range,far)=>{
      const mesh=new T.Mesh(base,shader)
      mesh.renderOrder=2
      scene.add(mesh)
      this.sets.push({base,fine,range,far,mesh})
    }
    for(const c of TOWN_PLAN) add(district(c,false),district(c,true),5550,14600)
    add(airport(false),airport(true),5100,13200)
    add(bridge(false),bridge(true),5300,17000)
    for (const [x,z,k] of [[-685,1990,.96],[445,3850,1.09],[95,753,.69],[-9484,3203,.78]]) {
      add(vessel(x,z,k),null,0,8600)
    }
  }
  update(camera,quality) {
    const m=[.66,1,1.31][quality]
    for (const set of this.sets) {
      const {mesh,base,fine,range,far}=set
      const d=base.boundingSphere.center.distanceTo(camera.position)
      mesh.visible=d<far
      mesh.geometry=fine&&d<range*m?fine:base
    }
  }
}
