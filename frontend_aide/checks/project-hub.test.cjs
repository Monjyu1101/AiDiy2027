// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {test}=require('node:test');const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');const {createInterface}=require('node:readline');const {once}=require('node:events');const {resolve}=require('node:path');
const {createProjectHub}=require('../デスクトップ/エージェントハブ.cjs');
test('AIDE → 実SQLiteエージェントハブ → Code実行 → 結果配達、2窓開始と同一エージェントハブ再開',async()=>{
 const python=spawn(resolve('../backend_tools/.venv/Scripts/python.exe'),['-u','../backend_tools/checks/hub_fixture.py'],{env:{...process.env,PYTHONIOENCODING:'utf-8'},windowsHide:true,stdio:['pipe','pipe','inherit']});
 const pending=[];createInterface({input:python.stdout}).on('line',line=>pending.shift()(JSON.parse(line)));
 let members=[],failSync=false,claims=0;
 const request=async(_url,options)=>{
  const body=JSON.parse(options.body);if(body.operation==='同期'){if(failSync)throw Error('接続失敗の再現');members=body.data.窓;}
  if(body.operation==='取得'){
   claims++;
   const member=members.find(m=>m.id===body.data.窓),record=[...records.values()].find(r=>r.slot+1===member.番号);
   assert.equal(record.server.hubCode.held,true,'取得を待つ間も手動入力を保留する');
  }
  return new Promise(resolve=>{pending.push(result=>resolve({ok:result.ok,json:async()=>result.data}));python.stdin.write(options.body+'\n');});
 };
 const win={isDestroyed:()=>false},owner={kind:'aide',window:win},records=new Map();let finish;
 const make=(slot,provider)=>{const code={state:()=>({準備済:true,実行中:false,provider,会話ID:'conversation'+slot}),hold(value){this.held=value;},stop(){},run:()=>new Promise(resolve=>finish=resolve),deliver(id,text,conversation){this.delivered={id,text,conversation};return true;}};return{kind:'code',owner,window:win,slot,linkKey:'session',server:{hubCode:code}};};
 const a=make(0,'claude_cli'),b=make(1,'codex_cli');records.set(1,a);records.set(2,b);
 const manager=createProjectHub({windows:records,trustedEvent:e=>e,readState:async()=>({active:true,mode:'online',connected:true,project:{path:'fixture'}}),sessionKey:()=> 'session',request,tokenReader:async()=> 'fixture',targetResolver:async()=> 'http://127.0.0.1:8095',pollMs:0});
 try{
  assert.equal((await manager.handle(a,'toggle',true)).状態,'未開始');
  const initial=await manager.handle(b,'toggle',true);assert.equal(initial.状態,'稼働');
  assert.equal(claims,0,'依頼のない待機窓を取得用にロックしない');
  assert.equal(a.server.hubCode.held,false);assert.equal(b.server.hubCode.held,false);
  assert.equal((await manager.handle(a,'request',{requestId:'r1',text:'分担依頼',target:'自動',scopes:[{path:'src',mode:'write'}]})).ok,true);
  const running=await manager.handle(a,'state');assert.equal(running.依頼[0].状態,'実行中');assert.equal(running.依頼[0].宛先,initial.self);
  finish({成功:true,終了確認:true,結果:'完了結果'});await new Promise(resolve=>setImmediate(resolve));
  const ended=await manager.handle(a,'state');assert.equal(ended.依頼[0].状態,'完了');assert.ok(a.server.hubCode.delivered.text.includes('完了結果'));
  assert.equal((await manager.handle(b,'toggle',false)).状態,'待機');
  const resumed=await manager.handle(b,'toggle',true);assert.equal(resumed.id,initial.id);assert.equal(resumed.状態,'稼働');
  failSync=true;assert.equal((await manager.handle(b,'toggle',false)).ok,false);failSync=false;
  assert.equal((await manager.handle(b,'state')).enabled,true,'失敗した切替は元の状態に戻す');
  const c=make(2,'claude_cli');records.set(3,c);
  const childMember=await manager.handle(c,'toggle',true);let parentRuns=0;
  c.server.hubCode.run=async()=>({成功:true,終了確認:true,結果:'子の確認結果'});
  b.server.hubCode.run=async task=>{
   parentRuns++;
   if(task.再開本文)return{成功:true,終了確認:true,結果:'集約:'+task.再開本文};
   const response=await request('',{body:JSON.stringify({owner:'agent',ticket:task.札,operation:'依頼',data:{要求ID:'child1',宛先:childMember.self,本文:'子の確認',範囲:[{path:'child',mode:'read'}]}})});
   assert.equal(response.ok,true);return{成功:true,終了確認:true,結果:'子に委任済み'};
  };
  await manager.handle(a,'request',{requestId:'parent1',text:'親子集約',target:initial.self,scopes:[{path:'.',mode:'read'}]});
  let aggregate;
  for(let attempt=0;attempt<20;attempt++){
   const state=await manager.handle(a,'state');aggregate=state.依頼.find(t=>t.本文==='親子集約');
   if(aggregate?.状態==='完了')break;
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.equal(aggregate.状態,'完了','新しい待ち依頼がなくても、子待ちの親を自動再開する');
  assert.equal(parentRuns,2);assert.match(aggregate.結果,/子の確認結果/);
  let ticket;
  b.server.hubCode.run=task=>{ticket=task.札;throw Error('実行状態の障害 '+ticket);};
  await manager.handle(a,'request',{requestId:'r2',text:'失敗の確認',target:initial.self,scopes:[{path:'src',mode:'write'}]});
  await manager.handle(a,'state');await new Promise(resolve=>setImmediate(resolve));
  const unknown=await manager.handle(a,'state'),task=unknown.依頼.find(t=>t.本文==='失敗の確認');
  assert.equal(task.状態,'不明');assert.match(task.結果,/実行状態の障害/);assert.ok(!task.結果.includes(ticket));
 }finally{await manager.close();python.stdin.end();await once(python,'exit');}
});
