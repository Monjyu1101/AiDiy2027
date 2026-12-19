import * as T from '../three.js'
import {shadowUniforms} from './shadow.js'
import {lightningPhase} from '../sim/weather.js'

// Display-referred colours keep distant fog, cloud photography, land and water
// at exactly the same horizon value even on the low-cost path.
const vec = color => new T.Vector3((color>>16)/255, ((color>>8)&255)/255, (color&255)/255)
export const TIMES = [
  {id:'blue', name:'青空', horizon:0xafd9f7, top:0x082d64, sea:0x063a65, shelf:0x21bbbc,
    sun:[.63,.51,-.58], key:0xfff8e4, glow:0xffe9ba, ambient:0x8db2e1, haze:0xcceafe,
    uv:[.92,.82,.47], fog:1, sunlight:1, clouds:1, dusk:0, cloudTop:0xfffefa, cloudBottom:0x50719a},
  {id:'amber', name:'夕焼け', horizon:0xf6a17e, top:0x181b44, sea:0x18264a, shelf:0x557899,
    sun:[-.47,.116,-.88], key:0xffb068, glow:0xffb853, ambient:0x918eb3, haze:0xffc190,
    uv:[.96,.87,.56], fog:1.12, sunlight:1.12, clouds:.8, dusk:1, cloudTop:0xffb971, cloudBottom:0x493951},
  {id:'squall', name:'通り雨', horizon:0xd0cbc2, top:0x101927, sea:0x0b2942, shelf:0x489e9c,
    sun:[.72,.36,-.56], key:0xffe9c5, glow:0xffe8b8, ambient:0x758dac, haze:0xfff4d2,
    uv:[.944,.81,.51], fog:1.46, sunlight:.63, clouds:1.2, dusk:.5, cloudTop:0xdee3e5, cloudBottom:0x1d2f48},
  {id:'dawn', name:'朝焼け', horizon:0xf8c6b8, top:0x162e76, sea:0x113766, shelf:0x4bb6c6,
    sun:[.81,.19,.55], key:0xffdac0, glow:0xffc58a, ambient:0x939cdb, haze:0xffdac0,
    uv:[.943,.9,.11], fog:1.02, sunlight:1.15, clouds:.87, dusk:.68, cloudTop:0xffe0cd, cloudBottom:0x635e89}
]
export const uniform = value => ({value})
export const atmosphere = `
uniform vec3 uHorizon, uHaze, uKey, uAmbient, uSun, uGlow;
uniform float uFog, uFlash, uStrength, uDusk, uTime;
varying vec3 vWorld;
float sq(float x) {return x*x;}
vec3 skyBase(float sunAngle) {
  float f=max(0.,sunAngle);
  return mix(uHorizon, uHaze, sq(sq(f))*.88) + uFlash*vec3(.39,.48,.69);
}
float mist(float dist) {
  float r=dist*uFog*.000048;
  return 1.-exp(-r*(.66+1.48*r));
}
vec3 air(vec3 color, vec3 ray, float dist) {
  vec3 fog=skyBase(dot(ray,uSun));
  return mix(color, fog, mist(dist));
}
`
export class Sunlight {
  constructor(scene,assets) {
    this.assets=assets
    const u=this.u=shadowUniforms()
    for (const n of ['uTime','uFog','uFlash','uStrength','uDusk','uStorm','uQuality']) u[n]=uniform(0)
    for (const n of ['uHorizon','uHaze','uSun','uKey','uGlow','uAmbient','uTop','uSea','uShelf','uUv',
                     'uCloudTop','uCloudBottom']) u[n]=uniform(new T.Vector3())
    u.uSky=uniform(null)
    u.uGrain=uniform(assets.grain)
    this.hemi=new T.HemisphereLight(0xffffff,0x65686a,1.7)
    this.sun=new T.DirectionalLight(0xffffff,2.6)
    scene.add(this.hemi,this.sun)
    this.set(0)
  }
  set(id) {
    if (this.id===id) return
    this.id=id
    const p=this.theme=TIMES[id], u=this.u
    for (const key of ['horizon','haze','key','glow','ambient','sea','shelf','top','cloudTop','cloudBottom']) {
      u['u'+key[0].toUpperCase()+key.slice(1)].value.copy(vec(p[key]))
    }
    u.uSun.value.fromArray(p.sun).normalize()
    u.uUv.value.fromArray(p.uv)
    u.uSky.value=this.assets[p.id]
    u.uSky.value.wrapS=T.MirroredRepeatWrapping
    u.uFog.value=p.fog
    u.uStrength.value=p.sunlight
    u.uDusk.value=p.dusk
    u.uStorm.value=id===2 ? 1:0
    this.sun.position.copy(u.uSun.value).multiplyScalar(10000)
    this.sun.color.setHex(p.key)
    this.hemi.color.setHex(p.ambient)
    this.hemi.groundColor.setHex(p.sea).lerp(new T.Color(0xa7a49e),.45)
  }
  update(t,quality) {
    const u=this.u
    u.uTime.value=t
    u.uQuality.value=quality
    let flash=0
    if (this.id===2) {
      const k=lightningPhase(t)
      flash=.38*(Math.exp(-k*11)+.6*Math.exp(-Math.abs(k-.23)*25))
    }
    u.uFlash.value=flash
    this.sun.intensity=2.42*this.theme.sunlight
    this.hemi.intensity=1.8+flash
  }
}

export function addSky(scene,light,camera) {
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const material=new T.ShaderMaterial({
    uniforms:{...light.u,uInverse:uniform(camera.projectionMatrixInverse),uCamera:uniform(camera.matrixWorld)},
    depthWrite:false,
    vertexShader:`
      uniform mat4 uInverse,uCamera;
      varying vec3 vDir;
      void main() {
        vDir=mat3(uCamera)*(uInverse*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:atmosphere+`
      uniform vec3 uTop,uUv;
      uniform sampler2D uSky;
      uniform float uStorm;
      varying vec3 vDir;
      void main() {
        vec3 d=normalize(vDir);
        float az=atan(d.x,-d.z)*.318309886;
        // The mirrored panorama is constant at both meridians. Fade it out
        // close to the zenith, where cylindrical mapping compresses detail.
        // Keep the image blend entirely above the edge of the ocean
        // mesh, including at altitude and while banking over a corner.
        float el=asin(clamp(d.y,-1.,1.)) + min(.056,cameraPosition.y*.0000061);
        vec2 uv=vec2(az+uUv.z+.022*sin(az*6.283+1.3),uUv.x-el*uUv.y);
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=2.*floor(dx.x*.5+.5);
        dy.x-=2.*floor(dy.x*.5+.5);
        vec3 sky=textureGrad(uSky,uv,dx,dy).rgb;
        sky=mix(sky,uTop,smoothstep(.84,1.4,el));
        float s=dot(d,uSun);
        vec3 glow=uGlow*(1.-uStorm*.76);
        float a=max(0.,1.-s);
        float corona=.017/(a+.043)+.00115/(a+.0016);
        sky+=glow*corona*(.45+.38*uDusk);
        sky=mix(sky,vec3(1.), (1.-smoothstep(.000115,.00017,a))*(1.-uStorm));
        sky+=uFlash*vec3(.64,.72,.96);
        sky=mix(skyBase(s),sky,smoothstep(.001,.099,el));
        gl_FragColor=vec4(sky,1.);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=100
  scene.add(mesh)
  return mesh
}
