const assert = require("node:assert/strict");
function readCommand(data) {
  const text=new TextDecoder().decode(data);
  if (text.startsWith("?")) {
    assert.match(text,/^\?\d{13}[+-]\d{3}#$/);
    return "?#";
  }
  return text;
}

const {test} = require("node:test");
const {parseFrame, setupPage: createPage, setupProductPreview, describeBoot, errorKind} = require("../assets/piecar-bluetooth.js");

const setupPage=(doc,bluetooth,options)=>createPage(doc,bluetooth,{
  readMotorPower:async()=>["25","28","31"], ...options,
});
const capabilities=["C3#","C4#","C5#","C6#"];
test("diagnostics distinguish actual startup reasons from live sensor values", () => {
  const report = describeBoot("PIECAR-LOG/1\nsensors cm=-- lines=00000\nstartup before no_distance\n");
  assert.match(report.label,/超音波/);
  assert.match(report.label,/lines=00000/);
  assert.match(describeBoot("PIECAR-LOG/1\nstartup left all_black\n").label,/5点とも黒/);
  assert.match(describeBoot("PIECAR-LOG/1\nsensors cm=43.80 lines=11111\nstartup complete\n").label,/左右の回転指示を完了/);
  assert.throws(()=>describeBoot("PIECAR-LOG/1\npeer 00:11:22:33:44:55\n"));
  assert.throws(()=>describeBoot("PIECAR-LOG/1\n"+"mode drive-v4\n".repeat(40)));
  assert.throws(()=>describeBoot("PIECAR-LOG/1\nstartup complete\n<script>"));
});

test("前進の推力は右、左の順で2つ。直進・曲進・単発とも同じ形式を使う",()=>{
  const {btCommand,btForward,btMotion}=require("../../protocol/robo_vehicle_bt.js").piecar;
  assert.equal(btForward(30,60),"F,30,60#");
  assert.equal(btForward(60,30,true),"STEP,F,60,30#");
  assert.equal(btForward(1,100),"F,01,100#");
  assert.equal(btCommand("F",[1,5,95],2),"F,05,05#");
  assert.equal(btCommand("F",[1,5,95],2,true),"F,05,05#");
  for(const power of [0,101,1.5,"09",null,undefined]){
    assert.throws(()=>btForward(power,50));
    assert.throws(()=>btForward(50,power));
  }
  for(const command of ["F,30#","F,30,00#","L,30,30#","F,60,01,30#","R30#","STEP,F,30#","GA90#"])
    assert.equal(btMotion(command),false);
  const {controlBytes}=require("../assets/piecar-bluetooth.js");
  const long=controlBytes(btForward(100,100,true),1);
  assert.ok(long.length<=20);
  assert.equal(new TextDecoder().decode(long.slice(0,-5)),"STEP,F,100,100");
});

test("live JPEG uses notifications and piggybacks delivery on heartbeat or movement", async () => {
  const {liveReceiver,controlBytes} = require("../assets/piecar-bluetooth.js");
  const crypto = require("node:crypto").webcrypto;
  const received = [], errors = [];
  const r = await liveReceiver((jpeg,n)=>received.push([jpeg,n]),()=>errors.push(true),false,crypto);
  assert.equal(r.request.length,18);
  assert.deepEqual([...r.request.slice(0,2)], [0xf0,0]);
  const key = await crypto.subtle.importKey("raw",r.request.slice(2),"AES-GCM",false,["encrypt"]);
  const jpeg = Uint8Array.of(255,216,1,2,3,4,255,217);
  const iv = new Uint8Array(12);
  const cipher = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:Uint8Array.of(1,0,0,0)},key,jpeg);
  const data = new Uint8Array([...iv,...new Uint8Array(cipher)]);
  function chunk(n, offset) {
    const v = new DataView(new Uint8Array([255,n,0,0,0,offset,0,data.length,0,...data.slice(offset,offset+18)]).buffer);
    return r.accept(v);
  }
  await chunk(1,18);
  assert.deepEqual(received,[]);
  await chunk(1,0); await chunk(1,18);
  assert.deepEqual(received,[[jpeg,1]]);
  await chunk(2,0); await chunk(2,18);
  assert.equal(errors.length,1);
  assert.equal(received.length,1);
  assert.deepEqual([...controlBytes("PING#",1)],[80,73,78,71,1,0,0,0,35]);
  assert.deepEqual([...controlBytes("STEP,F,25,25#",2)],[83,84,69,80,44,70,44,50,53,44,50,53,2,0,0,0,35]);
  assert.deepEqual([...controlBytes("STOP#",2)],[83,84,79,80,35]);
  assert.deepEqual([...controlBytes("F,25,25#",2)],[70,44,50,53,44,50,53,2,0,0,0,35]);
  assert.deepEqual([...controlBytes("KEEP#",2)],[75,69,69,80,2,0,0,0,35]);
});

test("only PieCar identity and valid sensor frames are recognized", () => {
  assert.equal(parseFrame("TB9#"), null);
  assert.deepEqual(parseFrame("PC1#"), {type: "hello"});
  assert.equal(parseFrame("CSD4#").mode, "V4.0 実機");
  assert.equal(parseFrame("CSDE#").mode, "車体初期化失敗・模擬");
  assert.deepEqual(parseFrame("S,2.00,01-01,---#"), {type: "sample", distance: "2.00", lines: "01-01"});
  assert.equal(parseFrame("S,--,-----,---#").distance, "--");
  assert.equal(parseFrame("S,2.00,black,---#"), null);
  assert.equal(parseFrame("XO#"),null);
});

test("UI cannot issue movement before handshake; clears on screen exit", async t => {
  let now=1000;
  t.mock.method(performance,"now",()=>now);
  const connect = new Element(), disconnect = new Element(), status = new Element(), pause = new Element();
  const range = new Element(), lines = new Element(), forward = new Element();
  const events = new Element(), turn = new Element(), rotate = new Element(), chooser = {open:false};
  turn.dataset = {dir:"R"};
  rotate.dataset = {dir:"SR"};
  forward.dataset = {dir:"F"};
  const doc = new Element(), main = {inert:false};
  let focused = true;
  doc.querySelector = selector => selector === "main" ? main : null;
  doc.hasFocus = () => focused;
  doc.querySelectorAll = () => [forward,turn,rotate];
  doc.getElementById = id => ({connect, disconnect, status, range, lines, select:chooser, "pause-video": pause, "photo-status": new Element()})[id];
  const tx = new Element();
  tx.startNotifications = async () => {};
  const written = [];
  const rx = {writeValueWithResponse: async bytes => {written.push(readCommand(bytes));}};
  const service = {getCharacteristic: async uuid => uuid.startsWith("6e400002") ? rx : tx};
  const device = new Element();
  device.gatt = {connect: async () => ({getPrimaryService: async () => service}), disconnect() {}};
  const page = setupPage(doc, {requestDevice: async ({filters}) => {
    assert.deepEqual(filters, [{name: "AiDiy PieCar BT"}]);
    return device;
  }},{events});
  const key = (code, extra={}) => events.fire("keydown",{code,preventDefault(){},...extra});
  const frame = value => tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  try {
    assert.equal(forward.disabled, true);
    await forward.fire("pointerdown",{button:0,pointerId:1});
    await connect.fire("click");
    assert.deepEqual(written, ["?#"]);
    assert.equal(forward.disabled, true);
    for (const value of [...capabilities,"PC1#","V4#"]) await frame(value);
    assert.equal(forward.disabled, false);
    await pause.fire("click");
    assert.equal(forward.disabled, false);
    await forward.fire("click"); // A synthetic click must not start movement.
    assert.deepEqual(written, ["?#","V4#"]);
    await forward.fire("pointerdown",{button:0,pointerId:1});
    assert.deepEqual(written, ["?#","V4#","F,25,25#"]);
    await events.fire("pointerup",{pointerId:1});
    assert.equal(written.at(-1),"STOP#");
    now+=180; await key("KeyE");
    assert.equal(written.at(-1),"SR,25#");
    await events.fire("keyup",{code:"KeyE"});
    assert.equal(written.at(-1),"STOP#");
    assert.equal(turn.disabled,false);
    now+=180; await turn.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(written.at(-1),"R,25#");
    await events.fire("pointercancel",{pointerId:1});
    assert.equal(written.at(-1),"STOP#");
    now+=180; await key("ArrowLeft");
    assert.equal(written.at(-1),"L,25#");
    await events.fire("keyup",{code:"ArrowLeft"});
    now+=180; await key("KeyQ");
    assert.equal(written.at(-1),"SL,25#");
    await events.fire("keyup",{code:"KeyQ"});
    const sent = written.length;
    await key("KeyE",{repeat:true});
    await key("KeyE",{target:{closest:()=>true}});
    chooser.open = true;
    await key("KeyE");
    chooser.open = false;
    assert.equal(written.length,sent);
    main.inert = true;
    await key("KeyE");
    assert.equal(written.length,sent);
    main.inert = false;
    focused = false;
    await rotate.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(written.length,sent);
    focused = true;
    await key("Space");
    assert.equal(written.at(-1),"STOP#");
    await key("KeyE");
    await events.fire("blur");
    assert.equal(written.at(-1),"STOP#");
    await pause.fire("click");
    now+=180; await key("KeyE");
    assert.equal(written.at(-1),"SR,25#");
    await events.fire("keyup",{code:"KeyE"});
    assert.equal(rotate.disabled,false);
    await tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode("S,2.00,01-01,---#")}});
    assert.equal(range.textContent, "2.00 cm");
    doc.hidden = true;
    await doc.fire("visibilitychange");
    assert.equal(forward.disabled, true);
    assert.equal(range.textContent, "未取得");
  } finally {
    page.close();
  }
});

function Element() {
  const events = new Map();
  this.addEventListener = (name, fn) => events.set(name, fn);
  this.removeEventListener = name => events.delete(name);
  this.fire = (name, event) => events.get(name)?.(event);
}

test("Pi log retrieval only reads the authenticated characteristic and blocks driving in the report", async () => {
  const doc = new Element(), events = new Element(), device = new Element(), tx = new Element();
  const fields = Object.fromEntries(["connect","disconnect","status","range","lines","pause-video","photo-status",
    "pcReport","pcCheck","pcRetry","pcStop","pcClose","readLog","saveLog","logResult","bootResult","pairResult",
    "btSettings","btResult","linkResult","connect-label"].map(id => [id,new Element()]));
  fields.pcCheck.classList = {add(){},remove(){},toggle(){}};
  fields.pcReport.showModal = () => { fields.pcReport.open = true; };
  fields.pcReport.close = () => { fields.pcReport.open = false; };
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  const log = [], written = [];
  let saved=0, reads=0, settings=0, picks=0, pairing="unpaired";
  const frame = value => tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  tx.startNotifications = async () => {};
  const rx = {writeValueWithResponse:async bytes => written.push(readCommand(bytes))};
  const reader = {readValue:async () => {
    reads++;
    return new TextEncoder().encode("PIECAR-LOG/1\nmode drive-v4\nstartup before all_black\n");
  }};
  const service = {getCharacteristic:async uuid => ({"6e400002":rx,"6e400003":tx,"6e400004":reader})[uuid.slice(0,8)]};
  device.gatt = {connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
  const page = setupPage(doc,{requestDevice:async()=>{picks++;return device;}},{events,
    checkBluetooth:async()=>"ready",checkPairing:async()=>pairing,
    saveLog:async()=>{saved++;return "saved";},openSettings:()=>{settings++;},
    record:(topic,value)=>log.push([topic,value])
  });
  try {
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(fields.pairResult.textContent,/未登録/);
    assert.equal(fields["connect-label"].textContent,"Bluetooth で接続");
    assert.equal(picks,0);
    await fields.pcCheck.fire("click");
    await fields.readLog.fire("click");
    assert.equal(reads,0);
    await fields.btSettings.fire("click");
    assert.equal(settings,1);
    await new Promise(resolve=>setImmediate(resolve));
    pairing = "paired";
    await events.fire("focus");
    assert.equal(fields["connect-label"].textContent,"Bluetooth で接続");
    assert.equal(picks,0);
    await fields.saveLog.fire("click");
    assert.equal(saved,1);
    assert.equal(written.length,0);
    await fields.pcClose.fire("click");
    await new Promise(resolve=>setImmediate(resolve));
    await fields.connect.fire("click");
    assert.equal(picks,1);
    for (const data of ["CSD4#",...capabilities,"PC1#","V4#","S,22.00,10001,---#"]) await frame(data);
    await fields["pause-video"].fire("click");
    await fields.pcCheck.fire("click");
    await events.fire("keydown",{code:"ArrowUp",preventDefault(){}});
    await fields.readLog.fire("click");
    assert.match(fields.bootResult.textContent,/5点とも黒/);
    assert.equal(fields.range.textContent,"22.00 cm");
    assert.equal(reads,1);
    assert.equal(written.some(frame=>frame.startsWith("STEP,")),false);
    assert.ok(log.some(([key,value])=>key==="pi" && value==="startup before all_black"));
    assert.ok(log.some(([key,value])=>key==="sensors" && value==="cm=22.00 lines=10001"));
    await fields.btSettings.fire("click");
    assert.equal(settings,1);
    await fields.saveLog.fire("click");
    assert.match(fields.logResult.textContent,/保存しました/);
  } finally { page.close(); }
});

test("a rejected hello stops immediately even when Windows pairing detection is stale", async () => {
  const doc = new Element(), events = new Element(), device = new Element(), tx = new Element();
  const fields = Object.fromEntries(["connect","disconnect","status","range","lines","pause-video","photo-status",
    "pcReport","btSettings"].map(id=>[id,new Element()]));
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  fields.pcReport.close = () => { fields.pcReport.open = false; };
  const written = [], log = [];
  let disconnected=0;
  tx.startNotifications = async () => {};
  const rx = {writeValueWithResponse:async data=>{
    written.push(readCommand(data));
    throw new Error("Not paired");
  }};
  const service = {getCharacteristic:async uuid=>uuid.startsWith("6e400002") ? rx : tx};
  device.gatt = {connect:async()=>({getPrimaryService:async()=>service}),disconnect(){disconnected++;}};
  const page = setupPage(doc,{requestDevice:async()=>device},{events,
    checkBluetooth:async()=>"ready",checkPairing:async()=>"unpaired",
    openSettings:assert.fail,record:(topic,value)=>log.push([topic,value])
  });
  try {
    await new Promise(resolve=>setImmediate(resolve));
    await fields.connect.fire("click");
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(disconnected,1);
    assert.deepEqual(written,["?#"]);
    assert.match(fields.status.textContent,/認証失敗/);
    assert.ok(log.some(([key,value])=>key==="error" && value==="hello_rejected"));
    assert.equal(fields.connect.disabled,false);
  } finally { page.close(); }
});

test("Windows selects once then authenticates only that device, and cancels before GATT", async () => {
  for (const result of ["registered","paired","unknown","unavailable","busy","authentication","rejected","denied","cancelled","failed","timeout","mismatch","abort"]) {
    const doc=new Element(), device=new Element(), tx=new Element(), events=new Element(), order=[];
    const fields=Object.fromEntries(["connect","connect-label","disconnect","status","range","lines","pause-video",
      "photo-status","btSettings","pairResult","linkResult"].map(id=>[id,new Element()]));
    doc.getElementById=id=>fields[id];
    doc.querySelectorAll=()=>[];
    let finish;
    const rx={writeValueWithResponse:async bytes=>order.push(readCommand(bytes))};
    tx.startNotifications=async()=>{};
    device.gatt={connect:async()=>{
      order.push("gatt");
      return {getPrimaryService:async()=>({getCharacteristic:async uuid=>uuid.startsWith("6e400002")?rx:tx})};
    },disconnect(){}};
    const page=setupPage(doc,{requestDevice:async()=>{order.push("choose");return device;}},{
      events,checkBluetooth:async()=>"ready",checkPairing:async()=>"unpaired",openSettings:assert.fail,
      pairSelected:()=>{order.push("auth");return new Promise(resolve=>{finish=resolve;});},
      cancelPairing:()=>order.push("abort")
    });
    try {
      await new Promise(resolve=>setImmediate(resolve));
      assert.equal(fields["connect-label"].textContent,"Bluetooth で接続");
      assert.deepEqual(order,[]);
      const request=fields.connect.fire("click");
      await new Promise(resolve=>setImmediate(resolve));
      assert.deepEqual(order,["choose","auth"]);
      assert.match(fields.status.textContent,/認証/);
      if(result==="abort") await fields.disconnect.fire("click");
      finish(result==="abort"?"paired":result);
      await request;
      if (result==="busy") assert.match(fields.status.textContent,/登録中/);
      if (result==="unknown") assert.match(fields.status.textContent,/車体を確認/);
      if (result==="failed") assert.match(fields.linkResult.textContent,/デバイスの追加.*すべてのデバイスを表示/);
      assert.deepEqual(order,["choose","auth",...(["registered","paired"].includes(result)
        ? ["gatt","?#"] : result==="abort"?["abort"]:[])]);
    } finally {page.close();}
  }
});

test("SD 再作成後の接続失敗、サービス検索の時間切れ、映像停止中の再接続",async()=>{
  const doc=new Element(),device=new Element(),events=new Element(),tx=new Element(),writes=[];
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines","linkResult",
    "camera-tab","pause-video","photo-status","pc-status"].map(id=>[id,new Element()]));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=()=>[];
  tx.startNotifications=async()=>{};
  const rx={writeValueWithResponse:async data=>writes.push(readCommand(data))};
  let attempts=0,closed=0,late;
  const service={getCharacteristic:async id=>id.startsWith("6e400002")?rx:tx};
  device.gatt={
    async connect(){
      attempts++;
      if(attempts===1) throw new DOMException("Connection attempt failed.","NetworkError");
      if(attempts===2) return {getPrimaryService:()=>new Promise(resolve=>{late=resolve;})};
      return {getPrimaryService:async()=>service};
    },
    disconnect(){closed++;}
  };
  const page=setupPage(doc,{requestDevice:async()=>device},{events,serviceTimeoutMs:20,
    pairSelected:async()=>"paired",openSettings:assert.fail});
  try {
    await fields["pause-video"].fire("click");
    await fields.connect.fire("click");
    assert.match(fields.linkResult.textContent,/SDを書き直した後.*再登録/);
    await fields.connect.fire("click");
    assert.equal(fields.connect.disabled,false);
    assert.match(fields.status.textContent,/時間切れ.*もう一度/);
    assert.equal(closed,2);
    assert.deepEqual(writes,[]);
    await fields.connect.fire("click");
    late(service);
    for(const text of ["CSD4#",...capabilities,"CI#","CJ#","PC1#","V4#","S,34.12,00000,---#"]){
      await tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(text)}});
    }
    assert.equal(attempts,3);
    assert.equal(fields.status.textContent,"接続済み · V4.0 実機");
    assert.equal(fields.range.textContent,"34.12 cm");
    assert.equal(fields["photo-status"].textContent,"映像を停止中");
    assert.equal(fields["pc-status"].textContent,"映像を停止中");
    assert.deepEqual(writes,["?#","V4#"]);
  } finally {page.close();}
});

test("BT の認証準備に失敗したら内部エラーを出さず、SD の登録方法を案内する", async()=>{
  const doc=new Element(),device=new Element(),tx=new Element(),events=new Element();
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(id=>[id,new Element()]));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=()=>[];
  tx.startNotifications=async()=>{};
  const rx={writeValueWithResponse:async()=>{}};
  const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002") ? rx : tx};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async()=>service})};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,pairSelected:async()=>"paired",
    dual:{active:()=>true,released(){},proof:async()=>{throw Error("internal error");}}});
  try {
    await page.connect();
    const value=new DataView(new ArrayBuffer(17));
    value.setUint8(0,0xf2);
    await tx.fire("characteristicvaluechanged",{target:{value}});
    await new Promise(setImmediate);
    assert.match(fields.status.textContent,/PC 登録.*SD書き込み.*2 台目/);
    assert.doesNotMatch(fields.status.textContent,/internal error/);
    assert.equal(fields.connect.disabled,false);
  } finally {page.close();}
});

test("登録済み BT がサービス検出前に毎回すぐ切れた場合に限り、再試行後に SD と再登録を案内する",async t=>{
  t.mock.timers.enable({apis:["Date","setTimeout"],now:Date.UTC(2026,0,1)});
  const doc=new Element(),device=new Element(),events=new Element(),history=[];
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(id=>[id,new Element()]));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=()=>[];
  device.id="selected";
  let attempts=0,auth=0;
  device.gatt={disconnect(){},connect:async()=>{
    attempts++;
    return {getPrimaryService:()=>new Promise(()=>{})};
  }};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,
    record:(stage,value)=>history.push([stage,value]),pairSelected:async()=>{auth++;return "paired";},
    dual:{active:()=>true,released(){},proof:assert.fail}});
  try {
    for(const delay of [225,3000]) {
      const first=page.connect();
      await new Promise(setImmediate);
      for(const seconds of [4,8,16,0]) {
        t.mock.timers.tick(delay);
        device.fire("gattserverdisconnected");
        await new Promise(setImmediate);
        if(!seconds) break;
        assert.match(fields.status.textContent,new RegExp(seconds+"秒後に再接続"));
        t.mock.timers.tick(seconds*1000);
        await new Promise(setImmediate);
      }
      await first;
      if(delay===225) assert.match(fields.status.textContent,/SD.*Windows.*AiDiy PieCar BT.*再接続/);
      else assert.match(fields.status.textContent,/自動復旧を終了/);
    }
    assert.deepEqual([attempts,auth],[8,2]);
    assert.equal(history.filter(([,v])=>v==="early_gatt_disconnect").length,1);
  } finally {page.close();}
});

test("BT 登録の照合は一度だけ。準備中の XE・XB や送信失敗を操縦エラーや無応答と混同しない",async t=>{
  t.mock.timers.enable({apis:["Date","setInterval","setTimeout"],now:Date.UTC(2026,0,1)});
  for(const [mode,reason,message] of [
    ["XE#","registration_or_prepare_failed",/登録照合.*車体の準備/],
    ["XB#","control_busy",/車体を使用中/],
    ["prepare","prepare_failed",/制御準備/],
    ["fail","write_proof NotSupportedError",/送信できません/],
    ["timeout","registration_timeout",/応答がありません/],
    ["drop","registration_disconnected",/準備中に切断/],
  ]) {
    const doc=new Element(),device=new Element(),tx=new Element(),events=new Element();
    const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(id=>[id,new Element()]));
    doc.getElementById=id=>fields[id];
    doc.querySelectorAll=()=>[];
    const writes=[],log=[];
    device.id="selected";
    tx.startNotifications=async()=>{};
    const rx={writeValueWithResponse:async bytes=>{
      writes.push(bytes[0]===0xf3?"proof":readCommand(bytes));
      if(mode==="fail" && bytes[0]===0xf3) throw new DOMException("private","NotSupportedError");
    }};
    const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002") ? rx : tx};
    device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async()=>service})};
    const page=setupPage(doc,{requestDevice:async()=>device},{events,pairSelected:async()=>"paired",
      record:(stage,value)=>log.push([stage,value]),
      dual:{active:()=>true,released(){},proof:async()=>new Uint8Array(16)}});
    const frame=value=>tx.fire("characteristicvaluechanged",{target:{value}});
    const text=value=>frame(new TextEncoder().encode(value));
    try {
      await page.connect();
      const challenge=new DataView(new ArrayBuffer(17));
      challenge.setUint8(0,0xf2);
      frame(challenge);
      await new Promise(setImmediate);
      frame(challenge);
      t.mock.timers.tick(1200);
      await new Promise(setImmediate);
      if(mode==="prepare") {text("LOG#");text("XE#");}
      else if(mode==="drop") device.fire("gattserverdisconnected");
      else if(mode.endsWith("#")) text(mode);
      if(mode!=="timeout") assert.equal(fields.connect.disabled,false);
      t.mock.timers.tick(35000);
      await new Promise(setImmediate);
      assert.match(fields.status.textContent,message);
      assert.deepEqual(writes,["?#","proof"]);
      assert.deepEqual(log.filter(([stage])=>stage==="error"||stage==="retry"),[["error",reason]]);
      assert.equal(log.filter(([,v])=>v==="challenge").length,1);
      assert.equal(log.filter(([,v])=>v==="proof_sent").length,mode==="fail"?0:1);
    } finally {page.close();}
  }
});

test("統合リモコンは登録済み BT の接続失敗時に SD 再作成後の確認先を案内する",async()=>{
  const doc=new Element(),device=new Element(),events=new Element();
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(id=>[id,new Element()]));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=()=>[];
  let attempts=0;
  device.gatt={disconnect(){},connect:async()=>{
    attempts++;
    throw new DOMException("Connection attempt failed.","NetworkError");
  }};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,pairSelected:async()=>"paired",
    dual:{active:()=>true,released(){}}});
  try {
    await page.connect();
    assert.equal(attempts,1);
    assert.match(fields.status.textContent,/BT.*SD.*Windows.*登録/);
  } finally {page.close();}
});

for(const earlyPingFailure of [false,true]) test(earlyPingFailure ?
  "BT は V4 応答直後の PING 書き込み失敗でも選択済みの機体だけに停止状態で再接続する" :
  "同じ登録済み BT に再接続。選択とペアリングは一度だけ、停止したまま再認証する",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const doc=new Element(),device=new Element(),tx=new Element(),events=new Element();
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(id=>[id,new Element()]));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=()=>[];
  tx.startNotifications=async()=>{};
  const writes=[];
  const rx={writeValueWithResponse:async bytes=>{
    const command=readCommand(bytes);
    writes.push(command);
    if(earlyPingFailure && attempts===2 && command==="PING#")
      throw new DOMException("Operation failed","NotSupportedError");
  }};
  const frame=s=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(s)}});
  let picks=0,auth=0,attempts=0,released=0,restored=0;
  device.id="same";
  device.gatt={disconnect(){},connect:async()=>{
    if(++attempts===1) throw new DOMException("Temporary failure","NetworkError");
    return {getPrimaryService:async()=>({getCharacteristic:async uuid=>uuid.startsWith("6e400002")?rx:tx})};
  }};
  const page=setupPage(doc,{requestDevice:async()=>{picks++;return device;}},{events,
    pairSelected:async()=>{auth++;return "paired";},dual:{active:()=>true,released(){released++;},reconnected(){restored++;}}});
  try {
    await page.connect();
    assert.match(fields.status.textContent,/4秒後に再接続/);
    for(const seconds of [4,8]) {
      assert.equal(released,0);
      t.mock.timers.tick(seconds*1000);
      await new Promise(setImmediate);
      for(const s of [...capabilities,"PC1#","V4#"]) await frame(s);
      await new Promise(setImmediate);
      assert.equal(restored,seconds===4?1:2);
      if(!earlyPingFailure || seconds===8) {
        assert.equal(fields.disconnect.textContent,"切断");
        device.fire("gattserverdisconnected");
      } else assert.match(fields.status.textContent,/8秒後に再接続/);
      assert.equal(fields.disconnect.textContent,"中止");
    }
    assert.deepEqual(writes,["?#","V4#","PING#","?#","V4#","PING#"]);
    fields.disconnect.fire("click");
    assert.equal(released,1);
    t.mock.timers.tick(30000);
    await new Promise(setImmediate);
    assert.deepEqual([picks,auth,attempts],[1,1,3]);
  } finally {page.close();}
});

test("no camera service allows manual controls, and sensor stop messages follow live samples",async()=>{
  const doc=new Element(), device=new Element(), tx=new Element(), events=new Element(), written=[];
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines","camera-tab","pause-video",
    "photo-status","drive-hint","connection-help","sd-help","sd-mode","sd-hint"].map(id=>[id,new Element()]));
  const forward=Object.assign(new Element(),{dataset:{dir:"F"}});
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=selector=>selector==="[data-dir]"?[forward]:[];
  tx.startNotifications=async()=>{};
  const rx={writeValueWithResponse:async bytes=>written.push(readCommand(bytes))};
  device.gatt={connect:async()=>({getPrimaryService:async uuid=>{
    if (!uuid.startsWith("6e4000")) throw Error("no camera");
    return {getCharacteristic:async id=>id.startsWith("6e400002")?rx:tx};
  }}),disconnect(){}};
  const page=setupPage(doc,{requestDevice:async()=>device},{events});
  const frame=value=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  try {
    await fields.connect.fire("click");
    for(const value of ["CSD4#",...capabilities,"PC1#","V4#","S,37.64,11111,---#"])await frame(value);
    assert.equal(fields["pause-video"].hidden,true);
    assert.match(fields["drive-hint"].textContent,/微速/);
    assert.match(fields["sd-hint"].textContent,/ライン検出/);
    await frame("S,1.20,10001,---#");
    assert.match(fields["drive-hint"].textContent,/微速/);
    assert.doesNotMatch(fields.status.textContent,/黒い停止線/);
    await frame("S,29.63,10001,---#");
    assert.match(fields["drive-hint"].textContent,/指令上限 15％/);
    assert.equal(forward.disabled,false);
    assert.ok(!written.some(value=>value.startsWith("STEP,")));
    await forward.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(written.at(-1),"F,15,15#");
    await fields.disconnect.fire("click");
    assert.equal(forward.disabled,true);
    assert.equal(fields["pause-video"].hidden,false);
  } finally {page.close();}
});

test("a classic-only adapter never starts a BLE watcher and replacement requires a fresh click", async () => {
  const doc = new Element(), events = new Element(), bluetooth = new Element();
  const fields = Object.fromEntries(["connect","connect-label","disconnect","status","range","lines",
    "connection-tip","pause-video","photo-status"].map(id => [id, new Element()]));
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  let state = "classic", attempts = 0;
  const page = setupPage(doc, bluetooth, {
    events, checkBluetooth: async () => state,
    requestDevice: async () => { attempts++; throw Object.assign(new Error(),{name:"NotFoundError"}); },
  });
  try {
    assert.equal(fields.connect.disabled,true);
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(fields.status.textContent,/BLE 非対応/);
    assert.match(fields["connect-label"].textContent,/再確認/);
    for (const [value,label] of [["off","オフ"],["absent","未検出"],["no-central","検索不可"]]) {
      state = value;
      await fields.connect.fire("click");
      assert.ok(fields.status.textContent.includes(label));
    }
    state = "ready";
    await bluetooth.fire("availabilitychanged");
    assert.equal(fields["connect-label"].textContent,"Bluetooth で接続");
    assert.equal(attempts,0);
    await fields.connect.fire("click");
    assert.equal(attempts,1);
  } finally { page.close(); }
});

test("SD shutdown requires a stopped vehicle and explicit confirmation", async () => {
  const doc = new Element(), events = new Element(), tx = new Element(), device = new Element();
  const fields = Object.fromEntries(["connect","disconnect","status","range","lines","pause-video","photo-status",
    "poweroff","poweroff-dialog","poweroff-confirm","poweroff-cancel",
    "connection-help","sd-help","sd-mode","sd-hint"].map(id => [id, new Element()]));
  const dialog = fields["poweroff-dialog"];
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  tx.startNotifications = async () => {};
  const written = [];
  const rx = {writeValueWithResponse: async bytes => {written.push(readCommand(bytes));}};
  const service = {getCharacteristic: async uuid => uuid.startsWith("6e400002") ? rx : tx};
  device.gatt = {connect: async () => ({getPrimaryService: async () => service}), disconnect() {}};
  const page = setupPage(doc, {requestDevice: async () => device}, {events});
  const frame = value => tx.fire("characteristicvaluechanged", {target:{value:new TextEncoder().encode(value)}});
  const advance = () => events.fire("keydown", {code:"ArrowUp",preventDefault(){}});
  try {
    assert.equal(fields.poweroff.hidden, true);
    assert.equal(fields["sd-help"].hidden, true);
    await fields.connect.fire("click");
    await frame("CSD#");
    for (const feature of capabilities) await frame(feature);
    await frame("PC1#");
    await frame("V4#");
    assert.equal(fields["connection-help"].hidden, true);
    assert.equal(fields["sd-mode"].textContent, "模擬");
    assert.match(fields["sd-hint"].textContent, /車輪は動きません/);
    assert.equal(fields.poweroff.hidden, false);
    assert.equal(fields.poweroff.disabled, true);
    await fields["pause-video"].fire("click");
    await advance();
    assert.equal(fields.poweroff.disabled, true);
    await fields.poweroff.fire("click");
    assert.ok(!dialog.open);
    page.stop();
    await fields.poweroff.fire("click");
    assert.equal(dialog.open, true);
    const before = written.length;
    await advance();
    await fields["poweroff-cancel"].fire("click");
    await fields["poweroff-confirm"].fire("click");
    assert.equal(written.length, before);
    await fields.poweroff.fire("click");
    await fields["poweroff-confirm"].fire("click");
    await advance();
    assert.deepEqual(written.slice(before), ["OFF#"]);
    await frame("OFF#");
    assert.match(fields.status.textContent, /終了処理を開始/);
    assert.equal(fields.poweroff.hidden, true);
    assert.equal(fields["sd-help"].hidden, true);
    assert.equal(fields["connection-help"].hidden, false);
  } finally {
    page.close();
  }
});

test("one exposure, automatic page reads, CRC check, and release", async () => {
  const {readPhoto, checksum32} = require("../assets/piecar-bluetooth.js");
  const original = new Uint8Array(4001);
  original[0] = 255;
  original[1] = 216;
  original[3999] = 255;
  original[4000] = 217;
  for (let i = 2; i < 3999; i++) original[i] = i % 251;
  const meta = new DataView(new ArrayBuffer(16));
  meta.setUint8(0, 2);
  meta.setUint8(1, 2);
  meta.setUint32(2, 5, true);
  meta.setUint32(6, original.length, true);
  meta.setUint32(10, checksum32(original), true);
  meta.setUint16(14, 480, true);
  let captures = 0, releases = 0, page = [0, 0];
  const camera = {
    control: {async writeValueWithResponse(value) {
      const view = value instanceof DataView ? value : new DataView(value.buffer);
      if (view.getUint8(0) === 1) captures++;
      if (view.getUint8(0) === 3) releases++;
      if (view.getUint8(0) === 2) page = [view.getUint32(5, true), view.getUint16(9, true)];
    }},
    meta: {readValue: async () => meta},
    data: {async readValue() {
      const [offset, amount] = page;
      // Emulate a platform limiting a returned page to a 22-byte ATT response.
      const payload = original.subarray(offset, offset + Math.min(amount, 14));
      const data = new Uint8Array(8 + payload.length);
      const value = new DataView(data.buffer);
      value.setUint32(0, 5, true);
      value.setUint32(4, offset, true);
      data.set(payload, 8);
      return value;
    }},
  };
  assert.deepEqual(await readPhoto(camera), original);
  assert.equal(captures, 1);
  assert.equal(releases, 1);
  meta.setUint32(10, 1, true);
  await assert.rejects(readPhoto(camera), /照合/);
  assert.equal(releases, 2);
  meta.setUint32(6,8193,true);
  await assert.rejects(readPhoto(camera), /サイズ情報/);
  assert.equal(releases, 3);
});

function liveRemote(onWrite, frameGapMs=40, {power=["25","28","31"], features=capabilities, camera=["CI#","CJ#"], cameraEnabled=true, logs, staleMs=80, pauseButton=true, record, panel}={}) {
  const fields = Object.fromEntries(["connect","disconnect","status","lines","range","pause-video","camera-tab",
    "photo-image","photo-status","photo-placeholder","drive-hint","bt-colors","bt-mono","bt-color"].map(id=>[id,new Element()]));
  if(!pauseButton) delete fields["pause-video"];
  fields["bt-mono"].checked=true;
  fields["photo-image"].hidden=true;
  fields["photo-image"].removeAttribute=()=>{};
  const doc=new Element(), device=new Element(), tx=new Element(), forward=new Element(), events=new Element();
  forward.dataset={dir:logs?"前進":"F"};
  doc.querySelectorAll = selector => selector==="[data-dir]" ? [forward] : [];
  doc.getElementById = id => fields[id];
  const notify = value => tx.fire("characteristicvaluechanged",{target:{value:typeof value==="string"?new TextEncoder().encode(value):value}});
  tx.startNotifications=async()=>{};
  const writes=[], acks=[], modes=[];
  let request, number=0;
  const rx={async writeValueWithResponse(data){
    let command=data[0]===0xf0 ? "start" : data[0]===0xf1 ? "end" : readCommand(data);
    if(data.length>=6 && data.at(-1)===35) {
      const plain=new TextDecoder().decode(data.slice(0,-5))+"#";
      if(plain==="PING#" || require("../../protocol/robo_vehicle_bt.js").piecar.btMotion(plain)) {
        command=plain;
        acks.push([command,new DataView(data.buffer,data.byteOffset).getUint32(data.length-5,true)]);
      }
    }
    writes.push(command);
    if(command==="start") {
      assert.equal(data.length,18);
      request=data.slice();modes.push(data[1]);
    }
    if (onWrite) await onWrite(command);
    if(command==="?#") for(const f of [...features,...camera,"PC1#"]) await notify(f);
    if(command==="V4#") await notify("V4#");
    if(command.startsWith("PING")) await notify("S,33.00,00000,---#");
  }};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async id=>{
    if(id.startsWith("d8591005")) throw Error("fixed");
    if(logs && id.startsWith("6e400004")) return logs;
    return id.startsWith("6e400002") ? rx : tx;
  }})})};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,staleMs,frameGapMs,retryMs:20,record,
    dual:logs?{panel,active:()=>true,camera:()=>cameraEnabled,released(){}}:undefined,
    readMotorPower:async()=>power});
  async function frame() {
    const key=await crypto.subtle.importKey("raw",request.slice(2),"AES-GCM",false,["encrypt"]);
    const iv=new Uint8Array(12), img=Uint8Array.of(255,216,10,255,217);
    const id=new Uint8Array(4);
    new DataView(id.buffer).setUint32(0,++number,true);
    iv.set(id);
    const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:id},key,img);
    const bytes=new Uint8Array([255,...id,0,0,33,0,...iv,...new Uint8Array(encrypted)]);
    return notify(new DataView(bytes.buffer));
  }
  return {page,fields,forward,events,writes,frame,notify,acks,modes};
}

test("統合版 BT は Vue の速度とセンサー値を更新し、単独デモの表示には書き込まない",async()=>{
  const {操作表示を作成}=require("../aidiy_piecar/remote/components/車体操作/操作表示.mjs");
  const 接続={BT:true},機能={};
  const {BT表示,接続解除}=操作表示を作成(接続,機能,require("../aidiy_piecar/remote/wheels.js"));
  const {page,fields,notify,writes,events,forward}=liveRemote(undefined,40,{logs:{},panel:BT表示});
  try {
    await page.connect({speed:2});
    await until(()=>writes.includes("start"));
    assert.equal(接続.接続不可,true);
    assert.equal(接続.速度,2);
    assert.equal(接続.速度一覧[2].出力,"28%");
    assert.equal(接続.方向不可,false);
    assert.equal(機能.応答,"停止");
    await notify("S,13.75,01000,---#");
    assert.equal(機能.距離,"13.75 cm");
    assert.equal(機能.ライン,"01000");
    assert.ok(機能.ライン注意 && 機能.距離注意 && 接続.操縦注意);
    assert.equal(fields.lines.textContent,undefined);
    await forward.fire("pointerdown",{button:0,pointerId:7});
    await until(()=>writes.some(code=>code.startsWith("F,")));
    assert.equal(接続.方向,"前進");
    assert.equal(機能.応答,"前進");
    await events.fire("pointerup",{pointerId:7});
    await until(()=>writes.includes("STOP#"));
    assert.equal(機能.応答,"停止");
  } finally { page.close(); }
  assert.equal(接続.方向不可,true);
  assert.equal(接続.接続不可,false);
  assert.equal(機能.距離,"未取得");
  assert.equal(機能.ライン,"-----");
  接続解除();
  assert.equal(接続.プログラム,"PieCar Control");
  assert.ok(!機能.距離注意 && !機能.ライン注意);
});

test("BT の試聴は明示して一度だけ送り、開始と完了を区別する",async()=>{
  const {page,writes,notify}=liveRemote(null,40,{features:["LOG#",...capabilities],logs:{}});
  const test="SPK,1233:1719,30#";
  try {
    await page.connect();
    await until(()=>writes.includes("start"));
    assert.equal(writes.includes(test),false);
    let done=false;
    const playback=page.testSpeaker().then(ok=>{done=true;return ok;});
    await until(()=>writes.includes(test));
    await notify("SPK,START#");
    assert.equal(await page.testSpeaker(),false);
    assert.equal(done,false);
    await notify("SPK,DONE#");
    assert.equal(await playback,true);
    await notify("ECHO,ON#");
    assert.equal(await page.testSpeaker(),false);
    assert.equal(writes.filter(x=>x===test).length,1);
    await notify("ECHO,OFF#");
    const next=page.testSpeaker();
    await until(()=>writes.filter(x=>x===test).length===2);
    await notify("SPK,NG#");
    assert.equal(await next,false);
    assert.equal(parseFrame("SPK,DONE,0#"),null);
  } finally {page.close();}
});

test("遅い通信確認に続いてオウム返しを一回だけ設定し、古いオフ通知で失敗にしない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  let slow=false,release;
  const {page,writes,notify}=liveRemote(async command=>{
    if(command==="PING#" && slow) await new Promise(resolve=>{release=resolve;});
  },40,{features:["LOG#",...capabilities],cameraEnabled:false,logs:{}});
  try {
    await page.connect();
    await until(()=>writes.includes("PING#"));
    await notify("ECHO,OFF#");
    await new Promise(setImmediate);
    const at=writes.length;
    slow=true;
    t.mock.timers.tick(150);
    await until(()=>!!release);
    const enable=page.setEcho(true);
    assert.equal(await page.setEcho(true),false);
    t.mock.timers.tick(300);
    slow=false;
    release();
    await until(()=>writes.includes("ECHO,ON#"));
    await notify("ECHO,OFF#");
    await notify("ECHO,START#");
    assert.equal(await enable,true);
    assert.deepEqual(writes.slice(at),["PING#","ECHO,ON#","PING#"]);
    const disable=page.setEcho(false);
    await until(()=>writes.includes("ECHO,OFF#"));
    await notify("ECHO,NG#");
    assert.equal(await disable,false);
  } finally {page.close();}
});

test("150 ms を超える通信確認が続いてもログ選択と読み出しを先送りし続けない", async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  let slow=false, pending=0, release;
  const logs={
    async writeValueWithResponse(bytes){
      writes.push(new TextDecoder().decode(bytes));
      t.mock.timers.tick(150);
    },
    async readValue(){
      writes.push("read");
      return new TextEncoder().encode(JSON.stringify({page:1,next:null,entries:[]}));
    },
  };
  const {page,writes}=liveRemote(async cmd=>{
    if(cmd!=="PING#" || !slow) return;
    if(++pending===1) await new Promise(resolve=>{release=resolve;});
    // 書き込みを待っている間に次の定期確認が来る。旧処理でも無限ループにはしない。
    if(pending<=6) t.mock.timers.tick(150);
  },40,{features:["LOG#",...capabilities],cameraEnabled:false,logs});
  try {
    await page.connect();
    await until(()=>writes.includes("PING#"));
    await new Promise(setImmediate);
    const at=writes.length;
    slow=true;
    t.mock.timers.tick(150);
    await until(()=>!!release);
    const result=page.getLogs();
    release();
    assert.deepEqual(await result,[]);
    const commands=writes.slice(at);
    assert.deepEqual(commands.slice(0,5),["PING#","PING#","LOG,01,01#","PING#","read"]);
  } finally { slow=false; release?.(); page.close(); }
});

test("BTログ取得時は直前にセンサー通知が届いても送信から150msで確認し、中断箇所を残す",async t=>{
  t.mock.timers.enable({apis:["Date","setInterval"],now:10000});
  const reports=[];
  let fail=false;
  const logs={
    async writeValueWithResponse(bytes) {
      writes.push(new TextDecoder().decode(bytes));
      // 150ms のタイマーを止めたまま、センサー通知だけがページ指定の直前に遅着する。
      t.mock.timers.setTime(Date.now()+149);
      await notify("S,33.00,00000,---#");
      t.mock.timers.setTime(Date.now()+1);
    },
    async readValue() {
      writes.push("read");
      if(fail) throw Error("private");
      return new TextEncoder().encode(JSON.stringify({page:1,next:null,entries:[]}));
    }
  };
  const {page,writes,notify}=liveRemote(null,40,{features:["LOG#",...capabilities],cameraEnabled:false,logs,
    record:(stage,value)=>{if(stage==="btlogs") reports.push(value);}});
  try {
    await page.connect();
    await until(()=>writes.includes("PING#"));
    await new Promise(setImmediate);
    assert.deepEqual(await page.getLogs(),[]);
    assert.deepEqual(writes.slice(-3),["LOG,01,01#","PING#","read"]);
    fail=true;
    await assert.rejects(page.getLogs(),/private/);
    assert.deepEqual(reports,["complete/read/1/150","interrupted/read/1/150"]);
  } finally { page.close(); }
});

test("BT ログは映像の停止完了を待ち、ページ選択と読み出しの間も通信確認を通す",async t=>{
  t.mock.timers.enable({apis:["Date"],now:10000});
  let finish,fail=false;
  const logs={
    writeValueWithResponse:async bytes=>{
      writes.push(new TextDecoder().decode(bytes));
      t.mock.timers.tick(190);
    },
    readValue:async()=>{
      writes.push("read");
      if(fail) throw Error("read failed");
      return new TextEncoder().encode(JSON.stringify({page:1,next:null,entries:[]}));
    },
  };
  const {page,fields,forward,writes}=liveRemote(cmd=>{
    if(cmd==="end" && !fail) return new Promise(resolve=>{finish=resolve;});
  },40,{features:["LOG#",...capabilities],logs});
  try {
    await page.connect();
    await until(()=>writes.includes("start"));
    const result=page.getLogs();
    await new Promise(setImmediate);
    assert.equal(forward.disabled,true);
    assert.equal(writes.at(-1),"end");
    finish();
    assert.deepEqual(await result,[]);
    await until(()=>writes.filter(c=>c==="start").length===2);
    // 映像停止・サービス取得中にも、通信確認が先に入ることがある。
    const section=writes.slice(writes.indexOf("end"));
    const select=section.indexOf("LOG,01,01#");
    assert.ok(select>=1 && section.slice(1,select).every(cmd=>cmd==="PING#"));
    assert.deepEqual(section.slice(select,select+3),["LOG,01,01#","PING#","read"]);
    assert.ok(section.slice(select+3,-1).every(cmd=>cmd==="PING#"));
    assert.equal(section.at(-1),"start");
    fail=true;
    await assert.rejects(page.getLogs(),/read failed/);
    await until(()=>writes.filter(c=>c==="start").length===3);
    await fields["pause-video"].fire("click");
    await assert.rejects(page.getLogs(),/read failed/);
    await new Promise(resolve=>setTimeout(resolve,30));
    assert.equal(writes.filter(c=>c==="start").length,3);
    assert.equal(fields["photo-status"].textContent,"映像を停止中");
  } finally {finish?.();page.close();}
});

test("連続映像が失敗しても静止画の撮影には切り替えない",async()=>{
  const {page,fields,writes,notify}=liveRemote();
  try {
    await fields.connect.fire("click");
    for(let n=1;n<=2;n++) {
      await until(()=>writes.filter(x=>x==="start").length===n);
      await notify("XJ#");
    }
    assert.equal(fields["photo-status"].textContent,"連続映像の取得失敗");
    assert.equal(fields["pause-video"].textContent,"映像を再開");
    await fields["pause-video"].fire("click");
    await until(()=>writes.filter(x=>x==="start").length===3);
    assert.ok(!writes.includes("\x01"));
  } finally { page.close(); }
});

// 送信周期と画像の経過時間を同じ時計で進め、別プロセスの負荷を操縦期限切れにしない。
function liveClock(t) {
  const start=1798190100000, realTimer=setTimeout;
  t.mock.timers.enable({apis:["Date","setTimeout","setInterval"],now:start});
  t.mock.method(performance,"now",()=>Date.now()-start);
  return async (check, advance=true)=>{
    // WebCrypto は実時間のワーカーで完了するので、復号待ち中は通信時計を進めない。
    for(let ms=0;ms<(advance?2200:6000);ms+=10) {
      if (advance) await new Promise(setImmediate);
      else await new Promise(resolve=>realTimer(resolve,10));
      if(check()) return;
      if (advance) t.mock.timers.tick(10);
    }
    assert.fail("BT応答の期限切れ "+check);
  };
}

test("統合画面は連続映像のエラー後も操縦を維持し、車載カメラを選び直せる",async t=>{
  const until=liveClock(t);
  const {page,fields,forward,events,writes,notify}=liveRemote(undefined,40,{pauseButton:false});
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await forward.fire("pointerdown",{button:0,pointerId:8});
    await until(()=>writes.includes("F,25,25#"));
    for(let n=1;n<=2;n++) {
      await until(()=>writes.filter(x=>x==="start").length===n);
      await notify("XJ#");
    }
    assert.match(fields["photo-status"].textContent,/車載カメラで再試行/);
    assert.equal(writes.includes("STOP#"),false);
    await fields["camera-tab"].fire("click");
    await until(()=>writes.filter(x=>x==="start").length===3);
    await until(()=>writes.includes("KEEP#"));
    await events.fire("pointerup",{pointerId:8});
    await until(()=>writes.includes("STOP#"));
    assert.deepEqual(writes.filter(x=>/^(F,|KEEP|STOP)/.test(x)),["F,25,25#","KEEP#","STOP#"]);
  } finally {page.close();}
});

test("白黒フレームのデコード中にカラーに切替えても前のフレームを後から表示しない",async()=>{
  const {page,fields,writes,modes,frame}=liveRemote(undefined,40,{staleMs:3000,pauseButton:false});
  const previous=globalThis.Image;
  let finish;
  globalThis.Image=class {async decode(){
    this.naturalWidth=modes.at(-1) ? 160 : 320;
    this.naturalHeight=this.naturalWidth*5/8;
    if(this.naturalWidth===320) await new Promise(resolve=>{finish=resolve;});
  }};
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    const old=frame();
    await until(()=>finish);
    fields["bt-mono"].checked=false;
    fields["bt-color"].checked=true;
    await fields["bt-color"].fire("change");
    await until(()=>modes.length===2);
    await frame();
    await until(()=>!fields["photo-image"].hidden);
    const current=fields["photo-image"].src;
    finish();
    await old;
    await new Promise(setImmediate);
    assert.equal(fields["photo-image"].src,current);
    assert.match(fields["photo-status"].textContent,/カラー.*160×100/);
  } finally {
    finish?.();
    page.close();
    if(previous===undefined) delete globalThis.Image;
    else globalThis.Image=previous;
  }
});

test("BTは合意済みの車体にPC設定の出力率だけを送る", async () => {
  const {page,fields,forward,events,writes}=liveRemote(undefined,40,{power:["24","27","30"]});
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await forward.fire("pointerdown",{button:0,pointerId:2});
    await until(()=>writes.some(code=>code.startsWith("F")));
    assert.deepEqual(writes.filter(code=>code==="end"||code.startsWith("F")),["F,24,24#"]);
    await events.fire("pointerup",{pointerId:2});
    await until(()=>writes.includes("STOP#"));
  } finally { page.close(); }
});

test("BTは識別だけのPiや必須機能が欠けたPiに対して操縦形式を切り替えない",async()=>{
  for(const options of [{features:[]}, ...capabilities.map(skip=>({features:capabilities.filter(x=>x!==skip)})),
                        {camera:[]}, {camera:["CJ#"]}]) {
    const {page,fields,forward,events,writes}=liveRemote(undefined,40,options);
    try {
      await fields.connect.fire("click");
      await until(()=>fields.status.textContent?.includes("通信仕様"));
      await forward.fire("pointerdown",{button:0,pointerId:2});
      await events.fire("keydown",{code:"ArrowUp",preventDefault(){}});
      assert.equal(forward.disabled,true);
      assert.deepEqual(writes,["?#"]);
    } finally { page.close(); }
  }
});

test("BT 白黒・カラーとも操縦中に画像を更新し、長押し継続と停止の間も受信を維持する", async t => {
  const until=liveClock(t);
  const {page,fields,forward,events,writes,frame,acks,modes}=liveRemote(undefined,40,{staleMs:3800});
  const old=globalThis.Image;
  globalThis.Image=class {async decode(){ this.naturalWidth=modes.at(-1) ? 160 : 320; this.naturalHeight=this.naturalWidth*5/8; }};
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    assert.deepEqual(modes,[0]);
    for (const n of [0,1]) {
      if (n) {
        fields["bt-mono"].checked=false;
        fields["bt-color"].checked=true;
        await fields["bt-color"].fire("change");
        await until(()=>modes.length===2);
        assert.deepEqual(modes,[0,1]);
      }
      await frame();
      await until(()=>!fields["photo-image"].hidden,false);
      const first=fields["photo-image"].src;
      assert.match(fields["photo-status"].textContent,n ? /カラー.*160×100/ : /白黒.*320×200/);
      const offset=writes.length;
      await forward.fire("pointerdown",{button:0,pointerId:1});
      await until(()=>writes.slice(offset).includes("F,25,25#"));
      assert.equal(fields["bt-color"].disabled,true);
      await frame();
      await until(()=>fields["photo-image"].src!==first,false);
      assert.equal(fields["photo-image"].hidden,false);
      await until(()=>writes.slice(offset).some(cmd=>cmd.startsWith("KEEP")));
      const keep=writes.slice(offset).find(cmd=>cmd.startsWith("KEEP"));
      assert.match(keep,/^KEEP,(15|25)#$/);
      assert.ok(acks.some(([cmd,id])=>cmd==="F,25,25#" && id===1+n*2));
      assert.ok(acks.some(([cmd,id])=>cmd===keep && id===2+n*2));
      await events.fire("pointerup",{pointerId:1});
      await until(()=>writes.slice(offset).includes("STOP#"));
      assert.equal(fields["bt-color"].disabled,false);
      assert.deepEqual(writes.slice(offset).filter(x=>x!=="PING#"),["F,25,25#",keep,"STOP#"]);
    }
    assert.deepEqual(writes.filter(x=>["start","end"].includes(x)),["start","end","start"]);
    await fields["pause-video"].fire("click");
    fields["bt-mono"].checked=true;
    fields["bt-color"].checked=false;
    await fields["bt-mono"].fire("change");
    assert.deepEqual(modes,[0,1]);
    await fields["pause-video"].fire("click");
    await until(()=>modes.length===3);
    assert.deepEqual(modes,[0,1,0]);
  } finally {
    page.close();
    if (old===undefined) delete globalThis.Image;
    else globalThis.Image=old;
  }
});

test("映像受信中の押し直しでは、車体の休止中に定期照会で送信枠を取らない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  let now=100;
  t.mock.method(performance,"now",()=>now);
  const {page,fields,forward,events,writes}=liveRemote();
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await forward.fire("pointerdown",{button:0,pointerId:3});
    await until(()=>writes.includes("F,25,25#"));
    await events.fire("pointerup",{pointerId:3});
    await until(()=>writes.includes("STOP#"));
    await new Promise(setImmediate);
    const turn=writes.length;
    await forward.fire("pointerdown",{button:0,pointerId:4});
    t.mock.timers.tick(300);
    assert.deepEqual(writes.slice(turn),[]);
    now+=160;
    await until(()=>writes.length>turn);
    assert.deepEqual(writes.slice(turn),["F,25,25#"]);
    await events.fire("pointerup",{pointerId:4});
    await until(()=>writes.at(-1)==="STOP#");
    await new Promise(setImmediate);
    t.mock.timers.tick(300);
    assert.equal(writes.at(-1),"PING#");
  } finally {page.close();}
});

test("ATT が空けば次の再試行を待たず左折する。解放済み・期限切れなら停止だけを送る", async t=>{
  // 押下の期限と受信監視を同じ仮想時間で進める。PC の負荷で模擬接続を切らない。
  t.mock.timers.enable({apis:["setInterval","setTimeout","Date"],now:Date.UTC(2026,0,1)});
  let now=1000;
  t.mock.method(performance,"now",()=>now);
  const flush=()=>new Promise(setImmediate);
  for(const state of ["held","released","expired"]) {
    let finish,block=false;
    const {page,events,writes,fields}=liveRemote(cmd=>{
      if(cmd==="PING#" && block) return new Promise(resolve=>{finish=resolve;});
    },40,{logs:{},cameraEnabled:false,power:["25","40","80"]});
    try {
      await page.connect();
      await flush();
      block=true;
      t.mock.timers.tick(150);
      assert.equal(typeof finish,"function");
      const at=writes.length;
      await events.fire("keydown",{code:"ArrowLeft",preventDefault(){}});
      await flush();
      // 325 ms まで通信中。その後、次の 25 ms 周期の前に応答が届く。
      for(let i=0;i<13;i++) {
        now+=25;
        t.mock.timers.tick(25);
        await flush();
      }
      assert.match(fields.status.textContent,/接続済み/);
      if(state==="released") await events.fire("keyup",{code:"ArrowLeft"});
      assert.deepEqual(writes.slice(at),[]);
      now+=state==="expired"?26:19;
      block=false;
      finish();
      await flush();
      const controls=()=>writes.slice(at).filter(cmd=>cmd!=="PING#");
      assert.deepEqual(controls(),state==="held"?["L,25#"]:["STOP#"],state);
      if(state==="held") await events.fire("keyup",{code:"ArrowLeft"});
      now+=1000;
      t.mock.timers.tick(1000);
      await flush();
      assert.deepEqual(controls(),state==="held"?["L,25#","STOP#"]:["STOP#"],state);
    } finally { block=false;finish?.();page.close(); }
  }
});

test("映像開始の応答待ちで短押ししても停止を先に送り、離した後に操縦しない",async()=>{
  let finish;
  const {page,fields,forward,events,writes}=liveRemote(command=>{
    if(command==="start" && !finish) return new Promise(resolve=>{finish=resolve;});
  });
  try {
    await fields.connect.fire("click");
    await until(()=>finish);
    await forward.fire("pointerdown",{button:0,pointerId:2});
    await events.fire("pointercancel",{pointerId:2});
    finish();
    await until(()=>writes.includes("STOP#"));
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.deepEqual(writes.filter(x=>!x.startsWith("PING")),["?#","V4#","start","STOP#"]);
  } finally { finish?.(); page.close(); }
});

test("映像を切らずに繰り返し操作し、映像の一時停止・再開中も近接停止が優先される",async()=>{
  let finish;
  const {page,fields,events,writes,notify}=liveRemote(command=>{
    if(command==="STOP#" && !finish) return new Promise(resolve=>{finish=resolve;});
  });
  const key=()=>events.fire("keydown",{code:"ArrowUp",preventDefault(){}});
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await key();
    await until(()=>writes.includes("F,25,25#"));
    await events.fire("keyup",{code:"ArrowUp"});
    await until(()=>finish);
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(writes.filter(x=>x==="start").length,1);
    finish();
    await new Promise(resolve=>setTimeout(resolve,180));
    await key();
    await until(()=>writes.filter(x=>x==="F,25,25#").length===2);
    await fields["pause-video"].fire("click");
    await fields["pause-video"].fire("click");
    await until(()=>writes.filter(x=>x==="start").length===2);
    await notify("S,1.90,10000,+00!#");
    assert.equal(writes.filter(x=>x==="STOP#").length,1);
    assert.match(fields["drive-hint"].textContent,/微速/);
    await events.fire("keyup",{code:"ArrowUp"});
    await until(()=>writes.filter(x=>x==="STOP#").length===2);
    assert.deepEqual(writes.filter(x=>!x.startsWith("PING")).slice(-6),["F,25,25#","STOP#","F,25,25#","end","start","STOP#"]);
  } finally { finish?.(); page.close(); }
});

async function until(check, timeout = 2000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("state not reached");
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

for (const ending of ["hold", "switch", "disconnect", "hide", "pan", "fixed"]) test(`still camera refresh expires stale frame and handles ${ending}`, async t => {
  // 期限切れと接続監視を同じ時計で進める。負荷で試験が中断しても通信断にしない。
  t.mock.timers.enable({apis:["Date", "setInterval", "setTimeout"], now: 10000});
  async function advance(ms) {
    t.mock.timers.tick(ms);
    await new Promise(resolve => setImmediate(resolve));
  }
  async function until(check, timeout = 2000) {
    for (let elapsed = 0; !check(); elapsed += 5) {
      if (elapsed >= timeout) assert.fail(`${ending}: ${check} / ${wire.join(" ")}`);
      await advance(5);
    }
  }
  const {checksum32} = require("../assets/piecar-bluetooth.js");
  const jpeg = Uint8Array.of(255, 216, 10, 20, 255, 217);
  const fields = Object.fromEntries(
    ["connect", "disconnect", "status", "range", "lines", "pause-video", "camera-tab", "camera-panel", "photo-placeholder", "photo-image", "photo-status"]
      .map(key => [key, new Element()]),
  );
  for (const id of ["camera-tab"]) fields[id].setAttribute = (key, value) => {fields[id][key] = value;};
  fields["photo-image"].hidden = true;
  fields["photo-image"].removeAttribute = key => { delete fields["photo-image"][key]; };
  const panButtons = ["L", "R"].map(side => Object.assign(new Element(), {dataset:{cameraPan:side}}));
  fields["camera-pan"] = { querySelectorAll: () => panButtons };
  const panWrites = [];
  const wire = [];
  const doc = new Element(), events = new Element(), forward = new Element();
  forward.dataset={dir:"F"};
  doc.querySelectorAll = selector=>selector==="[data-dir]" ? [forward] : [];
  doc.getElementById = key => fields[key];
  const tx = new Element(), device = new Element();
  let captures = 0, disconnects = 0, releases = 0, modes = 0;
  const holdDuringCapture = ending === "hold";
  let lastImage;
  let waitingSecond=true;
  const finishRead=()=>{waitingSecond=false;};
  const notify = frame => tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode(frame)}});
  tx.startNotifications = async () => {};
  const rx = {async writeValueWithResponse(data) {
    const command = readCommand(data);
    wire.push(command);
    if (command === "?#") {
      for(const feature of capabilities) await notify(feature);
      await notify("CI#");
      await notify("PC1#");
    }
    if (command === "V4#") { modes++; await notify("V4#"); }
    if (command === "PING#") await notify("S,30.00,00000,---#");
  }};
  const control = {async writeValueWithResponse(val) {
    const cmd = val instanceof DataView ? val.getUint8(0) : val[0];
    if (cmd === 3) { releases++; wire.push("release"); }
    if (cmd === 1) {
      captures++;
      wire.push("capture");
      // 2枚目の要求と同時に押す。短縮した画像期限とテスト側のポーリングを競合させない。
      if (holdDuringCapture && captures === 2) {
        lastImage = fields["photo-image"].src;
        forward.fire("pointerdown",{button:0,pointerId:8});
      }
    }
  }};
  const meta = {async readValue() {
    const m = new DataView(new ArrayBuffer(16));
    m.setUint8(0, 2);
    m.setUint8(1, captures>1 && waitingSecond ? 1 : 2);
    m.setUint32(2, 1, true);
    m.setUint32(6, jpeg.length, true);
    m.setUint32(10, checksum32(jpeg), true);
    m.setUint16(14, 480, true);
    return m;
  }};
  const data = {async readValue() {
    const b = new Uint8Array(8 + jpeg.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, 1, true);
    b.set(jpeg, 8);
    return v;
  }};
  device.gatt = {
    disconnect() { disconnects++; },
    connect: async () => ({
      getPrimaryService: async uuid => ({
        getCharacteristic: async ch => {
          if (ch.startsWith("d8591005")) {
            if (ending !== "pan") throw new Error("not present");
            return {async writeValueWithResponse(value) {
              const side = readCommand(value);
              panWrites.push(side);
              wire.push(side);
            }};
          }
          return uuid.startsWith("6e4") ? (ch.startsWith("6e400002") ? rx : tx)
            : ch.startsWith("d8591003") ? control : ch.startsWith("d8591004") ? meta : data;
        },
      }),
    }),
  };
  const useDefaultExpiry = ending === "switch";
  const page = setupPage(doc, {requestDevice: async () => device},
    {staleMs: useDefaultExpiry ? undefined : 80, frameGapMs: 10, events});
  try {
    if (["pan", "fixed"].includes(ending)) {
      assert.equal(fields["camera-pan"].hidden, true);
      await fields.connect.fire("click");
      await until(() => !fields["photo-image"].hidden);
      assert.equal(fields["camera-pan"].hidden, ending === "fixed");
      const panFirst=panButtons[0].fire("click");
      if (ending === "pan") {
        await panButtons[1].fire("click"); // Don't stack simultaneous commands.
        await panFirst;
        await until(() => wire.includes("L"));
        assert.deepEqual(panWrites, ["L"]);
      } else assert.deepEqual(panWrites, []);
      await fields["pause-video"].fire("click");
      assert.equal(fields["camera-pan"].hidden, true);
      await panButtons[1].fire("click");
      assert.deepEqual(panWrites, ending === "pan" ? ["L"] : []);
      return;
    }
    // Default selection starts the camera only after the common Bluetooth connection.
    assert.equal(captures, 0);
    await fields.connect.fire("click");
    await until(() => !fields["photo-image"].hidden);
    const shownAt = Date.now();
    assert.match(fields["photo-image"].src, /^blob:/);
    assert.equal(fields["photo-placeholder"].hidden, true);
    await until(() => captures === 2);
    if (holdDuringCapture) {
      const movement = "F,25,25#";
      assert.equal(forward.disabled,false);
      assert.equal(fields["photo-image"].hidden,false);
      assert.equal(fields["photo-status"].textContent,"操作中");
      await until(()=>wire.includes(movement));
      assert.equal(releases,2);
      assert.ok(wire.lastIndexOf("release") < wire.indexOf(movement));
      await advance(125);
      assert.equal(captures,2,"操作中は次の静止画を取得しない");
      assert.equal(fields["photo-image"].src,lastImage);
      assert.equal(fields["photo-image"].hidden,false);
      assert.equal(fields["photo-status"].textContent,"操作中");
      finishRead();
      await events.fire("pointerup",{pointerId:8});
      await until(()=>captures>=3 && !fields["photo-image"].hidden && fields["photo-image"].src!==lastImage);
      assert.ok(wire.indexOf("STOP#") > wire.indexOf(movement));
      assert.ok(wire.indexOf("STOP#") < wire.lastIndexOf("capture"));
      assert.equal(modes,1);
      return;
    }
    assert.equal(disconnects, 0);
    assert.equal(fields["photo-image"].hidden, false);
    await until(() => fields["photo-image"].hidden, useDefaultExpiry ? 4300 : 2000);
    if (useDefaultExpiry) assert.equal(Date.now() - shownAt, 3500, "default grace period is 3.5s");
    assert.equal(fields["photo-image"].src, undefined);
    assert.equal(fields["photo-placeholder"].hidden, false);
    if (ending === "switch") await fields["pause-video"].fire("click");
    if (ending === "disconnect") await fields.disconnect.fire("click");
    if (ending === "hide") {
      doc.hidden = true;
      await doc.fire("visibilitychange");
    }
    finishRead();
    if (ending === "switch") {
      await until(() => releases === 2);
      assert.equal(fields["pause-video"].textContent,"映像を再開");
      assert.equal(fields["photo-status"].textContent,"映像を停止中");
      assert.equal(disconnects, 0);
    } else {
      assert.equal(disconnects, 1);
    }
    await advance(45);
    assert.equal(captures, 2);
    assert.equal(fields["photo-image"].hidden, true);
    if (ending === "switch") {
      await fields["pause-video"].fire("click");
      await until(() => captures >= 3 && !fields["photo-image"].hidden);
    }
  } finally {
    page.close();
    finishRead();
  }
});

for(const preset of [false,true]) test(preset ?
  "統合リモコンの外部カメラ事前選択はBT接続後にだけ開き、切断で解放する" :
  "external camera follows tab and BLE; slow or stale frames cannot leak into another tab", async () => {
  const ids = ["connect","disconnect","status","range","lines","pause-video","camera-tab","pc-tab","camera-panel","pc-panel","pc-status","pc-placeholder","pc-image","pc-device","photo-status"];
  const fields = Object.fromEntries(ids.map(id=>[id,new Element()]));
  for (const id of ["camera-tab","pc-tab"]) fields[id].setAttribute = () => {};
  const doc = new Element(), tx = new Element(), device = new Element();
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  tx.startNotifications = async () => {};
  let opened=0, stopped=0, pending, callback;
  const video = fields["pc-image"];
  Object.assign(video,{dataset:{},readyState:4,play:async()=>{},
    requestVideoFrameCallback(fn){callback=fn;return 0;},
    cancelVideoFrameCallback(){callback=null;}});
  fields["pc-device"].value = "";
  fields["pc-device"].options = [{value:""}];
  const track = {readyState:"live",addEventListener(){},stop(){stopped++;}};
  const stream = {getTracks:()=>[track],getVideoTracks:()=>[track]};
  const media = {getUserMedia({audio}) {
    assert.equal(audio,false);
    if (++opened === 1) return new Promise(resolve=>{pending=resolve;});
    return Promise.resolve(stream);
  }};
  const rx = {async writeValueWithResponse(data){
    const message=readCommand(data);
    for(const frame of message==="?#" ? [...capabilities,"PC1#"] : message==="V4#" ? ["V4#"] : [])
      await tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(frame)}});
  }};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async uuid=>{
    if(!uuid.startsWith("6e4")) throw Error("no onboard camera");
    return {getCharacteristic:async char=>char.startsWith("6e400002")?rx:tx};
  }})};
  const page = setupPage(doc,{requestDevice:async()=>{
    assert.equal(opened,0);
    return device;
  }},{staleMs:60,media,dual:preset?{active:()=>true,released(){}}:undefined});
  try {
    if(preset) await page.connect({external:true});
    else {
      await fields["pc-tab"].fire("click");
      assert.equal(opened,0);
      await fields.connect.fire("click");
    }
    await until(()=>opened===1);
    await fields["camera-tab"].fire("click");
    pending(stream);
    await until(()=>stopped===1);
    assert.equal(video.srcObject,null);
    await fields["pc-tab"].fire("click");
    await until(()=>callback);
    callback(100,{captureTime:100});
    assert.equal(fields["pc-placeholder"].hidden,true);
    await until(()=>!fields["pc-placeholder"].hidden);
    assert.equal(video.srcObject,stream);
    callback(450,{captureTime:450});
    assert.equal(fields["pc-placeholder"].hidden,true);
    await fields.disconnect.fire("click");
    assert.equal(stopped,2);
    assert.equal(video.srcObject,null);
    assert.equal(fields["pc-placeholder"].hidden,false);
  } finally { page.close(); }
});

test("product photo only replaces the offline illustration after it loads", () => {
  const listeners = {};
  const photo = {complete: false, naturalWidth: 0, addEventListener: (event, fn) => { listeners[event] = fn; }};
  const illustration = {};
  setupProductPreview(photo, illustration);
  assert.equal(photo.hidden, true);
  assert.equal(illustration.hidden, false);
  photo.complete = true;
  listeners.error();
  assert.equal(photo.hidden, true);
  assert.equal(illustration.hidden, false);
  photo.naturalWidth = 360;
  listeners.load();
  assert.equal(photo.hidden, false);
  assert.equal(illustration.hidden, true);
  const cached = {};
  setupProductPreview(photo, cached);
  assert.equal(cached.hidden, true);
});

test("renderer requires V4 before sending a direction and two-digit power", async()=>{
  const connect=new Element(), disconnect=new Element(), pause=new Element(), events=new Element();
  const fields={connect,disconnect,status:new Element(),range:new Element(),lines:new Element(),
    "pause-video":pause,"photo-status":new Element()};
  const setting=(key,value)=>Object.assign(new Element(),{dataset:{[key]:String(value)},setAttribute(){}});
  const faster=setting("speed",3);
  const spin=Object.assign(new Element(),{dataset:{dir:"SR"}});
  const doc=new Element();
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=selector=>({"[data-dir]":[spin],"[data-speed]":[faster]})[selector] || [];
  const bt=new Element(), writes=[];
  bt.startNotifications=async()=>{};
  const notice=value=>bt.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  const rx={writeValueWithResponse:async bytes=>writes.push(readCommand(bytes))};
  const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002") ? rx : bt};
  const device=new Element();
  device.gatt={connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
  const page=setupPage(doc,{requestDevice:async()=>device},{events});
  try {
    assert.equal(faster.disabled,false);
    await faster.fire("click");
    await connect.fire("click");
    for(const feature of [...capabilities,"PC1#"]) await notice(feature);
    assert.deepEqual(writes,["?#","V4#"]);
    await pause.fire("click");
    assert.equal(spin.disabled,true);
    await notice("V4#");
    assert.equal(faster.disabled,false);
    await spin.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(writes.at(-1),"SR,25#");
    await notice("OK#");
    await events.fire("keydown",{code:"Space",preventDefault(){}});
    await notice("XT#");
    assert.equal(writes.at(-1),"STOP#");
  } finally { page.close(); }
});

test("BT の微速は全方向、低速以上は前進だけに適用し、欠測時は指令を 15％までにする",async t=>{
  let now=1000;
  t.mock.method(performance,"now",()=>now);
  const doc=new Element(),events=new Element(),device=new Element(),tx=new Element(),writes=[];
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines"].map(k=>[k,new Element()]));
  const speeds=["0","1","2","3"].map(speed=>Object.assign(new Element(),{dataset:{speed},setAttribute(k,v){this[k]=v;}}));
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=q=>q==="[data-speed]"?speeds:[];
  const frame=text=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(text)}});
  tx.startNotifications=async()=>{};
  const rx={writeValueWithResponse:async b=>writes.push(readCommand(b))};
  const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002")?rx:tx};
  device.gatt={connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,dual:{active:()=>true,released(){}},
    readMotorPower:async()=>["32","65","95"]});
  const check=async(code,expected)=>{
    now+=180;
    await events.fire("keydown",{code,preventDefault(){}});
    assert.equal(writes.at(-1),expected,code);
    await events.fire("keyup",{code});
    assert.equal(writes.at(-1),"STOP#");
  };
  try {
    await page.connect();
    for(const text of ["LOG#",...capabilities,"PC1#","V4#","S,34.00,00000,+00#"]) await frame(text);
    await new Promise(setImmediate);
    assert.deepEqual(speeds.map(b=>b.title),["全方向 15％","前進 32％","前進 65％","前進 95％"]);
    assert.deepEqual(speeds.map(b=>b["aria-pressed"]),["false","true","false","false"]);
    assert.deepEqual(speeds.map(b=>b.dataset.percent),["15%","32%","65%","95%"]);
    for(const [index,power] of [[0,"15"],[1,"32"],[2,"65"],[3,"95"]]){
      const side=index===0?"15":"32";
      await speeds[index].fire("click");
      await check("KeyW","F,"+power+","+power+"#");
      await check("ArrowDown","B,"+side+"#");
      await check("KeyA","L,"+side+"#");
      await check("KeyD","R,"+side+"#");
      await check("KeyQ","SL,"+side+"#");
      await check("KeyE","SR,"+side+"#");
      await check("ArrowUp","F,"+power+","+power+"#");
    }
    await frame("S,20.01,00000,+00#");
    await check("ArrowUp","F,95,95#");
    await frame("S,46.50,00000,~~~#");
    assert.equal(fields.range.textContent,"46.50 cm");
    await check("ArrowLeft","L,32#");
    await frame("S,1.60,00000,~~~!#");
    assert.equal(fields.range.textContent,"1.60 cm");
    await check("ArrowLeft","L,15#");
    await frame("S,20.00,00000,+00#");
    await check("ArrowUp","F,15,15#");
    await frame("S,--,00000,+00#");
    await check("ArrowUp","F,15,15#");
    await check("ArrowLeft","L,15#");
    for(const text of ["S,80.00,00-00,+00#","S,80.00,-----,+00#","S,--,-----,+00#"]) {
      await frame(text);
      await check("ArrowUp","F,15,15#");
      await check("KeyE","SR,15#");
    }
    await frame("S,80.00,00000,+00#");
    await check("ArrowUp","F,95,95#");
    page.close();
    writes.length=0;
    await page.connect({speed:2});
    for(const text of ["LOG#",...capabilities,"PC1#","V4#","S,80.00,00000,+00#"]) await frame(text);
    await new Promise(setImmediate);
    assert.deepEqual(speeds.map(b=>b["aria-pressed"]),["false","false","true","false"]);
    assert.equal(writes.some(command=>/^F,|^B,|^S?[LR],/.test(command)),false);
    await check("ArrowUp","F,65,65#");
    await check("ArrowLeft","L,32#");
  } finally {page.close();}
});

test("BTは登録照合に一度応答し、V4後に車輪の選択を照合してマイクを開始する",async()=>{
  for(const [hasMic,enabled] of [[true,true],[true,false],[false,true]]) {
    const doc=new Element(),events=new Element(),device=new Element(),tx=new Element();
    const fields=Object.fromEntries(["connect","disconnect","status","range","lines","photo-status","motion",
      "program","transfer","select","log-panel","activity","drive-hint"].map(k=>[k,new Element()]));
    doc.getElementById=id=>fields[id];
    doc.querySelector=()=>({inert:false});
    doc.querySelectorAll=()=>[];
    doc.hasFocus=()=>true;
    const frame=text=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(text)}});
    tx.startNotifications=async()=>{};
    let ready,echo,answer=true;
    const writes=[];
    const rx={writeValueWithResponse:async bytes=>{
      const cmd=bytes[0]===0xf3?"proof":readCommand(bytes);
      writes.push(cmd);
      if(cmd==="?#") {
        const value=new DataView(new ArrayBuffer(17));
        value.setUint8(0,0xf2);
        await tx.fire("characteristicvaluechanged",{target:{value}});
      }
      if(cmd==="V4#") await frame("V4#");
      if(cmd.startsWith("MIC,")) await frame(answer ? cmd : "MIC,NG#");
      if(cmd.startsWith("WHEEL,")) await frame(answer ? cmd : "WHEEL,NG#");
      if(cmd==="PING#") await frame("ECHO,OFF#");
    }};
    const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002")?rx:tx};
    device.gatt={connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
    const ui=setupPage(doc,{requestDevice:async()=>device},{events,dual:{
      active:()=>true,wheels:()=>false,microphone:()=>enabled,echoState:value=>echo=value,
      proof:async()=>new Uint8Array(16),
      state:value=>ready=value.ready,released(){}}});
    try {
      await ui.connect();
      await new Promise(setImmediate);
      assert.deepEqual(writes,["?#","proof"]);
      assert.equal(ready,false);
      if(hasMic) await frame("MIC#");
      for(const s of ["LOG#",...capabilities,"PC1#"]) await frame(s);
      await new Promise(setImmediate);
      assert.equal(ready,true);
      assert.equal(echo,"OFF");
      assert.deepEqual(writes,["?#","proof","V4#","WHEEL,OFF#",...hasMic && enabled ? ["MIC,ON#"] : [],"PING#"]);
      assert.equal(await ui.setWheels(true),true);
      assert.equal(await ui.setWheels(false),true);
      assert.deepEqual(writes.filter(s=>s.startsWith("WHEEL,")),["WHEEL,OFF#","WHEEL,ON#","WHEEL,OFF#"]);
      assert.equal(await ui.setMicrophone(false),true);
      assert.equal(await ui.setMicrophone(true),true);
      assert.deepEqual(writes.filter(s=>s.startsWith("MIC,")).slice(-2),hasMic?["MIC,OFF#","MIC,ON#"]:[]);
      answer=false;
      assert.equal(await ui.setWheels(true),false);
      assert.equal(await ui.setMicrophone(false),!hasMic);
      assert.equal(ready,true);
    } finally {ui.close();}
  }
});

test("BT 共通接続で初期同期、車体 init、ログの複数ページと遅い通信中の停止を確認する",async()=>{
  const doc=new Element(),events=new Element(),device=new Element(),tx=new Element();
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines","photo-status","motion",
    "program","transfer","select","log-panel","activity","drive-hint"].map(k=>[k,new Element()]));
  const forward=Object.assign(new Element(),{dataset:{dir:"前進"}});
  doc.getElementById=id=>fields[id];
  doc.querySelector=()=>({inert:false});
  doc.querySelectorAll=q=>q==="[data-dir]"?[forward]:[];
  doc.hasFocus=()=>true;
  const frame=text=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(text)}});
  tx.startNotifications=async()=>{};
  let page,finish,latest;
  const writes=[],selectors=[];
  const rx={writeValueWithResponse:async b=>{
    const cmd=readCommand(b);
    writes.push(cmd);
    if(cmd==="INIT#") frame("INIT,OK#");
  }};
  const logs={writeValueWithResponse:async bytes=>{const cmd=new TextDecoder().decode(bytes);selectors.push(cmd);page=Number(cmd.slice(7,9));},readValue:async()=>{
    if(page===1) await new Promise(resolve=>{finish=resolve;});
    return new TextEncoder().encode(JSON.stringify({page,next:page===1?2:null,
      entries:[{時刻:page,レベル:"INFO",機器名:"車体",イベント:page===1?"起動":"制御認証成功"}]}));
  }};
  const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002")?rx:uuid.startsWith("6e400004")?logs:tx};
  device.gatt={connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
  const ui=setupPage(doc,{requestDevice:async()=>device},{events,dual:{
    active:()=>true,state:value=>latest=value,released(){},report(){}},readMotorPower:async()=>["30","60","90"]});
  try {
    await ui.connect();
    await assert.rejects(ui.getLogs());
    for(const s of ["LOG#",...capabilities,"PC1#","V4#","S,--,00001,+00#"]) await frame(s);
    await new Promise(setImmediate);
    assert.equal(latest.ready,true);
    assert.equal(latest.available,true);
    assert.deepEqual(writes.slice(0,3),["?#","V4#","PING#"]);
    await ui.initialize();
    assert.equal(fields.status.textContent,"車体リセット完了");
    assert.ok(writes.includes("INIT#"));
    const result=ui.getLogs();
    await new Promise(setImmediate);
    assert.equal(forward.disabled,true);
    await forward.fire("pointerdown",{button:0,pointerId:1});
    ui.stop();
    finish();
    assert.deepEqual((await result).map(row=>row.イベント),["起動","制御認証成功"]);
    assert.deepEqual(selectors,["LOG,01,01#","LOG,01,02#"]);
    const pending=ui.getLogs();
    await new Promise(setImmediate);
    ui.cancelLogs();
    finish();
    await assert.rejects(pending,{name:"AbortError"});
    assert.deepEqual(selectors,["LOG,01,01#","LOG,01,02#","LOG,02,01#"]);
    const next=ui.getLogs();
    await new Promise(setImmediate);
    finish();
    assert.equal((await next).length,2);
    assert.deepEqual(selectors,["LOG,01,01#","LOG,01,02#","LOG,02,01#","LOG,03,01#","LOG,03,02#"]);
    const original=service.getCharacteristic;
    service.getCharacteristic=async()=>{ throw new DOMException("旧版","NotFoundError"); };
    await assert.rejects(ui.getLogs(),{code:"LOG_UNSUPPORTED"});
    service.getCharacteristic=original;
    assert.ok(writes.includes("STOP#"));
    assert.equal(writes.some(s=>s.startsWith("F")),false);
    await forward.fire("pointerdown",{button:0,pointerId:2});
    assert.equal(writes.at(-1),"F,15,15#");
    await events.fire("pointerup",{pointerId:2});
    await frame("S,35.00,00000,-15#");
    assert.equal(forward.disabled,true);
    await frame("S,35.00,00000,+00#");
    assert.equal(forward.disabled,false);
  } finally {ui.close();}
});

test("ログはページ番号、件数、時刻、レベルを検証し UTF-8 の JSON Lines にする",async()=>{
  const logs=require("../../protocol/robo_logs.js");
  const event={時刻:"2026-12-25T18:15:00.051+09:00",レベル:"INFO",機器名:"車体",イベント:"起動"};
  assert.equal(logs.jsonl([event]),JSON.stringify(event)+"\n");
  for(const bad of [{時刻:"not-date"},{レベル:"note"},{イベント:"改行\n"},{追加:"あ".repeat(1024)}])
    assert.throws(()=>logs.jsonl([{...event,...bad}]));
  await assert.rejects(logs.collect(async page=>({page,entries:[event],next:page})));
  await assert.rejects(logs.collect(async page=>({page,entries:[event],next:page+1})));
});
