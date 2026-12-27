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

async function fixture(angle=0) {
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
   model:async()=>Buffer.from([42]),fail:e=>failure.push(e)});
 assert.equal(await tracker.pilot(true),false);
 assert.equal(await tracker.track(true),true);
 async function show(box,point=0,ms=160,age=30,people=1) {
   now+=ms;
   tracker.receive(++id,box===undefined ? null : {serial,box,point,state:box?people:0,age},now);
   tracker.displayed(id);tracker.observe();tracker.observe();
   await new Promise(setImmediate);
 }
 await show(center);
 assert.deepEqual(calls,[]);
 return {tracker,control,calls,failure,telemetry,show,blur(){focus=false;}};
}

test("操縦オンで登録、表示確認した画像ごとに指差しと推力上限だけを通知、オフで休止後に除去",async()=>{
 const m=await fixture();
 try {
   assert.equal(await m.tracker.pilot(true),true);
   assert.equal(await m.tracker.pilot(true),false);
   for(const sign of [-2,2,-1,1,0,null]) await m.show(center,sign);
   assert.equal(m.tracker.status().label,"車載の判断");
   assert.equal(await m.tracker.pilot(false),true);
   await m.show(center);
   assert.deepEqual(m.calls,["登録",[2,"上",.3],[3,"下",.3],[4,"左",.3],[5,"右",.3],
     [6,"なし",.3],[7,"未取得",.3],"休止","除去"]);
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
   assert.deepEqual(m.calls,["登録",[3,"右",.3]]);
   assert.equal(m.tracker.status().automatic,true);
 } finally {m.tracker.close();}
});

test("自動操縦の起動には対応車体、顔数と正面の余裕が必要。横向きは車体が復帰させる",async()=>{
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
   assert.deepEqual(m.calls,["登録",[4,"なし",.3]]);
 } finally {m.tracker.close();}
});

test("黒線・フォーカス喪失・映像失効・複数人・手動操作・トラッキング終了で休止と除去",async()=>{
 for(const cause of ["ライン","blur","遅延","複数","手動","オフ"]) {
   const m=await fixture();
   try {
     await m.tracker.pilot(true);
     if(cause==="ライン") m.telemetry.ライン[2]=1;
     if(cause==="blur") m.blur();
     if(cause==="手動") m.tracker.command({命令:"走行"});
     if(cause==="オフ") await m.tracker.track(false);
     await m.show(center,0,100,cause==="遅延"?680:20,cause==="複数"?2:1);
     assert.equal(m.tracker.status().automatic,false,cause);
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
     assert.equal(current.automatic,false);
     assert.match(current.label,auto?/停止/:/判定待ち/);
     assert.equal(await m.tracker.pilot(true),false);
     await m.show(null,0,2100);
     assert.equal(m.tracker.status().label,"顔を探索中");
     await m.show(center);
     assert.equal(m.tracker.status().label,"顔を検出");
     assert.equal(m.tracker.status().ready,true);
     assert.equal(m.tracker.status().automatic,false);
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

test("車体側の保護停止応答を受け取り、再送せず解除する",async()=>{
 const m=await fixture();
 try {
   await m.tracker.pilot(true);
   m.control.pilotObservation=async()=>({稼働:false,表示:"センサー・映像を確認"});
   await m.show(center);
   assert.equal(m.tracker.status().automatic,false);
   assert.match(m.tracker.status().label,/センサー/);
   assert.deepEqual(m.calls,["登録","休止","除去"]);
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
