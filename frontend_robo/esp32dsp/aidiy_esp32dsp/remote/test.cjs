const test=require('node:test'), assert=require('node:assert/strict')
const p=require('./ble.js')
function simulated({cap=128, corrupt=false, afterWrite=()=>{},lostAck=false,legacy=false}={}){
  let size,mode,crc,state=0,pos=0,buffer,stops=0
  const offsets=[]
  const status={readValue:async()=>{const raw=new Uint8Array(4);raw[0]=p.VERSION;raw[1]=state;new DataView(raw.buffer).setUint16(2,pos,true);return new DataView(raw.buffer)}}
  const writer={writeValueWithResponse:async raw=>{
    if(raw.length>cap)throw Error('ATT MTU')
    const view=new DataView(raw.buffer,raw.byteOffset,raw.byteLength)
    if(raw[0]===1){size=view.getUint16(2,true);crc=view.getUint32(4,true);mode=raw[1];state=legacy&&mode>6?4:1;pos=0;buffer=new Uint8Array(size)}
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
    const mock=simulated({cap,legacy:true}),bytes=Uint8Array.from({length:p.modeSize(mode).length},(_,i)=>i%251)
    const progress=[];await p.send({...mock,mode,bytes,progress:(n,total,rows)=>{assert.equal(rows,0);progress.push([n,total])}})
    assert.deepEqual(mock.result().buffer,bytes);assert.equal(mock.result().state,3)
    assert.equal(mock.result().mode,mode)
    assert.deepEqual(progress.at(-1),[bytes.length,bytes.length]);assert.equal(new Set(mock.offsets).size,mock.offsets.length)
  }
})
test('画像は2行ごとに背景と文字を合成でき、最後の2行は照合後に表示する',async()=>{
  for(const cap of [20,128])for(const mode of [3,4]){
    const {width,height,length}=p.modeSize(mode)
    const bytes=Uint8Array.from({length},(_,i)=>(i*31+(i>>8))%256)
    const original=bytes.slice(),mock=simulated({cap}),visible=[]
    await p.send({...mock,mode,bytes,progress:(n,total,rows)=>{
      assert.equal(total,length)
      assert.equal(rows,Math.min(height-2,2*Math.floor((n-2)/(width*3/4))))
      if(rows!==visible.at(-1))visible.push(rows)
    }})
    assert.deepEqual(visible,Array.from({length:height/2},(_,i)=>2*i))
    const {buffer,mode:wire,state}=mock.result()
    assert.equal(wire,mode+4);assert.equal(state,3);assert.equal(buffer.length,28802)
    assert.deepEqual(bytes,original)
    assert.deepEqual(buffer.slice(0,2),bytes.slice(0,2))
    for(let i=0;i<height/2;i++){
      const dst=2+i*width*3/4,photo=2+i*width/2,mask=19202+i*width/4
      assert.deepEqual(buffer.slice(dst,dst+width/2),bytes.slice(photo,photo+width/2))
      assert.deepEqual(buffer.slice(dst+width/2,dst+width*3/4),bytes.slice(mask,mask+width/4))
    }
  }
})
test('新しい画像方式を開始時に拒否された場合だけ従来の方式へ戻す',async()=>{
  for(const legacy of [true,false]){
    const starts=[]
    const mock=simulated({legacy,corrupt:!legacy,afterWrite:raw=>{if(raw[0]===1)starts.push(raw[1])}})
    const sending=p.send({...mock,mode:4,bytes:new Uint8Array(28802)})
    if(legacy)await sending
    else await assert.rejects(sending,/照合/)
    assert.deepEqual(starts,legacy?[8,4]:[8])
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
test('本体操作中は表示済みにせず、表示へ戻る方法を案内する',async()=>{
  const mock=simulated()
  const busy={readValue:async()=>new DataView(Uint8Array.of(p.VERSION,5,0,0).buffer)}
  for(const [mode,n] of [[5,16],[2,9604],[4,28802]]){
    await assert.rejects(p.send({...mock,status:busy,mode,bytes:new Uint8Array(n)}),/メニュー.*表示へ.*3回タップ/)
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
test('BLE広告と接続後の種別はGeneric Displayで、PCの検索用UUIDと完全な機器名を維持する',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const ino=fs.readFileSync(path.join(__dirname,'../firmware/esp32dsp/esp32dsp.ino'),'utf8')
  assert.ok(ino.includes('SERVICE_UUID[]="'+p.SERVICE+'"'))
  assert.match(ino,/DISPLAY_APPEARANCE\s*=\s*0x0140\s*;/)
  const setup=ino.slice(ino.indexOf('void setup()'),ino.indexOf('void loop()'))
  for(const call of ['ble_svc_gap_device_appearance_set(DISPLAY_APPEARANCE)',
    'setConnectableMode(BLE_GAP_CONN_MODE_UND)','setDiscoverableMode(BLE_GAP_DISC_MODE_GEN)',
    'ads->setAppearance(DISPLAY_APPEARANCE)','ads->addServiceUUID(SERVICE_UUID)',
    'ads->enableScanResponse(true)','scanResponse.setName(DEVICE_NAME)','ads->setScanResponseData(scanResponse)','ads->start()']){
    assert.ok(setup.includes(call),call)
  }
  const check=ino.match(/static void checkAdvertising\([^)]*\)\s*\{([\s\S]*?)\n\}/)[1]
  assert.match(check,/!bleReady/)
  assert.match(check,/ads->isAdvertising\(\)/)
  assert.ok(check.includes('idle=displayLink.idle()'))
  assert.match(check,/if\(idle&&!NimBLEDevice::getServer\(\)->getConnectedCount\(\)\)/)
  assert.ok(ino.includes('checkAdvertising(millis())'))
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

test('縦表示の手動送信後も、再起動時は内容を復元して横表示でプレビュー・自動送信する',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
  const renderer=['../../../protocol/robo_logs.js','../../../desktop/log-panel.js','remote.js']
    .map(name=>fs.readFileSync(path.join(__dirname,name),'utf8')).join('\n')
  const fontData=await require('./fonts.cjs').load()
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQIHWP4DwABBAEAIKgedQAAAABJRU5ErkJggg=='
  const flush=()=>new Promise(resolve=>setImmediate(resolve))
  function boot(saved){
    const control=(props={})=>Object.assign(new EventTarget(),{dataset:{},children:[],
      showModal(){this.open=true},close(){this.open=false;this.dispatchEvent(new Event('close'))},
      append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},...props})
    const landscape=control({value:'landscape',checked:true}),portrait=control({value:'portrait',checked:false})
    const input=[landscape,portrait], fields=new Map(),canvases=[],bands=[]
    function canvas(){
      return control({getContext(){return {putImageData(data,...region){if(region.length===6)bands.push(region.slice(2))},fillRect(){},fillText(){},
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
    const document={fonts:new Set(),getElementById:field,querySelector:()=>input.find(item=>item.checked),
      querySelectorAll:selector=>selector.includes('data-window')?[]:input,
      createElement:()=>{const item=canvas();canvases.push(item);return item}}
    const writes=[],saves=[],gatt={connected:false,async connect(){this.connected=true;return this},
      disconnect(){this.connected=false},async getPrimaryService(){return {getCharacteristic:async uuid=>{
        if(uuid===p.LOG && options.log)return options.log
        return {readValue:async()=>new DataView(Uint8Array.of(p.VERSION,0,0,0).buffer)}
      }}}}
    const options={wait:null,fail:false}
    const api={本体更新案内(){},終了前(){},内蔵フォント:async()=>fontData,表示復元:async()=>saved,表示保存:async value=>saves.push(value)}
    api.ログ保存=async rows=>{options.savedLog=rows;return 'saved'}
    vm.runInNewContext(renderer,{document,window:{リモコン:api},navigator:{bluetooth:{}},
      FontFace:class{async load(){return this}},esp32dsp_text:require('./text.js'),
      setupRoboPicker:()=>async(_,request)=>{
        options.search=structuredClone(request)
        return {gatt,addEventListener(){}}
      },esp32dsp_protocol:{...p,send:async request=>{
        writes.push(request.mode)
        options.progress?.(request.progress)
        if(options.wait)await options.wait
        if(options.fail)throw Error('fixture')
      }}, ImageData:class{constructor(data,w,h){Object.assign(this,{data,w,h})}},
      setTimeout,clearTimeout,AbortController,Blob,atob,btoa,TextEncoder,TextDecoder,
      createImageBitmap:async()=>({width:16,height:16,close(){}})})
    return {field,landscape,portrait,writes,saves,options,bands}
  }
  const app=boot(null)
  await flush()
  assert.equal(app.field('connect').disabled,false)
  assert.equal(app.landscape.checked,true)
  assert.equal(app.field('log-open').disabled,true)
  let logReads=0
  app.options.log={
    async writeValueWithResponse(data){assert.ok(data.length===20 || data.length===1 && data[0]===1)},
    async readValue(){return new TextEncoder().encode(JSON.stringify({page:1,next:null,entries:[
      {時刻:++logReads,レベル:'INFO',機器名:'本体',イベント:'接続初期化'}]}))}
  }
  assert.equal(app.field('draft-size').textContent,'横 · 320 × 240')
  await app.field('connect').onclick()
  assert.deepEqual(app.options.search,{filters:[{services:[p.SERVICE]}]})
  assert.deepEqual(app.writes,[6]);assert.deepEqual(app.saves,[])
  const click=id=>app.field(id).onclick({isTrusted:true})
  const load=click('log-open')
  assert.equal(app.field('send').disabled,true)
  await click('send')
  await load
  assert.equal(app.field('log-rows').children.length,1)
  await click('log-reload');await click('log-save')
  assert.equal(app.options.savedLog[0].時刻,2)
  assert.deepEqual(app.writes,[6])
  await click('log-close')
  assert.equal(app.field('send').disabled,false)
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
  assert.equal(app.saves[0].scene.orientation,'portrait')
  assert.equal(app.saves[0].frame.mode,3)
  app.options.fail=true
  // 送信中は右枠の受信済みの行だけが変わり、照合エラー時に直前の縦表示へ戻る。
  app.landscape.checked=true;app.portrait.checked=false
  app.field('image').onchange();await flush()
  app.options.progress=progress=>{
    progress(125,28802,0)
    assert.equal(app.field('sent').width,240)
    progress(250,28802,2);progress(375,28802,2);progress(500,28802,4)
    assert.deepEqual(app.bands,[[0,0,320,2],[0,2,320,2]])
    assert.equal(app.field('sent').width,320)
    assert.match(app.field('sent-size').textContent,/転送中/)
  }
  await app.field('send').onclick()
  assert.match(app.field('detail').textContent,/fixture/)
  assert.equal(app.field('sent-size').textContent,'縦 · 240 × 320')
  assert.equal(app.field('sent').width,240)
  assert.equal(app.saves.length,1)
  const restarted=boot(app.saves[0])
  await flush()
  assert.equal(restarted.field('message').value,'保存する文')
  assert.equal(restarted.field('image-name').textContent,'色.png')
  assert.equal(restarted.field('font-size').value,'42')
  assert.equal(restarted.landscape.checked,true)
  assert.equal(restarted.portrait.checked,false)
  assert.equal(restarted.field('draft-size').textContent,'横 · 320 × 240')
  assert.equal(restarted.field('sent').hidden,true)
  const firstFailed=boot(app.saves[0])
  await flush()
  firstFailed.options.progress=progress=>progress(250,28802,2)
  firstFailed.options.fail=true
  await firstFailed.field('connect').onclick()
  assert.equal(firstFailed.field('sent').hidden,true)
  assert.equal(firstFailed.field('product-view').hidden,false)
  assert.equal(firstFailed.field('sent-size').textContent,'未表示')
  assert.deepEqual(firstFailed.saves,[])
  await restarted.field('connect').onclick()
  assert.deepEqual(restarted.writes,[4])
  assert.equal(restarted.field('sent-size').textContent,'横 · 320 × 240')
  assert.deepEqual(restarted.saves,[])
  assert.equal(app.saves[0].scene.orientation,'portrait')
  assert.equal(restarted.field('product-view').hidden,true)
  await restarted.field('connect').onclick()
  assert.equal(restarted.field('product-view').hidden,false)
  assert.equal(restarted.field('sent').hidden,true)
})

test('入力プレビューと本体表示が上段、編集欄は下段、送信ボタンは案内と進捗の右端',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
  const left=html.indexOf('id="preview"'),right=html.indexOf('id="sent"'),connect=html.indexOf('id="connect"')
  const editor=html.indexOf('id="editor-controls"')
  assert.ok(left>0&&left<right&&right<connect&&connect<editor)
  assert.match(html.slice(right,editor),/id="connect"[\s\S]*?<\/section>/)
  assert.match(html,/id="product-image".*?src="assets\/ideaspark-esp32-touch.svg"/)
  assert.match(html,/<input[^>]*name="orientation"[^>]*value="landscape"[^>]*checked/)
  assert.doesNotMatch(html,/<input[^>]*name="orientation"[^>]*value="portrait"[^>]*checked/)
  const bar=html.match(/<div class="send-bar">([\s\S]*?)<\/div>/)
  assert.deepEqual([...bar[1].matchAll(/id="([^"]+)"/g)].map(match=>match[1]),['detail','progress','log-open','send'])
})

test('PCのメーカー資料は付属カードのURL、横向きの待受はAiDiyのURLとQR。送信文には入れない',()=>{
  const fs=require('node:fs'),path=require('node:path')
  const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
  const url=read('../../0_hardware/Document.txt').trim().split(/\s+/).at(-1)
  assert.equal(url,'www.github.com/GJKJ/ESP3228LCD')
  const html=read('index.html')
  const product=html.match(/<div id="product-view">([\s\S]*?)<\/div>/)
  assert.ok(html.indexOf('id="sent-title"')<product.index)
  assert.match(product[1],/id="product-image"[\s\S]*data-window="メーカー資料"/)
  const link=html.match(/<button[^>]+data-window="メーカー資料"[^>]*>([\s\S]*?)<\/button>/)
  assert.ok(link?.[1].includes(url))
  assert.match(html,/<textarea[^>]+id="message"[^>]*>Hello World!<\/textarea>/)
  const sketch=read('../firmware/esp32dsp/esp32dsp.ino')
  const idle=sketch.match(/static void idleScreen\([^)]*\)\s*\{([\s\S]*?)\n\}/)
  assert.ok(idle?.[1].includes('panel.orient(tft,true)'))
  assert.ok(idle?.[1].includes('drawBoot(panel.view,y,aidiy_boot_logo,DEVICE_NAME,status,photos,problem)'))
  const boot=read('../firmware/esp32dsp/boot.h')
  assert.ok(boot.includes('PROJECT_URL[]="https://github.com/Monjyu1101/AiDiy2027"'))
  assert.ok(boot.includes('PROJECT_QR[29]'))
  assert.ok(!boot.includes(url))
})

test('ログ特性は時刻を合わせ、応答付きでページを選び、同じ接続から読む',async()=>{
  const writes=[]
  let index=0,current=true
  const c={
    async writeValueWithResponse(bytes){writes.push(Buffer.from(bytes));if(bytes.length===1)index=bytes[0]},
    async readValue(){
      const row={時刻:index,レベル:'INFO',機器名:'表示装置',イベント:'表示完了'}
      return new TextEncoder().encode(JSON.stringify({page:index,entries:[row],next:index===1?2:null}))
    }
  }
  const service={async getCharacteristic(uuid){assert.equal(uuid,p.LOG);return c}}
  const session=await p.logSession(service,()=>current)
  assert.match(writes[0].toString(),/^LT\d{13}[+-]\d{3}#$/)
  const rows=await session.getLogs()
  assert.deepEqual(rows.map(v=>v.時刻),[1,2])
  assert.deepEqual(writes.slice(1).map(b=>[...b]),[[1],[2]])
  c.readValue=async()=>new Uint8Array(481)
  await assert.rejects(session.getLogs(),/受信/)
  c.readValue=async()=>{current=false;return new Uint8Array(0)}
  await assert.rejects(session.getLogs(),/中止/)
  await assert.rejects(session.getLogs(),/切断/)
})
test('旧表示ファームはログだけ未対応。取得の中止後は残りのページを送らない',async()=>{
  const previous=await p.logSession({getCharacteristic:async()=>{throw new DOMException('旧版','NotFoundError')}},()=>true)
  await assert.rejects(previous.getLogs(),{code:'LOG_UNSUPPORTED'})
  let release,reads=0
  const c={writeValueWithResponse:async data=>{if(data.length===1)await new Promise(r=>{release=r})},
    readValue:async()=>{reads++}}
  const session=await p.logSession({getCharacteristic:async()=>c},()=>true)
  const job=session.getLogs()
  await assert.rejects(session.getLogs(),/取得中/)
  session.cancelLogs()
  release()
  await assert.rejects(job,/中止/)
  assert.equal(reads,0)
})
