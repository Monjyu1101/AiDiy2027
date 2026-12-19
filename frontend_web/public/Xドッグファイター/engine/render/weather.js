import * as T from '../three.js'
import {randomSource,TAU} from '../math.js'
import {rainAmount} from '../sim/weather.js'
import {uniform} from './light.js'

// Condensation along an open swept shell around the airframe. The inner
// surface is depth-tested against the actual wings, including in photo mode.
function makeCone(light) {
  const g=new T.PlaneGeometry(1,1,60,9)
  const pos=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<pos.count;i++) {
    const a=uv.getX(i)*TAU,r=uv.getY(i),radius=1.11+12.25*r
    // The pressure front is broader along the wing than above the canopy.
    pos.setXYZ(i,Math.sin(a)*radius,Math.cos(a)*radius*.88,-4.27+r*(9.61+1.07*r))
  }
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{...light.u,uPhase:uniform(0)},
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vShell;
      uniform float uPhase;
      void main() {
        vUv=uv;
        vec3 p=position;
        p.xy*=.92+.21*uPhase;
        p.z+=uPhase*3.3;
        vShell=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vShell;
      uniform float uPhase;
      uniform vec3 uKey,uHorizon;
      uniform sampler2D uGrain;
      void main() {
        vec2 uv=vec2(vUv.x*2.,vUv.y*.413-uPhase*.26);
        vec3 turb=texture2D(uGrain,uv).rgb;
        float w=turb.r*.55+turb.g*.39+turb.b*.13;
        float d=vUv.y+(w-.54)*.215;
        float body=smoothstep(.006,.35,d)*(1.-smoothstep(.49,.994,d));
        float edge=smoothstep(.15,.69,d)*(1.-smoothstep(.68,.811,d));
        float phase=smoothstep(0.,.115,uPhase)*(1.-smoothstep(.26,1.,uPhase));
        vec3 hue=mix(uHorizon,vec3(1.),.73)+.08*(uKey-1.)+.017*vShell.y;
        float alpha=phase*(.68*body+.24*edge)*smoothstep(.08,.66,w);
        gl_FragColor=vec4(hue,alpha);
      }`
  })
  const cone=new T.Mesh(g,mat)
  cone.frustumCulled=false
  cone.renderOrder=4
  cone.visible=false
  return cone
}

// A small, fixed field of short view-space rain streaks. Transforming the
// air velocity into camera space keeps the motion right on the rear view,
// a roll or the outside of a turn. One instanced batch, only during rain.
function makeRain(light) {
  const plane=new T.PlaneGeometry(1,1)
  const g=new T.InstancedBufferGeometry()
  g.setIndex(plane.index)
  g.setAttribute('position',plane.attributes.position)
  g.setAttribute('uv',plane.attributes.uv)
  const rnd=randomSource(854601)
  const seeds=Float32Array.from({length:360*4},()=>rnd())
  g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...light.u,uWind:uniform(new T.Vector3()),uAmount:uniform(1),uScale:uniform(1)},
    vertexShader:`
      attribute vec4 seed;
      varying float vAlpha;
      varying vec2 vUv;
      uniform vec3 uWind;
      uniform float uTime,uAmount,uScale;
      void main() {
        float time=seed.z+uTime*(1.4+seed.w*1.87);
        float t=fract(time),cycle=floor(time);
        vec2 origin=fract(seed.xy+cycle*vec2(.681,.302))*2.-1.;
        vec2 aspect=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        float z=15.+seed.w*35.;
        vec3 wind=mat3(viewMatrix)*uWind;
        vec2 velocity=(wind.xy*aspect+wind.z*origin)/z;
        float len=length(velocity);
        vec2 dir=velocity/(len+.0001);
        vec2 center=origin+velocity*(t-.4)*.044;
        vec2 at=center+velocity*position.x*.008+vec2(dir.y,-dir.x)*position.y*aspect*uScale;
        vec4 clip=projectionMatrix*vec4(at*z/aspect,-z,1.);
        gl_Position=clip;
        vAlpha=(1.-abs(t*2.-1.))*uAmount*min(.55,.19+.023*len)*(.54+.46*seed.x);
        vUv=uv;
      }`,
    fragmentShader:`
      varying float vAlpha;
      varying vec2 vUv;
      uniform float uFlash;
      void main() {
        float taper=(1.-abs(vUv.y*2.-1.))*smoothstep(0.,.89,vUv.x);
        gl_FragColor=vec4(vec3(.792,.874,.993)+uFlash*.35,taper*vAlpha);
      }`
  })
  const rain=new T.Mesh(g,mat)
  rain.frustumCulled=false
  rain.renderOrder=7
  rain.visible=false
  return rain
}

export class Weather {
  constructor(view) {
    this.view=view
    this.cone=makeCone(view.light)
    this.rain=makeRain(view.light)
    view.scene.add(this.cone,this.rain)
  }
  update(sim,camera,t) {
    const {rain,cone,view}=this
    const p=sim.player
    const age=t-sim.sonicAt,eye=camera.position.distanceToSquared(p.pos)
    cone.visible=p.alive&&age>=0&&age<.89&&eye>10.5*10.5&&eye<1300*1300
    if(cone.visible) {
      cone.material.uniforms.uPhase.value=age/.89
      cone.position.copy(p.pos)
      cone.quaternion.copy(p.q)
    }
    const amount=rainAmount(sim.mission.sky,camera.position.y)
    rain.visible=amount>0
    if(rain.visible) {
      const u=rain.material.uniforms
      rain.geometry.instanceCount=[172,270,360][view.quality]
      u.uWind.value.set(52,-51,-13).addScaledVector(p.velocity,-1)
      u.uAmount.value=(eye<10*10?.67:1)*amount
      u.uScale.value=4.36/(view.canvas.height*camera.projectionMatrix.elements[5])
    }
  }
}
