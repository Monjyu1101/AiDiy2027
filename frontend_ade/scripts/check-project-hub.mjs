// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {spawn,execFile} from 'node:child_process';
import {once} from 'node:events';
import {build} from 'esbuild';
import {parse,compileScript} from '@vue/compiler-sfc';
import WebSocket from 'ws';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'aidiy-hub-ui-'));
const output=join(root,'temp/project-hub-check');mkdirSync(output,{recursive:true});
const source=`import {createApp,h} from 'vue';import Hub from './src/components/コード/エージェントハブ.vue';import Status from './src/components/共通表示/状態バー.vue';import App from './src/App.vue';import Navi from './src/components/開発スペース/Naviパネル.vue';
const board={ok:true,状態:'稼働',self:'1',enabled:true,窓:[{id:'1',番号:1,有効:true,provider:'claude_cli'},{id:'2',番号:2,有効:true,実行中:true,provider:'codex_cli'}],依頼:[{id:'task',状態:'実行中',宛先:'2',本文:'APIと画面を分担して実装してください。',範囲:[{path:'frontend_ade/',mode:'write'}],理由:'開始可能な連携窓へ割当'}],掲示:[]};
window.__hubTest={board,failToggle:false,rejectState:false};
const ade=location.search==='?ade',navi=location.search==='?navi',project={name:'ハブ確認',path:'C:/fixture/project'};
window.__errors=[];addEventListener('error',e=>window.__errors.push(e.message));addEventListener('unhandledrejection',e=>window.__errors.push(String(e.reason)));
window.__hubTest.runs=0;window.__hubTest.diagnosed=false;window.__hubTest.currentGoal='';
if(navi){window.name='navi-window';board.状態='未開始';board.enabled=false;board.依頼=[];board.窓[0].名称='Navi 1 / Code';board.窓[1].名称='Code 1';board.窓.forEach(m=>m.有効=false);}
if(ade||navi)window.fetch=async(url,options={})=>({ok:true,json:async()=>{
 if(String(url)==='/api/connection')return{active:true,mode:'online',connected:true,startedAt:1,project};
 if(String(url).startsWith('/api/navigation/code'))return{url:'/panels/code/navi-1/'};
 if(String(url).startsWith('/api/navigation?')){
  if(options.method==='POST'){window.__hubTest.diagnosed=true;window.__hubTest.currentGoal=JSON.parse(options.body).goal;return{job:{id:'diagnosis-1',status:'running'}};}
  return{availability:{available:true},selection:{provider:'claude_cli',model:'auto'},job:window.__hubTest.diagnosed?{id:'diagnosis-1',status:'complete'}:null,result:window.__hubTest.diagnosed?{schemaVersion:3,requestId:'diagnosis-1',checkedAt:100,goal:window.__hubTest.currentGoal,overall:{progress:40,reason:'不足箇所を確認しました'},items:[{id:'fix',name:'実装の不足を修正',progress:40,reason:'実装とテストの追加が必要',weight:100,weightReason:'今回の作業'}],nextItemId:'fix',nextPrompt:'診断した不足箇所を実装し、関連テストで確認してください。'}:null};
 }
 return{available:false};
}});
window.aidiyWindow={childWindows:async()=>({runningApps:[]}),allDisplays:async()=>({ok:true,active:false}),onAllDisplaysChanged:fn=>{window.__hubTest.allChanged=fn;return()=>{};},projectHub:async(action,value)=>{
 if(action==='navigation'){action=value.action;value=value.value;}
 if(action==='start'){board.状態='稼働';board.enabled=true;board.窓.forEach(m=>m.有効=true);}
 if(action==='diagnosis'){window.__hubTest.target=value.target;window.__hubTest.runs++;board.依頼=[{id:'sent',元:'1',宛先:value.target,状態:'完了',本文:'診断した不足箇所の実装',結果:'通常Codeで実装・確認しました。',範囲:[{path:'.',mode:'write'}]}];}
 if(action==='state'&&window.__hubTest.rejectState)throw Error('通信が切れました');
 if(action==='toggle'){if(window.__hubTest.failToggle)return{ok:false,error:'連携設定に失敗しました'};board.enabled=value;}
 return structuredClone(board);
}};createApp(navi?{render:()=>h(Navi,{instance:'navi-1',startedAt:1,project})}:ade?{render:()=>h(App,{config:{kind:'ade',project}})}:{render:()=>h(Status,{title:'AiDiy ADE / Code 1',connected:true,status:'接続済'}, {'connection-tools':()=>h(Hub,{prompt:'APIと画面を分担して実装してください。'})})}).mount('#app');`;
const bundle=await build({stdin:{contents:source,resolveDir:root},bundle:true,write:false,format:'iife',plugins:[{name:'vue',setup(b){b.onLoad({filter:/パネル別窓\.js$/},()=>({contents:"export function createPanelWindow(options){return {async pin(){options.changed(true);},close(){},dismiss(){options.closed();}}}"}));b.onLoad({filter:/\.vue$/},args=>{if(!['App.vue','Naviパネル.vue','ナビ実行ボタン.vue','エージェントハブ.vue','状態バー.vue','起動メニュー.vue'].includes(args.path.split(/[\\/]/).at(-1)))return{contents:'export default {render(){return null;}}',resolveDir:dirname(args.path)};const {descriptor}=parse(readFileSync(args.path,'utf8'));const compiled=compileScript(descriptor,{id:args.path,inlineTemplate:true});return{contents:compiled.content+`\n{const s=document.createElement('style');s.textContent=${JSON.stringify(descriptor.styles.map(s=>s.content).join('\n'))};document.head.append(s);}`,resolveDir:dirname(args.path)};});}}]});
const server=createServer((req,res)=>{if(['/development/sending.png','/development/abort.png'].includes(req.url))return res.writeHead(200,{'content-type':'image/png'}).end(readFileSync(join(root,'dist',req.url.split('/').at(-1))));if(req.url==='/style.css')return res.writeHead(200,{'content-type':'text/css'}).end(readFileSync(join(root,'src/style.css'),'utf8'));if(req.url==='/app.js')return res.writeHead(200,{'content-type':'application/javascript'}).end(bundle.outputFiles[0].text);res.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>body{margin:0;background:#10141c;color:white}*{box-sizing:border-box}</style><div id="app"></div><script src="/app.js"></script>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-extensions','--no-first-run','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{windowsHide:true,stdio:'ignore'});
let chromeStopped=false;
const chromeExited=once(chrome,'exit').then(()=>{chromeStopped=true;});
let socket,send;const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){for(let i=0;i<160;i++){try{const value=await fn();if(value)return value;}catch{}await pause(50);}throw Error('UI timeout');}
try{
 const port=await until(()=>readFileSync(join(temp,'DevToolsActivePort'),'utf8').split('\n')[0]);
 const target=(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page');
 socket=new WebSocket(target.webSocketDebuggerUrl);await once(socket,'open');let id=0;const pending=new Map();
 socket.on('message',raw=>{const data=JSON.parse(raw);if(data.id){pending.get(data.id)?.(data);pending.delete(data.id);}});
 send=(method,params={})=>new Promise(resolve=>{pending.set(++id,resolve);socket.send(JSON.stringify({id,method,params}));});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});assert.equal(r.result?.exceptionDetails,undefined);return r.result.result.value;};
 await send('Page.enable');await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/`});
 await until(()=>evaluate("document.querySelectorAll('.hub-controls button').length===3"));
 assert.equal(await evaluate("document.querySelector('.hub-controls button').textContent"),'エージェントハブ');
 assert.equal(await evaluate("document.querySelector('.hub-controls').scrollWidth<=document.querySelector('.hub-controls').clientWidth"),true,'2窓の連携表示はハブ名と番号を同時に表示する');
 for(const width of [360,1000]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:780,deviceScaleFactor:1,mobile:false});
  await evaluate("document.querySelector('.hub-controls button').click()");await until(()=>evaluate("!!document.querySelector('.hub-panel')"));
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  const capture=await send('Page.captureScreenshot');writeFileSync(join(output,`hub-${width}.png`),Buffer.from(capture.result.data,'base64'));
  await evaluate("document.querySelector('[aria-label=閉じる]').click()");
 }
 await evaluate("window.__hubTest.failToggle=true;document.querySelector('.hub-controls input').click()");
 await until(()=>evaluate("!!document.querySelector('.hub-error')"));
 assert.equal(await evaluate("document.querySelector('.hub-controls input').checked"),true,'失敗した切替を表示に残さない');
 await pause(2200);
 assert.equal(await evaluate("document.querySelector('.hub-error')?.title"),'連携設定に失敗しました','状態更新だけで操作エラーを消さない');
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
 const failure=await send('Page.captureScreenshot');writeFileSync(join(output,'hub-error.png'),Buffer.from(failure.result.data,'base64'));
 await evaluate("window.__hubTest.failToggle=false;document.querySelector('.hub-controls input').click()");
 await until(()=>evaluate("!document.querySelector('.hub-controls input').checked&&!document.querySelector('.hub-error')"));
 await evaluate("window.__hubTest.rejectState=true");
 await until(()=>evaluate("document.querySelector('.hub-error')?.title==='通信が切れました'"));
 await evaluate("window.__hubTest.rejectState=false");
 await until(()=>evaluate("!document.querySelector('.hub-error')"));
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:780,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/?ade'});
 await until(()=>evaluate("Array.from(document.querySelectorAll('.ai-launchers button')).some(b=>b.textContent==='HUB')"));
 const order="Array.from(document.querySelectorAll('.ai-launchers button')).map(b=>b.textContent)";
 let labels=await evaluate(order);assert.equal(labels[labels.indexOf('TASK')-1],'HUB');
 assert.equal(await evaluate("document.querySelectorAll('.hub-controls').length"),0,'ADE接続バーに旧配置の操作を残さない');
 const capture=async name=>{const r=await send('Page.captureScreenshot');writeFileSync(join(output,name+'.png'),Buffer.from(r.result.data,'base64'));};
 await capture('ade-hub-toolbar');
 const openHub="Array.from(document.querySelectorAll('.ai-launchers button')).find(b=>b.textContent==='HUB').click()";
 await evaluate(openHub);await until(()=>evaluate("document.querySelectorAll('.hub-panel').length===1"));
 await evaluate("window.__panel=document.querySelector('.hub-panel');for(let i=0;i<20;i++){"+openHub+";}");
 assert.equal(await evaluate("document.querySelectorAll('.hub-panel').length===1&&document.querySelector('.hub-panel')===window.__panel"),true,'連打しても同じパネル1つだけを表示');
 await capture('ade-hub-panel');await evaluate("document.querySelector('.hub-panel [aria-label=閉じる]').click()");
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
 await until(()=>evaluate("!!document.querySelector('.ai-launchers.compact')"));
 await evaluate("document.querySelector('.launch-plus').click()");await until(()=>evaluate("!!document.querySelector('.launch-popup')"));
 labels=await evaluate("Array.from(document.querySelectorAll('.launch-popup button')).map(b=>b.textContent)");assert.equal(labels[labels.indexOf('TASK')-1],'HUB');
 await capture('ade-hub-menu-360');await evaluate(openHub);await until(()=>evaluate("document.querySelectorAll('.hub-panel').length===1"));
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
 await evaluate("document.querySelector('.hub-panel [aria-label=閉じる]').click()");
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:780,deviceScaleFactor:1,mobile:false});
 await evaluate("window.__hubTest.allChanged({ok:true,active:true,toolbars:[{displayId:1,left:0,top:0,width:50},{displayId:2,left:50,top:0,width:50}]})");
 await until(()=>evaluate("document.querySelectorAll('.all-launchers').length===2"));
 assert.equal(await evaluate("Array.from(document.querySelectorAll('.all-launchers')).every(n=>{const labels=Array.from(n.children).map(b=>b.textContent);return labels[labels.indexOf('TASK')-1]==='HUB';})"),true);
 await evaluate("document.querySelector('.all-restore-button').focus()");
 await until(()=>evaluate("getComputedStyle(document.querySelector('.all-launchers')).visibility==='visible'"));await capture('ade-hub-all');
 await evaluate("Array.from(document.querySelectorAll('.all-launchers button')).filter(b=>b.textContent==='HUB').forEach(b=>b.click())");
 await until(()=>evaluate("document.querySelectorAll('.hub-panel').length===1"));
 await send('Emulation.setDeviceMetricsOverride',{width:600,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/?navi'});
 await until(()=>evaluate("!!document.querySelector('.navigation-hub .hub-controls')"));
 assert.equal(await evaluate('window.__hubTest.runs'),0,'Navi起動だけでは実行しない');
 await evaluate("window.aidiyWindow.projectHub('start')");
 await until(()=>evaluate("document.querySelector('.navigation-hub').textContent.includes('稼働')"));
 await evaluate("document.querySelector('.navigation-goal-form textarea').value='不足箇所を実装する';document.querySelector('.navigation-goal-form textarea').dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.navigation-goal-form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))");
 await until(()=>evaluate("Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Code実行'&&!b.disabled)"));
 assert.equal(await evaluate('window.__hubTest.runs'),0,'診断が完了しても手動Code実行まで待つ');
 assert.equal(await evaluate("Array.from(document.querySelector('[aria-label=HUBの実行先]').options).some(o=>o.textContent==='Code 1')"),true);
 const targetSelect="document.querySelector('[aria-label=HUBの実行先]')";
 const runButton="Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Code実行')";
 await evaluate(targetSelect+".value='2';"+targetSelect+".dispatchEvent(new Event('change',{bubbles:true}))");
 await evaluate("window.__hubTest.board.窓[1].有効=false;window.__hubTest.board.窓.push({id:'3',番号:3,名称:'Code 2',有効:true,provider:'codex_cli'});");
 await until(()=>evaluate("Array.from("+targetSelect+".options).some(o=>o.value==='3')"));
 assert.equal(await evaluate(runButton+".disabled"),true,'指定先が離脱したら別の窓に無断で実行しない');
 assert.match(await evaluate(targetSelect+".selectedOptions[0]?.textContent||''"),/参加していません/);
 assert.equal(await evaluate('window.__hubTest.runs'),0);
 await evaluate(targetSelect+".value='3';"+targetSelect+".dispatchEvent(new Event('change',{bubbles:true}))");
 await until(()=>evaluate("!"+runButton+".disabled"));
 await capture('navi-hub-diagnosis');
 await evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Code実行').click()");
 await until(()=>evaluate("document.querySelector('[aria-label=HUB実行結果]')?.textContent.includes('通常Codeで実装・確認しました。')"));
 assert.equal(await evaluate('window.__hubTest.runs'),1);assert.equal(await evaluate('window.__hubTest.target'),'3');assert.deepEqual(await evaluate('window.__errors'),[]);
 await evaluate("document.querySelector('[aria-label=HUB実行結果] details').open=true");await capture('navi-hub-result');
 console.log('PASS: Code/ADE UI, TASK前のHUB、ALL共有パネル、Navi内蔵Code登録・HUB開始・診断後の手動Code実行・結果表示。');
}finally{
 // Windowsでも専用Chromeの終了を待ち続けない。まずブラウザ自身へ終了を依頼する。
 if(socket?.readyState===WebSocket.OPEN)await Promise.race([send('Browser.close').catch(()=>{}),pause(3000)]);
 socket?.terminate();
 if(!chromeStopped&&process.platform==='win32')await new Promise(resolve=>{
  // 自分で起動した一時プロファイルのプロセスツリーだけを対象にする。
  execFile('taskkill.exe',['/PID',String(chrome.pid),'/T','/F'],{windowsHide:true,timeout:10000},()=>resolve());
 });
 if(!chromeStopped)chrome.kill('SIGKILL');
 await Promise.race([chromeExited.catch(()=>{}),pause(5000)]);
 server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 assert.equal(chromeStopped,true,'画面試験専用Chromeを終了できませんでした');
 rmSync(temp,{recursive:true,force:true,maxRetries:3,retryDelay:300});
}
