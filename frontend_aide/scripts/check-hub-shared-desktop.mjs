// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {testConnection} from '../checks/hub-connection.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import hubTest from '../checks/hub-python.cjs';
import {startDevelopment} from '../server.mjs';
import {electronExecutable} from '../viewer/launch-options.mjs';
import {attachNavigationHubServer} from '../デスクトップ/ナビハブ通信.cjs';
const root=fileURLToPath(new URL('..',import.meta.url)),output=join(root,'../temp/hub-shared-desktop');mkdirSync(output,{recursive:true});
const project=mkdtempSync(join(output,'project-')),clients=[];writeFileSync(join(project,'sample.txt'),'単独HUB連携の表示試験\n');
const database=mkdtempSync(join(output,'database-'));
const python=spawn(hubTest.hubPython,['-u',hubTest.hubFixture('hub_http_fixture.py'),database],{windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'},stdio:['ignore','pipe','inherit']});
const pythonExit=once(python,'exit'),lines=createInterface({input:python.stdout}),[line]=await once(lines,'line'),{url}=JSON.parse(line);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(check,label){for(let i=0;i<100;i++){const result=await check();if(result)return result;await sleep(200);}throw Error(label+'の待機上限');}
async function open(kind){
 // Coreの常駐状態から切り離し、HUBは専用HTTPと一時DBに接続する。
 const connection=kind==='aide'?testConnection(project):undefined;
 const server=await startDevelopment(project,{kind,connection});
 const env={...process.env,AIDIY_DEVELOPMENT_KIND:kind,AIDIY_DEVELOPMENT_URL:server.url,AIDIY_DEVELOPMENT_PROJECT:project,AIDIY_DEVELOPMENT_NEW_WINDOW:'1',AIDIY_FIXTURE_HUB_URL:url,AIDIY_FIXTURE_HUB_OUTPUT:output};delete env.ELECTRON_RUN_AS_NODE;
 const child=spawn(electronExecutable(),[join(root,'checks/hub-shared-desktop.cjs')],{env,windowsHide:false,stdio:['ignore','pipe','pipe','ipc']});
 child.stdout.on('data',v=>process.stdout.write(v));child.stderr.on('data',v=>process.stderr.write(v));
 const exited=once(child,'exit');let serial=0;const pending=new Map();
 const shown=new Promise((resolve,reject)=>{child.on('message',m=>{if(m.windowShown)resolve();if(m.channel==='hub-display-test'){const p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.ok?p.resolve(m.value):p.reject(Error(m.error));}}});child.once('exit',code=>reject(Error(kind+'が表示前に終了:'+code)));});
 if(['aide','code','navi'].includes(kind))attachNavigationHubServer(child,data=>server.navigationHub(data));
 const c={kind,child,server,exited,call(action){return new Promise((resolve,reject)=>{const id=++serial;const timer=setTimeout(()=>{pending.delete(id);reject(Error(kind+':'+action+'の応答なし'));},20000);pending.set(id,{resolve,reject,timer});child.send({channel:'hub-display-test',id,action});});}};
 clients.push(c);await shown;console.log('表示: '+kind);return c;
}
try{
 await until(async()=>{try{return(await fetch(url+'/docs')).ok;}catch{return false;}},'隔離HTTP');
 const hub=await open('hub');
 let lastHub;
 try{await until(async()=>{lastHub=await hub.call('state');return lastHub.ok&&lastHub.起動中;},'単独HUB起動通知');}
 catch(error){console.log(JSON.stringify({lastHub,screen:await hub.call('capture')}));throw error;}
 const initial=await hub.call('capture');assert.equal(initial.title,'AiDiy HUB');assert.ok(Math.abs(initial.bounds.width-600)<=1);
 assert.deepEqual(await hub.call('tabs'),['AI状況','依頼','履歴']);
 const code=await open('code'),navi=await open('navi'),aide=await open('aide');
 await until(()=>aide.call('connect'),'AIDE接続ボタン');
 await until(()=>aide.call('ready'),'AIDE接続完了');
 const opened=await aide.call('code');assert.equal(opened.ok,true,opened.error);await aide.call('navi');
 const unlinked=await until(async()=>{const s=await hub.call('state');return s.窓.length===4?s:false;},'Code/Navi 4窓を検出');
 assert.ok(unlinked.窓.every(m=>!m.有効),'起動時は全窓が連携オフ');
 for(const c of [code,navi,aide])assert.ok(await c.call('enable-links')>0);
 let snapshot;
 try{snapshot=await until(async()=>{lastHub=await hub.call('state');return lastHub.ok&&lastHub.窓.length===4&&lastHub.窓.every(m=>m.有効)?lastHub:false;},'AIDEと単独のCode/Navi 4明細');}
 catch(error){console.log(JSON.stringify({lastHub}));for(const c of clients)console.log(JSON.stringify({kind:c.kind,...await c.call('capture')}));throw error;}
 assert.equal(snapshot.状態,'稼働');assert.equal(snapshot.窓.filter(m=>m.名称.startsWith('AIDE / ')).length,2);
 await until(async()=>{const text=await hub.call('text');return text.includes('4 / 4')&&text.includes('AIDE / Navi 1');},'HUB本文の4明細描画');
 for(const c of clients)await c.call('capture');
 writeFileSync(join(output,'result.json'),JSON.stringify({initial,snapshot,project},null,2));
 // SVの最低枚数を満たし、HUB・Code・Naviの連携状態を同じプロジェクトに保存。
 const panel=await aide.call('hub');assert.ok(panel.ok,panel.error);
 await until(async()=> (await aide.call('layout')).count>=3,'保存対象の3窓');
 const saved=await aide.call('save');assert.ok(saved.ok,saved.error);
 // AIDE終了は単独HUBと単独Code/Naviを止めない。
 aide.child.send({channel:'hub-display-test',action:'close'});await aide.exited;await aide.server.close();
 let remaining,lastRemaining;
 try{remaining=await until(async()=>{lastRemaining=await hub.call('state');return lastRemaining.窓.length===2?lastRemaining:false;},'AIDE退出後の単独2明細');}
 catch(error){console.log(JSON.stringify({lastRemaining}));throw error;}
 assert.equal(remaining.状態,'稼働');
 const restarted=await open('aide');
 await until(()=>restarted.call('connect'),'再起動後の接続ボタン');
 await until(()=>restarted.call('ready'),'再起動後の接続');
 const layout=await restarted.call('layout');
 assert.equal(layout.count,0,'通常起動で勝手に復元しない');
 assert.equal(layout.saved,true);
 const loaded=await restarted.call('load');assert.ok(loaded.ok,loaded.error);
 const restored=await until(async()=>{
  const s=await hub.call('state');
  return s.窓.length===4&&s.窓.every(m=>m.有効)&&s.窓.filter(m=>m.名称.startsWith('AIDE / ')).length===2?s:false;
 },'再起動後にLDでCode・Naviの連携を復元');
 assert.equal((await restarted.call('layout')).count,3);
 restarted.child.send({channel:'hub-display-test',action:'close'});await restarted.exited;
 await until(async()=> (await hub.call('state')).窓.length===2,'再退出後に単独2窓のみ');
 hub.child.send({channel:'hub-display-test',action:'close'});await hub.exited;
 const stopped=await until(async()=>{const s=await code.call('state');return s.ok&&!s.enabled&&!s.起動中?s:false;},'最後のHUB終了による連携解除');
 writeFileSync(join(output,'lifecycle.json'),JSON.stringify({remaining,restored,stopped},null,2));console.log('PASS: 単独HUB / AIDE Code・Navi / 単独Code・Navi、4明細、AIDE退出後継続、再起動とSV・LD、HUB終了で解除');
}finally{
 for(const c of clients){if(c.child.exitCode===null){c.child.send({channel:'hub-display-test',action:'close'});await Promise.race([c.exited,sleep(8000)]);if(c.child.exitCode===null)c.child.kill();}await c.server.close();}
 python.kill();await pythonExit;lines.close();
}
