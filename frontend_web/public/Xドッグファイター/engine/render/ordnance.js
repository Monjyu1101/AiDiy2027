import * as T from '../three.js'
import {MeshBuilder} from './mesh.js'
import {TAU} from '../math.js'

const forward=new T.Vector3(0,0,-1)
const orient=new T.Quaternion(),matrix=new T.Matrix4(),unit=new T.Vector3(1,1,1)

// Far projectiles remain a point of light and a trail. All visible close
// projectiles share one small instanced mesh, including replay camera shots.
function body() {
  const b=new MeshBuilder()
  const section=(z0,z1,r1,r2,c,tag=0)=>b.pipe([0,0,z0],[0,0,z1],r1,r2,c,tag,12,false)
  section(-1.87,-1.72,.016,.067,0x344153)
  section(-1.72,-1.47,.067,.113,0x263447)
  section(-1.47,-1.23,.113,.123,0x99a8b5)
  section(-1.23,-1.12,.123,.123,0xffb433)
  section(-1.12,.39,.123,.123,0xd1dfe5)
  section(.39,.46,.123,.123,0x38475c)
  section(.46,1.32,.123,.123,0xdfe5e7)
  section(1.32,1.41,.123,.123,0xffad34)
  section(1.41,1.65,.123,.121,0xc4d1db)
  section(1.65,1.73,.121,.096,0x363d4c)
  section(1.73,1.83,.096,.112,0x644941)
  b.pipe([0,0,1.829],[0,0,1.965],.101,.076,0xfff1be,1,12,true)
  section(1.965,2.63,.076,.034,0xffba34,1)
  section(2.63,3.09,.034,0,0xff7529,1)
  for(let i=0;i<4;i++) {
    const a=(i+.5)*TAU/4,x=Math.cos(a),y=Math.sin(a)
    const p=(r,z)=>[r*x,r*y,z]
    b.face([p(.119,.79),p(.45,1.42),p(.45,1.74),p(.119,1.62)],0x878f99)
    b.face([p(.45,1.42),p(.49,1.5),p(.49,1.75),p(.45,1.74)],0xda4228)
    b.face([p(.11,-.95),p(.246,-.66),p(.246,-.56),p(.11,-.55)],0xa7b4ba)
    b.face([p(.116,-.27),p(.161,.18),p(.161,.82),p(.116,.77)],0xd8e7ed)
  }
  return b.build()
}

export class Ordnance {
  constructor(view) {
    const material=new T.ShaderMaterial({
      uniforms:view.light.u,side:T.DoubleSide,
      vertexShader:`
        attribute vec4 paint;
        varying vec4 vColor;
        varying vec3 vN;
        void main() {
          vN=mat3(instanceMatrix)*normal;
          vColor=paint;
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 vColor;
        varying vec3 vN;
        uniform vec3 uSun,uAmbient,uKey;
        uniform float uStrength;
        void main() {
          float key=dot(normalize(vN),uSun);
          vec3 shade=uAmbient*.71+uKey*uStrength*max(.05,key)*.71;
          gl_FragColor=vec4(vColor.rgb*mix(shade,vec3(1.42),vColor.a),1.);
        }`
    })
    const mesh=this.mesh=new T.InstancedMesh(body(),material,12)
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    view.scene.add(mesh)
  }
  begin() {this.mesh.count=0}
  put(m) {
    const mesh=this.mesh
    if(mesh.count>=12)return
    orient.setFromUnitVectors(forward,m.dir)
    matrix.compose(m.pos,orient,unit)
    mesh.setMatrixAt(mesh.count++,matrix)
  }
  submit() {
    this.mesh.visible=this.mesh.count!==0
    if(this.mesh.visible)this.mesh.instanceMatrix.needsUpdate=true
  }
}
