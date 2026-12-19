import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ceiling,engineDemand} from '../src/audio/sound.js'
import {relativeSound} from '../src/audio/rival-sound.js'
import {gravel} from '../src/audio/surface.js'
import {Race} from '../src/sim/race.js'
import {LENGTH} from '../src/sim/track.js'
import {Motor} from '../src/audio/motor.js'

test('the output knee leaves ordinary levels unchanged and cannot hard clip',()=>{
  let prev=0
  for(let i=0;i<=3000;i++){
    const x=i/1000,y=ceiling(x)
    if(x<=.65)assert.equal(y,x)
    assert.ok(prev<=y&&y<=.911)
    assert.equal(ceiling(-x),-y)
    prev=y
  }
})

test('revving at the start drives the audio and gauges without moving the car',()=>{
  const race=new Race(),b=race.me
  const idle=engineDemand(b,0),high=engineDemand(b,Math.PI/24,1)
  assert.equal(idle.rpm,1800)
  assert.ok(high.rpm>8000&&high.effort>.8)
  assert.equal(b.rpm,1800)
  assert.equal(b.v,0)
  assert.equal(race.elapsed,0)
})

test('combustion follows two firings per revolution despite timing variation',()=>{
  for(const rate of [24000,44100,48000,96000]){
    const m=new Motor(rate),block=new Float32Array(128)
    for(const rpm of [1800,4200,7800]){
      m.process(new Float32Array(Math.round(rate*.24)),rpm,.88,0,1)
      const blocks=Math.ceil(rate*2/block.length)
      let firings=0
      for(let i=0;i<blocks;i++){
        const before=m.cylinder
        m.process(block,rpm,.88,0,1)
        firings+=(m.cylinder-before+4)%4
      }
      const expected=blocks*block.length/rate*rpm/30
      assert.ok(Math.abs(firings-expected)<1.5+expected*.015,rate+' Hz, '+rpm+' rpm')
    }
  }
})

test('hard throttle lift has a short tail, idle and a seek cannot trigger one',()=>{
  const m=new Motor(),block=new Float32Array(128)
  m.process(new Float32Array(9600),1800,.95,0,1)
  m.process(block,1600,0,0,1)
  assert.equal(m.overrun,0)
  m.process(new Float32Array(9600),7100,1,0,1)
  m.process(block,6800,0,0,1)
  assert.ok(m.overrun>0&&m.hiss>0)
  m.process(new Float32Array(24000),5200,0,0,1)
  assert.equal(m.overrun,0)
  assert.ok(m.hiss<.003)
  m.sync(3)
  m.process(block,6150,0,0,3)
  assert.equal(m.overrun,0)
  assert.equal(m.pop,0)
  assert.equal(m.hiss,0)
})

test('rival bearing, attenuation and Doppler agree across the start line',()=>{
  const me={s:LENGTH-3,d:0,v:40},car={s:1,d:2,v:31}
  const front=relativeSound(me,car)
  assert.equal(front.z,4)
  assert.ok(front.doppler>1&&front.pan>0)
  assert.equal(relativeSound(me,car,true).pan,-front.pan)
  assert.ok(relativeSound(me,{...car,d:-2}).pan<0)
  const behind=relativeSound(me,{...car,s:LENGTH-7})
  assert.ok(behind.doppler<1)
  assert.equal(front.proximity,behind.proximity)
  assert.equal(relativeSound(me,{...car,s:80}).proximity,0)
  assert.equal(relativeSound(me,{...car,v:40}).doppler,1)
  assert.equal(relativeSound(me,{...car,v:40}).pass,0)
})

test('gravel layers are deterministic and decorrelated, with sparse impulses',()=>{
  const left=gravel(24000,0),right=gravel(24000,1)
  assert.deepEqual(left,gravel(24000,0))
  let ll=0,rr=0,lr=0,peak=0
  for(let i=0;i<left.length;i++){
    ll+=left[i]**2;rr+=right[i]**2;lr+=left[i]*right[i]
    peak=Math.max(peak,Math.abs(left[i]))
  }
  assert.ok(Math.abs(lr/Math.sqrt(ll*rr))<.1)
  assert.ok(peak<1&&peak>8*Math.sqrt(ll/left.length))
})

test('the impact sound receives closing speed before a rear-end collision slows the player',()=>{
  const race=new Race(416)
  race.me.v=30
  Object.assign(race.all[1],{s:4,d:.2,v:18})
  race.step()
  assert.equal(race.contacts,1)
  assert.ok(race.me.contactSpeed>11)
  assert.ok(Math.abs(race.me.contactSide)<.1)
  assert.ok(race.me.v<21)
})
