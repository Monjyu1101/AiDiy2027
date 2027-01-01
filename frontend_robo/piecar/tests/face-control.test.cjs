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

async function fixture(angle=0,options={},autoFrames=true) {
 let id=0, now=0, focus=true, serial=0, stream="off";
 const settings=[],models=[];
 const calls=[];
 const telemetry={方向:"停止",左輪出力率:0,右輪出力率:0,距離:85,ライン:[0,0,0,0,0],角度:angle,経過時間:20,映像確認:true};
 const control={
   status:()=>({telemetry,motion:telemetry.方向,pilotAvailable:true,sampledFrame:id}),
   command:async c=>{calls.push(c);return true;},
   setRemote:async fields=>{
     settings.push(fields);
     const next=fields.自律操縦 && fields.音声解析==="オフ" ? fields.顔追従 ? "face" : "gestures" : "off";
     if(next!==stream) {
       serial++;
       stream=next;
       if(autoFrames && next!=="off") setImmediate(()=>void show(center));
     }
     return {...fields,切替番号:serial,画像認識:stream==="face"};
   },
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
 const tracker=faceControl({control,write:b=>{models.push(b.readUInt32BE(0));},focused:()=>focus,clock:()=>now,
   model:async()=>Buffer.from([42]),fail:e=>failure.push(e),...options});
 async function show(box,point=0,ms=160,age=30,people=1) {
   now+=ms;
   tracker.receive(++id,box===undefined ? null : {serial,box,point,state:stream==="gestures"?4:box?people:0,age},now);
   tracker.displayed(id,now);tracker.observe();tracker.observe();
   await new Promise(setImmediate);
 }
 if(autoFrames) tracker.displayed(++id,now);
 assert.deepEqual(calls,[]);
 return {tracker,control,calls,failure,telemetry,show,settings,models,blur(){focus=false;},focus(){focus=true;},advance(ms){now+=ms;}};
}

test("接続前設定の再反映は操縦を開始せず、開始済みの設定は上書きできない",async()=>{
 const m=await fixture();
 const choices={mode:"オフ",speed:1,repeat:false,speaker:true,follow:false,gestures:true};
 try {
   assert.equal(await m.tracker.preference("接続前設定",{...choices,speed:9}),false);
   assert.equal(await m.tracker.preference("接続前設定",{...choices,gestures:1}),false);
   assert.equal(await m.tracker.preference("接続前設定",choices),true);
   assert.deepEqual(m.settings,[{前進速度:"低速",PC再生:true,自律操縦:false,顔追従:false,
     ジェスチャー操作:true,音声解析:"オフ",反復継続:false}]);
   assert.deepEqual(m.calls,[]);
   assert.ok(await m.tracker.pilot(true));
   assert.equal(await m.tracker.preference("接続前設定",{...choices,follow:true}),false);
   assert.deepEqual(m.models,[]);
   assert.equal(m.tracker.status().automatic,true);
 } finally {m.tracker.close();}
});

test("顔追従の開始時だけモデルを転送し、最初の判定を待って登録、停止と同時に顔検出も解除",async()=>{
 const m=await fixture(0,{},false);
 try {
   await m.show(undefined);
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
   assert.equal(m.tracker.status().enabled,false);
   assert.deepEqual(m.models,[1]);
   assert.equal(m.settings.at(-1).自律操縦,false);
   assert.equal(m.tracker.status().automatic,false);
 } finally {m.tracker.close();}
});

test("自律操縦からの画像認識待ちに停止・切断や安全条件の変化があれば起動しない",async()=>{
 for(const cancel of ["オフ","停止","画面移動","切断","ライン","複数人","認識オフ"]) {
   const m=await fixture(0,{},false);
   try {
     await m.show(undefined);
     const start=m.tracker.pilot(true);
     await new Promise(setImmediate);
     if(cancel==="オフ") await m.tracker.pilot(false);
     if(cancel==="停止") await m.tracker.command({命令:"全体停止"});
     if(cancel==="画面移動") m.blur();
     if(cancel==="切断") m.tracker.close();
     if(cancel==="ライン") m.telemetry.ライン[0]=2;
     if(cancel==="認識オフ") await m.tracker.pauseForMedia(true);
     await m.show(center,0,160,30,cancel==="複数人"?2:1);
     assert.equal(await start,false,cancel);
     await m.show(center);
     assert.equal(m.tracker.status().automatic,false,cancel);
     assert.equal(m.calls.includes("登録"),false,cancel);
   } finally {m.tracker.close();}
 }
});

test("測距中の案内は角度ごとの停止では消えず、正面の測定確認で終わる",async()=>{
 const {tracker,control,telemetry}=await fixture(0,{audioReady:()=>true});
 const seen=[];
 control.observe=()=>({実行:async cmd=>{
   assert.equal(cmd.命令,"角度を指定");
   telemetry.角度=cmd.角度;
   return true;
 }});
 control.measuredAfter=()=>{
   seen.push([telemetry.角度,tracker.status().voice.scanning]);
   return true;
 };
 try {
   assert.equal(await tracker.pilot(true,false,true,true),true);
   assert.equal(tracker.status().voice.scanning,false);
   const result=await tracker.voiceCommand("測距",null,null,{開始角度:-5,終了角度:5,刻み幅:5});
   assert.match(result,/3方向/);
   assert.deepEqual(seen,[[-5,true],[0,true],[5,true],[0,true]]);
   assert.equal(tracker.status().voice.scanning,false);
 } finally { tracker.close(); }
});

test("音声専用では顔・指差し・巡回で発進せず、最新の観測から低速の単発指令を作る",async()=>{
 const m=await fixture(0,{audioReady:()=>true,lowPower:.25});
 const {tracker,calls,control,telemetry}=m;
 control.observe=()=>({実行:async cmd=>{calls.push(cmd);return true;}});
 try {
   assert.equal(await tracker.voiceCommand("右回転"),null);
   telemetry.距離=17.5;
   assert.equal(tracker.status().canHold,true);
   assert.deepEqual(tracker.status().voice,{blocked:"",canHold:false,scanning:false});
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
   assert.equal(await voice("急発進"),null);
   telemetry.距離=2;
   assert.match(await voice("前進"),/前進/);
   telemetry.距離=14;telemetry.近接=true;
   assert.match(await voice("左回転"),/左回転/);
   assert.match(await voice("停止"),/停止/);
   assert.deepEqual(durations,[.5,.5,.5,.5,.5]);
   assert.deepEqual(valid,["状態確認","右回転","左回転","前進","前進","左回転","停止"]);
   assert.equal(tracker.status().automatic,true);
   assert.deepEqual(calls,[
     {命令:"操縦",左輪推力:.25,右輪推力:-.25,操縦秒数:.5},
     {命令:"操縦",左輪推力:-.25,右輪推力:.25,操縦秒数:.5},
     {命令:"操縦",左輪推力:.25,右輪推力:.25,操縦秒数:.5},
     {命令:"操縦",左輪推力:.25,右輪推力:.25,操縦秒数:.5},
     {命令:"操縦",左輪推力:-.25,右輪推力:.25,操縦秒数:.5},
     {命令:"停止"},
   ]);
   await tracker.pilot(false);
   assert.equal(await tracker.voiceCommand("右回転"),null);
   assert.deepEqual(calls.at(-1),{命令:"停止"});
 } finally {tracker.close();}
});

test("前の操縦の停止待ち中は最新の一件だけを実行し、停止指令は待たせない",async()=>{
 const {tracker,control,calls,telemetry}=await fixture(0,{audioReady:()=>true,lowPower:.1});
 let pending=true;
 control.pendingMotion=()=>pending;
 control.observe=()=>({実行:async cmd=>{calls.push(cmd);return true;}});
 try {
   assert.ok(await tracker.pilot(true,false,true,true));
   const old=tracker.voiceCommand("前進");
   const latest=tracker.voiceCommand("右折",null,null,{推力:{左輪推力:.45,右輪推力:.27},操縦秒数:.7});
   assert.deepEqual(calls,[]);
   pending=false;
   assert.equal(await old,null);
   assert.match(await latest,/右折/);
   assert.deepEqual(calls,[{命令:"操縦",左輪推力:.45,右輪推力:.27,操縦秒数:.7}]);

   telemetry.操縦連動=true;
   const deferred=tracker.voiceCommand("後退");
   assert.match(await tracker.voiceCommand("停止"),/停止しました/);
   telemetry.操縦連動=false;
   assert.equal(await deferred,null);
   assert.deepEqual(calls.slice(1),[{命令:"停止"}]);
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

test("AI自律への明示切替は接近保留・旧顔判定の期限切れ・音声の再選択から復帰する。保護停止は解除しない",async()=>{
 for(const situation of ["接近保留","旧判定","音声の再選択","画面移動","保留中の画面移動"]) {
   const m=await fixture(0,{audioReady:()=>true});
   const ops=[];
   m.control.observe=()=>({実行:async cmd=>{ops.push(cmd);return true;}});
   try {
     const near=situation==="接近保留" || situation==="保留中の画面移動";
     if(near) m.telemetry.距離=12;
     if(situation==="旧判定") m.control.removePilot=async()=>{m.advance(820);return true;};
     assert.ok(await m.tracker.pilot(true,near,true,situation==="音声の再選択"));
     if(near) assert.deepEqual(m.models,[]);
     if(situation==="音声の再選択") assert.ok(await m.tracker.changeVoiceMode(false));
     if(situation.endsWith("画面移動")) {
       m.blur();await m.tracker.command({命令:"停止"});m.focus();
     }
     assert.ok(await m.tracker.changeVoiceMode(true));
     assert.equal(m.tracker.status().enabled,false);
     assert.equal(m.settings.at(-1).顔追従,false);
     assert.deepEqual(ops,[]);
     const result=await m.tracker.voiceCommand("右回転");
     if(situation.endsWith("画面移動")) {
       assert.match(result,/操縦保留/);
       assert.deepEqual(ops,[]);
     } else {
       assert.match(result,/右回転/,situation);
       assert.deepEqual(ops,[{命令:"操縦",左輪推力:.25,右輪推力:-.25,操縦秒数:.5}]);
     }
   } finally {m.tracker.close();}
 }
});

test("AI自律は顔検出を起動せず、接近・ライン・映像遅延中も明示指示を受け付ける",async()=>{
 const m=await fixture(0,{audioReady:()=>true,model:assert.fail},false);
 try {
   m.control.observe=({指示})=>({実行:async cmd=>{assert.equal(指示,true);m.calls.push(cmd);return true;}});
   Object.assign(m.telemetry,{距離:1.5,近接:true,ライン:[1,0,null,0,0]});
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
   Object.assign(m.telemetry,{距離:null,経過時間:null,近接:false,ライン:Array(5).fill(null)});
   m.tracker.observe();
   assert.equal(m.tracker.status().holding,"");
   assert.match(await m.tracker.voiceCommand("前進"),/前進/);
   m.telemetry.映像確認=true;
   m.tracker.displayed(3,0);
   assert.equal(m.tracker.status().ready,true);
   assert.equal(m.tracker.status().automatic,true);
 } finally {m.tracker.close();}
});

test("音声指示は明示保留、古い測定値、ライン形式不正、フォーカス喪失、音声停止時には動かない",async()=>{
 for(const reason of ["保留","測距","画面","ライン","スピーカー"]) {
   let available=true;
   const m=await fixture(0,{audioReady:()=>available});
   m.control.observe=assert.fail;
   try {
     assert.equal(await m.tracker.pilot(true,reason==="保留",false,true),true);
     if(reason==="測距") m.telemetry.経過時間=600;
     if(reason==="画面") m.blur();
     if(reason==="ライン") m.telemetry.ライン[0]=2;
     if(reason==="スピーカー") available=false;
     assert.match(await m.tracker.voiceCommand("右回転"),/動きません/,reason);
   } finally {m.tracker.close();}
 }
});

test("反復の停車中だけ測距の一時的な遅れを待つ。待機中の操縦は捨て、移動中や欠測時は保護停止",async()=>{
 for(const issue of ["一時遅延","走行中","送信中","欠測","遅延継続","ライン形式不正","離脱"]) {
   const m=await fixture(0,{audioReady:()=>true,preferences:{repeat:true}});
   const {tracker,control,telemetry}=m;
   control.observe=assert.fail;
   try {
     assert.ok(await tracker.pilot(true,false,false,true));
     telemetry.経過時間=550;
     if(issue==="走行中") Object.assign(telemetry,{方向:"前進",左輪出力率:5,右輪出力率:5});
     if(issue==="送信中") control.pendingMotion=()=>true;
     if(issue==="ライン形式不正") telemetry.ライン[0]=2;
     if(issue==="離脱") m.blur();
     tracker.observe();
     if(["一時遅延","欠測","遅延継続"].includes(issue)) {
       assert.equal(tracker.status().ready,false);
       assert.match(tracker.status().label,/新しい距離/);
       assert.match(await tracker.voiceCommand("前進"),/動きません/);
       if(issue==="欠測") Object.assign(telemetry,{距離:null,経過時間:null});
       if(issue==="遅延継続") m.advance(700);
       if(issue==="一時遅延") Object.assign(telemetry,{距離:57,経過時間:20});
       tracker.observe();
     }
     if(issue==="一時遅延") {
       assert.ok(tracker.status().ready && tracker.status().voiceOnly && !tracker.status().holding);
       assert.deepEqual(m.calls,[]);
     } else assert.ok(tracker.status().holding,issue);
   } finally {tracker.close();}
 }
});

test("開始時の操縦保留では顔検出を起動せず、前が空いても明示操作を待つ",async()=>{
 const m=await fixture(0,{audioReady:()=>true},false);
 try {
   await m.show(undefined);
   m.telemetry.距離=16.56;
   assert.equal(m.tracker.status().canHold,true);
   const start=m.tracker.pilot(true);
   await new Promise(setImmediate);
   m.telemetry.距離=80;
   await m.show(center);
   assert.equal(await start,true);
   assert.deepEqual(m.models,[]);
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
   assert.equal(await tracker.gesture(false),true);
   assert.equal(stops,1);
   assert.equal(tracker.status().hands,undefined);
   assert.equal(tracker.status().automatic,true);
   complete(-1);
   detect();
   assert.deepEqual(results,[null,null,null]);
   await m.show(center,2);
   assert.deepEqual(m.calls.at(-1),[3,"未取得",.25]);
   await tracker.gesture(true);await tracker.gesture(true);
   detect();complete(1);
   assert.equal(results.at(-1),1);
   assert.deepEqual([workers,processed],[2,2]);
   await tracker.pilot(false);
   assert.equal(stops,2);
   assert.equal(tracker.status().enabled,false);
   detect();
   assert.deepEqual([workers,processed],[2,2]);
   assert.equal(await tracker.pilot(true,false,false),true);
   detect();
   assert.deepEqual([workers,processed],[2,2]);
   await tracker.gesture(true);
   assert.equal(workers,3);
 } finally {tracker.close();}
 assert.equal(stops,3);
});

test("顔追従をオフにしても合図は使え、両方オフのときも自律操縦のチェックは保持する",async()=>{
 const m=await fixture();
 try {
   assert.ok(await m.tracker.pilot(true,false,true,false,false));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[3,"左",.25]);
   assert.ok(await m.tracker.gesture(false));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[4,"未取得",.25]);
   assert.ok(await m.tracker.follow(true));
   await m.show(center,-1);
   assert.deepEqual(m.calls.at(-1),[6,"未取得",.25]);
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
   assert.deepEqual(m.calls,["登録",[3,"上",.25],[4,"下",.25],[5,"左",.25],[6,"右",.25],
     [7,"なし",.25],[8,"未取得",.25],"休止","除去"]);
   assert.equal(m.tracker.status().automatic,false);
   assert.deepEqual(m.failure,[]);
 } finally {m.tracker.close();}
});

test("表示が同期応答を追い越したときは古い指差しを捨て、一致する最新画像だけを一回通知",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   let confirmed=2;
   const status=m.control.status;
   m.control.status=()=>({...status(),sampledFrame:confirmed});
   await m.show(center,-2);
   confirmed=2;
   await m.show(center,1);
   assert.deepEqual(m.calls,["登録"]);
   confirmed=4;
   m.tracker.observe();
   await new Promise(setImmediate);
   m.tracker.observe();
   assert.deepEqual(m.calls,["登録",[4,"右",.25]]);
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

   const status=m.control.status;
   m.control.status=()=>({...status(),pilotAvailable:false});
   assert.equal(await m.tracker.pilot(true),false);
   assert.match(m.tracker.status().blocked,/未対応/);
   m.control.status=status;
   m.telemetry.角度=30;
   m.telemetry.距離=null;
   assert.equal(await m.tracker.pilot(true),true);
   await m.show(center);
   assert.deepEqual(m.calls,["登録",[3,"なし",.25]]);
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
   m.telemetry.ライン[2]=2;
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

test("ライン形式不正・フォーカス喪失・映像失効・複数人・手動操作・画像認識終了で休止と除去",async()=>{
 for(const cause of ["ライン","blur","遅延","複数","手動","オフ"]) {
   const m=await fixture();
   try {
     await m.tracker.pilot(true);
     if(cause==="ライン") m.telemetry.ライン[2]=2;
     if(cause==="blur") m.blur();
     if(cause==="手動") m.tracker.command({命令:"操縦"});
     if(cause==="オフ") await m.tracker.pilot(false);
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

test("判定のない画像は前の顔・合図を使わず、保護停止して顔検出もオフにする",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   await m.show(undefined);
   m.tracker.displayed(1);
   assert.equal(m.tracker.status().enabled,false);
   assert.match(m.tracker.status().holding,/停止/);
   assert.equal(await m.tracker.pilot(true),false);
   await m.show(null,0,2100);
   await m.show(center);
   assert.match(m.tracker.status().label,/操縦保留/);
   assert.deepEqual(m.calls,["登録","休止","除去"]);
 } finally {m.tracker.close();}
});

test("送信中に停止したら遅延した確定応答で操作を始めない",async()=>{
 const m=await fixture();
 try {
   let finish;
   m.control.installPilot=()=>new Promise(resolve=>{finish=resolve;});
   const starting=m.tracker.pilot(true);
   await new Promise(setImmediate);await new Promise(setImmediate);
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
