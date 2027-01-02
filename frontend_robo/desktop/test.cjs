const {readFileSync,realpathSync} = require('node:fs')
const vm = require('node:vm')
const {EventEmitter} = require('node:events')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const assert = require('node:assert/strict')
const {test} = require('node:test')

function load(name, intercept, globals = {}) {
  const module = {exports:{}}
  vm.runInNewContext(readFileSync(path.join(__dirname,name),'utf8'),{
    require:key => Object.hasOwn(intercept,key) ? intercept[key] : key.startsWith('.') ? require(path.resolve(__dirname,path.dirname(name),key)) : require(key),
    module, __dirname:path.dirname(path.join(__dirname,name)), process, URL, console, ...globals
  },{filename:name})
  return module.exports
}

for (const kind of ['tinybit','piecar','esp32dsp']) test(kind+' uses the shared window, chooser and video-only permission rules',async()=>{
  const app = new EventEmitter()
  const ipcMain = new EventEmitter()
  ipcMain.handle = (name,fn) => ipcMain[name] = fn
  const records = {created:null,closed:0,pins:0,shown:0,quits:0,files:new Set(),opened:[]}
  Object.assign(app,{setName(){},setPath(){},commandLine:{appendSwitch(){}},requestSingleInstanceLock:()=>true,
    whenReady:()=>Promise.resolve(),quit:()=>records.quits++,exit(code){throw Error(String(code))}})
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super()
      records.created = this
      this.options = options
      this.webContents = Object.assign(new EventEmitter(),{
        mainFrame:{}, send:(...args)=>records.sent.push(args),
        getURL:()=>this.webContents.mainFrame.url, isCrashed:()=>false,
        isDestroyed:()=>false, setWindowOpenHandler(fn){this.open=fn},
        session:{
          setPermissionCheckHandler(fn){this.check=fn},
          setPermissionRequestHandler(fn){this.permission=fn}
        }
      })
    }
    async loadFile(entry){this.webContents.mainFrame.url=pathToFileURL(entry).href}
    show(){records.shown++}
    destroy(){records.closed++; this.emit('closed')}
    isDestroyed(){return false}
  }
  const prefix = './ウィンドウ/'
  records.sent=[]
  const launcher = Object.assign(new EventEmitter(),{pid:123,platform:'win32',connected:true,
    send(message,callback){records.launchMessage=message;callback()}})
  const {startDesktop}=load('main.cjs',{
    './piecar-speed.cjs':{readMotorPower:async(_,name)=>name},
    './bluetooth.cjs':{checkBluetooth:async()=> 'ready',checkPiecarPairing:async()=> 'unpaired',
      pairSelectedPiecar:async(id,signal)=>{records.paired=id;records.signal=signal;return 'paired'},
      pairSelectedTinybit:async(id,signal)=>{records.tinybit=id;records.signal=signal;return 'registered'},
      pairSelectedEsp32dsp:async(id,signal)=>{records.esp32dsp=id;records.signal=signal;return 'registered'}},
    electron:{app,ipcMain,BrowserWindow,screen:{getPrimaryDisplay:()=>({workAreaSize:{width:1200,height:800}})},
      shell:{openPath:file=>records.opened.push(file),openExternal:async url=>records.opened.push(url)}},
    'node:fs':{mkdirSync(){},writeFileSync(file){records.files.add(file)},rmSync(file){records.files.delete(file)}},
    [prefix+'最前面ピン.cjs']:{createWindowPins:()=>({register(){},toggle:()=>++records.pins})},
    [prefix+'長押し窓移動.cjs']:{attachNativeWindowMove(){}},
    [prefix+'パネル折り畳み.cjs']:{createPanelCollapse:()=>()=>({ok:true})},
    [prefix+'code-drag.cjs']:{createCodeDrag:()=>({forRecord:()=>({})})}
  },{setTimeout:fn=>fn(),AbortController,process:launcher})
  const deviceName = {tinybit:'AiDiy Tiny Bit',piecar:'AiDiy PieCar BT',esp32dsp:'AiDiy ESP32 Display'}[kind]
  const product = {piecar:'piecar',esp32dsp:'esp32dsp'}[kind]
  let guides = {}
  if (product) load(`../${product}/aidiy_${product}/remote/main.cjs`,{
    '../../../desktop/main.cjs':{startDesktop:({assemblyGuide,manufacturerGuide})=>{guides={assemblyGuide,manufacturerGuide}}}
  })
  startDesktop({kind,title:kind,appDir:__dirname,environment:path.join(__dirname,kind),guide:'guide',...guides,features:()=>({beginBluetooth:()=>true,endBluetooth(){},canPrepareSd:()=>true}),deviceMatches:d=>d.deviceName===deviceName})
  await new Promise(resolve=>setImmediate(resolve))
  const window=records.created, web=window.webContents
  assert.equal(ipcMain.listenerCount('BT記録'),kind==='piecar'?0:1)
  assert.equal(records.launchMessage,undefined)
  assert.equal(launcher.listenerCount('disconnect'),1)
  window.emit('ready-to-show')
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(records.shown,1)
  assert.equal(records.launchMessage.windowShown,true)
  assert.equal(launcher.listenerCount('disconnect'),0)
  launcher.connected=false
  launcher.emit('disconnect')
  assert.equal(records.quits,0)
  const sender={sender:web,senderFrame:web.mainFrame}
  const rogue={sender:web,senderFrame:{url:web.mainFrame.url}}
  assert.equal(window.options.webPreferences.sandbox,true)
  assert.equal(window.options.webPreferences.contextIsolation,true)
  assert.equal(window.options.webPreferences.nodeIntegration,false)
  assert.equal(web.open().action,'deny')
  assert.equal(await ipcMain['Bluetooth確認'](rogue),'unknown')
  assert.equal(await ipcMain['Bluetooth確認'](sender),'ready')
  for (const [key,model] of [['Tinybit速度','tinybit'],['PieCar速度','piecar']]) {
    if(kind!==model) assert.equal(ipcMain[key],undefined)
    else {
      assert.throws(()=>ipcMain[key](rogue),/Invalid window/)
      assert.equal(await ipcMain[key](sender),kind)
    }
  }
  if (kind === 'piecar') {
    assert.equal(await ipcMain['PieCarSDドライブ'](rogue),false)
    assert.equal(await ipcMain['PieCarSD書き込み'](rogue),false)
    assert.equal(await ipcMain['PieCarSD書き込み'](sender,'E:'),false)
  } else {
    assert.equal(ipcMain['PieCarSDドライブ'],undefined)
    assert.equal(ipcMain['PieCarSD書き込み'],undefined)
  }
  if (kind==='piecar') {
    assert.equal(await ipcMain['PieCar登録確認'](rogue),'unknown')
    assert.equal(await ipcMain['PieCar登録確認'](sender),'unpaired')
  } else assert.equal(ipcMain['PieCar登録確認'],undefined)
  ipcMain.emit('窓',rogue,'組み立て')
  ipcMain.emit('窓',rogue,'メーカー資料')
  ipcMain.emit('窓',sender,'https://example.invalid')
  assert.deepEqual(records.opened,[])
  ipcMain.emit('窓',sender,'説明')
  ipcMain.emit('窓',sender,'組み立て','https://example.invalid')
  ipcMain.emit('窓',sender,'メーカー資料','https://example.invalid')
  assert.deepEqual(records.opened,{
    tinybit:['guide'],
    piecar:['guide','https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/'],
    esp32dsp:['guide','https://github.com/GJKJ/ESP3228LCD'],
  }[kind])
  const opened=records.opened.length
  ipcMain.emit('窓',rogue,'Bluetooth設定')
  assert.equal(records.opened.length,opened)
  ipcMain.emit('窓',sender,'Bluetooth設定','https://example.invalid')
  assert.deepEqual(records.opened.slice(opened),process.platform==='win32'?['ms-settings:bluetooth']:[])
  let prevented=false
  web.emit('will-navigate',{preventDefault(){prevented=true}},'https://example.invalid')
  assert.equal(prevented,true)
  assert.equal(ipcMain['タイトル操作'](rogue,'固定切替'),false)
  assert.equal(ipcMain['タイトル操作'](sender,'固定切替'),1)
  const urls={isMainFrame:true,requestingUrl:web.mainFrame.url}
  let allowed
  web.session.permission(web,'media',value=>allowed=value,{...urls,mediaTypes:['video']})
  assert.equal(allowed,true)
  for (const details of [{...urls,mediaTypes:['audio','video']},{...urls,isMainFrame:false,mediaTypes:['video']},
    {...urls,requestingUrl:'https://example.invalid',mediaTypes:['video']}]) {
    web.session.permission(web,'media',value=>allowed=value,details)
    assert.equal(allowed,false)
  }
  const chosen=[]
  const devices=[{deviceName,deviceId:'ok'},{deviceName:'other',deviceId:'wrong'}]
  web.emit('select-bluetooth-device',{preventDefault(){}},devices,id=>chosen.push(id))
  assert.deepEqual(records.sent.at(-1)[1].map(d=>d.deviceId),['ok'])
  ipcMain.emit('決定',rogue,'ok')
  assert.deepEqual(chosen,[])
  ipcMain.emit('決定',sender,'wrong')
  assert.deepEqual(chosen,[''])
  if (kind==='piecar') assert.equal(await ipcMain.PieCar認証(sender,'wrong'),'cancelled')
  else assert.equal(ipcMain.PieCar認証,undefined)
  for(const product of ['tinybit','esp32dsp']){
    if(kind===product) assert.equal(await ipcMain[product+'認証'](sender,'wrong'),'cancelled')
    else assert.equal(ipcMain[product+'認証'],undefined)
  }
  web.emit('select-bluetooth-device',{preventDefault(){}},devices,id=>chosen.push(id))
  ipcMain.emit('決定',sender,'ok')
  assert.deepEqual(chosen,['','ok'])
  assert.equal(records.paired,undefined)
  assert.equal(records.esp32dsp,undefined)
  assert.equal(records.tinybit,undefined)
  if(kind!=='piecar') {
    const register = ipcMain[kind+'認証']
    assert.equal(await register(rogue),'cancelled')
    assert.equal(await register(sender,'wrong'),'registered')
    assert.equal(records[kind],'ok')
    assert.equal(await register(sender),'cancelled')
    assert.equal(records.signal.aborted,false)
    web.emit('select-bluetooth-device',{preventDefault(){}},devices,id=>chosen.push(id))
    ipcMain.emit('決定',sender,'ok')
    ipcMain.emit(kind+'接続確認終了',sender)
    assert.equal(await register(sender),'cancelled')
  }
  if(kind==='piecar') {
    assert.equal(await ipcMain.PieCar認証(rogue),'cancelled')
    assert.equal(await ipcMain.PieCar認証(sender,'wrong'),'paired')
    assert.equal(records.paired,'ok')
    assert.equal(await ipcMain.PieCar認証(sender),'cancelled')
    assert.equal(records.signal.aborted,false)
  }
  web.emit('select-bluetooth-device',{preventDefault(){}},devices,id=>chosen.push(id))
  window.emit('close',{preventDefault(){}})
  assert.equal(records.closed,1)
  assert.equal(chosen.at(-1),'')
  assert.equal(records.sent.at(-1)[0],'終了前')
  app.emit('will-quit')
  assert.equal(records.files.size,0)
})

test('パネルの Vue・状態・CSS は各機種の remote 内で完結し、画像も自機種から読む', () => {
  for (const kind of ['tinybit','piecar','esp32dsp']) {
    const product = realpathSync(path.resolve(__dirname,'..',kind))
    const remote = path.join(product,'aidiy_'+kind,'remote')
    const files = JSON.parse(readFileSync(path.join(remote,'build-manifest.json'),'utf8'))
    const sources = Object.keys(files).filter(file => ['App.vue','main.js','style.css'].includes(file) || file.startsWith('components/'))
    assert.ok(sources.includes('components/ウィンドウ/タイトルバー.vue'))
    assert.ok(sources.includes('components/機器選択/機器選択パネル.vue'))
    assert.ok(sources.includes('components/ログ/ログパネル.vue'))
    for (const file of sources) {
      const fullPath = realpathSync(path.join(remote,file))
      assert.ok(fullPath.startsWith(remote+path.sep),fullPath)
      const source = readFileSync(fullPath,'utf8')
      // Vue のビルド時にローカルの部品・スタイルを取り込む。機種間の相対 import も禁止。
      for (const [,spec] of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(?\s*|@import\s+)['"]([^'"]+)['"]/g)) {
        if (spec === 'vue') continue
        const target = realpathSync(path.resolve(path.dirname(fullPath),spec))
        assert.ok(target.startsWith(remote+path.sep),file+' → '+spec)
        assert.ok(sources.includes(path.relative(remote,target).replaceAll('\\','/')),spec)
      }
      // テンプレートの静的な画像は index.html からの相対パス。任意の製品写真も含む。
      for (const [,src] of source.matchAll(/\ssrc="([^"]+)"/g)) {
        assert.ok(path.resolve(remote,src).startsWith(product+path.sep),file+' → '+src)
      }
    }
  }
})

test('Tiny:bit と PieCar は製品紹介に同じ起動案内を表示する',()=>{
  const notes=['tinybit','piecar'].map(kind=>{
    const html=readFileSync(path.join(__dirname,'..',kind,'aidiy_'+kind,'remote','components','車体状況','車体状況パネル.vue'),'utf8')
    const note=html.match(/<span class="boot-note">([^]*?)<\/span>/)?.[1]
    assert.match(note,/起動時.*車輪.*<br>.*止まってから接続/)
    assert.doesNotMatch(html,/車輪を浮かせ|両輪を浮かせ/)
    return note
  })
  assert.equal(notes[0],notes[1])
})

test('shared preload only exposes Tiny:bit hardware-specific IPC in Tiny:bit',()=>{
  for (const kind of ['tinybit','piecar','esp32dsp']) {
    let exposed, wifi
    const ipcRenderer = new EventEmitter()
    load('preload.cjs',{electron:{
      contextBridge:{exposeInMainWorld:(name,api)=>{if(name==='piecar')wifi=api;else{assert.equal(name,'リモコン');exposed=api}}},
      ipcRenderer
    }},{process:{platform:'win32',argv:[`--robo-product=${kind}`]}})
    assert.equal(typeof exposed.機器一覧,'function')
    assert.equal(typeof exposed.Bluetooth確認,'function')
    assert.equal('BT記録' in exposed,kind!=='piecar')
    if(kind!=='piecar') {
      const sent=[]
      ipcRenderer.send=(...args)=>sent.push(args)
      exposed.BT記録('connect','device_selected')
      assert.deepEqual(sent,[['BT記録','connect','device_selected']])
    }
    assert.equal(typeof wifi?.connect,kind==='piecar'?'function':'undefined')
    assert.equal(typeof wifi?.btLog,kind==='piecar'?'function':'undefined')
    assert.equal(ipcRenderer.listenerCount('wifi:decodeSpeech'),kind==='piecar'?1:0)
    assert.equal('SDドライブ' in exposed,kind==='piecar')
    assert.equal('SD書き込み' in exposed,kind==='piecar')
    assert.equal('SD進捗' in exposed,kind==='piecar')
    assert.equal('PieCarBT終了' in exposed,kind==='piecar')
    assert.equal('PieCar登録確認' in exposed,kind==='piecar')
    assert.equal('PieCar認証' in exposed,kind==='piecar')
    assert.equal('PieCar認証中止' in exposed,kind==='piecar')
    assert.equal('本体登録' in exposed,kind!=='piecar')
    if(kind!=='piecar'){
      ipcRenderer.invoke=(...args)=>args
      ipcRenderer.send=(...args)=>args
      assert.deepEqual(exposed.本体登録('wrong'),[kind+'認証'])
      assert.deepEqual(exposed.接続確認終了('wrong'),[kind+'接続確認終了'])
    }
    assert.equal(typeof exposed.collapsePanel,'function')
    assert.equal('プログラム転送' in exposed,kind!=='piecar')
    assert.equal('Tinybit速度' in exposed,kind==='tinybit')
    assert.equal('PieCar速度' in exposed,kind==='piecar')
    assert.equal('音声準備' in exposed,kind==='tinybit')
  }
})

test('PieCarの合成音声はPCで鳴らさず、モノラル16 kHzのPCMへ変換して専用ポートへ返す',async()=>{
  const ipcRenderer=new EventEmitter()
  const rendered=[],closed=[]
  class OfflineAudioContext {
    constructor(...args){assert.deepEqual(args,[1,1,16000])}
    async decodeAudioData(data) {
      if(!data) throw Error('invalid')
      return {sampleRate:16000,numberOfChannels:2,length:4,
        getChannelData:n=>n ? [1,-1,0,1] : [1,-1,.5,-1]}
    }
  }
  load('preload.cjs',{electron:{contextBridge:{exposeInMainWorld(){}},ipcRenderer}},
    {process:{platform:'win32',argv:['--robo-product=piecar']},OfflineAudioContext})
  const [receive]=ipcRenderer.listeners('wifi:decodeSpeech')
  const port={postMessage(...args){rendered.push(args)},close(){closed.push(true)}}
  await receive({ports:[port]},new ArrayBuffer(1))
  await receive({ports:[port]},null)
  assert.equal(rendered[0].length,1)
  assert.deepEqual([...new Uint8Array(rendered[0][0])],[255,127,0,128,0,32,0,0])
  assert.deepEqual(rendered[1],[null])
  assert.equal(closed.length,2)
})

test('Windows LE capability probe is read-only and ignores unrecognized output',async()=>{
  let reply, failure
  const {checkBluetooth} = load('bluetooth.cjs',{
    'node:child_process':{execFile(file,args,options,complete){
      assert.match(file,/powershell\.exe$/i)
      assert.ok(options.windowsHide && options.timeout<10000)
      assert.match(args.at(-1),/IsLowEnergySupported/)
      assert.match(args.at(-1),/IsCentralRoleSupported/)
      assert.doesNotMatch(args.at(-1),/SetStateAsync|PairAsync|AdvertisementWatcher|Start-Service/)
      complete(failure,reply)
    }}
  },{process:{platform:'win32',env:{}}})
  for (const state of ['classic','absent','off','ready','no-central']) {
    reply=state+'\r\n'
    assert.equal(await checkBluetooth(),state)
  }
  reply='invalid'
  assert.equal(await checkBluetooth(),'unknown')
  failure=new Error('timeout')
  reply='classic'
  assert.equal(await checkBluetooth(),'unknown')
})

test('Windows pairing check only examines stored LE devices',async()=>{
  let reply
  const {checkPiecarPairing} = load('bluetooth.cjs',{
    'node:child_process':{execFile(file,args,options,complete){
      assert.match(args.at(-1),/GetDeviceSelectorFromPairingState\(\$true\)/)
      assert.match(args.at(-1),/System\.Devices\.Aep\.IsPaired/)
      assert.match(args.at(-1),/FindAllAsync\(\$selector, \$props, \$kind::AssociationEndpoint\)/)
      assert.match(args.at(-1),/\.Name -eq 'AiDiy PieCar BT' -and \$_\.Pairing\.IsPaired/)
      assert.doesNotMatch(args.at(-1),/PairAsync|UnpairAsync|AdvertisementWatcher/)
      complete(null,reply)
    }}
  },{process:{platform:'win32',env:{}}})
  for (reply of ['paired','unpaired','unknown']) assert.equal(await checkPiecarPairing(),reply)
  reply='unexpected'
  assert.equal(await checkPiecarPairing(),'unknown')
})

test('Windows は選択したアドレスと機種を照合し、3機種の Just Works を1回許可する',async()=>{
  let calls=0, result='paired',expected='AiDiy PieCar BT'
  const id='AA:BB:CC:DD:EE:FF'
  const {pairSelectedPiecar,pairSelectedEsp32dsp,pairSelectedTinybit}=load('bluetooth.cjs',{
    'node:child_process':{execFile(file,args,options,done){
      calls++
      assert.ok(options.windowsHide && options.timeout<90000)
      const body=args.at(-1)
      assert.ok(!args.join(' ').includes(id))
      assert.match(body,/FromBluetoothAddressAsync\(\$address\)/)
      assert.match(body,/\$device\.BluetoothAddress -ne \$address/)
      assert.deepEqual([...body.matchAll(/\$row\.Name -ne '([^']+)'/g)].map(m=>m[1]),[expected])
      assert.match(body,/\$row\.Pairing\.IsPaired[\s\S]*DevicePairingKinds\.ConfirmOnly, DevicePairingProtectionLevel\.Encryption\)/)
      assert.match(body,/request\.PairingKind == DevicePairingKinds\.ConfirmOnly[\s\S]*request\.DeviceInformation\.Id == id[\s\S]*IsNullOrEmpty\(request\.Pin\)[\s\S]*Interlocked\.CompareExchange[\s\S]*request\.Accept\(\)/)
      assert.match(body,/op\.Cancel\(\)/)
      assert.doesNotMatch(body,/UnpairAsync|ConfirmPin|ProvidePin|ProtectionLevel\.None/)
      return {stdin:{on(){},write(data){assert.equal(data,id+'\n');done(null,result)}}}
    }}
  },{process:{platform:'win32',env:{}}})
  for(const invalid of ['',{},null,'not an address',id+';exit']) assert.equal(await pairSelectedPiecar(invalid),'unknown')
  assert.equal(calls,0)
  for(result of ['paired','registered','cancelled','timeout','unavailable','mismatch','failed']) {
    assert.equal(await pairSelectedPiecar(id),result)
  }
  result='unexpected'
  assert.equal(await pairSelectedPiecar(id),'unknown')
  const {TINYBIT_NAME}=require('../tinybit/aidiy_tinybit/remote/ble.js')
  for(const [name,pair] of [['AiDiy ESP32 Display',pairSelectedEsp32dsp],[TINYBIT_NAME,pairSelectedTinybit]]){
    expected=name
    const prev=calls
    assert.equal(await pair(id+';exit'),'unknown')
    assert.equal(calls,prev)
    for(result of ['paired','registered','cancelled','timeout','unavailable','mismatch','failed','busy','authentication','denied','rejected']) {
      assert.equal(await pair(id),result)
    }
  }
})

test('Windows の ESP32 登録は中止を標準入力で通知し、遅れた承認結果を無視する',async()=>{
  const control=new AbortController()
  let calls=0,close=0
  const {pairSelectedEsp32dsp}=load('bluetooth.cjs',{
    'node:child_process':{execFile(file,args,options,done){
      calls++
      assert.equal(options.signal,undefined)
      assert.doesNotMatch(args.at(-1),/UnpairAsync|Restart-Service/)
      return {stdin:{on(){},write(){},end(){close++;done(null,'registered')}}}
    }}
  },{process:{platform:'win32',env:{}}})
  const start=()=>pairSelectedEsp32dsp('AA:BB:CC:DD:EE:FF',control.signal)
  const request=start()
  assert.equal(close,0)
  control.abort()
  assert.equal(await request,'cancelled')
  assert.equal(await start(),'cancelled')
  assert.equal(calls,1)
  assert.equal(close,1)
})

for (const kind of ['tinybit', 'piecar', 'esp32dsp']) {
  test(kind + ' の機器選択は通知だけで接続せず、明示選択と中止を区別する', async () => {
    const dir = path.join(__dirname, '..', kind, 'aidiy_' + kind, 'remote', 'components', '機器選択')
    const { 機器選択を作成 } = require(path.join(dir, '機器選択.mjs'))
    assert.match(readFileSync(path.join(dir, '機器選択パネル.vue'), 'utf8'), /:key="機器.deviceId"/)
    const choices = []
    const dialog = { open: false, showModal() { this.open = true }, close() { this.open = false } }
    let notify, resolve, reject, items
    const api = {
      機器一覧(fn) { notify = fn; return () => { notify = null } },
      機器選択(id) { choices.push(id); if (id) resolve(id); else reject(Error('cancelled')) },
    }
    const bluetooth = { requestDevice: () => new Promise((yes, no) => { resolve = yes; reject = no }) }
    const panel = 機器選択を作成(api, dialog, devices => { items = devices })
    const request = panel.選択(bluetooth, {})
    const devices = [{deviceName: 'Robo', deviceId: 'device-id'}]
    notify(devices)
    notify(devices)
    assert.deepEqual(items, devices)
    notify([])
    assert.deepEqual(items, [])
    assert.equal(dialog.open, true)
    assert.deepEqual(choices, [])
    notify([{deviceName: 'Next', deviceId: 'next-id'}])
    panel.決定(items[0].deviceId)
    assert.equal(await request, 'next-id')
    assert.equal(dialog.open, false)
    const next = panel.選択(bluetooth, {})
    request.cancel()
    assert.equal(dialog.open, true)
    next.cancel()
    await assert.rejects(next, /cancelled/)
    assert.equal(dialog.open, false)
    assert.deepEqual(choices, ['next-id', ''])
    panel.終了()
    assert.equal(notify, null)
  })
}
