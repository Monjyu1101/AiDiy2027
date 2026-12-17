import {TAU} from '../math.js'

export const ICE='#8affed',WHITE='#f5fcff',SKY='#8ee4ff',GOLD='#ffcd51',
  RED='#ff6545',DIM='#a4bdd0',DARK='#071627',BG='rgba(3,16,32,.78)',FAINT='rgba(193,243,255,.45)'
export const FONT='"Bahnschrift","Yu Gothic UI","Meiryo",sans-serif'
export const JP='"Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif'
export const INK='#041729db'

export class Ink {
  constructor(c) {this.c=c}
  line(ax,ay,bx,by,color,width=1.5) {
    const c=this.c
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(ax,ay)
    c.lineTo(bx,by)
    c.stroke()
  }
  rect(x,y,w,h,color) {
    const c=this.c
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  border(x,y,w,h,color,width=1) {
    const c=this.c
    c.strokeStyle=color
    c.lineWidth=width
    c.strokeRect(x,y,w,h)
  }
  linePath(points,color,width=1.5) {
    const c=this.c
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  poly(points,color,stroke=null,width=1) {
    const c=this.c
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath()
    if(color) {c.fillStyle=color;c.fill()}
    if(stroke) {c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
  }
  arc(x,y,r,color,width=1.5,start=0,end=TAU) {
    const c=this.c
    c.lineWidth=width
    c.strokeStyle=color
    c.beginPath()
    c.arc(x,y,r,start,end)
    c.stroke()
  }
  dot(x,y,r,color) {
    const c=this.c
    c.fillStyle=color
    c.beginPath()
    c.arc(x,y,r,0,TAU)
    c.fill()
  }
  text(str,x,y,size=16,color=WHITE,align='left',stroke=0,weight=600,font=FONT,maxWidth=2048) {
    const c=this.c
    c.font=weight+' '+size+'px '+font
    c.textAlign=align
    c.textBaseline='middle'
    if(stroke) {
      c.lineJoin='round'
      c.strokeStyle=INK
      c.lineWidth=stroke
      c.strokeText(str,x,y,maxWidth)
    }
    c.fillStyle=color
    c.fillText(str,x,y,maxWidth)
  }
  pill(str,x,y,size=14,color=WHITE,bg=BG,min=0) {
    const c=this.c
    c.font='600 '+size+'px '+FONT
    const w=Math.max(min,c.measureText(str).width+size*.98)
    this.rect(x-w/2,y-size*.735,w,size*1.47,bg)
    this.text(str,x,y+1,size,color,'center')
    return w
  }
  panel(x,y,w,h,color=BG,edge=0) {
    this.poly([x+edge,y,x+w,y,x+w,y+h-edge,x+w-edge,y+h,x,y+h,x,y+edge],color)
  }
  fighter(x,y,s,color,angle=0) {
    const c=this.c
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(s,s)
    this.poly([0,-10,2,-4,2,-1,8,3,8,5,2,3,2,6,4,8,-4,8,-2,6,-2,3,-8,5,-8,3,-2,-1,-2,-4],color)
    c.restore()
  }
}
