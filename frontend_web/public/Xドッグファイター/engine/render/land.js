import * as T from '../three.js'
import {GRID, CELLS, STEP, WIDTH, HALF} from '../world.js'
import {atmosphere, uniform} from './light.js'
import {shadows} from './shadow.js'

const CELLS_PER_TILE=32
const SPAN=CELLS_PER_TILE*STEP
// Radii in metres. The next transition starts beyond the previous
// transition plus the diagonal of a tile, so neighbours agree on edges.
export const RANGES = [
  [1000,2800,5200,9300,20500],
  [1600,3700,6900,12400,23900],
  [2200,4800,9600,16400,26800]
]

const groundUniforms=`
uniform sampler2D uElevation,uNormal,uGround,uGrain;
uniform float uQuality,uStorm;
vec2 mapUv(vec2 point) {return point/${(GRID*STEP).toFixed(1)}+.5;}
float elevationAt(vec2 uv) {
  return dot(texture2D(uElevation,uv).rg,vec2(4080.,15.9375))-400.;
}
`

const shadowGLSL=shadows+`
float cloudShade(vec2 p) {
  vec2 uv=(p+uTime*vec2(-9.,4.))*vec2(.000048,.000062);
  float t=texture2D(uGrain,uv).x;
  return mix(.62-uStorm*.27,1.,smoothstep(.29,.57,t));
}
`

function grid(cells,maxCount) {
  const geo = new T.InstancedBufferGeometry()
  const vertices=[],indices=[]
  for (let z=0;z<=cells;z++) for(let x=0;x<=cells;x++) {
    vertices.push(x,0,z)
    if (z<cells && x<cells) {
      const i=z*(cells+1)+x
      indices.push(i,i+cells+1,i+1,i+1,i+cells+1,i+cells+2)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  const offset=new T.InstancedBufferAttribute(new Float32Array(maxCount*2),2)
  offset.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('offset',offset)
  geo.instanceCount=0
  return geo
}

function groundShader(assets,light,scale) {
  const u={
    ...light.u, uElevation:uniform(assets.elevation), uNormal:uniform(assets.normal),
    uGround:uniform(assets.terrain),uGrove:uniform(assets.grove),uCrag:uniform(assets.crag),
    uGrid:uniform(scale), uMorph:uniform(new T.Vector2())
  }
  return new T.ShaderMaterial({
    uniforms:u,
    vertexShader:groundUniforms+`
      attribute vec2 offset;
      uniform float uGrid;
      uniform vec2 uMorph;
      varying vec3 vWorld;
      void main() {
        vec2 xz=offset+position.xz*uGrid;
        float y=elevationAt(mapUv(xz));
        float d=length(cameraPosition-vec3(xz.x,max(0.,y),xz.y));
        // Collapse odd samples onto their parent grid as the camera recedes.
        if(d>uMorph.x) {
          xz-=mod(position.xz,2.)*uGrid*smoothstep(uMorph.x,uMorph.y,d);
          y=elevationAt(mapUv(xz));
        }
        vWorld=vec3(xz.x,y,xz.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:atmosphere+groundUniforms+shadowGLSL+`
      uniform sampler2D uGrove,uCrag;
      void main() {
        vec3 delta=vWorld-cameraPosition;
        float d=length(delta);
        vec3 dir=delta/d;
        if(d*uFog>35100.) {
          gl_FragColor=vec4(skyBase(dot(dir,uSun)),1.);
          return;
        }
        vec2 uv=mapUv(vWorld.xz);
        vec3 encoded=texture2D(uNormal,uv).rgb;
        vec2 xz=encoded.rg*2.-1.;
        vec3 n=vec3(xz.x,sqrt(max(.001,1.-dot(xz,xz))),xz.y);
        vec3 base=texture2D(uGround,uv).rgb;
        float endDetail=uQuality<.5?7600.:11800.;
        if(d<endDetail) {
          vec2 grain=texture2D(uGrain,vWorld.xz*.00103).gb-.5;
          float detail=1.-smoothstep(endDetail*.39,endDetail,d);
          vec2 forestUv=(vWorld.xz+grain*29.)*.00135;
          vec2 cliffUv=vec2(vWorld.x*.81+vWorld.z*.63,vWorld.z*.81-vWorld.x*.63-vWorld.y*.76)*.0016;
          vec3 grove=texture2D(uGrove,forestUv,-.47).rgb;
          vec3 crag=texture2D(uCrag,cliffUv,-.37).rgb;
          float grass=smoothstep(.035,.095,base.g-base.r);
          float variation=mix(dot(crag,vec3(.65,1.,.54))-.96,grove.g*2.89-.99,grass);
          base=mix(base,base*.43+grove*vec3(.47,.56,.58),grass*.85*detail);
          base*=1.+(variation*.78+grain.x*.43+grain.y*.4)*detail;
        }
        if (uQuality>.5 && d<3000.) {
          vec3 micro=texture2D(uGrain,vWorld.xz*.008).rgb-.5;
          base*=1.+dot(micro,vec3(.18,.72,.42))*(1.-smoothstep(900.,3000.,d));
        }
        float shadow=cloudShade(vWorld.xz);
        float sun=max(0.,dot(n,uSun)*.85+.15);
        vec3 light=uAmbient*(.45+.24*n.y)+uKey*(sun*1.01*shadow*uStrength);
        vec3 color=base*light*encoded.b;
        color=mix(color,vec3(.28,.37,.49)*color.b,uStorm*.17);
        vec3 finalColor=air(color*aircraftShade(vWorld),dir,d);
        gl_FragColor=vec4(finalColor,1.);
      }`
  })
}

export class Archipelago {
  constructor(scene,assets,light) {
    this.tiles=[]
    for(let z=0;z<CELLS;z+=CELLS_PER_TILE) for(let x=0;x<CELLS;x+=CELLS_PER_TILE) {
      const [low,high]=assets.field.range(x,z,CELLS_PER_TILE)
      if(high<0) continue
      const ox=x*STEP-HALF,oz=z*STEP-HALF
      const center=new T.Vector3(ox+SPAN/2,(Math.max(0,low)+high)/2,oz+SPAN/2)
      const sphere=new T.Sphere(center,Math.hypot(SPAN/2,SPAN/2,high-center.y)+10)
      this.tiles.push({x:ox,z:oz,center,sphere,low:Math.max(0,low),high})
    }
    this.levels=[]
    for(let i=0;i<5;i++) {
      const geo=grid(CELLS_PER_TILE>>i,this.tiles.length)
      const material=groundShader(assets,light,STEP<<i)
      const mesh=new T.Mesh(geo,material)
      mesh.frustumCulled=false
      mesh.renderOrder=10+i
      scene.add(mesh)
      this.levels.push({mesh,geo,morph:material.uniforms.uMorph.value,offset:geo.getAttribute('offset')})
    }
    this.counts=[0,0,0,0,0]
  }
  update(camera,frustum,quality) {
    const bands=RANGES[quality], here=camera.position
    const counts=this.counts
    counts.fill(0)
    let tris=0
    for(const t of this.tiles) {
      if(!frustum.intersectsSphere(t.sphere)) continue
      // Use a 3D bounding box. High mountains need near detail on a
      // low pass even if the altimeter reads 2,000 m above sea level.
      const dx=Math.max(0,Math.abs(t.center.x-here.x)-SPAN*.5)
      const dz=Math.max(0,Math.abs(t.center.z-here.z)-SPAN*.5)
      const dy=Math.max(0,here.y-t.high,t.low-here.y)
      const dist=Math.sqrt(dx*dx+dz*dz+dy*dy)
      let i=0
      while(i<5 && dist>=bands[i]) i++
      if(i===5) continue
      this.levels[i].offset.setXY(counts[i]++,t.x,t.z)
    }
    for (let i=0;i<5;i++) {
      const {mesh,geo,morph,offset}=this.levels[i]
      const n=counts[i]
      geo.instanceCount=n
      mesh.visible=n>0
      if (n) {
        morph.set(bands[i]*.79,bands[i])
        offset.clearUpdateRanges()
        offset.addUpdateRange(0,n*2)
        offset.needsUpdate=true
        tris+=n*(geo.index.count/3)
      }
    }
    this.triangles=tris
  }
}

export function addSea(scene,assets,light) {
  const material=new T.ShaderMaterial({
    uniforms:{...light.u, uElevation:uniform(assets.elevation), uWave:uniform(assets.wave)},
    vertexShader:`
      varying vec3 vWorld;
      void main() {
        vWorld=vec3(position.x,0.,-position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,
    fragmentShader:atmosphere+groundUniforms+shadowGLSL+`
      uniform vec3 uSea,uShelf;
      uniform sampler2D uWave;
      void main() {
        vec3 delta=vWorld-cameraPosition;
        float dist=length(delta);
        vec3 view=delta/dist;
        if(dist*uFog>35100.) {
          gl_FragColor=vec4(skyBase(dot(view,uSun)),1.);
          return;
        }
        vec2 p=vWorld.xz;
        vec2 drift=uTime*vec2(.018,-.008);
        vec3 ripple=texture2D(uWave,p*.00084+drift*.24).rgb-.5;
        vec3 waves=texture2D(uWave,p*.0041+drift*.53).rgb-.5;
        vec2 n=ripple.rg*.47+waves.rg*.38;
        if(uQuality>.5 && dist<4400.) {
          n+=(texture2D(uWave,p.yx*.013-drift).rg-.5)*.36*(1.-smoothstep(1500.,4400.,dist));
        }
        n*=.8+uStorm*.63;
        vec3 normal=normalize(vec3(n.x,1.,n.y));
        float b=texture2D(uElevation,mapUv(p)).b;
        float depth=clamp(125.-b*159.375,0.,125.);
        float shoal=1.-smoothstep(1.,88.,depth+31.*ripple.b+16.*waves.b);
        vec3 water=mix(uSea,uShelf,shoal);
        float c=clamp(-dot(normal,view),0.,1.);
        float fresnel=pow(1.-c,4.);
        float shade=cloudShade(p);
        float light=smoothstep(-.5,.6,dot(normal,uSun));
        vec3 ocean=water*(.62+.46*shade*light+.11*waves.b+.12*ripple.b);
        vec3 sky=skyBase(dot(view,uSun));
        float swell=ripple.b*2.+waves.b;
        float edge=1.-smoothstep(.6,7.,depth+swell*3.);
        float wash=max(0.,sin(depth*1.3+swell*3.+uTime*1.25));
        float foam=edge*(.45+.42*wash)+smoothstep(.56,1.02,swell)*.23;
        ocean=mix(ocean,vec3(.82,.96,1.)*uAmbient,foam*.9);
        ocean=mix(ocean,sky,.038+.43*fresnel);
        ocean*=.98+n.y*.46+n.x*.36;
        vec3 reflectDir=reflect(view,normal);
        float spec=max(0.,dot(reflectDir,uSun));
        float s=pow(spec,86.)*.5+pow(spec,460.)*1.5;
        ocean+=uGlow*s*shade*uStrength*(.6+.55*fresnel);
        gl_FragColor=vec4(air(ocean*aircraftShade(vWorld),view,dist),1.);
      }`
  })
  const sea=new T.Mesh(new T.PlaneGeometry(170000,170000),material)
  sea.renderOrder=20
  sea.frustumCulled=false
  scene.add(sea)
  return sea
}
