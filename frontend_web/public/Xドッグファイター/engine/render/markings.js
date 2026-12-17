import * as T from '../three.js'
import {randomSource} from '../math.js'

function atlas(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d'))
  const tex=new T.CanvasTexture(canvas)
  tex.flipY=false
  tex.anisotropy=4
  return tex
}

const emblem=(ctx,x,y,w,color)=>{
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w/120,w/120)
  ctx.fillStyle=color
  for(const a of [-1,1]) {
    ctx.save()
    ctx.scale(a,1)
    ctx.beginPath()
    ctx.moveTo(0,-46)
    ctx.lineTo(59,20)
    ctx.lineTo(20,4)
    ctx.lineTo(0,40)
    ctx.lineTo(0,12)
    ctx.lineTo(14,-7)
    ctx.lineTo(0,-26)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()
}

export function markings(enemy=false) {
  const rng=randomSource(201613)
  const panel=atlas(1536,2048,c=>{
    c.scale(96,96)
    c.translate(8,11)
    c.lineCap='round'
    const path=(points,color,width)=>{
      c.beginPath()
      for (const [x,y] of points) c.lineTo(x,y)
      c.lineWidth=width
      c.strokeStyle=color
      c.stroke()
    }
    function joint(points,s=.016) {
      path(points,'#0a152b88',s)
      path(points.map(([x,y])=>[x+.012,y+.016]),'#e6edff42',.008)
      c.setLineDash([.009,.053])
      path(points.map(([x,y])=>[x-.028,y-.027]),'#0a0d15a0',.011)
      c.setLineDash([])
    }
    for (const sign of [-1,1]) {
      c.save()
      c.scale(sign,1)
      for (let i=0;i<15;i++) {
        const z=-7.18+i*.915+rng()*.35
        const x=.4+rng()*.24
        joint([[0,z],[x,z],[x+.105,z+.108],[1.62,z+.108],[1.97,z-.013]])
        c.fillStyle=i%2?'#17273915':'#ffffff0c'
        c.fillRect(0,z,x,.62)
      }
      joint([[.55,-7.5],[.55,-6.41],[.88,-5.85],[.88,-1.4],[.72,-1.02],[.72,1.68],[.51,1.95],[.51,5.28]])
      joint([[1.04,-4.32],[1.33,-2.45],[1.33,1.52],[1.24,1.65],[1.24,5.88]])
      joint([[1.73,-3],[1.76,2.43],[1.59,2.68],[1.55,4.28]])
      for(let k=0;k<8;k++) {
        for(const x of [.23,.98,1.51]) {
          const z=k*.98-1.87+rng()*.22
          c.strokeStyle='#19222e80'
          c.lineWidth=.013
          c.beginPath()
          c.roundRect(x-.107,z,.23,.31,.025)
          c.stroke()
          c.fillStyle='#e5ecff32'
          c.fill()
          c.fillStyle='#171b2580'
          c.fillRect(x-.067,z+.083,.103,.016)
        }
      }
      // Intake inspection labels, cooling vents and identification marks.
      for(let i=0;i<8;i++) {
        path([[1.38,-2.12+i*.076],[1.81,-1.97+i*.076]],'#0e1827c9',.046)
        path([[.12,3.33+i*.107],[.306,3.44+i*.107]],'#081629c9',.062)
      }
      for(const [x,z] of [[.72,-5.36],[1.57,-2.65],[1.11,.81],[.26,2.93]]) {
        path([[x-.06,z],[x+.06,z],[x,z+.103],[x-.06,z]],'#ef9b3d',.026)
      }
      joint([[2.12,-2.16],[2.6,-.74],[6.87,2.54]])
      joint([[2.17,2.95],[4.23,3.133],[6.98,3.13]],.028)
      joint([[2.1,.37],[6.91,2.93]])
      for(const x of [2.43,3.48,4.41,5.32,6.28]) {
        const z=(x-2.65)*.829-1.08
        joint([[x,z],[x,z+.42],[x-.098,z+.57],[x-.098,3.08],[x,3.31],[x,3.95]])
        c.fillStyle='#060c151a'
        c.fillRect(x-.08,z+.62,.22,.11)
      }
      joint([[1.92,4.31],[4.81,7.42]])
      joint([[1.93,7.34],[4.91,7.89]],.021)
      joint([[3.77,6.26],[3.57,7.08],[3.55,8.57]])
      path([[3.99,6.03],[3.78,8.47]],enemy?'#fc453a':'#f54a23',.197)
      path([[4.21,6.21],[4.01,8.47]],'#12294c',.102)
      path([[2.18,3.65],[3.96,3.56]],'#fffcd188',.058)
      c.fillStyle='#141f3499'
      c.font='bold .105px Arial'
      c.fillText('NO STEP',3.021,3.402)
      c.fillText('NO STEP',5.36,3.34)
      c.restore()
    }
    c.save()
    c.textAlign='center'
    c.font='900 1.12px Bahnschrift, Arial'
    c.lineWidth=.042
    c.strokeStyle='#f4faffee'
    c.fillStyle='#091f3ffb'
    c.strokeText(enemy?'31':'63',3.74,2.937,1.48)
    c.fillText(enemy?'31':'63',3.74,2.937,1.48)
    if(!enemy) {
      c.font='italic 900 .826px Arial'
      c.strokeText('Astra',-3.83,2.883,2.17)
      c.fillText('Astra',-3.83,2.883,2.17)
      c.fillStyle='#fff8eb'
      c.font='italic bold .594px Arial'
      c.fillText('Astra',0,-.026,1.34)
      path([[-.56,.084],[.48,.084]],'#ff7a33',.054)
    } else emblem(c,-3.66,2.5,1.05,'#0c2550bf')
    c.restore()
    emblem(c,0,2.18,.62,'#eff5ffbf')
    // Fine paint wear is baked once rather than sampled as noise each frame.
    for(let i=0;i<9300;i++) {
      c.fillStyle=rng()<.46?'#ffffff18':'#14182015'
      c.fillRect(rng()*15-7.5,rng()*18-9,.011+rng()*.026,.009+rng()*.061)
    }
  })
  // Upper part of this sheet is for the two rudders. The lower strip
  // supplies separate, unmirrored stencils for the nose and intake sides.
  const fin=atlas(1024,1024,c=>{
    c.fillStyle='#f3faff'
    c.font='900 405px Bahnschrift, Arial'
    c.fillText(enemy?'31':'63',88,373,533)
    c.font=enemy?'bold 115px Arial':'italic 900 196px Arial'
    c.fillText(enemy?'KESTREL':'Astra',99,578,613)
    emblem(c,737,276,266,'#f3faff')
    c.fillStyle=enemy?'#f8986a':'#ff782c'
    c.fillRect(92,397,793,20)
    if(!enemy) {
      c.fillStyle='#ffffff'
      c.font='italic 900 298px Arial'
      c.fillText('Astra',22,948,660)
      c.fillRect(38,971,602,14)
      c.font='bold 316px Bahnschrift, Arial'
      c.fillText('63',710,966,293)
    }
  })
  return {panel,fin}
}
