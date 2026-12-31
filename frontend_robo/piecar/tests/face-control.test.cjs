"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {parseFrames}=require("../aidiy_piecar/remote/transport.cjs");
const {faceControl,readModel}=require("../aidiy_piecar/remote/face-control.cjs");
const {createRoboReconnect,roboTransientBluetooth}=require("../../desktop/reconnect.js");
const center={x:.4,y:.3,w:.2,h:.32};

test("再接続を4、8、16秒で打ち切り、15秒安定した後のみ回数を戻す",()=>{
 let now=0, fire, count=0;
 const r=createRoboReconnect({now:()=>now,defer:cb=>{fire=cb;return 1;},clear:()=>{}});
 for(const seconds of [4,8,16]) {
   assert.equal(r.schedule(()=>count++).seconds,seconds);
   assert.equal(r.schedule(assert.fail),null);
   fire();r.connected();now+=500;
 }
 assert.equal(count,3);
 assert.equal(r.schedule(assert.fail),null);
 r.connected();now+=15000;
 assert.equal(r.schedule(assert.fail).seconds,4);
 r.cancel();fire();
 assert.equal(r.pending,false);
 assert.ok(roboTransientBluetooth(new DOMException("GATT disconnected","NetworkError")));
 for(const msg of ["authentication failed","not paired","permission denied","insufficient encryption"])
   assert.equal(roboTransientBluetooth(new DOMException(msg,"NetworkError")),false);
});

test("映像の境界が分割されても、顔枠は同じ JPEG のみ。範囲外・不正な追加情報は拒否",async()=>{
 const rows=[];
 const jpeg=Buffer.from([255,216,255,217]);
 const first=Buffer.alloc(24);
 first.writeUInt32BE(1);first.writeUInt32BE(0x80000004,4);first.writeUInt32BE(2,8);
 [1,4000,3000,2000,3200,85].forEach((n,i)=>first.writeUInt16BE(n,12+i*2));
 const plain=Buffer.alloc(8);plain.writeUInt32BE(2);plain.writeUInt32BE(4,4);
 const all=Buffer.concat([first,jpeg,plain,jpeg]);
 const parse=parseFrames((id,bytes,face)=>rows.push({id,bytes,face}));
 for(const b of all) parse(Buffer.from([b]));
 assert.deepEqual(rows,[{id:1,bytes:jpeg,face:{serial:2,state:1,age:85,box:center}},{id:2,bytes:jpeg,face:null}]);
 for(const [offset,n] of [[12,4],[14,9900],[16,9980],[18,0],[12,0]]) {
   const bad=Buffer.from(all);bad.writeUInt16BE(n,offset);
   assert.throws(()=>parseFrames(assert.fail)(bad),/検出範囲/);
 }
 assert.equal((await readModel()).length,239632);
});

async function fixture(angle=0,options={},withTracking=true) {
 let id=0, now=0, focus=true, serial;
 const calls=[];
 const telemetry={方向:"停止",距離:85,ライン:[0,0,0,0,0],角度:angle,経過時間:20,映像確認:true};
 const control={
   status:()=>({telemetry,motion:telemetry.方向,pilotAvailable:true,sampledFrame:id}),
   command:async c=>{calls.push(c);return true;},
   installPilot:async (prepare,check)=>{
     assert.equal(check(),true);
     calls.push("登録");
     return {state:"updated",version:3};
   },
   pausePilot:async()=>{calls.push("休止");return true;},
   removePilot:async()=>{calls.push("除去");return true;},
   pilotObservation:async (...args)=>{calls.push(args);return {稼働:true,表示:"車載の判断"};},
 };
 const failure=[];
 const tracker=faceControl({control,write:b=>{serial=b.readUInt32BE(0);},focused:()=>focus,clock:()=>now,
   model:async()=>Buffer.from([42]),fail:e=>failure.push(e),...options});
 async function show(box,point=0,ms=160,age=30,people=1) {
   now+=ms;
   tracker.receive(++id,box===undefined ? null : {serial,box,point,state:box?people:0,age},now);
   tracker.displayed(id);tracker.observe();tracker.observe();
   await new Promise(setImmediate);
 }
 if(withTracking) {
   assert.equal(await tracker.track(true),true);
   await show(center);
 }
 assert.deepEqual(calls,[]);
 return {tracker,control,calls,failure,telemetry,show,blur(){focus=false;}};
}

test("自律操縦だけで画像認識もオン。最初の判定付き映像の表示後に一度だけ開始し、オフでも認識を残す",async()=>{
 const m=await fixture(0,{},false);
 try {
   const start=m.tracker.pilot(true);
   await new Promise(setImmediate);
   assert.equal(m.tracker.status().enabled,true);
   assert.equal(m.tracker.status().pending,true);
   assert.equal(await m.tracker.pilot(true),false);
   await m.show(undefined);
   assert.deepEqual(m.calls,[]);
   await m.show(center);
   assert.equal(await start,true);
   assert.deepEqual(m.calls,["登録"]);
   assert.equal(m.tracker.status().automatic,true);
   await m.tracker.pilot(false);
   assert.equal(m.tracker.status().enabled,true);
   assert.equal(m.tracker.status().automatic,false);
 } finally {m.tracker.close();}
});

test("自律操縦からの画像認識待ちに停止・切断や安全条件の変化があれば起動しない",async()=>{
 for(const cancel of ["オフ","停止","画面移動","切断","ライン","複数人","認識オフ"]) {
   const m=await fixture(0,{},false);
   try {
     const start=m.tracker.pilot(true);
     await new Promise(setImmediate);
     if(cancel==="オフ") await m.tracker.pilot(false);
     if(cancel==="停止") await m.tracker.command({命令:"全体停止"});
     if(cancel==="画面移動") m.blur();
     if(cancel==="切断") m.tracker.close();
     if(cancel==="ライン") m.telemetry.ライン[0]=1;
     if(cancel==="認識オフ") await m.tracker.track(false);
     await m.show(center,0,160,30,cancel==="複数人"?2:1);
     assert.equal(await start,false,cancel);
     await m.show(center);
     assert.equal(m.tracker.status().automatic,false,cancel);
     assert.equal(m.calls.includes("登録"),false,cancel);
   } finally {m.tracker.close();}
 }
});

test("音声専用では顔・指差し・巡回で発進せず、最新の観測から低速の単発指令を作る",async()=>{
 const m=await fixture(0,{audioReady:()=>true,lowPower:.25});
 const {tracker,calls,control,telemetry}=m;
 control.observe=()=>({実行:async cmd=>{calls.push(cmd);return true;}});
 try {
   assert.equal(await tracker.voiceCommand("右回転"),null);
   telemetry.距離=17.5;
   assert.equal(tracker.status().canHold,true);
   assert.deepEqual(tracker.status().voice,{blocked:"",canHold:false});
   assert.equal(await tracker.pilot(true,false,true,true),true);
   assert.equal(tracker.status().voiceOnly,true);
   await m.show(center,-1);
   await m.show(null,2);
   assert.deepEqual(calls,[]);
   const durations=[],valid=[],voice=op=>tracker.voiceCommand(op,seconds=>durations.push(seconds),()=>valid.push(op));
   assert.match(await voice("状態確認"),/18センチ/);
   telemetry.経過時間=501;
   assert.match(await voice("状態確認"),/確認できません/);
   telemetry.経過時間=20;
   assert.deepEqual(calls,[]);
   assert.match(await voice("右回転"),/右回転/);
   assert.match(await voice("左回転"),/左回転/);
   assert.match(await voice("前進"),/前進/);
   assert.equal(await voice("後退"),null);
   telemetry.距離=2;
   assert.match(await voice("前進"),/前進/);
   telemetry.距離=14;telemetry.近接=true;
   assert.match(await voice("左回転"),/左回転/);
   assert.match(await voice("停止"),/停止/);
   assert.deepEqual(durations,[.16,.16,.10,.10,.16]);
   assert.deepEqual(valid,["状態確認","右回転","左回転","前進","前進","左回転","停止"]);
   assert.equal(tracker.status().automatic,true);
   assert.deepEqual(calls,[
     {命令:"操縦",左輪推力:.25,右輪推力:-.25,操縦秒数:.16},
     {命令:"操縦",左輪推力:-.25,右輪推力:.25,操縦秒数:.16},
     {命令:"操縦",左輪推力:.25,右輪推力:.25,操縦秒数:.10},
     {命令:"操縦",左輪推力:.25,右輪推力:.25,操縦秒数:.10},
     {命令:"操縦",左輪推力:-.25,右輪推力:.25,操縦秒数:.16},
     {命令:"停止"},
   ]);
   await tracker.pilot(false);
   assert.equal(await tracker.voiceCommand("右回転"),null);
   assert.deepEqual(calls.at(-1),{命令:"停止"});
 } finally {tracker.close();}
});

test("音声指示待ちでも停止、Esc、Shift+Esc の停止範囲を変えない",async()=>{
 for(const 命令 of ["停止","全体停止","強制停止"]) {
   const {tracker,calls}=await fixture(0,{audioReady:()=>true});
   try {
     await tracker.pilot(true,false,true,true);
     await tracker.command({命令});
     assert.deepEqual(calls,[{命令}]);
     assert.equal(await tracker.voiceCommand("右回転"),null);
   } finally {tracker.close();}
 }
});

test("音声専用と追従の切替は同時に操縦させず、解除で勝手に巡回を再開しない",async()=>{
 const {tracker,calls,show}=await fixture(0,{audioReady:()=>true});
 try {
   assert.equal(await tracker.pilot(true),true);
   assert.equal(await tracker.changeVoiceMode(true),true);
   assert.deepEqual(calls,["登録","休止","除去"]);
   assert.equal(tracker.status().voiceOnly,true);
   await show(center,1);
   assert.equal(await tracker.changeVoiceMode(false),true);
   await show(center,1);
   assert.equal(tracker.status().automatic,true);
   assert.ok(tracker.status().holding);
   assert.deepEqual(calls,["登録","休止","除去",{命令:"停止"}]);
 } finally {tracker.close();}
});

test("AI自律の顔検出は任意。接近・ライン・映像遅延中も明示指示を受け付ける",async()=>{
 const m=await fixture(0,{audioReady:()=>true,model:assert.fail},false);
 try {
   m.control.observe=({指示})=>({実行:async cmd=>{assert.equal(指示,true);m.calls.push(cmd);return true;}});
   Object.assign(m.telemetry,{距離:1.5,近接:true,ライン:[1,0,0,0,0]});
   assert.equal(await m.tracker.pilot(true,false,false,true),false);
   m.tracker.displayed(1,0);
   assert.equal(await m.tracker.pilot(true,false,false,true),true);
   assert.equal(m.tracker.status().enabled,false);
   m.telemetry.映像確認=false;
   m.tracker.displayed(2,-1200);
   m.tracker.observe();
   assert.equal(m.tracker.status().ready,false);
   assert.equal(m.tracker.status().holding,"");
   assert.match(await m.tracker.voiceCommand("右回転"),/右回転/);
   assert.equal(m.calls.length,1);
   assert.equal(m.calls[0].命令,"操縦");
   Object.assign(m.telemetry,{距離:null,経過時間:null,近接:false});
   m.tracker.observe();
   assert.equal(m.tracker.status().holding,"");
   assert.match(await m.tracker.voiceCommand("前進"),/前進/);
   m.telemetry.映像確認=true;
   m.tracker.displayed(3,0);
   assert.equal(m.tracker.status().ready,true);
   assert.equal(m.tracker.status().automatic,true);
 } finally {m.tracker.close();}
});

test("音声指示は明示保留、古い測定値、ライン欠測、フォーカス喪失、複数人、音声停止時には動かない",async()=>{
 for(const reason of ["保留","測距","画面","複数人","ライン","スピーカー"]) {
   let available=true;
   const m=await fixture(0,{audioReady:()=>available});
   m.control.observe=assert.fail;
   try {
     assert.equal(await m.tracker.pilot(true,reason==="保留",false,true),true);
     if(reason==="測距") m.telemetry.経過時間=600;
     if(reason==="画面") m.blur();
     if(reason==="ライン") m.telemetry.ライン[0]=null;
     if(reason==="スピーカー") available=false;
     if(reason==="複数人") await m.show(center,0,160,30,2);
     assert.match(await m.tracker.voiceCommand("右回転"),/動きません/,reason);
   } finally {m.tracker.close();}
 }
});

test("画像認識の起動中に前が空いても開始時の操縦保留を維持する",async()=>{
 const m=await fixture(0,{audioReady:()=>true},false);
 try {
   m.telemetry.距離=16.56;
   assert.equal(m.tracker.status().canHold,true);
   const start=m.tracker.pilot(true);
   await new Promise(setImmediate);
   m.telemetry.距離=80;
   await m.show(center);
   assert.equal(await start,true);
   assert.ok(m.tracker.status().holding);
   assert.deepEqual(m.calls,[]);
 } finally {m.tracker.close();}
});

test("画像認識だけでは解析を起動しない。自律操縦とオプションが両方オンの間だけJPEGを渡す",async()=>{
 let workers=0,stops=0,processed=0,complete;
 const startHands=()=>{
   workers++;
   return {state:"ready",detect(_id,_jpg,cb){processed++;complete=cb;},close(){stops++;}};
 };
 const m=await fixture(0,{startHands});
 const {tracker}=m,results=[];
 function detect(){tracker.detect(1,Buffer.alloc(1),point=>results.push(point));}
 try {
   assert.equal(tracker.status().gestures,true);
   detect();
   assert.deepEqual([workers,processed],[0,0]);
   assert.equal(await tracker.pilot(true),true);
   assert.equal(tracker.status().hands,"ready");
   detect();
   assert.deepEqual([workers,processed],[1,1]);
   assert.equal(tracker.gesture(false),true);
   assert.equal(stops,1);
   assert.equal(tracker.status().hands,undefined);
   assert.equal(tracker.status().automatic,true);
   complete(-1);
   detect();
   assert.deepEqual(results,[null,null,null]);
   await m.show(center,2);
   assert.deepEqual(m.calls.at(-1),[2,"未取得",.1,true,false]);
   tracker.gesture(true);tracker.gesture(true);
   detect();complete(1);
   assert.equal(results.at(-1),1);
   assert.deepEqual([workers,processed],[2,2]);
   await tracker.pilot(false);
   assert.equal(stops,2);
   assert.ok(tracker.status().enabled);
   detect();
   assert.deepEqual([workers,processed],[2,2]);
   assert.equal(await tracker.pilot(true,false,false),true);
   detect();
   assert.deepEqual([workers,processed],[2,2]);
   tracker.gesture(true);
   assert.equal(workers,3);
 } finally {tracker.close();}
 assert.equal(stops,3);
});

test("顔追従をオフにしても合図は使え、両方オフのときも自律操縦のチェックは保持する",async()=>{
 const m=await fixture();
 try {
   assert.ok(await m.tracker.pilot(true,false,true,false,false));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[2,"左",.1,false,true]);
   assert.ok(m.tracker.gesture(false));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[3,"未取得",.1,false,false]);
   assert.ok(m.tracker.follow(true));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[4,"未取得",.1,true,false]);
   assert.ok(m.tracker.status().automatic);
 } finally {m.tracker.close();}
});

test("操縦オンで登録、表示確認した画像ごとに設定と指差しと推力上限を通知、オフで休止後に除去",async()=>{
 const m=await fixture();
 try {
   assert.equal(await m.tracker.pilot(true),true);
   assert.equal(await m.tracker.pilot(true),false);
   for(const sign of [-2,2,-1,1,0,null]) await m.show(center,sign);
   assert.equal(m.tracker.status().label,"車載の判断");
   assert.equal(await m.tracker.pilot(false),true);
   await m.show(center);
   assert.deepEqual(m.calls,["登録",[2,"上",.1,true,true],[3,"下",.1,true,true],[4,"左",.1,true,true],[5,"右",.1,true,true],
     [6,"なし",.1,true,true],[7,"未取得",.1,true,true],"休止","除去"]);
   assert.equal(m.tracker.status().automatic,false);
   assert.deepEqual(m.failure,[]);
 } finally {m.tracker.close();}
});

test("表示が同期応答を追い越したときは古い指差しを捨て、一致する最新画像だけを一回通知",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   let confirmed=1;
   const status=m.control.status;
   m.control.status=()=>({...status(),sampledFrame:confirmed});
   await m.show(center,-2);
   confirmed=2;
   await m.show(center,1);
   assert.deepEqual(m.calls,["登録"]);
   confirmed=3;
   m.tracker.observe();
   await new Promise(setImmediate);
   m.tracker.observe();
   assert.deepEqual(m.calls,["登録",[3,"右",.1,true,true]]);
   assert.equal(m.tracker.status().automatic,true);
 } finally {m.tracker.close();}
});

test("自律操縦の起動には対応車体、顔数と正面の余裕が必要。横向きは車体が復帰させる",async()=>{
 const m=await fixture();
 try {
   m.telemetry.距離=15;
   assert.match(m.tracker.status().blocked,/25 cm/);
   assert.equal(await m.tracker.pilot(true),false);
   m.telemetry.距離=85;
   await m.show(center,0,140,20,2);
   assert.match(m.tracker.status().blocked,/複数/);
   assert.equal(await m.tracker.pilot(true),false);
   await m.show(center);
   const status=m.control.status;
   m.control.status=()=>({...status(),pilotAvailable:false});
   assert.equal(await m.tracker.pilot(true),false);
   assert.match(m.tracker.status().blocked,/未対応/);
   m.control.status=status;
   m.telemetry.角度=30;
   m.telemetry.距離=null;
   assert.equal(await m.tracker.pilot(true),true);
   await m.show(center);
   assert.deepEqual(m.calls,["登録",[4,"なし",.1,true,true]]);
 } finally {m.tracker.close();}
});

test("正面が近いときは音声だけ。距離の回復や表示の変化では車輪を動かさない",async()=>{
 for(const changed of [false,true]) {
   const audio=[];
   const m=await fixture(0,{audioReady:()=>true,onPilot:on=>audio.push(on)});
   try {
     m.telemetry.距離=16.56;
     assert.equal(m.tracker.status().canHold,true);
     if(changed) m.telemetry.距離=80;
     assert.equal(await m.tracker.pilot(true,true),true);
     assert.deepEqual(audio,[true]);
     m.telemetry.距離=100;
     await m.show(center,2);
     await m.show(null);
     assert.equal(m.tracker.command({命令:"操縦"}),false);
     assert.equal(await m.tracker.pilot(true),false);
     assert.equal(m.tracker.status().automatic,true);
     assert.ok(m.tracker.status().holding);
     assert.deepEqual(m.calls,[]);
     m.blur();
     await m.tracker.command({命令:"停止"});
     assert.deepEqual(m.calls,[{命令:"停止"}]);
     assert.deepEqual(audio,[true]);
     assert.equal(await m.tracker.pilot(false),true);
     assert.equal(m.tracker.status().automatic,false);
     assert.deepEqual(audio,[true,false]);
   } finally {m.tracker.close();}
 }
});

test("音声ありでも操縦の保護停止は必ず休止・除去。音声解析を維持し、全体停止で解除",async()=>{
 const audio=[];
 const m=await fixture(0,{audioReady:()=>true,onPilot:on=>audio.push(on)});
 try {
   assert.equal(await m.tracker.pilot(true),true);
   m.telemetry.ライン[2]=1;
   await m.show(center);
   m.telemetry.ライン[2]=0;
   await m.show(center);
   assert.deepEqual(m.calls,["登録","休止","除去"]);
   assert.equal(m.tracker.status().automatic,true);
   assert.ok(m.tracker.status().holding);
   assert.deepEqual(audio,[true]);
   await m.tracker.command({命令:"全体停止"});
   assert.deepEqual(audio,[true,false]);
   assert.equal(m.tracker.status().automatic,false);
   assert.deepEqual(m.calls.at(-1),{命令:"全体停止"});
 } finally {m.tracker.close();}
});

test("黒線・フォーカス喪失・映像失効・複数人・手動操作・画像認識終了で休止と除去",async()=>{
 for(const cause of ["ライン","blur","遅延","複数","手動","オフ"]) {
   const m=await fixture();
   try {
     await m.tracker.pilot(true);
     if(cause==="ライン") m.telemetry.ライン[2]=1;
     if(cause==="blur") m.blur();
     if(cause==="手動") m.tracker.command({命令:"操縦"});
     if(cause==="オフ") await m.tracker.track(false);
     await m.show(center,0,100,cause==="遅延"?680:20,cause==="複数"?2:1);
     const held=cause!=="手動" && cause!=="オフ";
     assert.equal(m.tracker.status().automatic,held,cause);
     assert.equal(!!m.tracker.status().holding,held,cause);
     assert.deepEqual(m.calls,["登録","休止","除去"],cause);
     m.telemetry.ライン[2]=0;
     await m.show(center);await m.show(center);
     assert.equal(m.calls.length,3);
   } finally {m.tracker.close();}
 }
});

test("判定のない画像では前の顔や合図を使わず、次の判定で表示だけを再開する",async()=>{
 for(const auto of [false,true]) {
   const m=await fixture();
   try {
     assert.equal(m.tracker.status().label,"顔を検出");
     if(auto) assert.equal(await m.tracker.pilot(true),true);
     await m.show(undefined);
     m.tracker.displayed(1);
     const current=m.tracker.status();
     assert.equal(current.enabled,true);
     assert.equal(current.ready,false);
     assert.equal(current.automatic,auto);
     assert.equal(!!current.holding,auto);
     assert.match(current.label,auto?/停止/:/判定待ち/);
     assert.equal(await m.tracker.pilot(true),false);
     await m.show(null,0,2100);
     assert.match(m.tracker.status().label,auto?/操縦保留/:/顔を探索中/);
     await m.show(center);
     assert.match(m.tracker.status().label,auto?/操縦保留/:/顔を検出/);
     assert.equal(m.tracker.status().ready,true);
     assert.equal(m.tracker.status().automatic,auto);
     assert.deepEqual(m.calls,auto?["登録","休止","除去"]:[]);
   } finally {m.tracker.close();}
 }
});

test("送信中に停止したら遅延した確定応答で操作を始めない",async()=>{
 const m=await fixture();
 try {
   let finish;
   m.control.installPilot=()=>new Promise(resolve=>{finish=resolve;});
   const starting=m.tracker.pilot(true);
   const stopped=m.tracker.command({命令:"全体停止"});
   assert.deepEqual(m.calls,["休止"]);
   finish({state:"updated",version:7});
   assert.equal(await starting,false);
   assert.equal(await stopped,true);
   await m.show(center);
   assert.equal(m.tracker.status().automatic,false);
   assert.deepEqual(m.calls,["休止","除去"]);
 } finally {m.tracker.close();}
});

test("停止は除去失敗に先行。通信を閉じて未確認のセッションを再利用しない",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   m.control.removePilot=async()=>{throw Error("lost");};
   assert.equal(await m.tracker.pilot(false),false);
   assert.deepEqual(m.calls,["登録","休止"]);
   assert.match(m.failure[0],/切断/);
   assert.equal(m.tracker.status().automatic,false);
 } finally {m.tracker.close();}
});

test("音声機器なしでも車体側の保護停止を受けたら操縦だけを止め、明示操作まで保留する",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   m.control.pilotObservation=async()=>({稼働:false,表示:"センサー・映像を確認"});
   await m.show(center);
   assert.equal(m.tracker.status().automatic,true);
   assert.ok(m.tracker.status().holding);
   assert.match(m.tracker.status().label,/センサー/);
   await m.show(center);
   assert.deepEqual(m.calls,["登録","休止","除去"]);
   assert.equal(await m.tracker.pilot(false),true);
   assert.equal(m.tracker.status().automatic,false);
 } finally {m.tracker.close();}
});

test("強制停止を一番に送る。判定中の応答では復帰せずこの接続の登録は切断で失効",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   let finish;
   m.control.pilotObservation=()=>new Promise(resolve=>{finish=resolve;});
   await m.show(center);
   await m.tracker.command({命令:"強制停止"});
   finish({稼働:true,表示:"古い応答"});
   await new Promise(setImmediate);
   assert.equal(m.tracker.status().automatic,false);
   assert.deepEqual(m.calls,["登録",{命令:"強制停止"}]);
   assert.notEqual(m.tracker.status().label,"古い応答");
 } finally {m.tracker.close();}
});
