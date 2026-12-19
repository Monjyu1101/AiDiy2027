import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Race,STEP,timeText,numbers} from '../src/sim/race.js'
import {drive} from '../src/sim/pilot.js'
import {LENGTH,road} from '../src/sim/track.js'

const gas={gas:1,brake:0,steer:0}
const ticks=(run,n,cmd)=>{for(let i=0;i<n;i++)run.step(cmd)}

test('one player in the last of eight grid positions, at rest until launch',()=>{
  const r=new Race()
  assert.equal(LENGTH,5821)
  assert.equal(r.all.length,8)
  assert.equal(new Set(numbers).size,8)
  assert.equal(numbers[r.me.id],63)
  assert.equal(r.rank,8)
  ticks(r,120)
  assert.equal(r.me.s,0)
  assert.equal(r.me.v,0)
  assert.ok(r.all[1].v>0)
  ticks(r,240,gas)
  const speed=r.me.v
  assert.ok(speed>14)
  ticks(r,60,{gas:1,brake:1,steer:0})
  assert.ok(r.me.v<speed)
  assert.equal(r.me.gas,0)
})

test('one lap is accessible on throttle alone and rewards short steering inputs',()=>{
  function session(steering){
    const r=new Race(416),b=r.me,cmd={...gas}
    let highest=0,touchdowns=0
    for(let i=0;i<240/STEP&&!r.done;i++){
      if(steering&&i%20===0){
        const a=drive(r).steer
        cmd.steer=Math.abs(a)>.28?Math.sign(a):0
      }
      const prev=b.s,air=b.air
      r.step(cmd)
      assert.ok(b.s>=prev&&b.v>=0&&b.air>=0)
      assert.ok(r.rank>=1&&r.rank<=8)
      if(air&&!b.air)touchdowns++
      highest=Math.max(highest,b.air)
    }
    assert.ok(r.done&&b.s>=LENGTH&&b.s<LENGTH+1)
    assert.ok(r.displayTime>120&&r.displayTime<200)
    assert.ok(r.topSpeed*3.6>185)
    assert.ok(highest>1&&touchdowns>=12)
    assert.equal(b.jumps,12)
    assert.ok(b.recordJump>15)
    const end=[r.rank,r.elapsed,r.displayTime,b.s,b.v]
    ticks(r,240,gas)
    r.recover()
    assert.deepEqual([r.rank,r.elapsed,r.displayTime,b.s,b.v],end)
    return r
  }
  const basic=session(false),driven=session(true)
  assert.equal(driven.rank,1)
  assert.ok(basic.rank>driven.rank)
  assert.ok(driven.displayTime<basic.displayTime-6)
  assert.ok(driven.passes>=7)
})

test('the demonstration can complete the same lap using only normal inputs',()=>{
  const r=new Race()
  for(let i=0;i<210/STEP&&!r.done;i++)r.step(drive(r))
  assert.ok(r.done&&r.me.jumps===12&&r.rank<=3)
})

test('a handbrake slide and recovery preserve track progress and race time',()=>{
  const r=new Race(),b=r.me
  ticks(r,330,gas)
  ticks(r,45,{gas:0,brake:1,handbrake:true,steer:1})
  assert.ok(b.slide>.2&&b.turn>.5)
  b.d=road(b.s).width+1
  r.step(gas)
  assert.ok(b.off)
  const d=b.s,t=r.elapsed
  r.recover()
  assert.deepEqual([b.s,r.elapsed,b.gear,b.off],[d,t,1,false])
  for(const key of ['air','gas','brake','side','turn','d','drift','slide','hit','travel','landing','spring']){
    assert.equal(b[key],0,key)
  }
  assert.ok(b.v<=12)
  ticks(r,120,gas)
  assert.ok(b.s>d)
})

test('a photo finish uses crossing times within one physics step',()=>{
  for(const wins of [true,false]){
    const r=new Race()
    r.elapsed=170
    Object.assign(r.me,{s:LENGTH-(wins?.03:.19),v:38,d:-2.5,gear:4})
    Object.assign(r.all[1],{s:LENGTH-.1,v:38,d:2.5,gear:4})
    r.step(gas)
    assert.equal(r.rank,wins?1:2)
    assert.ok(r.displayTime>170&&r.displayTime<170+STEP)
    assert.equal(r.displayTime<r.all[1].finished,wins)
  }
  assert.equal(timeText(60.0452),'1:00.045')
  assert.equal(timeText(3599.9996),'59:59.999')
})

test('finishers retain their place and leave the sound field without starting a second lap',()=>{
  const r=new Race()
  ticks(r,240/STEP)
  assert.ok(!r.done&&r.rank===8)
  assert.deepEqual(r.field.all,[r.me])
  const times=r.all.slice(1).map(car=>{
    assert.ok(car.retired&&car.s>LENGTH&&car.s<LENGTH+241)
    return car.finished
  })
  ticks(r,20/STEP)
  assert.deepEqual(r.all.slice(1).map(car=>car.finished),times)
})

test('the standalone page embeds the artwork, unmodified theme and a single game bundle',async()=>{
  const read=path=>readFile(new URL('../'+path,import.meta.url))
  const [index,ogg,license]=await Promise.all(['index.html','assets/asahi.ogg','vendor/THREE-LICENSE.txt'].map(read))
  const html=index.toString()
  assert.ok(html.includes('X鈴鹿ラリー')&&html.includes('XSuzukaRally'))
  assert.ok(!html.includes('鈴鹿ライダー'))
  assert.equal(html.match(/<script\b/gi)?.length,1)
  assert.ok(!/<script\b[^>]*\bsrc\s*=|<link\b[^>]*href="(?!data:)|<(img|audio|video|iframe)\b[^>]*\bsrc="(?!data:)/i.test(html))
  assert.equal(html.match(/data:image\/webp;base64/g)?.length,2)
  assert.ok(html.includes(ogg.toString('base64')))
  assert.ok(html.includes(license.toString().trim()))
  assert.ok(/id="speaker"[^>]*aria-pressed="false"/.test(html))
  assert.ok(!/id="(setup|garage|settings|replay|shop)"/.test(html))
  assert.equal(html.match(/<button\b[^>]*\bdata-control=/g)?.length,4)
})
