import * as T from '../three.js'
import {V} from './art.js'
import {day} from './assets.js'
import {reflectSky} from './reflections.js'

// Static cylindrical projection on a sky dome, with an overlap at the back seam.
// One sky cube is shared by the world, the paint and the cockpit.
function makeSky(renderer){
  const skyScene=new T.Scene()
  const mat=new T.ShaderMaterial({
    vertexShader:'varying vec3 ray; void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(ray);
        float longitude=fract(atan(d.z,d.x)/6.2831853+.310);
        float u=.004+longitude*.928;
        float lat=asin(d.y);
        float v=clamp(.246+lat*.622,.003,.997);
        vec3 c=textureLod(panorama,vec2(u,v),0.).rgb;
        if(u<.072){
          vec3 farSide=textureLod(panorama,vec2(.928+u,v),0.).rgb;
          c=mix(farSide,c,smoothstep(.004,.072,u));
        }
        vec3 zenith=vec3(.003,.095,.36);
        c=mix(c,zenith,smoothstep(.84,1.35,lat));
        gl_FragColor=vec4(c,1.);
      }`,
    uniforms:{panorama:{value:day}},
    side:T.BackSide
  })
  const box=new T.Mesh(new T.BoxGeometry(12,12,12),mat)
  skyScene.add(box)
  const rt=new T.WebGLCubeRenderTarget(640,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false,colorSpace:T.SRGBColorSpace})
  const camera=new T.CubeCamera(.1,30,rt)
  // The cube stores linear RGB. The texture is decoded by the background pass.
  rt.texture.colorSpace=T.LinearSRGBColorSpace
  camera.update(renderer,skyScene)
  box.geometry.dispose();mat.dispose()
  return rt
}
export function environment(scene,renderer){
  const hemi=new T.HemisphereLight()
  const sun=new T.DirectionalLight()
  const rim=new T.DirectionalLight('#acdfff',.42)
  rim.position.set(-1,.53,-.7)
  scene.add(hemi,sun,sun.target,rim)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:215})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00024
  sun.shadow.normalBias=.02
  sun.shadow.radius=1.8
  const direction=V(-.7,.7,.44).normalize()
  scene.background=makeSky(renderer).texture
  reflectSky(scene.background)
  scene.fog=new T.FogExp2('#cad8ce',.00627)
  hemi.color.set('#d8eaff')
  hemi.groundColor.set('#b9a894')
  hemi.intensity=1.97
  sun.color.set('#fff0cd')
  sun.intensity=2.49
  rim.intensity=.34
  function update(point,close=false){
    const radius=close?7:34,cam=sun.shadow.camera
    if(cam.right!==radius){
      Object.assign(cam,{left:-radius,right:radius,bottom:-radius,top:radius})
      cam.updateProjectionMatrix()
    }
    sun.target.position.copy(point)
    sun.position.copy(point).addScaledVector(direction,110)
  }
  return {update}
}

