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

test('表示設定と送信フレームの保存・復元、無効な保存を拒否',async t=>{
  const os=require('node:os'),path=require('node:path'),fs=require('node:fs/promises')
  const {createStore}=require('./scene-store.cjs')
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'esp32dsp-scene-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const store=createStore(home)
  assert.equal(await store.load(),null)
  const scene={orientation:'landscape',text:'Hello World!',background:'#012345',foreground:'#ffffff',
    fontSize:32,image:null,imageName:''}
  const saved={version:1,scene,frame:{mode:2,bytes:Buffer.alloc(p.modeSize(2).length).toString('base64')}}
  await store.save(saved)
  assert.deepEqual(await createStore(home).load(),saved)
  const file=path.join(home,'.aidiy','frontend_robo','esp32dsp-last-sent.json')
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),saved)
  const legacy=path.join(path.dirname(file),'esp32dev-last-sent.json')
  await fs.rename(file,legacy)
  assert.deepEqual(await createStore(home).load(),saved)
  await assert.rejects(fs.stat(file),{code:'ENOENT'},'旧版の読み込みだけでは新名で書き込まない')
  await store.save({...saved,scene:{...scene,text:'DSP'}})
  assert.equal((await store.load()).scene.text,'DSP','新名の設定を優先する')
  assert.deepEqual(JSON.parse(await fs.readFile(legacy,'utf8')),saved,'旧設定は変更しない')
  await store.save(saved)
  await assert.rejects(store.save({...saved,scene:{...scene,orientation:'portrait'}}))
  assert.deepEqual(await store.load(),saved)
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
    const control=(props={})=>({addEventListener(){},...props})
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
        return {readValue:async()=>new DataView(Uint8Array.of(2,0,0,0).buffer)}
      }}}}
    const options={wait:null,fail:false}
    const api={ペアリング開始(){},ペアリング終了(){},終了前(){},表示復元:async()=>saved,表示保存:async value=>saves.push(value)}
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
