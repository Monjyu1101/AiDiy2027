import * as T from '../three.js'
import {TAU} from '../math.js'

export const plus = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const minus = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const times = (a,s) => [a[0]*s,a[1]*s,a[2]*s]
export const between = (a,b,s) => plus(a,times(minus(b,a),s))
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const unit = a => times(a,1/(Math.hypot(...a)||1))
export const up = [0,1,0]

// One indexed buffer per opaque model. Numeric surface tags are interpreted
// by that model's shader, so colour changes don't require extra draw calls.
export class MeshBuilder {
  position=[]
  normal=[]
  paint=[]
  index=[]
  vertex(p,n,color,tag=0,light=1) {
    const i=this.position.length/3
    this.position.push(...p)
    this.normal.push(...n)
    this.paint.push(((color>>16)&255)/255*light,((color>>8)&255)/255*light,(color&255)/255*light,tag)
    return i
  }
  face(points,color,tag=0,n=null) {
    const [a,b,c]=points
    n=n||unit(cross(minus(b,a),minus(c,a)))
    const index=this.position.length/3
    for(const p of points) this.vertex(p,n,color,tag)
    for(let j=2;j<points.length;j++) this.index.push(index,index+j-1,index+j)
  }
  box(x,y,z,w,h,d,color,tag=0,roof=color) {
    const X=w/2,Y=h/2,Z=d/2
    const a=[x-X,y-Y,z-Z], b=[x+X,y-Y,z-Z], c=[x+X,y-Y,z+Z], e=[x-X,y-Y,z+Z]
    const f=[x-X,y+Y,z-Z], g=[x+X,y+Y,z-Z], k=[x+X,y+Y,z+Z], m=[x-X,y+Y,z+Z]
    this.face([a,f,g,b],color,tag)
    this.face([b,g,k,c],color,tag)
    this.face([c,k,m,e],color,tag)
    this.face([e,m,f,a],color,tag)
    this.face([a,b,c,e],color,tag)
    this.face([f,m,k,g],roof,tag)
  }
  // Rings lie on planes normal to the path. Smooth shading across each ring.
  pipe(a,b,ra,rb,color,tag=0,n=8,cap=true) {
    const axis=unit(minus(b,a))
    const X=unit(cross(axis,Math.abs(axis[1])>.95?[0,0,1]:up))
    const Y=cross(axis,X)
    const first=[],last=[]
    for(let i=0;i<n;i++) {
      const t=i*TAU/n
      const r=plus(times(X,Math.cos(t)),times(Y,Math.sin(t)))
      first.push(plus(a,times(r,ra)))
      last.push(plus(b,times(r,rb)))
    }
    this.skin([first,last],color,tag)
    if (cap) {
      if(ra>0) this.face(first.reverse(),color,tag)
      if(rb>0) this.face(last,color,tag)
    }
  }
  // Connected contours can be arbitrary (e.g. air inlets morphing to round ducts).
  skin(rings,color,tag=0,closed=true) {
    const n=rings[0].length, base=this.position.length/3
    for(let j=0;j<rings.length;j++) {
      const row=rings[j],previous=rings[j-1]||row,next=rings[j+1]||row
      for(let i=0;i<n;i++) {
        const a=row[i-1]||(closed?row[n-1]:row[0]),b=row[i+1]||(closed?row[0]:row[n-1])
        const normal=unit(cross(minus(b,a),minus(next[i],previous[i])))
        this.vertex(row[i],normal,typeof color==='function'?color(j,i):color,tag)
        if (j===0||(!closed&&i===n-1)) continue
        const l=base+(j-1)*n, u=l+i, v=l+(i+1)%n
        this.index.push(u,v,u+n,v,v+n,u+n)
      }
    }
  }
  ellipsoid(center,r,color,tag=0,n=12,m=6) {
    const rows=[]
    for(let i=0;i<=m;i++) {
      const t=(i/m-.5)*(Math.PI-.0001)
      const ring=[]
      for(let j=0;j<n;j++) {
        const a=TAU*j/n
        ring.push(plus(center,[r[0]*Math.cos(a)*Math.cos(t),r[1]*Math.sin(a)*Math.cos(t),r[2]*Math.sin(t)]))
      }
      rows.push(ring)
    }
    this.skin(rows,color,tag)
  }
  build() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.normal,3))
    geo.setAttribute('paint',new T.Float32BufferAttribute(this.paint,4))
    geo.setIndex(this.index)
    geo.computeBoundingSphere()
    return geo
  }
}
