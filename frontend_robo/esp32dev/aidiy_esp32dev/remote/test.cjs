const test=require('node:test'), assert=require('node:assert/strict')
const p=require('./ble.js')
function simulated({cap=128, corrupt=false, afterWrite=()=>{},lostAck=false}={}){
  let size,mode,crc,state=0,pos=0,buffer,stops=0
  const offsets=[]
  const status={readValue:async()=>{const raw=new Uint8Array(4);raw[0]=p.VERSION;raw[1]=state;new DataView(raw.buffer).setUint16(2,pos,true);return new DataView(raw.buffer)}}
  const writer={writeValueWithResponse:async raw=>{
    if(raw.length>cap)throw Error('ATT MTU')
    const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
    if(raw[0]===1){size=view.getUint16(2,true);crc=view.getUint32(4,true);mode=raw[1];state=1;pos=0;buffer=new Uint8Array(size)}
    if(raw[0]===2){const offset=view.getUint16(1,true);assert.equal(offset,pos);assert.equal(state,1);buffer.set(raw.subarray(3),pos);pos+=raw.length-3;offsets.push(offset);if(lostAck&&offset===0)throw Error('late response')}
    if(raw[0]===3){assert.equal(pos,size);state=corrupt||p.crc32(buffer)!==crc?4:3}
    if(raw[0]===4){stops++;state=0}
    afterWrite(raw)
  }}
  return {writer,status,offsets,result:()=>({pos,state,mode,stops,buffer})}
}
test('CRC32標準ベクトル、縦横・背景・文字色の合成が一致する',()=>{
  assert.equal(p.crc32(Buffer.from('123456789')),0xcbf43926)
  const mask=new Uint8Array(240*320*4);mask[3]=255
  const background=[0,0,255],foreground=[0,255,0]
  const solid=p.compose({landscape:false,background,foreground,mask})
  assert.deepEqual([solid.mode,solid.width,solid.height,solid.bytes.length],[1,240,320,9604])
  assert.deepEqual([...p.pixels(solid).slice(0,8)],[0,255,0,255,0,0,255,255])
  const photo=new Uint8Array(120*160*4)
  photo[0]=255;photo[5]=255
  const frame=p.compose({landscape:true,background,foreground,mask,photo})
  assert.deepEqual([frame.mode,frame.width,frame.height,frame.bytes.length],[4,320,240,28802])
  assert.deepEqual([...p.pixels(frame).slice(0,16)],[0,255,0,255,255,0,0,255,0,255,0,255,0,255,0,255])
})
for(const cap of [20,128])test('縦横×単色/画像のBLE転送・表示ACK / GATT '+cap,async()=>{
  for(const mode of [1,2,3,4]){
    const mock=simulated({cap}),bytes=Uint8Array.from({length:p.modeSize(mode).length},(_,i)=>i%251)
    const progress=[];await p.send({...mock,mode,bytes,progress:(n,total)=>progress.push([n,total])})
    assert.deepEqual(mock.result().buffer,bytes);assert.equal(mock.result().state,3)
    assert.equal(mock.result().mode,mode)
    assert.deepEqual(progress.at(-1),[bytes.length,bytes.length]);assert.equal(new Set(mock.offsets).size,mock.offsets.length)
  }
})
test('長い書き込みのACKだけ落ちても、確定済みバイトを重複送信しない',async()=>{
  const mock=simulated({lostAck:true})
  await p.send({...mock,mode:2,bytes:new Uint8Array(9604)})
  assert.deepEqual(mock.offsets.slice(0,2),[0,125])
})
test('表示ACKが不正なら成功扱いにせず、途中切断で残りを送らない',async()=>{
  const failed=simulated({corrupt:true})
  await assert.rejects(p.send({...failed,mode:3,bytes:new Uint8Array(28802)}),/照合/)
  assert.equal(failed.result().stops,1)
  const ctl=new AbortController(),dropped=simulated({afterWrite:data=>{if(data[0]===2)ctl.abort()}})
  await assert.rejects(p.send({...dropped,mode:2,bytes:new Uint8Array(9604),signal:ctl.signal}),/中止/)
  assert.equal(dropped.offsets.length,1);assert.notEqual(dropped.result().state,3)
})
test('合成前の旧ファームウェアを受け入れない',async()=>{
  const mock=simulated()
  const old={readValue:async()=>new DataView(Uint8Array.of(1,1,0,0).buffer)}
  await assert.rejects(p.send({...mock,status:old,mode:1,bytes:new Uint8Array(9604)}),/一致しません/)
  assert.equal(mock.offsets.length,0)
})
test('BLEペアリングは表示コードへの明示回答だけを許可する',()=>{
  const {install}=require('./pairing.cjs')
  if(!['win32','linux'].includes(process.platform))return
  let handler,listener
  const sent=[],answers=[],frame={}
  const feature=install({win:{isDestroyed:()=>false},web:{getURL:()=> 'file:///app/index.html',mainFrame:frame,session:{setBluetoothPairingHandler(fn){handler=fn}}},ipcMain:{on(_name,fn){listener=fn}},send:(...args)=>sent.push(args),trusted:event=>event==='trusted'})
  const cb=answer=>answers.push(answer)
  try{
    handler({pairingKind:'confirm',frame},cb)
    assert.deepEqual(answers,[{confirmed:false}])
    handler({pairingKind:'providePin',frame},cb)
    const id=sent.at(-1)[1];listener('other',id,'123456');listener('trusted',id-1,'123456')
    assert.equal(answers.length,1)
    listener('trusted',id,'123456');assert.deepEqual(answers.at(-1),{confirmed:true,pin:'123456'})
    handler({pairingKind:'providePin',frame},cb);feature.dispose();feature.dispose()
    assert.deepEqual(answers.at(-1),{confirmed:false});assert.equal(answers.length,3)
  }finally{feature.dispose()}
})
