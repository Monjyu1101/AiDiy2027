// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {install}=require('./usb.cjs')
function mock({respond=()=>1,devices=()=>['COM7'],fail=false}={}){
  let hook,dialogCount=0,lists=0,closed=false
  const handlers={},sent=[],calls=[],bar=[]
  const win={isDestroyed:()=>closed,hookWindowMessage(n,h){assert.equal(n,0x219);hook=h},setProgressBar:n=>bar.push(n)}
  const context={win,ipcMain:{handle:(name,fn)=>{handlers[name]=fn}},trusted:e=>e==='local',send:(...data)=>sent.push(data)}
  const dialog={async showMessageBox(w,opt){
    assert.equal(w,win)
    assert.equal(opt.cancelId,0);assert.equal(opt.defaultId,0)
    assert.match(opt.message,/COM7/)
    assert.deepEqual(opt.buttons,['キャンセル','転送する'])
    assert.match(opt.detail,/バックアップは作成しません/)
    assert.doesNotMatch(opt.detail,/保存先|分かかります/)
    dialogCount++
    return {response:await respond()}
  }}
  const api=install(context,dialog,async(args,progress)=>{
    calls.push(args)
    if(args[0]==='list')return {ports:devices(++lists)}
    assert.deepEqual(args,['install','--port','COM7','--confirm-write'])
    progress({phase:'connect'})
    progress({phase:'compare'})
    if(fail)throw Error('書き込み中断')
    progress({phase:'write',received:16384,size:40960,current:1,total:3})
    progress({phase:'write',received:40960,size:40960,current:3,total:3})
    progress({phase:'verify'})
    return {ok:true}
  })
  return {send:handlers.esp32dspUSB転送,read:handlers.esp32dspUSB一覧,calls,sent,bar,api,
    changed:hook,dialogs:()=>dialogCount,close:()=>{closed=true}}
}
test('USB一覧・転送はローカル画面だけが呼べる。無効なポートや消えた機器は開かない',async()=>{
  const m=mock()
  assert.equal(await m.read('foreign'),null)
  assert.equal(await m.send('foreign','COM7'),null)
  for(const invalid of ['COM7 --force','COM0','COM01','../COM7',7,null])
    assert.equal(await m.send('local',invalid),null)
  assert.equal(m.calls.length,0)
  assert.match((await m.send('local','COM8')).error,/ポート/)
  assert.equal(m.dialogs(),0)
  assert.deepEqual(m.calls,[['list']])
})
test('キャンセルと、確認画面を開いている間の抜き差しでは転送しない',async()=>{
  const denied=mock({respond:()=>0}),changed=mock({devices:n=>n===1?['COM7']:['COM4']})
  assert.equal((await denied.send('local','COM7')).cancelled,true)
  assert.match((await changed.send('local','COM7')).error,/外れ/)
  assert.deepEqual(denied.calls,[['list']])
  assert.deepEqual(changed.calls,[['list'],['list']])
})
test('転送は排他。バックアップを作らず、変更箇所の確認・書き込み・照合を通知する',async()=>{
  let allow
  const choice=new Promise(resolve=>{allow=resolve})
  const m=mock({respond:()=>choice})
  m.changed()
  const first=m.send('local','COM7')
  assert.equal(m.api.beforeClose(),false)
  assert.equal(await m.send('local','COM7'),null)
  assert.equal(await m.read('local'),null)
  m.changed()
  allow(1)
  assert.deepEqual(await first,{ok:true})
  assert.equal(m.api.beforeClose(),true)
  assert.deepEqual(m.bar,[2,2,0.4,1,2,-1])
  assert.deepEqual(m.sent,[['esp32dspUSB変更'],['esp32dspUSB進捗','connect'],
    ['esp32dspUSB進捗','compare'],['esp32dspUSB進捗','write',16384,40960,1,3],
    ['esp32dspUSB進捗','write',40960,40960,3,3],['esp32dspUSB進捗','verify']])
  assert.equal(m.calls.filter(args=>args[0]==='install').length,1)
})
test('書き込み失敗時にエラーを返し、終了制限を解除する',async()=>{
  const m=mock({fail:true})
  assert.deepEqual(await m.send('local','COM7'),{error:'書き込み中断'})
  assert.equal(m.api.beforeClose(),true)
  assert.equal(m.bar.at(-1),-1)
  m.close();m.changed()
  assert.equal(await m.send('local','COM7'),null)
})
