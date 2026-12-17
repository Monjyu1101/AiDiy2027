import {createWorld} from './src/world.js'
import {loadArt} from './src/assets.js'
import {Race,STEP,timeText} from './src/race.js'
import {Sound} from './src/audio.js'
import {drive} from './src/pilot.js'
import {sectionAt,LENGTH,clamp} from './src/track.js'
import {information,lights,standings} from './src/panel.js'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const test=params.get('test')==='1'
const speaker=$('speaker')
const names=['チェイス','ライダー','ワイド']
const activeKeys=new Set(),fingers=new Map()
let world,race=new Race(),state='loading',view=0,hud=true,muted=true,audio=null
let elapsed=0,menuAge=0,previousTime=0,bank=0,countdown=0,previousCount=0
let noticeTime=0,autoView=true,failed=false,back=false,lastRank=8
let frameId=0
const driving=()=>state==='playing'||state==='demo'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const touch=()=>document.body.classList.add('touch')
if(matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0)touch()

function speakerState(enabled){
  muted=!enabled
  speaker.setAttribute('aria-pressed',String(enabled))
  speaker.title=enabled?'音をオフにする (M)':'音をオンにする (M)'
  $('audioLabel').textContent=enabled?'ON':'OFF'
}
function silence(){
  const old=audio
  audio=null
  speakerState(false)
  if(old?.ctx){
    if(old.out){
      old.out.gain.cancelScheduledValues(0)
      old.out.gain.value=0
    }
    old.ctx.close().catch(()=>{})
  }
}
// Opening the file, starting a race, idle demos and saved records cannot
// enable audio. Only the speaker button and its keyboard shortcut can.
async function toggleSound(){
  if(speaker.disabled)return
  menuAge=0
  if(!muted){silence();return}
  const channel=new Sound()
  audio=channel
  channel.volume(.32)
  speakerState(true)
  try{
    await channel.init()
    if(audio===channel)channel.click()
  }catch{
    if(audio===channel){silence();notify('この環境ではサウンドを再生できません',3)}
  }
}
function clearInput(keepKeys=false){
  if(!keepKeys)activeKeys.clear()
  fingers.clear()
  for(const el of document.querySelectorAll('[data-control]'))el.classList.remove('pressed')
  back=false
}
function screen(value){
  state=value
  document.body.dataset.screen=value
  for(const id of ['loading','title','result','pause','demo'])$(id).hidden=id!==value
  $('view').hidden=!driving()
  $('pauseBtn').hidden=!driving()
  $('pauseBtn').title=value==='demo'?'デモを終了 (Esc)':'一時停止 (P)'
  $('pauseBtn').setAttribute('aria-label',value==='demo'?'デモを終了':'一時停止')
  $('pad').hidden=value!=='playing'
  $('hud').hidden=!driving()||!hud
  $('countdown').hidden=true
  $('message').hidden=true
  $('recover').hidden=true
  noticeTime=0
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function notify(label,duration=1.2){
  $('message').textContent=label
  $('message').hidden=false
  noticeTime=duration
}
function home(){
  audio?.mute()
  menuAge=0
  clearInput()
  screen('title')
  view=0;world.setView(view)
  bank=0
}
function start(demo=false){
  if(failed||!world)return
  audio?.mute()
  clearInput()
  race=new Race(demo||test?416:Math.floor(Math.random()*1000000))
  hud=true
  view=0;world.setView(view)
  countdown=demo?1:3
  bank=0;autoView=true;previousCount=4;lastRank=race.rank
  screen(demo?'demo':'playing')
  render(0)
}
function pause(){
  if(state==='demo'){home();return}
  if(state==='pause'){
    screen('playing')
    previousTime=performance.now()
    if(audio?.ctx)audio.ctx.resume().catch(()=>{})
    return
  }
  if(state!=='playing')return
  // Keep held keys through manual pause. Keyup still releases them while paused.
  clearInput(true)
  audio?.mute()
  $('where').textContent=race.rank+' 位　'+sectionAt(race.me.s).name+'　'+timeText(race.displayTime)
  screen('pause')
}
function finish(){
  audio?.mute()
  if(state==='demo'){home();return}
  clearInput()
  standings(race,!test)
  screen('result')
  audio?.finish()
}
function recover(){
  if(state!=='playing'||countdown>0)return
  race.recover()
  $('recover').hidden=true
  notify('コースに復帰しました')
}
function changeView(){
  if(!driving())return
  autoView=false
  view=(view+1)%names.length
  world.setView(view)
  notify(names[view]+'視点')
}
function input(){
  const held=(control,...codes)=>[...fingers.values()].includes(control)||codes.some(c=>activeKeys.has(c))
  return {gas:Number(held('gas','KeyW','ArrowUp')),brake:Number(held('brake','KeyS','ArrowDown','Space')),
    steer:Number(held('right','ArrowRight','KeyD'))-Number(held('left','ArrowLeft','KeyA'))}
}
function bindControls(){
  function button(id,fn){
    $(id).addEventListener('click',e=>{e.currentTarget.blur();fn()})
  }
  button('speaker',toggleSound)
  button('start',()=>start())
  button('watch',()=>start(true))
  button('join',()=>start())
  button('view',changeView)
  button('recover',recover)
  button('pauseBtn',pause)
  button('resume',pause)
  button('retry',()=>start())
  button('redo',()=>start())
  document.querySelectorAll('[data-home]').forEach(el=>el.addEventListener('click',home))
  const controls=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space','ShiftLeft','ShiftRight']
  const commands=['KeyP','Escape','KeyV','KeyH','KeyR','KeyM','Enter','NumpadEnter']
  addEventListener('keydown',event=>{
    menuAge=0
    const k=event.code
    if(event.ctrlKey||event.altKey||event.metaKey||(!controls.includes(k)&&!commands.includes(k)))return
    if(['Enter','NumpadEnter','Space'].includes(k)&&event.target instanceof HTMLButtonElement&&!event.target.hasAttribute('data-control'))return
    event.preventDefault()
    if(failed)return
    if(event.repeat){
      if(state==='playing'&&controls.includes(k)&&k!=='Space')activeKeys.add(k)
      return
    }
    if(k==='KeyM'){toggleSound();return}
    const enter=k==='Enter'||k==='NumpadEnter'
    if(k==='KeyV'){changeView();return}
    if(k==='KeyH'&&driving()){hud=!hud;$('hud').hidden=!hud;return}
    if(k==='KeyP'||k==='Escape'){
      if(k==='Escape'&&state==='result')home()
      else pause()
      return
    }
    if(enter&&state==='pause'){pause();return}
    if(['title','demo','result'].includes(state)&&(enter||k==='Space'||k==='KeyW'||k==='ArrowUp')){
      start()
      if(enter||k==='Space')return
    }
    if(state==='playing'){
      if(k==='KeyR')recover()
      else if(controls.includes(k))activeKeys.add(k)
    }
  })
  addEventListener('keyup',e=>activeKeys.delete(e.code))
  addEventListener('pointerdown',e=>{
    menuAge=0
    if(e.pointerType==='touch')touch()
  },{passive:true})
  addEventListener('pointermove',()=>{menuAge=0},{passive:true})
  for(const button of document.querySelectorAll('[data-control]')){
    const id=button.dataset.control
    button.addEventListener('pointerdown',event=>{
      if(state!=='playing')return
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      fingers.set(event.pointerId,id)
      button.classList.add('pressed')
    })
    function release(event){
      fingers.delete(event.pointerId)
      if(![...fingers.values()].includes(id))button.classList.remove('pressed')
    }
    for(const event of ['pointerup','lostpointercapture','pointercancel'])button.addEventListener(event,release)
    button.addEventListener('contextmenu',e=>e.preventDefault())
  }
  addEventListener('blur',()=>{
    clearInput()
    if(state==='playing')pause()
  })
  addEventListener('visibilitychange',()=>{
    previousTime=0;menuAge=0
    if(document.hidden){
      clearInput()
      if(state==='playing')pause()
      audio?.mute()
      audio?.ctx?.suspend().catch(()=>{})
    }else if(audio?.ctx)audio.ctx.resume().catch(()=>{})
  })
  addEventListener('pagehide',()=>{silence();clearInput();if(state==='playing')pause()})
  addEventListener('resize',()=>{if(state==='pause')world.draw(race,elapsed,0,false,false,hud)})
}
function update(dt){
  if(noticeTime>0){
    noticeTime-=dt
    if(noticeTime<=0)$('message').hidden=true
  }
  if(state==='pause')return
  elapsed+=dt
  if(state==='title'){
    menuAge+=dt
    if(menuAge>18&&!reduced.matches&&document.activeElement===document.body)start(true)
  }
  if(!driving())return
  const demo=state==='demo',keys=demo?null:input()
  const before=countdown
  countdown-=dt
  const n=Math.max(0,Math.ceil(countdown))
  if(n<previousCount){previousCount=n;audio?.start(n)}
  back=!demo&&(activeKeys.has('ShiftLeft')||activeKeys.has('ShiftRight'))
  bank+=Math.max(0,dt-Math.max(0,before))
  while(bank+1e-10>=STEP&&!race.done){
    race.step(demo?drive(race):keys)
    bank-=STEP
  }
  if(race.done){finish();return}
  if(demo&&autoView){
    const cam=[0,1,0,2][Math.floor(race.elapsed/9)%4]
    if(cam!==view){view=cam;world.setView(view)}
  }
  if(!demo&&race.rank<lastRank&&race.elapsed>2)audio?.pass(1)
  lastRank=race.rank
  audio?.update(race,view,elapsed,!demo&&countdown>0?keys.gas:0)
  const onTouch=document.body.classList.contains('touch')
  $('recover').hidden=demo||!onTouch||!race.me.off||noticeTime>0
  if(!demo&&noticeTime<=0&&countdown<-1.15){
    if(race.me.off&&!onTouch)notify('コース外　R で復帰',.35)
    else if(race.me.v<.7&&race.me.s<6)notify(onTouch?'アクセルを長押し':'↑ または W を押して加速',.26)
  }
}
function render(dt){
  if(state==='pause'||failed)return
  const playing=driving()
  world.draw(race,elapsed,dt,!playing,back,playing&&hud)
  if(!playing)return
  if(hud)information(race,view,back)
  lights(countdown)
}
function loop(now){
  if(failed)return
  if(!document.hidden){
    const dt=previousTime?clamp((now-previousTime)/1000,0,.12):0
    previousTime=now
    update(dt);render(dt)
  }
  frameId=requestAnimationFrame(loop)
}
function fail(message,error){
  failed=true
  cancelAnimationFrame(frameId)
  silence();speaker.disabled=true
  screen('loading')
  $('loading').classList.add('error')
  $('loadLabel').textContent=message
  if(error)console.error(error)
}
function getState(){
  const b=race.me
  return {state,view,hud,muted,rank:race.rank,elapsed:race.displayTime,countdown,ready:!failed&&!!world,
    lean:b.lean,roll:world?.roll??0,kmh:b.v*3.6,distance:b.s,offset:b.d,total:LENGTH,gear:b.gear,
    riders:race.all.map(o=>({id:o.id,s:o.s,offset:o.d,finish:o.finished})),
    voice:muted?'off':audio?.motor?.node?'worklet':audio?.motor?.loops?'samples':'loading'}
}
async function init(){
  try{
    await loadArt()
    world=createWorld($('game'))
    $('game').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('3D描画が停止しました。ページを再読み込みしてください。')})
    bindControls()
    home()
    speakerState(false)
    speaker.disabled=false
    if(params.get('demo')==='1')start(true)
    render(0)
    window.XSuzukaRider={getState,start:()=>start(false),demo:()=>start(true)}
    if(test){
      // Deterministic, render-on-demand checks never write personal records.
      window.XSuzukaRider.step=seconds=>{
        let remaining=clamp(Number(seconds)||0,0,300)
        while(remaining>1e-9){
          const dt=Math.min(remaining,1/60)
          update(dt);remaining-=dt
        }
        render(1/60)
        return getState()
      }
      addEventListener('resize',()=>render(0))
    }else frameId=requestAnimationFrame(loop)
  }catch(error){
    fail('起動できませんでした。WebGL 2 に対応したブラウザーでページを開いてください。',error)
  }
}
init()
