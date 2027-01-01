const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

function mainSession(overrides={},argv=[]) {
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const handlers=new Map(), seen=[], sender={}, records=[];
 let features,query,focused=true,closingTiming;
 const transport={
  status:()=>({mode:"drive-v4"}),
  preference:async()=>true,
  syncTiming:()=>({同期経過ms:10,応答経過ms:23}),
  moduleStatus:device=>seen.push(["版取得",device]),
  updateModule:device=>seen.push(["更新",device]),
  removeModule:(device,expected)=>seen.push(["除去",device,expected]),
  close(){},
 };
 const dependencies={
  "../../../desktop/main.cjs":{startDesktop:opts=>{features=opts.features;query=opts.query;}},
  "./connection-log.cjs":{createConnectionLog:()=>({start:()=>({step(){},failure(){},reset(){},bluetooth(){},
    end(_reason,timing){closingTiming=timing;}})})},
  "./profile.cjs":{ensureProfile:async()=>{},config:async()=>({})},
  "./program.cjs":{latest:async()=>null},
  "../../../desktop/piecar-speed.cjs":{readMotorPower:async()=>[30,60,90]},
  "./transport.cjs":{connectRegistered:async()=>transport,btDiagnostic:require("../aidiy_piecar/remote/transport.cjs").btDiagnostic},
  ...overrides,
 };
 const local=require("node:module").createRequire(path.join(root,"main.cjs"));
 vm.runInNewContext(fs.readFileSync(path.join(root,"main.cjs"),"utf8"),{
  __dirname:root,AbortController,AbortSignal,process:{argv},require:name=>dependencies[name]??local(name),console:{log:line=>records.push(JSON.parse(line))},
 });
 const events=new Map(),updates=[];
 const session=features({win:{on:(name,callback)=>events.set(name,callback),isFocused:()=>focused},sdBusy:()=>false,
  send:(...args)=>updates.push(args),
  trusted:event=>event===sender,ipcMain:{handle:handlers.set.bind(handlers),on:handlers.set.bind(handlers)}});
 return {handlers,session,transport,sender,seen,records,events,updates,query,blur(){focused=false;},get closingTiming(){return closingTiming;}};
}

test("反復のIPCは画面からのみ許可し、毎回停止と新しい観測を待つ。停止・フォーカス喪失でチェックを残して待機する",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");
 const steps=[],commands=[],observed=[],outcomes=[],goal="部屋の中を自由に探索して";
 let pilot;
 const {handlers,transport,sender,events,updates,blur,session}=mainSession({
   "./voice-pilot.cjs":{voicePilot:config=>pilot=voicePilot({...config,preloadText:false,
     run:async()=>Buffer.from("READY"),
     typed:async(_mode,text,signal,observation,_previous,_history,step)=>{
       outcomes.push(step?.前回の結果);
       steps.push(observation.sensors.距離cm);
       return Buffer.from(JSON.stringify({操作:steps.length===1?"左回転":"前進",発話:text.toString()}));
     },
   })},
 });
 t.after(()=>pilot.close());
 const invoke=(name,...args)=>handlers.get("wifi:"+name)(sender,...args);
 const state={motion:"停止",cameraOn:true,faces:{automatic:true,voiceOnly:true,ready:true},
   audio:{mode:"AI自律",mic:true,speaker:true},telemetry:{角度:0,角度変更中:false,距離:98}};
 transport.status=()=>state;
 transport.command=cmd=>{commands.push(cmd.命令);return true;};
 transport.prompt=()=>{
   observed.push(state.telemetry.距離);
   return {observation:{jpeg:Buffer.from("jpeg"),sensors:{距離cm:state.telemetry.距離}},
      execute:async (op,confirmed)=>{commands.push(op);confirmed();return op+"の送信完了";}};
 };
 assert.throws(()=>handlers.get("wifi:repeat")({},true),/Invalid window/);
 assert.equal(await invoke("repeat","true"),false);
 assert.equal(await invoke("repeat",true),false);
 assert.equal(await invoke("autonomyAvailable"),true);
 session.beginBluetooth();
 assert.equal(await invoke("repeat",true),false);
 session.endBluetooth();
 assert.equal(await invoke("repeat",true),true);
 await invoke("connect");
 assert.ok(pilot.repeating());
 assert.deepEqual(commands,[]);
 assert.equal(await invoke("ask",goal,true),true);
 assert.deepEqual(updates.filter(u=>u[0]==="wifi:repeatState").map(u=>u.slice(0,3)),[["wifi:repeatState",true,false],["wifi:repeatState",true,true]]);
 state.micOn=true;
 state.audio.mic=false;
 Object.assign(state.telemetry,{操縦連動:true,角度:-30,距離:57.23,経過時間:90});
 t.mock.timers.tick(750);
 assert.equal(pilot.repeatActive(),true);
 assert.deepEqual(commands,["左回転"]);
 Object.assign(state.telemetry,{距離:87,経過時間:501});
 t.mock.timers.tick(200);
 Object.assign(state.telemetry,{角度:30,経過時間:20});
 t.mock.timers.tick(200);
 Object.assign(state.telemetry,{操縦連動:false,角度:0});
 t.mock.timers.tick(200);
 assert.equal(pilot.repeatActive(),true);
 assert.deepEqual(observed,[98]);
 state.audio.mic=true;
 state.faces.ready=false;
 t.mock.timers.tick(200);
 assert.equal(pilot.repeatActive(),true);
 assert.deepEqual(commands,["左回転"]);
 state.faces.ready=true;
 state.telemetry.距離=112;
 state.audio.phase="音声合成中";
 t.mock.timers.tick(200);
 await new Promise(setImmediate);
 assert.deepEqual(observed,[98,112]);
 assert.deepEqual(steps,[98,112]);
 assert.deepEqual(outcomes,["","左回転の送信完了 直前の旋回時の測距：左30度、約57.2cm。"]);
 assert.deepEqual(commands,["左回転","前進"]);
 assert.ok(invoke("command",{命令:"全体停止"}));
 t.mock.timers.tick(5000);
 assert.equal(pilot.repeating(),true);
 assert.equal(pilot.repeatActive(),false);
 assert.deepEqual(commands,["左回転","前進","全体停止"]);
 assert.ok(await invoke("repeat",true));
 await invoke("ask",goal,true);
 state.faces.holding="保護停止";
 t.mock.timers.tick(750);
 assert.equal(pilot.repeating(),true);
 assert.equal(pilot.repeatActive(),true);
 assert.equal(pilot.repeatPurpose(),null);
 assert.deepEqual(steps,[98,112,112]);
 state.faces.holding="";
 for(const disconnected of [false,true]) {
   state.micOn=true;state.audio.mic=true;state.audio.closed=false;
   await invoke("ask",goal,true);
   state.micOn=disconnected;
   state.audio.closed=disconnected;
   state.audio.mic=false;
   t.mock.timers.tick(750);
   assert.equal(pilot.repeatActive(),true);
   assert.deepEqual(updates.at(-2)?.slice(0,4),["wifi:repeatState",true,true,"操縦保留"]);
 }
 state.micOn=true;state.audio.mic=true;state.audio.closed=false;
 assert.ok(await invoke("repeat",true));
 blur();
 events.get("blur")();
 assert.equal(pilot.repeating(),true);
 assert.equal(pilot.repeatActive(),false);
 assert.equal(await invoke("repeat",true),false);
 assert.equal(commands.at(-1),"停止");
 invoke("disconnect");
});

test("通信断後は同じ車体で目的だけ復旧し、停止・最新映像の確認まで操作しない。画面停止で取消",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");
 const events=[],calls=[],observations=[],outages=[],goal="部屋の中を自由に探索して";
 let pilot,lost;
 const fixture=mainSession({
   "./connection-log.cjs":{createConnectionLog:()=>({start:()=>({
     step(){},failure(){},pilot:(name,data)=>events.push([name,data.理由]),end:reason=>events.push(["通信切断",reason])
   })})},
   "./voice-pilot.cjs":{voicePilot:cfg=>pilot=voicePilot({...cfg,preloadText:false,
     run:async()=>Buffer.from("READY"),
     typed:async(_mode,text,_signal,observation,_previous,history,step)=>{
       observations.push({goal:text.toString(),distance:observation.sensors.距離cm,history,step});
       return Buffer.from(JSON.stringify({操作:observation.sensors.距離cm===99?"左回転":"右折",発話:text.toString()}));
     }
   })},
   "./transport.cjs":{connectRegistered:async(job,cfg,_progress,drop)=>{
     if(outages.length) {
       assert.equal(job.peer,"x".repeat(64));
       assert.equal(job.connectUntil,undefined);
       const diagnosis=outages.shift();
       if(diagnosis==="ETIMEDOUT") {
         job.retryMessage="IP取得後に車体の応答がありません";
         job.connectUntil=300;
         job.remainingMs=0;
       }
       throw Object.assign(Error(diagnosis),{diagnosis});
     }
     job.peer="x".repeat(64);
     lost=drop;
     return fixture.transport;
   }},
 });
 const {handlers,transport,sender,updates}=fixture;
 t.after(()=>pilot.close());
 const invoke=(name,...args)=>handlers.get("wifi:"+name)(sender,...args);
 const state={mode:"drive-v4",wheels:true,cameraOn:true,motion:"停止",faces:{automatic:true,voiceOnly:true,ready:true},
   audio:{mode:"AI自律",mic:true,speaker:true},telemetry:{角度:0,方向:"停止",距離:99}};
 transport.status=()=>state;
 transport.pilot=async()=>true;
 transport.prompt=()=>({observation:{jpeg:Buffer.from("test"),sensors:{距離cm:state.telemetry.距離}},
   execute:async(op,confirm)=>{calls.push(op);confirm();return "操作を確認";}});
 await invoke("autonomyAvailable");
 await invoke("connect");
 assert.equal(await invoke("repeat",true),true);
 assert.equal(await invoke("ask",goal,true),true);
 lost("制御の応答なし・停止",true);
 assert.deepEqual(events.slice(-2),[["反復待機","通信復旧待ち"],["通信切断","制御の応答なし・停止"]]);
 assert.deepEqual(updates.at(-1),["wifi:repeatState",true,false,"通信復旧待ち"]);
 assert.ok(invoke("status").recoverable);
 const recover=()=>invoke("connect",true,true,true,true,{mode:"AI自律"});
 outages.push("WFD_NOT_FOUND","WFD_SCAN_TIMEOUT","ETIMEDOUT","WFD_CONNECT_TIMEOUT","WFD_CHANNEL_UNSTABLE");
 while(outages.length) {
   const response=await recover();
   assert.equal(response.waitingForRepeat,true);
   assert.equal(response.recoverable,true);
   assert.equal(response.remainingMs,undefined);
   assert.deepEqual(calls,["左回転"]);
 }
 assert.equal((await recover()).resumeRepeat,true);
 state.faces.ready=false;
 assert.equal(await invoke("pilot",true,false,false,"AI自律",false),true);
 t.mock.timers.tick(750);await new Promise(setImmediate);
 assert.deepEqual(calls,["左回転"]);
 assert.equal(pilot.repeating(),true);
 assert.equal(pilot.repeatActive(),true);
 state.faces.ready=true;
 state.telemetry.距離=55;
 t.mock.timers.tick(200);await new Promise(setImmediate);
 assert.deepEqual(calls,["左回転","右折"]);
 assert.deepEqual(observations.map(r=>[r.goal,r.distance]),[[goal,99],[goal,55]]);
 assert.ok(!observations[1].history?.length);
 assert.match(observations[1].step.前回の結果,/復旧/);
 lost("制御の応答なし・停止",true);
 invoke("command",{命令:"停止"});
 assert.equal((await recover()).resumeRepeat,undefined);
 await invoke("pilot",true,false,false,"AI自律",false);
 t.mock.timers.tick(60000);await new Promise(setImmediate);
 assert.equal(pilot.repeatActive(),false);
 assert.equal(calls.length,2);
 // 復旧中に車輪設定が変わった場合、通常の接続再試行だけに戻して目的と表示を同時に破棄する。
 assert.equal(await invoke("ask",goal,true),true);
 lost("制御の応答なし・停止",true);
 assert.deepEqual(updates.at(-1),["wifi:repeatState",true,false,"通信復旧待ち"]);
 outages.push("ETIMEDOUT");
 const retry=await invoke("connect",true,true,true,false,{mode:"AI自律"});
 assert.equal(retry.recoverable,true);
 assert.equal(retry.waitingForRepeat,undefined);
 assert.deepEqual(updates.at(-1),["wifi:repeatState",true,false,"再開取消"]);
 assert.equal((await recover()).resumeRepeat,undefined);
 invoke("disconnect");
});

test("反復の復旧中に署名済み更新と無線の再試行が重なっても、確定してから目的だけを戻す",async()=>{
 for(const scenario of ["confirmed","stop","rollback","noRelease","direct"]) {
   const release={app:"a".repeat(64),runtime:"b".repeat(64)},goal="新しい景色を探す";
   let lost,attempt=0,pilots=0;
   const resumed=[];
   const state={mode:"drive-v4",wheels:false,program:"same",faces:{automatic:true,voiceOnly:true}};
   const fixture=mainSession({
     "./program.cjs":{latest:async()=>scenario==="noRelease"?null:release},
     "./voice-pilot.cjs":{voicePilot:()=>({
       repeating:()=>true,repeatPurpose:()=>goal,pauseRepeat(){},startConversation(){},
       continueRepeat:purpose=>{resumed.push(purpose);return true;}
     })},
     "./transport.cjs":{connectRegistered:async(job,_cfg,_progress,drop)=>{
       if(attempt++) {
         assert.equal(job.peer,"x".repeat(64));
         if(attempt===2 && scenario!=="direct" && scenario!=="noRelease") {
           job.pendingRelease=release;
           job.retryMessage="Wi-Fi Direct に参加できません";
           job.connectUntil=55000;
           job.remainingMs=27000;
           throw Object.assign(Error("参加失敗"),{code:"WFD_LINK_FAILED_800705B4"});
         }
         if(attempt===3) {
           assert.equal(job.pendingRelease,release);
           assert.equal(job.connectUntil,55000);
         }
         state.program="testing";
       }
       job.peer="x".repeat(64);
       lost=drop;
       return fixture.transport;
     }},
   });
   const {handlers,sender,transport}=fixture;
   const invoke=(name,...args)=>handlers.get("wifi:"+name)(sender,...args);
   const connect=recover=>invoke("connect",recover,true,true,false,{mode:"AI自律"});
   const enable=()=>invoke("pilot",true,false,false,"AI自律",false);
   transport.status=()=>state;
   transport.pilot=async()=>{pilots++;return true;};
   await connect(false);
   lost("通信切断",true);
   let result=await connect(true);
   if(scenario!=="direct" && scenario!=="noRelease") {
     assert.equal(result.received,true);
     assert.equal(result.remainingMs,27000);
     assert.equal(result.waitingForRepeat,true);
     result=await connect(true);
   }
   if(scenario==="noRelease") {
     assert.equal(result.resumeRepeat,undefined);
   } else {
     assert.equal(result.resumeRepeat,true);
     assert.equal(await enable(),false);
     assert.equal(pilots,0);
     assert.deepEqual(resumed,[]);
     if(scenario==="stop") invoke("pauseRepeat");
     state.program=scenario==="rollback"?"rollback":"updated";
     await enable();
     assert.deepEqual(resumed,["direct","confirmed"].includes(scenario)?[goal]:[]);
     assert.equal(pilots,scenario==="rollback"?0:1);
   }
   invoke("disconnect");
 }
});

test("反復の初回判定中に次の指令を受け付け、前の判定が遅れても操縦も再開もしない",async t=>{
 const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");
 const calls=[],operations=[];
 let pilot;
 const {handlers,sender,session,transport,updates}=mainSession({
   "./voice-pilot.cjs":{voicePilot:config=>pilot=voicePilot({...config,preloadText:false,
     run:async()=>Buffer.from("READY"),
     typed:async(_mode,data,signal)=>{
       const gate=Promise.withResolvers();
       calls.push({signal,gate});
       const 操作=await gate.promise;
       return Buffer.from(JSON.stringify({操作,発話:data.toString()}));
     },
   })},
 });
 t.after(()=>{session.dispose();pilot.close();});
 transport.prompt=()=>({observation:{},execute:async(op,confirm)=>{operations.push(op);confirm();return op+"完了";}});
 const invoke=(name,...args)=>handlers.get("wifi:"+name)(sender,...args);
 await invoke("autonomyAvailable");
 await invoke("connect");
 await invoke("repeat",true);
 const first=invoke("ask","右向いて",true);
 assert.equal(await invoke("ask"," 右向いて ",true),false);
 assert.equal(await invoke("ask","左向いて",false),false);
 assert.equal(calls[0].signal.aborted,false);
 const second=invoke("ask","左向いて",true);
 assert.equal(calls[0].signal.aborted,true);
 assert.equal(calls.length,2);
 calls[0].gate.resolve("右回転");
 assert.equal(await first,false);
 assert.equal(await invoke("ask","左向いて",true),false);
 assert.deepEqual(operations,[]);
 calls[1].gate.resolve("左回転");
 assert.equal(await second,true);
 assert.deepEqual(operations,["左回転"]);
 assert.equal(pilot.repeatActive(),true);
 assert.deepEqual(updates.filter(item=>item[0]==="wifi:pilotReport").map(item=>item[1].本文),["左回転完了"]);
});

test("テキストIPCはOpenAI専用。旧チャットの指定を自律操作へ転送せず、重複送信・BT・切断を検査する",async()=>{
 const calls=[];
 let finish;
 const autonomy={startConversation(){},repeating:()=>false,ask:async(text,signal,context)=>{
   calls.push([text,context.allowRepeat,!!context.observation]);
   if(text==="遅延") await new Promise(resolve=>finish=resolve);
   if(text==="停止中") throw Error("offline");
   return !signal.aborted;
 }};
 const {handlers,session,transport,sender,records,blur}=mainSession({
   "./voice-pilot.cjs":{voicePilot:()=>autonomy},
 });
 transport.prompt=()=>({observation:{}});
 const ask=(text,mode=false)=>handlers.get("wifi:ask")(sender,text,mode);
 assert.equal(handlers.has("wifi:toolsAvailable"),false);
 assert.throws(()=>handlers.get("wifi:ask")({},"未承認",true),/Invalid window/);
 assert.equal(await ask("右向いて","AIチャット"),false);
 assert.equal(await ask("不明","無効"),false);
 assert.equal(await ask("   "),false);
 assert.equal(await ask("字".repeat(201)),false);
 assert.equal(await ask("制御\t文字"),false);
 assert.equal(await ask("テスト\n改行"),true);
 assert.equal(await ask("質問"),true);
 session.beginBluetooth();
 assert.equal(await ask("BT"),false);
 session.endBluetooth();
 await handlers.get("wifi:connect")(sender);
 assert.equal(await ask("こんにちは",true),true);
 assert.equal(await ask("停止中"),false);
 const late=ask("遅延",true);
 assert.equal(await ask("二重送信"),false);
 session.dispose();
 finish();
 assert.equal(await late,false);
 blur();
 assert.equal(await ask("非アクティブ"),false);
 assert.deepEqual(calls,[["テスト\n改行",false,false],["質問",false,false],["こんにちは",true,true],["停止中",false,true],["遅延",true,true]]);
 assert.deepEqual(records,[]);
});

test("機器の版取得と個別更新は IPC の第1引数の機器名を渡し、非アクティブ時の更新は拒否する",async()=>{
 const main=mainSession();
 const {handlers,session,sender,records,seen}=main;
 const btLog=handlers.get("piecar:btLog");
 btLog(sender,"connect","ready");
 session.beginBluetooth();
 btLog({},"connect","ready");
 btLog(sender,"pi","private");
 btLog(sender,"connect","ready");
 session.endBluetooth();
 assert.deepEqual(records.map(r=>[r.機能,r.イベント,r.段階]),[["Bluetooth","connect","ready"]]);
 await handlers.get("wifi:connect")(sender);
 const status=handlers.get("wifi:moduleStatus"), update=handlers.get("wifi:updateModule");
 assert.throws(()=>update({},"液晶"),/Invalid window/);
 await status(sender,"前方距離計");
 await status(sender,"液晶");
 await update(sender,"液晶");
 const remove=handlers.get("wifi:removeModule"),expected={version:2,highestVersion:3,sha:"a".repeat(64)};
 assert.throws(()=>remove({},"液晶",expected),/Invalid window/);
 assert.equal(await remove(sender,"液晶",{...expected,path:"x"}),null);
 await remove(sender,"液晶",expected);
 main.blur();
 assert.equal(await remove(sender,"液晶",expected),null);
 assert.equal(await update(sender,"操縦部"),null);
 session.dispose();
 assert.deepEqual(main.closingTiming,{同期経過ms:10,応答経過ms:23});
 assert.equal(await status(sender,"液晶"),null);
 assert.deepEqual(seen,[["版取得","前方距離計"],["版取得","液晶"],["更新","液晶"],["除去","液晶",expected]]);
});

test("PCスピーカーは初期ON。OFFで予約済みの再生も止め、切断・BTでは音声を使わない",async()=>{
 const {get,win,flush}=remote();
 const played=[],stopped=[],closed=[];
 win.AudioContext=class {
   currentTime=3;
   createBuffer(ch,n,hz){
     assert.deepEqual([ch,n,hz],[1,640,16000]);
     const samples=new Float32Array(n);
     return {duration:n/hz,getChannelData:()=>samples};
   }
   createBufferSource(){
     return {connect(){},start(at){played.push([at,this.buffer.getChannelData(0)[0]]);},stop(){stopped.push(true);}};
   }
   async close(){closed.push(true);}
 };
 const audio={mic:true,speaker:true,inputBars:new Uint8Array(64).fill(255),outputBars:new Uint8Array(64).fill(255)};
 win.piecar.status=async()=>({connected:true,replySeq:0,audio});
 const send=(at=Date.now())=>win.piecar.audio(new Int16Array(640).fill(-8192).buffer,at);
 const button=get("speaker");
 assert.equal(button.checked,true);
 await get("connect").onclick();await flush();
 send();send();
 assert.deepEqual(played,[[3.06,-.25],[3.1,-.25]]);
 button.onclick({isTrusted:true});
 assert.equal(button.checked,false);
 const graph=get("audio-graph").drawing;
 assert.equal(graph.rects.length,64*4);
 assert.deepEqual(graph.rects[0],["#941c31",0,27,3,27]);
 assert.deepEqual(graph.rects[2],["#00798c",0,0,3,27]);
 assert.equal(stopped.length,2);
 send();
 assert.equal(played.length,2);
 button.onclick({isTrusted:true});
 send(Date.now()-2000);
 send();
 assert.equal(played.length,3);
 await get("disconnect").onclick();
 send();
 assert.equal(played.length,3);
 assert.equal(closed.length,2);
 get("connect-bt").checked=true;
 get("connect-bt").onchange();
 assert.equal(get("bt-colors").hidden,false);
 assert.equal(get("tracking-tools").hidden,true);
 assert.equal(button.disabled,true);
 assert.equal(button.checked,false);
 assert.ok(!get("audio-panel").hidden && !get("pilot-options").hidden);
 assert.equal(get("pilot").disabled,true);
 assert.equal(get("gesture").disabled,true);
 assert.equal(get("gesture").checked,false);
 assert.equal(graph.rects.length,64);
 assert.ok(graph.rects.every(([color])=>color==="#52667e"));
 get("connect-bt").checked=false;
 get("connect-wifi").onchange();
 assert.equal(get("bt-colors").hidden,true);
 assert.equal(get("tracking-tools").hidden,false);
 assert.equal(button.checked,true);
 assert.equal(button.disabled,false);
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(get("gesture").disabled,true);
 await selectAudio(get,"audio-off");
 assert.equal(get("gesture").checked,true);
 assert.equal(get("gesture").disabled,false);
});

test("USBなしで音声出力を開かず、マイクだけの場合もPC再生の失敗は車体操作に影響しない",async()=>{
 const {get,win,flush,step}=remote();
 let audio=null,attempts=0;
 win.AudioContext=class { constructor(){attempts++;throw Error("no output");} };
 win.piecar.status=async()=>({connected:true,replySeq:0,audio,motion:"停止"});
 await get("connect").onclick();await flush();
 const button=get("speaker");
 assert.equal(attempts,0);
 assert.equal(button.disabled,true);
 assert.equal(button.classList.warn,false);
 assert.equal(get("speaker-mode").textContent,"—");
 audio={mic:true,speaker:false};
 await step(90);
 assert.equal(button.disabled,false);
 assert.match(button.title,/スピーカーは未接続/);
 for(let i=0;i<4;i++) win.piecar.audio(new ArrayBuffer(1280),Date.now());
 await step(90);
 assert.equal(attempts,1);
 assert.equal(get("disconnect").disabled,false);
 assert.equal(button.classList.warn,true);
 audio=null;
 await step(90);
 assert.equal(button.classList.warn,false);
 assert.equal(button.disabled,true);
});

test("検索中の選択を送るIPCは接続中の画面に限定し、反復設定は本体の選択を使う",async()=>{
 const {handlers,sender,transport,session}=mainSession();
 const set=handlers.get("wifi:preference"),calls=[];
 transport.preference=async(key,value)=>{calls.push([key,structuredClone(value)]);return true;};
 const value={speaker:false,speed:1,mode:"AI自律",follow:true,gestures:false};
 const send=v=>set(sender,"接続前設定",v);
 assert.equal(await send(value),false);
 await handlers.get("wifi:connect")(sender);
 assert.throws(()=>set({},"接続前設定",value),/Invalid window/);
 assert.equal(await send({...value,repeat:true}),false);
 assert.equal(await send({...value,自律操縦:true}),false);
 assert.equal(await send(value),true);
 assert.deepEqual(calls,[["接続前設定",{...value,repeat:false}]]);
 session.dispose();
});

test("検索中に有効チェックを選び直し、接続後の最初の映像より前に変更後の設定を送る",async()=>{
 const {get,win,flush,step,sent,shown}=remote();
 const calls=[],click=id=>get(id).onclick({isTrusted:true});
 let finish;
 win.piecar.connect=()=>new Promise(resolve=>{finish=resolve;});
 win.piecar.preference=async(key,value)=>{calls.push([key,structuredClone(value),shown.length]);return true;};
 win.piecar.status=async()=>({connected:true,motion:"停止",replySeq:0,faces:{enabled:false,automatic:false},
   telemetry:{角度:0,角度変更中:false,方向:"停止",距離:65,ライン:[0,0,0,0,0]}});
 await flush();
 assert.equal(get("pilot").disabled,false);
 const work=click("connect");
 for(const on of [true,false,true]) {
   assert.equal(get("pilot").disabled,false);
   await click("pilot");
   assert.equal(get("pilot").checked,on);
 }
 await selectAudio(get,"audio-off");
 await click("follow");
 await click("speaker");
 assert.equal(get("pilot-state").textContent,"接続待ち");
 assert.deepEqual(calls,[]);
 finish({power:[25,28,31],renewMs:500});
 await work;await flush();await step(180);
 assert.deepEqual(calls,[["接続前設定",{speed:1,speaker:false,mode:"オフ",follow:false,gestures:true},0]]);
 assert.ok(shown.length);
 assert.equal(get("pilot-state").textContent,"開始待ち");
 assert.equal(get("pilot-start").hidden,false);
 assert.deepEqual(sent,[]);
});

test("検索中のキャンセルは自律操縦の予約を破棄し、古い接続の応答は反映しない",async()=>{
 const {get,win,flush,emit,shown}=remote();
 let finish;
 win.piecar.connect=()=>new Promise(resolve=>{finish=resolve;});
 const wait=get("connect").onclick();
 get("pilot").onclick({isTrusted:true});
 assert.equal(get("pilot").checked,true);
 emit(win,"keydown",{code:"Escape",repeat:false});
 await flush();
 finish({power:[25,28,31],renewMs:500});
 await wait;await flush();
 assert.equal(get("pilot").checked,false);
 assert.equal(get("pilot").disabled,false);
 assert.deepEqual(shown,[]);
});

test("接続前の有効チェックは映像表示と試用版確認の後に一度だけAI指示待ちを開始、切断後には残さない",async()=>{
 const {get,win,step,sent,flush,sendFrames,shown,document}=remote();
 const calls=[],trusted={isTrusted:true};
 const state={connected:true,faces:{enabled:false,ready:false,automatic:false,voice:{blocked:""}},
   motion:"停止",audio:{mic:true,speaker:true},telemetry:{方向:"停止",角度:0,角度変更中:false,距離:80,ライン:[0,0,0,0,0]},
   program:"testing",replySeq:0};
 win.oauthReady=true;
 win.piecar.status=async()=>state;
 win.piecar.pilot=async(on,hold,gesture,mode)=>{
   calls.push([on,shown.length,mode]);state.faces.automatic=state.faces.voiceOnly=on;return true;
 };
 await flush();await step(10000);
 assert.equal(get("pilot").disabled,false);
 get("pilot").onclick({isTrusted:false});
 assert.equal(get("pilot").checked,false);
 for(const on of [true,false,true]) {
   get("pilot").onclick(trusted);
   assert.equal(get("pilot").checked,on);
 }
 assert.equal(get("pilot-state").textContent,"接続待ち");
 get("connect-bt").checked=true;
 get("connect-bt").onchange();
 assert.equal(get("pilot").disabled,true);
 get("connect-bt").checked=false;
 get("connect-wifi").onchange();
 assert.equal(get("pilot").checked,true);
 sendFrames(false);
 await get("connect").onclick();await flush();await step(90);
 assert.deepEqual(calls,[]);
 sendFrames(true);await step(90);
 assert.ok(shown.length);
 assert.deepEqual(calls,[]);
 document.querySelector("main").inert=true;
 state.program="same";
 await step(90);
 assert.deepEqual(calls,[]);
 document.querySelector("main").inert=false;
 await step(270);
 assert.equal(calls.length,1);
 assert.equal(calls[0][0],true);
 assert.ok(calls[0][1]>0);
 assert.deepEqual(sent,[]);
 assert.equal(get("pilot").checked,true);
 assert.equal(calls[0][2],"AI自律");
 assert.equal(get("track").textContent,"顔検出 オフ");
 await get("disconnect").onclick();
 assert.equal(get("pilot").checked,false);
});

test("Wi-Fi の画像認識は同じフレームだけに枠を出し、障害と映像失効で自律操縦を禁止",async()=>{
 const {get,win,step,sent,flush}=remote();
 await selectAudio(get,"audio-off");
 const state={connected:true,faces:{enabled:false,ready:false,automatic:false,label:""},
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:98,ライン:[0,0,0,0,0]},motion:"停止",replySeq:0};
 const calls=[];
 let box={x:.25,y:.25,w:.5,h:.5},live=true;
 win.piecar.status=async()=>state;
 win.piecar.frame=async n=>live?{id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer,box,point:-1}:null;
 win.piecar.pilot=async enabled=>{calls.push(["pilot",enabled]);Object.assign(state.faces,{enabled,ready:enabled,automatic:enabled});return true;};
 await get("pilot").onclick({isTrusted:true});
 await get("connect").onclick();await flush();await step(90);
 assert.equal(get("track").textContent,"顔検出 オフ");
 assert.equal(get("pilot-start").hidden,false);
 assert.equal(get("pilot").disabled,false);
 await get("pilot-start").onclick({isTrusted:false});
 assert.deepEqual(calls,[]);
 await get("pilot-start").onclick({isTrusted:true});await step(90);
 const frame=get("tracking-box");
 assert.equal(get("track").textContent,"顔検出 オン");
 assert.equal(get("tracking-overlay").hidden,false);
 assert.deepEqual([frame.hidden,frame.x,frame.y,frame.width,frame.height],[undefined,"160","100","320","200"]);
 assert.match(get("tracking-state").textContent,/左を指差し/);
 assert.equal(get("pilot").disabled,false);
 Object.assign(state.faces,{blocked:"正面の距離が25 cm未満",enabled:false,automatic:false});box=null;await step(90);
 assert.equal(frame.hidden,"");
 assert.equal(get("pilot").disabled,true);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[["pilot",true]]);
 state.faces.blocked="";box={x:0,y:0,w:.2,h:.2};await step(90);
 await get("pilot").onclick({isTrusted:true});await step(90);
 assert.equal(frame.hidden,undefined);
 Object.assign(state.faces,{automatic:false,enabled:false});
 live=false;await step(1200);
 assert.equal(frame.hidden,"");
 assert.equal(get("tracking-overlay").hidden,true);
 assert.equal(get("pilot").disabled,true);
 assert.equal(sent.filter(item=>item.命令==="操縦").length,0);
});

test("自律操縦は画像解析の下に音声解析を置き、それぞれのグループに表示名を付ける",()=>{
 const html=fs.readFileSync(path.resolve(__dirname,"../aidiy_piecar/remote/index.html"),"utf8");
 const image=html.match(/<div [^>]*aria-labelledby="image-mode-label"[^>]*>([\s\S]*?)<\/div>/);
 const audio=html.match(/<div [^>]*aria-labelledby="audio-mode-label"[^>]*>([\s\S]*?)<\/div>/);
 assert.ok(image && audio && image.index<audio.index);
 assert.match(image[1],/id="image-mode-label">画像解析</);
 for(const id of ["follow","gesture"])assert.ok(image[1].includes('id="'+id+'"'));
 assert.match(audio[1],/id="audio-mode-label">音声解析</);
 assert.match(audio[1],/name="audio-mode"/);
});

test("音声解析オフなら顔追従とジェスチャー操作は独立、顔追従中だけ顔検出オンと表示する",async()=>{
 const {get,win,step,flush}=remote();
 await selectAudio(get,"audio-off");
 const faces={enabled:false,ready:false,automatic:false};
 const calls=[];
 win.piecar.status=async()=>({connected:true,faces,motion:"停止",replySeq:0,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:80,ライン:[0,0,0,0,0]}});
 win.piecar.frame=async n=>({id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer,point:-1});
 win.piecar.pilot=async (on,hold,analyze,mode,follow)=>{
   calls.push(["pilot",on,hold,analyze,follow]);
   Object.assign(faces,{enabled:on&&follow,ready:true,automatic:on});
   return true;
 };
 win.piecar.gesture=async on=>{calls.push(["gesture",on]);return true;};
 win.piecar.follow=async on=>{calls.push(["follow",on]);faces.enabled=on;return true;};
 const click=id=>get(id).onclick({isTrusted:true});
 assert.equal(get("follow").checked,true);
 await click("follow");
 assert.equal(get("follow").checked,false);
 assert.equal(get("gesture").checked,true);
 await click("gesture");
 assert.equal(get("gesture").checked,false);
 await click("connect");await flush();await step(90);
 await click("pilot");await step(90);
 assert.deepEqual(calls,[["pilot",true,false,false,false]]);
 assert.doesNotMatch(get("tracking-state").textContent,/指差し/);
 await click("gesture");await step(90);
 assert.match(get("tracking-state").textContent,/左を指差し/);
 await click("gesture");await step(90);
 assert.doesNotMatch(get("tracking-state").textContent,/指差し/);
 assert.equal(get("track").textContent,"顔検出 オフ");
 assert.equal(get("pilot").checked,true);
 await click("follow");await step(90);
 assert.equal(get("follow").checked,true);
 assert.equal(get("track").textContent,"顔検出 オン");
 assert.equal(get("gesture").checked,false);
 assert.deepEqual(calls.slice(1),[["gesture",true],["gesture",false],["follow",true]]);
});

async function selectAudio(get,id) {
 const radio=get(id);
 assert.equal(radio.disabled,false);
 radio.checked=true;
 await radio.onchange({isTrusted:true});
 assert.equal(radio.checked,true);
}

test("Wi-Fiの初期値はAI自律。共有ログインと車載USB機器は選択時ではなく操縦開始時に必要",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false,canHold:true,blocked:"正面の距離が25 cm未満",voice:{canHold:false,blocked:""}},calls=[],audio={mic:true,speaker:false};
 win.piecar.status=async()=>({connected:true,faces,replySeq:0,motion:"停止",audio,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:90,ライン:[0,0,0,0,0]}});
 win.piecar.pilot=async (on,hold,gesture,mode)=>{
   calls.push([on,hold,gesture,mode]);
   Object.assign(faces,{enabled:true,ready:true,automatic:on,voiceOnly:true});
   return true;
 };
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(get("audio-off").checked,false);
 assert.equal(get("pilot-input").placeholder,"好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。");
 assert.equal(get("pilot-input").value,"好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。");
 assert.equal(get("pilot").checked,false);
 assert.equal(get("pilot-repeat").checked,false);
 await flush();
 assert.match(get("audio-note").textContent,/共有ログイン/);
 await selectAudio(get,"audio-off");
 assert.equal(get("audio-note").textContent,"");
 win.oauthReady=true;
 await step(10000);
 assert.equal(get("audio-off").checked,true);
 await selectAudio(get,"audio-autonomy");
 await get("connect").onclick();await flush();await step(90);
 assert.match(get("audio-note").textContent,/スピーカー/);
 await selectAudio(get,"audio-off");
 await selectAudio(get,"audio-autonomy");
 assert.equal(get("pilot").disabled,true);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[]);
 audio.speaker=true;await step(180);
 assert.equal(get("audio-note").textContent,"");
 assert.equal(get("pilot").disabled,false);
 assert.equal(get("pilot").checked,false);
 assert.equal(get("audio-autonomy").disabled,false);
 assert.equal(get("follow").disabled,true);
 assert.equal(get("gesture").disabled,true);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[[true,false,true,"AI自律"]]);
 await step(10000);
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(get("pilot-state").textContent,"音声操作");
 assert.equal(get("pilot").checked,true);
 audio.playing=true;await step(180);
 assert.match(get("audio-note").textContent,/再生中.*ねえ、ちょっと聞いて/);
 faces.voice.scanning=true;await step(180);
 assert.match(get("audio-note").textContent,/測距中.*正面/);
 audio.playing=false;await step(180);
 assert.match(get("audio-note").textContent,/測距中/);
 faces.voice.scanning=false;await step(180);
 assert.match(get("audio-note").textContent,/駆動音を除外中/);
 await step(500);
 assert.equal(get("audio-note").textContent,"");
 audio.buffering=true;await step(180);
 assert.match(get("audio-note").textContent,/聞き取り中/);
 audio.buffering=false;
 audio.shortInterruption=true;await step(180);
 assert.match(get("audio-note").textContent,/短い音.*指令なし/);
 audio.shortInterruption=false;await step(180);
 assert.equal(get("audio-note").textContent,"");
});

test("反復の表示は測距と車輪の駆動を待つ。停止後に音声指令待ちへ戻り、テキストは入力できる",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:true,ready:true,automatic:true,voiceOnly:true,voice:{blocked:"",scanning:false}};
 const audio={mic:true,speaker:true},telemetry={角度:0,角度変更中:false,方向:"停止",距離:60,ライン:[0,0,0,0,0]};
 win.oauthReady=true;
 win.piecar.status=async()=>({connected:true,faces,audio,replySeq:0,motion:telemetry.方向,telemetry});
 await flush();await step(10000);
 const check=get("pilot-repeat");
 check.checked=true;
 await check.onchange({isTrusted:true});
 await get("connect").onclick();await flush();await step(180);
 win.piecar.repeatState(true,true);
 await step(180);
 const label=()=>get("tracking-state").textContent;
 assert.match(label(),/音声指令待ち/);
 faces.voice.scanning=true;await step(180);
 assert.match(label(),/測距中/);
 assert.doesNotMatch(label(),/指令待ち/);
 assert.equal(get("pilot-input").disabled,false);
 faces.voice.scanning=false;await step(200);
 assert.match(label(),/駆動音を除外中/);
 await step(500);
 assert.match(label(),/音声指令待ち/);
 telemetry.方向="右回転";await step(600);
 assert.match(label(),/駆動音を除外中/);
 telemetry.方向="停止";await step(180);
 assert.match(label(),/駆動音を除外中/);
 await step(500);
 assert.match(label(),/音声指令待ち/);
 assert.equal(check.checked,true);
});

test("操縦前はマイク停止中でもモードを選べる。再開時に顔追従へ切り替えず、入力中の文も保持する",async()=>{
 const {get,win,step,flush,sent}=remote();
 const faces={enabled:false,automatic:false,voice:{blocked:""}},audio={mic:false,speaker:true};
 const calls=[];
 win.oauthReady=true;
 win.piecar.status=async()=>({connected:true,faces,audio,replySeq:0,motion:"停止",
   telemetry:{角度:0,角度変更中:false,方向:"停止",距離:85,ライン:[0,0,0,0,0]}});
 win.piecar.media=async (device,on)=>{audio.mic=on;return true;};
 win.piecar.audioMode=async(mode,selection)=>{calls.push([mode,selection]);if(mode==="オフ")win.piecar.repeatState(false,false);return true;};
 win.piecar.pilot=async (...args)=>{calls.push(args);return true;};
 await flush();await step(10000);
 get("mic-enabled").checked=false;
 await get("mic-enabled").onchange({isTrusted:true});
 await get("connect").onclick();await flush();await step(90);
 get("pilot-input").value="まだ入力中";
 await selectAudio(get,"audio-off");
 await selectAudio(get,"audio-autonomy");
 assert.match(get("audio-note").textContent,/マイクがオフ/);
 assert.match(get("audio-note").textContent,/テキストで操作/);
 assert.equal(get("pilot").disabled,false);
 assert.ok(get("follow").disabled && get("gesture").disabled);
 assert.equal(get("pilot").checked,false);
 get("mic-enabled").checked=true;
 await get("mic-enabled").onchange({isTrusted:true});
 await step(180);
 assert.equal(get("pilot").disabled,false);
 assert.equal(get("pilot").checked,false);
 assert.deepEqual(calls.splice(0),[["オフ",true],["AI自律",true]]);
 await selectAudio(get,"audio-off");
 await selectAudio(get,"audio-autonomy");
 assert.deepEqual(calls.splice(0),[["オフ",false],["AI自律",false]]);
 assert.equal(get("pilot-input").value,"まだ入力中");
 assert.equal(get("prompt-shortcut").hidden,true);
 assert.equal(get("pilot").checked,false);
 assert.deepEqual(sent,[]);
 // 音声接続の準備が整っていない間も、オフを選べば反復中の依頼は止まる。
 win.piecar.repeatState(true,true);
 audio.speaker=false;
 await step(90);
 await selectAudio(get,"audio-off");
 await selectAudio(get,"audio-autonomy");
 assert.equal(get("pilot-state").hidden,true);
 assert.deepEqual(calls,[["オフ",true],["AI自律",true]]);
});

test("Wi-Fiのオウム返しは車体側で単独動作。接続前の選択を入力準備後に1回だけ送る",async()=>{
 const {get,win,step,flush,sent,shown,emit}=remote();
 await selectAudio(get,"audio-off");
 const audio={mic:false,speaker:true,echo:"オフ"},calls=[];
 win.piecar.status=async()=>({connected:true,audio:{...audio},faces:null,replySeq:0});
 win.piecar.echo=async on=>{calls.push(on);return true;};
 win.piecar.media=async(device,on)=>{calls.push([device,on]);audio.mic=on;audio.echo="オフ";return true;};
 const set=async(id,on,isTrusted=true)=>{get(id).checked=on;await get(id).onchange({isTrusted});};
 const check=get("audio-echo"),state=get("echo-state");
 await flush();
 await set("camera-enabled",false);
 get("speaker").onclick({isTrusted:true});
 assert.equal(check.checked,false);
 await set("audio-echo",true,false);
 assert.equal(check.checked,false);
 await set("audio-echo",true);
 await get("connect").onclick();await flush();await step(180);
 assert.deepEqual(calls,[]);
 audio.mic=true;
 await step(360);
 assert.deepEqual(calls,[true]); // 古いオフ通知が届いても再送しない。
 for(const name of ["待機中","録音中","再生中","待機中"]) {
   audio.echo=name;
   await step(90);
   assert.equal(state.textContent,name);
   assert.equal(state.hidden,false);
   assert.equal(get("pilot").disabled,true);
   assert.equal(get("pilot").checked,false);
   assert.equal(get("speaker").checked,false);
   assert.equal(get("audio-off").checked,true);
 }
 await set("mic-enabled",false);await step(270);
 assert.ok(check.disabled && check.checked);
 assert.equal(state.textContent,"休止中");
 await set("mic-enabled",true);
 await step(270);
 assert.deepEqual(calls,[true,["マイク",false],["マイク",true],true]);
 audio.echo="待機中";
 await step(90);
 await set("audio-echo",false);
 assert.equal(check.checked,false);
 assert.equal(state.hidden,true);
 assert.deepEqual(calls.slice(4),[false]);
 audio.echo="オフ";
 await step(90);
 await set("audio-echo",true);
 audio.echo="録音中";await step(90);
 emit(win,"keydown",{code:"Escape"});
 audio.echo="オフ";
 await step(450);
 assert.deepEqual(calls.slice(4),[false,true]);
 assert.equal(check.checked,false);
 assert.deepEqual(sent,[{命令:"全体停止"}]);
 assert.deepEqual(shown,[]);
});

test("機器なし・接続切替・設定失敗でオウム返しを誤表示せず、古い設定完了を無視する",async()=>{
 const {get,win,step,flush,sent}=remote();
 let acknowledge,attempts=0;
 const audio={mic:true,speaker:false,echo:"未接続"};
 win.piecar.status=async()=>({connected:true,audio:{...audio},replySeq:0});
 win.piecar.echo=async()=>{attempts++;return false;};
 const check=get("audio-echo"),state=get("echo-state");
 await get("connect").onclick();await flush();
 assert.equal(check.disabled,true);
 audio.speaker=true;audio.echo="オフ";
 await step(90);
 check.checked=true;await check.onchange({isTrusted:true});await step(450);
 assert.equal(state.textContent,"設定失敗");
 assert.equal(attempts,1);
 assert.equal(check.checked,false);
 win.piecar.echo=()=>new Promise(resolve=>{acknowledge=resolve;});
 check.checked=true;
 const late=check.onchange({isTrusted:true});
 await get("disconnect").onclick();await flush();
 acknowledge(true);await late;await flush();
 assert.equal(state.hidden,true);
 assert.equal(check.checked,false);
 assert.deepEqual(sent,[]);
});

test("BTのオウム返しは自律操縦を有効にせず、マイク再開・再接続でだけ設定を戻す",async()=>{
 const {get,context,flush,sent}=remote();
 let hooks;
 const calls=[];
 context.navigator.bluetooth={};
 context.setupRoboPicker=()=>()=>{};
 context.PieCarBluetooth={setupPage:(_doc,_bt,{dual})=>{
   hooks=dual;
   return {
     connect:()=>hooks.state({ready:true,available:true}),
     setMicrophone:async on=>{calls.push(["mic",on]);if(!on) hooks.echoState("OFF");return true;},
     setEcho:async on=>{calls.push(["echo",on]);hooks.echoState(on?"ON":"OFF");return true;},
     redraw(){},close(){hooks.released();}
   };
 }};
 const set=async(id,on)=>{get(id).checked=on;await get(id).onchange({isTrusted:true});await flush();};
 await set("connect-bt",true);
 await set("audio-echo",true);
 await get("connect").onclick();await flush();
 assert.deepEqual(calls,[]);
 hooks.echoState("OFF");await flush();
 assert.deepEqual(calls,[["echo",true]]);
 assert.equal(get("pilot").disabled,true);
 assert.equal(get("pilot").checked,false);
 assert.equal(get("pilot-state").hidden,true);
 assert.equal(get("echo-state").textContent,"待機中");
 hooks.echoState("REC");assert.equal(get("echo-state").textContent,"録音中");
 hooks.echoState("PLAY");assert.equal(get("echo-state").textContent,"再生中");
 await set("mic-enabled",false);
 assert.ok(get("audio-echo").disabled);
 await set("mic-enabled",true);
 assert.deepEqual(calls.slice(1),[["mic",false],["mic",true],["echo",true]]);
 hooks.state({ready:false});hooks.lost();hooks.state({ready:true});
 hooks.echoState("OFF");await flush();
 await set("audio-echo",false);
 assert.deepEqual(calls.slice(4),[["echo",true],["echo",false]]);
 assert.equal(get("audio-echo").checked,false);
 assert.equal(get("echo-state").hidden,true);
 assert.deepEqual(sent,[]);
});

test("音声解析はオフとAI自律の2種類。オウム返しは独立して操作できる",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false},calls=[];
 const audio={mic:true,speaker:true,echo:"オフ"};
 win.piecar.status=async()=>({connected:true,faces,replySeq:0,motion:"停止",audio,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:90,ライン:[0,0,0,0,0]}});
 win.piecar.pilot=async (on,hold,gesture,mode)=>{
   calls.push([on,hold,gesture,mode]);
   Object.assign(faces,{enabled:true,ready:true,automatic:on});
   return true;
 };
 win.piecar.audioMode=async mode=>{calls.push(mode);return true;};
 win.piecar.echo=async on=>{calls.push(["echo",on]);audio.echo=on?"待機中":"オフ";return true;};
 const choose=async id=>{
   get(id).checked=true;
   await get(id).onchange({isTrusted:true});
 };
 await flush();
 assert.equal(get("audio-echo").checked,false);
 await choose("audio-echo");
 assert.equal(get("audio-autonomy").disabled,false);
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(get("audio-echo").checked,true);
 win.oauthReady=true;
 await step(10000);
 assert.equal(get("audio-autonomy").disabled,false);
 await choose("audio-autonomy");
 await get("connect").onclick();await flush();await step(90);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[["echo",true],[true,false,true,"AI自律"]]);
 assert.equal(get("audio-autonomy").checked,true);
 await choose("audio-off");
 assert.equal(get("audio-off").checked,true);
 assert.equal(get("echo-state").textContent,"待機中");
 get("audio-echo").checked=false;
 await get("audio-echo").onchange({isTrusted:true});
 assert.equal(get("echo-state").hidden,true);
 await choose("audio-autonomy");
 await choose("audio-echo");
 assert.equal(get("echo-state").textContent,"待機中");
 assert.equal(get("audio-autonomy").checked,true);
 assert.deepEqual(calls.slice(2),["オフ",["echo",false],"AI自律",["echo",true]]);
 assert.equal(get("pilot").checked,true);
 assert.equal(get("speaker").checked,true);
 assert.equal(get("gesture").disabled,true);
});

test("操縦保留中も自律操縦チェックを維持し、PC再生とは別に手動で解除できる",async()=>{
 const {get,win,step,sent,flush}=remote();
 await selectAudio(get,"audio-off");
 const faces={enabled:false,ready:false,automatic:false,blocked:"正面の距離が25 cm未満",canHold:true};
 const calls=[];
 win.piecar.status=async()=>({connected:true,faces,audio:{mic:true,speaker:true},
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:16.56,ライン:[0,0,0,0,0]},motion:"停止",replySeq:0});
 win.piecar.frame=async n=>({id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer});
 win.piecar.pilot=async (enabled,holdOnly=false)=>{
   calls.push([enabled,holdOnly]);
   Object.assign(faces,{enabled:false,ready:true,automatic:enabled,holding:enabled&&holdOnly});
   return true;
 };
 await get("connect").onclick();await flush();await step(90);
 const pilot=get("pilot");
 assert.equal(pilot.disabled,false);
 assert.equal(pilot.checked,false);
 pilot.checked=true;
 await pilot.onclick({isTrusted:false});
 assert.equal(pilot.checked,false);
 await pilot.onclick({isTrusted:true});
 assert.equal(get("track").textContent,"顔検出 オフ");
 get("speaker").onclick({isTrusted:true});
 faces.blocked="";faces.canHold=false;
 await step(180);
 assert.equal(pilot.checked,true);
 assert.equal(get("pilot-state").textContent,"操縦保留");
 assert.equal(get("speaker").checked,false);
 assert.equal(get("audio-echo").checked,false);
 assert.equal(get("echo-state").hidden,true);
 await pilot.onclick({isTrusted:true});
 assert.equal(pilot.checked,false);
 assert.equal(get("track").textContent,"顔検出 オフ");
 assert.deepEqual(calls,[[true,true],[false,false]]);
 assert.equal(sent.filter(item=>item.命令==="操縦").length,0);
});

test("検出枠と判定文言は同じ表示確認の結果を使い、前の画像の文言を残さない",async()=>{
 const {get,win,flush,step,sent}=remote();
 let label="顔を探索中",next="顔を検出",box={x:.3,y:.2,w:.25,h:.4};
 const status=()=>({enabled:true,ready:true,automatic:false,label});
 win.piecar.status=async()=>({connected:true,faces:status(),motion:"停止",replySeq:0});
 win.piecar.frame=async n=>({id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer,box,point:0});
 win.piecar.shown=async()=>{label=next;return status();};
 await get("connect").onclick();await flush();await step(90);
 const area=get("tracking-state"),frame=get("tracking-box");
 assert.equal(area.textContent,"顔を検出");
 next="顔を探索中";box=null;await step(45);
 assert.equal(frame.hidden,"");
 assert.equal(area.textContent,next);
 next="複数の顔を検出";box={x:.2,y:.2,w:.25,h:.4};await step(45);
 assert.equal(frame.hidden,undefined);
 assert.equal(area.textContent,next);
 assert.deepEqual(sent,[]);
});

function recoveryFixture(peer,opts,latest=async()=>null){
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const handlers=new Map(),sender={};
 const local=require("node:module").createRequire(path.join(root,"main.cjs"));
 const {connectRegistered}=local("./transport.cjs");
 let features;
 const deps={
  "../../../desktop/main.cjs":{startDesktop:opts=>{features=opts.features;}},
  "./connection-log.cjs":{createConnectionLog:()=>({start:()=>({step(){},failure(){},reset(){},bluetooth(){},end(){}})})},
  "./profile.cjs":{ensureProfile:async()=>{},config:async()=>({})},
  "./program.cjs":{latest},
  "../../../desktop/piecar-speed.cjs":{readMotorPower:async()=>[30,60,90]},
  "./transport.cjs":{connectRegistered:(...args)=>connectRegistered(...args,opts),connectionMessage:async err=>err},
 };
 vm.runInNewContext(fs.readFileSync(path.join(root,"main.cjs"),"utf8"),{
  __dirname:root,AbortController,require:name=>deps[name]??local(name),
 });
 const session=features({win:{on(){},isFocused:()=>true},sdBusy:()=>false,
  send(key,message){assert.equal(key,"wifi:progress");assert.equal(message.includes(peer),false);},
  trusted:event=>event===sender,ipcMain:{handle:handlers.set.bind(handlers),on:handlers.set.bind(handlers)}});
 const connect=retry=>handlers.get("wifi:connect")(sender,retry);
 return {connect,disconnect:()=>handlers.get("wifi:disconnect")(sender),session};
}

test("リンクの一時障害では照合済み相手だけを復旧に使い、再試行中も照合値を画面に渡さない",async()=>{
 const peer="B".repeat(64),seen=[];
 let mode="offline",closed=0;
 const opts={
   link:async (_name,_addr,_signal,_progress,{identify,peer:previous})=>{
     seen.push(previous);
     identify(mode==="other" ? "C".repeat(64) : peer,true);
     return {child:{once(){},exitCode:null,signalCode:null},close(){closed++;}};
   },
   open:async()=>{throw Object.assign(Error("timeout"),{code:"ETIMEDOUT",afterHandshake:mode==="auth"});},
   pause:async()=>{},
 };
 const {connect,disconnect,session}=recoveryFixture(peer,opts);
 for(const retry of [false,true,true]){
   const result=await connect(retry);
   assert.equal(result.recoverable,true);
   assert.match(result.stopped,/IP取得後/);
   assert.equal(JSON.stringify(result).includes(peer),false);
 }
 assert.deepEqual(seen,[undefined,peer,peer,peer]);
 assert.equal(closed,4);
 mode="other";
 await assert.rejects(connect(true),/同じ車体/);
 await assert.rejects(connect(true),/登録/);
 mode="offline";
 assert.ok((await connect(false)).recoverable);
 disconnect();
 await assert.rejects(connect(true),/登録/);
 mode="auth";
 await assert.rejects(connect(false),/timeout/);
 await assert.rejects(connect(true),/登録/);
 session.dispose();
});


test("制御部の受領後に無線が再度途切れても同じ版を一度だけ照合し、変更・再送要求なら中断する",async()=>{
 for(const scenario of ["ok","changed","restart"]){
   const peer="D".repeat(64),modes=[],pauses=[];
   let release={app:"a".repeat(64),runtime:"b".repeat(64)};
   const {connect,session}=recoveryFixture(peer,{
     link:async (_name,_addr,_signal,_progress,{identify,peer:previous})=>{
       if(modes.length) assert.equal(previous,peer);
       identify(peer,true);
       return {child:{once(){},exitCode:null,signalCode:null},close(){}};
     },
     open:async (_pair,cfg)=>{
       modes.push(cfg.reconnecting);
       if(modes.length===1 || (modes.length===4 && scenario==="restart"))
         throw Object.assign(Error("restart"),{code:"PIECAR_RESTART",afterHandshake:true});
       if(modes.length<4) throw Object.assign(Error("timeout"),{code:"ETIMEDOUT"});
       return {status:()=>({mode:"drive-v4",program:"testing"}),close(){}};
     },
     pause:async ms=>pauses.push(ms),
   },async()=>release);
   try {
     const result=await connect(false);
     assert.equal(result.recoverable,true);
     assert.equal(result.received,true);
     assert.equal(JSON.stringify(result).includes(release.runtime),false);
     assert.deepEqual(modes,[false,true,true]);
     if(scenario==="changed"){
       release={...release,app:"c".repeat(64)};
       await assert.rejects(connect(true),/変わりました/);
       assert.equal(modes.length,3);
     } else {
       if(scenario==="restart") await assert.rejects(connect(true),/restart/);
       else assert.equal((await connect(true)).program,"testing");
       assert.deepEqual(modes,[false,true,true,true]);
     }
     assert.deepEqual(pauses,[4500,6000]);
   } finally {session.dispose();}
 }
});
const forwardAt=出力率=>({命令:"操縦",左輪推力:出力率/100,右輪推力:出力率/100,操縦秒数:1.95});
const release={命令:"停止"}, renew={method:"renewAction"};
function remote(mediaDevices, power=[25,28,31], localStorage,search="") {
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const areas=new Map(), sent=[], timers=new Map(), win=new EventTarget();
 const make=id=>Object.assign(new EventTarget(),{id,dataset:{},disabled:false,
   children:[],append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
   showModal(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event("close"));},
   classList:{toggle(name,value){this[name]=value;}}, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];}});
 const get=id=>{if(!areas.has(id)) areas.set(id,make(id));return areas.get(id);};
 get("audio-off").value="オフ";
 get("audio-echo").value="オウム返し";
 get("audio-autonomy").value="AI自律";
 get("pilot-input").value="";
 Object.assign(get("audio-graph"),{width:256,height:54,
   drawing:{rects:[],clearRect(){this.rects=[];},fillRect(...args){this.rects.push([this.fillStyle,...args]);}},
   getContext(){return this.drawing;}});
 const forward=Object.assign(get("forward"),{dataset:{dir:"前進"}});
 const speeds=["0","1","2","3"].map(speed=>Object.assign(get("speed"+speed),{dataset:{speed}}));
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:get,createElement:make,
   querySelector:s=>get(s),querySelectorAll:s=>s.startsWith(".pad")?[forward]:s==="[data-speed]"?speeds:[],hasFocus:()=>true});
 Object.assign(get("pilot-input"),{
   focus(){if(document.activeElement!==this){document.activeElement=this;this.dispatchEvent(new Event("focus"));}},
   select(){this.selectionStart=0;this.selectionEnd=this.value.length;},
 });
 let clock=0, next=0, frames=true, callback;
 const shown=[];
 Object.assign(get("pc-device"), {value:"",options:[{value:""}],append(option){this.options.push(option);}});
 Object.assign(get("pc-image"), {readyState:4,play:async()=>{},
   requestVideoFrameCallback(fn){callback=fn;return 1;},cancelVideoFrameCallback(){callback=null;}});
 const flush=()=>new Promise(setImmediate);
 Object.assign(win,{location:{search},localStorage,リモコン:{停止(){},PieCar速度:async()=>power},piecar:{
   接続進捗(fn){this.progress=fn;},音声受信(fn){this.audio=fn;},依頼結果(fn){this.report=fn;},
   autonomyAvailable:async()=>win.oauthReady===true,
   audioMode:async()=>true,preference:async()=>true,
   反復状態(fn){this.repeatState=fn;},
   async repeat(on){this.repeatState(on,false);return true;},
   async pauseRepeat(){this.repeatState(true,false,"画面操作");},
   connect:async()=>({power,renewMs:1000}),status:async()=>({connected:true,replySeq:0}),
   frame:async(n)=>frames?{id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer}:null,
   shown:async id=>{shown.push(id);},disconnect:async()=>{},
   command:async value=>{sent.push(structuredClone(value));return true;},
 }});
 const context=vm.createContext({document,window:win,Blob,URL,atob,navigator:{mediaDevices},
    TextEncoder, TextDecoder,Image:class {decode(){return Promise.resolve();}},performance:{now:()=>clock},setupRoboTitle(){},
    setTimeout(fn,ms){timers.set(++next,{fn,due:clock+ms});return next;},
    clearTimeout(id){timers.delete(id);},
 });
 for(const file of ["../../../desktop/drive-hold.js","../../../desktop/reconnect.js","../../../protocol/robo_time.js","../../../protocol/robo_vehicle_bt.js","../../../protocol/robo_logs.js","../../../desktop/log-panel.js","../../assets/piecar-sonar.js","external-camera.js","wheels.js","speaker.js","page.js"]) {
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

test("反復継続はAI自律だけ。接続前のオンは発進せず、マイクの行き先と指令待ちを示す",async()=>{
 const {get,win,flush,step,emit,sent}=remote();
 const select=async id=>{get(id).checked=true;await get(id).onchange({isTrusted:true});};
 const check=get("pilot-repeat"),input=get("pilot-input"),label=get("repeat-label");
 win.oauthReady=true;
 await flush();await step(10000);
 assert.ok(!label.hidden && !check.checked);
 await select("audio-off");
 assert.ok(label.hidden);
 await select("audio-autonomy");
 assert.ok(!label.hidden && !check.checked && !check.disabled);
 check.checked=true;
 await check.onchange({isTrusted:false});
 assert.equal(check.checked,false);
 await select("pilot-repeat");
 assert.equal(check.checked,true);
 assert.equal(get("pilot-state").textContent,"指令待ち");
 assert.equal(input.placeholder,"好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。");
 assert.equal(get("prompt-shortcut").hidden,true);
 assert.match(get("repeat-note").textContent,/音声指令を優先/);
 assert.equal(get("pilot").checked,false);
 win.piecar.repeatState(true,true);
 assert.equal(get("pilot-state").textContent,"反復中");
 assert.match(input.placeholder,/指令に切り替える/);
 emit(win,"keydown",{code:"Escape",isComposing:true});
 await flush();
 assert.equal(check.checked,true);
 assert.equal(get("pilot-state").textContent,"指令待ち");
 await step(10000);
 assert.match(get("repeat-note").textContent,/音声指令を優先/);
 assert.equal(check.checked,true);
 await select("audio-off");
 assert.ok(label.hidden && check.checked && get("repeat-note").hidden);
 await select("audio-autonomy");
 assert.ok(check.checked && !label.hidden);
 await select("connect-bt");
 assert.ok(label.hidden && check.checked);
 get("connect-bt").checked=false;
 await select("connect-wifi");
 assert.ok(!label.hidden && check.checked);
 check.checked=false;
 await check.onchange({isTrusted:true});
 assert.equal(check.checked,false);
 assert.deepEqual(sent,[]);
});

test("入力欄は3行。最初は猫、次回は受理済みの複数行だけを復元し、再起動では送信しない",async()=>{
 const html=fs.readFileSync(path.join(__dirname,"../aidiy_piecar/remote/index.html"),"utf8");
 assert.match(html,/<textarea id="pilot-input" rows="3"/);
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const {get,win,flush,step,emit}=remote(undefined,undefined,storage);
 const input=get("pilot-input"),calls=[];
 assert.equal(input.value,"好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。");
 let accept=true;
 win.piecar.ask=async text=>{calls.push(text);return accept;};
 win.oauthReady=true;
 await flush();await step(10000);
 const key=props=>{
   let handled=false;
   input.onkeydown({isTrusted:true,key:"Enter",preventDefault(){handled=true;},...props});
   return handled;
 };
 const text="猫のように見守って\n何が見えるか教えて";
 input.value=text;emit(input,"input");
 assert.equal(key({shiftKey:true}),false);
 assert.equal(key({isComposing:true}),false);
 assert.deepEqual(calls,[]);
 assert.equal(key({}),true);
 await flush();
 assert.deepEqual(calls,[text]);
 assert.equal(input.value,text);
 assert.equal(input.value.slice(input.selectionStart,input.selectionEnd),text);
 accept=false;
 input.value="送信失敗";emit(input,"input");key({});await flush();
 input.value="未送信の下書き";emit(input,"input");
 const next=remote(undefined,undefined,storage);
 next.win.piecar.ask=async value=>{calls.push(value);return true;};
 await next.flush();
 assert.equal(next.get("pilot-input").value,text);
 assert.equal(next.get("pilot").checked,false);
 assert.deepEqual(calls,[text,"送信失敗"]);
});

test("反復送信の直後と再フォーカス時は全文選択し、古い返答は新しい指令や下書きに触れない",async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const {get,win,flush,step,emit,document}=remote(undefined,undefined,storage);
 const input=get("pilot-input"),button=get("pilot-send"),requests=[];
 const selection=()=>input.value.slice(input.selectionStart,input.selectionEnd);
 win.oauthReady=true;
 win.piecar.ask=async text=>{
   const gate=Promise.withResolvers();
   requests.push({text,gate});
   win.piecar.repeatState(true,true);
   return gate.promise;
 };
 await flush();await step(10000);
 win.piecar.repeatState(true,false);
 const first=input.value;
 document.activeElement=button;
 button.onclick({isTrusted:true});
 assert.equal(document.activeElement,input);
 assert.equal(input.value,first);
 assert.equal(selection(),first);
 assert.equal(input.disabled,false);
 assert.equal(button.disabled,true);
 const enter=props=>input.onkeydown({isTrusted:true,key:"Enter",preventDefault(){},...props});
 enter({});
 assert.equal(requests.length,1);
 input.value="左向いて";emit(input,"input");
 assert.equal(button.disabled,false);
 enter({isComposing:true});
 assert.equal(requests.length,1);
 enter({});
 assert.deepEqual(requests.map(r=>r.text),[first,"左向いて"]);
 assert.equal(selection(),"左向いて");
 requests[1].gate.resolve(true);await flush();
 assert.equal(input.value,"左向いて");
 input.value="次の下書き";input.selectionStart=input.selectionEnd=2;emit(input,"input");
 requests[0].gate.resolve(true);await flush();
 assert.equal(values.get("piecar.最後のテキスト指令"),"左向いて");
 assert.equal(input.value,"次の下書き");
 assert.equal(input.selectionStart,2);
 assert.equal(input.selectionEnd,2);
 document.activeElement=get("pilot");
 input.focus();
 assert.equal(selection(),"次の下書き");
 assert.equal(requests.length,2);
});

test("AI自律で入力欄に示した猫の例文だけをTabで1回送る。切断・変換・別の反復中は送らない",async()=>{
 const {get,win,document,emit,flush,step,sent,sendFrames}=remote();
 const input=get("pilot-input"),hint=get("prompt-shortcut"),calls=[],gate=Promise.withResolvers();
 const cat="好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。";
 const key=(props={})=>{
   let handled=false;
   input.onkeydown({isTrusted:true,key:"Tab",preventDefault(){handled=true;},...props});
   return handled;
 };
 const faces={enabled:false,ready:false,automatic:false,voiceOnly:false,voice:{blocked:""}};
 const audio={mic:true,speaker:true,mode:"AI自律"};
 win.piecar.status=async()=>({connected:true,faces,replySeq:0,motion:"停止",audio,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:80,ライン:[0,0,0,0,0]}});
 win.piecar.pilot=async on=>{Object.assign(faces,{enabled:on,ready:on,automatic:on,voiceOnly:on});return true;};
 win.piecar.ask=async (...args)=>{calls.push(args);return gate.promise;};
 win.oauthReady=true;
 await flush();await step(10000);
 document.activeElement=input;
 assert.equal(key(),false);
 get("audio-autonomy").checked=true;
 await get("audio-autonomy").onchange({isTrusted:true});
 assert.equal(input.placeholder,cat);
 assert.equal(key(),false);
 await get("connect").onclick();await flush();await step(90);
 assert.equal(key(),false);
 sendFrames(false);await step(4000);
 assert.equal(get("pilot").disabled,false);
 await get("pilot").onclick({isTrusted:true});
 faces.ready=false;await step(180);
 assert.equal(input.value,cat);
 assert.equal(hint.hidden,true);
 input.value="";emit(input,"input");
 assert.equal(hint.hidden,false);
 assert.equal(input["aria-keyshortcuts"],"Tab");
 document.activeElement=get("pilot");
 assert.equal(key(),false);
 document.activeElement=input;
 for(const props of [{shiftKey:true},{altKey:true},{ctrlKey:true},{metaKey:true},{isTrusted:false},
   {isComposing:true},{keyCode:229},{defaultPrevented:true}]) assert.equal(key(props),false);
 key({repeat:true});key({key:"Enter"});
 for(const text of ["右向いて","　"]){
   input.value=text;emit(input,"input");
   assert.equal(key(),false);
   assert.equal(input.value,text);
   assert.equal(hint.hidden,true);
 }
 input.value="";emit(input,"input");
 win.piecar.repeatState(true,true);
 assert.equal(key(),false);
 assert.match(input.placeholder,/切り替える/);
 win.piecar.repeatState(true,false);
 faces.holding="保留";await step(90);
 assert.equal(key(),false);
 faces.holding="";await step(90);
 assert.deepEqual(calls,[]);
 assert.equal(key(),true);
 assert.equal(hint.hidden,true);
 key();key({repeat:true});
 assert.deepEqual(calls,[[cat,true]]);
 input.value=cat;emit(input,"input");
 gate.resolve(true);await flush();
 assert.equal(input.value,cat);
 input.value="  前は何センチ？  ";emit(input,"input");
 key({key:"Enter",isComposing:true});
 assert.equal(calls.length,1);
 assert.equal(key({key:"Enter"}),true);await flush();
 assert.equal(input.value,"  前は何センチ？  ");
 assert.deepEqual(calls,[[cat,true],["前は何センチ？",true]]);
 await get("disconnect").onclick();await flush();
 assert.equal(hint.hidden,true);
 assert.equal(input["aria-keyshortcuts"],undefined);
 assert.equal(key(),false);
 assert.equal(calls.length,2);
 assert.deepEqual(sent,[]);
});

test("再接続中は反復のチェックと待機理由を残し、以前の指令や回答を持ち越さない",async()=>{
 const {get,win,flush,step,sent}=remote();
 let connects=0;
 win.oauthReady=true;
 const audio={mic:true,speaker:true,mode:"AI自律",echo:"オフ"};
 win.piecar.status=async()=>({connected:true,replySeq:0,audio,faces:{enabled:false,ready:false,automatic:false}});
 win.piecar.connect=async recover=>{connects++;assert.equal(recover,connects>1);return {power:[25,40,80],renewMs:1200};};
 await flush();await step(10000);
 for(const id of ["audio-autonomy","pilot-repeat"]) {
   get(id).checked=true;
   await get(id).onchange({isTrusted:true});
 }
 await get("connect").onclick();await flush();
 win.piecar.repeatState(true,true);
 win.piecar.report({本文:"前の返答"});
 win.piecar.repeatState(true,false,"切断");
 const active=win.piecar.status;
 win.piecar.status=async()=>({connected:false,stopped:"制御の応答なし・停止",recoverable:true});
 await step(100);
 win.piecar.status=active;
 await step(5000);
 assert.equal(connects,2);
 assert.ok(get("pilot-repeat").checked);
 assert.equal(get("pilot-state").textContent,"指令待ち");
 assert.match(get("pilot-state").title,/切断/);
 assert.match(get("pilot-answer").textContent,/新しい指令/);
 assert.doesNotMatch(get("pilot-answer").title,/前の返答/);
 assert.equal(get("pilot").checked,false);
 assert.deepEqual(sent,[]);
});

test("反復目的を保持している再接続中は復旧待ちを示し、有効のチェック操作で再開を取り消せる",async()=>{
 const {get,win,flush,step,sent}=remote();
 win.oauthReady=true;
 const audio={mic:true,speaker:true,mode:"AI自律",echo:"オフ"};
 win.piecar.status=async()=>({connected:true,replySeq:0,audio,faces:{enabled:false,ready:false,automatic:false}});
 win.piecar.connect=async()=>({power:[25,40,80],renewMs:1200});
 await flush();await step(10000);
 get("pilot-repeat").checked=true;
 await get("pilot-repeat").onchange({isTrusted:true});
 await get("connect").onclick();await flush();
 win.piecar.repeatState(true,true);
 win.piecar.repeatState(true,false,"通信復旧待ち");
 win.piecar.status=async()=>({connected:false,stopped:"制御の応答なし・停止",recoverable:true});
 await step(100);
 assert.equal(get("pilot-state").textContent,"復旧待ち");
 assert.ok(get("pilot-repeat").checked && get("pilot").checked);
 assert.match(get("pilot-answer").textContent,/目的を保持/);
 assert.equal(get("pilot").disabled,false);
 get("pilot").onclick({isTrusted:true});
 await flush();
 assert.equal(get("pilot-state").textContent,"指令待ち");
 assert.equal(get("pilot").checked,false);
 assert.deepEqual(sent,[]);
});

test("ソナーの完了時は全方向の角度と距離を一括表示し、次の返答に残さない",async()=>{
 const {win,get,flush}=remote();
 await flush();
 const answer=get("pilot-answer"),points=Array.from({length:13},(_,i)=>({角度:i*5-30,距離:i===1?null:i+30.5}));
 win.piecar.report({本文:"現在は正面0度で約34.3センチです。",測距結果:{角度:0,距離:34.3,測定:points}});
 assert.equal((answer.textContent.match(/°/gu)||[]).length,13);
 assert.match(answer.textContent,/-30° 30.5cm　-25° 未取得/);
 assert.ok(answer.textContent.endsWith("+30° 42.5cm"));
 assert.equal(answer.title,answer.textContent);
 win.piecar.report({本文:"次の回答"});
 assert.equal(answer.title,"次の回答");
});

test("音声解析と反復の設定は二択とチェックだけ。Wi-Fi 専用の入力は接続方式の変更で送信されない",async()=>{
 const html=fs.readFileSync(path.resolve(__dirname,"../aidiy_piecar/remote/index.html"),"utf8");
 assert.deepEqual(Array.from(html.matchAll(/name="audio-mode" value="([^"]+)"/g),m=>m[1]),["オフ","AI自律"]);
 assert.doesNotMatch(html,/audio-ai|AIチャット|8095|Tools API/);
 const {get,win,flush,step,emit,sent}=remote();
 const input=get("pilot-input"),send=get("pilot-send"),answer=get("pilot-answer"),calls=[];
 await flush();
 assert.equal(input.disabled,false);
 assert.equal(send.disabled,true);
 win.oauthReady=true;
 await step(10000);
 assert.equal(get("pilot-target").textContent,"OpenAI");
 assert.equal(input.disabled,false);
 win.piecar.ask=async (...args)=>{calls.push(args);return false;};
 get("audio-autonomy").checked=true;
 await get("audio-autonomy").onchange({isTrusted:true});
 input.value="  あいさつして  ";
 emit(input,"input");
 send.onclick({isTrusted:true});
 send.onclick({isTrusted:true});
 await flush();
 assert.deepEqual(calls,[["あいさつして",true]]);
 assert.match(answer.textContent,/共有ログイン/);
 get("connect-bt").checked=true;
 get("connect-bt").onchange();
 assert.equal(input.disabled,true);
 assert.equal(get("audio-off").checked,true);
 assert.equal(get("pilot-target").textContent,"Wi-Fi Direct 専用");
 get("connect-bt").checked=false;
 get("connect-wifi").onchange();
 assert.equal(input.disabled,false);
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(input.value,"  あいさつして  ");
 assert.deepEqual(sent,[]);
});

test("音声解析オフでも直接入力は共有OAuthで送信でき、Codexの実行中も受付を継続して変更案を文字列として表示する",async()=>{
 const {get,win,flush,step,emit,sent}=remote();
 await selectAudio(get,"audio-off");
 const input=get("pilot-input"),send=get("pilot-send"),requests=[];
 await flush();
 assert.equal(input.disabled,false);
 assert.equal(send.disabled,true);
 win.oauthReady=true;
 await step(10000);
 assert.equal(input.disabled,false);
 win.piecar.ask=async (text,autonomous)=>{requests.push([text,autonomous]);return true;};
 input.value="  3つの速度の設定値調べて報告して  ";
 emit(input,"input");
 assert.equal(send.disabled,false);
 send.onclick({isTrusted:false});
 assert.deepEqual(requests,[]);
 send.onclick({isTrusted:true});
 await flush();
 assert.deepEqual(requests,[["3つの速度の設定値調べて報告して",false]]);
 assert.equal(input.value,"  3つの速度の設定値調べて報告して  ");
 win.piecar.report({本文:"処理開始",処理中:true,変更案:false});
 assert.equal(get("codex-busy").hidden,false);
 input.value="右向いて";
 emit(input,"input");
 assert.equal(send.disabled,false);
 win.piecar.report({本文:"確認",処理中:false,変更案:true});
 assert.equal(get("codex-review").hidden,false);
 assert.equal(get("pilot-answer").textContent,"確認");
 win.piecar.codexReview=async()=>({id:1,対象:"マイク",変更前:"2000",変更後:"<script>text</script>"});
 await get("codex-review").onclick({isTrusted:true});
 assert.equal(get("codex-after").textContent,"<script>text</script>");
 assert.equal(get("codex-dialog").open,true);
 assert.deepEqual(sent,[]);
 get("codex-close").onclick();
 get("connect-bt").checked=true;
 get("connect-bt").onchange();
 assert.equal(input.disabled,true);
});

test("制御接続ごとに前の回答とツールチップを消し、未送信の入力と変更案は保つ",async()=>{
 const {get,win,flush}=remote();
 const answer=get("pilot-answer"),input=get("pilot-input");
 await flush();
 input.value="入力中";
 win.piecar.report({本文:"接続前",処理中:false,変更案:false});
 await get("connect").onclick();await flush();
 assert.equal(answer.textContent,"");
 assert.equal(answer.hidden,true);
 win.piecar.report({本文:"この接続の返答",処理中:false,変更案:true});
 assert.equal(answer.title,"この接続の返答");
 await get("disconnect").onclick();await flush();
 assert.equal(answer.hidden,true);
 assert.equal(answer.title,"");
 assert.equal(answer.textContent,"");
 assert.equal(input.value,"入力中");
 assert.equal(get("codex-review").hidden,false);
});

test("--wheels-off はこの起動だけ車輪オフで開始し、接続の初回からオフを送る",async()=>{
 const {session,query}=mainSession({},["electron","remote","--wheels-off"]);
 assert.equal(query.wheels,"off");
 session.dispose();
 const {get,win,flush}=remote(undefined,undefined,undefined,"?"+new URLSearchParams(query));
 let selected;
 win.piecar.connect=async(_recover,_camera,_mic,wheels)=>{selected=wheels;return {power:[25,28,31],renewMs:500};};
 assert.equal(get("wheels-enabled").checked,false);
 await get("connect").onclick();await flush();
 assert.equal(selected,false);
 assert.equal(get("wheels-enabled").checked,false);
 const normal=mainSession();
 assert.equal(normal.query,undefined);
 normal.session.dispose();
 assert.equal(remote().get("wheels-enabled").checked,true);
});

test("車輪は通常起動で毎回オンになり、接続時に反映。オフも手動ボタンは有効で指令を送る",async()=>{
 const writes=[],saved=[],calls=[];
 const storage={getItem:()=>null,setItem:(...v)=>saved.push(v)};
 const ui=remote(undefined,undefined,storage),{get,win}=ui;
 const checkbox=get("wheels-enabled");
 assert.equal(checkbox.checked,true);
 checkbox.checked=false;
 await checkbox.onchange({isTrusted:true});
 win.piecar.connect=async(...args)=>{calls.push(args);return {power:[25,28,31],renewMs:500};};
 win.piecar.wheels=async state=>{writes.push(state);return true;};
 await get("connect").onclick();await ui.flush();await ui.step(100);
 assert.deepEqual(calls.map(args=>args.slice(0,4)),[[false,true,true,false]]);
 assert.equal(ui.forward.disabled,false);
 assert.match(get("drive-hint").textContent,/車輪オフ/);
 for(const on of [true,false]){
   checkbox.checked=on;
   await checkbox.onchange({isTrusted:true});
   assert.equal(ui.forward.disabled,false);
 }
 assert.deepEqual(writes,[true,false]);
 ui.emit(win,"keydown",{code:"ArrowUp",repeat:false});
 await ui.flush();
 assert.deepEqual(ui.sent.at(-1),forwardAt(25));
 ui.emit(win,"keyup",{code:"ArrowUp"});
 assert.equal(saved.some(([key])=>/車輪|タイヤ|wheel/.test(key)),false);
 assert.equal(remote(undefined,undefined,storage).get("wheels-enabled").checked,true);
});

test("接続前のカメラとマイクの選択を覚え、接続後にも独立して切り替える",async()=>{
 const flags=new Map(),storage={getItem:k=>flags.get(k),setItem:(k,v)=>flags.set(k,v)};
 const options={isTrusted:true};
 let {get}=remote(undefined,undefined,storage);
 for(const id of ["camera-enabled","mic-enabled"]) {
   assert.equal(get(id).checked,true);
   get(id).checked=false;
   await get(id).onchange(options);
   assert.equal(get(id).checked,false);
 }
 const ui=remote(undefined,undefined,storage), calls=[];
 get=ui.get;
 ui.win.piecar.connect=async(...args)=>{calls.push(args);return {power:[25,28,31],renewMs:500};};
 ui.win.piecar.media=async(...args)=>{calls.push(args);return true;};
 await get("connect").onclick();await ui.flush();
 assert.deepEqual(calls.map(args=>args.slice(0,4)),[[false,false,false,true]]);
 assert.equal(get("speaker").disabled,true);
 assert.equal(get("audio-echo").disabled,true);
 assert.equal(get("pilot").disabled,true);
 assert.equal(ui.shown.length,0);
 assert.equal(ui.forward.disabled,true);
 for(const id of ["mic-enabled","camera-enabled"]) {
   get(id).checked=true;
   await get(id).onchange(options);
   assert.equal(get(id).checked,true);
 }
 await ui.step(100);
 assert.ok(ui.shown.length);
 assert.deepEqual(calls.slice(1),[["マイク",true],["車載カメラ",true]]);
 const count=ui.shown.length;
 get("camera-enabled").checked=false;
 await get("camera-enabled").onchange(options);
 assert.equal(ui.forward.disabled,true);
 await ui.step(200);
 assert.equal(ui.shown.length,count);
 assert.equal(get("mic-enabled").checked,true);
 assert.equal(flags.get("piecar.マイク"),"on");
 assert.equal(flags.get("piecar.車載カメラ"),"off");
 assert.deepEqual(calls.at(-1),["車載カメラ",false]);
});

test("映像・マイク休止中も状態を監視し、同じ表示と空の音声グラフは描き直さない",async()=>{
 const {get,win,step,flush,shown,sent}=remote(undefined,undefined,{getItem:()=>"off"});
 let reads=0,writes=0,draws=0;
 const state={connected:true,replySeq:0,motion:"停止",program:"current",telemetry:{距離:23.5,ライン:[0,0,0,0,0]}};
 win.piecar.status=async()=>{reads++;return state;};
 win.piecar.getLogs=async()=>Array.from({length:512},(_,i)=>
   ({時刻:i,レベル:"INFO",機器名:"前方距離計",イベント:"測定集計"}));
 await get("connect").onclick();await flush();
 await get("log-open").onclick({isTrusted:true});
 assert.equal(get("log-rows").children.length,512);
 for(const id of ["range","lines","motion","drive-hint","program","activity","session-state","photo-status"]) {
   const el=get(id);
   let text=el.textContent;
   Object.defineProperty(el,"textContent",{get:()=>text,set:value=>{writes++;text=value;}});
 }
 const ctx=get("audio-graph").drawing;
 ctx.clearRect=()=>{draws++;ctx.rects=[];};
 reads=0;
 await step(900);
 assert.ok(reads>=10);
 assert.deepEqual([writes,draws],[0,0]);
 state.telemetry.距離=19.25;
 state.telemetry.ライン[0]=1;
 state.audio={mic:false,outputBars:Array(64).fill(200)};
 await step(90);
 assert.equal(get("range").textContent,"19.25 cm");
 assert.equal(get("lines").textContent,"10000");
 assert.equal(get("lines").classList.warn,true);
 assert.ok(ctx.rects.some(([color])=>color==="#00dbde"));
 state.audio=null;
 await step(90);
 const cleared=draws;
 assert.equal(ctx.rects.length,64);
 await step(180);
 assert.equal(draws,cleared);
 assert.deepEqual(shown,[]);
 assert.deepEqual(sent,[]);
 state.connected=false;
 await step(90);
 assert.equal(get("motion").textContent,"未接続");
 assert.equal(get("log-reload").disabled,true);
 assert.equal(get("log-save").disabled,false);
});

test("試聴は最新のスピーカーが Q5+ のときだけ表示し、ログ取得では音量を変えない",async()=>{
 const {get,win,flush,sent}=remote();
 const button=get("speaker-test"),click=()=>button.onclick({isTrusted:true});
 const usb={時刻:1,レベル:"INFO",機器名:"スピーカー",イベント:"USB機器確認",USB識別子:"1233:1719"};
 let rows=[{...usb,機器名:"マイク"}],calls=0,finish;
 win.piecar.getLogs=async()=>rows;
 win.piecar.testSpeaker=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 await get("connect").onclick();await flush();
 await get("log-open").onclick({isTrusted:true});
 assert.equal(button.hidden,true);
 rows=[usb,{...usb,時刻:2,USB識別子:"1233:1720"}];
 await get("log-reload").onclick();
 assert.equal(button.hidden,true);
 rows=[usb];
 await get("log-reload").onclick();
 assert.equal(button.hidden,false);
 await button.onclick({isTrusted:false});
 assert.equal(calls,0);
 const playback=click();
 await click();
 assert.equal(calls,1);
 assert.equal(get("log-reload").disabled,true);
 finish(true);await playback;
 assert.match(get("log-info").textContent,/再生処理が完了/);
 assert.equal(get("log-reload").disabled,false);
 assert.deepEqual(sent,[]);
 get("log-close").onclick();
 assert.equal(button.hidden,true);
 await get("disconnect").onclick();
});

test("共通ログ画面で再取得した分だけを保存し、表示中は操縦を受け付けない",async()=>{
 const {get,win,flush,emit,sent}=remote();
 let calls=0, saved;
 win.piecar.getLogs=async()=>[{時刻:++calls,レベル:"WARNING",機器名:"車体",イベント:"未取得"}];
 win.piecar.saveLogs=async rows=>{saved=rows;return "saved";};
 assert.equal(get("log-open").disabled,true);
 await get("connect").onclick(); await flush();
 await get("log-open").onclick({isTrusted:true});
 assert.equal(get("log-panel").open,true);
 assert.match(get("log-info").textContent,/警告以上 1 件/);
 emit(win,"keydown",{code:"ArrowUp"});
 assert.deepEqual(sent,[]);
 await get("log-reload").onclick();
 await get("log-save").onclick({isTrusted:true});
 assert.equal(saved.length,1);
 assert.equal(saved[0].時刻,2);
 get("log-close").onclick();
 assert.equal(get("log-rows").children.length,0);
 await get("disconnect").onclick();
 assert.equal(get("log-open").disabled,true);
});

test("機器の更新中は停止し、選択した一件の版・再検査・距離応答だけを表示する",async()=>{
 const {get,win,forward,sent,step,flush,emit}=remote();
 const device=get("module-device"), queries=[], updates=[];
 device.replaceChildren=(...items)=>{device.options=items;};
 const status={connected:true,replySeq:1,moduleDevices:["操縦部","前方距離計"],distances:[null,1.8,18.5,2]};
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
 device.value="操縦部";
 await device.onchange();
 await get("module-send").onclick({isTrusted:true});
 assert.deepEqual(updates,["操縦部"]);
 assert.match(get("module-version").textContent,/照合済み.*機器版 2.*bbbbbbbb/);
 record={state:"rollback",version:1,sha:"c".repeat(64),update:null};
 await step(1510);
 assert.match(get("module-version").textContent,/復旧済み.*機器版 1.*cccccccc/);
 assert.equal(get("module-version").classList.warn,true);
 get("module-close").onclick();
 await step(1560);
 assert.deepEqual(queries,["前方距離計","操縦部","操縦部"]);
 assert.equal(forward.disabled,false);
 assert.deepEqual(sent,[{命令:"全体停止"}]);
});

test("カタログ除去は二段階で確認し、停止・版の変更・キャンセルで取り消す",async()=>{
 const {get,win,step,flush,forward,sent}=remote();
 const click=id=>get(id).onclick({isTrusted:true});
 const remove=get("module-remove"), calls=[];
 let record={state:"idle",version:0,highestVersion:0,sha:"a".repeat(64),update:null};
 win.piecar.status=async()=>({connected:true,replySeq:1,moduleDevices:["前方距離計"]});
 win.piecar.moduleStatus=async()=>record;
 win.piecar.removeModule=async(name,expected)=>{
   calls.push([name,structuredClone(expected)]);
   return record={state:"removed",version:0,highestVersion:3,sha:"a".repeat(64),update:null};
 };
 await get("connect").onclick();
 await flush();
 await click("modules");
 await step(50);
 assert.equal(remove.disabled,true);
 record={state:"updated",version:3,highestVersion:3,sha:"b".repeat(64),update:null};
 await step(1500);
 assert.equal(remove.disabled,false);
 await remove.onclick({isTrusted:false});
 assert.equal(remove.textContent,"カタログから除去");
 await click("module-remove");
 await click("module-remove");
 assert.equal(remove.textContent,"除去を確定");
 await click("module-send");
 assert.equal(remove.textContent,"カタログから除去");
 await click("module-remove");
 await click("module-stop");
 assert.equal(remove.textContent,"カタログから除去");
 await click("module-remove");
 record={...record,state:"rollback",version:2,sha:"c".repeat(64)};
 await step(1520);
 assert.equal(remove.textContent,"カタログから除去");
 assert.deepEqual(calls,[]);
 await click("module-remove");
 await step(700);
 await click("module-remove");
 assert.deepEqual(calls,[["前方距離計",{version:2,highestVersion:3,sha:"c".repeat(64)}]]);
 assert.equal(remove.disabled,true);
 assert.match(get("module-version").textContent,/除去済み.*車体アプリ/);
 assert.equal(forward.disabled,true);
 assert.ok(sent.every(c=>c.命令==="全体停止"));
});

test("検索中も段階を表示し、中止後の遅い検出や応答では接続も操縦もしない",async()=>{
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

test("通信断は同じ Wi-Fi Direct 機体へだけ復帰し、前の操縦と継続は再送しない",async()=>{
 const {get,win,emit,step,forward,sent,flush}=remote();
 let online=true;
 const connects=[];
 win.piecar.connect=async recover=>{connects.push(recover);online=true;return {power:[25,28,31],renewMs:1000};};
 win.piecar.status=async()=>({connected:online,recoverable:!online,replySeq:0});
 await get("connect").onclick();await flush();
 emit(forward,"pointerdown",{button:0,pointerId:3});await flush();
 online=false;
 await step(100);
 assert.equal(forward.disabled,true);
 assert.match(get("status").textContent,/4秒後に再接続/);
 assert.equal(get("disconnect").textContent,"中止");
 await step(6100);
 assert.deepEqual(connects,[false,true]);
 assert.deepEqual(sent,[forwardAt(25)]);
 assert.equal(forward.disabled,false);
 online=false;
 await step(100);
 assert.match(get("status").textContent,/8秒後に再接続/);
 await get("disconnect").onclick();
 await step(9000);
 assert.equal(connects.length,2);
});

test("ログを開いたまま同じ車体に復帰したら、前の記録を残して明示的な再取得を受け付ける",async()=>{
 const {get,win,step,flush,sent}=remote();
 let online=true,reads=0,saved;
 win.piecar.connect=async()=>{online=true;return {power:[25,40,80],renewMs:1000};};
 win.piecar.status=async()=>({connected:online,recoverable:!online,replySeq:0});
 win.piecar.getLogs=async()=>[{時刻:++reads,レベル:"INFO",機器名:"スピーカー",イベント:"USB機器確認",USB識別子:"1233:1719"}];
 win.piecar.saveLogs=async rows=>{saved=rows;return "saved";};
 await get("connect").onclick();await flush();
 await get("log-open").onclick({isTrusted:true});
 assert.equal(get("speaker-test").hidden,false);
 online=false;
 await step(100);
 assert.equal(get("log-reload").disabled,true);
 assert.equal(get("speaker-test").hidden,true);
 await step(4100);
 assert.equal(get("log-reload").disabled,false);
 assert.match(get("log-info").textContent,/再接続.*前の接続/);
 assert.equal(get("speaker-test").hidden,true);
 assert.equal(reads,1);
 await get("log-save").onclick({isTrusted:true});
 assert.equal(saved[0].時刻,1);
 await get("log-reload").onclick();
 assert.equal(reads,2);
 assert.equal(get("speaker-test").hidden,false);
 assert.doesNotMatch(get("log-info").textContent,/前の接続/);
 assert.deepEqual(sent,[]);
});

test("IP 取得後に応答がなくても 4・8・16 秒で復帰を試し、上限・手動中止・成功で打ち切る",async()=>{
 for(const scenario of ["limit","success","cancel"]){
   const {get,win,step,flush,emit,sent}=remote();
   const attempts=[];
   win.piecar.connect=async retry=>{
     attempts.push(retry);
     if(scenario==="success" && attempts.length===3)return {power:[30,60,90],renewMs:1000};
     return {recoverable:true,stopped:"IP取得後に車体の応答がありません"};
   };
   await get("connect").onclick();await flush();
   assert.match(get("status").textContent,/4秒後に再接続/);
   await step(4001);
   assert.match(get("status").textContent,/8秒後に再接続/);
   if(scenario==="cancel") emit(win,"keydown",{code:"Escape"});
   await step(8001);
   if(scenario==="limit")assert.match(get("status").textContent,/16秒後に再接続/);
   await step(16500);
   if(scenario==="limit")assert.match(get("status").textContent,/終了しました/);
   if(scenario==="success")assert.equal(get("disconnect").textContent,"切断");
   assert.deepEqual(attempts,scenario==="limit" ? [false,true,true,true] : scenario==="success" ? [false,true,true] : [false,true]);
   assert.deepEqual(sent,[]);
 }
});

test("反復復旧の同一車体待ちだけは3回後も45秒ずつ待つ。停止操作と認証失敗では終了",async()=>{
 for(const reason of ["Escape","解除","認証失敗"]) {
   const {get,win,flush,step,emit,sent}=remote();
   win.oauthReady=true;
   let retries=0;
   win.piecar.connect=async recover=>{
     if(!recover) return {power:[20,30,60],renewMs:1200};
     if(++retries===5) throw Error("認証失敗");
     return {recoverable:true,waitingForRepeat:true,stopped:"車体を検索中"};
   };
   await flush();await step(10000);
   get("pilot-repeat").checked=true;
   await get("pilot-repeat").onchange({isTrusted:true});
   await get("connect").onclick();await flush();
   win.piecar.repeatState(true,true);
   win.piecar.repeatState(true,false,"通信復旧待ち");
   win.piecar.status=async()=>({connected:false,recoverable:true,stopped:"車体を検索中"});
   await step(100);
   for(const seconds of [4,8,16,45]){
     assert.match(get("status").textContent,new RegExp(seconds+"秒後に再接続"));
     await step(seconds*1000);
   }
   assert.equal(retries,4);
   assert.match(get("status").textContent,/45秒後に再接続（反復の復旧待ち）/);
   if(reason==="Escape") emit(win,"keydown",{code:"Escape"});
   if(reason==="解除") get("pilot").onclick({isTrusted:true});
   await flush();await step(100000);
   assert.equal(retries,reason==="認証失敗" ? 5 : 4);
   assert.notEqual(get("pilot-state").textContent,"復旧待ち");
   assert.equal(get("connect").disabled,false);
   assert.deepEqual(sent,[]);
 }
});

test("自動復旧の時間切れを次の手動接続に持ち越さず、同じ操作の回数上限は保つ",async()=>{
 for(const limit of [3,1,2]) {
   const {get,win,step,flush,sent}=remote();
   const attempts=[];
   win.piecar.connect=async recover=>{
     attempts.push(recover);
     if(attempts.length===limit+1) throw Error("車体検出から180秒が経過しました");
     return {recoverable:true,remainingMs:117600,stopped:"参加失敗"};
   };
   await get("connect").onclick();await flush();
   for(const ms of [4000,8000,16000].slice(0,limit)) await step(ms+1);
   assert.match(get("status").textContent,/180秒/);
   assert.equal(get("connect").disabled,false);
   await get("connect").onclick();await flush();
   for(const seconds of [4,8,16]) {
     assert.ok(get("status").textContent.includes(seconds+"秒後に再接続"),get("status").textContent);
     await step(seconds*1000+1);
   }
   assert.match(get("status").textContent,/終了しました/);
   assert.deepEqual(attempts,[false,...Array(limit).fill(true),false,true,true,true]);
   assert.deepEqual(sent,[]);
 }
});

test("反復中の更新再照合で45秒待てないとき、元の期限に収まる16秒の再試行だけを許す",async()=>{
 for(const [remainingMs,seconds] of [[48000,45],[27000,16],[18000,0]]) {
   const {get,win,flush,step,sent}=remote();
   win.oauthReady=true;
   let retries=0;
   win.piecar.connect=async recover=>{
     if(!recover) return {power:[20,30,60],renewMs:1200};
     if(++retries===5) throw Error("更新照合失敗");
     return {recoverable:true,waitingForRepeat:true,received:retries===1,stopped:"参加失敗",
       remainingMs:retries===4 ? remainingMs : 98000};
   };
   await flush();await step(10000);
   get("pilot-repeat").checked=true;
   await get("pilot-repeat").onchange({isTrusted:true});
   await get("connect").onclick();await flush();
   win.piecar.repeatState(true,true);
   win.piecar.repeatState(true,false,"通信復旧待ち");
   win.piecar.status=async()=>({connected:false,recoverable:true,stopped:"切断"});
   await step(100);
   for(const secs of [4,4,8,16]) await step(secs*1000);
   assert.equal(retries,4);
   if(seconds) assert.match(get("status").textContent,new RegExp(seconds+"秒後に再接続"));
   else assert.match(get("status").textContent,/終了しました/);
   await step(60000);
   assert.equal(retries,seconds ? 5 : 4);
   assert.deepEqual(sent,[]);
 }
});

test("接続の残り時間に待機と無線安定確認が収まらなければ画面は復旧を予約しない",async()=>{
 for(const remainingMs of [0,3999,4000,4659,5999,6000]){
   const {get,win,step,flush,sent}=remote();
   let attempts=0;
   win.piecar.connect=async()=>{
     attempts++;
     return {recoverable:true,remainingMs,stopped:"参加失敗"};
   };
   await get("connect").onclick();await flush();
   await step(4100);
   assert.equal(attempts,1);
   assert.match(get("status").textContent,/終了しました/);
   assert.deepEqual(sent,[]);
 }
});

test("残り16.648秒で16秒待機を予約せず、最後の参加失敗を表示する",async()=>{
 const {get,win,step,flush}=remote();
 let attempts=0;
 win.piecar.connect=async()=>({recoverable:true,remainingMs:++attempts<3 ? 90000 : 16648,stopped:"参加失敗"});
 await get("connect").onclick();await flush();
 for(const ms of [4001,8001,16001]) await step(ms);
 assert.equal(attempts,3);
 assert.match(get("status").textContent,/参加失敗.*終了しました/);
});

test("画面から同じ車体の復旧を呼び直しても検出から180秒で終了する",async()=>{
 let ms=0, searches=0;
 const peer="B".repeat(64);
 const {connect,session}=recoveryFixture(peer,{
   clock:()=>ms,
   link:async(_name,_addr,_signal,_progress,{identify})=>{
     searches++;identify(peer,true);
     return {child:{once(){},exitCode:null,signalCode:null},close(){}};
   },
   open:async()=>{ms+=75000;throw Object.assign(Error("timeout"),{code:"ETIMEDOUT"});},
   pause:async wait=>{ms+=wait;}
 });
 try {
   const result=await connect(false);
   assert.equal(result.remainingMs,24000);
   ms+=4000;
   await assert.rejects(connect(true),/180秒/);
   await assert.rejects(connect(true),/登録/);
   assert.equal(searches,3);
 } finally {session.dispose();}
});

test("3回目の復旧で更新を受領した場合、更新後の再認証だけに独立した上限がある",async()=>{
 const {get,win,step,flush,sent}=remote();
 let attempts=0;
 win.piecar.connect=async()=>({recoverable:true,stopped:"参加失敗",received:++attempts===4});
 await get("connect").onclick();await flush();
 for(const seconds of [4,8,16,4,8,16]){
   assert.ok(get("status").textContent.includes(seconds+"秒後に再接続"));
   await step(seconds*1000+1);
 }
 assert.equal(attempts,7);
 assert.match(get("status").textContent,/終了しました/);
 assert.deepEqual(sent,[]);
});

test("Wi-Fi Direct の強制停止・非表示・再接続待ちの Escape では復帰しない",async()=>{
 for(const reason of ["locked","hidden","Escape"]) {
   const {get,win,document,emit,step,flush}=remote();
   await get("connect").onclick();await flush();
   let retry=0;
   win.piecar.connect=async()=>{retry++;};
   if(reason==="locked") emit(win,"keydown",{code:"Escape",shiftKey:true});
   if(reason==="hidden") document.hidden=true;
   win.piecar.status=async()=>({connected:false,recoverable:true});
   await step(50);
   if(reason==="Escape") emit(win,"keydown",{code:"Escape"});
   await step(30000);
   assert.equal(retry,0,reason);
 }
});

test("模擬モードと通信が途切れた段階を表示し、切断後は操縦できない",async()=>{
 const {get,win,step,forward,flush,sent}=remote();
 win.piecar.connect=async()=>({mode:"mock",power:[25,28,31],renewMs:1000});
 await get("connect").onclick();await flush();
 assert.match(get("session-state").textContent,/模擬.*操縦なし/);
 assert.match(get("drive-hint").textContent,/実センサー未使用/);
 win.piecar.status=async()=>({connected:false,stopped:"映像の応答なし・停止"});
 await step(150);
 assert.equal(get("status").textContent,"映像の応答なし・停止");
 assert.equal(forward.disabled,true);
 assert.deepEqual(sent,[]);
});

test("映像遅延でも長押しを維持し、PCに速度上限を表示して離した時だけ止める", async()=>{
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
 assert.deepEqual(sent.at(-1),renew);
 assert.match(get("photo-status").textContent,/微速15％/);
 assert.equal(forward.disabled,false);
 sendFrames(true);await step(1100);
 emit(win,"keydown",{code:"ArrowUp",repeat:true});await flush();
 assert.deepEqual(sent.slice(-3),[forwardAt(25),renew,renew]);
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

test("接続前に選んだ速度は失敗時に残り、Wi-Fi接続後に手動で押すまで操縦しない",async()=>{
 const {get,win,flush,emit,sent}=remote(undefined,[25,40,80]);
 await flush();
 const connect=win.piecar.connect;
 assert.equal(get("speed2").disabled,false);
 get("speed2").onclick();
 win.piecar.connect=async()=>{throw Error("登録失敗");};
 await get("connect").onclick();
 assert.equal(get("speed2")["aria-pressed"],"true");
 win.piecar.connect=connect;
 await get("connect").onclick();await flush();
 assert.equal(get("speed2")["aria-pressed"],"true");
 assert.deepEqual(sent,[]);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent,[forwardAt(40)]);
 emit(win,"keyup",{code:"ArrowUp"});await flush();
 await get("disconnect").onclick();
 assert.equal(get("speed1")["aria-pressed"],"true");
});

test("Wi-Fi で前回の高速・微速を引き継がず、次の接続は低速に戻る",async()=>{
 const {get,flush}=remote(undefined,[25,40,80]);
 for(const stage of [3,0,2]) {
   await get("connect").onclick();await flush();
   assert.equal(get("speed1")["aria-pressed"],"true");
   get("speed"+stage).onclick();
   assert.equal(get("speed"+stage)["aria-pressed"],"true");
   await get("disconnect").onclick();await flush();
 }
});

test("Wi-Fi の微速は全方向、低速以上は前進のみ選択速度、他は低速で送る",async()=>{
 const {get,win,emit,forward,sent,flush,step}=remote(undefined,[32,65,95]);
 await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
 assert.deepEqual([0,1,2,3].map(n=>get("speed"+n).dataset.percent),["15%","32%","65%","95%"]);
 await get("connect").onclick();await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
 const check=async(code,left,right)=>{
   emit(win,"keydown",{code});await flush();
   assert.deepEqual(sent.at(-1),{命令:"操縦",左輪推力:left,右輪推力:right,操縦秒数:1.95},code);
   emit(win,"keyup",{code});await flush();
   assert.deepEqual(sent.at(-1),release);
 };
 for(const [speed,value] of [[0,.15],[1,.32],[2,.65],[3,.95]]){
   get("speed"+speed).onclick();
   assert.equal(get("speed"+speed).dataset.percent,value*100+"%");
   const side=speed===0 ? .15 : .32;
   await check("ArrowUp",value,value);
   await check("KeyS",-side,-side);
   await check("ArrowLeft",0,side);
   await check("ArrowRight",side,0);
   await check("KeyQ",-side,side);
   await check("KeyE",side,-side);
   assert.equal(get("speed"+speed)["aria-pressed"],"true");
   emit(forward,"pointerdown",{button:0,pointerId:speed});await flush();
   assert.deepEqual(sent.at(-1),forwardAt(value*100));
   emit(win,"pointerup",{pointerId:speed});await flush();
 }
 win.piecar.status=async()=>({connected:true,replySeq:1,telemetry:{角度:0,角度変更中:false,近接:false,
   方向:"停止",距離:18,ライン:[0,1,0,0,0]}});
 await step(100);
 await check("KeyW",.15,.15);
 await check("KeyD",.15,0);
});

test("Wi-Fi の旋回中は角度と距離を区別し、実測があれば未取得や微速と表示しない",async()=>{
 const {get,win,emit,sent,flush,step}=remote(undefined,[25,40,80]);
 const telemetry={角度:0,角度変更中:false,近接:false,操縦連動:false,方向:"停止",距離:55,ライン:[0,0,0,0,0]};
 win.piecar.status=async()=>({connected:true,replySeq:1,motion:telemetry.方向,telemetry});
 await get("connect").onclick();await flush();
 assert.deepEqual([0,1,2,3].map(n=>get("speed"+n).dataset.percent),["15%","25%","40%","80%"]);
 emit(win,"keydown",{code:"ArrowLeft"});await flush();
 assert.deepEqual(sent,[{命令:"操縦",左輪推力:0,右輪推力:.25,操縦秒数:1.95}]);
 Object.assign(telemetry,{方向:"左折",角度:null,角度変更中:true,操縦連動:true,距離:48.25});
 await step(100);
 assert.equal(get("sonar-angle").textContent,"移動中");
 assert.equal(get("range").textContent,"48.25 cm");
 assert.doesNotMatch(get("drive-hint").textContent,/微速/);
 telemetry.距離=17;
 await step(100);
 assert.match(get("drive-hint").textContent,/微速・指令上限 15％/);
 Object.assign(telemetry,{角度:-30,角度変更中:false,距離:65});
 await step(100);
 assert.equal(get("range").textContent,"65.00 cm");
 assert.match(get("drive-hint").textContent,/微速/);
 emit(win,"keyup",{code:"ArrowLeft"});await flush();
 assert.deepEqual(sent.at(-1),release);
});

test("操縦中の20 cm・黒線・2 cmでは減速表示し、キーを離して停止する",async()=>{
 const {get,win,emit,sent,flush,step}=remote(undefined,[30,60,90]);
 const telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:35,ライン:[0,0,0,0,0]};
 win.piecar.status=async()=>({connected:true,replySeq:0,motion:telemetry.方向,telemetry});
 await get("connect").onclick();await flush();
 get("speed3").onclick();
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent,[forwardAt(90)]);
 telemetry.方向="前進";
 telemetry.距離=20;
 await step(100);
 assert.equal(get("drive-hint").textContent,"微速・指令上限 15％");
 telemetry.距離=40;
 telemetry.ライン[0]=1;
 await step(100);
 telemetry.ライン[0]=0;
 await step(100);
 assert.deepEqual(sent,[forwardAt(90)]);
 assert.equal(get("drive-hint").textContent,"微速・指令上限 15％");
 telemetry.距離=2;
 await step(100);
 assert.deepEqual(sent,[forwardAt(90)]);
 assert.equal(get("drive-hint").textContent,"微速・指令上限 15％");
 emit(win,"keyup",{code:"ArrowUp"});await flush();
 assert.deepEqual(sent,[forwardAt(90),release]);
 telemetry.距離=45;telemetry.方向="停止";
 await step(1500);
 assert.deepEqual(sent,[forwardAt(90),release]);
});

test("ボタンを離すと操縦部を停止し、Esc で全体停止、Shift + Esc で再始動を禁止する",async()=>{
 const {get,win,emit,step,forward,sent,flush}=remote();
 await get("connect").onclick();await flush();
 const press=code=>emit(win,"keydown",{code});
 press("ArrowUp");
 press("Space");
 assert.deepEqual(sent,[forwardAt(25),release]);
 press("ArrowDown");
 press("Escape");
 assert.deepEqual(sent.slice(-2),[{命令:"操縦",左輪推力:-25/100,右輪推力:-25/100,操縦秒数:1.95},{命令:"全体停止"}]);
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

test("車体アプリ試用や保護停止では発進しない。欠測なら微速で操縦し、車体応答を失えば停止",async()=>{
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
 assert.equal(get("drive-hint").textContent,"微速・指令上限 15％");
 assert.deepEqual(sent,[forwardAt(15)]);
 Object.assign(state,{motion:"停止",telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[1,1,1,1,1]},blocked:"車体アプリの停止条件"});
 await step(100);
 assert.equal(get("range").textContent,"未取得");
 assert.equal(get("lines").classList.warn,true);
 assert.match(get("drive-hint").textContent,/車体アプリの停止条件/);
 assert.deepEqual(sent,[forwardAt(15),release]);
 state.telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[null,null,null,null,null]};state.blocked="";
 await step(2400);
 assert.equal(get("lines").classList.warn,true);
 assert.equal(forward.disabled,false);
 assert.match(get("drive-hint").textContent,/微速/);
 emit(win,"keydown",{code:"ArrowUp"});
 await step(60);
 assert.deepEqual(sent,[forwardAt(15),release,forwardAt(15)]);
 for(const value of [null,1,0]) {
   Object.assign(state.telemetry,{距離:80,ライン:[0,0,value,0,0]});
   await step(100);
   assert.equal(forward.disabled,false);
   assert.match(get("drive-hint").textContent,/微速/);
   assert.deepEqual(sent,[forwardAt(15),release,forwardAt(15)]);
 }
 state.telemetry=null;
 await step(100);
 assert.equal(forward.disabled,true);
 assert.deepEqual(sent,[forwardAt(15),release,forwardAt(15),release]);
 await get("disconnect").onclick();
 assert.equal(get("motion").textContent,"未接続");
 assert.doesNotMatch(get("onboard-source").textContent,/Mbps/);
});

test("通常の映像と通信があっても、操縦オンの期限が切れたら更新を打ち切る",async()=>{
 const {get,win,emit,step,sent,flush}=remote();
 await get("connect").onclick();await flush();
 emit(win,"keydown",{code:"ArrowLeft"});await flush();
 win.piecar.status=async()=>({connected:true,replySeq:0,motion:"停止",blocked:"操縦期限切れ"});
 await step(1300);
 assert.match(get("drive-hint").textContent,/期限切れ/);
 assert.deepEqual(sent,[{命令:"操縦",左輪推力:0,右輪推力:25/100,操縦秒数:1.95},release]);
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

test("外部映像を選択中でも車載映像の遅延だけなら最後の画像と長押しを保つ",async()=>{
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
  assert.deepEqual(sent.at(-1),renew);
  assert.equal(get("camera-panel").hidden,false);
  assert.equal(forward.disabled,false);
  emit(win,"pointerup",{pointerId:8});await flush();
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

test("車体リセット時に画面で低速に戻したときは掲示板へも速度を送る",async()=>{
 const {get,win,flush}=remote();
 const changes=[];
 win.piecar.status=async()=>({connected:true,initAvailable:true,replySeq:0});
 win.piecar.preference=async(k,v)=>{changes.push([k,v]);return true;};
 win.piecar.initialize=async()=>[{device:"操縦部",result:"OK"}];
 await get("connect").onclick();await flush();
 get("speed3").onclick();
 await get("initialize").onclick({isTrusted:true});await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
 assert.deepEqual(changes,[["前進速度",3],["前進速度",1]]);
});

test("車体リセットは対応車体の実クリックだけで呼び出し、古い映像を隠す",async()=>{
 const {get,win,flush,sendFrames}=remote();
 let calls=0, finish;
 win.piecar.status=async()=>({connected:true,initAvailable:true,replySeq:0});
 win.piecar.initialize=()=>{calls++;return new Promise(resolve=>{finish=resolve;});};
 await get("connect").onclick();await flush();
 assert.equal(get("initialize").hidden,false);
 get("speed3").onclick();
 await get("initialize").onclick({isTrusted:false});
 assert.equal(calls,0);
 sendFrames(false);
 const reset=get("initialize").onclick({isTrusted:true});
 assert.equal(get("initialize").disabled,true);
 assert.equal(get("photo-image").hidden,true);
 await get("initialize").onclick({isTrusted:true});
 assert.equal(calls,1);
 win.piecar.status=async()=>({connected:true,initAvailable:true,locked:true,replySeq:0});
 finish([{device:"操縦部",result:"OK"},{device:"液晶",result:"NG"}]);await reset;await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
 assert.match(get("drive-hint").textContent,/操縦停止中/);
 assert.match(get("drive-hint").textContent,/操縦部 OK \/ 液晶 NG/);
});

test("BT 選択中は Wi-Fi と SD を止め、選択中止・切断後に両方へ復帰する",async()=>{
 const {get,win,context,document,forward,emit,flush,sent}=remote();
 let release,btCount=0,wifiCount=0,ended=0;
 let opened=0;
 win.リモコン.Bluetooth設定=()=>opened++;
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
 assert.equal(get("bt-settings").hidden,false);
 get("bt-settings").onclick({isTrusted:false});
 assert.equal(opened,0);
 get("bt-settings").onclick({isTrusted:true});
 assert.equal(opened,1);
 assert.equal(get("audio-echo").disabled,false);
 get("audio-echo").checked=false;
 await get("audio-echo").onchange({isTrusted:true});
 assert.equal(get("audio-echo").checked,false);
 assert.equal(get("pilot").disabled,true);
 assert.equal(get("speaker").disabled,true);
 assert.equal(get("bt-color").disabled,false);
 assert.equal(get("speed2").disabled,false);
 get("speed2").onclick();
 const pending=get("connect").onclick();
 assert.equal(get("speed2")["aria-pressed"],"true");
 assert.equal(get("speed2").disabled,true);
 assert.equal(get("audio-echo").disabled,true);
 assert.equal(btCount,1);
 assert.equal(get("bt-settings").hidden,true);
 get("bt-settings").onclick({isTrusted:true});
 assert.equal(opened,1);
 assert.equal(get("connect").disabled,true);
 assert.equal(get("transfer").disabled,true);
 assert.equal(forward.disabled,true);
 await get("connect").onclick();
 assert.equal(wifiCount,0);
 release();
 await pending;
 assert.equal(ended,1);
 assert.equal(get("speed2")["aria-pressed"],"true");
 assert.equal(get("speed2").disabled,false);
 assert.equal(get("audio-echo").checked,false);
 assert.equal(get("connect").disabled,false);
 assert.equal(get("connect-bt").disabled,false);
 assert.equal(get("bt-settings").hidden,false);
 get("connect-bt").checked=false;
 get("connect-wifi").onchange();
 assert.equal(get("bt-settings").hidden,true);
 await get("connect").onclick();
 await flush();
 assert.equal(wifiCount,1);
 assert.equal(get("connect-bt").disabled,true);
 await get("connect").onclick();
 assert.equal(btCount,1);
 // 機体選択を取り消しただけなので、事前に選んだ中速を使う。
 assert.equal(get("speed2")["aria-pressed"],"true");
 assert.deepEqual(sent,[]);
 emit(win,"keydown",{code:"KeyW"});
 emit(win,"keyup",{code:"KeyW"});
 await flush();
 assert.deepEqual(sent,[forwardAt(28),{命令:"停止"}]);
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
