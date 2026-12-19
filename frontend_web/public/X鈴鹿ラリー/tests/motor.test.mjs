import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motor} from '../src/audio/motor.js'

function metrics(wave){
  let peak=0,power=0
  for(const y of wave){
    peak=Math.max(peak,Math.abs(y));power+=y*y
  }
  return {rms:Math.sqrt(power/wave.length),peak}
}
test('exhaust DSP renders bounded audio at live and fallback rates',()=>{
  for(const rate of [24000,44100,48000,96000]){
    const motor=new Motor(rate)
    const wave=new Float32Array(rate/2)
    motor.process(wave,1850,0,0,1)
    const idle=metrics(wave)
    assert.ok(idle.rms>.005&&idle.peak<1)
    motor.process(wave,13600,1,0,1)
    const full=metrics(wave)
    assert.ok(full.rms>1.25*idle.rms&&full.peak<1)
    motor.process(wave,11800,0,1,2)
    const overrun=metrics(wave)
    assert.ok(overrun.rms>.005&&overrun.peak<1)
  }
})
test('shift cut, brief downshift rev and recovery run on the audio clock',()=>{
  const m=new Motor(),wave=new Float32Array(128)
  m.process(wave,9000,1,0,2)
  assert.ok(m.cut>.06&&m.cut<.07)
  m.process(new Float32Array(4800),9500,1,0,2)
  assert.ok(m.cut<=0&&m.ignition>.98)
  m.process(wave,10100,0,1,1)
  assert.ok(m.blip>.94)
  m.process(new Float32Array(24000),9800,0,1,1)
  assert.ok(m.blip<.001)
})
test('worklet buffer boundaries cannot reset the engine or noise phase',()=>{
  const m1=new Motor(),m2=new Motor(),one=new Float32Array(4096),small=new Float32Array(4096)
  m1.process(one,8400,.73,0,1)
  for(let i=0;i<small.length;i+=128)m2.process(small.subarray(i,i+128),8400,.73,0,1)
  assert.deepEqual(one,small)
})
