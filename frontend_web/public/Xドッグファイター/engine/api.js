// Preserve the original XDogfight integration points used by embedded hosts.
import {Battle,DT,normalizeInput} from './sim/battle.js'
import {MISSILES,lock} from './sim/weapons.js'
import {bearing} from './sim/flight.js'
import {commands} from './controls.js'
import {DEG} from './math.js'

const round=Math.round
const fixed=n=>Number(n.toFixed(2))
export function installAPI({game:g,controls,sound,start,action,advance,draw,director}) {
  const state=()=>{
    const s=g.sim,p=s?.player,d=director()
    return {
      実行中:g.ready&&!document.hidden,進行中:g.page==='play',一時停止:g.paused,デモ中:g.demo,初期化失敗:g.failed,
      面番号:s?.config.stage||0,面名:'MISSION '+((s?.config.stage||0)+1),
      得点:s?.score||0,最高得点:g.best,経過:fixed(g.elapsed),
      視点:g.cockpit?'cockpit':'chase',HUD表示:g.showHud,サウンド:sound.enabled,
      音声状態:sound.ctx?.state||'off',音源数:Object.keys(sound.mix?.samples||{}).length,
      自機:p?{
        pos:p.pos.toArray().map(round),速度:round(p.speed),速度kmh:round(p.speed*3.6),マッハ:fixed(p.speed/340),
        高度:round(p.pos.y),対地高度:round(p.agl),垂直速度:round(p.velocity.y),
        ピッチ:round(p.pitch*DEG),ロール:round(p.bank*DEG),方位:round(bearing(p)),G:fixed(p.g),
        無操作姿勢時間:fixed(p.afk),耐久:round(p.hp),機銃熱:round(100*p.heat),
        ミサイル残:p.ammo,生存:p.alive,フレア待ち:fixed(p.flareWait)
      }:{耐久:100,ミサイル残:MISSILES,生存:true},
      補給ゲート:s?s.supplyGates.map(b=>({
        番号:b.id,pos:b.pos.toArray().map(round),半径:b.r,距離:round(p.pos.distanceTo(b.pos)),
        再使用まで:fixed(Math.max(0,b.readyAt-s.time))
      })):[],
      直近の補給:s?.lastSupply?{...s.lastSupply}:null,
      敵:s?s.enemies.filter(e=>e.alive).map(e=>({距離:round(e.range),体力:round(e.hp)})):[],
      敵残数:s?.remaining||0,弾数:s?.bullets.length||0,ミサイル数:s?.missiles.length||0,
      ロック:{対象あり:!!s?.target?.alive,進捗:fixed(s?.lockTime||0),完了:!!s?.locked},被ロック:!!s?.threat,
      描画:d?.view.stats(),画面:g.page,フレーム:g.frames
    }
  }
  // Run probes in an isolated battle so diagnostic shots cannot raise the record.
  function probe(range) {
    if(!g.sim)return null
    const sim=new Battle(g.sim.terrain)
    const target=sim.enemies[0],p=sim.player
    target.pos.copy(p.pos).addScaledVector(p.forward,range)
    target.last.copy(target.pos)
    target.velocity.copy(p.velocity)
    sim.enemies=[target]
    sim.remaining=1
    return sim
  }
  window.XDogfight={
    getState:state,
    start:()=>start(false),demo:()=>start(true),
    視点切替:()=>{action('KeyV');return state().視点},
    視点遷移取得:()=>fixed(g.cockpit?(director()?.eye??1):1-(director()?.eye??0)),
    設定入力:(name,value)=>{
      const code=commands[name]
      if(code)value?controls.press(code):controls.release(code)
    },
    step:(seconds=1)=>{
      if(g.page!=='play'||g.paused)return state()
      const duration=Math.max(0,Math.min(300,Number(seconds)||0))
      const ticks=Math.round(duration/DT)
      for(let i=0;i<ticks&&g.page==='play';i++)advance(DT)
      if(g.sim)draw(Math.min(duration,1))
      return state()
    },
    probeLock:()=>{
      const sim=probe(900)
      if(!sim)return {ok:false,理由:'敵がいない'}
      for(let i=0;i<180;i++)lock(sim,false,DT)
      return {ok:sim.locked,進捗:fixed(sim.lockTime),完了:sim.locked}
    },
    probeGun:()=>{
      const sim=probe(550)
      if(!sim)return {ok:false,理由:'敵がいない'}
      const e=sim.enemies[0],hp=e.hp,input=normalizeInput({gun:true})
      for(let i=0;i<70&&!sim.result;i++)sim.step(input)
      return {前体力:hp,後体力:e.hp,命中:e.hp<hp}
    }
  }
}
