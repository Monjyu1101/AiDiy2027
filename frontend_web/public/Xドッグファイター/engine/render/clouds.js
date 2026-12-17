import * as T from '../three.js'
import {randomSource,smooth,clamp} from '../math.js'
import {uniform} from './light.js'

// Cross-lit billboard banks sorted on the CPU, submitted in one draw.
export class CloudLayer {
  constructor(scene,assets,light) {
    this.light=light
    this.list=[]
    this.active=[]
    this.sphere=new T.Sphere()
    const rng=randomSource(197856)
    const put=(x,y,z,w,atlas,alpha)=>{
      this.list.push({x,y,z,w,h:w*(.41+rng()*.13),atlas,alpha,seed:rng(),dist:0,opacity:0})
    }
    for (let i=0;i<245;i++) {
      const x=(rng()-.5)*51000,z=(rng()-.5)*51000
      const high=i<113
      const w=high ? 2350+rng()*4280 : 800+rng()*1520
      const y=high ? 2300+rng()*1680 : 720+rng()*710
      if (Math.abs(x)<1650&&z> -4400&&z<8400) continue
      put(x,y,z,w,high ? i%3:1+i%3,high ? .96:.79)
      if(high && i%2===0) put(x+w*.2,y-w*.12,z-w*.07,w*.68,3,.84)
    }
    const quad=new T.PlaneGeometry(1,1)
    const geo=this.geo=new T.InstancedBufferGeometry()
    geo.setAttribute('position',quad.attributes.position)
    geo.setAttribute('uv',quad.attributes.uv)
    geo.setIndex(quad.index)
    this.origin=new T.InstancedBufferAttribute(new Float32Array(this.list.length*4),4)
    this.params=new T.InstancedBufferAttribute(new Float32Array(this.list.length*4),4)
    for (const [key,a] of [['origin',this.origin],['params',this.params]]) geo.setAttribute(key,a.setUsage(T.DynamicDrawUsage))
    const material=new T.ShaderMaterial({
      uniforms:{...light.u,uAtlas:uniform(assets.cumulus)}, depthWrite:false,transparent:true,
      vertexShader:`
        attribute vec4 origin,params;
        uniform vec3 uSun;
        varying vec2 vUv;
        varying vec3 vShade;
        varying float vAlpha;
        void main(){
          vec3 toEye=normalize(cameraPosition-origin.xyz);
          vec3 right=normalize(vec3(toEye.z,0.,-toEye.x));
          vec3 up=cross(toEye,right);
          vec3 world=origin.xyz+right*(position.x*origin.w)+up*(position.y*params.x);
          float face=step(0.,dot(right,uSun));
          vec2 atlas=vec2(mod(params.y,2.),floor(params.y*.5));
          vUv=(atlas+vec2(mix(1.-uv.x,uv.x,face),1.-uv.y))*.5;
          vShade=vec3(uv.y,params.w,dot(-toEye,uSun));
          vAlpha=params.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        varying vec3 vShade;
        varying float vAlpha;
        uniform sampler2D uAtlas;
        uniform vec3 uCloudTop,uCloudBottom,uHorizon,uGlow;
        uniform float uFlash;
        void main() {
          vec4 src=texture2D(uAtlas,vUv);
          float value=smoothstep(.45,.99,src.r*.82+src.g*.18);
          vec3 col=mix(uCloudBottom,uCloudTop,value*.86+.14*vShade.x);
          float rim=pow(max(vShade.z,0.),8.)*(1.-src.a)*.86;
          col+=uGlow*rim+vec3(.65,.79,.98)*uFlash;
          col=mix(col,uHorizon,vShade.y);
          vec2 local=abs(fract(vUv*2.)-.5);
          float edge=1.-smoothstep(.466,.5,max(local.x,local.y));
          gl_FragColor=vec4(col,src.a*vAlpha*edge);
        }`
    })
    const mesh=this.mesh=new T.Mesh(geo,material)
    mesh.frustumCulled=false
    mesh.renderOrder=1
    scene.add(mesh)
  }
  update(camera,frustum,quality,t) {
    const {active,list,sphere}=this
    const limit=[12800,16300,18800][quality]
    const pos=camera.position
    const drift=1250*Math.sin(t*.006)
    active.length=0
    const maxOpacity=this.light.theme.clouds
    let inside=0
    for (const c of list) {
      const x=c.x+drift
      sphere.center.set(x,c.y,c.z)
      sphere.radius=c.w*.58
      const distance=sphere.center.distanceTo(pos)
      if (distance>limit) continue
      inside=Math.max(inside,smooth(c.w*.29,0,distance))
      if (!frustum.intersectsSphere(sphere)) continue
      const far=1-smooth(limit*.67,limit,distance)
      const near=smooth(.32,.89,distance/c.w)
      const alpha=c.alpha*far*near*maxOpacity
      if(alpha<.015) continue
      c.dist=distance
      c.opacity=Math.min(1,alpha)
      active.push(c)
    }
    active.sort((a,b)=>b.dist-a.dist)
    for (let i=0;i<active.length;i++) {
      const c=active[i]
      this.origin.setXYZW(i,c.x+drift,c.y,c.z,c.w)
      this.params.setXYZW(i,c.h,c.atlas,c.opacity,Math.min(.67,c.dist*.00004))
    }
    this.mesh.visible=active.length>0
    this.geo.instanceCount=active.length
    if (active.length) {
      for(const a of [this.origin,this.params]) {
        a.clearUpdateRanges()
        a.addUpdateRange(0,active.length*4)
        a.needsUpdate=true
      }
    }
    this.inside=inside
  }
}
