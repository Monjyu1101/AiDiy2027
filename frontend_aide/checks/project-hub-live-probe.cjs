// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const assert=require('node:assert/strict');
const {app,BrowserWindow}=require('electron');
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const dir=process.env.AIDIY_HUB_LIVE_EVIDENCE;
if(!dir)throw Error('明示実行用ランチャーから起動してください。');
const evaluate=(w,source)=>w.webContents.executeJavaScript(source,true);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,label,ms=120000){const end=Date.now()+ms;while(Date.now()<end){if(await check())return;await sleep(500);}throw Error('確認期限: '+label);}
const codes=()=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&/^AiDiy AIDE \/ Code \d+$/.test(w.getTitle())).sort((a,b)=>Number(a.getTitle().match(/\d+$/)[0])-Number(b.getTitle().match(/\d+$/)[0]));
const hub=(w,action,value)=>evaluate(w,`window.aidiyWindow.projectHub(${JSON.stringify(action)},${JSON.stringify(value)})`);
let running=false,owner,latest,finished=false;
const trace=[];
function record(value){trace.push({at:new Date().toISOString(),...value});writeFileSync(join(dir,'trace.json'),JSON.stringify(trace,null,2));console.log(JSON.stringify(value));}
async function capture(w,name){writeFileSync(join(dir,name+'.png'),(await w.webContents.capturePage()).toPNG());}
async function setProvider(w,provider){
 await until(()=>evaluate(w,`!!document.querySelector('.composer-meta button:not(:disabled)')`),'モデルボタン');
 // 初回接続の状態通知でモデル窓が閉じた場合は、利用可能になった実ボタンから開き直す。
 await until(()=>evaluate(w,`{if(!document.querySelector('dialog.model-dialog'))document.querySelector('.composer-meta button:not(:disabled)')?.click();document.querySelector('dialog.model-dialog select')?.querySelector('option[value="${provider}"]')!=null}`),'プロバイダ '+provider);
 record({kind:'providers',window:w.getTitle(),options:await evaluate(w,`[...document.querySelector('dialog.model-dialog select').options].map(x=>({id:x.value,label:x.textContent}))`)});
 await evaluate(w,`{const s=document.querySelector('dialog.model-dialog select');s.value=${JSON.stringify(provider)};s.dispatchEvent(new Event('change',{bubbles:true}));}`);
 await until(()=>evaluate(w,`[...document.querySelectorAll('dialog.model-dialog button')].some(b=>b.textContent.trim()==='選択する'&&!b.disabled)`),'モデル適用');
 await evaluate(w,`[...document.querySelectorAll('dialog.model-dialog button')].find(b=>b.textContent.trim()==='選択する').click()`);
 await until(async()=>{const s=await hub(w,'state');return s.ok&&s.窓.some(m=>m.id===s.self&&m.provider===provider&&m.準備済);},'モデル接続 '+provider);
}
app.on('browser-window-created',(_,w)=>{
 if(running)return;running=true;owner=w;
 w.webContents.once('did-finish-load',async()=>{
  try{
   await until(()=>evaluate(w,`!!document.querySelector('.aide-start-actions button:not(:disabled)')`),'AIDE起動');
   await until(()=>evaluate(w,`{const b=document.querySelector('.aide-start-actions button:not(:disabled)');if(b)b.click();!!document.querySelector('.aide-toolbar-right')}`),'接続利用',300000);
   // 現行の連携はHUBの起動中だけ有効。参加者より先に実HUBを開始する。
   const openedHub=await evaluate(w,`window.aidiyWindow.openApp('hub')`);
   assert.equal(openedHub.ok,true,openedHub.error);
   await until(async()=>{const s=await hub(w,'state');return s.ok&&s.起動中;},'HUB起動通知');
   record({kind:'hub-opened'});
   w.minimize();
   for(let n=1;n<=4;n++){
    for(let attempt=0;attempt<3&&codes().length<n;attempt++){
     const r=await evaluate(w,`window.aidiyWindow.openApp('code')`);record({kind:'open',number:n,ok:r.ok,error:r.error});
     if(!r.ok)await sleep(10000);
    }
    await until(()=>codes().length===n,'Code '+n);
    await until(()=>evaluate(codes()[n-1],`!!document.querySelector('.hub-controls input')`),'エージェントハブUI '+n);
    record({kind:'window-ready',number:n});
   }
   const [source,parent,backend,frontend]=codes();
   for(const c of codes()){
    await until(async()=>{const r=await hub(c,'toggle',true);record({kind:'toggle',window:c.getTitle(),ok:r.ok,error:r.error,state:r.状態});return r.ok;},'連携オン');
   }
   await setProvider(parent,'claude_cli');await setProvider(backend,'codex_cli');await setProvider(frontend,'claude_cli');
   latest=await hub(source,'state');assert.equal(latest.状態,'稼働');record({kind:'members',members:latest.窓});
   await capture(source,'source-ready');await capture(parent,'parent-ready');
   const burstStart=Date.now();const burst=await Promise.all(Array.from({length:100},(_,i)=>hub(codes()[i%4],'state')));assert.ok(burst.every(r=>r.ok));record({kind:'read-burst',count:100,elapsedMs:Date.now()-burstStart});
   const parentId=latest.窓.find(m=>m.番号===2).id;
   const request=`修正版のエージェントハブオーケストレーションを実際のCLIで確認します。あなたは親担当です。読み取りだけで行い、ファイル変更、設定変更、試験実行、追加委譲は禁止です。hub_membersの後にhub_planを1回呼び、依存なしで2件を並列委譲してください。番号3のCodexにはbackend_tools/checks/test_project_hub.pyとtest_project_hub_stress.pyだけを読み、取得の再送・停止・元依頼の引継ぎ・16ワーカー負荷試験の有無を300字以内で報告させます。番号4のClaudeにはfrontend_aide/checks/project-hub-faults.test.cjsとchild-process-monitor.test.cjsだけを読み、応答喪失・停止優先・100窓照会・子窓監視の試験の有無を300字以内で報告させます。双方scopes:[{path:'.',mode:'read'}]。計画登録後は番を終えてください。子の完了後に再開したら、元の依頼に従い、必ず300字以内の最終報告にまとめてください。表は不要です。試験実行結果ではなく静的確認と明記し、確認したファイル名を必ず含めてください。`;
   const registered=await hub(source,'request',{requestId:'live-review-'+Date.now(),target:parentId,text:request,scopes:[{path:'.',mode:'read'}]});assert.equal(registered.ok,true,JSON.stringify(registered));
   record({kind:'requested'});
   let previous='';
   await until(async()=>{
    const snapshot=await hub(source,'state');if(!snapshot.ok){record({kind:'poll-retry',error:snapshot.error});return false;}latest=snapshot;
    const state=latest.依頼.map(t=>({id:t.id,parent:t.親,target:t.宛先,state:t.状態,reason:t.理由,run:t.実行ID}));
    const key=JSON.stringify(state);if(key!==previous){record({kind:'tasks',tasks:state});previous=key;}
    writeFileSync(join(dir,'board.json'),JSON.stringify(latest,null,2));
    return latest.依頼.length&&latest.依頼.filter(t=>!t.親).every(t=>['完了','失敗','取消'].includes(t.状態));
   },'実CLI連携調査',1500000);
   await sleep(3000);latest=await hub(source,'state');writeFileSync(join(dir,'board.json'),JSON.stringify(latest,null,2));
   for(let i=0;i<codes().length;i++)await capture(codes()[i],'code-'+(i+1)+'-result');
   await evaluate(source,`document.querySelector('.hub-controls .hub-member-button').click()`);await sleep(500);await capture(source,'board-result');
   const roots=latest.依頼.filter(t=>!t.親),children=latest.依頼.filter(t=>t.親);
   record({kind:'finished',roots:roots.map(t=>({state:t.状態,result:t.結果,delivered:t.配達済})),children:children.length});
   assert.equal(children.length,2,'2件の自動分担');assert.ok(latest.依頼.every(t=>t.状態==='完了'),'全件完了');assert.ok(roots.every(t=>t.配達済),'元会話へ返却');
   const overlap=trace.some(x=>x.kind==='tasks'&&x.tasks.filter(t=>t.parent&&t.state==='実行中').length===2);assert.ok(overlap,'子CLIの同時実行');
   const soakMs=Number(process.env.AIDIY_HUB_SOAK_MS||0),soakStart=Date.now();let reads=0,worstMonitorMs=0;
   while(Date.now()-soakStart<soakMs){
    const current=await hub(source,'state');assert.equal(current.ok,true);assert.ok(current.依頼.every(t=>t.状態==='完了'));
    const before=Date.now(),monitor=await evaluate(w,'window.aidiyWindow.childWindows()');worstMonitorMs=Math.max(worstMonitorMs,Date.now()-before);assert.equal(monitor.unknownApps?.length||0,0);
    reads++;await sleep(1000);
   }
   record({kind:'soak',elapsedMs:Date.now()-soakStart,reads,worstMonitorMs});
   finished=true;record({kind:'passed',parallel:true});
  }catch(error){record({kind:'error',error:error.stack});if(latest)writeFileSync(join(dir,'board.json'),JSON.stringify(latest,null,2));for(let i=0;i<codes().length;i++){await capture(codes()[i],'error-'+(i+1)).catch(()=>{});}}
  // 結果の画面を残す。手動終了で本番の終了処理が実行される。
  process.send?.({liveHubFinished:true,passed:finished,evidence:dir});
  if(process.env.AIDIY_HUB_CLOSE_AFTER_TEST==='1'||!latest?.依頼?.length){await evaluate(w,'window.aidiyWindow.endSession()').catch(()=>{});app.quit();}
 });
});
require('../desktop.cjs');
