import {clamp,LENGTH,trackMap,sectionAt,nextTurn,road,toCrest} from './sim/track.js'
import {timeText} from './sim/race.js'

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
  '<path id="covered" d="M'+path+'Z" stroke="#ffc531" stroke-width="4.5" pathLength="1" stroke-dasharray="1"/>'
const ns='http://www.w3.org/2000/svg'
const markers=[]
for(let i=7;i>=0;i--){
  const dot=document.createElementNS(ns,'circle')
  dot.setAttribute('r',i?4.65:8.8)
  dot.setAttribute('fill',i?'#c2edff':'#ffc531')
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
    for(const car of race.all){
      const dot=markers[car.id]
      const [x,y]=point(road(car.finished?0:car.s))
      dot.setAttribute('cx',x.toFixed(1));dot.setAttribute('cy',y.toFixed(1))
    }
  }
  $('meter').hidden=view===1&&!back
  $('hud').classList.toggle('cockpit',$('meter').hidden)
  if(!$('meter').hidden){
    text('gear',b.gear)
    text('speed',Math.round(b.v*3.6))
    const n=Math.floor((b.displayRpm??b.rpm)*segments.length/8200)
    if(n!==lastRPM){
      segments.forEach((e,i)=>e.classList.toggle('lit',i<n))
      lastRPM=n
    }
    $('braking').style.transform='scaleX('+b.brake+')'
    $('throttle').style.transform='scaleX('+b.gas+')'
  }
  const turn=nextTurn(b.s),distance=turn?turn.s-b.s:Infinity
  const crest=toCrest(b.s),tip=$('corner'),flight=$('flight')
  const jumping=crest>=8&&crest<146&&crest<distance
  const turnSoon=distance>20&&distance<166
  tip.hidden=back||race.elapsed<.78||!(jumping||turnSoon)
  if(!tip.hidden){
    const title=jumping?'JUMP':(road(turn.s).k>0?'↱  ':'↰  ')+turn.name
    text('corner',title+'　'+Math.round((jumping?crest:distance)/5)*5+' m')
  }
  const inAir=b.flight>.14
  flight.hidden=back||!inAir&&b.jumpAge>=1.7
  if(!flight.hidden){
    text('flight',(inAir?'AIR　':'JUMP　')+(inAir?b.s-b.takeoff:b.jump).toFixed(1)+' m')
  }
}
export function lights(seconds){
  const count=clamp(Math.ceil(seconds-1e-9),0,3)
  const board=$('countdown')
  board.hidden=seconds<-.76
  if(board.hidden)return
  text('number',count||'GO!')
  board.classList.toggle('go',count===0)
  for(const [i,light] of [...$('lights').children].entries()){
    light.classList.toggle('lit',!count||i<4-count)
  }
}
// This is the only persistent value. An in-memory best still works when
// storage is unavailable for a local file.
const key='x-suzuka-rally.one-lap.v1'
export function loadBest(){
  try{
    const value=Number(localStorage.getItem(key))
    if(Number.isFinite(value)&&value>0)return value
  }catch{}
  return 0
}
export function standings(race,best,save=true){
  const time=race.me.finished
  const record=!best||time<best
  if(record){
    best=time
    if(save)try{localStorage.setItem(key,String(best))}catch{}
  }
  text('finishHeading',race.rank===1?'WINNER':'FINISH')
  text('finalRank',race.rank)
  text('totalTime',timeText(time))
  text('maxKmh',Math.round(race.topSpeed*3.6)+' km/h')
  $('newBest').hidden=!record
  text('recordTime',timeText(best))
  return best
}
