const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { stripTypeScriptTypes } = require('node:module')
const vm = require('node:vm')
const { 車体, TINYBIT_NAME } = require('./ble.js')
const { ステップ操作 } = require('./step.js')
const { JPEG抽出, 接続先 } = require('./camera.cjs')
const { 同じネットワーク, 診断結果 } = require('./environment.cjs')

test('本体の GAP 名と広告の完全名をリモコンの検索名に合わせる',()=>{
  const cpp=readFileSync(join(__dirname,'../firmware/appearance.cpp'),'utf8')
  assert.equal(TINYBIT_NAME,'AiDiy Tiny Bit')
  const pxt=JSON.parse(readFileSync(join(__dirname,'../firmware/pxt.json'),'utf8'))
  const config=pxt.yotta.config['microbit-dal'].bluetooth
  assert.equal(config.open,0)
  assert.equal(config.whitelist,0)
  assert.equal(config.security_level,'SECURITY_MODE_ENCRYPTION_NO_MITM')
  assert.equal(cpp.match(/deviceName\[\] = "([^"]+)"/)?.[1],TINYBIT_NAME)
  assert.match(cpp,/sd_ble_gap_device_name_set\(&writeAccess, deviceName,[\s\S]+BLE_ADVDATA_FULL_NAME[\s\S]+ble_advdata_encode/)
  // Flags、Appearance、完全名の形式・長さを含めて 31 バイト以内。
  assert.ok(3+4+2+Buffer.byteLength(TINYBIT_NAME)<=31)
})

test('起動診断はカメラへの接続なしで IPv4 とネットマスクを確認する',()=>{
  const 一覧 = {wifi:[{family:'IPv4',address:'192.168.4.30',netmask:'255.255.255.0',internal:false}]}
  assert.equal(同じネットワーク('192.168.4.1',一覧),true)
  assert.equal(同じネットワーク('192.168.4.30',一覧),false)
  assert.equal(同じネットワーク('192.168.5.1',一覧),false)
  assert.equal(同じネットワーク('192.168.4.1',{}),false)
  assert.equal(同じネットワーク('localhost',一覧),null)
})

test('USB が応答しない場合も完了した PC 側の診断を残す',()=>{
  const pc = JSON.stringify({Python:'3.14.10',Tk:'9.0',複合版:true})
  assert.deepEqual(診断結果(pc+'\r\n{"USB"'),JSON.parse(pc))
  assert.equal(診断結果(pc+'\n{"USB":"未接続"}\n').USB,'未接続')
  assert.deepEqual(診断結果(''),{})
})

test('カメラにはプライベート IPv4 の映像取得だけを許可する', () => {
  assert.deepEqual(接続先('192.168.4.1'), {hostname:'192.168.4.1',port:81,path:'/stream',agent:false})
  for (const ip of ['127.0.0.1','8.8.8.8','192.168.4.1:8888','10.999.0.1','localhost']) assert.throws(() => 接続先(ip))
})

test('分割された JPEG と複数フレームを取り出す', () => {
  const frames = []
  const add = JPEG抽出(x => frames.push(x.toString('hex')))
  for (const x of ['1234ff','d8ab','ff','d9abcdffd81234ffd9']) add(Buffer.from(x,'hex'))
  assert.deepEqual(frames,['ffd8abffd9','ffd81234ffd9'])
})

function 送信文(bytes) {
  const cmd = new TextDecoder().decode(bytes)
  if (!cmd.startsWith('?')) return cmd
  assert.match(cmd,/^\?\d{13}[+-]\d{3}#$/)
  assert.equal(bytes.length,19)
  return '?#'
}

test('応答が分割されても接続し、滞留している移動指令より停止を優先する',async t => {
  // 模擬機体は定期通知を送らない。PC の処理待ちを通信断として判定しない。
  t.mock.timers.enable({apis:['setInterval']})
  const car = new 車体(msg=>assert.fail(msg))
  car.出力率=['30','60','90']
  const sent = []
  let unblock
  const rx = {properties:{indicate:true},addEventListener(){},async startNotifications(){}}
  const tx = {properties:{write:true},async writeValueWithResponse(data){
    sent.push(送信文(data))
    if (sent.length === 1) {
      car.受信(Buffer.from('C3#C4#C5#C6#H'))
      car.受信(Buffer.from('G#TB'))
      car.受信(Buffer.from('9#VO'))
      car.受信(Buffer.from('1#OK#'))
    } else if (sent.length === 2) car.受信(Buffer.from('V4#'))
    else if (sent.length === 3) car.受信(Buffer.from('WHEEL,ON#'))
    else if (sent.length === 4) car.受信(Buffer.from('XK#'))
    else if (sent.length === 5) await new Promise(done => { unblock = done })
  }}
  const gatt = {async connect(){return this},async getPrimaryService(){return this},async getCharacteristics(){return [rx,tx]}}
  try {
    assert.equal(car.送る({方向:'F',速度:'1',単発:true}),false)
    await car.接続({gatt,addEventListener(){}})
    assert.equal(car.送る('A1#'),false)
    assert.equal(car.送る('L#'),false)
    assert.equal(car.送る('M#'),false)
    assert.equal(car.送る({方向:'F',速度:'1',単発:true}),true)
    assert.equal(car.送る({方向:'L',速度:'2',単発:true}),false)
    car.送る('STOP#')
    unblock()
    await new Promise(done => setImmediate(done))
    assert.deepEqual(sent,['?#','V4#','WHEEL,ON#','K1#','STEP,F,05,05#','STOP#'])
  } finally { car.終了() }
})

// MakeCode の入出力と時刻を置き換え、同梱の車体側ソースを直接検査する。
function 基板() {
  const event = {}, loops = [], writes = [], response = []
  let now = 0, rx, duration, echo = 0, beforeEcho = null
  let lights=[], dots=0, hz=0, cameraRx=''
  let left=0, right=0, reads=0, heldA=false, failDrive=false
  const cameraTx=[]
  const voices = [], rates = [], tones = []
  const mock = {
    hex: ([s]) => Buffer.from(s,'hex'),
    samples: {enable(){},setSampleRate(ch, hz){rates.push(hz)},playAsync(ch, buf){voices.push(Buffer.from(buf))}},
    music: {setSilenceLevel(n){assert.equal(n,0)},setVolume(n){assert.equal(n,255)},isSoundPlaying(){return voices.length>0},setBuiltInSpeakerEnabled(on){assert.equal(on,true)}},
    Math:Object.assign(Object.create(Math),{idiv:(x,y)=>Math.trunc(x/y)}),
    light:{sendWS2812Buffer:(buf,p)=>{assert.equal(p,12);lights=[...buf]}},
    AnalogPin:{P0:0},
    led:{plot(x,y){dots |= 1<<(24-y*5-x)},unplot(x,y){dots &= ~(1<<(24-y*5-x))}},SerialPin:{}, BaudRate:{}, serial:{redirect(){},setRxBufferSize(){},writeString(s){cameraTx.push(s)},readString(){const s=cameraRx;cameraRx='';return s}},
    Button:{A:'A',B:'B'}, DigitalPin:{P0:0,P12:12,P13:13,P14:14,P15:15,P16:16}, PinPullMode:{}, PulseValue:{High:'high'},
    basic:{forever:fn=>loops.push(fn),pause(ms){
      if(ms===40 && echo) {
        const fn=beforeEcho;beforeEcho=null;fn?.()
        duration=echo;event['15high']()
      }
    }},control:{inBackground(){},waitMicros(){}},
    input:{buttonIsPressed:key=>key==='A' && heldA,onButtonPressed:(name,fn)=>event[name]=fn,runningTime:()=>now,temperature:()=>24},
    bluetooth:{startUartService(){},onBluetoothConnected:fn=>event.connect=fn,
      onBluetoothDisconnected:fn=>event.disconnect=fn,onUartDataReceived:(s,fn)=>event.rx=fn,
      uartReadUntil:()=>rx,uartWriteString:s=>response.push(s)},
    pins:{setAudioPinEnabled(on){assert.equal(on,false)},analogPitch(n){tones.push(n);hz=n},createBuffer:n=>Buffer.alloc(n),i2cWriteBuffer:(a,b)=>{writes.push([...b]);return failDrive && b[0]===2 && b.slice(1).some(Boolean) ? 1 : 0},setPull(){},
      digitalReadPin:p=>{reads++;return p===13?left:right},digitalWritePin(pin,n){if(pin===0) assert.equal(n,0)},
      onPulsed:(p,level,fn)=>event[p+level]=fn,pulseDuration:()=>duration}
  }
  const src = ['voice.ts','main.ts'].map(p=>readFileSync(join(__dirname,'../firmware',p),'utf8')).join('\n')
  vm.runInNewContext(stripTypeScriptTypes(src),mock)
  return {event, voices, rates, tones, response, 色:()=>lights,表示:()=>dots,音:()=>hz,
    前照灯:()=>writes.filter(b=>b[0]===1).at(-1).slice(1), motor:()=>writes.filter(b=>b[0]===2).at(-1).slice(1),
    holdA(){heldA=true}, failDrive(){failDrive=true},
    drives:()=>writes.filter(b=>b[0]===2 && b.slice(1).some(Boolean)).map(b=>b.slice(1)),
    line(l,r){left=l;right=r}, reads:()=>reads,
    cameraTx, frame(s,ms=100){cameraRx=s;this.wait(ms)},
    反射(us,fn=null){echo=us;beforeEcho=fn},
    wait(ms){now+=ms;loops.forEach(f=>f())},
    握手(){this.send('?');this.send('V4')},
    send(msg){rx=msg;event.rx()}
  }
}

test('車体からのセンサー通知を分割受信し、反射なし・不正値・期限切れ・切断を区別する', () => {
  const b=基板()
  const car=new 車体(assert.fail)
  b.event.connect()
  b.wait(250)
  assert.equal(b.response.length,0)
  b.握手()
  car.接続済=true
  b.send('STEP,F,30,30'); b.line(1,0); b.wait(10)
  b.反射(58*37)
  b.wait(250)
  assert.equal(b.response.at(-1),'S,37.00,10,---,24#')
  for (const c of b.response.at(-1)) car.受信(Buffer.from(c))
  const 値=car.センサー値()
  assert.equal(値.前方距離cm,37)
  assert.equal(値.本体温度,24)
  assert.equal(値.左ライン,'黒')
  assert.equal(値.右ライン,'白')
  assert.equal(car.センサー値(値.受信時刻 + 1001),null)
  car.受信(Buffer.from('S,501.00,10,---,10#S,0.00,00,---,0#S,15.00,21,---,42#S,1.00,11,---,250#S,37,1,0,24#'))
  assert.equal(car.センサー値(),値)
  for(const us of [0,30,30000]) {
    b.反射(us); b.wait(250)
    car.受信(Buffer.from(b.response.at(-1)))
    assert.equal(car.センサー値().前方距離cm,null)
    assert.equal(car.センサー値().本体温度,24)
  }
  car.終了()
  assert.equal(car.センサー値(),null)
})

test('カメラ画像に受信時点の測定値を添え、古い値は取り除く', () => {
  let now=2200
  const control=new ステップ操作(()=>true,()=>{},()=>now)
  const 値={受信時刻:2100,前方距離cm:12}
  control.受信([7],now,値)
  assert.equal(control.最新画像().センサー.前方距離cm,12)
  control.受信([8],now,値)
  now=3120
  assert.equal(control.最新画像().センサー,null)
})

test('右回転 1 回と停止の I²C 書き込み結果を通知する', () => {
  const b=基板()
  b.event.connect(); b.握手(); b.wait(250)
  assert.ok(b.response.includes('M,0,0,0#'))
  b.send('STEP,SR,30')
  assert.deepEqual(b.motor(),[77,0,0,77])
  b.wait(200)
  assert.deepEqual(b.motor(),[0,0,0,0])
  assert.ok(b.response.includes('M,1,0,0#'))
  const car=new 車体(msg=>assert.fail(msg))
  for(const byte of b.response.join('')) car.受信(Buffer.from(byte))
  assert.deepEqual(car.操縦応答,{駆動番号:1,駆動結果:0,停止結果:0})
  car.受信(Buffer.from('M,1000,1,0#M,5,1#M,0,x,3#'))
  assert.equal(car.操縦応答.駆動番号,1)
  car.終了()
  assert.equal(car.操縦応答,null)
})

test('車体は旧命令を拒否し、移動中の連打で期限を延ばさず、切断・本体 A でも停止する', () => {
  const b = 基板()
  const stop = [0,0,0,0]
  b.event.connect()
  b.send('PA3')
  assert.deepEqual(b.motor(),stop)
  b.send('?')
  assert.deepEqual(b.response.slice(0,7),['C3#','C4#','C5#','C6#','HG#','TB9#','VO1#'])
  b.send('F,30,30'); b.send('V3'); b.send('GA90')
  assert.deepEqual(b.motor(),stop)
  b.send('V4'); b.反射(58*40); b.wait(10)
  b.send('A1')
  assert.deepEqual(b.motor(),stop)
  b.send('STEP,F,30,30')
  assert.deepEqual(b.motor(),[77,0,77,0])
  b.wait(180)
  b.send('STEP,SL,90')
  assert.deepEqual(b.motor(),[112,0,112,0])
  b.wait(20)
  b.send('STEP,SL,60')
  assert.deepEqual(b.motor(),stop)
  b.wait(150)
  b.send('STEP,SL,60')
  assert.deepEqual(b.motor(),[0,173,173,0])
  b.event.disconnect()
  assert.deepEqual(b.motor(),stop)
  b.wait(150)
  b.event.connect();b.握手();b.wait(10);b.send('STEP,F,90,90')
  assert.deepEqual(b.motor(),[235,0,235,0])
  b.event.A();b.send('STEP,F,90,90')
  assert.deepEqual(b.motor(),stop)
})

test('全方向とも停止指令が届かなくても車体自身が約 200 ms で停止する', () => {
  for (const dir of ['F','B','L','R','SL','SR']) {
    const b=基板()
    b.event.connect()
    b.握手()
    b.send('STEP,'+dir+(dir==='F' ? ',60,60' : ',60'))
    assert.ok(b.motor().some(x => x > 0))
    b.wait(200)
    assert.deepEqual(b.motor(),[0,0,0,0])
    b.wait(500)
    assert.deepEqual(b.motor(),[0,0,0,0])
  }
})

function ステップ命令(操作) {
  if(操作==='STOP#') return 操作
  const {btCommand}=require('../../../protocol/robo_vehicle_bt.js')
  return btCommand(操作.方向,[30,60,90],Number(操作.速度),false,操作.単発)
}

test('PC からは 1 回の指令と停止のみ。途中の方向変更は予約しない', async () => {
  const sent = []
  const control = new ステップ操作(x => sent.push(ステップ命令(x)), () => {})
  assert.equal(control.実行('SR','1'), true)
  assert.equal(control.実行('F','2'), false)
  await new Promise(resolve => setTimeout(resolve,450))
  assert.deepEqual(sent,['STEP,SR,30#','STOP#'])
})

function 模擬操作(t) {
  t.mock.timers.enable({apis:['setTimeout','Date'],now:1000})
  const sent=[], status=[]
  const control=new ステップ操作(x => sent.push(ステップ命令(x)), (...args) => status.push(args), () => Date.now())
  return {control,sent,status,進める:(ms=200)=>t.mock.timers.tick(ms)}
}

test('1〜5 ステップだけを受け付け、各回に停止を挟み、最終回で終了する', t => {
  const {control,sent,status,進める}=模擬操作(t)
  for (const n of [0,-1,1.5,6,NaN,Infinity,'2',null]) assert.equal(control.実行('F','2',n),false)
  assert.deepEqual(sent,[])
  for (let n=1;n<=5;n++) {
    sent.length=0
    assert.equal(control.実行('SL','2',n),true)
    for (let i=1;i<=n;i++) {
      assert.deepEqual(status.at(-1),['SL',i,n,false])
      進める()
      if (i<n) {
        assert.deepEqual(status.at(-1),['SL',i,n,true])
        assert.equal(control.実行('F','3'),false)
        control.受信([7], Date.now())
        assert.equal(control.最新画像(),null)
      }
      進める()
    }
    進める(1000)
    assert.deepEqual(status.at(-1),[null])
    assert.deepEqual(sent,Array(n).fill(['STEP,SL,30#','STOP#']).flat())
  }
})

test('動作中や休止中の停止、タイマーの遅延で残りの全ステップが取り消される', t => {
  const {control,sent,進める}=模擬操作(t)
  for (const delay of [50,250]) {
    sent.length=0
    control.実行('L','1',5)
    進める(delay)
    control.停止(true)
    進める(3000)
    assert.equal(sent.filter(v=>v==='STEP,L,30#').length,1)
    assert.equal(sent.at(-1),'STOP#')
  }
  for (const phase of ['動作','休止']) {
    sent.length=0
    control.実行('F','2',3)
    if(phase==='休止') 進める()
    進める(3000)
    進める(1000)
    assert.equal(sent.filter(v=>v==='STEP,F,60,60#').length,1)
    assert.equal(sent.at(-1),'STOP#')
  }
})

test('画像は最新の 1 枚だけ。古い判断・同じ判断の再利用・任意命令・手動停止後の再発進を拒否する', () => {
  let now=2000
  const sent=[]
  const control = new ステップ操作(x => sent.push(ステップ命令(x)), () => {}, () => now)
  control.受信([1], now-1)
  control.受信([2], now)
  const frame=control.最新画像()
  assert.deepEqual([...frame.jpeg],[2])
  assert.equal(control.最新画像(),null)
  assert.equal(control.判断を反映(frame.番号,'左回転'),true)
  assert.equal(control.判断を反映(frame.番号,'左回転'),false)
  control.停止()
  now+=200
  control.受信([3],now)
  const stale=control.最新画像()
  now+=1001
  assert.equal(control.判断を反映(stale.番号,'前進'),false)
  control.受信([4],now)
  assert.equal(control.判断を反映(control.最新画像().番号,'STEP,F,90,90#'),false)
  control.受信([5],now)
  const pending=control.最新画像()
  control.停止(true)
  assert.equal(control.判断を反映(pending.番号,'前進'),false)
  assert.deepEqual(sent,['STEP,SL,30#','STOP#','STOP#'])
})

test('Bluetooth 未接続時と切断後はリモコンで操縦できず、再接続後も識別応答まで待つ',()=>{
  const b=基板()
  const stop=[0,0,0,0]
  assert.deepEqual(Object.keys(b.event).sort(),['15high','A','connect','disconnect','rx'])
  b.握手(); b.send('STEP,SR,30'); b.wait(50)
  assert.deepEqual(b.motor(),stop)
  b.event.connect(); b.握手(); b.send('STEP,SR,30')
  assert.deepEqual(b.motor(),[77,0,0,77])
  b.event.disconnect()
  assert.deepEqual(b.motor(),stop)
  b.wait(300); b.send('STEP,SR,30')
  assert.deepEqual(b.motor(),stop)
  b.event.connect(); b.send('STEP,SR,30')
  assert.deepEqual(b.motor(),stop)
  b.握手(); b.send('STEP,SR,30')
  assert.deepEqual(b.motor(),[77,0,0,77])
  b.wait(200)
  assert.deepEqual(b.motor(),stop)
})

test('TB9 の通常表示は接続中のみ前照灯を自動点灯。ハザード中も点灯し切断で消灯・消音する',()=>{
  const b=基板()
  assert.deepEqual(b.前照灯(),[0,0,0])
  b.event.connect()
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.握手()
  b.wait(10)
  assert.deepEqual(b.色(),[45,0,114,45,0,114])
  assert.equal(b.表示(),0x5022e)
  b.send('M')
  b.send('IHFF660010002')
  b.wait(30)
  assert.deepEqual(b.色(),[102,255,0,102,255,0])
  assert.equal(b.表示(),0x421004)
  b.wait(200)
  assert.deepEqual(b.色(),[0,0,0,0,0,0])
  b.send('Z2')
  b.wait(50)
  assert.equal(b.音(),523)
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.event.disconnect()
  b.wait(20)
  assert.equal(b.音(),0)
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.deepEqual(b.色(),[0,0,0,0,0,0])
  assert.equal(b.表示(),0x501d1)
})

test('方向表示と左右の点滅、停止後の赤表示。接続を維持して連続操作できる',()=>{
  const b=基板()
  b.event.connect(); b.握手()
  const images=new Set()
  for (const d of ['F','B','L','R','SL','SR']){
    b.send('PING'); b.send('STEP,'+d+(d==='F' ? ',30,30' : ',30'))
    b.wait(50)
    images.add(b.表示())
    const l=['F','B','L','SL'].includes(d), r=['F','B','R','SR'].includes(d)
    assert.equal(b.色().slice(0,3).some(Boolean),r)
    assert.equal(b.色().slice(3).some(Boolean),l)
    b.wait(150)
    assert.deepEqual(b.motor(),[0,0,0,0])
    b.wait(650)
    assert.deepEqual(b.色(),[0,114,0,0,114,0])
    assert.equal(b.表示(),0x739c0)
  }
  assert.equal(images.size,6)
  assert.ok(b.response.includes('M,6,0,0#'))
})

test('手描きと文字スクロール、ブザーの再生中も操縦時間は延びない',()=>{
  const b=基板()
  b.event.connect(); b.握手()
  b.send('D1000001'); b.wait(50)
  assert.equal(b.表示(),0x1000001)
  b.send('TA'); b.send('Z3'); b.send('STEP,SR,30')
  b.wait(80)
  assert.equal(b.音(),988)
  b.wait(120)
  assert.deepEqual(b.motor(),[0,0,0,0])
  b.wait(280)
  assert.equal(b.表示(),0xe8fe31)
  assert.equal(b.音(),0)
  b.wait(950); b.wait(50)
  assert.equal(b.表示(),0x1000001)
  b.send('DA'); b.wait(40)
  assert.equal(b.表示(),0x739c0)
})

test('停止中の距離警告、解除、左右反転、リセットは操縦しない',()=>{
  const b=基板()
  b.event.connect(); b.握手()
  b.send('ILFF000010010')
  b.wait(20)
  assert.deepEqual(b.色(),[0,0,0,0,255,0])
  b.send('K0'); b.wait(20)
  assert.deepEqual(b.色(),[0,255,0,0,0,0])
  b.send('K1'); b.wait(20)
  assert.deepEqual(b.色(),[0,0,0,0,255,0])
  b.send('W151'); b.反射(58*14); b.wait(250); b.wait(50)
  assert.equal(b.表示(),0x421004)
  assert.equal(b.音(),988)
  b.wait(450)
  assert.equal(b.音(),0)
  b.反射(58*20); b.wait(250); b.wait(40)
  assert.equal(b.表示(),0x5022e)
  b.send('V'); b.wait(40)
  assert.deepEqual(b.色(),[45,0,114,45,0,114])
  assert.ok(b.response.filter(x=>x.startsWith('M,')).every(x=>x==='M,0,0,0#'))
})

test('AI 用の演出は許可した形式だけ。文字入力に操縦指令を混ぜられない',()=>{
  const {演出命令}=require('./ble.js')
  const b=基板()
  b.event.connect(); b.握手()
  for(const x of [null,{種類:'文字',文字:'A#PF3#'},{種類:'文字',文字:'車'},{種類:'絵',点:0x2000000},
    {種類:'効果音',番号:4},{種類:'照明',モード:'右',色:'00#PA1'},{種類:'距離警告',cm:-1,音:false},{種類:'操縦'}])
    assert.equal(演出命令(x),null)
  for (const x of [{種類:'照明',モード:'右点滅'},{種類:'絵',点:1},{種類:'文字',文字:'Hello-'},{種類:'効果音',番号:1},
    {種類:'左右反転',有効:true},{種類:'表示連動'},{種類:'距離警告',cm:12,音:false},{種類:'連動に戻す'}]){
    const cmd=演出命令(x)
    assert.ok(cmd.length<=20)
    b.send(cmd.slice(0,-1))
    assert.equal(b.response.at(-1),'X'+cmd[0]+'#')
  }
  for(const invalid of ['IHFF660010102','IK00000001102','D2000000','Z9','W199','T#PF1']){
    const count=b.response.length
    b.send(invalid)
    assert.equal(b.response.length,count)
    assert.deepEqual(b.motor(),[0,0,0,0])
  }
})

test('TB9 の接続時に左右を確認し、設定応答を受けるまで操縦を許可しない',async()=>{
  const car=new 車体(assert.fail)
  const sent=[]
  const rx={properties:{indicate:true},addEventListener(){},async startNotifications(){}}
  const tx={properties:{write:true},async writeValueWithResponse(data){
    const cmd=送信文(data)
    sent.push(cmd)
    if (cmd==='?#') car.受信(Buffer.from('C3#C4#C5#C6#HG#TB9#VO1#OK#'))
    if (cmd==='V4#'||cmd==='WHEEL,ON#') car.受信(Buffer.from(cmd))
    if (cmd==='K1#') {
      assert.equal(car.送る({方向:'SR',速度:'1',単発:true}),false)
      car.受信(Buffer.from('X'))
      car.受信(Buffer.from('K#'))
    }
  }}
  const gatt={async connect(){return this},async getPrimaryService(){return this},async getCharacteristics(){return [tx,rx]}}
  try {
    await car.接続({gatt,addEventListener(){}})
    assert.deepEqual(sent,['?#','V4#','WHEEL,ON#','K1#'])
    assert.equal(car.接続済,true)
  } finally { car.終了() }
})

test('右は先頭の LED、左は後ろの LED。手動変更を切断で解除する',()=>{
  const b=基板()
  b.event.connect(); b.握手()
  b.send('STEP,R,30'); b.wait(40)
  assert.deepEqual(b.色(),[45,114,0,0,0,0])
  b.wait(160); b.wait(150); b.send('K0')
  b.send('STEP,SL,30'); b.wait(40)
  assert.deepEqual(b.色(),[45,114,0,0,0,0])
  b.event.disconnect(); b.wait(300)
  b.event.connect(); b.握手(); b.send('STEP,SL,30'); b.wait(40)
  assert.deepEqual(b.色(),[0,0,0,45,114,0])
})

test('切断前の消灯はモーターも停止し、遅れて来た命令で点灯・再発進しない',()=>{
  const b=基板()
  b.event.connect(); b.握手(); b.send('STEP,SR,30'); b.wait(20)
  b.send('!')
  assert.equal(b.response.at(-1),'OFF#')
  b.send('PING'); b.send('STEP,F,30,30'); b.wait(250)
  assert.deepEqual(b.motor(),[0,0,0,0])
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.deepEqual(b.色(),[0,0,0,0,0,0])
  b.event.disconnect(); b.event.connect(); b.握手(); b.wait(300)
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.event.A()
  assert.deepEqual(b.前照灯(),[0,0,0])
})
test('通信監視は接続維持中の白点灯を保ち、切断通知がなくても停止・消灯する',()=>{
  const b=基板()
  b.event.connect(); b.握手()
  for(let i=0;i<6;i++) { b.wait(1000); b.send('PING') }
  b.wait(3499)
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.wait(1)
  assert.deepEqual(b.前照灯(),[0,0,0])
  b.send('STEP,SR,30'); b.wait(10)
  assert.deepEqual(b.motor(),[0,0,0,0])
})
for (const response of ['TB2#','TB3#','TB4#','TB5#','TB6#','TB7#','TB8#','TB9#VO1#','HG#TB8#VO1#','HG#TB9#VO2#']) {
  test('識別応答の不一致で操作を開始しない '+response,async()=>{
    const car=new 車体(assert.fail), sent=[]
    const rx={properties:{notify:true},addEventListener(){},async startNotifications(){}}
    const tx={properties:{write:true},async writeValueWithResponse(bytes){
      sent.push(送信文(bytes))
      car.受信(Buffer.from(response))
    }}
    const gatt={async connect(){return this},async getPrimaryService(){return this},async getCharacteristics(){return [tx,rx]}}
    try {
      await assert.rejects(car.接続({gatt,addEventListener(){}}),/識別応答/)
      assert.equal(car.接続済,false)
      for (const cmd of ['GA1#','R#','PA1#']) assert.equal(car.送る(cmd),false)
      assert.deepEqual(sent,['?#'])
    } finally {car.終了()}
  })
}

test('TB9 は消灯の応答を受けてから GATT を切断する',async()=>{
  const car=new 車体(assert.fail)
  const sent=[]
  const tx={properties:{write:true},async writeValueWithResponse(bytes){
    const cmd=送信文(bytes)
    sent.push(cmd)
    if(cmd==='?#') car.受信(Buffer.from('C3#C4#C5#C6#HG#TB9#VO1#OK#'))
    if (cmd==='V4#'||cmd==='WHEEL,ON#') car.受信(Buffer.from(cmd))
    if(cmd==='K1#') car.受信(Buffer.from('XK#'))
    if(cmd==='!#') setImmediate(()=>car.受信(Buffer.from('OFF#')))
  }}
  const rx={properties:{notify:true},addEventListener(){},async startNotifications(){}}
  const gatt={connected:true,disconnect(){sent.push('切断')},async connect(){return this},async getPrimaryService(){return this},async getCharacteristics(){return [tx,rx]}}
  await car.接続({gatt,addEventListener(){}})
  car.受信(Buffer.from('F2#'))
  assert.equal(car.顔状態,2)
  assert.equal(car.送る('STOP#',true),true)
  await new Promise(resolve=>setImmediate(resolve))
  const end=car.切断する()
  assert.equal(car.送る({方向:'SL',速度:'1',単発:true}),false)
  assert.equal(await end,true)
  assert.deepEqual(sent,['?#','V4#','WHEEL,ON#','K1#','END#','STOP#','!#','切断'])
})

const 左枠 = '$020,050,080,130,#', 右枠 = '$210,050,290,130,#', 中央枠 = '$120,040,200,150,#'
const 静止 = [0,0,0,0]
function 顔準備(b) {
  assert.equal(b.event.B,undefined)
  起動を進める(b)
  b.wait(4760)
  b.wait(4000)
  b.frame(左枠,3999)
  b.wait(1)
  assert.deepEqual(b.cameraTx,['wifi_mode:0','ai_mode:2'])
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.表示(),0x1f87a10)
}
test('起動演出の期限切れ後は中央の点滅のみ。中断時は自動発進しない',()=>{
  const b=基板()
  assert.equal(b.表示(),4096)
  b.wait(700); assert.equal(b.表示(),0)
  b.wait(700); assert.equal(b.表示(),4096)
  b.wait(8000); b.wait(4000)
  b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),静止)
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.deepEqual(b.cameraTx,['wifi_mode:0'])
})
test('Bluetooth なしで顔を追う。分割した枠、短い回転、休止、中央、A での解除',()=>{
  const b=基板()
  顔準備(b)
  b.frame(左枠.slice(0,8)); b.frame(左枠.slice(8),30)
  assert.deepEqual(b.motor(),静止)
  b.frame(左枠)
  assert.deepEqual(b.motor(),[0,90,90,0])
  b.wait(100)
  assert.deepEqual(b.motor(),静止)
  b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),静止)
  b.frame(右枠,300); b.frame(右枠)
  assert.deepEqual(b.motor(),[90,0,0,90])
  assert.deepEqual(b.前照灯(),[0,0,0])
  b.frame(中央枠,25)
  assert.deepEqual(b.motor(),静止)
  b.wait(30); assert.equal(b.表示(),0x5022e)
  b.wait(700); assert.equal(b.表示(),0x1f87a10)
  b.frame(右枠); b.frame(右枠); b.event.A()
  assert.deepEqual(b.motor(),静止)
  b.wait(500); b.frame(右枠); b.frame(右枠)
  assert.equal(b.cameraTx.at(-1),'ai_mode:0')
  assert.deepEqual(b.motor(),静止)
})
test('不正な枠、カメラ版の操作、古い座標、同時に届いた枠、A での停止後は動かない',()=>{
  const b=基板()
  顔準備(b)
  for(const s of ['$A180#','$111,222,333,999,#','$003,010,010,100,#','$0A0,000,055,065,#','$060,120,020,130,#','$010,002,050,080#']) {
    b.frame(s); b.frame(s)
    assert.deepEqual(b.motor(),静止)
  }
  b.frame(左枠+左枠); b.frame(左枠,650)
  b.frame(左枠.slice(0,8)); b.frame(左枠.slice(8),200)
  assert.deepEqual(b.motor(),静止)
  b.event.A(); b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),静止)
})
test('4 回補正したら検出を続け、中央に戻るまで回転を休止する',()=>{
  const b=基板()
  顔準備(b)
  for(let i=0;i<5;i++){
    b.frame(右枠,500); b.frame(右枠)
    assert.deepEqual(b.motor(),i<4?[90,0,0,90]:静止)
    b.wait(100)
    assert.deepEqual(b.motor(),静止)
  }
  assert.equal(b.cameraTx.at(-1),'ai_mode:2')
  b.frame(中央枠,600); b.frame(左枠); b.frame(左枠)
  assert.deepEqual(b.motor(),[0,90,90,0])
})
test('接続時の操作から 5 秒で顔確認。PING は無視、通常のステップ終了後は再開、明示停止では解除',()=>{
  const b=基板()
  b.wait(8000); b.wait(4000)
  b.event.connect(); b.握手(); b.send('K1')
  function 経過(n){for(let i=0;i<n;i++){b.wait(1000); b.send('PING')}}
  経過(4); b.send('Z1'); 経過(4)
  b.frame(左枠,800); b.frame(左枠,199)
  assert.deepEqual(b.motor(),静止)
  assert.notEqual(b.表示(),0x1f87a10)
  b.wait(1); b.wait(30)
  assert.equal(b.表示(),0x1f87a10)
  b.frame(左枠); b.frame(左枠)
  assert.deepEqual(b.motor(),[0,90,90,0])
  b.wait(200); b.wait(150)
  b.send('STEP,F,30,30')
  assert.deepEqual(b.motor(),[77,0,77,0])
  b.wait(200); b.send('END'); 経過(5)
  b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),[90,0,0,90])
  b.send('STOP'); 経過(6); b.frame(左枠); b.frame(左枠)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.cameraTx.filter(s=>s==='ai_mode:2').length,1)
})
test('接続時の自動回転も通信途絶と切断で解除する',()=>{
  for(const event of ['disconnect','timeout']){
    const b=基板()
    b.wait(8000); b.wait(4000); b.event.connect(); b.握手()
    for(let i=0;i<5;i++){b.wait(1000); b.send('PING')}
    b.frame(右枠); b.frame(右枠)
    assert.deepEqual(b.motor(),[90,0,0,90])
    if(event==='disconnect') b.event.disconnect()
    else b.wait(3500)
    b.wait(5000); b.frame(右枠); b.frame(右枠)
    assert.deepEqual(b.motor(),静止)
    assert.deepEqual(b.前照灯(),[0,0,0])
  }
})

test('停止・後退中もラインを読み、黒・白・未測定を区別して後退は微速を維持する',()=>{
  const b=標準基板(),car=new 車体(assert.fail)
  car.接続済=true
  b.line(1,1); b.wait(250)
  car.受信(Buffer.from(b.response.at(-1)))
  assert.equal(car.センサー値().左ライン,'黒')
  assert.equal(car.センサー値().右ライン,'黒')
  b.send('STEP,B,30'); b.wait(100)
  assert.deepEqual(b.motor(),[0,61,0,61])
  b.line(0,0); b.wait(50)
  assert.deepEqual(b.motor(),[0,61,0,61])
  car.受信(Buffer.from(b.response.at(-1)))
  assert.equal(car.センサー値().左ライン,'白')
  b.wait(50); assert.deepEqual(b.motor(),静止)
  car.受信(Buffer.from('S,23.00,--,---,25#'))
  assert.equal(car.センサー値().左ライン,null)
  assert.equal(car.微速条件(),true)
  assert.ok(!b.response.includes('EDGE#'))
})
test('手動の全方向で黒を検出したら期限と向きを保って減速し、退避せず次の操作を受ける',()=>{
  for (const dir of ['F','B','L','R','SL','SR']) for(const line of [[1,0],[0,1],[1,1]]) {
    const b=標準基板()
    b.send('STEP,'+dir+(dir==='F' ? ',90,90' : ',90'))
    const start=b.motor()
    assert.equal(Math.max(...start),235)
    b.wait(45); b.line(...line); b.wait(20)
    assert.deepEqual(b.motor(),start.map(n=>n ? 61 : 0))
    b.wait(134); assert.equal(Math.max(...b.motor()),61)
    b.wait(1); assert.deepEqual(b.motor(),静止)
    assert.ok(!b.response.includes('EDGE#'))
    b.wait(150); b.send('F,90,90')
    assert.deepEqual(b.motor(),[77,0,77,0])
    b.send('STOP')
    assert.deepEqual(b.motor(),静止)
  }
})
function 顔で旋回(b) {
  for(let i=0;i<17;i++){b.send('PING'); b.wait(1000)}
  b.frame(左枠); b.frame(左枠)
  assert.deepEqual(b.motor(),左低速)
}
test('退避の待機中も後退中も本体 A、停止、消灯、切断で即中止。遅れた後退も行わない',()=>{
  for(const action of ['A','STOP','!','disconnect','late']) for(const ms of [25,80]){
    const b=基板()
    b.event.connect(); b.握手(); 顔で旋回(b)
    b.line(0,1); b.wait(30)
    if(action!=='late') {
      b.wait(ms)
      if(b.event[action]) b.event[action]()
      else b.send(action)
    }else b.wait(300)
    assert.deepEqual(b.motor(),静止)
    b.wait(60); assert.deepEqual(b.motor(),静止)
  }
})
test('Bluetooth がなくても顔追跡の旋回中だけ境界を監視し、黒で一度退避して追跡を解除する',()=>{
  const b=基板()
  顔準備(b)
  const 起動後の読取数=b.reads()
  b.frame(中央枠); b.frame(左枠)
  assert.equal(b.reads(),起動後の読取数)
  b.frame(左枠); b.line(1,0); b.wait(25)
  assert.deepEqual(b.motor(),静止)
  const n=b.reads()
  b.wait(60); assert.deepEqual(b.motor(),[0,90,0,90])
  b.wait(120); assert.deepEqual(b.motor(),静止)
  b.wait(6000); b.frame(左枠); b.frame(左枠)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.reads(),n)
  assert.deepEqual(b.前照灯(),[0,0,0])
})
test('EDGE 通知で 5 回の予約を取り消し、退避を妨げる追加の停止を送らない',t=>{
  const {control,sent,進める}=模擬操作(t)
  const car=new 車体(assert.fail,()=>{},()=>control.境界で中断())
  control.実行('F','1',5)
  進める(50)
  car.受信(Buffer.from('ED')); car.受信(Buffer.from('GE#'))
  進める(5000)
  assert.deepEqual(sent,['STEP,F,30,30#'])
})

const 左低速=[0,90,90,0], 右低速=[90,0,0,90]
const 起動間隔=[0,450,450,1100,120,400,120,600]
function 起動を進める(b,回数=起動間隔.length){
  for(const ms of 起動間隔.slice(0,回数)) b.wait(ms)
}
test('起動時だけ左・右・両側の点灯、左回転、停止、右回転、笑顔、消灯を順に行う',()=>{
  const b=基板()
  b.wait(0)
  assert.deepEqual(b.色(),[0,0,0,45,114,0])
  b.wait(450)
  assert.deepEqual(b.色(),[45,114,0,0,0,0])
  assert.deepEqual(b.前照灯(),[0,0,0])
  b.wait(450)
  assert.deepEqual(b.色(),[45,0,114,45,0,114])
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.wait(1099)
  assert.deepEqual(b.drives(),[])
  assert.equal(b.reads(),0)
  b.wait(1)
  assert.deepEqual(b.motor(),左低速)
  b.wait(119); assert.deepEqual(b.motor(),左低速)
  b.wait(1); assert.deepEqual(b.motor(),静止)
  b.wait(399); assert.deepEqual(b.motor(),静止)
  b.wait(1); assert.deepEqual(b.motor(),右低速)
  b.wait(120)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.表示(),0x5022e)
  assert.deepEqual(b.色(),[114,0,0,114,0,0])
  b.wait(600)
  assert.deepEqual(b.色(),[0,0,0,0,0,0])
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.equal(b.表示(),0x1f87a10)
  b.wait(700);assert.equal(b.表示(),0x1f87a10)
  b.wait(4060);assert.deepEqual(b.cameraTx,['wifi_mode:0'])
  b.event.connect(); b.握手(); b.event.disconnect()
  起動を進める(b)
  assert.deepEqual(b.drives(),[左低速,右低速])
})
test('起動途中で A・Bluetooth が割り込んだ場合は停止して一巡を取り消す',()=>{
  for(const event of ['A','connect']) for(let i=0;i<=7;i++){
    const b=基板()
    起動を進める(b,i)
    const count=b.drives().length
    b.event[event]()
    assert.deepEqual(b.motor(),静止)
    if(event==='connect') {
      assert.deepEqual(b.前照灯(),[140,140,140])
      b.event.disconnect()
    }
    起動を進める(b)
    assert.equal(b.drives().length,count)
    assert.deepEqual(b.前照灯(),[0,0,0])
    assert.deepEqual(b.色(),[0,0,0,0,0,0])
  }
})
test('A 長押し起動、期限超過、駆動失敗のときは起動回転を続行しない',()=>{
  const b=基板()
  b.holdA()
  起動を進める(b)
  assert.deepEqual(b.drives(),[])
  const c=基板()
  起動を進める(c,3)
  c.wait(1400)
  起動を進める(c)
  assert.deepEqual(c.drives(),[])
  const d=基板()
  d.failDrive()
  起動を進める(d)
  assert.deepEqual(d.drives(),[左低速])
  assert.deepEqual(d.motor(),静止)
})
test('起動時は黒線・接近に関係なく低速で左右に回り、後退せず停止する',()=>{
  for(const [left,right,us] of [[1,0,0],[0,1,0],[0,0,116],[1,1,58]]) {
    const b=基板()
    b.line(left,right)
    b.反射(us,()=>assert.fail('起動回転中に超音波を測定'))
    起動を進める(b,4)
    for(const turn of [左低速,右低速]){
      if(turn===右低速) b.wait(400)
      b.wait(60);assert.deepEqual(b.motor(),turn)
      b.wait(60);assert.deepEqual(b.motor(),静止)
    }
    b.wait(600)
    assert.equal(b.reads(),0)
    assert.deepEqual(b.drives(),[左低速,右低速])
    assert.deepEqual(b.前照灯(),[0,0,0])
    assert.deepEqual(b.色(),[0,0,0,0,0,0])
    b.event.connect();b.握手();b.反射(us)
    b.send('STEP,SL,30');b.wait(25)
    assert.deepEqual(b.motor(),[0,77,77,0])
    b.wait(175);assert.deepEqual(b.motor(),静止)
    assert.equal(b.drives().length,3)
  }
})

test('演出の途中で接続すると白い前照灯と通常の青・笑顔を維持し、切断で消灯する',()=>{
  const b=基板()
  起動を進める(b,4)
  assert.deepEqual(b.前照灯(),[140,140,140])
  b.event.connect(); b.握手(); b.wait(500); b.wait(1500)
  assert.deepEqual(b.前照灯(),[140,140,140])
  assert.deepEqual(b.色(),[45,0,114,45,0,114])
  assert.equal(b.表示(),0x5022e)
  assert.deepEqual(b.drives(),[左低速])
  assert.deepEqual(b.motor(),静止)
  b.event.disconnect(); b.wait(1500)
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.deepEqual(b.色(),[0,0,0,0,0,0])
})

test('Yahboom 公式実測例のゼロ埋めなし座標を受け取り、分割受信からも復帰する',()=>{
  const b=基板()
  顔準備(b)
  b.frame('$51,40,204,187,#')
  b.frame('$44,36,198,191,#')
  assert.deepEqual(b.motor(),左低速)
  b.wait(120); b.wait(520)
  b.frame('$80,35,220,174,#'); b.wait(20)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.表示(),0x5022e)
  b.frame('$202,9,'); b.frame('308,95,#',25)
  b.frame('$209,5,319,150,#')
  assert.deepEqual(b.motor(),右低速)
})
test('可変長の座標も 4 項目・数字 1〜3 桁・末尾カンマ・範囲を厳守する',()=>{
  const b=基板()
  顔準備(b)
  for(const s of ['$1,1,44,#','$1,1,44,99,8,#','$1,1,44,99,1#','$1,,44,99,#','$00x,1,44,99,#',
    '$1,1,44,99#','$0010,1,44,99,#','$0,0,44,241,#','$110,1,321,99,#','$-1,1,44,99,#']){
    b.frame(s); b.frame(s)
  }
  assert.deepEqual(b.drives(),[左低速,右低速])
  b.frame('$1,1,44,99,#'); b.frame('$0,0,44,99,#')
  assert.deepEqual(b.drives(),[左低速,右低速,左低速])
})

// 車体の正面から見える 5×5 の各行を固定し、方向の入れ違いも検査する。
function 絵のビット(...行) {
  return parseInt(行.join('').replaceAll('◆','1').replaceAll('・','0'),2)
}
const 車体左 = 絵のビット('・・◆・・','・・・◆・','◆◆◆◆◆','・・・◆・','・・◆・・')
const 車体右 = 絵のビット('・・◆・・','・◆・・・','◆◆◆◆◆','・◆・・・','・・◆・・')
// 回転は矢印の先が上側にある。左回転は反時計回り、右回転は時計回り。
const 車体左回転 = 絵のビット('・◆・・・','◆◆◆◆・','・◆・・◆','・・・・◆','・◆◆◆・')
const 車体右回転 = 絵のビット('・・・◆・','・◆◆◆◆','◆・・◆・','◆・・・・','・◆◆◆・')
test('手動の前後・左右・回転矢印を車体の取付方向に合わせる。モーターの出力は維持',()=>{
  for(const [dir,絵,出力] of [
    ['F',絵のビット('・・◆・・','・・◆・・','◆◆◆◆◆','・◆・◆・','・・◆・・'),[77,0,77,0]],
    ['B',絵のビット('・・◆・・','・◆・◆・','◆◆◆◆◆','・・◆・・','・・◆・・'),[0,77,0,77]],
    ['L',車体左,[0,0,77,0]],['R',車体右,[77,0,0,0]],
    ['SL',車体左回転,[0,77,77,0]],['SR',車体右回転,[77,0,0,77]]
  ]) {
    const b=基板()
    b.event.connect(); b.握手(); b.send('STEP,'+dir+(dir==='F' ? ',30,30' : ',30')); b.wait(30)
    assert.equal(b.表示(),絵,dir)
    assert.deepEqual(b.motor(),出力,dir)
  }
})
test('起動演出の左・右・左回転・右回転も同じ絵を使う',()=>{
  const b=基板()
  b.wait(0);assert.equal(b.表示(),車体左)
  b.wait(450);assert.equal(b.表示(),車体右)
  b.wait(450);b.wait(1100);assert.equal(b.表示(),車体左回転)
  b.wait(120);b.wait(400);assert.equal(b.表示(),車体右回転)
})
test('顔追跡中の左右矢印は本体の向きに合わせ、追跡の回転方向を維持',()=>{
  for(const [枠,絵,出力] of [[左枠,車体左,左低速],[右枠,車体右,右低速]]){
    const b=基板()
    顔準備(b)
    b.frame(枠);b.frame(枠)
    assert.equal(b.表示(),絵)
    assert.deepEqual(b.motor(),出力)
  }
})

test('TB9 は正常起動後にボタン操作なしで顔確認。座標なし、中央、古い枠では追加駆動しない',()=>{
  const b=基板()
  顔準備(b)
  b.wait(30000); b.frame(中央枠); b.frame(右枠); b.wait(1000)
  assert.deepEqual(b.drives(),[左低速,右低速])
  b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),右低速)
  b.event.A()
  b.wait(12000); b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),静止)
  assert.deepEqual(b.drives(),[左低速,右低速,右低速])
})
test('通常の切断で一度停止・消灯し、新しい座標だけで 5 秒後に自動追跡する',()=>{
  const b=基板()
  顔準備(b)
  b.event.connect(); b.wait(50); b.握手()
  for(let i=0;i<5;i++){b.wait(1000); b.send('PING')}
  b.frame(右枠); b.frame(右枠)
  assert.deepEqual(b.motor(),右低速)
  b.send('!F')
  assert.equal(b.response.at(-1),'OFF#')
  assert.deepEqual(b.motor(),静止)
  b.wait(100); b.event.disconnect()
  b.frame(左枠,4800); b.frame(左枠,199)
  assert.deepEqual(b.motor(),静止)
  b.wait(1); b.frame(左枠); assert.deepEqual(b.motor(),静止)
  b.frame(左枠); assert.deepEqual(b.motor(),左低速)
  assert.deepEqual(b.前照灯(),[0,0,0])
  assert.deepEqual(b.cameraTx,['wifi_mode:0','ai_mode:2'])
})
test('緊急停止・明示停止・黒線検出・切断の遅延後は自動的に発進しない',()=>{
  for(const action of ['A','STOP','!','delay','edge']){
    const b=基板()
    顔準備(b); b.event.connect(); b.握手()
    if(action==='A') b.event.A()
    else if(action==='edge'){顔で旋回(b); b.line(1,0); b.wait(30)}
    else if(action!=='delay') b.send(action)
    b.send('!F')
    if(action==='delay') b.wait(2100)
    b.event.disconnect(); b.line(0,0)
    b.wait(5000); b.wait(5000); b.frame(右枠); b.frame(右枠)
    assert.deepEqual(b.motor(),静止)
    assert.equal(b.cameraTx.at(-1),'ai_mode:0')
  }
})

test('通常切断では追跡を継続し、明示停止の送信中は予約を上書きしない',async()=>{
  for(const mode of ['idle','busy']){
    const car=new 車体(assert.fail)
    const sent=[]
    car.接続済=true
    car.tx={properties:{write:true},async writeValueWithResponse(bytes){
      const s=new TextDecoder().decode(bytes)
      sent.push(s)
      // 実時間の遅延は使わず、書き込みと同じターンに非同期の消灯応答を返す。
      if (s.startsWith('!')) queueMicrotask(()=>car.受信(Buffer.from('OFF#')))
    }}
    if(mode==='busy') car.送る('STOP#')
    assert.equal(await car.切断する(true),true)
    assert.deepEqual(sent,mode==='idle'?['!F#']:['STOP#','STOP#','!#'])
  }
})

test('サービス取得中に切れたら選択した機体に4秒後だけ再接続し、識別を重複しない',async()=>{
  const m=模擬リモコン(false,false)
  await 進める()
  m.evaluate(`
    映像停止中=true
    let 選択回数=0, 回数=0, 通知
    const rx={properties:{notify:true},addEventListener(_,fn){通知=fn},async startNotifications(){}}
    const tx={properties:{write:true},async writeValueWithResponse(data){
      const cmd=new TextDecoder().decode(data)
      write(cmd)
      const reply=cmd.startsWith('?')?'C3#C4#C5#C6#HG#TB9#VO1#':cmd==='V4#'||cmd.startsWith('WHEEL,')?cmd:cmd==='STOP#'?'OK#':'XK#'
      通知({target:{value:new TextEncoder().encode(reply)}})
    }}
    const gatt={
      async connect(){回数++;this.connected=true;return this},
      async getPrimaryService(){
        if(回数===1){this.connected=false;throw Error('GATT disconnected')}
        return this
      },
      async getCharacteristics(){return [tx,rx]},
      disconnect(){this.connected=false}
    }
    let 検索条件
    navigator.bluetooth={async requestDevice(options){検索条件=options;選択回数++;return {id:'選択済み',gatt,addEventListener(){}}}}
  `)
  await m.el('connect').onclick()
  assert.match(m.el('status').textContent,/4秒後に再接続/)
  m.時間(3999);await 進める()
  assert.equal(m.evaluate('回数'),1)
  assert.deepEqual(m.送信,[])
  m.時間(1);await 進める()
  assert.equal(m.evaluate('回数'),2)
  assert.equal(m.evaluate('選択回数'),1)
  assert.deepEqual(JSON.parse(m.evaluate('JSON.stringify(検索条件)')),{
    filters:[{name:TINYBIT_NAME}],optionalServices:['6e400001-b5a3-f393-e0a9-e50e24dcca9e']
  })
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.deepEqual(m.送信.map(cmd=>cmd.startsWith('?')?'?#':cmd),['?#','V4#','STOP#','WHEEL,ON#','K1#'])
  assert.deepEqual(m.記録.filter(([stage])=>stage==='retry'),[['retry','4']])
})

test('同じ端末への再接続を待つ間に取り消した場合は接続を開始しない',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const device={id:'test-reconnect',gatt:{connected:false,connect:assert.fail}}
  const old=new 車体(assert.fail)
  old.device=device; old.終了()
  const car=new 車体(assert.fail)
  const msgs=[]
  const pending=car.接続(device,msg=>msgs.push(msg))
  assert.match(msgs[0],/前の接続/)
  car.終了()
  t.mock.timers.tick(4000)
  await pending
  assert.equal(car.接続済,false)
})

test('消灯通知が先に来ても、最後の GATT 書き込みの完了まで切断しない',async()=>{
  const car=new 車体(assert.fail)
  const 順序=[]
  car.接続済=true
  car.device={gatt:{connected:true,disconnect(){順序.push('切断')}}}
  car.tx={properties:{write:true},async writeValueWithResponse(bytes){
    if(new TextDecoder().decode(bytes)!=='!#')return
    順序.push('消灯通知')
    car.受信(Buffer.from('OFF#'))
    await new Promise(resolve=>setImmediate(resolve))
    順序.push('書込完了')
  }}
  assert.equal(await car.切断する(),true)
  assert.deepEqual(順序,['消灯通知','書込完了','切断'])
})

const 微速出力={F:[61,0,61,0], B:[0,61,0,61], L:[0,0,61,0], R:[61,0,0,0], SL:[0,61,61,0], SR:[61,0,0,61]}
test('単発指令の途中で 2 cm 以内になっても微速で同じ向きを保ち、期限は延ばさない',()=>{
  for(const [dir,出力] of Object.entries(微速出力)) for(const us of [58,115,116]){
    const b=標準基板()
    b.send('W000')
    b.send('STEP,'+dir+(dir==='F' ? ',90,90' : ',90')); b.反射(us); b.wait(20)
    assert.deepEqual(b.motor(),出力)
    b.wait(179)
    assert.deepEqual(b.motor(),出力)
    b.wait(1)
    assert.deepEqual(b.motor(),静止)
    assert.ok(!b.response.includes('XO#'))
  }
})
test('20 cm 超は設定出力、20 cm 以内と無効な反射は微速で操作できる',()=>{
  for(const us of [0,57,58,116,117,150,173,174,1160,1161,29000,29001]){
    const b=標準基板(116)
    b.反射(us); b.wait(50)
    b.send('STEP,F,30,30'); b.wait(100)
    const pwm=us>1160 && us<=29000 ? 112 : 61
    assert.deepEqual(b.motor(),[pwm,0,pwm,0])
    b.wait(100)
    assert.deepEqual(b.motor(),静止)
    assert.equal(b.drives().length,2)
  }
})
test('停止中に測り始めた超音波では直後の出力を取り消さず、後退での近接も自動退避しない',()=>{
  const b=標準基板()
  b.反射(116,()=>b.send('STEP,F,30,30')); b.wait(70)
  // 発進後に到着した反射で減速するときは、低速での始動を挟まない。
  assert.deepEqual(b.motor(),[61,0,61,0])
  b.send('STOP'); b.wait(250); b.send('STEP,B,30'); b.wait(80)
  assert.deepEqual(b.motor(),[0,77,0,77])
  b.wait(120); b.wait(250)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.drives().length,3)
})
test('顔追跡で物が残ると後退を繰り返さず、3 cm 以上の測定後は再び検出できる',()=>{
  const b=基板()
  b.event.connect(); b.反射(116)
  for(const 期待回数 of [1,1,2]){
    b.握手()
    if(期待回数===2){b.反射(174);b.wait(60);b.反射(116)}
    for(let i=0;i<17;i++){b.send('PING'); b.wait(1000)}
    b.frame(左枠); b.frame(左枠); b.wait(60); b.wait(120)
    assert.equal(b.drives().filter(v=>v[1]===90 && v[3]===90).length,期待回数)
  }
})
test('Bluetooth 未接続の顔追跡では接近で停止・退避し、残りを取り消す',()=>{
  const b=基板()
  顔準備(b);b.frame(左枠);b.frame(左枠)
  assert.deepEqual(b.motor(),左低速)
  b.反射(116); b.wait(25);assert.deepEqual(b.motor(),静止)
  b.wait(60);assert.deepEqual(b.motor(),[0,90,0,90])
  b.wait(120);b.wait(400);b.wait(6000);b.frame(左枠);b.frame(左枠)
  assert.deepEqual(b.motor(),静止)
  assert.equal(b.drives().length,4)
})
test('接近時の退避も停止・A・切断を優先し、黒線と同時でも二重に後退しない',()=>{
  for(const action of ['A','STOP','disconnect','line']){
    const b=基板()
    b.event.connect();b.握手();顔で旋回(b);b.反射(116)
    if(action==='line')b.line(0,1)
    b.wait(25);b.wait(60)
    assert.deepEqual(b.motor(),[0,90,0,90])
    if(action==='STOP')b.send('STOP')
    else if(action==='line')b.wait(120)
    else b.event[action]()
    assert.deepEqual(b.motor(),静止)
    b.wait(120);b.wait(600);assert.equal(b.drives().length,2)
  }
})
test('接近通知で残りのステップを取り消し、直後の黒線通知と区別する',t=>{
  const {control,sent,進める}=模擬操作(t)
  const 原因=[]
  const car=new 車体(assert.fail,()=>{},reason=>{原因.push(reason);control.境界で中断()})
  control.実行('F','1',5);進める(55)
  car.受信(Buffer.from('NEAR#ED'));car.受信(Buffer.from('GE#'))
  進める(5000)
  assert.deepEqual(sent,['STEP,F,30,30#'])
  car.受信(Buffer.from('EDGE#'))
  assert.deepEqual(原因,['前方接近','黒線'])
})

test('男性音声の起動・接続・切断は一度ずつ鳴り、黒線と接近でもおっとが鳴る',()=>{
  const b=基板()
  const 定型=[...readFileSync(join(__dirname,'../firmware/voice.ts'),'utf8').matchAll(/hex`([a-f0-9]+)`/g)].map(m=>Buffer.from(m[1],'hex'))
  assert.equal(定型.length,4)
  // 起動・接続・切断は Edge TTS 合成時に 1.2 倍。基本案内は 1 秒以内に収める。
  assert.ok(定型.slice(0,3).every(s=>s.length>5500 && s.length<11000))
  assert.ok(定型[3].length>4400 && 定型[3].length<11000)
  assert.deepEqual(b.tones,[1760,0])
  assert.deepEqual(b.rates,[11000])
  assert.deepEqual(b.voices,[定型[0]])
  b.event.connect();b.握手();b.握手()
  assert.ok(b.response.includes('VO1#'))
  assert.ok(b.response.includes('AUDIO01#'))
  assert.deepEqual(b.voices,[定型[0],定型[1]])
  顔で旋回(b);b.line(1,0);b.wait(10)
  assert.deepEqual(b.voices.at(-1),定型[3])
  b.wait(60);b.wait(120);b.line(0,0);b.wait(2400)
  b.握手();顔で旋回(b);b.反射(116);b.wait(5)
  assert.equal(b.voices.filter(v=>v.equals(定型[3])).length,2)
  b.send('!');b.event.disconnect()
  assert.deepEqual(b.voices.at(-1),定型[2])
})

function 音声接続() {
  const b=基板(), sent=[]
  const c=new 車体(assert.fail)
  c.接続済=true
  b.event.connect()
  const flush=()=>c.受信(new TextEncoder().encode(b.response.splice(0).join('')))
  b.握手();flush()
  c.tx={properties:{write:true},async writeValueWithResponse(bytes){
    const s=new TextDecoder().decode(bytes)
    sent.push(s)
    b.send(s.slice(0,-1))
    flush()
  }}
  return {b,c,sent}
}

test('男性音声の定型再生と 2 ビット転送を実際の基板ロジックで往復する',async()=>{
  const {b,c,sent}=音声接続()
  await c.音声再生(4)
  assert.equal(sent[0],'Q4#')
  const progress=[]
  await c.音声再生('F'+'A'.repeat(31),(n,total)=>progress.push([n,total]))
  assert.deepEqual(progress,[[1,2],[2,2]])
  assert.deepEqual(sent.slice(1),['U002#','JAAF'+'A'.repeat(15)+'#','JAB'+'A'.repeat(16)+'#','Y#'])
  assert.equal(b.rates.at(-1),4800)
  assert.equal(b.voices.at(-1).length,96)
  assert.deepEqual([...b.voices.at(-1).slice(0,4)],[129,132,138,142])
  assert.deepEqual(b.drives(),[])
  for(const data of ['',5,-1,'A'.repeat(6401),'A'.repeat(12)+'#PA1']) await assert.rejects(c.音声再生(data))
  assert.equal(sent.length,5)
  c.終了()
})

test('音声の欠落・順序違い・時間切れ・過大データでは再生しない',()=>{
  const b=基板()
  b.event.connect();b.握手()
  const packet='JAA'+'A'.repeat(16)
  for(const cmds of [['U401'],['U000'],['U002',packet,'Y'],['U002',packet,packet],['U002',packet.replace('JAA','JAB')],['U001',packet.slice(0,-1)+'!']]){
    cmds.forEach(s=>b.send(s))
    assert.equal(b.response.at(-1),'BAD#')
  }
  b.send('U001');b.wait(1850);b.send(packet);b.send('Y')
  assert.equal(b.response.at(-1),'BAD#')
  assert.ok(b.voices.slice(2).every(v=>v.length===16))
  assert.deepEqual(b.drives(),[])
})

test('転送中の停止・切断は残りを破棄し操縦命令を通さない',async()=>{
  for(const disconnect of [false,true]){
    const {b,c,sent}=音声接続()
    let end
    await assert.rejects(c.音声再生('A'.repeat(6400),()=>{
      assert.equal(c.送る({方向:'F',速度:'1',単発:true}),false)
      if(disconnect) end=c.切断する()
      else assert.ok(c.送る('STOP#'))
    }),/中止/)
    if(disconnect) assert.equal(await end,true)
    else await new Promise(resolve=>setTimeout(resolve,60))
    assert.equal(sent.filter(x=>x.startsWith('J')).length,1)
    assert.ok(sent.includes('STOP#'))
    assert.ok(!sent.includes('Y#'))
    assert.deepEqual(b.drives(),[])
    c.終了()
  }
})

const { 外部カメラ } = require('./pc-camera.js')

function 模擬外部カメラ() {
  let id = 0
  const callbacks = new Map()
  const video = {
    srcObject:null, hidden:true, readyState:4,
    async play(){},
    requestVideoFrameCallback(fn){ callbacks.set(++id,fn);return id },
    cancelVideoFrameCallback(n){ callbacks.delete(n) },
    更新(時刻,撮影時刻=時刻){
      for (const [n,fn] of [...callbacks]) {
        callbacks.delete(n)
        fn(時刻,{captureTime:撮影時刻})
      }
    }
  }
  const track = new EventTarget()
  track.readyState='live'
  track.stop=()=>{track.readyState='ended'}
  const stream = {getVideoTracks:()=>[track],getTracks:()=>[track]}
  const media = {
    async getUserMedia(条件){ this.条件=条件;return stream },
    async enumerateDevices(){return [{kind:'audioinput',deviceId:'mic'},{kind:'videoinput',deviceId:'usb'}]}
  }
  return {cam:new 外部カメラ(video,media),video,track,media,stream}
}

test('外部カメラは選んだ機器の映像だけを使い、切り替えると撮影も更新も止まる',async()=>{
  const {cam,video,track,media}=模擬外部カメラ()
  assert.deepEqual((await cam.一覧()).map(d=>d.deviceId),['usb'])
  assert.equal(media.条件,undefined)
  const frames=[]
  await cam.開く('usb',t=>frames.push(t),assert.fail)
  assert.equal(media.条件.audio,false)
  assert.deepEqual(media.条件.video.deviceId,{exact:'usb'})
  video.更新(300,250)
  video.更新(1500,400)
  track.muted=true
  video.更新(1600)
  cam.閉じる()
  video.更新(1700)
  assert.deepEqual(frames,[250])
  assert.equal(track.readyState,'ended')
  assert.equal(video.srcObject,null)
  assert.equal(video.hidden,true)
})

test('許可待ちの間に車載へ戻した場合は遅れて届いた外部カメラを解放する',async()=>{
  const {cam,video,track,media,stream}=模擬外部カメラ()
  let 許可
  media.getUserMedia=()=>new Promise(resolve=>{許可=resolve})
  const pending=cam.開く('',assert.fail,assert.fail)
  cam.閉じる()
  許可(stream)
  await pending
  assert.equal(video.srcObject,null)
  assert.equal(track.readyState,'ended')
})

test('外部カメラの切断と許可拒否を区別して再選択できる',async()=>{
  const {cam,video,track,media}=模擬外部カメラ()
  const msgs=[]
  media.getUserMedia=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'})}
  await cam.開く('',assert.fail,m=>msgs.push(m))
  assert.match(msgs[0],/許可/)
  media.getUserMedia=async()=>({getTracks:()=>[track],getVideoTracks:()=>[track]})
  await cam.開く('',assert.fail,m=>msgs.push(m))
  track.dispatchEvent(new Event('ended'))
  assert.match(msgs[1],/接続が切れ/)
  assert.equal(video.srcObject,null)
})

test('判断用画像は視点とセンサーをセットにし、入力切替前の判断では動かない',()=>{
  const 単発操縦=new ステップ操作(assert.fail,()=>{},()=>100)
  単発操縦.受信([1],90)
  const 車載=単発操縦.最新画像()
  assert.equal(車載.入力元,'車載カメラ')
  単発操縦.停止()
  単発操縦.受信([2],99,{受信時刻:95,前方距離cm:13},'外部カメラ')
  assert.equal(単発操縦.判断を反映(車載.番号,'前進'),false)
  const 外部=単発操縦.最新画像()
  assert.equal(外部.入力元,'外部カメラ')
  assert.equal(外部.受信時刻,99)
  assert.equal(外部.センサー.前方距離cm,13)
  assert.deepEqual([...外部.jpeg],[2])
  単発操縦.停止()
  assert.equal(単発操縦.判断を反映(外部.番号,'後退'),false)
})

test('配布用の複合版と公式デモは、同梱された SHA-256 と一致する', () => {
  const {createHash} = require('node:crypto')
  const digest = path => createHash('sha256').update(readFileSync(join(__dirname,path))).digest('hex')
  assert.equal(digest('../firmware/tinybit-plus-ble.hex'),
    readFileSync(join(__dirname,'../firmware/tinybit-plus-ble.sha256'),'utf8').trim())
  assert.equal(digest('../../1_デモ_bluetooth/microbit-Bluetooth-Control_with_UltrasonicV2.hex'),
    'bae5ca0dfce3364835a6b96f5fa4357d6b24270c43858ca2ed7e5a3d5f9399dd')
  assert.equal(digest('../../2_デモ_camera/microbit-wifi_tinybit_AP.hex'),
    '46eb58fdb9ec722b84e55d7799023c73be577beb9328c406e91cd4cd1d24c3c3')
})

function 模擬リモコン(転送対応, 機体あり=true) {
  const b = 基板()
  b.wait(8000)
  b.wait(4000)
  if (機体あり) { b.event.connect(); b.握手(); b.send('K1') }
  const 記録 = [], 送信 = [], キー割当 = new Map(), 部品 = new Map()
  let 転送画面 = 0
  const 期限 = new Map(), 映像要求 = []
  let now = 0, nextTimer = 0, 画像通知
  class 要素 {
    constructor(name) {
      this.name = name
      this.children = []
      this.classList = {toggle(){},add(){},remove(){}}
      this.dataset = {}
      this.value = ''
      this.open = false
      this.hidden = false
    }
    addEventListener() {}
    setAttribute() {}
    removeAttribute(name) { delete this[name] }
    hasAttribute() { return false }
    append(...nodes) { this.children.push(...nodes) }
    replaceChildren(...nodes) { this.children = nodes }
    showModal() { this.open = true }
    close() { this.open = false }
    getContext() { return {} }
    querySelector() { return new 要素('span') }
    closest(selector) { return selector.split(',').map(s=>s.trim()).includes(this.name) ? this : null }
  }
  class 入力欄 extends 要素 {}
  class 選択欄 extends 要素 {}
  const el = id => {
    if (!部品.has(id)) 部品.set(id,new 要素(id))
    return 部品.get(id)
  }
  const api = {
    BT記録(...args){記録.push(args)},停止(){},終了前(){},機器一覧(){},映像エラー(){},画像(fn){画像通知=fn},
    映像(id,ip){映像要求.push([id,ip])},
    Tinybit速度:async()=>['30','60','90'],
    PC環境(){ return null },
    プログラム転送(){ 転送画面++; return true }
  }
  const context = vm.createContext({
    TextEncoder,TextDecoder,URLSearchParams,Blob,URL,Image:class { async decode(){} },
    Option:class { constructor(text,value){this.text=text;this.value=value} },
    performance:{now:()=>now},
    setTimeout(fn,ms){const id=++nextTimer; 期限.set(id,{fn,at:now+ms});return id},
    clearTimeout(id){期限.delete(id)},setInterval(fn){return fn},clearInterval(){},
    document:{getElementById:el,querySelector:()=>null,querySelectorAll:sel=>sel==='[data-speed]' ?
      ['0','1','2','3'].map(speed=>Object.assign(el('speed'+speed),{dataset:{speed}})) : [],hasFocus:()=>true,
      addEventListener(){},createElement:name=>new 要素(name),hidden:false},
    navigator:{},
    window:{リモコン:api,location:{search:転送対応 ? '?usbTransfer=1' : '?usbTransfer=0'},
      addEventListener:(key,fn)=>キー割当.set(key,fn)},
    HTMLInputElement:入力欄,HTMLSelectElement:選択欄,
    write(command){ 送信.push(command); b.send(command.slice(0,-1)) }
  })
  for (const name of ['../../../desktop/drive-hold.js','../../../desktop/reconnect.js','../../../protocol/robo_time.js','../../../protocol/robo_vehicle_bt.js','../../../protocol/robo_logs.js','../../../desktop/log-panel.js','ble.js','step.js','pc-camera.js','../../../desktop/device-picker.js','remote.js','environment.js']) {
    vm.runInContext(readFileSync(join(__dirname,name),'utf8'),context,{filename:name})
  }
  if (機体あり) vm.runInContext(`本体 = new 車体(msg=>{throw Error(msg)})
    Object.assign(本体,{接続済:true,顔状態:2,出力率:['30','60','90'],
      tx:{properties:{write:true},writeValueWithResponse(data){write(new TextDecoder().decode(data))}}})`,context)
  return {
    b,el,送信,記録,転送画面:()=>転送画面,映像要求,
    evaluate:code=>vm.runInContext(code,context),
    接続(device){ context.device=device; return vm.runInContext('車体接続(device)',context) },
    async 画像(id){await 画像通知(id,Uint8Array.of(255,216,255,217),Date.now())},
    タイマー遅延(ms) { now+=ms },
    時間(ms) {
      const end=now+ms
      for (;;) {
        const due=[...期限].sort((a,b)=>a[1].at-b[1].at)[0]
        if (!due || due[1].at>end) break
        期限.delete(due[0]); now=due[1].at; due[1].fn()
      }
      now=end
    },
    受信で顔確認(n=5) {for(let i=0;i<n;i++){b.wait(1000);b.send('PING')} b.frame(左枠);b.frame(左枠)},
    離す:code=>キー割当.get('keyup')({code}),
    キー(code, tag='div') {
      let prevented=false
      const target=tag==='input' ? new 入力欄(tag) : tag==='select' ? new 選択欄(tag) : new 要素(tag)
      キー割当.get('keydown')({code,target,preventDefault(){prevented=true},repeat:false})
      return prevented
    }
  }
}

const 進める = () => new Promise(resolve=>setImmediate(resolve))

// 模擬 GATT の下で複合版そのものを実行。リモコンの要求と応答の順も検証する。
async function 模擬接続({ログ通知なし=false,出力率,登録結果,タイヤ=true}={}) {
  const m=模擬リモコン(false,false)
  const wheel=m.el('wheels-enabled')
  assert.equal(wheel.checked,true)
  if(!タイヤ) {
    wheel.checked=false
    await wheel.onchange({isTrusted:true})
  }
  if (登録結果) m.evaluate(`
    let 登録回数=0, 確認終了=0
    api.本体登録=async(...args)=>{if(args.length)throw Error('機器IDを渡さない');登録回数++;return ${JSON.stringify(登録結果)}}
    api.接続確認終了=()=>確認終了++
  `)
  if (出力率) m.evaluate('api.Tinybit速度=async()=>'+JSON.stringify(出力率))
  const b=m.b
  let 通知,切断,回数=0
  const rx={properties:{notify:true},async startNotifications(){},
    addEventListener(_,fn){通知=fn},removeEventListener(){通知=null}}
  const tx={properties:{write:true},async writeValueWithResponse(data){
    const cmd=送信文(data)
    m.送信.push(cmd)
    m.遅延処理?.(cmd)
    b.response.length=0
    b.send(cmd==='?#' ? '?1798190100000+540' : cmd.slice(0,-1))
    const reply=ログ通知なし ? b.response.join('').replace('LOG#','') : b.response.join('')
    if (cmd===m.応答なし) return
    if (reply) 通知?.({target:{value:Buffer.from(m.拒否 && cmd==='INIT#'?'INIT,NG#':reply)}})
  }}
  const gatt={
    connected:false,
    async connect(){回数++;this.connected=true;b.event.connect();return this},
    async getPrimaryService(){return this},
    async getCharacteristics(){return [rx,tx]},
    disconnect(){this.connected=false;b.event.disconnect();切断?.()}
  }
  m.evaluate('映像停止中=true')
  await m.接続({id:'車体1',gatt,addEventListener(_,fn){切断=fn},removeEventListener(){切断=null}})
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.deepEqual(m.送信,['?#','V4#',タイヤ?'WHEEL,ON#':'WHEEL,OFF#','K1#'])
  m.送信.length=0
  return Object.assign(m,{gatt,回数:()=>回数})
}

function 標準基板(us=58*40) {
  const b=基板()
  b.event.connect(); b.send('?'); b.send('V4')
  assert.equal(b.response.at(-1),'V4#')
  b.反射(us); b.wait(150)
  return b
}

test('タイヤ設定は接続前と再接続時に確認し、オフでも前進ボタンは同じ指令を送る',async()=>{
  const m=await 模擬接続({タイヤ:false})
  const wheel=m.el('wheels-enabled')
  assert.equal(wheel.checked,false)
  m.b.wait(350)
  m.b.反射(58*40)
  m.b.wait(200)
  assert.ok(m.evaluate('開始("F")'))
  await 進める()
  assert.ok(m.送信.some(x=>x.startsWith('F,')))
  assert.deepEqual(m.b.motor(),静止)
  m.evaluate('停止(true)')
  await 進める()
  wheel.checked=true
  await wheel.onchange({isTrusted:true})
  assert.equal(m.送信.at(-1),'WHEEL,ON#')
  assert.deepEqual(m.b.motor(),静止)
  wheel.checked=false
  await wheel.onchange({isTrusted:true})
  m.送信.length=0
  m.gatt.disconnect()
  m.時間(4000)
  await 進める()
  assert.deepEqual(m.送信,['?#','V4#','STOP#','WHEEL,OFF#','K1#'])
  assert.equal(wheel.checked,false)
  assert.equal(m.b.drives().length,0)
})

test('タイヤオフは全方向と始動補正・センサー減速・保持を基板で遮断。再許可は押し直しから',()=>{
  for (const cmd of ['F,40,40','F,10,05','B,10','L,10','R,10','SL,10','SR,10']) {
    const b=標準基板()
    b.send('WHEEL,OFF')
    assert.equal(b.response.at(-1),'WHEEL,OFF#')
    b.send(cmd)
    assert.equal(b.response.at(-1),'OK#')
    b.wait(40)
    b.send('WHEEL,ON')
    b.wait(60)
    b.send('KEEP')
    assert.equal(b.response.at(-1),'OK#')
    b.line(1,0)
    b.wait(100)
    assert.deepEqual(b.drives(),[])
    b.send('STOP')
    b.wait(180)
    b.send(cmd)
    assert.notDeepEqual(b.motor(),静止)
    b.send('WHEEL,OFF')
    assert.deepEqual(b.motor(),静止)
    b.send('INIT')
    b.wait(280)
    b.send(cmd)
    assert.equal(b.response.at(-1),'OK#')
    assert.deepEqual(b.motor(),静止)
  }
})

test('タイヤオフでは顔追跡の旋回も黒線による後退もI²Cに出さず、切断後も発進しない',()=>{
  const b=標準基板()
  b.send('WHEEL,OFF')
  for(let i=0;i<17;i++){ b.send('PING'); b.wait(1000) }
  b.frame(左枠);b.frame(左枠)
  assert.ok(b.response.includes('F3#'))
  b.line(0,1);b.wait(30);b.wait(75);b.wait(200)
  b.send('!F');b.event.disconnect()
  b.wait(5500);b.frame(右枠);b.frame(右枠)
  assert.deepEqual(b.drives(),[])
})

test('各輪の指令30％以下は最初の100 msだけ出力30％。31％以上は定常補正から始める',()=>{
  for(const [cmd,start,run] of [
    ['01',77,53],['05',77,61],['10',77,71],['30',77,112],['31',114,114],['40',133,133],['80',214,214],['100',255,255]
  ]) {
    const b=標準基板()
    b.send('R,'+cmd)
    b.wait(99)
    assert.deepEqual(b.motor(),[start,0,0,0])
    b.wait(1)
    assert.deepEqual(b.motor(),[run,0,0,0])
    b.wait(60); b.send('KEEP'); b.wait(100)
    assert.deepEqual(b.drives(),Number(cmd)<=30 ? [[start,0,0,0],[run,0,0,0]] : [[run,0,0,0]])
    b.send('STOP'); b.wait(150)
    assert.deepEqual(b.motor(),静止)
  }
})

test('始動補正解除時の書き込みに失敗したら、駆動を停止して再開しない',()=>{
  const b=標準基板()
  b.send('F,05,05')
  b.wait(99); b.failDrive(); b.wait(1)
  assert.deepEqual(b.motor(),静止)
  assert.ok(b.response.includes('XE#'))
  b.send('KEEP'); b.wait(300)
  assert.deepEqual(b.motor(),静止)
})

test('微速発進は100 msだけ30％。KEEPで延長せず、以後は左右差を反映し駆動番号を保つ',()=>{
  for(const [cmd,start,run] of [
    ['F,05,05',[77,0,77,0],[61,0,61,0]],
    ['F,05,02',[77,0,77,0],[55,0,61,0]],
    ['F,02,05',[77,0,77,0],[61,0,55,0]],
    ['B,05',[0,77,0,77],[0,61,0,61]],
    ['L,05',[0,0,77,0],[0,0,61,0]],
    ['R,05',[77,0,0,0],[61,0,0,0]],
    ['SL,05',[0,77,77,0],[0,61,61,0]],
    ['SR,05',[77,0,0,77],[61,0,0,61]]
  ]) {
    const b=標準基板()
    b.send(cmd); b.wait(99); b.send('KEEP')
    assert.deepEqual(b.motor(),start)
    b.wait(1)
    assert.deepEqual(b.motor(),run)
    b.wait(100); b.send('KEEP'); b.wait(100)
    assert.deepEqual(b.drives(),[start,run])
    b.send('STOP'); b.wait(150)
    assert.ok(b.response.includes('M,1,0,0#'))
    b.send('STEP,'+cmd); b.wait(100)
    assert.deepEqual(b.motor(),run)
    b.wait(100)
    assert.deepEqual(b.motor(),静止)
  }
})

test('微速で発進中にSTOP・切断・期限切れが来たら後から出力しない',()=>{
  for(const reason of ['STOP','切断','期限']) {
    const b=標準基板()
    b.send('STEP,F,05,05')
    b.wait(40)
    if(reason==='STOP') b.send('STOP')
    if(reason==='切断') b.event.disconnect()
    b.wait(200)
    assert.deepEqual(b.motor(),静止)
    assert.deepEqual(b.drives(),[[77,0,77,0]])
  }
})

test('PieCar と同じキーと出力率で 方向を送信し、左右輪の正転・逆転を I²C 出力まで確認する',async()=>{
  const m=await 模擬接続({出力率:['32','65','95']})
  const b=m.b
  b.反射(58*40)
  assert.equal(m.evaluate('本体.接続済'),true)
  assert.equal(m.evaluate('速さ'),'1')
  assert.equal(m.el('speed3').title,'前進 95％')
  assert.deepEqual([0,1,2,3].map(i=>m.el('speed'+i).dataset.percent),['5%','32%','65%','95%'])
  for (const [stage,key,cmd,result] of [
    [0,'ArrowUp','F,05,05#',[77,0,77,0]],
    [0,'KeyS','B,05#',[0,77,0,77]],
    [0,'ArrowLeft','L,05#',[0,0,77,0]],
    [0,'ArrowRight','R,05#',[77,0,0,0]],
    [0,'KeyQ','SL,05#',[0,77,77,0]],
    [0,'KeyE','SR,05#',[77,0,0,77]],
    [1,'ArrowUp','F,32,32#',[116,0,116,0]],
    [2,'KeyW','F,65,65#',[184,0,184,0]],
    [3,'ArrowUp','F,95,95#',[245,0,245,0]],
    [3,'KeyS','B,32#',[0,116,0,116]],
    [3,'ArrowLeft','L,32#',[0,0,116,0]],
    [3,'ArrowRight','R,32#',[116,0,0,0]],
    [3,'KeyQ','SL,32#',[0,116,116,0]],
    [3,'KeyE','SR,32#',[116,0,0,116]]
  ]) {
    b.wait(160); m.時間(160)
    m.evaluate('本体.受信(new TextEncoder().encode("S,40.00,00,---,24#"))')
    m.el('speed'+stage).onclick()
    assert.equal(m.キー(key),true)
    await 進める()
    assert.equal(m.送信.at(-1),cmd)
    assert.deepEqual(b.motor(),result)
    m.離す(key)
    await 進める()
    assert.equal(m.送信.at(-1),'STOP#')
    assert.deepEqual(b.motor(),静止)
  }
})

test('L,30 は左折、LOG,01,01 はログ取得。V4 確認前と旧形式の指示では発進しない',()=>{
  const b=基板()
  b.event.connect(); b.send('?')
  for(const command of ['V3','GA30','L,30','R,30','KEEP','STEP,F,30,30']) b.send(command)
  assert.deepEqual(b.drives(),[])
  b.send('V4'); b.反射(58*40); b.wait(200)
  b.send('LOG,01,01')
  assert.match(b.response.at(-1),/^D0101/)
  assert.deepEqual(b.drives(),[])
  b.send('L,30')
  assert.deepEqual(b.motor(),[0,0,77,0])
  b.send('LOG,02,01')
  assert.equal(b.response.at(-1),'E0201#')
  assert.deepEqual(b.motor(),[0,0,77,0])
  b.send('STOP'); b.wait(150)
  b.send('R,30')
  assert.deepEqual(b.motor(),[77,0,0,0])
  b.send('R')
  assert.equal(b.response.at(-1),'XE#')
  assert.deepEqual(b.motor(),静止)
})

test('V4 の速度は 01～99 または 100。旧版の 1 桁・桁あふれ・方向違いを受け付けない',()=>{
  const b=標準基板()
  for (const cmd of ['GA','GA1','GA90','PF30','R30','R,3','F,30','STEP,F,30','F,30,','F,30,0','F,00,30','F,100,101','F,10,30,40','B,30,30','L,10,10','STEP,R,10,30','F,00,00','B0A','L,020','R,101','SL,999','SR1000','F1','R','STEP,F,00,00','STEP,SL1','STEP,S30']) {
    b.send(cmd)
    assert.equal(b.response.at(-1),'XE#',cmd)
    assert.deepEqual(b.motor(),静止)
  }
  assert.deepEqual(b.drives(),[])
  for (const [cmd,out] of [['F,01,01',77],['STEP,F,09,09',77],['F,99,99',253],['STEP,F,100,100',255]]) {
    b.send(cmd)
    assert.equal(b.response.at(-1),'OK#')
    assert.deepEqual(b.motor(),[out,0,out,0])
    b.send('STOP'); b.wait(150)
  }
  b.send('?'); b.send('F,90,90')
  assert.deepEqual(b.motor(),静止)
})

test('KEEPの映像上限はカーブの左右比を保ち、一度落とした速度を戻さず停止後は再開しない',()=>{
  const b=標準基板()
  b.send('F,40,80')
  b.send('KEEP,10')
  assert.deepEqual(b.motor(),[71,0,61,0])
  b.send('KEEP,05')
  assert.deepEqual(b.motor(),[61,0,56,0])
  for (const msg of ['KEEP','KEEP,10']) {
    b.send(msg)
    assert.deepEqual(b.motor(),[61,0,56,0])
  }
  b.send('STOP')
  b.send('KEEP,05')
  assert.equal(b.response.at(-1),'XB#')
  assert.deepEqual(b.motor(),静止)
})

test('映像遅延時の手動操縦は、開始時と継続時に上限を送る。再受信で勝手に加速しない',async()=>{
  const m=await 模擬接続()
  m.evaluate('映像停止中=false;受信中=true;描画通知(performance.now())')
  m.時間(650)
  m.evaluate('本体.受信(new TextEncoder().encode("S,60.00,00,---,24#"))')
  m.b.反射(58*60)
  m.el('speed3').onclick()
  m.キー('ArrowUp');await 進める()
  assert.equal(m.送信.at(-1),'F,10,10#')
  m.b.wait(100)  // 基板の始動補正を終える。PCと基板の模擬時計は独立。
  m.時間(1000);await 進める()
  assert.equal(m.送信.at(-1),'KEEP,05#')
  assert.deepEqual(m.b.motor(),[61,0,61,0])
  m.evaluate('センサー表示()')
  assert.match(m.el('videoState').textContent,/微速/)
  m.時間(1000);await 進める()
  m.時間(1000);await 進める()
  assert.equal(m.送信.at(-1),'KEEP,05#')
  m.evaluate('描画通知(performance.now())')
  m.時間(500);m.evaluate('描画通知(performance.now())')
  m.時間(500);await 進める()
  assert.equal(m.送信.at(-1),'KEEP#')
  assert.deepEqual(m.b.motor(),[61,0,61,0])
  m.離す('ArrowUp');await 進める()
  assert.equal(m.送信.at(-1),'STOP#')
  assert.deepEqual(m.b.motor(),静止)
})

test('F は右輪、左輪の順でカーブ。接近・黒線・欠測では左右比を保ち、停止するまで再加速しない',()=>{
  const {btForward,btMotion}=require('../../../protocol/robo_vehicle_bt.js')
  for(const [right,left,start,slow] of [
    [30,60,[173,0,77,0],[61,0,56,0]],
    [60,30,[77,0,173,0],[56,0,61,0]],
    [10,5,[77,0,77,0],[56,0,61,0]],
  ]) for (const risk of ['接近','左黒','右黒','欠測']) {
    const b=標準基板()
    const cmd=btForward(right,left)
    assert.ok(btMotion(cmd))
    b.send(cmd.slice(0,-1))
    assert.deepEqual(b.motor(),start)
    b.反射(1161); b.wait(20)
    assert.deepEqual(b.motor(),start)
    if(risk==='接近') b.反射(1160)
    if(risk==='欠測') b.反射(0)
    b.line(+(risk==='左黒'),+(risk==='右黒')); b.wait(30)
    assert.deepEqual(b.motor(),slow)
    b.line(0,0); b.反射(58*40); b.wait(30); b.send('KEEP')
    assert.deepEqual(b.motor(),slow)
    b.send('STOP'); b.wait(150)
    b.send(btForward(right,left,true).slice(0,-1))
    assert.deepEqual(b.motor(),start)
    b.wait(200)
    assert.deepEqual(b.motor(),静止)
  }
})

test('距離未取得・黒線では全方向で指令上限 5％。停止時も両ラインを読み、設定が 5％未満なら増速しない',()=>{
  for(const [us,left,right] of [[0,0,0],[58*40,1,0],[58*40,0,1]]) {
    const b=標準基板(us)
    b.line(left,right); b.wait(20)
    assert.equal(b.response.at(-1),'S,'+(us ? '40.00' : '--')+','+left+right+',---,24#')
    for (const [dir,out] of Object.entries({
      F:[77,0,77,0],B:[0,77,0,77],L:[0,0,77,0],R:[77,0,0,0],SL:[0,77,77,0],SR:[77,0,0,77]
    })) {
      b.send(dir+(dir==='F' ? ',90,90' : ',90'))
      assert.equal(b.response.at(-1),'OK#')
      assert.deepEqual(b.motor(),out)
      b.wait(100)
      assert.deepEqual(b.motor(),out.map(n=>n ? 61 : 0))
      b.send('STOP'); b.wait(150)
    }
    b.send('SL,03')
    assert.deepEqual(b.motor(),[0,77,77,0])
    assert.equal(b.drives().length,13)
    assert.equal(b.response.includes('EDGE#'),false)
  }
})

test('長押し中の黒線・反射途絶は同じ操縦のまま減速。KEEP は継続だけで、PING で操縦期限は延びない',()=>{
  for (const reason of ['黒','反射なし']) {
    const b=標準基板()
    b.send('SR,90')
    assert.deepEqual(b.motor(),[235,0,0,235])
    if (reason==='黒') b.line(1,0)
    else b.反射(0)
    b.wait(30)
    assert.deepEqual(b.motor(),[61,0,0,61])
    b.反射(58*40); b.line(0,0)
    b.wait(100); b.send('KEEP')
    assert.equal(b.response.at(-1),'OK#')
    b.wait(1200); b.send('PING')
    b.wait(749)
    assert.deepEqual(b.motor(),[61,0,0,61])
    b.wait(1)
    assert.deepEqual(b.motor(),静止)
    assert.equal(b.drives().length,2)
    assert.ok(b.response.includes('M,1,0,0#'))
    assert.ok(b.response.includes('XT#'))
    b.send('KEEP'); assert.equal(b.response.at(-1),'XB#')
    b.wait(150); b.send('SR,90')
    assert.deepEqual(b.motor(),[235,0,0,235])
  }
})

test('V4 は前方 2 cm 以内でも全方向を受け付け、KEEP 中も微速を維持して STOP に従う',()=>{
  for (const [d,出力] of Object.entries(微速出力)) {
    const b=標準基板(116)
    b.send(d+(d==='F' ? ',60,60' : ',60'))
    assert.equal(b.response.at(-1),'OK#')
    b.wait(100)
    assert.deepEqual(b.motor(),出力)
    b.send('KEEP'); b.反射(58*40); b.wait(150)
    assert.deepEqual(b.motor(),出力)
    b.send('STOP')
    assert.deepEqual(b.motor(),静止)
  }
})

test('V4 の STEP は 200 ms。END と STOP は即停止し、休止・切断・駆動失敗で再開しない',()=>{
  const b=標準基板()
  b.send('STEP,SL,30')
  b.wait(199); assert.deepEqual(b.motor(),[0,112,112,0])
  b.send('KEEP'); assert.equal(b.response.at(-1),'XB#')
  b.wait(1); assert.deepEqual(b.motor(),静止)
  b.wait(149); b.send('F,60,60'); assert.equal(b.response.at(-1),'XB#')
  b.wait(1); b.send('F,60,60'); assert.deepEqual(b.motor(),[173,0,173,0])
  b.send('END'); assert.equal(b.response.at(-1),'OK#')
  assert.deepEqual(b.motor(),静止)
  b.wait(150); b.send('F,60,60'); b.send('STOP')
  assert.deepEqual(b.motor(),静止)
  b.wait(150); b.send('F,60,60'); b.event.disconnect()
  assert.deepEqual(b.motor(),静止)
  const fail=標準基板()
  fail.failDrive(); fail.send('STEP,F,60,60')
  assert.equal(fail.response.at(-1),'XE#')
  assert.deepEqual(fail.motor(),静止)
  const lost=標準基板()
  lost.send('F,60,60'); lost.wait(3500)
  assert.ok(lost.response.includes('XC#'))
  lost.send('KEEP'); lost.send('F,60,60')
  assert.deepEqual(lost.motor(),静止)
})

test('PC は未取得時に微速を送り、近接時も押下を維持して微速と表示する',async()=>{
  const m=await 模擬接続()
  m.b.反射(116); m.b.wait(150)
  m.el('speed3').onclick()
  m.キー('ArrowUp'); await 進める()
  assert.deepEqual(m.送信,['F,05,05#'])
  assert.ok(m.evaluate('操縦'))
  m.evaluate('本体.受信(new TextEncoder().encode("S,2.00,01,---,24#")); センサー表示()')
  assert.equal(m.el('drive-hint').textContent,'微速・指令上限 5％')
  m.evaluate('本体.受信(new TextEncoder().encode("S,20.00,00,---,24#")); センサー表示()')
  assert.equal(m.el('drive-hint').textContent,'微速・指令上限 5％')
  m.離す('ArrowUp'); await 進める()
  m.b.wait(160); m.時間(160)
  m.キー('ArrowDown'); await 進める()
  assert.equal(m.送信.at(-1),'B,05#')
  assert.deepEqual(m.b.motor(),[0,77,0,77])
  m.時間(1000); await 進める()
  assert.equal(m.送信.at(-1),'KEEP#')
  m.離す('ArrowDown'); await 進める()
  assert.equal(m.送信.at(-1),'STOP#')
})

test('旧版・能力の一部欠落では V4 に進まず、旧命令を送らない',async()=>{
  for (const caps of ['', 'C3#C4#C5#','C3#C5#C6#']) {
    const c=new 車体(assert.fail), sent=[]
    c.tx={properties:{write:true},async writeValueWithResponse(data){
      sent.push(送信文(data))
      c.受信(Buffer.from(caps+'HG#TB9#VO1#'))
    }}
    await assert.rejects(c.通信開始(),/最新版に更新/)
    assert.equal(c.接続済,false)
    assert.deepEqual(sent,['?#'])
    c.終了()
  }
})

test('接続欄と車体リセットを切り替え、STOP#・INIT# で停止・初期化する',async()=>{
  const m=await 模擬接続()
  const reset=m.el('initialize')
  assert.equal(m.el('status').hidden,true)
  assert.equal(reset.hidden,false)
  assert.equal(reset.disabled,false)
  m.evaluate("速さ='3'")
  const initializing=reset.onclick({isTrusted:true})
  assert.equal(reset.hidden,true)
  assert.equal(m.el('status').hidden,false)
  assert.equal(m.evaluate('開始("F")'),false)
  await initializing
  assert.deepEqual(m.送信,['STOP#','INIT#'])
  assert.equal(m.evaluate('速さ'),'1')
  assert.equal(m.回数(),1)
  assert.equal(m.el('status').hidden,true)
  assert.equal(reset.disabled,false)
  m.受信で顔確認()
  assert.deepEqual(m.b.motor(),静止)
  assert.deepEqual(m.b.drives(),[])
})

test('停止・消灯失敗は再識別せず切断し、リセットを自動で再送しない',async()=>{
  const m=await 模擬接続()
  m.拒否=true
  await m.el('initialize').onclick({isTrusted:true})
  m.時間(30000)
  assert.deepEqual(m.送信,['STOP#','INIT#'])
  assert.equal(m.回数(),1)
  assert.equal(m.gatt.connected,false)
  assert.match(m.el('status').textContent,/リセット失敗/)
})

test('Windows では登録を先に確認。自動復旧は同じ機器で登録確認を繰り返さない',async()=>{
  for (const 登録結果 of ['registered','paired']) {
    const m=await 模擬接続({登録結果})
    assert.deepEqual(m.記録.slice(0,4),[['connect','device_selected'],['pairing','checking'],['pairing',登録結果],['connect','gatt_connected']])
    m.gatt.disconnect()
    m.時間(4000)
    await 進める()
    assert.equal(m.回数(),2)
    assert.equal(m.evaluate('登録回数'),1)
    assert.equal(m.evaluate('確認終了'),1)
    assert.deepEqual(m.送信,['?#','V4#','STOP#','WHEEL,ON#','K1#'])
    assert.equal(m.el('carState').textContent,'接続済み')
  }
})

test('登録の拒否・不一致・時間切れ・手動中止では GATT と自動再接続を開始しない',async()=>{
  for (const 結果 of ['busy','denied','rejected','authentication','mismatch','unavailable','unknown','timeout','cancelled','failed','other','throw','abort','late']) {
    const m=模擬リモコン(false,false)
    m.evaluate(`
      let 遅い成功,確認終了=0
      api.接続確認終了=()=>確認終了++
      api.本体登録=()=>{
        const 結果=${JSON.stringify(結果)}
        if (結果==='throw') throw Error('OS unavailable')
        if (結果==='abort'||結果==='late') return new Promise(resolve=>{遅い成功=resolve})
        return 結果
      }
    `)
    let 回数=0
    const 接続=m.接続({id:'車体1',gatt:{connect(){回数++;throw Error('未登録')}}})
    await 進める()
    if (結果==='abort'||結果==='late') {
      assert.match(m.el('status').textContent,/登録を確認/)
      assert.equal(m.el('carState').textContent,'接続中')
      m.キー('ArrowUp')
      assert.equal(回数,0)
      if (結果==='abort') m.キー('Escape')
      else m.時間(85000)
      await 進める()
      m.evaluate('遅い成功("registered")')
    }
    await 接続
    m.時間(90000)
    await 進める()
    const 理由=結果==='late'?'timeout':結果==='abort'?'cancelled':['throw','other'].includes(結果)?'failed':結果
    assert.deepEqual(m.記録.filter(([s])=>s==='pairing'),[['pairing','checking'],['pairing',理由]])
    assert.equal(m.evaluate('確認終了'),1)
    assert.equal(m.el('carState').textContent,'未接続')
    assert.equal(回数,0)
    assert.deepEqual(m.送信,[])
    assert.ok(!m.記録.some(([s])=>s==='retry'))
  }
})

test('操縦中の通信断は同じ機体だけに復旧し、前の操縦も顔追跡も再開しない',async()=>{
  const m=await 模擬接続()
  m.b.wait(500)
  m.キー('ArrowUp')
  await 進める()
  assert.deepEqual(m.送信,['F,05,05#'])
  m.gatt.disconnect()
  assert.match(m.el('status').textContent,/4秒後に再接続/)
  assert.equal(m.el('initialize').hidden,true)
  m.時間(3999)
  assert.equal(m.回数(),1)
  m.時間(1)
  await 進める()
  assert.equal(m.回数(),2)
  assert.equal(m.el('carState').textContent,'接続済み')
  m.時間(5000)
  m.受信で顔確認()
  assert.deepEqual(m.b.motor(),静止)
  assert.deepEqual(m.送信,['F,05,05#','?#','V4#','STOP#','WHEEL,ON#','K1#'])
})

test('ログの連続読取が3.5秒を超えても、書き込みの合間に PING を通し、操縦を継続しない',async()=>{
  const m=await 模擬接続()
  for(let n=0;n<20;n++)m.b.send('K1')
  m.遅延処理=cmd=>{
    if(!cmd.startsWith('LOG,'))return
    m.b.wait(300)
    m.時間(300)
    m.evaluate('本体.受信(new TextEncoder().encode("S,40.00,00,---,24#"));本体.監視()')
  }
  const logs=await m.evaluate('本体.getLogs()')
  assert.equal(logs.length,16)
  assert.equal(m.送信.filter(c=>c.startsWith('LOG,')).length,16)
  assert.ok(m.送信.filter(c=>c==='PING#').length>=4)
  assert.ok(m.送信.every(c=>c==='PING#'||c.startsWith('LOG,')))
  assert.equal(m.回数(),1)
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.deepEqual(m.b.motor(),静止)
})

test('監視より先に届く2.2秒後の応答で通信期限を延長しない。本体ロックの自動解除もしない',async()=>{
  for(const [ms,frame,expected] of [[2199,'OK#',1],[2200,'S,20.00,00,---,24#',2],[2450,'OK#',2],[2450,'OK#LOCK#',0]]){
    const m=await 模擬接続()
    m.時間(ms)
    m.evaluate('本体.受信(new TextEncoder().encode('+JSON.stringify(frame)+'))')
    assert.equal(m.el('carState').textContent,expected===2?'復旧中':expected?'接続済み':'未接続')
    m.時間(4000);await 進める()
    assert.equal(m.回数(),expected||1)
    if(expected===2)assert.deepEqual(m.送信,['?#','V4#','STOP#','WHEEL,ON#','K1#'])
    else assert.deepEqual(m.送信,[])
    assert.deepEqual(m.b.motor(),静止)
  }
})

test('通信が不安定な間は1回ずつ4、8、16秒だけ待ち、権限エラーでは再試行しない',async()=>{
  for(const cause of ['lost','permission denied']){
    const m=await 模擬接続()
    let count=0
    m.gatt.connect=async()=>{count++;throw new DOMException(cause,'NetworkError')}
    m.gatt.disconnect()
    for(const seconds of [4,8,16]){
      m.時間(seconds*1000)
      await 進める()
    }
    m.時間(60000);await 進める()
    const waits=cause==='lost'?['4','8','16']:['4']
    assert.equal(count,waits.length)
    assert.deepEqual(m.記録.filter(([k])=>k==='retry').map(([,v])=>v),waits)
    assert.deepEqual(m.送信,[])
    assert.equal(m.el('carState').textContent,'未接続')
  }
})

test('タイマーが遅れていても復帰時の各期限に届いた応答で次の設定へ進まない',async()=>{
  for(const [cmd,ms,reason] of [['?#',4500,'hello_no_reply'],['V4#',2500,'V4_timeout'],
    ['STOP#',2500,'stop_timeout'],['WHEEL,ON#',2500,'wheel_timeout'],['K1#',2500,'indicator_timeout']]){
    const m=await 模擬接続()
    m.遅延処理=sent=>{if(sent===cmd)m.タイマー遅延(ms)}
    m.gatt.disconnect()
    m.時間(4000);await 進める()
    assert.equal(m.送信.at(-1),cmd)
    assert.equal(m.el('carState').textContent,'未接続')
    assert.equal(m.gatt.connected,false)
    assert.deepEqual(m.記録.filter(([s])=>s==='error'),[['error',reason]])
    m.時間(90000);await 進める()
    assert.equal(m.回数(),2)
  }
})

test('復帰時はV4と停止応答が必要。欠落なら操作を許可せず追加で再試行しない',async()=>{
  for(const [cmd,理由] of [['V4#','V4_timeout'],['STOP#','stop_timeout'],['WHEEL,ON#','wheel_timeout'],['K1#','indicator_timeout']]){
    const m=await 模擬接続()
    m.応答なし=cmd
    m.gatt.disconnect()
    m.時間(4000);await 進める()
    assert.equal(m.送信.at(-1),cmd)
    assert.equal(m.el('initialize').hidden,true)
    assert.equal(m.evaluate('開始("F")'),false)
    m.時間(2500);await 進める()
    assert.equal(m.el('carState').textContent,'未接続')
    assert.deepEqual(m.記録.filter(([stage])=>stage==='error'),[['error',理由]])
    m.時間(60000);await 進める()
    assert.equal(m.回数(),2)
    assert.deepEqual(m.b.motor(),静止)
  }
})

test('復帰時に既存のログを残し、明示した再取得だけで新しい本体ログを読む',async()=>{
  const m=await 模擬接続()
  await m.el('log-open').onclick({isTrusted:true})
  const 前=m.el('log-rows').children
  assert.ok(前.length)
  m.gatt.disconnect()
  assert.equal(m.el('log-reload').disabled,true)
  m.送信.length=0
  m.時間(4000);await 進める()
  assert.deepEqual(m.送信,['?#','V4#','STOP#','WHEEL,ON#','K1#'])
  assert.equal(m.el('log-rows').children,前)
  assert.match(m.el('log-info').textContent,/再接続.*前の接続/)
  assert.equal(m.el('log-reload').disabled,false)
  await m.el('log-reload').onclick()
  assert.ok(m.送信.some(cmd=>cmd.startsWith('LOG,')))
  assert.doesNotMatch(m.el('log-info').textContent,/前の接続|できません/)
})

test('再接続待ちの中止と本体の LOCK は再接続しない',async()=>{
  for (const action of ['中止','Escape','LOCK','切断']) {
    const m=await 模擬接続()
    if (action==='LOCK') m.evaluate("本体.受信(new TextEncoder().encode('LOCK#'))")
    else {
      if (action!=='切断') m.gatt.disconnect()
      await 進める()
      if (action==='Escape') m.キー('Escape')
      else await m.el('connect').onclick()
    }
    await 進める()
    m.時間(30000)
    await 進める()
    assert.equal(m.回数(),1,action)
    assert.equal(m.el('carState').textContent,'未接続',action)
  }
})

test('Bluetooth Classic のみの PC ではスキャンせずに再確認し、交換後は次のクリックで選択する', async () => {
  const m = 模擬リモコン(true,false)
  await new Promise(resolve=>setImmediate(resolve))
  m.evaluate(`api.Bluetooth確認=async()=>'classic'
    navigator.bluetooth={getAvailability:async()=>true,requestDevice:async()=>{throw Error('unexpected')}}
    globalThis.attempts=0
    navigator.bluetooth.requestDevice=async()=>{attempts++;throw Error('mock')}
  `)
  await m.el('pcRetry').onclick()
  assert.match(m.evaluate("無線の問題[0]"),/BLE 非対応/)
  await m.el('connect').onclick()
  assert.equal(m.evaluate('attempts'),0)
  m.evaluate("api.Bluetooth確認=async()=>'ready'")
  await m.el('connect').onclick()
  assert.equal(m.evaluate('attempts'),0)
  assert.equal(m.evaluate('無線の問題'),null)
  await m.el('connect').onclick()
  assert.equal(m.evaluate('attempts'),1)
})

for (const [入口,画面,停止] of [
  ['effectsOpen','effects','effectsStop'],['pcCheck','pcReport','pcStop']
]) test(画面+'：表示時に顔追跡を止め、いつでも停止できる', async () => {
  const m = 模擬リモコン(true)
  m.受信で顔確認()
  assert.notDeepEqual(m.b.motor(),静止)
  m.el(入口).onclick()
  assert.equal(m.el(画面).open,true)
  assert.deepEqual(m.送信,['STOP#'])
  assert.deepEqual(m.b.motor(),静止)
  await Promise.resolve()
  m.受信で顔確認(6)
  assert.deepEqual(m.b.motor(),静止)
  assert.equal(m.キー('Space','input'),false)
  assert.equal(m.キー('Space','button'),false)
  assert.deepEqual(m.送信,['STOP#'])
  m.el(停止).onclick()
  assert.deepEqual(m.送信,['STOP#','STOP#'])
  await Promise.resolve()
  assert.equal(m.キー('Escape'),false)
  assert.deepEqual(m.送信,['STOP#','STOP#','STOP#'])
})

test('USB 自動転送を利用できない環境ではボタンも転送要求も有効にしない', async () => {
  const unsupported = 模擬リモコン(false)
  assert.equal(unsupported.el('transfer').hidden,true)
  await unsupported.el('transfer').onclick()
  assert.equal(unsupported.転送画面(),0)
  const windows = 模擬リモコン(true,false)
  assert.equal(windows.el('transfer').hidden,false)
  await windows.el('transfer').onclick() // 実際の IPC は模擬する。
  assert.equal(windows.転送画面(),1)
  assert.equal(windows.el('transfer').hidden,true)
})

test('車載は初期選択・Bluetooth接続で自動表示し、3.5秒後も表示済みの車載画像と遅延表示を維持する',async()=>{
  const m=模擬リモコン(false,false)
  m.el('ip').value='192.168.4.1'
  assert.deepEqual(m.映像要求,[])
  m.evaluate('本体={接続済:true,センサー値:()=>null,切断する:async()=>true}; 映像開始()')
  const [id,ip]=m.映像要求.at(-1)
  assert.equal(ip,'192.168.4.1')
  await m.画像(id)
  assert.equal(m.el('placeholder').hidden,true)
  m.時間(3499)
  assert.equal(m.el('feed').hidden,false)
  m.時間(1)
  assert.equal(m.el('placeholder').hidden,true)
  assert.equal(m.el('feed').hidden,false)
  assert.match(m.el('videoState').textContent,/微速/)
  await m.画像(id)
  assert.equal(m.el('videoState').textContent,'受信中')
  assert.equal(m.el('feed').hidden,false)
  m.el('pauseVideo').onclick()
  assert.equal(m.映像要求.at(-1)[1],null)
  await m.画像(id)
  assert.equal(m.el('feed').hidden,true)
  assert.equal(m.映像要求.length,2)
  assert.equal(m.el('videoMessage').textContent,'映像を停止中')
  m.el('pauseVideo').onclick()
  assert.equal(m.映像要求.at(-1)[1],'192.168.4.1')
})

test('外部入力の遅延も微速と表示し、切替後の遅い画像は使わない',async()=>{
  const m=模擬リモコン(false,false)
  m.evaluate(`本体={接続済:true,センサー値:()=>null};
    let cameraCallback, closeCount=0;
    外部入力.開く=(_,frame)=>{cameraCallback=frame};
    外部入力.閉じる=()=>{closeCount++}`)
  m.el('pc').onclick()
  await m.evaluate('cameraCallback(performance.now())')
  assert.equal(m.el('placeholder').hidden,true)
  m.時間(3000)
  await m.evaluate('cameraCallback(performance.now())')
  m.時間(3499)
  assert.equal(m.el('placeholder').hidden,true)
  m.時間(1)
  assert.equal(m.el('placeholder').hidden,true)
  assert.match(m.el('videoState').textContent,/微速/)
  m.el('pauseVideo').onclick()
  assert.equal(m.evaluate('closeCount'),2)
  await m.evaluate('cameraCallback(performance.now())')
  assert.equal(m.el('placeholder').hidden,false)
})

test('映像を先に停止すればBluetooth接続後も受信しない',()=>{
  const m=模擬リモコン(false,false)
  m.el('ip').value='192.168.4.1'
  m.el('pauseVideo').onclick()
  m.evaluate('本体={接続済:true,センサー値:()=>null}; 映像開始()')
  assert.deepEqual(m.映像要求,[])
  m.el('pauseVideo').onclick()
  assert.equal(m.映像要求.at(-1)[1],'192.168.4.1')
})

test('起動画面は車載カメラ選択、映像入力元は車載・外部の2つだけ',()=>{
  const html=readFileSync(join(__dirname,'index.html'),'utf8')
  const sources=html.match(/<div class="sources"[^>]*>([\s\S]*?)<\/div>/)[1]
  assert.deepEqual([...sources.matchAll(/<button[^>]*id="([^"]+)"[^>]*aria-pressed="([^"]+)"/g)]
    .map(match=>match.slice(1)), [['onboard','true'],['pc','false']])
  assert.match(html, /<button[^>]*id="pauseVideo"/)
  assert.doesNotMatch(html,/自律操縦/)
  assert.doesNotMatch(html,/id="logState"/)
  assert.match(html,/車体状況[\s\S]*<form id="camera">[\s\S]*id="pauseVideo"[\s\S]*<\/form>/)
  assert.match(html,/前方距離[\s\S]*ライン（左・右）[\s\S]*操縦応答[\s\S]*本体温度[\s\S]*フェイストラッキング[\s\S]*車体操作/)
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
})

test('ログ通知が欠けても通常の接続欄は共通で、取得できない理由はログ画面だけに表示する',async()=>{
  const m=await 模擬接続({ログ通知なし:true})
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.equal(m.el('message').textContent,'Bluetooth で接続しました。')
  assert.equal(m.el('log-open').disabled,false)
  await m.el('log-open').onclick({isTrusted:true})
  assert.match(m.el('log-info').textContent,/ログを取得できません。.*リモコン複合版/)
  assert.equal(m.el('log-save').disabled,true)
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.deepEqual(m.送信,[])
})

test('車体状況は左右のラインと停止後の応答を表示し、次の操縦・リセット・切断で切り替わる',async()=>{
  const m=await 模擬接続()
  const receive=s=>m.evaluate('本体.受信(new TextEncoder().encode('+JSON.stringify(s)+'));センサー表示()')
  assert.equal(m.el('carState').textContent,'接続済み')
  assert.equal(m.el('log-open').disabled,false)
  receive('S,26.00,10,---,23#M,999,0,0#')
  assert.equal(m.el('leftLine').textContent,'黒')
  assert.equal(m.el('rightLine').textContent,'白')
  assert.equal(m.el('motion').textContent,'正常')
  receive('M,0,-1,0#')
  assert.equal(m.el('motion').textContent,'駆動異常')
  receive('M,1,1,2#')
  assert.equal(m.el('motion').textContent,'停止異常')
  await m.el('initialize').onclick({isTrusted:true})
  assert.equal(m.el('motion').textContent,'未取得')
  receive('M,2,0,0#')
  m.b.wait(500)
  m.キー('ArrowUp')
  assert.equal(m.el('motion').textContent,'応答待ち')
  m.離す('ArrowUp')
  await 進める()
  receive('M,3,0,0#')
  assert.equal(m.el('motion').textContent,'正常')
  await m.el('connect').onclick()
  assert.equal(m.el('motion').textContent,'未接続')
  assert.equal(m.el('log-open').disabled,true)
  assert.equal(m.el('leftLine').textContent,'—')
})

test('フェイストラッキングは本体の通知で更新し、映像停止と追跡停止を区別する',async()=>{
  const m=await 模擬接続()
  const face=n=>m.evaluate('本体.受信(new TextEncoder().encode("F'+n+'#"));センサー表示()')
  face(2)
  assert.equal(m.el('faceState').textContent,'顔を確認中')
  assert.equal(m.el('faceStop').disabled,false)
  face(3)
  assert.equal(m.el('faceState').textContent,'顔は左側')
  assert.match(m.el('faceHelp').textContent,/映像は停止中/)
  m.el('faceStop').onclick()
  await 進める()
  assert.deepEqual(m.送信,['STOP#'])
  face(0)
  assert.equal(m.el('faceState').textContent,'追跡オフ')
  assert.equal(m.el('faceStop').disabled,true)
  m.el('faceStop').onclick()
  assert.deepEqual(m.送信,['STOP#'])
  assert.deepEqual(m.b.drives(),[])
})

test('遅い USB 診断の完了を待たずに無線確認を終え、接続案内を上書きしない',async()=>{
  const m=模擬リモコン(true,false)
  await 進める()
  m.evaluate(`api.Bluetooth確認=async()=>'ready'
    api.PC環境=()=>new Promise(res=>{globalThis.診断を返す=res})`)
  const pending=m.el('pcRetry').onclick()
  await 進める()
  assert.equal(m.evaluate('無線確認中'),false)
  assert.equal(m.el('pcRetry').disabled,true)
  m.時間(10500)
  m.evaluate(`案内('接続情報');診断を返す({Python:'3',Tk:'8.6',複合版:true,USB:'micro:bit V2'})`)
  await pending
  assert.equal(m.el('pcRetry').disabled,false)
  assert.equal(m.el('message').textContent,'接続情報')
  assert.ok(m.el('pcResults').children.some(line=>line.children.includes('TB9 の .hex を照合済み')))
})


test('更新オンは約2秒で失効し、通信監視と遅いオンでは再発進しない',()=>{
  const b=基板()
  b.event.connect(); b.握手(); b.wait(250)
  b.send('F,30,30')
  assert.deepEqual(b.motor(),[77,0,77,0])
  b.wait(1000); b.send('PING'); b.send('KEEP')
  b.wait(1000); b.send('PING')
  assert.deepEqual(b.motor(),[61,0,61,0])
  b.wait(951)
  assert.deepEqual(b.motor(),[0,0,0,0])
  b.send('KEEP')
  assert.equal(b.response.at(-1),'XB#')
  assert.deepEqual(b.motor(),[0,0,0,0])
  b.wait(150); b.send('B,30')
  assert.deepEqual(b.motor(),[0,77,0,77])
  b.send('STOP'); b.send('KEEP')
  assert.deepEqual(b.motor(),[0,0,0,0])
})

test('停止直後に押し直して保っている間だけ再開し、すぐ離した操作は残さない',async()=>{
  const m=await 模擬接続()
  m.b.反射(58*40)
  const tick=async ms=>{ m.b.wait(ms); m.時間(ms); await 進める() }
  await tick(200)
  m.キー('KeyW'); await 進める()
  assert.notDeepEqual(m.b.motor(),静止)
  m.離す('KeyW'); await 進める()
  await tick(40)
  m.キー('KeyD'); await 進める()
  assert.deepEqual(m.b.motor(),静止)
  await tick(100)
  assert.deepEqual(m.b.motor(),静止)
  await tick(40)
  assert.deepEqual(m.b.motor(),[77,0,0,0])
  m.離す('KeyD'); await 進める()
  await tick(10)
  m.キー('KeyA'); await 進める()
  m.離す('KeyA'); await 進める()
  await tick(500)
  assert.equal(m.送信.some(cmd=>cmd.startsWith('L,')),false)
  assert.deepEqual(m.b.motor(),静止)
})

test('BTの書き込みが継続時刻に重なってもボタンを保つ間はKEEPを一度だけ送り、離すと停止',async()=>{
  const m=await 模擬接続()
  m.b.反射(58*40); m.b.wait(200)
  m.キー('KeyW'); await 進める()
  const tick=async ms=>{ m.b.wait(ms); m.時間(ms); await 進める() }
  m.evaluate('本体.busy=true')
  await tick(1000)
  for (let i=0;i<8;i++) await tick(25)
  m.evaluate('本体.busy=false')
  await tick(25)
  assert.deepEqual(m.送信,['F,05,05#','KEEP#'])
  assert.notDeepEqual(m.b.motor(),静止)
  m.離す('KeyW'); await 進める()
  assert.equal(m.送信.at(-1),'STOP#')
  assert.deepEqual(m.b.motor(),静止)
})

test('Tiny:bitの矢印キー操作は操縦開始、オン更新、離して停止の順',async()=>{
  const m=模擬リモコン()
  m.キー('ArrowUp')
  await Promise.resolve()
  assert.equal(m.送信.at(-1),'F,05,05#')
  m.時間(1000)
  await Promise.resolve()
  assert.equal(m.送信.at(-1),'KEEP#')
  m.離す('ArrowUp')
  await Promise.resolve()
  assert.equal(m.送信.at(-1),'STOP#')
  const n=m.送信.length
  m.時間(5000)
  assert.equal(m.送信.length,n)
})

test('Tiny:bit の実装を通して起動・接続時刻の保持・直近の記録・JSONLを一括取得し表示する',async()=>{
  const m=await 模擬接続()
  const command=async()=>m.evaluate('本体.getLogs()')
  const before=await command()
  assert.equal(before[0].イベント,'起動')
  assert.equal(before[0].時刻補正,true)
  assert.match(before[0].時刻,/T\d\d:\d\d:\d\d\.\d{3}[+-]\d\d:\d\d$/)
  assert.deepEqual(Object.keys(before[0]).slice(0,4),['時刻','レベル','機器名','イベント'])
  const saved=require('../../../protocol/robo_logs.js').jsonl(before)
  assert.equal(saved.trimEnd().split('\n').length,before.length)
  assert.ok(before.some(row=>row.イベント==='接続初期化'))
  assert.equal(before.filter(row=>row.機器名==='BT' && row.イベント==='操縦 V4 開始').length,1)
  for(let i=0;i<23;i++){m.b.wait(20);m.b.send('STOP')}
  const after=await command()
  assert.equal(after.length,16)
  assert.equal(after[0].時刻,before[0].時刻)
  assert.deepEqual(after[1],before.find(row=>row.イベント==='接続初期化'))
  assert.ok(after.slice(2).every(row=>row.イベント==='停止要求' && !row.時刻補正))
  assert.equal(after.at(-1).時刻,'2026-12-25T18:15:00.460+09:00')
  await m.el('log-open').onclick({isTrusted:true})
  assert.equal(m.el('log-panel').open,true)
  assert.equal(m.el('log-rows').children.length,16)
  assert.equal(m.el('log-save').disabled,false)
  m.evaluate('api.ログ保存 = async rows=>{globalThis.保存件数=rows.length;return "saved"}')
  await m.el('log-save').onclick({isTrusted:true})
  assert.equal(m.evaluate('保存件数'),16)
  await m.el('log-reload').onclick()
  assert.equal(m.el('log-rows').children.length,16)
  assert.equal(m.evaluate('開始("F")'),false)
  assert.deepEqual(m.b.drives(),[])
  assert.ok(m.送信.every(cmd=>/^LOG,[0-9]{2},[0-9]{2}#$/.test(cmd)))
  assert.equal(m.evaluate('本体.ログ取得中'),false)
  m.b.send('?1798190100000-210');m.b.send('V4')
  const latest=await command()
  assert.equal(latest.length,16)
  assert.equal(latest[0].時刻,before[0].時刻)
  assert.equal(latest.at(-2).イベント,'接続初期化')
  assert.equal(latest.at(-1).イベント,'操縦 V4 開始')
  assert.equal(latest.at(-1).時刻,'2026-12-25T05:45:00.000-03:30')
  assert.equal(latest.filter(row=>row.イベント==='接続初期化').length,1)
})

test('Tiny:bit は停止中のページだけを固定し、ログは保持期限も通信期限も延長しない',()=>{
  const b=基板()
  b.event.connect()
  b.send('?1798190100000-721')
  assert.equal(b.response.at(-1),'XE#')
  b.send('V4');b.send('F,30,30')
  assert.deepEqual(b.drives(),[])
  b.send('?1798190100000-210');b.send('V4')
  b.response.length=0
  b.send('LOG,01,01')
  assert.deepEqual(b.response.map(s=>s.length),[20,20])
  b.send('STOP')
  b.send('LOG,01,02'); b.send('LOG,01,03')
  assert.match(b.response.at(-2),/^LOG010304/)
  b.send('LOG,01,04')
  assert.match(b.response.at(-2),/^LOG010400/)
  assert.deepEqual(b.drives(),[])
  b.send('LOG,02,02')
  assert.equal(b.response.at(-1),'E0202#')
  b.wait(500);b.send('F,30,30')
  b.send('LOG,03,01')
  assert.equal(b.response.at(-1),'E0301#')
  b.wait(1950)
  assert.deepEqual(b.motor(),静止)
  b.send('LOG,04,01'); b.wait(1100)
  b.response.length=0;b.send('LOG,05,01')
  assert.equal(b.response.length,0)
})

test('ログの旧版、遅延、分割、停止割込みと再接続前の応答を区別する',async()=>{
  const c=new 車体(assert.fail)
  c.接続済=true
  await assert.rejects(c.getLogs(),{code:'LOG_UNSUPPORTED'})
  const writes=[]
  c.tx={properties:{write:true},async writeValueWithResponse(data){writes.push(Buffer.from(data).toString())}}
  c.受信(Buffer.from('LOG#'))
  const load=c.getLogs()
  c.受信(Buffer.from('LOG9901000100000000#D990100000000000000#LOG0101000'))
  c.受信(Buffer.from('100000000#OK#D010100000000000000#'))
  assert.equal((await load)[0].時刻,0)
  const canceled=c.getLogs()
  assert.equal(c.送る({方向:'F',速度:'1',単発:false}),false)
  assert.equal(c.送る('STOP#'),true)
  await assert.rejects(canceled)
  await 進める()
  assert.deepEqual(writes,['LOG,01,01#','LOG,02,01#','STOP#'])
  const fail=c.getLogs()
  c.受信(Buffer.from('LOG0301007F00000000#D030100000000000000#'))
  await assert.rejects(fail)
  // 通知だけが先に届いた瞬間の中止でも次のページをキューに入れない。
  const between=c.getLogs()
  c.受信(Buffer.from('LOG0401020100000000#D040100000000000000#'))
  c.cancelLogs()
  await assert.rejects(between,/中止/)
  await 進める()
  assert.equal(writes.at(-1),'LOG,04,01#')
  const retry=c.getLogs()
  c.受信(Buffer.from('LOG0402000100000000#D040200000000000000#LOG0501000100000001#D050100000000000000#'))
  assert.equal((await retry)[0].時刻,0.001)
  const ended=c.getLogs()
  c.終了()
  await assert.rejects(ended)
})
