import test from 'node:test'
import assert from 'node:assert/strict'
import {HUD} from '../engine/ui/hud.js'
import {Sound} from '../engine/audio.js'
import {Battle,HZ,NEUTRAL} from '../engine/sim/battle.js'
import {MISSILES} from '../engine/sim/weapons.js'
import {RECHARGE,updateSupply} from '../engine/sim/supply.js'
import {Scene,Vector3} from '../engine/three.js'
import {SupplyGates} from '../engine/render/supply.js'

const flat={at:()=>0}
function pass(s,id=0,from=-5,to=5,entryHeight=0,exitHeight=entryHeight) {
  const g=s.supplyGates[id],p=s.player
  p.last.copy(g.pos).addScaledVector(g.dir,from)
  p.last.y+=entryHeight
  p.pos.copy(g.pos).addScaledVector(g.dir,to)
  p.pos.y+=exitHeight
  updateSupply(s)
}

test('first gate is reachable in level flight and restores expended weapons',()=>{
  for(let stage=0;stage<4;stage++) {
    const logs=[]
    const s=new Battle(flat,{stage,hp:59},e=>{if(e.type==='supply')logs.push(e)})
    const p=s.player
    assert.equal(s.supplyGates.length,4)
    for(let i=0;i<9*HZ;i++){
      s.step({...NEUTRAL,missile:i===140,gun:i>692&&i<794})
      if(s.lastSupply)break
    }
    assert.equal(logs.length,1)
    assert.equal(s.ticks,804)
    assert.equal(s.lastSupply.id,0)
    assert.equal(s.lastSupply.recovery,25)
    assert.equal(s.lastSupply.ammo,s.stats.fired)
    if(stage===0)assert.equal(s.stats.fired,1)
    assert.equal(p.hp,84-s.stats.damage)
    assert.equal(p.ammo,MISSILES)
    assert.equal(p.heat,0)
    assert.equal(s.lastSupply.cooled,true)
    assert.equal(p.jam,false)
  }
})

test('swept disc checks the crossing point, in either direction, ignoring near misses',()=>{
  const s=new Battle(flat,{hp:40})
  const g=s.supplyGates[0],r=g.r
  pass(s,0,-4,-.001)
  pass(s,0,1,3)
  pass(s,0,0,0)
  pass(s,0,-5,5,r)
  pass(s,0,-5,5,r+.01)
  pass(s,0,5,-5,-r-1)
  pass(s,0,-1,9,2*r,0)
  assert.equal(s.lastSupply,null)
  assert.equal(s.player.hp,40)
  pass(s,0,-10,10,2*r,-2*r)
  assert.equal(s.player.hp,65)
  pass(s,1,3,-5,r-.001)
  assert.equal(s.player.hp,90)
})

test('a full pass does not spend the gate, fire and flare delays are preserved',()=>{
  const events=[]
  const s=new Battle(flat,{},e=>events.push(e.type)),p=s.player
  pass(s)
  assert.equal(s.supplyGates[0].readyAt,0)
  assert.equal(s.lastSupply.recovery,0)
  assert.equal(s.lastSupply.ammo,0)
  assert.equal(s.lastSupply.cooled,false)
  Object.assign(p,{hp:92,ammo:0,heat:.88,jam:true,launchWait:.73,fireWait:.02,flareWait:5})
  const before={...s.stats}
  pass(s,0,2,0)
  assert.equal(p.hp,p.maxHp)
  assert.equal(p.ammo,MISSILES)
  assert.equal(p.heat,0)
  assert.equal(p.jam,false)
  assert.equal(p.launchWait,.73)
  assert.equal(p.fireWait,.02)
  assert.equal(p.flareWait,5)
  assert.equal(s.lastSupply.recovery,8)
  assert.equal(s.lastSupply.ammo,MISSILES)
  assert.equal(s.lastSupply.hp,100)
  assert.equal(s.lastSupply.stock,MISSILES)
  assert.deepEqual(s.stats,before)
  assert.equal(s.score,0)
  assert.deepEqual(events.filter(t=>t==='supply'),['supply'])
})

test('each gate recharges separately on the simulation clock and resets on restart',()=>{
  const s=new Battle(flat,{hp:10})
  s.time=3.25
  pass(s)
  assert.equal(s.supplyGates[0].readyAt,3.25+RECHARGE)
  s.time=3.25+RECHARGE-1/HZ
  pass(s,0,3,-5)
  assert.equal(s.player.hp,35)
  pass(s,2)
  assert.equal(s.player.hp,60)
  s.time=3.25+RECHARGE
  pass(s,0,3,-5)
  assert.equal(s.player.hp,85)
  assert.equal(s.supplyGates[3].readyAt,0)
  const fresh=new Battle(flat,s.config)
  assert.equal(fresh.lastSupply,null)
  assert(fresh.supplyGates.every(g=>g.readyAt===0))
})

test('only the living player can receive a supply before the battle ends',()=>{
  const s=new Battle(flat,{hp:42})
  const e=s.enemies[0],g=s.supplyGates[0]
  e.last.copy(g.pos).addScaledVector(g.dir,-2)
  e.pos.copy(g.pos).addScaledVector(g.dir,2)
  e.hp=11
  updateSupply(s)
  assert.equal(e.hp,11)
  assert.equal(s.lastSupply,null)
  s.result={reason:'clear'}
  pass(s)
  assert.equal(s.player.hp,42)
  s.result=null
  s.damage(s.player,500,'missile')
  pass(s)
  assert.equal(s.player.hp,0)
  assert.equal(s.lastSupply,null)
})

test('four points are fixed in world space, distinct and clear of high terrain',()=>{
  const s=new Battle({at:()=>3050})
  const start=s.player.pos.clone()
  for(const gate of s.supplyGates) {
    assert(gate.pos.y-gate.r>=3050+250)
    assert(Math.abs(gate.dir.length()-1)<1e-9)
    assert.equal(gate.dir.y,0)
    const to=gate.pos.clone().sub(start).projectOnPlane(new Vector3(0,1,0)).normalize()
    assert(gate.dir.dot(to)>.99999)
    for(const other of s.supplyGates)if(gate!==other)assert(gate.pos.distanceTo(other.pos)>2500)
  }
})

test('gate lights are translucent, leave depth intact and disappear in previews',()=>{
  const s=new Battle(flat,{hp:51})
  const lights=new SupplyGates(new Scene(),{u:{uTime:{value:0}}})
  lights.update(s,false)
  assert.equal(lights.list.length,4)
  for(const m of lights.list) {
    assert(m.visible&&m.material.transparent)
    assert.equal(m.material.depthWrite,false)
  }
  pass(s)
  lights.update(s,false)
  assert.equal(lights.list[0].material.uniforms.uCharge.value,0)
  assert.equal(lights.list[1].material.uniforms.uCharge.value,1)
  lights.update(s,true)
  assert(lights.list.every(m=>!m.visible))
})

test('supply clears stale weapon prompts without hiding a missile warning',()=>{
  const s=new Battle(flat)
  const hud=Object.create(HUD.prototype)
  hud.reset()
  const fire=type=>hud.event({type,time:1},s)
  fire('empty')
  fire('overheat')
  assert(hud.announcement&&hud.radio)
  hud.event({type:'supply',time:1.1,ammo:8,cooled:true},s)
  assert.equal(hud.announcement,null)
  assert.equal(hud.radio,null)
  fire('incoming')
  fire('overheat')
  hud.event({type:'supply',time:1.2,ammo:8,cooled:true},s)
  assert(hud.radio.incoming)
})

test('supply has a single rising chime on the warning channel',()=>{
  const s=new Battle(flat)
  const notes=[]
  const sound=Object.assign(Object.create(Sound.prototype),{
    ctx:{currentTime:1},mix:{warning:{}},settings:{volume:1},enabled:true,
    tone:(...args)=>notes.push(args)
  })
  s.onEvent=(e)=>sound.event(e,s)
  s.player.ammo=0
  pass(s)
  pass(s)
  pass(s,1)
  assert.equal(notes.length,3)
  assert(notes.every((n,i)=>n[6]===sound.mix.warning&&(!i||n[0]>notes[i-1][0]&&n[5]>notes[i-1][5])))
  sound.suspended=true
  s.player.hp=90
  pass(s,2)
  assert.equal(notes.length,3)
})
