import {trees} from './assets.js'

// Read the sky already baked for the world. The canopy uses the same
// cutouts as the trackside trees, at two depths, without per-car cameras.
const sky={value:null}
export function reflectSky(background){
  sky.value=background
}

export function clearCoat(material,glass=false){
  material.onBeforeCompile=shader=>{
    shader.uniforms.paintSky=sky
    shader.uniforms.branches={value:trees}
    const varying='varying vec3 bodyPosition; varying vec2 panelUV;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bodyPosition=(modelMatrix*vec4(position,1.)).xyz;
      panelUV=uv;`)
    shader.fragmentShader=varying+`
      uniform samplerCube paintSky;
      uniform sampler2D branches;
      float canopy(vec2 p){
        // Fold the U coordinate to stay within the broadleaf atlas cell.
        float u=abs(fract(p.x)*2.-1.);
        return texture2D(branches,vec2(.482+.507*u,clamp(p.y,.02,.997))).a;
      }
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
      float fresnel=pow(1.-clamp(abs(dot(normal,eyeDir)),0.,1.),3.);
      vec3 sky=textureCube(paintSky,ray).rgb;
      vec3 horizon=vec3(.024,.048,.026);
      float u=ray.x*1.5+ray.z*1.1;
      float height=.18+ray.y*.77;
      float nearLeaf=canopy(vec2(u+dot(bodyPosition.xz,vec2(.022,.017)),height-.06));
      float farLeaf=canopy(vec2(u*1.62-dot(bodyPosition.xz,vec2(.013,-.008)),height+.09));
      float cover=clamp(.69*nearLeaf+.58*farLeaf,0.,1.);
      vec3 reflected=mix(horizon,sky,smoothstep(-.13,.25,ray.y)*(1.-cover*.87));
      ${glass?`
        vec2 edges=min(panelUV,1.-panelUV);
        float seal=smoothstep(.009,.048,min(edges.x,edges.y));
        outgoingLight*=.75;
        outgoingLight+=reflected*(.32+.51*fresnel)*(.21+.79*seal);
      `:`
        outgoingLight+=reflected*(.076+.29*fresnel);
        outgoingLight*=1.-.115*cover;
      `}
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey=()=>glass?'rally-window':'rally-paint'
  return material
}
