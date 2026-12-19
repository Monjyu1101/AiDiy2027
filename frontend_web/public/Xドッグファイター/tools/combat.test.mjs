// Run with node --test tools/combat.test.mjs. No browser or audio device needed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Sound} from '../engine/audio.js'
import {effects} from '../engine/effects.js'
import {decode} from '../engine/mixer.js'
import {Battle,DT,NEUTRAL} from '../engine/sim/battle.js'
import {fire,launch,moveShots,playerWeapons} from '../engine/sim/weapons.js'
import {flightWarning} from '../engine/sim/alerts.js'
import {Vector3} from '../engine/three.js'

test('the stereo bank and double-click launch contain every combat sample',()=>{
  const bytes=readFileSync(new URL('../assets/foley.bin',import.meta.url))
  const script=readFileSync(new URL('../offline/assets/foley.bin.js',import.meta.url),'utf8')
  assert.ok(script.trim()==='XAsset("foley.bin","'+bytes.toString('base64')+'")')
  const bank=Uint8Array.from(bytes).buffer
  const context={createBuffer(channels,length,rate) {
    assert.equal(channels,2)
    assert.equal(rate,32000)
    const data=[new Float32Array(length),new Float32Array(length)]
    return {data,getChannelData:i=>data[i]}
  }}
  const samples=decode(context,bank)
  assert.deepEqual(Object.keys(samples),effects)
  for(const name of effects)for(const ch of samples[name].data)
    assert.ok(ch.some(x=>Math.abs(x)>.01),name+' has a silent channel')
  assert.throws(()=>decode(context,bank.slice(0,-4)),/Invalid sample range/)
})

// Observe what the real simulation asks the mixer to play.
function scene(height=0) {
  const sounds=[],tones=[],audio=new Sound()
  audio.ctx={currentTime:0}
  audio.enabled=true
  audio.mix={
    samples:{},play:(name,volume,options)=>sounds.push({name,volume,...options}),
    duck(){},clearWarning(){tones.length=0}
  }
  audio.tone=hz=>tones.push(hz)
  audio.ui=()=>{}
  const sim=new Battle({at:()=>height},{},(e,s)=>audio.event(e,s))
  return {sim,p:sim.player,audio,sounds,tones}
}

test('enemy aircraft on opposite sides retain their own volleys beyond 730 m',()=>{
  const {sim,p,sounds}=scene()
  const [left,right]=sim.enemies
  for(const [e,x] of [[left,-1260],[right,420]]) {
    e.pos.copy(p.pos).addScaledVector(p.right,x)
    e.range=Math.abs(x)
  }
  for(let i=0;i<2;i++) {
    sim.time=i/6
    for(const e of [left,right])fire(sim,e,e.forward,814,6,0)
  }
  assert.deepEqual(sounds.map(s=>s.name),['report0','report1','report2','report3'])
  const [a,b,c,d]=sounds
  assert.ok(a.pan<0&&b.pan>0&&a.volume<b.volume&&a.cutoff<b.cutoff&&a.delay>b.delay)
  assert.ok(c.delay>a.delay&&d.delay>b.delay)
})

function bullet(sim,pos,v) {
  sim.bullets.push({pos,last:pos.clone(),v,age:0,life:1,power:6,friendly:false})
  moveShots(sim,DT)
}

test('a near miss, a distant pass, a hull strike and a hit use different sounds',()=>{
  const {sim,p,sounds}=scene()
  for(const x of [-25,71,8,-8])
    bullet(sim,p.pos.clone().add(new Vector3(x,0,-3)),new Vector3(0,0,814))
  sim.damage(sim.enemies[0],13,'gun')
  assert.deepEqual(sounds.map(s=>s.name),['snap0','wake0','hull0','hull1','impact0'])
  assert.equal(p.hp,88)
  assert.ok(sounds[2].pan>0&&sounds[3].pan<0)
  assert.ok(sounds.slice(2).every(s=>s.priority))
})

test('only nearby surface impacts are audible, with different water and land sounds',()=>{
  for(const level of [0,100]) {
    const {sim,p,sounds}=scene(level)
    p.pos.y=level+110
    for(const x of [850,90,100])
      bullet(sim,new Vector3(x,level+1,p.pos.z),new Vector3(0,-814,0))
    assert.deepEqual(sounds.map(s=>s.name),[level?'earth':'water'])
  }
})

test('missile ignition is separate from the warning, which stops on diversion',()=>{
  const {sim,p,audio,sounds,tones}=scene()
  const e=sim.enemies[0]
  e.pos.copy(p.pos).addScaledVector(p.forward,1200)
  launch(sim,e,p)
  assert.equal(sounds[0].name,'ignition')
  sim.incoming=sim.missiles[0]
  p.turning=true
  assert.equal(flightWarning(sim),'incoming')
  audio.warnings(sim)
  assert.deepEqual(tones,[988,1040])
  p.turning=false
  playerWeapons(sim,NEUTRAL,{flare:true},DT)
  assert.equal(sounds.at(-1).name,'missilePass')
  assert.equal(flightWarning(sim),'')
  audio.warnings(sim)
  assert.deepEqual(tones,[])
})

test('a lethal missile impact does not double the explosion',()=>{
  for(const hp of [23,100]) {
    const {sim,p,sounds}=scene()
    p.hp=hp
    sim.damage(p,23,'missile')
    assert.equal(sounds[0].name,hp===23?'hull0':'warhead')
    assert.equal(sounds.filter(s=>s.name.startsWith('boom')).length,1)
  }
})
