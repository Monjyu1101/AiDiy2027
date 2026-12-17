import {clamp,LENGTH,trackMap,sectionAt,nextTurn,road} from './track.js'
import {timeText} from './race.js'

const $=name=>document.getElementById(name)
const text=(id,value)=>{
  const node=$(id),s=String(value)
  if(node.textContent!==s)node.textContent=s
}
const pts=trackMap(9)
function dimensions(key){
  const a=pts.map(v=>v[key])
  return [Math.min(...a),Math.max(...a)]
}
const [x0,x1]=dimensions('x'),[z0,z1]=dimensions('z')
const scale=252/(x1-x0)
const point=p=>[14+(p.x-x0)*scale,14+(p.z-z0)*scale]
const map=$('courseMap')
map.setAttribute('viewBox','0 0 280 '+Math.round(28+(z1-z0)*scale))
const path=pts.map(p=>point(p).map(x=>x.toFixed(2)).join(' ')).join('L')
map.innerHTML='<path d="M'+path+'Z" stroke="#042034" stroke-width="9"/>'+
  '<path d="M'+path+'Z" stroke="#f4fbff" stroke-width="4"/>'+
  '<path id="covered" d="M'+path+'Z" stroke="#67ffcc" stroke-width="4.5" pathLength="1" stroke-dasharray="1"/>'
const ns='http://www.w3.org/2000/svg'
const markers=[]
for(let i=7;i>=0;i--){
  const dot=document.createElementNS(ns,'circle')
  dot.setAttribute('r',i?4.65:8.8)
  dot.setAttribute('fill',i?'#ffb663':'#67ffcc')
  dot.setAttribute('stroke',i?'#05182a':'#001720')
  dot.setAttribute('stroke-width',i?1.8:3.7)
  map.append(dot);markers[i]=dot
}
const segments=Array.from({length:22},()=>{
  const el=document.createElement('i')
  $('rpm').append(el)
  return el
})
let lastRPM=-1,lastMap=-1

export function information(race,view,back){
  const b=race.me
  text('position',race.rank)
  text('clock',timeText(race.displayTime))
  text('section',sectionAt(b.s).name)
  if(race.elapsed<lastMap||race.elapsed-lastMap>1/24||!race.elapsed){
    lastMap=race.elapsed
    $('covered').setAttribute('stroke-dashoffset',1-clamp(b.s/LENGTH,0,1))
    for(const rider of race.all){
      const dot=markers[rider.id]
      const [x,y]=point(road(rider.finished?0:rider.s))
      dot.setAttribute('cx',x.toFixed(1));dot.setAttribute('cy',y.toFixed(1))
    }
  }
  $('meter').hidden=view===1&&!back
  $('hud').classList.toggle('cockpit',$('meter').hidden)
  if(!$('meter').hidden){
    text('gear',b.gear)
    text('speed',Math.round(b.v*3.6))
    const n=Math.floor(b.rpm*segments.length/14500)
    if(n!==lastRPM){
      segments.forEach((e,i)=>e.classList.toggle('lit',i<n))
      lastRPM=n
    }
    $('braking').style.transform='scaleX('+b.brake+')'
    $('throttle').style.transform='scaleX('+b.gas+')'
  }
  const turn=nextTurn(b.s)
  const distance=turn?turn.s-b.s:Infinity
  const tip=$('corner')
  tip.hidden=!(distance>20&&distance<170)||back
  if(!tip.hidden){
    const dir=road(turn.s).k
    text('corner',(dir>0?'↱  ':'↰  ')+turn.name+'　'+Math.round(distance/5)*5+' m')
  }
}
export function lights(seconds){
  const count=clamp(Math.ceil(seconds),0,3)
  const board=$('countdown')
  board.hidden=seconds<-.76
  if(board.hidden)return
  text('number',count||'GO!')
  board.classList.toggle('go',count===0)
  for(const [i,light] of [...$('lights').children].entries()){
    light.classList.toggle('lit',!count||i<4-count)
  }
}
export function standings(race,save=true){
  const b=race.me
  text('finishHeading',race.rank===1?'WINNER':'FINISH')
  text('finalRank',race.rank)
  text('totalTime',timeText(b.finished))
  text('maxKmh',Math.round(race.topSpeed*3.6)+' km/h')
  const key='x-suzuka-rider.one-lap.v1'
  let best=0
  if(save){
    try{
      const stored=Number(localStorage.getItem(key))
      if(Number.isFinite(stored)&&stored>0)best=stored
      if(!best||b.finished<best)localStorage.setItem(key,String(b.finished))
    }catch{/* Restricted storage still allows a complete race. */}
  }
  $('newBest').hidden=!best||b.finished>=best
  text('recordTime',timeText(best?Math.min(best,b.finished):b.finished))
}
