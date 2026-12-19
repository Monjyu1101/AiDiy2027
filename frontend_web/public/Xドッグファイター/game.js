// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// 一度の出撃で4編隊と交戦する。HTML版は単独で起動できる。
import {loadEnvironment,soundBank} from './engine/render/assets.js'
import {Skyfield} from './engine/render/skyfield.js'
import {Director} from './engine/render/director.js'
import {Quality} from './engine/render/quality.js'
import {HUD} from './engine/ui/hud.js'
import {Battle,DT,normalizeInput} from './engine/sim/battle.js'
import {MISSIONS} from './engine/sim/missions.js'
import {demoInput} from './engine/sim/pilots.js'
import {Controls} from './engine/controls.js'
import {Sound} from './engine/audio.js'
import {pad,clamp,clock} from './engine/math.js'
import {installAPI} from './engine/api.js'

const el=id=>document.getElementById(id)
const scoreKey='Xドッグファイト.最高得点'
const query=new URLSearchParams(location.search)
const hud=new HUD(el('hud-canvas')),sound=new Sound()
const game={
  page:'title',ready:false,failed:false,paused:false,demo:false,showHud:true,
  cockpit:true,sim:null,best:0,frames:0,elapsed:0,age:0,after:0,acc:0,manualView:false
}
const controls=new Controls(action)
let director,view,quality,bank,last=0,next=0,toastTimer,cap=60
try { game.best=Math.max(0,parseInt(localStorage.getItem(scoreKey),10)||0) } catch {}
el('best').textContent=pad(game.best,6)

function toast(text) {
  const node=el('announcer')
  node.textContent=text
  node.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>node.classList.remove('on'),1400)
}
function toggleSound() {
  if(!game.ready)return
  try {
    if(sound.enabled)sound.disable()
    else sound.enable(bank)
    toast(!sound.enabled?'サウンド オフ':sound.mix.samples?'サウンド オン':'音源を読み込めないため簡易音で再生します')
  } catch(err) {
    sound.disable()
    console.warn(err)
    toast('音声を再生できません')
  }
  const btn=el('speaker')
  btn.setAttribute('aria-pressed',String(sound.enabled))
  const text=sound.enabled?'音をオフ':'音をオン'
  btn.setAttribute('aria-label',text)
  btn.title=text+' (M)'
}
function display(page) {
  game.page=page
  game.age=0
  document.body.dataset.screen=game.paused?'paused':page
  el('overlay').classList.toggle('show',page!=='play')
  el('pause-btn').hidden=page!=='play'||game.paused
  el('pause-panel').hidden=!game.paused
  el('result').hidden=page!=='result'
  document.activeElement?.blur()
  controls.reset()
  sound.pause(game.paused||document.hidden)
  last=next=0
}
function home() {
  game.demo=game.paused=false
  game.sim=null
  game.elapsed=game.after=0
  sound.resetFlight()
  hud.clear()
  el('overlay-text').textContent='敵の全4編隊、計18機を撃墜せよ。'
  el('launch-label').textContent='出撃する'
  display('title')
}
function onEvent(e,sim) {
  director.effects.event(e,sim)
  hud.event(e,sim)
  sound.event(e,sim)
  if((e.type==='kill'||e.type==='finish')&&game.ranked&&sim.score>game.best) {
    game.best=sim.score
    el('best').textContent=pad(game.best,6)
    try {localStorage.setItem(scoreKey,String(game.best))} catch {}
  }
}
function engage(stage=0,previous=null) {
  sound.resetFlight()
  const config={stage,seed:90071+stage*107,
    hp:previous?Math.min(100,previous.hp+25):100,
    baseScore:previous?.score||0,baseKills:previous?.kills||0}
  game.acc=game.after=0
  game.sim=new Battle(view.assets.field,config,onEvent)
  hud.reset()
  director.reset(game.cockpit?1:0)
  if(previous)hud.announce(0,'第 '+(stage+1)+' 編隊　ミサイル補給完了')
}
function start(demo=false) {
  if(!game.ready) {game.queued=demo;return}
  game.elapsed=0
  game.demo=demo
  game.ranked=!demo
  game.paused=game.manualView=false
  game.showHud=true
  game.cockpit=!demo&&!controls.touch
  display('play')
  engage()
  sound.ui('go')
  draw(0)
}
function pause(value=!game.paused) {
  if(game.page!=='play'||game.paused===value)return
  game.paused=value
  el('paused-at').textContent=game.sim.mission.title+'　/　残り '+game.sim.remaining+' 機'
  display('play')
}
function result(r) {
  el('outcome').textContent=r.won?'全編隊撃墜':r.reason==='ground'?'地表に衝突':'被撃墜'
  el('summary').textContent='SCORE　'+pad(r.score,6)
  el('overlay-text').textContent='撃墜 '+r.kills+' / 18 機　　飛行時間 '+clock(game.elapsed)
  el('launch-label').textContent='再出撃'
  display('result')
}
function action(code) {
  if(!game.ready)return false
  if(code==='KeyM')return toggleSound()
  if(code==='Enter') {
    if(game.paused)return pause(false)
    if(game.page!=='play'||game.demo)return start()
    return
  }
  if(code==='Escape'&&(game.demo||game.page==='result'))return home()
  if(game.page!=='play')return false
  if(code==='KeyP'||code==='Escape')return pause()
  if(game.paused||game.sim.result)return false
  if(code==='KeyV') {
    game.manualView=true
    game.cockpit=!game.cockpit
    director.mode=game.cockpit?1:0
    toast(game.cockpit?'コックピット':'後方視点')
    return
  }
  if(code==='KeyH') {game.showHud=!game.showHud;return}
  if(code==='flight'&&game.demo) {
    game.demo=false
    hud.reset()
    hud.announce(game.sim.time,'操縦を引き継ぎました')
  }
  return true
}
function advance(dt) {
  if(game.paused||!game.sim||game.page!=='play')return
  const sim=game.sim
  game.acc+=dt
  while(game.acc>=DT-1e-9&&!sim.result) {
    sim.step(game.demo?normalizeInput(demoInput(sim)):controls.sample())
    game.elapsed+=DT
    game.acc-=DT
  }
  if(!sim.result)return
  game.after+=game.acc
  game.acc=0
  if(game.after<2.24)return
  const n=sim.config.stage+1
  if(sim.result.won&&n<MISSIONS.length)engage(n,sim.result)
  else if(game.demo)start(true)
  else result(sim.result)
}
function draw(dt) {
  const sim=game.sim
  if(!sim)return
  const t=sim.time+game.after
  if(game.demo&&!game.manualView&&!sim.result) {
    game.cockpit=t%20>7&&t%20<13
    director.mode=Number(game.cockpit)
  }
  const rear=controls.down('KeyB')&&!sim.result
  const options={time:t,rear,zoom:controls.down('KeyZ')}
  if(sim.result&&game.after>.25) {
    director.mode=2
    options.pitch=.31
    options.radius=sim.player.alive?24:80
    options.yaw=t*.24+.61
    options.level=.86
    if(game.page==='result') {
      options.finish=true
      options.yaw=1.96
      options.radius=sim.player.alive?25:66
      if(!sim.player.alive)options.focus=sim.enemies.find(e=>e.alive)
    }
  }
  director.show(sim,dt,options)
  hud.draw(sim,director,{time:t,demo:game.demo,pad:controls.touch,
    hide:!game.showHud||!!sim.result,rear,showFollow:!game.demo,hints:!controls.touch,
    compact:controls.touch||innerWidth<640||innerWidth<innerHeight*1.08,narrow:innerWidth<760})
  if(sim.result&&game.after>.34&&game.page==='play') {
    const label=sim.result.won?'編隊撃破   +'+sim.result.bonus:sim.result.reason==='ground'?'CRASH':'SHOT DOWN'
    hud.g.pill(label,hud.w*.5,hud.h*.34,28)
  }
  sound.fly(sim.result?null:sim,director.cockpit,view.camera)
  game.frames++
}
function tick(now) {
  requestAnimationFrame(tick)
  if(document.hidden||game.paused)return
  const dt=last?Math.min(.115,(now-last)*.001):0
  const rate=game.page==='play'?quality.cadence:15
  const period=1000/rate
  if(!last||cap!==rate||now-next>period*1.6)next=now
  if(last&&now<next-1.4)return
  cap=rate
  next=Math.max(next+period,now+period*.42)
  last=now
  game.age+=dt
  if(game.page!=='play'){
    if(game.page==='title'&&game.age>12&&query.get('demo')!=='0'&&!document.activeElement?.matches('button'))start(true)
    return
  }
  quality.sample(dt,rate,true)
  advance(dt)
  draw(dt)
}
function resize() {
  if(!view)return
  quality.probe()
  quality.set(0)
  hud.resize(Math.max(1,innerWidth),Math.max(1,innerHeight))
  if(game.sim)draw(0)
}
function bind(id,callback) {
  el(id).addEventListener('click',ev=>{
    ev.currentTarget.blur()
    game.age=0
    callback()
  })
}
bind('start-btn',()=>start())
bind('demo-btn',()=>start(true))
bind('speaker',toggleSound)
bind('pause-btn',()=>pause(true))
bind('resume-btn',()=>pause(false))
bind('home-btn',home)
window.addEventListener('blur',()=>controls.reset())
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{
  controls.reset()
  last=next=0
  if(document.hidden&&!game.demo)pause(true)
  sound.pause(document.hidden||game.paused)
})
window.addEventListener('pagehide',()=>sound.pause(true))
window.addEventListener('pageshow',()=>sound.pause(game.paused||document.hidden))

installAPI({game,controls,sound,start,pause,action,advance,draw,director:()=>director})
async function init() {
  const load=el('loader')
  const [assets,effects]=await Promise.all([loadEnvironment(value=>{
    const percent=Math.round(value*92)
    load.firstElementChild.style.width=percent+'%'
    load.setAttribute('aria-valuenow',String(percent))
  }),soundBank().catch(err=>{console.warn(err);return null})])
  bank=effects
  view=new Skyfield(el('game'),assets,{msaa:!controls.touch})
  director=new Director(view)
  quality=new Quality(view)
  resize()
  // Warm the shaders once behind the title, including the cockpit.
  const preview=new Battle(assets.field)
  director.reset(0)
  director.show(preview,0)
  director.reset(1)
  director.show(preview,0)
  load.hidden=true
  game.ready=true
  for(const id of ['speaker','start-btn','demo-btn'])el(id).disabled=false
  home()
  if(game.queued!=null||query.get('demo')==='1')start(game.queued??true)
  requestAnimationFrame(tick)
}
init().catch(err=>{
  game.failed=true
  console.error(err)
  window.flightError('WebGL 2 と同梱の素材を確認してください。 '+err.message)
})
