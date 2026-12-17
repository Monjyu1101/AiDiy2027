import * as T from '../three.js'
import {smooth} from '../math.js'

// A planform texture is sampled in the aircraft's local reference frame.
// Projecting receiver positions along sunlight avoids an extra shadow-map
// pass and works on the existing, independently simplified terrain tiles.
function footprint() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const g=canvas.getContext('2d')
  g.translate(128,128)
  g.scale(10,10)
  g.fillStyle='#fff'
  for(const sign of [-1,1]) {
    g.save()
    g.scale(sign,1)
    g.beginPath()
    g.moveTo(-.05,-10.6)
    g.quadraticCurveTo(.83,-8,.92,-5.06)
    for(const [x,z] of [[2.12,-3.51],[2.32,-1.36],[7,2.28],[7.09,3.43],
      [2.17,3.87],[4.82,7.07],[4.71,8.29],[1.91,7.61],[1.86,7.99],
      [.34,7.99],[-.02,8.66]])g.lineTo(x,z)
    g.closePath()
    g.fill()
    g.restore()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.flipY=false
  return tex
}
const vec=()=>({value:new T.Vector3()})
export function shadowUniforms() {
  return {uShadeX:vec(),uShadeZ:vec(),uJet:vec(),
    uJetSoft:{value:0},uJetAlpha:{value:0},uJetMark:{value:footprint()}}
}
export function projectShadow(u,p) {
  u.uJetAlpha.value=0
  if(!p.alive||p.agl>=325)return
  const sun=u.uSun.value,angle=sun.dot(p.up),c=Math.abs(angle)
  if(c<.051)return
  u.uJet.value.copy(p.pos)
  u.uShadeX.value.copy(p.right).addScaledVector(p.up,-sun.dot(p.right)/angle).multiplyScalar(1/25.6)
  u.uShadeZ.value.copy(p.forward).addScaledVector(p.up,-sun.dot(p.forward)/angle).multiplyScalar(-1/25.6)
  u.uJetAlpha.value=.64*smooth(.051,.18,c)*(1-smooth(46,325,p.agl))*(1-.54*u.uStorm.value)
  u.uJetSoft.value=Math.min(5,Math.log2(2+Math.max(0,p.agl)*.142))
}
export const shadows=`
uniform vec3 uShadeX,uShadeZ,uJet;
uniform float uJetAlpha,uJetSoft;
uniform sampler2D uJetMark;
float aircraftShade(vec3 pos) {
  if(uJetAlpha<.001||pos.y>=uJet.y)return 1.;
  vec3 d=pos-uJet;
  vec2 uv=vec2(dot(d,uShadeX),dot(d,uShadeZ));
  if(any(greaterThan(abs(uv),vec2(.5))))return 1.;
  float shadow=textureLod(uJetMark,uv+.5,uJetSoft).a;
  return 1.-shadow*uJetAlpha;
}
`
