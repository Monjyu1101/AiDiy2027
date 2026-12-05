// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {once}=require('node:events');
const {resolve}=require('node:path');
const {createProjectHub}=require('../デスクトップ/エージェントハブ.cjs');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function fixture(options={}){
 const python=spawn(resolve('../backend_tools/.venv/Scripts/python.exe'),['-u','../backend_tools/checks/hub_fixture.py'],
  {env:{...process.env,PYTHONIOENCODING:'utf-8'},windowsHide:true,stdio:['pipe','pipe','inherit']});
 const exited=once(python,'exit'),pending=[];
 createInterface({input:python.stdout}).on('line',line=>pending.shift()(JSON.parse(line)));
 const counters={},lost=new Map(),claimBodies=[];
 let gate,connected=true,reads=0,time=0;
 const request=async(url,options)=>{
  const body=JSON.parse(options.body);
  counters[body.operation]=(counters[body.operation]||0)+1;
  if(body.operation==='取得')claimBodies.push(body.data);
  if(gate?.operation===body.operation){const current=gate;gate=undefined;current.entered();await current.promise;}
  const result=await new Promise(resolve=>{pending.push(resolve);python.stdin.write(options.body+'\n');});
  if(lost.get(body.operation)){lost.set(body.operation,lost.get(body.operation)-1);throw Error('response lost: '+body.operation);}
  return{ok:result.ok,json:async()=>result.data};
 };
 const window={isDestroyed:()=>false},owner={kind:'aide',window},records=new Map();
 const make=slot=>{
  let finish;
  const code={starts:0,stops:0,held:false,deliveries:new Set(),deliveryAttempts:0,
   state:()=>({準備済:true,実行中:false,provider:slot%2?'codex_cli':'claude_cli',会話ID:'c'+slot}),
   hold(value){this.held=value;},stop(){this.stops++;},
   run(task){this.starts++;this.lastTask=task;return new Promise(resolve=>finish=resolve);},
   finish(result={成功:true,終了確認:true,結果:'confirmed'}){finish(result);},
   deliver(id){this.deliveryAttempts++;this.deliveries.add(id);return true;}
  };
  const record={kind:'code',owner,window,slot,linkKey:'session',server:{hubCode:code}};
  records.set(slot,record);return record;
 };
 const a=make(0),b=make(1);
 const manager=createProjectHub({windows:records,trustedEvent:e=>e,
  readState:async()=>{reads++;return{active:true,mode:'online',connected,project:{path:'fixture'}};},sessionKey:()=> 'session',
  request,tokenReader:async()=> 'fixture',targetResolver:async()=> 'http://127.0.0.1:8095',pollMs:0,now:()=>time,...options});
 await manager.handle(a,'toggle',true);const initial=await manager.handle(b,'toggle',true);
 assert.equal(initial.ok,true);
 return{a,b,owner,records,make,manager,counters,lost,claimBodies,request,initial,
  register:async id=>{const result=await manager.handle(a,'request',{requestId:id,text:id,target:initial.self,scopes:[{path:'src',mode:'write'}]});assert.equal(result.ok,true);},
  state:()=>manager.handle(a,'state'),
  disconnectPing(){connected=false;},
  advance(ms){time+=ms;},
  readCount:()=>reads,
  block(operation){let release,entered;const promise=new Promise(resolve=>release=resolve),arrived=new Promise(resolve=>entered=resolve);gate={operation,promise,entered};return{release,arrived};},
  async close(){await manager.close();python.stdin.end();await exited;}
 };
}

test('割当・終了・配達の応答喪失を再送してもCLIと表示結果を重複させない',async()=>{
 const f=await fixture();
 try{
  await f.register('lost-claim');f.lost.set('取得',1);
  assert.equal((await f.state()).ok,false);
  assert.equal(f.b.server.hubCode.starts,0);assert.equal(f.b.server.hubCode.held,true);
  assert.equal((await f.state()).ok,true);await tick();
  assert.equal(f.b.server.hubCode.starts,1);
  assert.deepEqual(f.claimBodies[0],f.claimBodies[1]);
  const view=await f.state();assert.ok(!JSON.stringify(view).includes(f.claimBodies[0].札));
  f.b.server.hubCode.finish();await tick();f.lost.set('終了報告',1);
  assert.equal((await f.state()).ok,false);
  f.lost.set('配達確認',1);assert.equal((await f.state()).ok,false);
  const done=await f.state();assert.equal(done.依頼[0].状態,'完了');assert.equal(done.依頼[0].配達済,true);
  assert.equal(f.b.server.hubCode.starts,1);assert.equal(f.a.server.hubCode.deliveries.size,1);
  assert.equal(f.a.server.hubCode.deliveryAttempts,1,'配達確認だけの応答喪失でも保存済みの配達状態を読む');
 }finally{await f.close();}
});

test('停止は遅い同期を待たずCodeへ届き、停止後に取得済みの仕事を開始しない',async()=>{
 const f=await fixture();
 try{
  await f.register('stop-during-claim');
  const gate=f.block('取得'),reading=f.state();await gate.arrived;
  const stops=f.b.server.hubCode.stops,stopping=f.manager.handle(f.a,'stop');
  assert.equal(f.b.server.hubCode.stops,stops+1);
  gate.release();await reading;assert.equal((await stopping).ok,true);
  assert.equal(f.b.server.hubCode.starts,0);
  const done=await f.state();assert.equal(done.依頼[0].状態,'取消');
  assert.equal(f.b.server.hubCode.held,false);
 }finally{await f.close();}
});

test('割当応答喪失後の停止でも、未送信を確認して確保を解放する',async()=>{
 const f=await fixture();
 try{
  await f.register('stop-after-lost-claim');f.lost.set('取得',1);
  assert.equal((await f.state()).ok,false);
  assert.equal((await f.manager.handle(f.a,'stop')).ok,true);
  const done=await f.state();assert.equal(done.依頼[0].状態,'取消');
  assert.equal(f.b.server.hubCode.starts,0);assert.equal(f.b.server.hubCode.held,false);
 }finally{await f.close();}
});

test('全停止より前に待ち行列へ入った依頼で、停止後に再始動しない',async()=>{
 const f=await fixture();
 try{
  const gate=f.block('同期'),reading=f.state();await gate.arrived;
  const queued=f.manager.handle(f.a,'request',{requestId:'old',text:'old',target:f.initial.self,scopes:[{path:'src',mode:'write'}]});
  await tick();const stopping=f.manager.handle(f.a,'stop');
  gate.release();await reading;
  assert.equal((await queued).ok,false);assert.equal((await stopping).ok,true);
  assert.equal((await f.state()).依頼.length,0);
  assert.equal(f.b.server.hubCode.starts,0);
 }finally{await f.close();}
});

test('100窓の同時照会を共有し、無通信で24時間経過しても待ち行列を増やさない',async()=>{
 const f=await fixture({stateCacheMs:750});
 try{
  for(let n=2;n<100;n++)f.make(n);
  let calls=f.counters.同期;
  const results=await Promise.all([...f.records.values()].map(r=>f.manager.handle(r,'state')));
  assert.ok(results.every(r=>r.ok));assert.equal(f.counters.同期-calls,1);
  calls=f.counters.同期;
  for(let n=0;n<100;n++)await f.state();
  assert.equal(f.counters.同期,calls);
  f.advance(86400000);
  await Promise.all(Array.from({length:100},()=>f.state()));
  assert.equal(f.counters.同期,calls+1);
  assert.equal(f.counters.取得||0,0);
 }finally{await f.close();}
});

test('既存エージェントハブは別pingの失敗で止まらず、終了を待てば次のAIDEへ引き継げる',async()=>{
 const f=await fixture();
 try{
  f.disconnectPing();assert.equal((await f.state()).ok,true);
  await f.register('completed-before-close');await f.state();await tick();
  f.b.server.hubCode.finish();await tick();await f.state();
  await f.manager.end(f.owner);
  // 新しいAIDE所有者は復旧操作なしで、新しいエージェントハブを開始できる。
  const newOwner={kind:'aide',window:f.owner.window};
  f.a.owner=newOwner;f.b.owner=newOwner;
  const manager=createProjectHub({windows:f.records,trustedEvent:e=>e,
   readState:async()=>({active:true,mode:'online',connected:true,project:{path:'fixture'}}),sessionKey:()=> 'session',
   request:f.request,tokenReader:async()=> 'fixture',targetResolver:async()=> 'http://127.0.0.1:8095',pollMs:0});
  assert.equal(f.counters.閉じる,1);
  try{
   await manager.handle(f.a,'toggle',true);
   const next=await manager.handle(f.b,'toggle',true);
   assert.equal(next.ok,true);assert.equal(next.状態,'稼働');assert.notEqual(next.id,f.initial.id);
  }finally{await manager.close();}
 }finally{await f.close();}
});

test('別AIDEへの停止拒否後も、所有AIDEの正常終了後に新規開始できる',async()=>{
 const f=await fixture(),owner={kind:'aide',window:f.owner.window};
 const a={...f.a,owner},b={...f.b,owner},records=new Map([[0,a],[1,b]]);
 const other=createProjectHub({windows:records,trustedEvent:e=>e,
  readState:async()=>({active:true,mode:'online',connected:true,project:{path:'fixture'}}),sessionKey:()=> 'session',
  request:f.request,tokenReader:async()=> 'fixture',targetResolver:async()=> 'http://127.0.0.1:8095',pollMs:0});
 try{
  await other.handle(a,'toggle',true);
  const readonly=await other.handle(b,'toggle',true);assert.equal(readonly.操作不可,true);
  assert.equal((await other.handle(a,'stop')).ok,false);
  await f.manager.end(f.owner);
  await other.handle(a,'toggle',true);
  const started=await other.handle(b,'toggle',true);
  assert.equal(started.ok,true);assert.equal(started.状態,'稼働');assert.notEqual(started.id,f.initial.id);
 }finally{await other.close();await f.close();}
});


test('独立HUBは同じAIDEの連携を開始・参照でき、Code参加者にはならない',async()=>{
 const f=await fixture();
 try{
  const hub={kind:'hub',owner:f.owner,window:f.owner.window,linkKey:'session'};f.records.set('hub',hub);
  const result=await f.manager.handle(hub,'start');assert.equal(result.ok,true);assert.equal(result.窓.length,2);assert.equal(result.self,undefined);
  assert.equal((await f.manager.handle(hub,'state')).ok,true);
  assert.equal((await f.manager.handle(hub,'toggle',true)).ok,false);
  assert.equal((await f.manager.handle({...hub,linkKey:'previous'},'state')).ok,false);
  assert.equal((await f.manager.handle({...hub,kind:'term'},'start')).ok,false);
 }finally{await f.close();}
});
