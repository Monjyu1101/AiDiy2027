import {texture,TAU} from './art.js'
import {random,wrap,mix,smooth,clamp} from '../sim/track.js'

// Seamless value noise. Several scales give each wheel rut a granular lip,
// an eroded bed and broad color variation that survives mipmapping.
function field(seed,n,m=n){
  const rng=random(seed)
  const row=Float32Array.from({length:n*m},()=>rng()-.5)
  return (x,y)=>{
    x*=n;y*=m
    const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b)
    const i=a>=0&&a<n?a:wrap(a,n),j=(b>=0&&b<m?b:wrap(b,m))*n
    const k=i+1===n?0:i+1,l=j+n===row.length?0:j+n
    return mix(mix(row[j+i],row[j+k],u),mix(row[l+i],row[l+k],u),v)
  }
}
export function earth(){
  const size=1024,rng=random(2217)
  const big=field(19,9,8),mid=field(25,36,46),tiny=field(15,134,130),ruts=field(730,215,11),bend=field(45,4,5)
  return texture(size,size,c=>{
    const image=c.createImageData(size,size),data=image.data
    for(let j=0;j<size;j++){
      const y=j/size
      for(let i=0;i<size;i++){
        const x=i/size,h=big(x,y),m=mid(x,y),t=tiny(x,y),r=ruts(x,y)
        const d=Math.abs(x-.5+bend(x,y)*.035+m*.004)
        const wheel=Math.min(Math.abs(d-.068),Math.abs(d-.235),Math.abs(d-.375))
        const dark=1-smooth((wheel-.006-r*.012)/.043)
        const gravel=smooth((d-.37)/.13)
        const rough=1.07+gravel*.65-dark*.36
        const v=h*44+rough*(m*37+t*33+72*(rng()+rng()-1))+r*28-dark*(25+r*27)-gravel*30
        const k=(i+j*size)*4
        data[k]=182+v;data[k+1]=119+v*.86+h*5;data[k+2]=72+v*.66+t*6;data[k+3]=255
      }
    }
    c.putImageData(image,0,0)
    for(let i=0;i<19300;i++){
      const x=rng()*size,y=rng()*size,l=rng()**4*(Math.abs(x-512)>360?6:3)+.5
      c.fillStyle='rgba(41,24,15,.39)'
      c.fillRect(x-l*.4,y+l*.48,l*1.78,l*.89)
      c.beginPath();c.moveTo(x-l,y);c.lineTo(x-l*.2,y-l*.78);c.lineTo(x+l*.88,y-l*.37);c.lineTo(x+l*.66,y+l*.57);c.lineTo(x-l*.7,y+l*.58);c.closePath()
      c.fillStyle=['#e2b78a','#835d46','#ba9978','#674532','#ecc898'][i%5];c.fill()
    }
    for(let i=0;i<700;i++){
      const x=rng()*size,y=rng()*size
      c.fillStyle=rng()>.5?'rgba(67,32,16,.15)':'rgba(255,240,184,.12)'
      c.fillRect(x,y,rng()*2,rng()**3*65)
    }
  },{wrap:true,aniso:8})
}
// Track edge, loose stones, low grass and forest litter share a strip.
// Keep the larger patches visible in the mip levels used at speed.
export function verge(){
  const rng=random(8088),patch=field(851,8,13),clump=field(11,29,57),grit=field(73,88,188)
  return texture(512,1024,(c,w,h)=>{
    const image=c.createImageData(w,h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i/w,y=j/h,a=patch(x,y),b=clump(x,y),g=grit(x,y)
      const turf=smooth((x+a*.16+b*.086+g*.052-.094)/.11)
      const litter=smooth((x-.37)/.41)
      const v=57*a+39*b+35*g+(rng()+rng()-1)*72
      const k=(i+j*w)*4
      image.data[k]=mix(163,113-litter*34,turf)+v
      image.data[k+1]=mix(103,121-litter*31,turf)+v*.86
      image.data[k+2]=mix(63,52-litter*12,turf)+v*.55
      image.data[k+3]=255
    }
    c.putImageData(image,0,0)
    const chips=['#b18760','#734328','#cdad87','#533724','#9a785c']
    const leaves=['#8b762b','#596b26','#b5973e','#a48449','#8a9446','#463e1d']
    for(let i=0;i<12400;i++){
      const x=rng()**1.64*w,y=rng()*h,r=.7+rng()**3*4,angle=rng()*Math.PI
      const plant=x>w*(.12+rng()*.12),colors=plant?leaves:chips
      const d=r*(plant?.33:.65)
      c.fillStyle='rgba(33,19,6,.45)'
      c.beginPath();c.ellipse(x+.75,y+d*.62,r*1.2,d*1.2,angle,0,TAU);c.fill()
      c.fillStyle=colors[i%colors.length]
      c.beginPath();c.ellipse(x,y,r,d,angle,0,TAU);c.fill()
    }
  },{wrap:true})
}
export function stoneTexture(){
  const rng=random(728),moss=field(921,7,9),grain=field(245,57,67),shelf=field(7,9,36)
  return texture(512,512,(c,w,h)=>{
    const image=c.createImageData(w,h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=i/w,y=j/h,a=moss(x,y),b=grain(x,y)
      const vein=shelf(x,y+.08*a+.009*b+.046*Math.cos(x*TAU))
      const split=smooth((.088-Math.abs(vein+.12))/.088)
      const stain=smooth((a+b*.47-.11)/.23)
      const v=207+vein*86+b*67-split*64+(rng()+rng()-1)*83
      const k=4*(j*w+i)
      image.data[k]=v-stain*52
      image.data[k+1]=v+2-stain*13
      image.data[k+2]=v+9-stain*79
      image.data[k+3]=255
    }
    c.putImageData(image,0,0)
  },{wrap:true})
}
const canopy=field(89,9),branches=field(343,27)
export function daylight(x,z){
  // Match the projected tree shadows, without the leaf-scale detail that
  // would flicker across the whole interior at racing speeds.
  const u=x*.0164,v=-z*.0164
  const shadow=smooth((canopy(u,v)+.24*branches(u,v)+.08)/.52)
  return 1-.51*shadow*(.53+.47*Math.sin(x*.079-z*.045))
}
export function shadeSoil(mat){
  // Project broken canopy shadows in world space. They remain visible on
  // lightweight hardware with real-time shadow maps turned off.
  const p=field(42,89),q=field(955,150)
  const map=texture(512,512,c=>{
    const img=c.createImageData(512,512)
    for(let j=0;j<512;j++)for(let i=0;i<512;i++){
      const x=i/512,y=j/512
      const h=canopy(x,y)+.54*branches(x,y)+.31*p(x,y)+.18*q(x,y)
      const col=255-102*smooth((h-.036)/.20)
      img.data.set([col,col,col,255],(j*512+i)*4)
    }
    c.putImageData(img,0,0)
  },{wrap:true})
  for(const m of mat)m.onBeforeCompile=shader=>{
    shader.uniforms.gaps={value:map}
    shader.vertexShader='varying vec3 localSoil;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localSoil=position;')
    shader.fragmentShader='uniform sampler2D gaps; varying vec3 localSoil;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st = localSoil.xz;
      float a = texture2D(gaps,st*.0164).r;
      float w = .53+.47*sin(st.x*.079-.045*st.y);
      float shade = mix(.93, a, w);
      outgoingLight *= vec3(shade, .13+.87*shade, .36+.64*shade);
      #include <opaque_fragment>`)
  }
}
