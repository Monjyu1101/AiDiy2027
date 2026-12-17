import * as T from '../three.js'
import {addSky,Sunlight} from './light.js'
import {Archipelago,addSea} from './land.js'
import {CloudLayer} from './clouds.js'
import {Ports} from './ports.js'
import {clamp} from '../math.js'

export class Skyfield {
  constructor(canvas,assets,{msaa=true}={}) {
    this.canvas=canvas
    this.assets=assets
    const renderer=this.renderer=new T.WebGLRenderer({
      canvas,antialias:msaa,alpha:false,powerPreference:'high-performance',stencil:false
    })
    renderer.setClearColor(0x87bddb)
    renderer.info.autoReset=false
    const scene=this.scene=new T.Scene()
    const camera=this.camera=new T.PerspectiveCamera(58,16/9,1.25,108000)
    this.frustum=new T.Frustum()
    this.vp=new T.Matrix4()
    this.light=new Sunlight(scene,assets)
    addSky(scene,this.light,camera)
    this.land=new Archipelago(scene,assets,this.light)
    addSea(scene,assets,this.light)
    this.clouds=new CloudLayer(scene,assets,this.light)
    this.ports=new Ports(scene,this.light)
    this.resize(innerWidth,innerHeight,900)
    this.quality=1
  }
  resize(w,h,target) {
    const scale=Math.min(devicePixelRatio,target/Math.max(1,h), (target*2.12)/Math.max(1,w))
    const rw=Math.max(4,Math.round(w*scale/2)*2),rh=Math.max(4,Math.round(h*scale/2)*2)
    if (rw!==this.canvas.width||rh!==this.canvas.height) this.renderer.setSize(rw,rh,false)
    this.camera.aspect=w/Math.max(1,h)
    this.camera.updateProjectionMatrix()
  }
  frame(time,sky=0) {
    const {camera,scene,light,quality,frustum,renderer}=this
    light.set(sky)
    light.update(time,quality)
    camera.updateMatrixWorld(true)
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(this.vp)
    this.land.update(camera,frustum,quality)
    this.clouds.update(camera,frustum,quality,time)
    this.ports.update(camera,quality)
    renderer.info.reset()
    renderer.render(scene,camera)
  }
  stats() {
    const {render,memory}=this.renderer.info
    return {resolution:[this.canvas.width,this.canvas.height],calls:render.calls,triangles:render.triangles,
      land:this.land.triangles,tiles:[...this.land.counts],clouds:this.clouds.active.length,
      geometry:memory.geometries,textures:memory.textures}
  }
}
