import * as T from '../three.js'
import {uniform} from './light.js'

// Billboard, smoke and flare submissions share a premultiplied-alpha pass.
// Light (alpha=0) adds to the framebuffer. Smoke obscures what is behind it.
const options={
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
}
class Batch {
  constructor(scene,limit,stride,fields,uniforms,vertexShader,fragmentShader,order) {
    this.limit=limit
    this.data=new Float32Array(limit*stride)
    this.buf=new T.InstancedInterleavedBuffer(this.data,stride,1).setUsage(T.DynamicDrawUsage)
    const plane=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry()
    g.setIndex(plane.index)
    g.setAttribute('position',plane.attributes.position)
    g.setAttribute('uv',plane.attributes.uv)
    let i=0
    for(const [field,n] of fields) {
      g.setAttribute(field,new T.InterleavedBufferAttribute(this.buf,n,i))
      i+=n
    }
    const material=new T.ShaderMaterial({...options,uniforms,vertexShader,fragmentShader})
    const mesh=this.mesh=new T.Mesh(g,material)
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.renderOrder=order
    this.count=0
    scene.add(mesh)
  }
  begin() {this.count=0}
  submit() {
    this.mesh.visible=this.count!==0
    if(!this.count) return
    this.mesh.geometry.instanceCount=this.count
    this.buf.clearUpdateRanges()
    this.buf.addUpdateRange(0,this.count*this.buf.stride)
    this.buf.needsUpdate=true
  }
}

export const GLOW=0,PUFF=1,FLAME=2,RING=3,FLASH=4
export class Flares extends Batch {
  constructor(scene,assets,limit=720) {
    super(scene,limit,11,[['origin',4],['params',3],['tint',4]],{uNoise:uniform(assets.grain)},`
      attribute vec4 origin,tint;
      attribute vec3 params;
      varying vec2 vUv;
      varying vec4 vTint;
      varying vec2 vParam;
      void main() {
        vec4 p=viewMatrix*vec4(origin.xyz,1.);
        vUv=uv*2.-1.;
        vTint=tint;
        vParam=params.xy;
        p.xy+=position.xy*vec2(origin.w,params.z);
        gl_Position=projectionMatrix*p;
      }`,`
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying vec4 vTint;
      varying vec2 vParam;
      void main() {
        float r=dot(vUv,vUv);
        float a=max(0.,1.-r);
        float kind=vParam.x;
        float occlude=0.;
        vec3 tint=vTint.rgb;
        if (kind<.5) {
          a*=a*.28+max(0.,1.-r*6.)*.46;
          a+=max(0.,1.-r*24.)*.44;
        } else if (kind<2.5) {
          vec3 noise=texture2D(uNoise,vUv*.29+vec2(vParam.y,.61+vParam.y*.53)).rgb;
          float density=smoothstep(.0,.55,a+(noise.r-.58)*1.28+(noise.g-.59)*.81);
          a=density*smoothstep(.0,.41,a);
          if(kind<1.5) {
            tint*=.6+noise.g*.6+noise.b*.28+vUv.y*.22;
            occlude=1.;
          } else {
            tint*=.73+noise.g*.83;
            tint.g*=.26+noise.r*1.08;
            tint.b*=.26+noise.r*1.25;
            occlude=.56;
          }
        } else if (kind<3.5) {
          a=smoothstep(.63,.883,r)*(1.-smoothstep(.886,.966,r));
        } else {
          a*=pow(a,3.)+.19;
        }
        a*=vTint.a;
        gl_FragColor=vec4(tint*a,min(1.,a*occlude));
      }`,6)
  }
  put(p,size,color,amount,kind=GLOW,seed=0,height=size) {
    if(this.count>=this.limit || amount<.002)return
    let i=this.count++*11
    const a=this.data
    a[i++]=p.x; a[i++]=p.y; a[i++]=p.z; a[i++]=size
    a[i++]=kind; a[i++]=seed; a[i++]=height
    a[i++]=(color>>16)/255; a[i++]=((color>>8)&255)/255; a[i++]=(color&255)/255
    a[i]=amount
  }
}

export class Ribbons extends Batch {
  constructor(scene,limit=1550) {
    super(scene,limit,13,[['aFrom',4],['aTo',4],['tint',4],['opaque',1]],{
      uPixel:uniform(.001)
    },`
      attribute vec4 aFrom,aTo,tint;
      attribute float opaque;
      uniform float uPixel;
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vAlpha;
      void main() {
        vec3 start=(viewMatrix*vec4(aFrom.xyz,1.)).xyz;
        vec3 end=(viewMatrix*vec4(aTo.xyz,1.)).xyz;
        vec2 dir=end.xy*start.z-start.xy*end.z;
        vec2 ortho=normalize(vec2(-dir.y,dir.x)+.00000001);
        vec3 mid=mix(start,end,uv.x);
        float width=mix(aFrom.w,aTo.w,uv.x);
        float scale=max(width,-mid.z*uPixel);
        mid.xy+=ortho*scale*position.y;
        vTint=tint;
        vAlpha=opaque;
        vUv=uv;
        gl_Position=projectionMatrix*vec4(mid,1.);
      }`,`
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vAlpha;
      void main() {
        float s=abs(vUv.y*2.-1.);
        float fade=1.-smoothstep(.15,1.,s);
        float a=fade*vTint.w;
        vec3 color=vTint.rgb;
        if(vAlpha<.5) {
          color+=vec3(.96,.72,.51)*pow(1.-s,3.)*.82;
          a*=.52+.48*vUv.x;
        }
        gl_FragColor=vec4(color*a,a*vAlpha);
      }`,5)
  }
  put(a,b,width,color,alpha=1,opacity=0,endWidth=width) {
    if(this.count>=this.limit||alpha<.003)return
    let i=this.count++*13
    const v=this.data
    v[i++]=a.x;v[i++]=a.y;v[i++]=a.z;v[i++]=width
    v[i++]=b.x;v[i++]=b.y;v[i++]=b.z;v[i++]=endWidth
    v[i++]=(color>>16)/255;v[i++]=((color>>8)&255)/255;v[i++]=(color&255)/255
    v[i++]=alpha;v[i]=opacity
  }
}
