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
    if(raw[0]===5){
      mode=raw[1];buffer=raw.slice(6);pos=buffer.length
      state=corrupt||p.crc32(buffer)!==view.getUint32(2,true)?4:3
    }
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
test('6〜526バイトの高速文字、短文1回、長文と小MTUの分割、描画確認とCRCエラー',async()=>{
  for(const cap of [20,128])for(const n of [6,14,16,30,122,124,126,526]){
    const writes=[],steps=[],mock=simulated({cap,afterWrite:raw=>writes.push(raw[0])})
    const bytes=Uint8Array.from({length:n},(_,i)=>i%251)
    await p.send({...mock,mode:6,bytes,progress:(done,total)=>steps.push([done,total])})
    assert.deepEqual(mock.result().buffer,bytes)
    assert.deepEqual(steps.at(-1),[n,n])
    assert.equal(mock.result().state,3)
    if(n+6<=cap)assert.deepEqual(writes,[5])
    else{assert.equal(writes[0],1);assert.equal(writes.at(-1),3)}
  }
  await assert.rejects(p.send({...simulated({corrupt:true}),mode:5,bytes:new Uint8Array(16)}),/照合/)
  for(const n of [0,5,7,527,528]){
    await assert.rejects(p.send({...simulated(),mode:5,bytes:new Uint8Array(n)}),/サイズ/)
  }
})
test('旧版のPIN入力フォームは持たず、暗号化した接続でのみ読み書きする',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  assert.doesNotMatch(html,/pinCode|pairForm|確認コード/)
  const ino=fs.readFileSync(path.join(__dirname,'../firmware/esp32dsp/esp32dsp.ino'),'utf8')
  assert.doesNotMatch(ino,/onPassKeyDisplay|pinCode|isAuthenticated|_AUTHEN/)
  for(const token of ['setSecurityAuth(true,false,true)','BLE_HS_IO_NO_INPUT_OUTPUT','info.isEncrypted()','WRITE_ENC','READ_ENC']){
    assert.ok(ino.includes(token))
  }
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
test('タッチメニューとゲームの間は表示済みにせず、3回タップの案内を出す',async()=>{
  const mock=simulated()
  const busy={readValue:async()=>new DataView(Uint8Array.of(p.VERSION,5,0,0).buffer)}
  for(const [mode,n] of [[5,16],[2,9604],[4,28802]]){
    await assert.rejects(p.send({...mock,status:busy,mode,bytes:new Uint8Array(n)}),/3回タップ/)
  }
  assert.equal(mock.offsets.length,0)
})
test('Bluetoothの選択候補は本体の機器名と完全に一致するものだけ',()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
  let desktop
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'main.cjs'),'utf8'),{
    __dirname,require:name=>name==='node:path'?path:{startDesktop:options=>{desktop=options}}
  })
  const name='AiDiy ESP32 Display'
  const names=[name,'AiDiy ESP32',name+' 2',name.toLowerCase(),'AiDiy PieCar BT','']
  assert.deepEqual(names.filter(deviceName=>desktop.deviceMatches({deviceName})),[name])
  assert.equal(desktop.title,name+' Control')
  assert.equal(desktop.guide,path.resolve(__dirname,'../_index.html'))
  assert.ok(fs.existsSync(desktop.guide))
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  assert.equal(html.match(/<title>(.*?)<\/title>/)[1],desktop.title)
  assert.equal(html.match(/<strong>(.*?)<\/strong>/)[1].replace(/<\/?b>/g,''),desktop.title)
  const ino=fs.readFileSync(path.join(__dirname,'../firmware/esp32dsp/esp32dsp.ino'),'utf8')
  assert.ok(ino.includes('DEVICE_NAME[]="'+name+'"'))
  assert.ok(ino.includes('#include <esp32-hal-alloc-ble-mem.h>'))
  assert.ok(ino.includes('if(!NimBLEDevice::init(DEVICE_NAME))'))
  assert.ok(ino.indexOf('NimBLEDevice::init(')<ino.indexOf('NimBLEDevice::setMTU('))
  for(const method of ['NimBLEDevice::init','scanResponse.setName','tft.drawCentreString']){
    assert.ok(ino.includes(method+'(DEVICE_NAME'))
  }
})
test('自分の一覧で選んだ機器に限りJust Worksを1回許可し、PIN要求は断る',t=>{
  const {install}=require('./pairing.cjs')
  if(!['win32','linux'].includes(process.platform))return
  let handler,listener
  const sent=[],answers=[],frame={}
  const main={senderFrame:frame},device={deviceId:'chosen',deviceName:'AiDiy ESP32 Display'}
  const feature=install({win:{isDestroyed:()=>false},web:{mainFrame:frame,session:{setBluetoothPairingHandler(fn){handler=fn}}},
    ipcMain:{on(_name,fn){listener=fn}},send:(...args)=>sent.push(args),trusted:event=>event.senderFrame===frame})
  const ask=(overrides,allowed=false)=>{
    handler({pairingKind:'confirm',frame,deviceId:device.deviceId,...overrides},answer=>answers.push(answer))
    assert.deepEqual(answers.pop(),{confirmed:allowed})
  }
  ask({})
  feature.onBluetoothChoice(device);ask({frame:{}});ask({deviceId:'other'})
  listener({});ask({deviceId:'\u2066'+device.deviceName+'\u2069'},true);ask({})
  feature.onBluetoothChoice(device);ask({},true)
  for(const pairingKind of ['providePin','confirmPin']){
    feature.onBluetoothChoice(device);ask({pairingKind});ask({})
  }
  assert.deepEqual(sent,[['esp32dsp本体更新案内'],['esp32dsp本体更新案内']])
  feature.onBluetoothChoice(device);listener(main);ask({})
  feature.onBluetoothChoice(device);feature.dispose();ask({})
  feature.onBluetoothChoice(device);feature.onBluetoothChoice(undefined);ask({})
  const now=Date.now();feature.onBluetoothChoice(device);t.mock.method(Date,'now',()=>now+46000);ask({})
})

test('表示設定と送信フレームの保存・復元、無効な保存を拒否',async t=>{
  const os=require('node:os'),path=require('node:path'),fs=require('node:fs/promises')
  const {createStore}=require('./scene-store.cjs')
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'esp32dsp-scene-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const store=createStore(home)
  const file=path.join(home,'.aidiy','frontend_robo','esp32dsp-last-sent.json')
  const lookup=t.mock.method(fs,'lstat')
  assert.equal(await store.load(),null)
  assert.deepEqual(lookup.mock.calls.map(call=>call.arguments[0]),[file])
  lookup.mock.restore()
  const scene={orientation:'landscape',text:'Hello World!',background:'#012345',foreground:'#ffffff',
    fontSize:32,image:null,imageName:''}
  const saved={version:1,scene,frame:{mode:2,bytes:Buffer.alloc(p.modeSize(2).length).toString('base64')}}
  await store.save(saved)
  assert.deepEqual(await createStore(home).load(),saved)
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),saved)
  const updated={...saved,scene:{...scene,text:'DSP'}}
  await store.save(updated)
  await assert.rejects(store.save({...saved,scene:{...scene,orientation:'portrait'}}))
  assert.deepEqual(await store.load(),updated)
  await fs.writeFile(file,'not JSON')
  await assert.rejects(store.load())
})
test('表示保存・復元 IPC は製品のメイン画面だけに許可',()=>{
  const handlers=new Map(), calls=[]
  require('./scene-store.cjs').install({
    ipcMain:{handle:(name,handler)=>handlers.set(name,handler)},
    trusted:event=>event==='own-window',
  },{load:()=>calls.push('load'),save:value=>calls.push(value)})
  assert.throws(()=>handlers.get('esp32dsp表示復元')('foreign-window'))
  assert.throws(()=>handlers.get('esp32dsp表示保存')('foreign-window',{}))
  handlers.get('esp32dsp表示復元')('own-window')
  handlers.get('esp32dsp表示保存')('own-window','saved')
  assert.deepEqual(calls,['load','saved'])
})

test('画面初期値・接続時の自動送信・手動送信時点の保存と再起動',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
  const renderer=fs.readFileSync(path.join(__dirname,'remote.js'),'utf8')
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQIHWP4DwABBAEAIKgedQAAAABJRU5ErkJggg=='
  const flush=async()=>{for(let n=0;n<12;n++)await Promise.resolve()}
  function boot(saved){
    const control=(props={})=>({dataset:{},addEventListener(){},...props})
    const landscape=control({value:'landscape',checked:true}),portrait=control({value:'portrait',checked:false})
    const input=[landscape,portrait], fields=new Map(),canvases=[]
    function canvas(){
      return control({getContext(){return {putImageData(data){this.shown=data},fillRect(){},fillText(){},
        drawImage(){},measureText(text){return {width:text.length*8}},
        getImageData(_x,_y,w,h){return {data:new Uint8ClampedArray(w*h*4)}}}},toDataURL:()=>`data:image/png;base64,${png}`})
    }
    const field=id=>{
      if(!fields.has(id))fields.set(id,['sent','preview'].includes(id)?canvas():control())
      return fields.get(id)
    }
    Object.assign(field('message'),{value:'Hello World!'})
    Object.assign(field('background'),{value:'#000000'})
    Object.assign(field('foreground'),{value:'#ffffff'})
    const font=field('font-size');Object.defineProperty(font,'valueAsNumber',{get(){return Number(font.value)}})
    font.value='28';field('sent').hidden=true
    const document={getElementById:field,querySelector:()=>input.find(item=>item.checked),
      querySelectorAll:selector=>selector.includes('data-window')?[]:input,
      createElement:()=>{const item=canvas();canvases.push(item);return item}}
    const writes=[],saves=[],gatt={connected:false,async connect(){this.connected=true;return this},
      disconnect(){this.connected=false},async getPrimaryService(){return {getCharacteristic:async()=>{
        return {readValue:async()=>new DataView(Uint8Array.of(p.VERSION,0,0,0).buffer)}
      }}}}
    const options={wait:null,fail:false}
    const api={本体更新案内(){},終了前(){},表示復元:async()=>saved,表示保存:async value=>saves.push(value)}
    vm.runInNewContext(renderer,{document,window:{リモコン:api},navigator:{bluetooth:{}},
      setupRoboPicker:()=>async()=>({gatt,addEventListener(){}}),esp32dsp_protocol:{...p,send:async request=>{
        writes.push(request.mode)
        if(options.wait)await options.wait
        if(options.fail)throw Error('fixture')
      }}, ImageData:class{constructor(data,w,h){Object.assign(this,{data,w,h})}},
      setTimeout,clearTimeout,AbortController,Blob,atob,btoa,
      createImageBitmap:async()=>({width:16,height:16,close(){}})})
    return {field,landscape,portrait,writes,saves,options}
  }
  const app=boot(null)
  await flush()
  assert.equal(app.field('connect').disabled,false)
  await app.field('connect').onclick()
  assert.deepEqual(app.writes,[2]);assert.deepEqual(app.saves,[])
  assert.match(app.field('sent-size').textContent,/320 × 240/)
  app.field('image').files=[{type:'image/png',name:'色.png',size:100}]
  app.field('image').onchange();await flush()
  app.landscape.checked=false;app.portrait.checked=true
  // Remote normally rebuilds on DOM input; firing font change takes the same path.
  app.field('message').value='保存する文'
  app.field('font-size').value='42'
  // Loading a replacement image triggers an update after the same input values.
  app.field('image').onchange();await flush()
  let resolve
  app.options.wait=new Promise(r=>{resolve=r})
  const send=app.field('send').onclick()
  app.field('message').value='まだ送ってない文'
  resolve();await send
  assert.equal(app.saves[0].scene.text,'保存する文')
  assert.equal(app.saves[0].scene.image,png)
  assert.equal(app.saves[0].scene.fontSize,42)
  assert.equal(app.saves[0].frame.mode,3)
  app.options.fail=true
  await app.field('send').onclick()
  assert.equal(app.saves.length,1)
  const restarted=boot(app.saves[0])
  await flush()
  assert.equal(restarted.field('message').value,'保存する文')
  assert.equal(restarted.field('image-name').textContent,'色.png')
  assert.equal(restarted.portrait.checked,true)
  assert.equal(restarted.field('sent').hidden,true)
  await restarted.field('connect').onclick()
  assert.deepEqual(restarted.writes,[3])
  assert.match(restarted.field('sent-size').textContent,/240 × 320/)
  assert.equal(restarted.field('product-image').hidden,true)
  await restarted.field('connect').onclick()
  assert.equal(restarted.field('product-image').hidden,false)
  assert.equal(restarted.field('sent').hidden,true)
})

test('入力プレビューと本体表示が上段、接続は右、編集欄は下段',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  const left=html.indexOf('id="preview"'),right=html.indexOf('id="sent"'),connect=html.indexOf('id="connect"')
  const editor=html.indexOf('id="editor-controls"')
  assert.ok(left>0&&left<right&&right<connect&&connect<editor)
  assert.match(html.slice(right,editor),/id="connect"[\s\S]*?<\/section>/)
  assert.match(html,/id="product-image".*?src="assets\/ideaspark-esp32-touch.svg"/)
})

test('付属カードのURLをPCのメーカー資料と本体の待受に残し、送信文には入れない',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
  const url=read('../../0_hardware/Document.txt').trim().split(/\s+/).at(-1)
  assert.equal(url,'www.github.com/GJKJ/ESP3228LCD')
  const html=read('index.html')
  const link=html.match(/<button[^>]+data-window="メーカー資料"[^>]*>([\s\S]*?)<\/button>/)
  assert.ok(link?.[1].includes(url))
  assert.match(html,/<textarea[^>]+id="message"[^>]*>Hello World!<\/textarea>/)
  const sketch=read('../firmware/esp32dsp/esp32dsp.ino')
  const idle=sketch.match(/static void idleScreen\([^)]*\)\s*\{([\s\S]*?)\n\}/)
  assert.ok(idle?.[1].includes('drawCentreString("'+url+'"'))
})
