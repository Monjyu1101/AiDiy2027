import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {registerHooks} from 'node:module'

// Use the same vendored Three.js as the browser bundle.
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='three')return {url:new URL('../vendor/three.module.min.js',import.meta.url).href,shortCircuit:true}
    return next(specifier,context)
  }
})
const {LENGTH,road,frame,under,over}=await import('../src/track.js')
const {Race,STEP,numbers,timeText}=await import('../src/race.js')
const {drive}=await import('../src/pilot.js')
const {cameraBank}=await import('../src/camera.js')
const {Motor}=await import('../src/motor.js')
hooks.deregister()

const accelerate={gas:1,brake:0,steer:0}
const runLap=(seed,steering)=>{
  const race=new Race(seed)
  let held=accelerate
  for(let i=0;i<200/STEP&&!race.done;i++){
    if(steering&&i%21===0){
      const aim=drive(race).steer
      held={...accelerate,steer:Math.abs(aim)>.29?Math.sign(aim):0}
    }
    race.step(held)
  }
  assert.ok(race.done&&race.me.s>=LENGTH)
  assert.ok(race.me.finished<=race.elapsed&&race.me.finished>race.elapsed-STEP)
  return race
}

test('one full circuit, eight bikes and number 63 starting in the back',()=>{
  const race=new Race()
  assert.equal(LENGTH,5821)
  assert.equal(road(-1),road(5820))
  assert.equal(road(LENGTH),road(0))
  assert.ok(frame(over).y>frame(under).y+6)
  assert.equal(race.all.length,8)
  assert.equal(race.rank,8)
  assert.equal(numbers[race.me.id],63)
  assert.equal(new Set(numbers).size,8)
  assert.equal(timeText(128.7656),'2:08.765')
})

test('keyboard steering beats an unattended throttle and can win',()=>{
  const careful=runLap(416,true)
  const straight=runLap(416,false)
  assert.equal(careful.rank,1)
  assert.ok(straight.rank>careful.rank)
  assert.ok(straight.me.finished>careful.me.finished+2)
  assert.ok(careful.topSpeed*3.6>240)
  const time=careful.displayTime,distance=careful.me.s
  careful.step(accelerate)
  assert.equal(careful.displayTime,time)
  assert.equal(careful.me.s,distance)
})

test('a photo finish is ordered by interpolated line crossing time',()=>{
  const race=new Race()
  race.elapsed=128
  Object.assign(race.me,{s:LENGTH-.12,v:36,d:0})
  Object.assign(race.all[1],{s:LENGTH-.06,v:36,d:3})
  Object.assign(race.all[2],{s:LENGTH-.21,v:36,d:-3})
  race.step(accelerate)
  assert.ok(race.done)
  assert.ok(race.all[1].finished<race.me.finished)
  assert.ok(race.me.finished<race.all[2].finished)
  assert.equal(race.rank,2)
})

test('braking slows the bike, recovery gives no forward jump or time refund',()=>{
  const race=new Race()
  for(let i=0;i<5/STEP;i++)race.step(accelerate)
  const speed=race.me.v
  for(let i=0;i<1/STEP;i++)race.step({gas:1,steer:0,brake:1})
  assert.ok(race.me.v<speed-12)
  Object.assign(race.me,{d:10,side:2.7,off:true,lean:.75})
  const time=race.elapsed,s=race.me.s
  race.recover()
  assert.equal(race.elapsed,time)
  assert.equal(race.me.s,s)
  assert.equal(race.me.off,false)
  assert.equal(race.me.d,0)
  assert.equal(race.me.lean,0)
  assert.ok(race.me.v<=12)
})

test('helmet view follows bike lean more closely than chase and wide',()=>{
  const modes=[0,1,2].map(view=>cameraBank(1,0,view))
  assert.ok(modes[1]<modes[0]&&modes[0]<modes[2]&&modes[2]<0)
  assert.equal(cameraBank(-1,0,1),-modes[1])
})

test('the embedded motor produces a bounded, non-silent waveform',()=>{
  const engine=new Motor(48000)
  const wave=new Float32Array(4800)
  for(const rpm of [1800,5100,9600,13500]){
    engine.process(wave,rpm,.8,0,3)
    assert.ok(wave.every(v=>Number.isFinite(v)&&Math.abs(v)<1))
    assert.ok(wave.some(v=>Math.abs(v)>.035))
  }
})

test('standalone page includes day, trees, icon, script, license and OFF control',async()=>{
  const source=await readFile(new URL('../index.html',import.meta.url),'utf8')
  assert.ok(source.includes('<title>X鈴鹿ライダー</title>'))
  assert.ok(source.includes('id="audioLabel">OFF</span>'))
  assert.ok(/id="speaker"[^>]+aria-pressed="false"/.test(source))
  assert.equal(source.match(/<script\b/gi)?.length,1)
  assert.ok(!/<script\b[^>]*src\s*=|<link\b[^>]*href="(?!data:)/i.test(source))
  assert.ok(source.includes('data:image/png;base64,'))
  assert.equal(source.split('data:image/webp;base64,').length-1,2)
  assert.ok(source.includes('The MIT License'))
  assert.ok(!/\{\{(CODE|CSS|FAVICON|LICENSE)\}\}/.test(source))
})
