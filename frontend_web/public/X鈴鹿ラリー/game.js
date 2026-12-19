import {createWorld} from './src/render/world.js'
import {loadArt} from './src/render/assets.js'
import {Race,STEP,timeText} from './src/sim/race.js'
import {Sound,engineDemand} from './src/audio/sound.js'
import {drive} from './src/sim/pilot.js'
import {sectionAt,LENGTH,clamp} from './src/sim/track.js'
import {information,lights,standings,loadBest} from './src/panel.js'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const test=params.get('test')==='1'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const speaker=$('speaker')
const names=['チェイス','車内','ワイド']
const activeKeys=new Set(),fingers=new Map()
let world,race=new Race(),state='loading',view=0,hud=true,audio=null
let elapsed=0,menuAge=0,previousTime=0,bank=0,countdown=0,previousCount=0
let noticeTime=0,autoView=false,failed=false,back=false,frameId=0
let best=test?0:loadBest(),dirty=true,lastMenu=0
const driving=()=>state==='playing'||state==='demo'
const foreground=()=>test||!document.hidden&&document.hasFocus()
const touch=()=>document.body.classList.add('touch')
if(matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0)touch()

function speakerState(){
  speaker.setAttribute('aria-pressed',String(!!audio))
  speaker.title=audio?'音をオフにする (M)':'音をオンにする (M)'
  $('audioLabel').textContent=audio?'ON':'OFF'
}
function silence(immediate=false){
  const old=audio
  audio=null
  speakerState()
  const ctx=old?.ctx
  if(!ctx||ctx.state==='closed')return
  old.menu(false)
  const close=()=>ctx.close().catch(()=>{})
  if(immediate||ctx.state!=='running'||!old.out){close();return}
  old.out.gain.cancelAndHoldAtTime(ctx.currentTime)
  old.out.gain.linearRampToValueAtTime(0,ctx.currentTime+.012)
  setTimeout(close,36)
}
// Audio starts only from a user gesture. Never restore an enabled speaker
// from a saved time or start a context when the automatic demo begins.
async function toggleSound(){
  if(speaker.disabled||failed)return
  menuAge=0
  if(audio){silence();return}
  const channel=audio=new Sound()
  speakerState()
  try{
    const ready=channel.init()
    channel.click()
    await ready
    if(channel!==audio)return
    channel.menu(state==='title'&&foreground())
    refresh()
  }catch{
    if(channel===audio){
      silence(true)
      notify('このブラウザーでは音を再生できません',3)
    }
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
  $('view').hidden=$('pauseBtn').hidden=!driving()
  $('pauseBtn').title=value==='demo'?'デモを終了 (Esc)':'一時停止 (P)'
  $('pauseBtn').setAttribute('aria-label',value==='demo'?'デモを終了':'一時停止')
  $('pad').hidden=value!=='playing'
  $('hud').hidden=!driving()||!hud
  $('countdown').hidden=$('message').hidden=$('recover').hidden=true
  noticeTime=menuAge=previousTime=0
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
  audio?.menu(value==='title'&&foreground())
  refresh()
}
function notify(label,duration=1.2){
  $('message').textContent=label
  $('message').hidden=false
  noticeTime=duration
}
function home(){
  audio?.mute()
  clearInput()
  if(race.elapsed>0)race=new Race()
  view=0;world.setView(view)
  bank=countdown=0
  screen('title')
}
function start(demo=false){
  if(failed||!world)return
  audio?.mute()
  clearInput()
  race=new Race(demo||test?416:Math.floor(Math.random()*1000000))
  hud=true
  view=0;world.setView(view)
  countdown=demo?1:3
  bank=0;autoView=demo&&!reduced.matches;previousCount=4
  screen(demo?'demo':'playing')
}
function pause(){
  if(state==='demo'){home();return}
  if(state==='pause'){
    screen('playing')
    if(audio?.ctx)audio.ctx.resume().catch(()=>{})
    return
  }
  if(state!=='playing')return
  clearInput(true)
  audio?.mute()
  $('where').textContent=race.rank+' 位　'+sectionAt(race.me.s).name+'　'+timeText(race.displayTime)
  screen('pause')
}
function finish(){
  audio?.mute()
  if(state==='demo'){home();return}
  clearInput()
  best=standings(race,best,!test)
  screen('result')
  audio?.finish()
}
function recover(){
  if(state!=='playing'||countdown>0)return
  audio?.mute()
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
function held(id,...keys){
  for(const v of fingers.values())if(v===id)return true
  return keys.some(k=>activeKeys.has(k))
}
function input(){
  return {gas:+held('gas','KeyW','ArrowUp'),brake:+held('brake','KeyS','ArrowDown','Space'),
    steer:+held('right','ArrowRight','KeyD')-held('left','ArrowLeft','KeyA'),
    handbrake:activeKeys.has('Space')}
}
function keyName(e){
  if(e.code&&e.code!=='Unidentified')return e.code
  const k=e.key
  if(k===' '||k==='Spacebar')return 'Space'
  if(k==='Esc')return 'Escape'
  if(k==='Shift')return 'ShiftLeft'
  return /^[a-z]$/i.test(k)?'Key'+k.toUpperCase():k
}
function bindControls(){
  function button(id,fn){
    $(id).addEventListener('click',e=>{e.currentTarget.blur();fn();refresh()})
  }
  button('speaker',toggleSound)
  for(const id of ['start','join','retry','redo'])button(id,()=>start())
  button('watch',()=>start(true))
  button('view',changeView)
  button('recover',recover)
  button('pauseBtn',pause)
  button('resume',pause)
  document.querySelectorAll('[data-home]').forEach(el=>el.addEventListener('click',home))
  const controls=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space','ShiftLeft','ShiftRight']
  const commands=['KeyP','Escape','KeyV','KeyH','KeyR','KeyM','Enter','NumpadEnter']
  addEventListener('keydown',event=>{
    menuAge=0
    const k=keyName(event)
    if(event.ctrlKey||event.altKey||event.metaKey||!controls.includes(k)&&!commands.includes(k))return
    if(['Enter','NumpadEnter','Space'].includes(k)&&event.target instanceof HTMLButtonElement)return
    event.preventDefault()
    if(failed||event.repeat)return
    refresh()
    if(k==='KeyM'){toggleSound();return}
    const enter=k==='Enter'||k==='NumpadEnter'
    if(k==='KeyV'){changeView();return}
    if(k==='KeyH'&&driving()){
      hud=!hud;$('hud').hidden=!hud
      $('message').hidden=true;noticeTime=0
      return
    }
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
  addEventListener('keyup',e=>{activeKeys.delete(keyName(e));refresh()})
  addEventListener('pointerdown',e=>{
    menuAge=0
    if(e.pointerType==='touch')touch()
  },{passive:true})
  addEventListener('pointermove',()=>{menuAge=0},{passive:true})
  for(const button of document.querySelectorAll('[data-control]')){
    const id=button.dataset.control
    button.addEventListener('pointerdown',event=>{
      if(state!=='playing'||event.button!==0)return
      event.preventDefault()
      button.setPointerCapture(event.pointerId)
      fingers.set(event.pointerId,id)
      button.classList.add('pressed')
    })
    function release(event){
      fingers.delete(event.pointerId)
      if(!held(id))button.classList.remove('pressed')
    }
    for(const event of ['pointerup','lostpointercapture','pointercancel'])button.addEventListener(event,release)
    button.addEventListener('contextmenu',e=>e.preventDefault())
  }
  function lost(){
    previousTime=menuAge=0
    clearInput()
    if(test)return
    if(state==='playing')pause()
    audio?.mute()
    audio?.menu(false)
    audio?.ctx?.suspend().catch(()=>{})
  }
  function focus(){
    if(!foreground())return
    previousTime=menuAge=0
    audio?.ctx?.resume().catch(()=>{})
    audio?.menu(state==='title')
    refresh()
  }
  addEventListener('blur',lost)
  addEventListener('focus',focus)
  document.addEventListener('visibilitychange',()=>document.hidden?lost():focus())
  addEventListener('pagehide',()=>{silence(true);lost()})
  addEventListener('resize',()=>{world.resize();refresh()})
  reduced.addEventListener('change',refresh)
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
    if(!test&&menuAge>18&&!audio&&!reduced.matches&&foreground()&&document.activeElement===document.body)start(true)
    return
  }
  if(!driving()||!foreground())return
  const demo=state==='demo',keys=demo?null:input()
  const before=countdown
  countdown-=dt
  if(Math.abs(countdown)<1e-9)countdown=0
  const n=Math.max(0,Math.ceil(countdown-1e-9))
  if(n<previousCount){previousCount=n;audio?.start(n)}
  const streak=race.streak
  bank+=Math.max(0,dt-Math.max(0,before))
  while(bank+1e-10>=STEP&&!race.done){
    race.step(demo?drive(race):keys)
    bank-=STEP
  }
  if(race.done){finish();return}
  if(demo&&autoView){
    view=[0,1,0,2][Math.floor(race.elapsed/9)%4]
    world.setView(view)
  }
  if(!demo&&race.streak>streak)audio?.pass(race.streak)
}
function render(dt){
  dirty=false
  if(failed||!world)return
  const playing=driving(),parked=!playing&&state!=='pause'
  back=state==='playing'&&held('back','ShiftLeft','ShiftRight')
  const b=race.me
  if(playing){
    const demand=engineDemand(b,elapsed,state==='playing'&&countdown>0?input().gas:0)
    b.displayRpm=demand.rpm
    if(audio&&foreground())audio.update(race.field,back?-1:view,elapsed,{drive:demand})
  }
  world.draw(race,elapsed,dt,parked,back,!parked&&hud,reduced.matches)
  if(!playing)return
  if(hud)information(race,view,back)
  lights(countdown)
  const onTouch=document.body.classList.contains('touch')
  $('recover').hidden=state==='demo'||!onTouch||!b.off
  if(hud&&state==='playing'&&noticeTime<=0&&countdown<-1.15){
    if(b.off&&!onTouch)notify('コース外　R で復帰',.35)
    else if(b.v<.7&&b.s<6)notify(onTouch?'アクセルを長押し':'↑ または W を押して加速',.26)
  }
}
function refresh(){
  if(dirty)return
  dirty=true
  if(test)queueMicrotask(()=>{if(dirty)render(0)})
}
function loop(now){
  if(failed)return
  if(!document.hidden){
    const dt=previousTime?clamp((now-previousTime)/1000,0,.12):0
    previousTime=now
    update(dt)
    const idle=state==='title'||state==='result'
    const animate=idle?!reduced.matches&&now-lastMenu>=1000/24:driving()
    if(dirty||animate&&foreground()){
      render(dt)
      if(idle)lastMenu=now
    }
  }
  frameId=requestAnimationFrame(loop)
}
function fail(message,error){
  failed=true
  cancelAnimationFrame(frameId)
  silence(true);speaker.disabled=true
  screen('loading')
  $('loading').classList.add('error')
  $('loadLabel').textContent=message
  if(error)console.error(error)
}
function getState(){
  const b=race.me
  return {state,view,hud,muted:!audio,rank:race.rank,elapsed:race.displayTime,countdown,ready:!failed&&!!world,
    lean:b.lean,roll:world?.roll??0,kmh:b.v*3.6,distance:b.s,offset:b.d,total:LENGTH,gear:b.gear,
    grid:race.all.length,laps:1,best,done:race.done,back,air:b.air,jumps:b.jumps,longestJump:b.recordJump,
    gas:b.gas,brake:b.brake,off:b.off,turn:b.turn,rpm:b.displayRpm??b.rpm,passes:race.passes,
    cars:race.all.map(o=>({id:o.id,s:o.s,offset:o.d,finish:o.finished})),
    voice:!audio?'off':audio.motor?.node?'worklet':audio.motor?.loops?'samples':'loading',
    music:!!audio?.music?.track?.source,audioState:audio?.ctx?.state||'off'}
}
async function loading(label){
  $('loadLabel').textContent=label
  // A small gap lets the browser paint between the heavier WebGL setup steps.
  await new Promise(resolve=>setTimeout(resolve,16))
}
async function init(){
  try{
    await loadArt()
    await loading('空と背景を準備しています')
    world=await createWorld($('game'),loading)
    $('game').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('3D描画が停止しました。ページを再読み込みしてください。')})
    bindControls()
    home()
    speakerState()
    speaker.disabled=false
    if(params.get('demo')==='1')start(true)
    render(0)
    const api=window.XSuzukaRally={getState,start:()=>start(),demo:()=>start(true)}
    if(test){
      api.step=seconds=>{
        let remaining=clamp(Number(seconds)||0,0,300)
        while(remaining>1e-9){
          const dt=Math.min(remaining,1/60)
          update(dt);remaining-=dt
        }
        render(1/60)
        return getState()
      }
    }else frameId=requestAnimationFrame(loop)
  }catch(error){
    fail('起動できませんでした。WebGL 2 に対応したブラウザーでページを開いてください。',error)
  }
}
init()
