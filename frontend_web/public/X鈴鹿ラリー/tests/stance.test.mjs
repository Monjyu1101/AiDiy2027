import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Vector3} from '../src/three.js'
import {carStance} from '../src/render/stance.js'
import {frame} from '../src/sim/track.js'
import {Race} from '../src/sim/race.js'
import {drive} from '../src/sim/pilot.js'

// Signed distance from the tyre surface to the local ground plane. Use the
// same Euler order, hub spacing and tyre radius as the actual car mesh.
function gap(b,p){
  const pose=carStance(b,p)
  const rotation=new Euler(pose.pitch,-b.drift,pose.bank,'YXZ')
  const normal=new Vector3(-p.bank,1,p.grade).normalize()
  let min=Infinity,max=-Infinity
  for(const x of [-.872,.872])for(const z of [-1.32,1.32]){
    const hub=new Vector3(x,.354-pose.drop,z).applyEuler(rotation)
    hub.y+=b.air
    const dist=normal.dot(hub)-.354
    min=Math.min(min,dist)
    max=Math.max(max,dist)
  }
  return {min,max}
}

test('a sideways car seats all four tyres on banked climbs and descents',()=>{
  for(const drift of [-.52,-.1,0,.18,.52]){
    for(const grade of [-.21,-.08,0,.07,.2])for(const bank of [-.065,0,.065]){
      const {min,max}=gap({air:0,pitch:-.24,drift},{grade,bank})
      assert.ok(min>=-1e-9&&max<=1e-9)
    }
  }
})

test('free flight keeps the ballistic pitch and extends the suspension',()=>{
  const b={air:2.5,pitch:-.17,drift:.1}
  const pose=carStance(b,{bank:.03,grade:.16})
  assert.ok(Math.abs(pose.pitch-b.pitch)<1e-12)
  assert.equal(pose.drop,.059)
  assert.equal(pose.dive,0)
})

test('the Astra clears the road through all twelve takeoffs and landings',()=>{
  const race=new Race(416)
  let min=Infinity
  while(!race.done&&race.elapsed<195){
    race.step(drive(race))
    const b=race.me
    min=Math.min(min,gap(b,frame(b.s)).min)
  }
  assert.ok(race.done)
  assert.equal(race.me.jumps,12)
  assert.ok(min>=-1e-8,'tyre height '+min)
})
