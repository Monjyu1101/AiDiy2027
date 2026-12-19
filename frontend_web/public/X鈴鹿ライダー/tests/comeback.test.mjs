import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier==='three')return {url:new URL('../vendor/three.module.min.js',import.meta.url).href,shortCircuit:true}
    return next(specifier,context)
  }
})
const {Race,STEP}=await import('../src/race.js')
const {PASS_WIDTH}=await import('../src/comeback.js')
hooks.deregister()

const fullGas={gas:1,brake:0,steer:0}
const straight=88
const create=()=>new Race(416)
function place(r,rank){
  for(const o of r.all.slice(1))o.s=r.me.s+(o.id<rank?1:-1)*(110+o.id*15)
}
function cruising(r){
  Object.assign(r.me,{s:4070,v:72,gear:6})
}

test('each lower position raises real straight-line speed, with the same limit for every grid',()=>{
  for(const grid of [0]){
    const count=create(grid).all.length
    let last=0,leader=0
    for(let rank=1;rank<=count;rank++){
      const r=create(grid)
      cruising(r)
      for(let t=0;t<4/STEP;t++){
        place(r,rank)
        r.step(fullGas)
      }
      assert.equal(r.rank,rank)
      assert.equal(r.me.mistake,0)
      assert.ok(r.topSpeed>last,'rank '+rank+' of '+count)
      last=r.topSpeed
      if(rank===1){
        leader=last
        assert.equal(r.comeback.reserve,0)
      }
      if(rank===count){
        assert.equal(r.comeback.reserve,.03)
        assert.ok(last>leader*1.01&&last<leader*1.04)
      }
    }
  }
})

test('one blocked lane cancels the gain even when another rival is clear',()=>{
  const r=create(),c=r.comeback,b=r.me
  cruising(r)
  // Use cumulative progress, including an opponent just over a lap boundary.
  b.s=5815
  place(r,8)
  const [lead,second]=r.all.slice(1)
  const check=(gap,d)=>{
    Object.assign(lead,{s:b.s+gap,d:b.d+d})
    c.update(r,straight,STEP)
    return c.gain
  }
  assert.equal(check(30,0),.03)
  assert.ok(check(20,0)>0&&c.gain<.03)
  assert.equal(check(14,0),0)
  assert.equal(check(8,PASS_WIDTH-.01),0)
  assert.equal(check(8,-PASS_WIDTH+.01),0)
  for(const sign of [-1,1]){
    assert.ok(check(9,sign*(PASS_WIDTH+.08))>0&&c.gain<.03)
    assert.equal(check(9,sign*(PASS_WIDTH+.4)),.03)
  }
  Object.assign(second,{s:b.s+14,d:b.d})
  assert.equal(check(8,-3),0)
  second.finished=120
  assert.equal(check(8,-3),.03)
  assert.equal(check(-5,0),.03)
  assert.equal(check(4,0),0)
  assert.equal(c.reserve,.03)
})

test('passes hold separately for 3.5 s and fade over 2 s without stacking',()=>{
  const r=create(),c=r.comeback
  cruising(r)
  const run=(rank,seconds)=>{
    place(r,rank)
    for(let t=0;t<Math.round(seconds/STEP);t++)c.update(r,straight,STEP)
    return c.reserve
  }
  assert.equal(run(8,1),.03)
  assert.equal(run(2,3.5),.03)
  const fading=run(1,.75)
  assert.ok(fading>0&&fading<.03)
  assert.ok(run(2,.5)<fading)
  const second=run(2,1)
  assert.ok(second>0&&second<.01)
  assert.equal(run(1,3.4),second)
  assert.equal(run(1,2.2),0)
  assert.equal(run(8,.1),.03)
  assert.equal(create().comeback.reserve,0)
})

test('no extra speed off the road, at launch or in a slow bend',()=>{
  const r=create(),b=r.me,c=r.comeback
  c.update(r,straight,STEP)
  assert.equal(c.gain,0)
  cruising(r)
  place(r,8)
  c.update(r,straight*.65,STEP)
  assert.equal(c.gain,0)
  b.off=true
  c.update(r,straight,STEP)
  assert.equal(c.gain,0)
})

test('equal pace holds station in line, but a short move either way completes a contact-free pass',()=>{
  for(const side of [0,-1,1]){
    const r=create(),reference=create(),b=r.me,front=reference.me
    const gap=5
    for(const state of [r,reference]){
      Object.assign(state.me,{s:4080,v:82.5,gear:6})
      place(state,1)
    }
    for(let t=0;t<5/STEP;t++){
      // The lead vehicle follows a second, unassisted simulation. Identical
      // accelerator input therefore gives a known pace, including gradients.
      place(reference,1)
      place(r,8)
      Object.assign(r.all[1],{s:front.s+gap,d:front.d,v:front.v,gear:6})
      r.step({...fullGas,steer:t>=109&&t<151?side:0})
      reference.step(fullGas)
    }
    assert.equal(r.contacts,0)
    assert.equal(b.mistake,0)
    if(side===0)assert.ok(Math.abs(b.s-front.s)<.01)
    else assert.ok(b.s>front.s+gap)
  }
})
