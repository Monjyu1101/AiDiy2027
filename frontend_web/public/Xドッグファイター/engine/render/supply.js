import * as T from '../three.js'
import {smooth} from '../math.js'
import {RECHARGE} from '../sim/supply.js'
import {uniform} from './light.js'

const Z=new T.Vector3(0,0,1)

// One transparent sheet. The optics, teeth and inward pointers are all light,
// with no solid walls or depth writes over the landscape and aircraft.
export class SupplyGates {
  constructor(scene,light) {
    this.scene=scene
    this.time=light.u.uTime
    this.ring=new T.RingGeometry(.77,1.28,128)
    this.list=[]
  }
  create() {
    const material=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
      uniforms:{uTime:this.time,uCharge:uniform(1),uFade:uniform(1)},
      vertexShader:`
        varying vec2 vPos;
        void main(){
          vPos=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 vPos;
        uniform float uTime,uCharge,uFade;
        void main(){
          float r=length(vPos),a=atan(vPos.x,vPos.y);
          float aa=clamp(.63*fwidth(r),.001,.06);
          float t=a/6.2831853;
          float tooth=abs(fract(16.*t-uTime*.17+.5)-.5);
          float edge=1.086+.068*(1.-smoothstep(.155,.244,tooth));
          float band=smoothstep(1.-aa,1.+aa,r)*(1.-smoothstep(edge-aa,edge+aa,r));
          float rim=1.-smoothstep(.006,.011+aa,abs(r-1.016));
          float pulse=.5+.5*cos(4.*a-uTime*1.8);
          float glow=exp(-17.*abs(r-1.042));
          float x=abs(fract(8.*t)-.5)*.7854;
          float tip=.925+.013*sin(3.*uTime);
          float pointer=smoothstep(tip-.065+x-aa,tip-.065+x+aa,r)*(1.-smoothstep(tip-aa,tip+aa,r));
          vec3 color=mix(vec3(.015,.97,.39),vec3(.79,1.,.88),.85*rim+.16*pulse);
          float alpha=band*(.41+.09*pulse)+.14*glow+.21*rim+.58*pointer;
          if(uCharge<1.){
            float fill=1.-smoothstep(uCharge-.01,uCharge+.01,abs(t)*2.);
            color=mix(vec3(.36,.52,.64),vec3(.61,.91,1.),fill);
            alpha=band*.38+rim*.23;
          }
          gl_FragColor=vec4(color,min(.74,alpha)*uFade);
        }`
    })
    const mesh=new T.Mesh(this.ring,material)
    // Clouds are transparent billboards at order 1. Keep the ring above
    // their background layer and below the canopy glass and weather.
    mesh.renderOrder=2
    this.scene.add(mesh)
    this.list.push(mesh)
    return mesh
  }
  update(sim,preview) {
    const gates=preview||sim.result?[]:sim.supplyGates
    for(let i=0;i<Math.max(this.list.length,gates.length);i++) {
      const gate=gates[i],mesh=this.list[i]||this.create()
      const distance=gate?sim.player.pos.distanceTo(gate.pos):Infinity
      mesh.visible=distance<9000
      if(!mesh.visible)continue
      mesh.position.copy(gate.pos)
      mesh.scale.setScalar(gate.r)
      mesh.quaternion.setFromUnitVectors(Z,gate.dir)
      const u=mesh.material.uniforms
      u.uCharge.value=1-Math.max(0,gate.readyAt-sim.time)/RECHARGE
      u.uFade.value=1-smooth(3200,9000,distance)
    }
  }
}
