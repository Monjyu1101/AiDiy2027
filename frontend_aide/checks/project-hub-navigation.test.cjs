// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter,once}=require('node:events');
const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');
const {resolve}=require('node:path');
const {createProjectHub}=require('../デスクトップ/エージェントハブ.cjs');
const {attachNavigationHubServer,createNavigationHubClient}=require('../デスクトップ/ナビハブ通信.cjs');
const tick=()=>new Promise(done=>setImmediate(done));
function channels(){
 const parent=new EventEmitter(),child=new EventEmitter();
 for(const [from,to]of[[parent,child],[child,parent]]){from.connected=true;from.send=(message,done)=>{setImmediate(()=>to.emit('message',structuredClone(message)));done?.();};}
 return{parent,child};
}
function worker(provider){
 let finish;
 return{starts:0,stops:0,deliveries:[],held:false,
  state(){return{準備済:true,実行中:!!this.busy,provider,model:'auto',会話ID:provider};},
  hold(value){this.held=value;},stop(){this.stops++;},
  run(task){assert.equal(this.held,true);this.starts++;this.task=task;return new Promise(done=>finish=done);},
  finish(){finish({成功:true,終了確認:true,結果:'実装しました。'});},
  deliver(...args){this.deliveries.push(args);return true;}
 };
}
async function fixture(t){
 const python=spawn(resolve('../backend_tools/.venv/Scripts/python.exe'),['-u','../backend_tools/checks/hub_fixture.py'],{windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'},stdio:['pipe','pipe','inherit']});
 const exited=once(python,'exit'),pending=[];
 createInterface({input:python.stdout}).on('line',line=>pending.shift()(JSON.parse(line)));
 const request=async(_url,options)=>{const result=await new Promise(done=>{pending.push(done);python.stdin.write(options.body+'\n');});return{ok:result.ok,json:async()=>result.data};};
 const owner={kind:'aide',window:{isDestroyed:()=>false}},normal=worker('codex_cli'),embedded=worker('claude_cli');
 const code={kind:'code',slot:0,owner,linkKey:'online:1',window:{isDestroyed:()=>false},server:{hubCode:normal}};
 const navi={kind:'panel-navigation',name:'navi-window',owner,linkKey:'online:1',window:{isDestroyed:()=>!!navi.closed}};
 const records=new Map([[0,code],[1,navi]]),{parent,child}=channels();
 const diagnosis={job:{id:'diagnosis-1',status:'complete'},result:{schemaVersion:3,requestId:'diagnosis-1',checkedAt:100,items:[{id:'fix',progress:40}],nextItemId:'fix',nextPrompt:'診断した不足箇所を実装してください。'}};
 const detach=attachNavigationHubServer(parent,async({instance,session,method,data})=>{
  assert.equal(instance,'navi-1');assert.equal(session,'1');
  if(method==='diagnosis')return diagnosis;
  if(method==='deliver')return embedded.deliver(data.id,data.text,data.conversation);
  return embedded[method](data);
 });
 const client=createNavigationHubClient(child);
 const manager=createProjectHub({windows:records,trustedEvent:event=>event,readState:async()=>({active:true,mode:'online',connected:true,startedAt:1,project:{path:'fixture'}}),sessionKey:()=> 'online:1',navigationRecord:(source,name)=>source===owner&&name===navi.name?navi:null,navigationCode:client.code,request,tokenReader:async()=> 'fixture',targetResolver:async()=> 'http://127.0.0.1:8095',pollMs:0});
 const nav=(action,value)=>manager.handle(owner,'navigation',{name:navi.name,instance:'navi-1',action,value});
 t.after(async()=>{await manager.close();client.close();detach();python.stdin.end();await exited;});
 return{manager,owner,code,navi,records,normal,embedded,diagnosis,nav,child};
}
test('AIDE Navi内蔵Code＋通常Code: 手動HUB開始、診断後の手動実行、双方向の委任と結果配達',async t=>{
 const f=await fixture(t);
 assert.equal((await f.manager.handle(f.owner,'start')).ok,false,'1参加者では開始しない');
 const joined=await f.nav('state');assert.equal(joined.ok,true);assert.equal(joined.enabled,false);
 const again=await f.nav('state');assert.equal(again.self,joined.self);assert.equal(again.窓.length,2,'Naviを二重登録しない');
 f.embedded.busy=true;assert.equal((await f.manager.handle(f.owner,'start')).ok,false,'既存の実行をHUBへ重ねない');f.embedded.busy=false;
 const started=await f.manager.handle(f.owner,'start');assert.equal(started.状態,'稼働');
 assert.deepEqual(started.窓.map(m=>m.種別).sort(),['code','navi-code']);
 assert.deepEqual(started.窓.map(m=>m.名称).sort(),['Code 1','Navi 1']);
 assert.equal(f.normal.starts+f.embedded.starts,0,'HUB開始や診断完了だけでは実行しない');
 const input={requestId:'diagnosis-1',checkedAt:100,target:'自動'};
 assert.equal((await f.nav('diagnosis',{...input,checkedAt:99})).ok,false,'古い診断は送らない');
 f.diagnosis.job.status='running';assert.equal((await f.nav('diagnosis',input)).ok,false);f.diagnosis.job.status='complete';
 const sent=await f.nav('diagnosis',input);assert.equal(sent.ok,true);assert.equal(sent.依頼.length,1);
 assert.equal(sent.依頼[0].元,joined.self,'Naviの診断依頼はNaviが司令側');
 const replay=await f.nav('diagnosis',input);assert.equal(replay.ok,true);assert.equal(replay.依頼.length,1,'連打でも診断1件を重複実行しない');
 await f.manager.handle(f.owner,'state');await tick();assert.equal(f.normal.starts,1);assert.equal(f.embedded.starts,0);
 assert.equal(f.normal.task.本文,f.diagnosis.result.nextPrompt);
 f.normal.finish();await tick();await f.manager.handle(f.owner,'state');await f.manager.handle(f.owner,'state');
 assert.equal(f.embedded.deliveries.length,1,'Naviの内蔵Codeにも結果を配達');
 const back=await f.manager.handle(f.code,'request',{requestId:'reverse',text:'Navi側のCodeで確認',target:joined.self,scopes:[{path:'review',mode:'read'}]});assert.equal(back.ok,true);
 await f.manager.handle(f.owner,'state');await tick();assert.equal(f.embedded.starts,1,'通常CodeからNavi内蔵Codeへも委任できる');
 const stopped=await f.manager.handle(f.owner,'stop');assert.equal(stopped.ok,true);assert.ok(f.embedded.stops>0);
 f.embedded.finish();await tick();await f.manager.handle(f.owner,'state');
});
test('Navi 1と通常Code 2窓は3参加者として番号と司令元を区別する',async t=>{
 const f=await fixture(t),second=worker('claude_cli');
 f.records.set(2,{...f.code,slot:1,server:{hubCode:second}});
 const joined=await f.nav('state');assert.equal(joined.窓.length,3);
 const started=await f.manager.handle(f.owner,'start');
 assert.equal(started.ok,true);assert.equal(started.窓.length,3);
 assert.deepEqual(started.窓.map(m=>m.名称).sort(),['Code 1','Code 2','Navi 1']);
 const target=started.窓.find(m=>m.名称==='Code 2').id;
 const sent=await f.nav('diagnosis',{requestId:'diagnosis-1',checkedAt:100,target});
 assert.equal(sent.ok,true);assert.equal(sent.依頼[0].元,joined.self);assert.equal(sent.依頼[0].宛先,target);
 await f.manager.handle(f.owner,'state');await tick();second.finish();await tick();
 await f.manager.handle(f.owner,'state');await f.manager.handle(f.owner,'state');
});

test('Naviの重複ID・別窓・閉鎖済み窓は参加できず、閉じると参加数を減らす',async t=>{
 const f=await fixture(t);await f.nav('state');await f.manager.handle(f.owner,'start');
 const bad=await f.manager.handle(f.owner,'navigation',{name:'other',instance:'navi-1',action:'state'});assert.equal(bad.ok,false);
 const duplicate={...f.navi,name:'duplicate'};f.records.set(2,duplicate);
 assert.equal((await f.nav('state')).ok,false);f.records.delete(2);
 f.navi.closed=true;
 assert.equal((await f.nav('state')).ok,false);
 const waiting=await f.manager.handle(f.owner,'state');assert.equal(waiting.窓.length,1);assert.equal(waiting.状態,'待機');
});
test('Navi専用IPC: 実行待ちでも停止を送り、切断時は保留要求を失敗させる',async()=>{
 const {parent,child}=channels();let finish,stops=0;
 const detach=attachNavigationHubServer(parent,({method})=>method==='run'?new Promise(done=>finish=done):method==='stop'?++stops:{準備済:true});
 const client=createNavigationHubClient(child),code=client.code('navi-1','1');
 try{
  const run=code.run({});await tick();await tick();await code.stop();assert.equal(stops,1);
  finish({成功:true});assert.equal((await run).成功,true);
  const lost=code.run({});const rejected=assert.rejects(lost,/接続が終了/);await tick();child.emit('disconnect');await rejected;
 }finally{client.close();detach();}
});

test('Navi専用IPC: 実Node子プロセスとの接続で実行・停止・配達を中継する',async()=>{
 const bridge=require.resolve('../デスクトップ/ナビハブ通信.cjs');
 const source=`const {attachNavigationHubServer}=require(${JSON.stringify(bridge)});let finish;attachNavigationHubServer(process,({method,data})=>{if(method==='state')return{準備済:true,provider:'fixture_cli'};if(method==='run')return new Promise(resolve=>finish=resolve);if(method==='stop'){finish?.({成功:false,終了確認:true,結果:'停止済み'});return true;}if(method==='deliver')return data.id==='delivery';});process.on('disconnect',()=>process.exit(0));`;
 const child=spawn(process.execPath,['-e',source],{windowsHide:true,stdio:['ignore','ignore','inherit','ipc']}),exited=once(child,'exit');
 const client=createNavigationHubClient(child),code=client.code('navi-1','1');
 try{
  assert.equal((await code.state()).provider,'fixture_cli');
  const run=code.run({本文:'試験'});await code.state();await code.stop();assert.equal((await run).終了確認,true);
  assert.equal(await code.deliver('delivery','結果','conversation'),true);
 }finally{client.close();child.disconnect();await exited;}
});

test('HUB開始前のNavi状態照会中に全停止したら、遅い開始は参加者を再有効化しない',async t=>{
 const f=await fixture(t);await f.nav('state');
 let entered,release;const waiting=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const state=f.embedded.state.bind(f.embedded);let first=true;
 f.embedded.state=()=>{if(!first)return state();first=false;entered();return gate.then(state);};
 const starting=f.manager.handle(f.owner,'start');await waiting;
 const stopping=f.manager.handle(f.owner,'stop');release();
 const [started,stopped]=await Promise.all([starting,stopping]);
 assert.equal(started.ok,false,'停止より前に送った開始要求は取り消す');assert.equal(stopped.ok,true);
 const final=await f.manager.handle(f.owner,'state');assert.notEqual(final.状態,'稼働');assert.equal(final.窓.some(m=>m.有効),false);
 const restarted=await f.manager.handle(f.owner,'start');assert.equal(restarted.ok,true);assert.equal(restarted.状態,'稼働','停止完了後の明示的な再開は許可する');
});
