const assert = require("node:assert/strict");
const {test} = require("node:test");
const {parseFrame, setupPage, setupProductPreview, describeBoot, errorKind} = require("../aidiy_piecar_bt/remote/remote.js");

test("PC diagnostics only save bounded stage records and no BLE address or exception message", async t => {
  const fs = require("node:fs/promises"), path = require("node:path");
  const temp = await fs.mkdtemp(path.join(require("node:os").tmpdir(),"piecar-log-"));
  t.after(async () => {await fs.rm(temp,{recursive:true,force:true});});
  const log = require("../aidiy_piecar_bt/remote/diagnostics.cjs").createLog(temp);
  log.record("pairing","unpaired");
  log.record("connect","notifications_enabled");
  const error = {name:"NetworkError",message:"Not paired with 00:11:22:33:44:55"};
  log.record("error","write_hello "+errorKind(error));
  log.record("error",error.message);
  log.record("unknown","invalid");
  log.record("pi","injected\nline");
  log.record("protocol","a".repeat(121));
  await log.flush();
  const data = await fs.readFile(log.file,"utf8");
  assert.equal(data,log.report());
  assert.match(data,/pairing unpaired/);
  assert.match(data,/write_hello authentication/);
  assert.doesNotMatch(data,/00:11:22:33:44:55|Not paired|invalid|injected|aaaaaa/);
});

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

test("live JPEG uses notifications and piggybacks delivery on heartbeat or movement", async () => {
  const {liveReceiver,controlBytes} = require("../aidiy_piecar_bt/remote/remote.js");
  const crypto = require("node:crypto").webcrypto;
  const received = [], errors = [];
  const r = await liveReceiver((jpeg,n)=>received.push([jpeg,n]),()=>errors.push(true),crypto);
  assert.equal(r.request.length,17);
  const key = await crypto.subtle.importKey("raw",r.request.slice(1),"AES-GCM",false,["encrypt"]);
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
  assert.deepEqual([...controlBytes("H#",1)],[72,1,0,0,0,35]);
  assert.deepEqual([...controlBytes("PA1#",2)],[80,65,49,2,0,0,0,35]);
  assert.deepEqual([...controlBytes("0#",2)],[48,35]);
  assert.deepEqual([...controlBytes("GA1#",2)],[71,65,49,2,0,0,0,35]);
  assert.deepEqual([...controlBytes("R#",2)],[82,2,0,0,0,35]);
});

test("only PieCar identity and valid sensor frames are recognized", () => {
  assert.equal(parseFrame("TB9#"), null);
  assert.deepEqual(parseFrame("PC1#"), {type: "hello"});
  assert.equal(parseFrame("CSD4#").mode, "V4.0 実機");
  assert.equal(parseFrame("CSDE#").mode, "車体初期化失敗・模擬");
  assert.deepEqual(parseFrame("S2.00,01-01#"), {type: "sample", distance: "2.00", lines: "01-01"});
  assert.equal(parseFrame("S--,-----#").distance, "--");
  assert.equal(parseFrame("S2.00,black#"), null);
  assert.equal(parseFrame("XO#").label, "停止：前方2cm以下");
});

test("UI cannot issue movement before handshake; clears on screen exit", async () => {
  const connect = new Element(), disconnect = new Element(), status = new Element(), pause = new Element();
  const range = new Element(), lines = new Element(), forward = new Element();
  const events = new Element(), turn = new Element(), rotate = new Element(), chooser = {open:false};
  turn.dataset = {command:"PU1#",turn:""};
  rotate.dataset = {command:"PR1#"};
  forward.dataset = {command: "PF1#"};
  const doc = new Element(), main = {inert:false};
  let focused = true;
  doc.querySelector = selector => selector === "main" ? main : null;
  doc.hasFocus = () => focused;
  doc.querySelectorAll = () => [forward,turn,rotate];
  doc.getElementById = id => ({connect, disconnect, status, range, lines, select:chooser, "pause-video": pause, "photo-status": new Element()})[id];
  const tx = new Element();
  tx.startNotifications = async () => {};
  const written = [];
  const rx = {writeValueWithResponse: async bytes => {written.push(new TextDecoder().decode(bytes));}};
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
    await tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode("PC1#")}});
    assert.equal(forward.disabled, false);
    await pause.fire("click");
    assert.equal(forward.disabled, false);
    await forward.fire("click"); // A synthetic click must not start movement.
    assert.deepEqual(written, ["?#"]);
    await forward.fire("pointerdown",{button:0,pointerId:1});
    assert.deepEqual(written, ["?#", "PF1#"]);
    await events.fire("pointerup",{pointerId:1});
    assert.equal(written.at(-1),"0#");
    assert.equal(turn.disabled,true);
    const beforeUnsupported=written.length;
    await turn.fire("pointerdown",{button:0,pointerId:1});
    await key("ArrowRight");
    assert.equal(written.length,beforeUnsupported);
    await key("KeyE");
    assert.equal(written.at(-1),"PR1#");
    await events.fire("keyup",{code:"KeyE"});
    assert.equal(written.at(-1),"0#");
    await frame("C2#");
    assert.equal(turn.disabled,false);
    await turn.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(written.at(-1),"PU1#");
    await events.fire("pointercancel",{pointerId:1});
    assert.equal(written.at(-1),"0#");
    await key("ArrowLeft");
    assert.equal(written.at(-1),"PT1#");
    await events.fire("keyup",{code:"ArrowLeft"});
    await key("KeyQ");
    assert.equal(written.at(-1),"PL1#");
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
    assert.equal(written.at(-1),"0#");
    await key("KeyE");
    await events.fire("blur");
    assert.equal(written.at(-1),"0#");
    await pause.fire("click");
    await key("KeyE");
    assert.equal(written.at(-1),"PR1#");
    await events.fire("keyup",{code:"KeyE"});
    assert.equal(rotate.disabled,false);
    await tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode("S2.00,01-01#")}});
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
  const rx = {writeValueWithResponse:async bytes => written.push(new TextDecoder().decode(bytes))};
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
    for (const data of ["CSD4#","C3#","PC1#","V3#","S22.00,10001#"]) await frame(data);
    await fields["pause-video"].fire("click");
    await fields.pcCheck.fire("click");
    await events.fire("keydown",{code:"ArrowUp",preventDefault(){}});
    await fields.readLog.fire("click");
    assert.match(fields.bootResult.textContent,/5点とも黒/);
    assert.equal(fields.range.textContent,"22.00 cm");
    assert.equal(reads,1);
    assert.equal(written.some(frame=>frame.startsWith("P")),false);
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
    written.push(new TextDecoder().decode(data));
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
  for (const result of ["registered","paired","unknown","cancelled","failed","timeout","mismatch","abort"]) {
    const doc=new Element(), device=new Element(), tx=new Element(), events=new Element(), order=[];
    const fields=Object.fromEntries(["connect","connect-label","disconnect","status","range","lines","pause-video",
      "photo-status","btSettings","pairResult","linkResult"].map(id=>[id,new Element()]));
    doc.getElementById=id=>fields[id];
    doc.querySelectorAll=()=>[];
    let finish;
    const rx={writeValueWithResponse:async bytes=>order.push(new TextDecoder().decode(bytes))};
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
      if (result==="failed") assert.match(fields.linkResult.textContent,/デバイスの追加.*すべてのデバイスを表示/);
      assert.deepEqual(order,["choose","auth",...(["registered","paired","unknown"].includes(result)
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
  const rx={writeValueWithResponse:async data=>writes.push(new TextDecoder().decode(data))};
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
    for(const text of ["CSD4#","C3#","PC1#","V3#","S34.12,00000#"]){
      await tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(text)}});
    }
    assert.equal(attempts,3);
    assert.equal(fields.status.textContent,"接続済み · V4.0 実機");
    assert.equal(fields.range.textContent,"34.12 cm");
    assert.equal(fields["photo-status"].textContent,"映像を停止中");
    assert.equal(fields["pc-status"].textContent,"映像を停止中");
    assert.deepEqual(writes,["?#","V3#"]);
  } finally {page.close();}
});

test("no camera service allows manual controls, and sensor stop messages follow live samples",async()=>{
  const doc=new Element(), device=new Element(), tx=new Element(), events=new Element(), written=[];
  const fields=Object.fromEntries(["connect","disconnect","status","range","lines","camera-tab","pause-video",
    "photo-status","drive-hint","connection-help","sd-help","sd-mode","sd-hint"].map(id=>[id,new Element()]));
  const forward=Object.assign(new Element(),{dataset:{command:"PF1#"}});
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=selector=>selector==="[data-command]"?[forward]:[];
  tx.startNotifications=async()=>{};
  const rx={writeValueWithResponse:async bytes=>written.push(new TextDecoder().decode(bytes))};
  device.gatt={connect:async()=>({getPrimaryService:async uuid=>{
    if (!uuid.startsWith("6e4000")) throw Error("no camera");
    return {getCharacteristic:async id=>id.startsWith("6e400002")?rx:tx};
  }}),disconnect(){}};
  const page=setupPage(doc,{requestDevice:async()=>device},{events});
  const frame=value=>tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  try {
    await fields.connect.fire("click");
    for(const value of ["CSD4#","C3#","PC1#","V3#","S37.64,11111#"])await frame(value);
    assert.equal(fields["pause-video"].hidden,true);
    assert.match(fields["drive-hint"].textContent,/11111/);
    assert.match(fields["sd-hint"].textContent,/黒判定/);
    await frame("XL#");
    await frame("S1.20,10001#");
    assert.match(fields["drive-hint"].textContent,/後退以外/);
    assert.doesNotMatch(fields.status.textContent,/黒い停止線/);
    await frame("S29.63,10001#");
    assert.match(fields["drive-hint"].textContent,/周囲を直接確認/);
    assert.equal(forward.disabled,false);
    assert.ok(!written.some(value=>value.startsWith("P")));
    await forward.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(written.at(-1),"PA1#");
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
  const rx = {writeValueWithResponse: async bytes => {written.push(new TextDecoder().decode(bytes));}};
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
    await frame("C3#");
    await frame("PC1#");
    await frame("V3#");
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
  const {readPhoto, checksum32} = require("../aidiy_piecar_bt/remote/remote.js");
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
});

function liveRemote(onWrite, frameGapMs=40, {power, numeric=false}={}) {
  const fields = Object.fromEntries(["connect","disconnect","status","lines","range","pause-video","camera-tab",
    "photo-image","photo-status","photo-placeholder","drive-hint"].map(id=>[id,new Element()]));
  fields["photo-image"].hidden=true;
  fields["photo-image"].removeAttribute=()=>{};
  const doc=new Element(), device=new Element(), tx=new Element(), forward=new Element(), events=new Element();
  forward.dataset={command:"PF1#"};
  doc.querySelectorAll = selector => selector==="[data-command]" ? [forward] : [];
  doc.getElementById = id => fields[id];
  const notify = value => tx.fire("characteristicvaluechanged",{target:{value:typeof value==="string"?new TextEncoder().encode(value):value}});
  tx.startNotifications=async()=>{};
  const writes=[];
  let request;
  const rx={async writeValueWithResponse(data){
    const command=data[0]===0xf0 ? "start" : data[0]===0xf1 ? "end" : new TextDecoder().decode(data);
    writes.push(command);
    if(command==="start") request=data.slice();
    if (onWrite) await onWrite(command);
    if(command==="?#") for(const f of ["C3#","C4#",...(numeric?["C5#"]:[]),"CI#","CJ#","PC1#"]) await notify(f);
    if(command==="V3#") await notify("V3#");
    if(data[0]===72) await notify("S33.00,00000#");
  }};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async()=>({getCharacteristic:async id=>{
    if(id.startsWith("d8591005")) throw Error("fixed");
    return id.startsWith("6e400002") ? rx : tx;
  }})})};
  const page=setupPage(doc,{requestDevice:async()=>device},{events,staleMs:80,frameGapMs,
    readMotorPower:power ? async()=>power : undefined});
  async function frame() {
    const key=await crypto.subtle.importKey("raw",request.slice(1),"AES-GCM",false,["encrypt"]);
    const iv=new Uint8Array(12), img=Uint8Array.of(255,216,10,255,217);
    const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:Uint8Array.of(1,0,0,0)},key,img);
    const bytes=new Uint8Array([255,1,0,0,0,0,0,33,0,...iv,...new Uint8Array(encrypted)]);
    return notify(new DataView(bytes.buffer));
  }
  return {page,fields,forward,events,writes,frame,notify};
}

test("BTはC5通知を受けた車体にPC設定の数値を送り、未対応の車体には速度段階を送る", async () => {
  for (const numeric of [true,false]) {
    const {page,fields,forward,events,writes}=liveRemote(undefined,40,{numeric,power:["24","27","30"]});
    try {
      await fields.connect.fire("click");
      await until(()=>writes.includes("start"));
      assert.equal(writes.some(code=>code.startsWith("G")),false);
      await forward.fire("pointerdown",{button:0,pointerId:2});
      await until(()=>writes.some(code=>code.startsWith("G")));
      assert.deepEqual(writes.filter(code=>code==="end"||code.startsWith("G")),["end",numeric?"GA24#":"GA1#"]);
      await events.fire("pointerup",{pointerId:2});
      await until(()=>writes.includes("0#"));
    } finally { page.close(); }
  }
});

test("押下時に車載映像の取得だけを止め、長押し中は最後の画像と「操作中」を表示し、解放後に再開する", async () => {
  const {page,fields,forward,events,writes,frame}=liveRemote();
  const old=globalThis.Image;
  globalThis.Image=class {async decode(){}};
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await frame();
    await until(()=>!fields["photo-image"].hidden);
    const lastImage=fields["photo-image"].src;
    assert.equal(forward.disabled,false);
    await forward.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(fields["photo-image"].hidden,false);
    assert.equal(fields["photo-status"].textContent,"操作中");
    await until(()=>writes.includes("GA1#"));
    await frame(); // すでに送信されていた通知は表示しない。
    await until(()=>writes.includes("R#"));
    assert.equal(fields["photo-image"].hidden,false);
    assert.equal(fields["photo-image"].src,lastImage);
    assert.equal(fields["photo-placeholder"].hidden,true);
    assert.equal(fields["photo-status"].textContent,"操作中");
    assert.deepEqual(writes.filter(x=>!x.startsWith("H")),["?#","V3#","start","end","GA1#","R#"]);
    await events.fire("pointerup",{pointerId:1});
    await until(()=>writes.filter(x=>x==="start").length===2);
    assert.deepEqual(writes.filter(x=>!x.startsWith("H")).slice(-2),["0#","start"]);
    assert.equal(fields["photo-image"].src,lastImage);
    assert.equal(fields["photo-image"].hidden,false);
    assert.notEqual(fields["photo-status"].textContent,"操作中");
    await frame();
    await until(()=>fields["photo-image"].src!==lastImage && !fields["photo-image"].hidden);
    await until(()=>fields["photo-image"].hidden); // 無操作中の画像失効でも走行できる。
    assert.equal(forward.disabled,false);
    await events.fire("keydown",{code:"KeyW",preventDefault(){}});
    await until(()=>writes.filter(x=>x==="GA1#").length===2);
    assert.equal(fields["photo-status"].textContent,"操作中");
    await fields["pause-video"].fire("click");
    await events.fire("keyup",{code:"KeyW"});
    await until(()=>writes.filter(x=>x==="0#").length===2);
    await new Promise(resolve=>setTimeout(resolve,90));
    assert.equal(fields["photo-status"].textContent,"映像を停止中");
    assert.equal(writes.filter(x=>x==="start").length,2);
    await fields["pause-video"].fire("click");
    await until(()=>writes.filter(x=>x==="start").length===3);
    assert.equal(forward.disabled,false);

  } finally {
    page.close();
    if (old===undefined) delete globalThis.Image;
    else globalThis.Image=old;
  }
});

test("映像開始の応答待ちで短押ししても停止を先に送り、離した後に走行しない",async()=>{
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
    await until(()=>writes.filter(x=>x==="start").length===2);
    assert.deepEqual(writes.filter(x=>!x.startsWith("H")),["?#","V3#","start","0#","end","start"]);
  } finally { finish?.(); page.close(); }
});

test("停止の応答中や連続操作の合間は映像を再開しない",async()=>{
  let finish;
  const {page,fields,events,writes,notify}=liveRemote(command=>{
    if(command==="0#" && !finish) return new Promise(resolve=>{finish=resolve;});
  });
  const key=()=>events.fire("keydown",{code:"ArrowUp",preventDefault(){}});
  try {
    await fields.connect.fire("click");
    await until(()=>writes.includes("start"));
    await key();
    await until(()=>writes.includes("GA1#"));
    await events.fire("keyup",{code:"ArrowUp"});
    await until(()=>finish);
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(writes.filter(x=>x==="start").length,1);
    finish();
    await until(()=>fields["photo-status"].textContent==="画像待ち…");
    await key();
    await until(()=>writes.filter(x=>x==="GA1#").length===2);
    await fields["pause-video"].fire("click");
    await fields["pause-video"].fire("click");
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(writes.filter(x=>x==="start").length,1);
    await notify("XO#");
    await until(()=>writes.filter(x=>x==="start").length===2);
    assert.deepEqual(writes.filter(x=>!x.startsWith("H")).slice(-6),["end","GA1#","0#","GA1#","0#","start"]);
  } finally { finish?.(); page.close(); }
});

async function until(check, timeout = 2000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("state not reached");
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

for (const ending of ["hold", "legacy", "switch", "disconnect", "hide", "pan", "fixed"]) test(`still camera refresh expires stale frame and handles ${ending}`, async () => {
  const {checksum32} = require("../aidiy_piecar_bt/remote/remote.js");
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
  forward.dataset={command:"PF1#"};
  doc.querySelectorAll = selector=>selector==="[data-command]" ? [forward] : [];
  doc.getElementById = key => fields[key];
  const tx = new Element(), device = new Element();
  let captures = 0, disconnects = 0, releases = 0, modes = 0;
  const holdDuringCapture = ending === "hold" || ending === "legacy";
  let lastImage;
  let waitingSecond=true;
  const finishRead=()=>{waitingSecond=false;};
  const notify = frame => tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode(frame)}});
  tx.startNotifications = async () => {};
  const rx = {async writeValueWithResponse(data) {
    const command = new TextDecoder().decode(data);
    wire.push(command);
    if (command === "?#") {
      if (ending === "hold") { await notify("C3#"); await notify("C4#"); }
      if (ending !== "legacy") await notify("CI#");
      await notify("PC1#");
    }
    if (command === "V3#") { modes++; await notify("V3#"); }
    if (command === "H#") await notify("S30.00,00000#");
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
              const side = new TextDecoder().decode(value);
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
      const movement = ending === "hold" ? "GA1#" : "PF1#";
      assert.equal(forward.disabled,false);
      assert.equal(fields["photo-image"].hidden,false);
      assert.equal(fields["photo-status"].textContent,"操作中");
      await until(()=>wire.includes(movement));
      assert.equal(releases,2);
      assert.ok(wire.lastIndexOf("release") < wire.indexOf(movement));
      await new Promise(resolve=>setTimeout(resolve,125));
      assert.equal(captures,2,"操作中は次の静止画を取得しない");
      assert.equal(fields["photo-image"].src,lastImage);
      assert.equal(fields["photo-image"].hidden,false);
      assert.equal(fields["photo-status"].textContent,"操作中");
      finishRead();
      await events.fire("pointerup",{pointerId:8});
      await until(()=>captures>=3 && !fields["photo-image"].hidden && fields["photo-image"].src!==lastImage);
      assert.ok(wire.indexOf("0#") > wire.indexOf(movement));
      assert.ok(wire.indexOf("0#") < wire.lastIndexOf("capture"));
      assert.equal(modes,ending==="hold" ? 1 : 0);
      return;
    }
    assert.equal(disconnects, 0);
    assert.equal(fields["photo-image"].hidden, false);
    await until(() => fields["photo-image"].hidden, useDefaultExpiry ? 4300 : 2000);
    if (useDefaultExpiry) assert.ok(Date.now() - shownAt >= 3450, "default grace period is 3.5s");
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
    await new Promise(resolve => setTimeout(resolve, 45));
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

test("external camera follows tab and BLE; slow or stale frames cannot leak into another tab", async () => {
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
    if(new TextDecoder().decode(data)==="?#")
      await tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode("PC1#")}});
  }};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async uuid=>{
    if(!uuid.startsWith("6e4")) throw Error("no onboard camera");
    return {getCharacteristic:async char=>char.startsWith("6e400002")?rx:tx};
  }})};
  const page = setupPage(doc,{requestDevice:async()=>device},{staleMs:60,media});
  try {
    await fields["pc-tab"].fire("click");
    assert.equal(opened,0);
    await fields.connect.fire("click");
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

test("steps use Tiny:bit frames and only advance after acknowledged stop and rest", () => {
  const {createPieCarSteps} = require("../aidiy_piecar_bt/remote/steps.js");
  let time=0, seq=0;
  const timers=new Map(), writes=[], states=[], stops=[];
  const steps=createPieCarSteps({
    send: frame => { writes.push(frame); return true; }, state:p => states.push(p?.done ?? 0),
    halt: reason => stops.push(reason), clock:()=>time,
    defer: (fn,ms)=>{timers.set(++seq,{fn,at:time+ms}); return seq;},
    clear:id=>timers.delete(id),
  });
  function advance(to, late=false) {
    for (;;) {
      const next=[...timers].filter(([id,t])=>t.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];
      if (!next) break;
      const [id,{fn,at}]=next;
      timers.delete(id); time=late?to:at; fn();
    }
    time=to;
  }
  assert.equal(steps.start("F","3",5),true);
  assert.equal(steps.start("A","1",1),false);
  for (let i=0;i<5;i++) {
    const start=i*400;
    steps.report("XT"); // Not acknowledged, or too early.
    steps.report("OK");
    advance(start+200);
    assert.equal(writes.length,i+1);
    steps.report("XT");
    if(i<4) {
      advance(start+399);
      assert.equal(writes.length,i+1);
      advance(start+400);
    }
  }
  assert.deepEqual(writes,Array(5).fill("PF3#"));
  assert.equal(steps.active,false);
  assert.deepEqual(stops,[]);
  assert.equal(states.at(-1),0);

  const base=time;
  steps.start("C","2",3);
  steps.report("OK"); advance(base+200); steps.report("XT");
  steps.report("XO"); // Obstacle during the pause cancels the rest.
  advance(base+900);
  assert.deepEqual(writes.slice(5),["PC2#"]);
  assert.equal(steps.active,false);

  steps.start("A","1",2);
  steps.report("OK");
  advance(time+650);
  assert.match(stops.at(-1),/停止応答/);
  const before=writes.length;
  steps.start("A","1",2);
  steps.report("OK"); advance(time+200); steps.report("XT");
  advance(time+800,true); // A suspended renderer must never replay the next step.
  assert.match(stops.at(-1),/再開が遅れ/);
  assert.equal(writes.length,before+1);
});

test("renderer negotiates V3 before it sends Tiny:bit direction or speed aliases", async()=>{
  const connect=new Element(), disconnect=new Element(), pause=new Element(), events=new Element();
  const fields={connect,disconnect,status:new Element(),range:new Element(),lines:new Element(),
    "pause-video":pause,"photo-status":new Element()};
  const setting=(key,value)=>Object.assign(new Element(),{dataset:{[key]:String(value)},setAttribute(){}});
  const faster=setting("speed",3);
  const spin=Object.assign(new Element(),{dataset:{command:"PR1#"}});
  const doc=new Element();
  doc.getElementById=id=>fields[id];
  doc.querySelectorAll=selector=>({"[data-command]":[spin],"[data-speed]":[faster]})[selector] || [];
  const bt=new Element(), writes=[];
  bt.startNotifications=async()=>{};
  const notice=value=>bt.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  const rx={writeValueWithResponse:async bytes=>writes.push(new TextDecoder().decode(bytes))};
  const service={getCharacteristic:async uuid=>uuid.startsWith("6e400002") ? rx : bt};
  const device=new Element();
  device.gatt={connect:async()=>({getPrimaryService:async()=>service}),disconnect(){}};
  const page=setupPage(doc,{requestDevice:async()=>device},{events});
  try {
    assert.equal(faster.disabled,false);
    await faster.fire("click");
    await connect.fire("click");
    await notice("C2#"); await notice("C3#"); await notice("C4#"); await notice("PC1#");
    assert.deepEqual(writes,["?#","V3#"]);
    await pause.fire("click");
    assert.equal(spin.disabled,true);
    await notice("V3#");
    assert.equal(faster.disabled,false);
    await spin.fire("pointerdown",{button:0,pointerId:1});
    assert.equal(writes.at(-1),"GF3#");
    await notice("OK#");
    await events.fire("keydown",{code:"Space",preventDefault(){}});
    await notice("XT#");
    assert.equal(writes.at(-1),"0#");
  } finally { page.close(); }
});
