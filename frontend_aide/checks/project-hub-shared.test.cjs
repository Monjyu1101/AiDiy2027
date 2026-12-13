// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline');
const {mkdtempSync,mkdirSync,rmSync}=require('node:fs'),{tmpdir}=require('node:os'),{join}=require('node:path');
const {hubPython,hubFixture}=require('./hub-python.cjs');
const {createProjectHub}=require('../デスクトップ/エージェントハブ.cjs');
const tick=()=>new Promise(r=>setImmediate(r));
test('別プロセス相当のHUB・AIDE Code・単独Code・単独Naviが実HTTPで既定オフ、復元・明示連携で実行・配達・停止する', {timeout:45000},async t=>{
 const folder=mkdtempSync(join(tmpdir(),'aidiy-shared-http-'));
 let python,closed;
 t.after(async()=>{
  // Windows で試験DBのハンドルが解放されてから、今回作ったフォルダだけを消す。
  python?.kill();
  await closed;
  rmSync(folder,{recursive:true,force:true,maxRetries:5,retryDelay:100});
 });
 python=spawn(hubPython,['-B','-u',hubFixture('hub_http_fixture.py'),folder],{windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'},stdio:['ignore','pipe','inherit']});
 closed=new Promise(resolve=>python.once('close',resolve));
 const lines=createInterface({input:python.stdout});
 const [line]=await Promise.race([once(lines,'line'),once(python,'close').then(([code])=>{
  throw new Error(`HUB HTTP試験サーバーが起動前に終了しました (code=${code})`);
 })]);
 const {url}=JSON.parse(line);const clients=[];
 for(let i=0;i<50;i++){try{await fetch(url+'/docs');break;}catch{await new Promise(r=>setTimeout(r,100));}}
 const makeCode=()=>{let done;return{starts:0,stops:0,delivered:[],state:()=>({準備済:true,実行中:false,provider:'fixture',会話ID:'original'}),hold(){},run(t){this.starts++;this.task=t;return new Promise(r=>done=r);},finish(){done({成功:true,終了確認:true,結果:'HTTP経由の回答'});},stop(){this.stops++;done?.({成功:false,終了確認:true,結果:'停止済'});},deliver(id,text,conversation){this.delivered.push({id,text,conversation});return true;},diagnosis:()=>({result:{schemaVersion:3,requestId:'d1',checkedAt:10,nextPrompt:'診断から依頼',nextItemId:'x',items:[{id:'x',progress:0}]}})};};
 function client(kind,project=folder){
  const records=new Map(),window={isDestroyed:()=>false},owner={kind,window},code=makeCode();
  const record=kind==='aide'?{kind:'code',owner,window,slot:0,linkKey:'online:1',server:{hubCode:code}}:owner;
  if(kind==='code')record.server={hubCode:code};
  records.set(1,owner);if(record!==owner)records.set(2,record);
  const manager=createProjectHub({shared:true,windows:records,trustedEvent:e=>e,readState:async()=>({active:true,mode:'online',connected:true,startedAt:1,project:{path:project}}),sessionKey:()=> 'online:1',targetResolver:async()=>url,pollMs:0,...(kind==='navi'?{navigationCode:()=>code}:{})});
  const call=(action,value)=>manager.handle(record,kind==='navi'?'navigation':action,kind==='navi'?{instance:'navi-3',action,value}:value);
  const c={owner,record,manager,code,call};clients.push(c);return c;
 }
 try{
  const hub=client('hub'),aide=client('aide'),code=client('code'),navi=client('navi');
  assert.equal((await code.call('state')).状態,'未開始');
  const initial=await hub.call('start');assert.equal(initial.ok,true,initial.error);assert.equal(initial.状態,'待機');
  const invalid=await fetch(url+'/aidiy_agents_hub_control/control',{method:'POST',
   headers:{'content-type':'application/json'},
   body:JSON.stringify({project:folder,owner:'bad-fixture',operation:'参加同期',data:{窓:[null]}})});
  assert.equal(invalid.status,409);
  assert.match((await invalid.json()).detail,/参加する窓が不正/);
  for(const c of [aide,code,navi]){
   const before=await c.call('state');assert.equal(before.ok,true,before.error);
   assert.equal(before.linkEnabled,false);assert.equal(before.enabled,false);
   assert.equal(c.manager.captureLink(c.record),false);
  }
  assert.equal((await hub.call('start')).窓.every(m=>!m.有効),true,'HUBを開き直しても一律オンにしない');
  await aide.manager.restoreLink(aide.record,true,()=>{});
  assert.equal(aide.manager.captureLink(aide.record),true);
  const a=await aide.call('state');assert.equal(a.enabled,true);
  const b=await code.call('toggle',true);assert.equal(b.状態,'稼働');assert.equal(b.linkEnabled,true);assert.equal(b.enabled,true);
  assert.equal(code.manager.captureLink(code.record),true);
  const n=await navi.call('toggle',true);assert.equal(n.ok,true,n.error);assert.equal(n.窓.length,3);
  assert.deepEqual(n.窓.map(m=>m.名称).sort(),['AIDE / Code 1','Code 2','Navi 3']);
  await navi.manager.restoreLink(navi.record,false,()=>{});
  assert.equal((await navi.call('state')).linkEnabled,false);
  await navi.manager.restoreLink(navi.record,true,()=>{});
  assert.equal((await navi.call('state')).enabled,true);
  const otherPath=join(folder,'other');mkdirSync(otherPath);assert.equal((await client('code',otherPath).call('state')).状態,'未開始');
  const req=await aide.call('request',{requestId:'one',target:b.self,text:'別プロセスへ依頼',scopes:[{path:'.',mode:'read'}]});assert.equal(req.ok,true,req.error);
  await code.call('state');await tick();assert.equal(code.code.starts,1);
  code.code.finish();await tick();await code.call('state');await aide.call('state');
  assert.equal(aide.code.delivered.length,1);assert.equal(aide.code.delivered[0].conversation,'original');
  const root=await code.call('rootInput',{requestId:'root-test',text:'同じ窓から挨拶を委任',conversationId:'original'});
  assert.equal(root.ok,true,root.error);assert.ok(root.rootTaskId);assert.equal(root.rootTaskState,'順番待ち');
  assert.ok(!JSON.stringify(root).includes('札'));
  await code.call('state');await tick();assert.equal(code.code.starts,2);
  assert.equal(code.code.task.起点入力,true);assert.equal(code.code.task.元会話,'original');
  code.code.finish();await tick();await code.call('state');
  assert.equal(code.code.delivered.length,0,'元会話に同じ成功応答を二重配達しない');
  assert.equal((await navi.call('diagnosis',{requestId:'d1',checkedAt:10,target:a.self})).ok,true);
  await aide.call('state');await tick();assert.equal(aide.code.starts,1);
  await hub.manager.close();await aide.call('state');await tick();
  const stopped=await aide.call('state');assert.equal(stopped.起動中,false);assert.equal(stopped.enabled,false);assert.ok(aide.code.stops>0);
  await code.call('state');assert.equal(code.code.starts,2,'HUB停止後の通知で再実行しない');
  const reopened=client('hub');
  assert.equal((await reopened.call('start')).ok,true);
  const history=await reopened.call('history',{offset:0});
  assert.equal(history.ok,true,history.error);
  assert.ok(history.依頼.some(t=>t.結果==='HTTP経由の回答'&&t.状態==='完了'));
  assert.equal((await code.call('history',{offset:0})).ok,false,'履歴IPCはHUB窓専用');
  assert.deepEqual((await client('hub',otherPath).call('history',{offset:0})).依頼,[]);
 }finally{await Promise.all(clients.map(c=>c.manager.close()));}
});
