const test=require('node:test'), assert=require('node:assert/strict')
const p=require('./ble.js')
function simulated({cap=128, corrupt=false, afterWrite=()=>{},lostAck=false}={}){
  let size,mode,crc,state=0,pos=0,buffer,stops=0
  const offsets=[]
  const status={readValue:async()=>{const raw=new Uint8Array(4);raw[0]=1;raw[1]=state;new DataView(raw.buffer).setUint16(2,pos,true);return new DataView(raw.buffer)}}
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
test('CRC32標準ベクトル、RGB332および二値描画',()=>{
  assert.equal(p.crc32(Buffer.from('123456789')),0xcbf43926)
  const img=new Uint8Array(120*160*4);img.set([255,0,0,255,0,255,0,255,0,0,255,255]);assert.deepEqual([...p.encode('image',img).slice(0,4)],[224,28,3,0])
  const text=new Uint8Array(240*320*4);text.set([255,255,255,255,0,0,0,255,255,255,255,255]);assert.equal(p.encode('text',text)[0],160)
})
for(const cap of [20,128])test('JPEG非依存のBLE転送・表示ACK / GATT '+cap,async()=>{
  for(const kind of ['image','text']){
    const mock=simulated({cap}),bytes=Uint8Array.from({length:p.MODES[kind].length},(_,i)=>i%251)
    const progress=[];await p.send({...mock,kind,bytes,progress:(n,total)=>progress.push([n,total])})
    assert.deepEqual(mock.result().buffer,bytes);assert.equal(mock.result().state,3)
    assert.equal(mock.result().mode,p.MODES[kind].mode)
    assert.deepEqual(progress.at(-1),[bytes.length,bytes.length]);assert.equal(new Set(mock.offsets).size,mock.offsets.length)
  }
})
test('長い書き込みのACKだけ落ちても、確定済みバイトを重複送信しない',async()=>{
  const mock=simulated({lostAck:true})
  await p.send({...mock,kind:'text',bytes:new Uint8Array(9600)})
  assert.deepEqual(mock.offsets.slice(0,2),[0,125])
})
test('表示ACKが不正なら成功扱いにせず、途中切断で残りを送らない',async()=>{
  const failed=simulated({corrupt:true})
  await assert.rejects(p.send({...failed,kind:'image',bytes:new Uint8Array(19200)}),/照合/)
  assert.equal(failed.result().stops,1)
  const ctl=new AbortController(),dropped=simulated({afterWrite:data=>{if(data[0]===2)ctl.abort()}})
  await assert.rejects(p.send({...dropped,kind:'text',bytes:new Uint8Array(9600),signal:ctl.signal}),/中止/)
  assert.equal(dropped.offsets.length,1);assert.notEqual(dropped.result().state,3)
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
