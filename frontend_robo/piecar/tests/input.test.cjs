const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("機器の版取得と個別更新は IPC の第1引数の機器名を渡し、非アクティブ時の更新は拒否する",async()=>{
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const handlers=new Map(), seen=[], sender={}, records=[];
 let features,focused=true,closingTiming;
 const transport={
  status:()=>({mode:"drive-v4"}),
  syncTiming:()=>({同期経過ms:10,応答経過ms:23}),
  moduleStatus:device=>seen.push(["版取得",device]),
  updateModule:device=>seen.push(["更新",device]),
  removeModule:(device,expected)=>seen.push(["除去",device,expected]),
  close(){},
 };
 const dependencies={
  "../../../desktop/main.cjs":{startDesktop:opts=>{features=opts.features;}},
  "./connection-log.cjs":{createConnectionLog:()=>({start:()=>({step(){},failure(){},reset(){},bluetooth(){},
    end(_reason,timing){closingTiming=timing;}})})},
  "./profile.cjs":{ensureProfile:async()=>{},config:async()=>({})},
  "./program.cjs":{latest:async()=>null},
  "../../../desktop/piecar-speed.cjs":{readMotorPower:async()=>[30,60,90]},
  "./transport.cjs":{connectRegistered:async()=>transport,btDiagnostic:require("../aidiy_piecar/remote/transport.cjs").btDiagnostic},
 };
 const local=require("node:module").createRequire(path.join(root,"main.cjs"));
 vm.runInNewContext(fs.readFileSync(path.join(root,"main.cjs"),"utf8"),{
  __dirname:root,AbortController,require:name=>dependencies[name]??local(name),console:{log:line=>records.push(JSON.parse(line))},
 });
 const session=features({win:{on(){},isFocused:()=>focused},sdBusy:()=>false,
  trusted:event=>event===sender,ipcMain:{handle:handlers.set.bind(handlers),on:handlers.set.bind(handlers)}});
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
 focused=false;
 assert.equal(await remove(sender,"液晶",expected),null);
 assert.equal(await update(sender,"走行部"),null);
 session.dispose();
 assert.deepEqual(closingTiming,{同期経過ms:10,応答経過ms:23});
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

test("Wi-Fi の画像認識は同じフレームだけに枠を出し、障害と映像失効で自動操縦を禁止",async()=>{
 const {get,win,step,sent,flush}=remote();
 const state={connected:true,faces:{enabled:false,ready:false,automatic:false,label:""},
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:98,ライン:[0,0,0,0,0]},motion:"停止",replySeq:0};
 const calls=[];
 let box={x:.25,y:.25,w:.5,h:.5},live=true;
 win.piecar.status=async()=>state;
 win.piecar.frame=async n=>live?{id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer,box,point:-1}:null;
 win.piecar.track=async enabled=>{calls.push(["track",enabled]);Object.assign(state.faces,{enabled,ready:enabled});return true;};
 win.piecar.pilot=async enabled=>{calls.push(["pilot",enabled]);state.faces.automatic=enabled;return true;};
 await get("connect").onclick();await flush();await step(90);
 assert.equal(get("track").disabled,false);
 assert.equal(get("pilot").disabled,false);
 await get("track").onclick({isTrusted:false});
 assert.deepEqual(calls,[]);
 await get("track").onclick({isTrusted:true});await step(90);
 const frame=get("tracking-box");
 assert.equal(get("track")["aria-pressed"],"true");
 assert.equal(get("tracking-overlay").hidden,false);
 assert.deepEqual([frame.hidden,frame.x,frame.y,frame.width,frame.height],[undefined,"160","100","320","200"]);
 assert.doesNotMatch(get("tracking-state").textContent,/左を指差し/);
 assert.equal(get("pilot").disabled,false);
 state.faces.blocked="正面の距離が25 cm未満";box=null;await step(90);
 assert.equal(frame.hidden,"");
 assert.equal(get("pilot").disabled,true);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[["track",true]]);
 state.faces.blocked="";box={x:0,y:0,w:.2,h:.2};await step(90);
 assert.equal(frame.hidden,undefined);
 live=false;await step(1200);
 assert.equal(frame.hidden,"");
 assert.equal(get("tracking-overlay").hidden,true);
 assert.equal(get("pilot").disabled,true);
 assert.equal(sent.filter(item=>item.命令==="走行").length,0);
});

test("自動操縦は画像解析の下に音声解析を置き、それぞれのグループに表示名を付ける",()=>{
 const html=fs.readFileSync(path.resolve(__dirname,"../aidiy_piecar/remote/index.html"),"utf8");
 const image=html.match(/<div [^>]*aria-labelledby="image-mode-label"[^>]*>([\s\S]*?)<\/div>/);
 const audio=html.match(/<div [^>]*aria-labelledby="audio-mode-label"[^>]*>([\s\S]*?)<\/div>/);
 assert.ok(image && audio && image.index<audio.index);
 assert.match(image[1],/id="image-mode-label">画像解析</);
 for(const id of ["follow","gesture"])assert.ok(image[1].includes('id="'+id+'"'));
 assert.match(audio[1],/id="audio-mode-label">音声解析</);
 assert.match(audio[1],/name="audio-mode"/);
});

test("顔追従とジェスチャー操作は独立して初期オン。操縦中の切替は画像認識を止めない",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false};
 const calls=[];
 win.piecar.status=async()=>({connected:true,faces,motion:"停止",replySeq:0,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:80,ライン:[0,0,0,0,0]}});
 win.piecar.frame=async n=>({id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer,point:-1});
 win.piecar.pilot=async (on,hold,analyze,mode,follow)=>{
   calls.push(["pilot",on,hold,analyze,follow]);
   Object.assign(faces,{enabled:true,ready:true,automatic:on});
   return true;
 };
 win.piecar.gesture=async on=>{calls.push(["gesture",on]);return true;};
 win.piecar.follow=async on=>{calls.push(["follow",on]);return true;};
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
 assert.equal(get("track")["aria-pressed"],"true");
 assert.equal(get("pilot").checked,true);
 await click("follow");await step(90);
 assert.equal(get("follow").checked,true);
 assert.equal(get("gesture").checked,false);
 assert.deepEqual(calls.slice(1),[["gesture",true],["gesture",false],["follow",true]]);
});

test("AI自律はTools停止中もOAuthで選択でき、車載USB機器と自動操縦を確認する",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false,canHold:true,blocked:"正面の距離が25 cm未満",voice:{canHold:false,blocked:""}},calls=[],audio={mic:true,speaker:false};
 win.piecar.status=async()=>({connected:true,faces,replySeq:0,motion:"停止",audio,
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:90,ライン:[0,0,0,0,0]}});
 win.piecar.pilot=async (on,hold,gesture,mode)=>{
   calls.push([on,hold,gesture,mode]);
   Object.assign(faces,{enabled:true,ready:true,automatic:on,voiceOnly:true});
   return true;
 };
 await flush();
 assert.equal(get("audio-autonomy").disabled,true);
 win.oauthReady=true;
 await step(10000);
 assert.equal(get("audio-ai").disabled,true);
 assert.equal(get("audio-autonomy").disabled,false);
 get("audio-autonomy").checked=true;
 await get("audio-autonomy").onchange({isTrusted:true});
 await get("connect").onclick();await flush();await step(90);
 assert.equal(get("audio-autonomy").disabled,true);
 assert.equal(get("pilot").disabled,true);
 audio.speaker=true;await step(180);
 assert.equal(get("audio-autonomy").disabled,false);
 assert.equal(get("follow").disabled,true);
 assert.equal(get("gesture").disabled,true);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[[true,false,true,"AI自律"]]);
 await step(10000);
 assert.equal(get("audio-autonomy").checked,true);
 assert.equal(get("pilot-state").textContent,"音声操作");
 assert.equal(get("pilot").checked,true);
});

test("音声解析の選択は自動操縦に引き継ぐ。8095停止時はAIチャットだけをオフにする",async()=>{
 const {get,win,step,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false},calls=[];
 win.piecar.status=async()=>({connected:true,faces,replySeq:0,motion:"停止",audio:{mic:true,speaker:true},
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:90,ライン:[0,0,0,0,0]}});
 win.piecar.pilot=async (on,hold,gesture,mode)=>{
   calls.push([on,hold,gesture,mode]);
   Object.assign(faces,{enabled:true,ready:true,automatic:on});
   return true;
 };
 win.piecar.audioMode=async mode=>{calls.push(mode);return true;};
 win.piecar.echo=async on=>{calls.push(["echo",on]);return true;};
 const choose=async id=>{
   get(id).checked=true;
   await get(id).onchange({isTrusted:true});
 };
 await flush();
 assert.equal(get("audio-echo").checked,true);
 assert.equal(get("audio-ai").disabled,true);
 await choose("audio-ai");
 assert.equal(get("audio-echo").checked,true);
 win.toolsReady=true;
 await step(10000);
 assert.equal(get("audio-ai").disabled,false);
 await choose("audio-ai");
 await get("connect").onclick();await flush();await step(90);
 await get("pilot").onclick({isTrusted:true});
 assert.deepEqual(calls,[[true,false,true,"AIチャット"]]);
 assert.match(get("tracking-state").textContent,/AIチャット待機中/);
 await choose("audio-off");
 assert.doesNotMatch(get("tracking-state").textContent,/AIチャット/);
 assert.match(get("tracking-state").textContent,/オウム返し待機中/);
 get("audio-echo").checked=false;
 await get("audio-echo").onchange({isTrusted:true});
 assert.doesNotMatch(get("tracking-state").textContent,/オウム返し/);
 await choose("audio-ai");
 await choose("audio-echo");
 assert.match(get("tracking-state").textContent,/オウム返し待機中.*AIチャット待機中/);
 assert.equal(get("audio-ai").checked,true);
 assert.deepEqual(calls.slice(1),["オフ",["echo",false],"AIチャット",["echo",true]]);
 win.toolsReady=false;
 await step(10000);
 assert.equal(get("audio-ai").disabled,true);
 assert.equal(get("audio-off").checked,true);
 assert.equal(get("pilot").checked,true);
 assert.equal(get("speaker").checked,true);
 assert.equal(get("gesture").checked,true);
});

test("走行保留中も自動操縦チェックを維持し、PC再生とは別に手動で解除できる",async()=>{
 const {get,win,step,sent,flush}=remote();
 const faces={enabled:false,ready:false,automatic:false,blocked:"正面の距離が25 cm未満",canHold:true};
 const calls=[];
 win.piecar.status=async()=>({connected:true,faces,audio:{mic:true,speaker:true},
   telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:16.56,ライン:[0,0,0,0,0]},motion:"停止",replySeq:0});
 win.piecar.frame=async n=>({id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer});
 win.piecar.pilot=async (enabled,holdOnly=false)=>{
   calls.push([enabled,holdOnly]);
   Object.assign(faces,{enabled:true,ready:true,automatic:enabled,holding:enabled&&holdOnly});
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
 assert.equal(get("track")["aria-pressed"],"true");
 get("speaker").onclick({isTrusted:true});
 faces.blocked="";faces.canHold=false;
 await step(180);
 assert.equal(pilot.checked,true);
 assert.equal(get("pilot-state").textContent,"走行保留");
 assert.equal(get("speaker").checked,false);
 assert.match(get("tracking-state").textContent,/オウム返し待機中/);
 await pilot.onclick({isTrusted:true});
 assert.equal(pilot.checked,false);
 assert.equal(get("track")["aria-pressed"],"true");
 assert.deepEqual(calls,[[true,true],[false,false]]);
 assert.equal(sent.filter(item=>item.命令==="走行").length,0);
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
const forwardAt=出力率=>({命令:"走行",左輪推力:出力率/100,右輪推力:出力率/100,走行秒数:1.95});
const release={命令:"停止"}, renew={method:"renewAction"};
function remote(mediaDevices, power=[25,28,31], localStorage) {
 const root=path.resolve(__dirname,"../aidiy_piecar/remote");
 const areas=new Map(), sent=[], timers=new Map(), win=new EventTarget();
 const make=id=>Object.assign(new EventTarget(),{id,dataset:{},disabled:false,
   children:[],append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
   showModal(){this.open=true;},close(){this.open=false;this.dispatchEvent(new Event("close"));},
   classList:{toggle(name,value){this[name]=value;}}, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];}});
 const get=id=>{if(!areas.has(id)) areas.set(id,make(id));return areas.get(id);};
 get("audio-off").value="オフ";
 get("audio-echo").value="オウム返し";
 get("audio-ai").value="AIチャット";
 get("audio-autonomy").value="AI自律";
 get("pilot-input").value="";
 Object.assign(get("audio-graph"),{width:256,height:54,
   drawing:{rects:[],clearRect(){this.rects=[];},fillRect(...args){this.rects.push([this.fillStyle,...args]);}},
   getContext(){return this.drawing;}});
 const forward=Object.assign(get("forward"),{dataset:{dir:"前進"}});
 const speeds=["0","1","2","3"].map(speed=>Object.assign(get("speed"+speed),{dataset:{speed}}));
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:get,createElement:make,
   querySelector:s=>get(s),querySelectorAll:s=>s.startsWith(".pad")?[forward]:s==="[data-speed]"?speeds:[],hasFocus:()=>true});
 let clock=0, next=0, frames=true, callback;
 const shown=[];
 Object.assign(get("pc-device"), {value:"",options:[{value:""}],append(option){this.options.push(option);}});
 Object.assign(get("pc-image"), {readyState:4,play:async()=>{},
   requestVideoFrameCallback(fn){callback=fn;return 1;},cancelVideoFrameCallback(){callback=null;}});
 const flush=()=>new Promise(setImmediate);
 Object.assign(win,{localStorage,リモコン:{停止(){},PieCar速度:async()=>power},piecar:{
   接続進捗(fn){this.progress=fn;},音声受信(fn){this.audio=fn;},依頼結果(fn){this.report=fn;},
   toolsAvailable:async()=>win.toolsReady===true,
   autonomyAvailable:async()=>win.oauthReady===true,
   connect:async()=>({power,renewMs:1000}),status:async()=>({connected:true,replySeq:0}),
   frame:async(n)=>frames?{id:n+1,jpeg:Uint8Array.of(255,216,255,217).buffer}:null,
   shown:async id=>shown.push(id),disconnect:async()=>{},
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

test("直接入力は共有OAuthだけで送信でき、Codexの実行中も受付を継続して変更案を文字列として表示する",async()=>{
 const {get,win,flush,step,emit,sent}=remote();
 const input=get("pilot-input"),send=get("pilot-send"),requests=[];
 await flush();
 assert.equal(input.disabled,true);
 win.oauthReady=true;
 await step(10000);
 assert.equal(input.disabled,false);
 win.piecar.ask=async text=>{requests.push(text);return true;};
 input.value="  3つの速度の設定値調べて報告して  ";
 emit(input,"input");
 assert.equal(send.disabled,false);
 send.onclick({isTrusted:false});
 assert.deepEqual(requests,[]);
 send.onclick({isTrusted:true});
 await flush();
 assert.deepEqual(requests,["3つの速度の設定値調べて報告して"]);
 assert.equal(input.value,"");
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
 assert.deepEqual(calls,[[false,false,false]]);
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

test("共通ログ画面で再取得した分だけを保存し、表示中は運転を受け付けない",async()=>{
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

test("通信断は同じ Wi-Fi Direct 機体へだけ復帰し、前の走行と継続は再送しない",async()=>{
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
 win.piecar.connect=async()=>{online=true;return {power:[5,10,40,80],renewMs:1000};};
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

test("接続に残る時間が次の待機時間以下なら画面は復旧を予約しない",async()=>{
 for(const remainingMs of [0,3999,4000]){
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

test("Wi-Fi で前回の高速・微速を引き継がず、次の接続は低速に戻る",async()=>{
 const {get,flush}=remote(undefined,[10,40,80]);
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
 assert.deepEqual([0,1,2,3].map(n=>get("speed"+n).dataset.percent),["5%","32%","65%","95%"]);
 await get("connect").onclick();await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
 const check=async(code,left,right)=>{
   emit(win,"keydown",{code});await flush();
   assert.deepEqual(sent.at(-1),{命令:"走行",左輪推力:left,右輪推力:right,走行秒数:1.95},code);
   emit(win,"keyup",{code});await flush();
   assert.deepEqual(sent.at(-1),release);
 };
 for(const [speed,value] of [[0,.05],[1,.32],[2,.65],[3,.95]]){
   get("speed"+speed).onclick();
   assert.equal(get("speed"+speed).dataset.percent,value*100+"%");
   const side=speed===0 ? .05 : .32;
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
 await check("KeyW",.05,.05);
 await check("KeyD",.05,0);
});

test("走行中の 20 cm・黒線は減速表示だけで、2 cm で初めて停止を送り、離れても再発進しない",async()=>{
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
 assert.equal(get("drive-hint").textContent,"微速・指令上限 5％");
 telemetry.距離=40;
 telemetry.ライン[0]=1;
 await step(100);
 telemetry.ライン[0]=0;
 await step(100);
 assert.deepEqual(sent,[forwardAt(90)]);
 assert.equal(get("drive-hint").textContent,"微速・指令上限 5％");
 telemetry.距離=2;
 await step(100);
 assert.deepEqual(sent,[forwardAt(90),release]);
 telemetry.距離=45;telemetry.方向="停止";
 await step(1500);
 assert.deepEqual(sent,[forwardAt(90),release]);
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
 assert.equal(get("drive-hint").textContent,"微速・指令上限 5％");
 assert.deepEqual(sent,[forwardAt(5)]);
 Object.assign(state,{motion:"停止",telemetry:{角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[1,1,1,1,1]},blocked:"ライン全点黒"});
 await step(100);
 assert.equal(get("range").textContent,"未取得");
 assert.equal(get("lines").classList.warn,true);
 assert.match(get("drive-hint").textContent,/全点黒/);
 assert.deepEqual(sent,[forwardAt(5),release]);
 state.telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:null,ライン:[null,null,null,null,null]};state.blocked="";
 await step(2400);
 assert.equal(get("lines").classList.warn,false);
 assert.equal(forward.disabled,true);
 assert.match(get("drive-hint").textContent,/測定待ち/);
 emit(win,"keydown",{code:"ArrowUp"});
 await step(60);
 assert.deepEqual(sent,[forwardAt(5),release]);
 state.telemetry={角度:0,角度変更中:false,近接:false,方向:"停止",距離:20,ライン:[0,0,1,0,0]};
 await step(60);
 assert.equal(forward.disabled,false);
 assert.deepEqual(sent,[forwardAt(5),release]);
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
 finish([{device:"走行部",result:"OK"},{device:"液晶",result:"NG"}]);await reset;await flush();
 assert.equal(get("speed1")["aria-pressed"],"true");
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
