import * as T from '../three.js'
import {MeshBuilder,plus,times,minus,between} from './mesh.js'
import {uniform} from './light.js'
import {TAU,RAD,clamp,damp,smooth} from '../math.js'

const rim=0x344253,dash=0x1b2431,rubber=0x0b1118,black=0x090e14,steel=0x758399,graphite=0x253040
const light=1,indicator=2
// Normalised design coordinates are specified at a depth of one metre.
// Foreground components sit closer to the camera than the canopy and hood.
const k=Math.tan(30*RAD)
const pt=(x,y,d=1)=>[x*d*k,y*d*k,-d]
const Z=[0,0,1]

function bodywork() {
  const b=new MeshBuilder()
  function face(coords,z,color,kind=0) {
    b.face(coords.map(([x,y])=>pt(x,y,z)),color,kind,Z)
  }
  function bar(x0,y0,x1,y1,z,r,color,n=6) {
    b.pipe(pt(x0,y0,z),pt(x1,y1,z),r*z*k,r*z*k,color,0,n)
  }
  function tile(x,y,w,h,d,color,kind=0) {
    face([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],d,color,kind)
  }
  function frame(x,y,w,h,t,d,c) {
    tile(x,y,w,h,d,c)
    tile(x,y,w-t,h-t,d-.006,rubber)
    bar(x-w/2,y+h/2,x+w/2,y+h/2,d,.009,steel)
    for(const i of [-1,1]) {
      bar(x+i*w/2,y-h/2,x+i*w/2,y+h/2,d,.007,graphite)
      bolt(x+i*(w/2-.025),y+h/2-.025,d-.016,.009)
    }
  }
  function bolt(x,y,d,r=.015) {
    b.pipe(pt(x,y,d+.014),pt(x,y,d),r*d*k,r*d*k,steel,0,7)
    bar(x-r*.54,y-r*.3,x+r*.54,y+r*.3,d-.001,r*.13,rubber,4)
  }
  // Main hoop. Independent rails for the outer rail, rubber seal, screws
  // and thin inner lip give a rounded cross-section at glancing angles.
  const hoop=(a,r=1,d=0)=>pt(Math.sin(a)*1.686*r,Math.cos(a)*1.099*r-.079,1.14-.12*Math.abs(a)+d)
  const bands=[
    [.967,.016,rubber],[.975,-.004,steel],[.979,-.006,graphite],[.987,-.016,rim],
    [.992,-.029,rubber],[1.004,-.032,0x495360],[1.057,-.026,0x293743],
    [1.068,-.021,0x4d5f70],[1.074,-.012,0x0a1118],[1.091,.017,black]]
  for(let i=-32;i<32;i++) {
    const a=i*.068,t=(i+1)*.068
    for(let j=1;j<bands.length;j++) {
      const [u,d,color]=bands[j-1],[v,z]=bands[j]
      b.face([hoop(a,u,d),hoop(t,u,d),hoop(t,v,z),hoop(a,v,z)],color)
    }
    if(i%2===0) {
      const h=hoop(a,1.03,-.036)
      b.ellipsoid(h,[.008,.008,.0045],steel,0,7,4)
      b.ellipsoid(plus(h,[0,0,.003]),[.0035,.0035,.0027],black,0,6,3)
    }
    if(i%5===0) {
      b.face([hoop(a,1.011,-.04),hoop(a+.028,1.011,-.04),hoop(a+.028,1.048,-.04),hoop(a,1.048,-.04)],graphite)
    }
  }
  // Peripheral bodywork beyond the frame. The side struts remain narrow,
  // leaving the blind spots free for the direction indicators.
  const coaming=[[-2.8,-.86],[-1.83,-.72],[-1.33,-.59],[-.91,-.47],[-.65,-.42],[-.51,-.405],
    [-.427,-.372],[.427,-.372],[.51,-.405],[.65,-.42],[.91,-.47],[1.33,-.59],[1.83,-.72],[2.8,-.86]]
  for(let i=0;i<coaming.length-1;i++) {
    const [x,y]=coaming[i],[u,v]=coaming[i+1]
    face([[x,y],[u,v],[u,-1.47],[x,-1.47]],.97,dash)
    b.face([pt(x,y,.964),pt(u,v,.964),pt(u,v-.141,.75),pt(x,y-.141,.75)],graphite)
    bar(x,y,u,v,.968,.018,rubber)
    bar(x,y-.014,u,v-.014,.941,.008,rim)
    bar(x,y-.143,u,v-.143,.753,.024,black)
    if(i%2===0)bolt(x,y-.084,.814)
  }
  face([[-1.86,-1.31],[-1.86,-.82],[-.89,-.579],[.89,-.579],[1.86,-.82],[1.86,-1.31]],.642,black)
  for(const s of [-1,1]) {
    const side=(x,y,d)=>pt(s*x,y,d)
    const bent=(x0,y0,x1,y1,d,r,col)=>bar(s*x0,y0,s*x1,y1,d,r,col)
    // Canopy release handles.
    bent(1.594,-.52,1.96,.34,.731,.027,graphite)
    bent(1.52,-.57,1.726,-.164,.68,.024,0xd9a335)
    for(let j=0;j<6;j++) {
      const u=1.52+j*.034,v=-.57+j*.067
      bent(u,v,u+.016,v+.032,.68,.025,black)
    }
    // Windscreen brackets and projection unit.
    b.face([side(.428,-.39,.958),side(.571,-.415,.958),
      side(.516,-.617,.692),side(.359,-.61,.692)],rim)
    bent(.384,-.601,.434,-.39,.676,.027,graphite)
    bent(.429,-.41,.443,-.28,.946,.017,rubber)
    bolt(.471*s,-.48,.719,.019)
    tile(s*.614,-.53,.15,.066,.731,rubber)
    for(let i=0;i<3;i++) tile(s*(.57+i*.045),-.53,.031,.033,.722,i===1?0xe29639:0x70f3b7,indicator)
    // Multifunction displays. Raised surrounds, soft keys and reflections.
    frame(s*1.179,-.869,.677,.561,.05,.578,graphite)
    tile(s*1.179,-.896,.548,.455,.554,0x08242c)
    for(let i=-2;i<=2;i++) {
      const x=s*1.179+i*.091
      tile(x,-.639,.058,.028,.545,steel)
      tile(x,-.644,.055,.024,.54,rim)
      tile(x,-.643,.023,.003,.534,0x99efed,light)
    }
    for(let j=0;j<6;j++) {
      for(const u of [.881,1.475]) {
        tile(s*u,-.714-.059*j,.027,.036,.537,rim)
        tile(s*u,-.71-.059*j,.015,.003,.534,steel)
      }
    }
    frame(s*.666,-.844,.293,.479,.021,.561,graphite)
    const gx=s*.666
    for(let i=0;i<2;i++) {
      const gy=-.738-i*.204
      b.pipe(pt(gx,gy,.553),pt(gx,gy,.535),.035,.035,steel,0,28)
      b.pipe(pt(gx,gy,.534),pt(gx,gy,.522),.031,.031,0x0c161e,0,28)
      for(let j=0;j<24;j++) {
        const angle=j*TAU/27-.8
        const dx=Math.cos(angle),dy=Math.sin(angle)
        const r=j%3===0?.074:.083
        bar(gx+.093*dx,gy+.093*dy,gx+r*dx,gy+r*dy,.517,.0024,j>19?0xff5c3a:0xd0daca,4)
      }
      for(let j=0;j<4;j++)tile(gx-.053+j*.036,gy-.04,.022,.012,.514,0x63bea7,light)
      bolt(gx,gy,.501,.009)
    }
  }
  frame(0,-.817,.912,.481,.042,.572,rim)
  tile(0,-.863,.83,.437,.548,0x09202a)
  const accents=[0x5be7c9,0xebb844,0xee6321]
  for(let i=-6;i<=6;i++) {
    tile(i*.063,-.618,.05,.025,.544,graphite)
    if(i<-3||i>4)tile(i*.063,-.617,.029,.006,.54,accents[(i+6)%3],light)
  }
  // Instrument sun hood in front of the combiner glass.
  face([[-.4,-.529],[-.296,-.428],[.296,-.428],[.4,-.529]],.702,black)
  tile(0,-.486,.46,.061,.696,0x0e2528)
  for(let j=0;j<13;j++) {
    tile((j-6)*.029,-.485,.021,.019,.693,j<9?0x67fff0:0x224451,light)
  }
  return b.build()
}

function combiner() {
  const b=new MeshBuilder()
  const rim=[[-.46,-.425],[-.498,.325],[-.343,.489],[.343,.489],[.498,.325],[.46,-.425]]
  const points=rim.map(([x,y])=>pt(x,y,1.07+y*.087))
  b.face(points,0x4dfbd5,0,Z)
  for(let j=1;j<points.length;j++) b.pipe(points[j-1],points[j],.0024,.0024,0xb5e9e6,1,5)
  return b.build()
}

const vertex=`
  attribute vec4 paint;
  varying vec4 vPaint;
  varying vec3 vN,vP;
  void main(){
    vP=position;
    vN=normal;
    vPaint=paint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragment=`
  varying vec4 vPaint;
  varying vec3 vN,vP;
  uniform vec3 uLocalSun,uKey;
  uniform sampler2D uGrain;
  uniform float uTime,uDanger,uOpacity;
  void main(){
    vec3 n=normalize(vN);
    vec3 v=normalize(-vP);
    if(dot(n,v)<0.)n=-n;
    float lit=max(0.,dot(n,uLocalSun));
    float spec=pow(max(0.,dot(n,normalize(v+uLocalSun))),31.);
    vec3 base=vPaint.rgb;
    float grain=texture2D(uGrain,(vP.xy+vP.z*.61)*11.).b;
    vec3 color=base*(.658+lit*.86*uKey+grain*.32)+.35*spec*uKey;
    if(vPaint.a>.5)color=base*.9;
    if(vPaint.a>1.5)color=mix(base*.46,vec3(1.,.25,.09),uDanger*step(0.,cos(uTime*21.)));
    gl_FragColor=vec4(color,uOpacity);
  }`
const glass=`
  varying vec4 vPaint;
  varying vec3 vP;
  uniform float uOpacity;
  void main(){
    float t=smoothstep(.17,.34,abs(vP.x));
    vec3 color=mix(vec3(.055,.35,.34),vec3(.42,.91,.86),t);
    gl_FragColor=vec4(color,(vPaint.a>.5?.49:.071+.081*t)*uOpacity);
  }`
const temp=new T.Quaternion()

export class Cockpit {
  constructor(view) {
    this.view=view
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(60,16/9,.025,3)
    this.u={...view.light.u,uLocalSun:uniform(new T.Vector3()),uDanger:uniform(0),uOpacity:uniform(0)}
    const make=(geo,fragmentShader,order)=>{
      const material=new T.ShaderMaterial({uniforms:this.u,transparent:true,side:T.DoubleSide,
        forceSinglePass:true,depthWrite:order===0,vertexShader:vertex,fragmentShader})
      const mesh=new T.Mesh(geo,material)
      mesh.renderOrder=order
      this.scene.add(mesh)
    }
    make(bodywork(),fragment,0)
    make(combiner(),glass,1)
  }
  draw(sim,amount) {
    const {renderer,camera,light}=this.view
    const p=sim.player
    temp.copy(p.q).invert()
    this.u.uLocalSun.value.copy(light.u.uSun.value).applyQuaternion(temp)
    this.u.uDanger.value=Number(p.low||p.stall||!!sim.incoming)
    this.u.uOpacity.value=amount
    const eye=this.camera
    eye.aspect=camera.aspect
    eye.position.x=.0058*Math.sin(p.bank)
    eye.position.y=.015*(1-amount)+.0011*clamp(p.g-1,-6,7)
    eye.position.z=.17*(1-amount)
    eye.updateProjectionMatrix()
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(this.scene,eye)
    renderer.autoClear=true
  }
}
