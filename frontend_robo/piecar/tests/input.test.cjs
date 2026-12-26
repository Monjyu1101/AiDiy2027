const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("機器の版取得と個別更新は IPC の第1引数の機器名を渡し、非アクティブ時の更新は拒否する",async()=>{
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const handlers=new Map(), seen=[], sender={};
 let features,focused=true;
 const transport={
  status:()=>({mode:"drive-v4"}),
  moduleStatus:device=>seen.push(["版取得",device]),
  updateModule:device=>seen.push(["更新",device]),
  close(){},
 };
 const dependencies={
  "../../../desktop/main.cjs":{startDesktop:opts=>{features=opts.features;}},
  "./profile.cjs":{ensureProfile:async()=>{},config:async()=>({})},
  "./program.cjs":{latest:async()=>null},
  "../../../desktop/piecar-speed.cjs":{readMotorPower:async()=>[30,60,90]},
  "./transport.cjs":{connectRegistered:async()=>transport},
 };
 const local=require("node:module").createRequire(path.join(root,"main.cjs"));
 vm.runInNewContext(fs.readFileSync(path.join(root,"main.cjs"),"utf8"),{
  __dirname:root,AbortController,require:name=>dependencies[name]??local(name),
 });
 const session=features({win:{on(){},isFocused:()=>focused},sdBusy:()=>false,
  trusted:event=>event===sender,ipcMain:{handle:(key,handler)=>handlers.set(key,handler)}});
 await handlers.get("wifi:connect")(sender);
 const status=handlers.get("wifi:moduleStatus"), update=handlers.get("wifi:updateModule");
 assert.throws(()=>update({},"液晶"),/Invalid window/);
 await status(sender,"前方距離計");
 await status(sender,"液晶");
 await update(sender,"液晶");
 focused=false;
 assert.equal(await update(sender,"走行部"),null);
 session.dispose();
 assert.equal(await status(sender,"液晶"),null);
 assert.deepEqual(seen,[["版取得","前方距離計"],["版取得","液晶"],["更新","液晶"]]);
});

const forwardAt=出力率=>({命令:"走行",左輪推力:出力率/100,右輪推力:出力率/100,走行秒数:1.95});
const release={命令:"停止"}, renew={method:"renewAction"};
function remote(mediaDevices, power=[25,28,31]) {
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const areas=new Map(), sent=[], timers=new Map(), win=new EventTarget();
 const make=id=>Object.assign(new EventTarget(),{id,dataset:{},disabled:false,
   classList:{toggle(name,value){this[name]=value;}}, setAttribute(k,v){this[k]=v;}, removeAttribute(){}});
 const get=id=>{if(!areas.has(id)) areas.set(id,make(id));return areas.get(id);};
 const forward=Object.assign(get("forward"),{dataset:{dir:"前進"}});
 const speeds=["1","2","3"].map(speed=>Object.assign(get("speed"+speed),{dataset:{speed}}));
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:get,createElement:make,
   querySelector:s=>get(s),querySelectorAll:s=>s.startsWith(".pad")?[forward]:s==="[data-speed]"?speeds:[],hasFocus:()=>true});
 let clock=0, next=0, frames=true, callback;
 const shown=[];
 Object.assign(get("pc-device"), {value:"",options:[{value:""}],append(option){this.options.push(option);}});
 Object.assign(get("pc-image"), {readyState:4,play:async()=>{},
   requestVideoFrameCallback(fn){callback=fn;return 1;},cancelVideoFrameCallback(){callback=null;}});
 const flush=()=>new Promise(setImmediate);
 Object.assign(win,{リモコン:{停止(){}},piecar:{
   接続進捗(fn){this.progress=fn;},
   connect:async()=>({power,renewMs:1000}),status:async()=>({connected:true,replySeq:0}),
   frame:async(n)=>frames?{id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer}:null,
   shown:async id=>shown.push(id),disconnect:async()=>{},
   command:async value=>{sent.push(structuredClone(value));return true;},
 }});
 const context=vm.createContext({document,window:win,Blob,URL,atob,navigator:{mediaDevices},
    Image:class {decode(){return Promise.resolve();}},performance:{now:()=>clock},setupRoboTitle(){},
    setTimeout(fn,ms){timers.set(++next,{fn,due:clock+ms});return next;},
    clearTimeout(id){timers.delete(id);},
 });
 for(const file of ["../../../desktop/drive-hold.js","../../assets/piecar-sonar.js","external-camera.js","wheels.js","page.js"]) {
   vm.runInContext(fs.readFileSync(path.resolve(root,file),"utf8"),context,{filename:file});
 }
 const step=async(ms)=>{
   const end=clock+ms;
   for(;;){
     const first=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0];
     if(!first || first[1].due>end) break;
     timers.delete(first[0]);clock=first[1].due;first[1].fn();await flush();
   }
   clock=end;
 };
 const emit=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),props));
 return {get,win,document,context,emit,step,forward,sent,shown,flush,sendFrames(value){frames=value;},
   cameraFrame:(age=0)=>callback(clock,{captureTime:clock-age}),getCallback:()=>callback};
}

test("機器の更新中は停止し、選択した一件の版・再検査・距離応答だけを表示する",async()=>{
 const {get,win,forward,sent,step,flush,emit}=remote();
 const device=get("module-device"), queries=[], updates=[];
 device.replaceChildren=(...items)=>{device.options=items;};
 const status={connected:true,replySeq:1,moduleDevices:["走行部","前方距離計"],distances:[null,1.8,18.5,2]};
 win.piecar.status=async()=>status;
 let record={state:"idle",version:0,sha:"a".repeat(64),update:null};
 win.piecar.moduleStatus=async name=>{queries.push(name);return record;};
 win.piecar.updateModule=async name=>{
   updates.push(name);
   return record={state:"updated",version:2,sha:"b".repeat(64),update:null};
 };
 await get("connect").onclick();
 await flush();
 await get("modules").onclick({isTrusted:true});
 await step(60);
 assert.equal(forward.disabled,true);
 assert.deepEqual(sent,[{命令:"全体停止"}]);
 assert.deepEqual(device.options.map(item=>item.value),status.moduleDevices);
 assert.equal(device.value,"前方距離計");
 assert.match(get("module-stats").textContent,/1\.80 ～ 18\.50 cm.*\n2 cm 以内 2 回　欠測 1 回/);
 assert.equal(get("module-send").disabled,false);
 emit(win,"keydown",{code:"ArrowUp"});
 assert.equal(sent.length,1);
 await get("module-send").onclick({isTrusted:false});
 assert.deepEqual(updates,[]);
 device.value="走行部";
 await device.onchange();
 await get("module-send").onclick({isTrusted:true});
 assert.deepEqual(updates,["走行部"]);
 assert.match(get("module-version").textContent,/照合済み.*機器版 2.*bbbbbbbb/);
 record={state:"rollback",version:1,sha:"c".repeat(64),update:null};
 await step(1510);
 assert.match(get("module-version").textContent,/復旧済み.*機器版 1.*cccccccc/);
 assert.equal(get("module-version").classList.warn,true);
 get("module-close").onclick();
 await step(1560);
 assert.deepEqual(queries,["前方距離計","走行部","走行部"]);
 assert.equal(forward.disabled,false);
 assert.deepEqual(sent,[{命令:"全体停止"}]);
});

test("検索中も段階を表示し、中止後の遅い検出や応答では接続も走行もしない",async()=>{
 const {get,win,forward,sent}=remote();
 let finish, attempts=0;
 win.piecar.connect=()=>{attempts++;return new Promise(resolve=>{finish=resolve;});};
 const pending=get("connect").onclick();
 win.piecar.progress("車体を自動検索中（2 / 8）");
 assert.match(get("status").textContent,/自動検索中.*2 \/ 8/);
 assert.equal(get("disconnect").textContent,"中止");
 assert.equal(get("disconnect").disabled,false);
 assert.equal(get("transfer").disabled,true);
 assert.equal(forward.disabled,true);
 await get("connect").onclick();
 assert.equal(attempts,1);
 await get("disconnect").onclick();
 win.piecar.progress("late");
 finish({mode:"drive-v4",power:[25,28,31],renewMs:1000});
 await pending;
 assert.equal(get("status").textContent,"接続を中止しました");
 assert.equal(get("connect").disabled,false);
 assert.equal(get("transfer").disabled,false);
 assert.equal(forward.disabled,true);
 assert.deepEqual(sent,[]);
});

test("模擬モードと通信が途切れた段階を表示し、切断後は走行できない",async()=>{
 const {get,win,step,forward,flush,sent}=remote();
 win.piecar.connect=async()=>({mode:"mock",power:[25,28,31],renewMs:1000});
 await get("connect").onclick();await flush();
 assert.match(get("session-state").textContent,/模擬.*走行なし/);
 assert.match(get("drive-hint").textContent,/実センサー未使用/);
 win.piecar.status=async()=>({connected:false,stopped:"映像の応答なし・停止"});
 await step(150);
 assert.equal(get("status").textContent,"映像の応答なし・停止");
 assert.equal(forward.disabled,true);
 assert.deepEqual(sent,[]);
});

test("Direct window sends start, repeated on, and off; lost video disarms a held key", async()=>{
 const {get,win,emit,step,forward,sent,flush,sendFrames}=remote();
 await get("connect").onclick();await flush();
 emit(forward,"pointerdown",{button:0,pointerId:3});await flush();
 await step(2050);
 emit(win,"pointerup",{pointerId:3});await flush();
 assert.deepEqual(sent,[forwardAt(25),renew,renew,release]);
 await step(1200);
 assert.equal(sent.length,4);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent.at(-1),forwardAt(25));
 sendFrames(false);
 await step(1200);
 assert.deepEqual(sent.at(-1),release);
 const stopped=sent.length;
 sendFrames(true);await step(1100);
 emit(win,"keydown",{code:"ArrowUp",repeat:true});await flush();
 assert.equal(sent.length,stopped);
 emit(win,"keyup",{code:"ArrowUp"});
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent.at(-1),forwardAt(25));
 emit(win,"keyup",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent.at(-1),release);
});

test("Direct sends numeric power only after negotiation, and never repeats the start on release",async()=>{
 const {get,win,emit,forward,sent,flush}=remote(undefined,[24,27,30]);
 await get("connect").onclick();await flush();
 assert.deepEqual(sent,[]);
 emit(forward,"pointerdown",{button:0,pointerId:4});await flush();
 emit(win,"pointerup",{pointerId:4});await flush();
 assert.deepEqual(sent,[forwardAt(24),release]);
});

test("Wi-Fi の前進速度は直進だけに適用し、後退・左右折・左右回転は設定の低速で送る",async()=>{
 const {get,win,emit,forward,sent,flush,step}=remote(undefined,[32,65,95]);
 await get("connect").onclick();await flush();
 const check=async(code,left,right)=>{
   emit(win,"keydown",{code});await flush();
   assert.deepEqual(sent.at(-1),{命令:"走行",左輪推力:left,右輪推力:right,走行秒数:1.95},code);
   emit(win,"keyup",{code});await flush();
   assert.deepEqual(sent.at(-1),release);
 };
 for(const [speed,value] of [[2,.65],[3,.95]]){
   get("speed"+speed).onclick();
   await check("ArrowUp",value,value);
   await check("KeyS",-.32,-.32);
   await check("ArrowLeft",0,.32);
   await check("ArrowRight",.32,0);
   await check("KeyQ",-.32,.32);
   await check("KeyE",.32,-.32);
   assert.equal(get("speed"+speed)["aria-pressed"],"true");
   emit(forward,"pointerdown",{button:0,pointerId:speed});await flush();
   assert.deepEqual(sent.at(-1),forwardAt(value*100));
   emit(win,"pointerup",{pointerId:speed});await flush();
 }
 win.piecar.status=async()=>({connected:true,replySeq:1,telemetry:{角度:0,角度変更中:false,近接:false,
   方向:"停止",距離:18,ライン:[0,1,0,0,0]}});
 await step(100);
 await check("KeyW",.2,.2);
 await check("KeyD",.2,0);
});

test("ボタンを離すと走行部を停止し、Esc で全体停止、Shift + Esc で再始動を禁止する",async()=>{
 const {get,win,emit,step,forward,sent,flush}=remote();
 await get("connect").onclick();await flush();
 const press=code=>emit(win,"keydown",{code});
 press("ArrowUp");
 press("Space");
 assert.deepEqual(sent,[forwardAt(25),release]);
 press("ArrowDown");
 press("Escape");
 assert.deepEqual(sent.slice(-2),[{命令:"走行",左輪推力:-25/100,右輪推力:-25/100,走行秒数:1.95},{命令:"全体停止"}]);
 press("ArrowUp");
 emit(win,"keydown",{code:"Escape",shiftKey:true});
 assert.deepEqual(sent.slice(-2),[forwardAt(25),{命令:"強制停止"}]);
 assert.equal(forward.disabled,true);
 press("ArrowUp");
 await step(2400);
 assert.equal(sent.length,6);
 assert.match(get("drive-hint").textContent,/強制停止中/);
 await get("disconnect").onclick();
 await get("connect").onclick();await flush();
 assert.equal(sent.length,6);
 press("ArrowUp");
 assert.deepEqual(sent.at(-1),forwardAt(25));
});

test("車体アプリ試用時は発進を保留し、車体応答と映像統計を表示。センサー停止後に再発進しない",async()=>{
 const {get,win,emit,step,forward,sent,flush}=remote(undefined,[25,28,31]);
 const state={connected:true,program:"testing",version:"0.10.0",programHash:"12345678",telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:8.20,ライン:[0,0,0,0,0]},
   motion:"停止",replySeq:0,video:{fps:15,mbps:"4.80"}};
 win.piecar.connect=async()=>({power:[25,28,31],mode:"drive-v4",program:"testing",renewMs:1000});
 win.piecar.status=async()=>state;
 await get("connect").onclick();await flush();
 assert.equal(forward.disabled,true);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent,[]);
 assert.match(get("program").textContent,/確認中/);
 assert.equal(get("range").textContent,"8.20 cm");
 assert.equal(get("lines").textContent,"00000");
 assert.equal(get("motion").textContent,"停止");
 assert.match(get("onboard-source").textContent,/4\.80 Mbps.*15 fps/);
 state.program="updated";await step(80);
 assert.match(get("program").textContent,/更新済み.*12345678/);
 assert.equal(get("program").title,"AiDiy Robo 0.10.0");
 assert.match(get("session-state").textContent,/実車/);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 state.motion="前進";await step(80);
 assert.equal(get("motion").textContent,"前進");
 assert.deepEqual(sent,[forwardAt(25)]);
 Object.assign(state,{motion:"停止",telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[1,1,1,1,1]},blocked:"ライン全点黒"});
 await step(100);
 assert.equal(get("range").textContent,"未取得");
 assert.equal(get("lines").classList.warn,true);
 assert.match(get("drive-hint").textContent,/全点黒/);
 assert.deepEqual(sent,[forwardAt(25),release]);
 state.telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[null,null,null,null,null]};state.blocked="";
 await step(2400);
 assert.equal(get("lines").classList.warn,false);
 assert.equal(forward.disabled,true);
 assert.match(get("drive-hint").textContent,/測定待ち/);
 emit(win,"keydown",{code:"ArrowUp"});
 await step(60);
 assert.deepEqual(sent,[forwardAt(25),release]);
 state.telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:20,ライン:[0,0,1,0,0]};
 await step(60);
 assert.equal(forward.disabled,false);
 assert.deepEqual(sent,[forwardAt(25),release]);
 await get("disconnect").onclick();
 assert.equal(get("motion").textContent,"未接続");
 assert.doesNotMatch(get("onboard-source").textContent,/Mbps/);
});

test("通常の映像と通信があっても、走行オンの期限が切れたら更新を打ち切る",async()=>{
 const {get,win,emit,step,sent,flush}=remote();
 await get("connect").onclick();await flush();
 emit(win,"keydown",{code:"ArrowLeft"});await flush();
 win.piecar.status=async()=>({connected:true,replySeq:0,motion:"停止",blocked:"走行期限切れ"});
 await step(1300);
 assert.match(get("drive-hint").textContent,/期限切れ/);
 assert.deepEqual(sent,[{命令:"走行",左輪推力:0,右輪推力:25/100,走行秒数:1.95},release]);
});

function mockCameras() {
  const tracks=[], requests=[];
  const media = Object.assign(new EventTarget(), {
    async getUserMedia(request) {
      requests.push(request);
      const track=Object.assign(new EventTarget(),{readyState:"live",muted:false,stop(){this.readyState="ended";}});
      tracks.push(track);
      return {getTracks:()=>[track], getVideoTracks:()=>[track]};
    },
    async enumerateDevices() {
      return [{kind:"videoinput",deviceId:"usb",label:"USB Camera"},{kind:"audioinput",deviceId:"mic"}];
    },
  });
  return {tracks,requests,media};
}

test("外部映像は接続前に確認でき、接続後は車載の小窓と両方が新鮮な間だけ走行できる",async()=>{
  const {tracks,requests,media}=mockCameras();
  const {get,win,emit,step,forward,sent,shown,flush,cameraFrame,sendFrames}=remote(media);
  const press=()=>emit(forward,"pointerdown",{button:0,pointerId:8});
  assert.equal(requests.length,0);
  get("pc-tab").onclick();await flush();
  assert.equal(requests.length,1);
  assert.equal(requests[0].audio,false);
  assert.equal(get("pc-device").options.length,2);
  assert.equal(get("pc-device").options[1].value,"usb");
  cameraFrame();
  assert.equal(get("pc-placeholder").hidden,true);
  assert.equal(get("camera-panel").hidden,true);
  press();await flush();assert.equal(sent.length,0);
  await get("connect").onclick();await flush();
  assert.equal(requests.length,1);
  assert.equal(get("camera-panel").hidden,false);
  assert.equal(get("camera-panel").classList["onboard-inset"],true);
  assert.equal(get("photo-image").hidden,false);
  press();await flush();
  assert.deepEqual(sent.at(-1),forwardAt(25));
  await step(600);cameraFrame();
  await step(450);
  assert.deepEqual(sent.at(-1),renew);
  assert.ok(shown.length>15);
  await step(510);
  assert.deepEqual(sent.at(-1),release);
  assert.equal(forward.disabled,true);
  cameraFrame(1050);
  assert.equal(forward.disabled,true);
  cameraFrame();
  assert.equal(forward.disabled,false);
  assert.deepEqual(sent.at(-1),release);
  press();await flush();
  sendFrames(false);
  await step(600);cameraFrame();
  await step(500);
  assert.deepEqual(sent.at(-1),release);
  assert.equal(get("camera-panel").hidden,true);
  assert.equal(forward.disabled,true);
  sendFrames(true);
  await step(100);cameraFrame();
  press();await flush();
  assert.deepEqual(sent.at(-1),forwardAt(25));
  get("pc-device").value="usb";
  get("pc-device").onchange();await flush();
  assert.equal(requests[1].video.deviceId.exact,"usb");
  assert.equal(tracks[0].readyState,"ended");
  assert.deepEqual(sent.at(-1),release);
  assert.equal(forward.disabled,true);
  cameraFrame();press();await flush();
  assert.deepEqual(sent.at(-1),forwardAt(25));
  emit(tracks[1],"mute",{});
  assert.deepEqual(sent.at(-1),release);
  assert.equal(forward.disabled,true);
  cameraFrame();press();await flush();
  get("camera-tab").onclick();await flush();
  assert.deepEqual(sent.at(-1),release);
  assert.equal(tracks[1].readyState,"ended");
  assert.equal(get("pc-panel").hidden,true);
  assert.equal(get("camera-panel").classList["onboard-inset"],false);
  assert.equal(get("pc-image").srcObject,null);
});

test("外部カメラの拒否・遅い応答・抜き差し・切断で古いカメラに戻らない",async()=>{
  const {tracks,media}=mockCameras();
  const start=media.getUserMedia.bind(media);
  let resume;
  media.getUserMedia=()=>new Promise(resolve=>{resume=resolve;});
  const {get,win,emit,forward,flush,cameraFrame,getCallback,sent}=remote(media);
  await get("connect").onclick();await flush();
  get("pc-tab").onclick();
  get("camera-tab").onclick();
  resume(await start({}));await flush();
  assert.equal(tracks[0].readyState,"ended");
  assert.equal(get("pc-image").srcObject,null);
  media.getUserMedia=async()=>{throw Object.assign(Error(),{name:"NotAllowedError"});};
  get("pc-tab").onclick();await flush();
  assert.equal(forward.disabled,true);
  assert.match(get("pc-hint").textContent,/許可/);
  media.getUserMedia=start;
  get("pc-tab").onclick();await flush();
  const late=getCallback();
  cameraFrame();
  emit(win,"keydown",{code:"ArrowUp"});await flush();
  assert.deepEqual(sent.at(-1),forwardAt(25));
  emit(tracks[1],"ended",{});
  assert.deepEqual(sent.at(-1),release);
  late(10,{});
  assert.equal(forward.disabled,true);
  assert.equal(get("pc-image").srcObject,null);
  get("pc-tab").onclick();await flush();
  cameraFrame();
  await get("disconnect").onclick();
  assert.equal(tracks[2].readyState,"ended");
  assert.equal(get("pc-image").srcObject,null);
  assert.equal(forward.disabled,true);
});

test("車体リセットは対応車体の実クリックだけで呼び出し、古い映像を隠す",async()=>{
 const {get,win,flush,sendFrames}=remote();
 let calls=0, finish;
 win.piecar.status=async()=>({connected:true,initAvailable:true,replySeq:0});
 win.piecar.initialize=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 await get("connect").onclick();await flush();
 assert.equal(get("initialize").hidden,false);
 await get("initialize").onclick({isTrusted:false});
 assert.equal(calls,0);
 sendFrames(false);
 const reset=get("initialize").onclick({isTrusted:true});
 assert.equal(get("initialize").disabled,true);
 assert.equal(get("photo-image").hidden,true);
 await get("initialize").onclick({isTrusted:true});
 assert.equal(calls,1);
 win.piecar.status=async()=>({connected:true,initAvailable:true,locked:true,replySeq:0});
 finish([{device:"走行部",result:"OK"},{device:"液晶",result:"NG"}]);await reset;await flush();
 assert.match(get("drive-hint").textContent,/走行停止中/);
 assert.match(get("drive-hint").textContent,/走行部 OK \/ 液晶 NG/);
});

test("BT 選択中は Wi-Fi と SD を止め、選択中止・切断後に両方へ復帰する",async()=>{
 const {get,win,context,document,forward,emit,flush,sent}=remote();
 let release,btCount=0,wifiCount=0,ended=0;
 win.リモコン.PieCarBT終了=()=>ended++;
 const direct=win.piecar.connect;
 win.piecar.connect=(...args)=>{wifiCount++;return direct(...args);};
 document.defaultView=win;
 const byId=document.getElementById;
 const absent=new Set(["camera-pan","poweroff","poweroff-dialog","poweroff-confirm","pause-video","pcCheck","pcReport",
   "sd-help","btSettings","readLog","pcRetry","pcStop","pcClose","saveLog"]);
 document.getElementById=id=>absent.has(id)?null:byId(id);
 const query=document.querySelectorAll;
 document.querySelectorAll=s=>s==="[data-dir]" ? [forward,get("stop")] : query(s);
 context.navigator.bluetooth={};
 context.PieCarBluetooth=require("../../piecar/assets/piecar-bluetooth.js");
 context.setupRoboPicker=()=>()=> {
   btCount++;
   const result=new Promise((_,reject)=>release=()=>reject(new DOMException("cancel","NotFoundError")));
   result.cancel=release;
   return result;
 };
 get("connect-bt").checked=true;
 get("connect-bt").onchange();
 const pending=get("connect").onclick();
 assert.equal(btCount,1);
 assert.equal(get("connect").disabled,true);
 assert.equal(get("transfer").disabled,true);
 assert.equal(forward.disabled,true);
 await get("connect").onclick();
 assert.equal(wifiCount,0);
 release();
 await pending;
 assert.equal(ended,1);
 assert.equal(get("connect").disabled,false);
 assert.equal(get("connect-bt").disabled,false);
 get("connect-bt").checked=false;
 get("connect-wifi").onchange();
 await get("connect").onclick();
 await flush();
 assert.equal(wifiCount,1);
 assert.equal(get("connect-bt").disabled,true);
 await get("connect").onclick();
 assert.equal(btCount,1);
 emit(win,"keydown",{code:"KeyW"});
 emit(win,"keyup",{code:"KeyW"});
 await flush();
 assert.deepEqual(sent,[forwardAt(25),{命令:"停止"}]);
 await get("disconnect").onclick();
 emit(get("disconnect"),"click",{});
 assert.equal(get("connect-bt").disabled,false);
 assert.equal(ended,1);
 get("connect-bt").checked=true;
 const second=get("connect").onclick();
 emit(get("disconnect"),"click",{});
 await second;
 assert.equal(ended,2);
 assert.equal(get("connect").disabled,false);
 assert.equal(get("transfer").disabled,false);
});
