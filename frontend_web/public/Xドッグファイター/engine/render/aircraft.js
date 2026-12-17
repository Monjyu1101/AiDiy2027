import * as T from '../three.js'
import {airframe,LIVERIES,HOSTILE,LEADER} from './airframe.js'
import {atmosphere,uniform} from './light.js'
import {markings} from './markings.js'
import {clamp,smooth,TAU} from '../math.js'

const jetVertex=`
attribute vec4 paint;
uniform float uAmmo;
varying vec3 vWorld, vLocal, vNormal;
varying vec4 vPaint;
varying float vSide;
void main() {
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vSide=dot(cameraPosition-vWorld,modelMatrix[0].xyz);
  vNormal=mat3(modelMatrix)*normal;
  vLocal=position;
  vPaint=paint;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  if(paint.w>=10. && paint.w-10. > uAmmo)gl_Position=vec4(2.,2.,2.,1.);
}`
const jetFragment=atmosphere+`
varying vec3 vLocal,vNormal;
varying vec4 vPaint;
varying float vSide;
uniform sampler2D uPanel,uFin,uSky;
uniform vec3 uUv,uSea;
uniform float uDetail;
void main() {
  vec3 toEye=cameraPosition-vWorld;
  float dist=length(toEye);
  vec3 v=toEye/dist;
  vec3 n=normalize(vNormal);
  if(dot(n,v)<0.) n=-n;
  vec3 base=vPaint.rgb;
  float tag=vPaint.w;
  float alpha=1.;
  float incidence=clamp(dot(n,v),0.,1.);
  float edge=pow(1.-incidence,3.);
  float beam=max(0.,dot(n,uSun));
  vec3 bounce=reflect(-v,n);
  float spec=clamp(dot(bounce,uSun),0.,1.);
  float upwards=clamp(n.y*.5+.5,0.,1.);
  vec3 diffuse=mix(vec3(.26,.29,.339),uAmbient*.75,upwards)+uKey*beam*.71*uStrength;
  vec3 color;
  #ifdef CABIN
    float az=atan(bounce.x,-bounce.z)*.318309886;
    vec2 uv=vec2(az+uUv.z,uUv.x-asin(clamp(bounce.y,-1.,1.))*uUv.y);
    vec3 env=mix(uSea,texture2D(uSky,uv).rgb,smoothstep(-.12,.08,bounce.y));
    color=mix(base*.39,env*vec3(1.15,.909,.747),.36+edge*.51);
    color+=base*(beam*.31+edge*.61)+uKey*(pow(spec,86.)*.76+pow(spec,660.)*2.);
    alpha=clamp(.58+edge*.58+pow(spec,28.)*.47,.56,.98);
  #else
    if (tag>2.5&&tag<4.5) {
      float strobe=step(.81,sin(9.*uTime));
      color=tag<3.5 ? base*(.94+.59*strobe) : base*1.32;
    } else {
      float steel=1.-step(.49,abs(tag-1.));
      if (uDetail>.5) {
        if (tag<.5) {
          vec2 uv=(vLocal.xz+vec2(8.,11.))*vec2(.0625,.046875);
          vec4 paint=texture2D(uPanel,uv);
          base=mix(base,paint.rgb,paint.a);
          // Per-side projections stay attached to the curved skin in a
          // roll or during a camera orbit. No new mesh or extra draw call.
          bool nose=vLocal.z < -6.01 && vLocal.z > -7.27 && abs(vLocal.x)>.46;
          bool intake=vLocal.z > -3.06 && vLocal.z < -.76 && abs(vLocal.x)>1.96;
          if(nose||intake) {
            vec2 stamp=nose ? vec2((vLocal.z+7.27)/1.26,(.318-vLocal.y)/.73)
                            : vec2((vLocal.z+3.06)/2.30,(-.092-vLocal.y)/.79);
            if(vLocal.x>0.)stamp.x=1.-stamp.x;
            if(stamp.y>0. && stamp.y<1.) {
              stamp.x=nose?.685+.315*stamp.x:.672*stamp.x;
              stamp.y=.664+.335*stamp.y;
              float decal=texture2D(uFin,stamp).a;
              vec3 ink=vPaint.g>.59?vec3(.018,.073,.148):vec3(.975,.994,1.);
              base=mix(base,ink,decal);
            }
          }
        } else if (tag>5.5&&tag<6.5) {
          vec2 uv=vec2((vLocal.z-4.76)/2.78,(2.54-vLocal.y)/1.89);
          if (vSide>0.) uv.x=1.-uv.x;
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) {
            vec4 label=texture2D(uFin,uv*vec2(1.,.625));
            base=mix(base,label.rgb,label.a);
          }
        }
      }
      float ao=mix(1.,.66,(1.-smoothstep(.7,2.2,abs(vLocal.x)))*(1.-smoothstep(3.,6.,vLocal.z))*
             (1.-smoothstep(-.15,.9,vLocal.y)));
      float roots=exp(-2.9*abs(abs(vLocal.x)-1.81))*smoothstep(2.,4.,vLocal.z)*(1.-smoothstep(.3,.93,vLocal.y));
      ao*=1.-roots*.27;
      // The top of the nacelles picks up the sky and a thin sun reflection.
      vec3 rim=mix(uSea,uHorizon,smoothstep(-.55,.62,bounce.y));
      color=base*diffuse*ao;
      color=mix(color,rim,(.048+.17*steel)*(.55+.73*upwards)+edge*(.16+.31*steel));
      color+=uKey*(pow(spec,15.)*.135+pow(spec,mix(93.,47.,steel))*(.55+steel*.42))*uStrength;
    }
  #endif
  color+=uFlash*vec3(.35,.49,.71);
  gl_FragColor=vec4(air(color,-v,dist),alpha);
}`

function plumeGeometry() {
  const g=new T.BufferGeometry(),vertices=[],uv=[],idx=[]
  const count=12
  for(const x of [-1.065,1.065]) for(let segment=0;segment<=6;segment++) {
    const s=segment/6
    for(let i=0;i<=count;i++) {
      const t=TAU*i/count
      const r=.65*(1.-Math.pow(s,1.48))*(1.+.11*Math.sin(s*15))
      const base=vertices.length/3
      vertices.push(x+r*Math.cos(t),-.08+r*Math.sin(t),7.83+s)
      uv.push(i/count,s)
      if (segment<6&&i<count) idx.push(base,base+1,base+count+1,base+1,base+count+2,base+count+1)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  return g
}
function plumes(light,geometry) {
  const material=new T.ShaderMaterial({
    uniforms:{uTime:light.u.uTime,uThrust:uniform(.2)},
    side:T.DoubleSide,forceSinglePass:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float uTime,uThrust;
      varying vec2 vUv;
      void main() {
        vUv=uv;
        float pulse=sin(48.*uTime+position.x*5.)*.07;
        vec3 p=position;
        p.z=7.82+uv.y*(1.48+6.15*uThrust)*(1.+pulse);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float uThrust,uTime;
      void main(){
        float s=vUv.y;
        float diamond=.78+.14*cos(s*22.-uTime*9.)+.058*sin(s*67.-uTime*33.+vUv.x*23.);
        vec3 c=mix(vec3(1.,.29,.067),vec3(.33,.39,1.),smoothstep(.33,.93,s));
        c=mix(c,vec3(1.,.89,.49),pow(1.-s,3.));
        gl_FragColor=vec4(c,(1.-s)*diamond*(.47+.46*uThrust));
      }`
  })
  const flames=new T.Mesh(geometry,material)
  flames.renderOrder=4
  return flames
}

export class AircraftLibrary {
  constructor(light) {
    this.light=light
    this.geometries=new Map()
    this.layers=[markings(),markings(true)]
    this.hulls=[]
    this.bubbles=[]
    this.flameGeo=plumeGeometry()
    for (const {panel,fin} of this.layers) {
      const u={...light.u,uPanel:uniform(panel),uFin:uniform(fin),uAmmo:uniform(8)}
      this.hulls.push([1,0].map(v=>new T.ShaderMaterial({
        uniforms:{...u,uDetail:uniform(v)},side:T.DoubleSide,vertexShader:jetVertex,fragmentShader:jetFragment
      })))
      this.bubbles.push(new T.ShaderMaterial({uniforms:u,defines:{CABIN:1},transparent:true,
        side:T.FrontSide,depthWrite:false,vertexShader:jetVertex,fragmentShader:jetFragment}))
    }
  }
  geometry(type,level) {
    const key=type*10+level
    if (!this.geometries.has(key)) {
      const style=type<3?LIVERIES[type]:type===4?LEADER:HOSTILE
      this.geometries.set(key,airframe(style,level,type>=3))
    }
    return this.geometries.get(key)
  }
}

export const LOD_TRIANGLES=[7430,3036,420,26]
export function jetDetail(pixels) {
  return pixels>135 ? 0 : pixels>39 ? 1 : pixels>10 ? 2 : 3
}

export class Jet {
  constructor(scene,library,type=0) {
    this.library=library
    this.root=new T.Group()
    this.hull=new T.Mesh(new T.BufferGeometry(),library.hulls[0][0])
    this.glass=new T.Mesh(new T.BufferGeometry(),library.bubbles[0])
    this.flames=plumes(library.light,library.flameGeo)
    this.hull.renderOrder=-1
    this.glass.renderOrder=3
    this.root.add(this.hull,this.glass,this.flames)
    this.root.visible=false
    scene.add(this.root)
    this.type=type
    this.level=-1
    this.loaded=-1
  }
  setDetail(level) {
    if(this.loaded===this.type&&level===this.level) return
    const enemy=Number(this.type>=3)
    const geo=this.library.geometry(this.type,level)
    this.level=level
    this.loaded=this.type
    this.hull.geometry=geo.hull
    this.hull.material=this.library.hulls[enemy][level<2?0:1]
    if(geo.glass) {
      this.glass.geometry=geo.glass
      this.glass.material=this.library.bubbles[enemy]
    }
    this.glass.visible=!!geo.glass
    this.flames.visible=level<2
  }
  show({pos,q,speed=180,throttle=0,ammo=8},camera,height,type=this.type,scale=1) {
    this.type=type
    const dist=camera.position.distanceTo(pos)
    const pixels=height*camera.projectionMatrix.elements[5]*8*scale/Math.max(1,dist)
    this.setDetail(jetDetail(pixels))
    if(type<3)this.hull.material.uniforms.uAmmo.value=ammo
    this.root.visible=dist<20000
    this.root.scale.setScalar(scale)
    this.root.position.copy(pos)
    this.root.quaternion.copy(q)
    this.flames.material.uniforms.uThrust.value=clamp(.14+smooth(100,360,speed)*.51+throttle*.53,0,1)
  }
  hide() {this.root.visible=false}
}
