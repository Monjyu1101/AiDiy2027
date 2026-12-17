import {Euler,Quaternion,Vector3} from 'three'
import {clamp,smooth} from './track.js'

export const stances=[
  {name:'展示',v:0,lean:-.055,brake:0,yaw:-1.06},
  {name:'ストレート',v:78,lean:0,brake:0,yaw:-1.45},
  {name:'ブレーキング',v:51,lean:-.06,brake:1,yaw:-1.13},
  {name:'左コーナー',v:40,lean:-.87,brake:0,yaw:-.52},
  {name:'右コーナー',v:40,lean:.87,brake:0,yaw:.52}
]

// Rig in metres, in the motorcycle's local space. The bike points along -Z.
// Each chain can rotate on the circle where the two limb lengths intersect.
class Joint {
  constructor(upper,lower){
    this.upper=upper
    this.lower=lower
    this.axis=new Vector3()
    this.center=new Vector3()
    this.mid=new Vector3()
  }
  span(from,to){
    const axis=this.axis.subVectors(to,from)
    const length=axis.length()
    axis.multiplyScalar(1/length)
    const x=(this.upper**2-this.lower**2+length**2)/(2*length)
    this.center.copy(from).addScaledVector(axis,x)
    this.radius=Math.sqrt(Math.max(0,this.upper**2-x*x))
  }
  bend(x,y,z){
    const mid=this.mid.set(x,y,z)
    mid.addScaledVector(this.axis,-mid.dot(this.axis))
    return mid.setLength(this.radius).add(this.center)
  }
}

class Side {
  constructor(sign){
    this.sign=sign
    this.wrist=new Vector3(sign*.302,.906,-.372)
    this.ankle=new Vector3(sign*.207,.462,.263)
    this.hip=new Vector3()
    this.shoulder=new Vector3()
    this.arm=new Joint(.304,.272)
    this.leg=new Joint(.444,.383)
    this.elbow=this.arm.mid
    this.knee=this.leg.mid
  }
  solve(pose,lean,pitch){
    const s=this.sign
    const inside=Math.max(0,s*pose.hang),outside=Math.max(0,-s*pose.hang)
    this.shoulder.set(s*.218,.262,-.406).applyQuaternion(pose.rotation).add(pose.seat)
    this.hip.set(s*.138+pose.seat.x,.904-.037*inside+.021*outside,.24+.035*inside-.026*outside)
    this.arm.span(this.shoulder,this.wrist)
    const deep=smooth((s*lean-.92)/.12)
    this.arm.bend(s*(.38+.38*inside+.12*pose.rise-.24*deep),-.69-.38*inside+.14*deep,1)
    this.leg.span(this.hip,this.ankle)
    // Swing the inside knee open, keep the other knee against the tank.
    // At maximum bank the ground, not the hip, limits how far it can open.
    const angle=.14+.68*inside+.18*outside
    const open=a=>this.leg.bend(s*Math.sin(a),-.18,-Math.cos(a))
    const sn=Math.sin(lean),cs=Math.cos(lean)
    const gap=()=>{
      const {x,y,z}=this.knee
      const h=y*Math.cos(pitch)-z*Math.sin(pitch)
      return .024+.093*(1-cs)+h*cs-x*sn-.064*Math.max(0,s*sn)-.017*cs-.049
    }
    open(angle)
    if(inside&&gap()<.012){
      let low=-.24,high=angle
      for(let i=0;i<9;i++){
        const mid=(low+high)/2
        open(mid)
        if(gap()>.012)low=mid
        else high=mid
      }
      open(low)
    }
    this.clearance=gap()
  }
}

export class Posture {
  constructor(){
    this.seat=new Vector3()
    this.euler=new Euler(0,0,0,'ZXY')
    this.rotation=new Quaternion()
    this.head=new Vector3()
    this.sides=[new Side(-1),new Side(1)]
  }
  update(b,t=0,solve=true){
    const lean=b.lean||0,pitch=b.force||0
    const hang=this.hang=Math.sign(lean)*smooth(clamp((Math.abs(lean)-.045)/.92,0,1))
    const bank=Math.abs(hang)
    const speed=smooth(clamp((b.v-5)/56,0,1))
    const brake=clamp(b.brace??b.brake??0,0,1)
    const rise=this.rise=brake*(1-.52*bank)
    const tuck=this.tuck=speed*(1-.46*bank)*(1-rise)
    this.seat.set(.132*hang,.937+.012*rise,.243+.038*tuck-.024*rise)
    this.euler.set(.063-.223*tuck+.237*rise*(1-.49*bank)-.052*bank+.003*Math.sin(t*4),-.076*hang,-.415*hang,'ZXY')
    this.rotation.setFromEuler(this.euler)
    this.head.set(0,.472-.024*tuck,-.62+.028*rise).applyQuaternion(this.rotation).add(this.seat)
    if(solve)for(const side of this.sides)side.solve(this,lean,pitch)
    return this
  }
}
