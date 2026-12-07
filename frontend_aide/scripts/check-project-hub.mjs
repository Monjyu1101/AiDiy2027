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
import {parse,compileScript,compileStyle} from '@vue/compiler-sfc';
import WebSocket from 'ws';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('..',import.meta.url)),temp=mkdtempSync(join(tmpdir(),'aidiy-hub-ui-'));
const output=join(root,'temp/project-hub-check');mkdirSync(output,{recursive:true});
const source=`import {createApp,h} from 'vue';import Code from './src/components/コード/コードパネル.vue';import Status from './src/components/共通表示/状態バー.vue';import App from './src/App.vue';import Navi from './src/components/開発スペース/Naviパネル.vue';
const board={ok:true,状態:'稼働',self:'1',enabled:true,窓:[{id:'1',番号:1,有効:true,provider:'claude_cli'},{id:'2',番号:2,有効:true,実行中:true,provider:'codex_cli'}],依頼:[{id:'task',状態:'実行中',元:'1',宛先:'2',本文:'APIと画面を分担して実装してください。',範囲:[{path:'frontend_aide/',mode:'write'}],理由:'開始可能な連携窓へ割当'}],掲示:[]};
window.__hubTest={board,failToggle:false,rejectState:false};
const aide=location.search==='?aide',navi=location.search==='?navi',project={name:'ハブ確認',path:'C:/fixture/project'};
window.__errors=[];addEventListener('error',e=>window.__errors.push(e.message));addEventListener('unhandledrejection',e=>window.__errors.push(String(e.reason)));
window.__hubTest.runs=0;window.__hubTest.diagnosed=false;window.__hubTest.currentGoal='';
if(navi){window.name='navi-window';board.状態='未開始';board.enabled=false;board.依頼=[];board.窓[0].名称='Navi 1';board.窓[1].名称='Code 1';board.窓.forEach(m=>m.有効=false);}
if(aide||navi)window.fetch=async(url,options={})=>({ok:true,json:async()=>{
 if(String(url)==='/api/connection')return{active:true,mode:'online',connected:true,startedAt:1,project};
 if(String(url).startsWith('/api/navigation/code'))return{url:'/panels/code/navi-1/'};
 if(String(url).startsWith('/api/navigation?')){
  if(options.method==='POST'){window.__hubTest.diagnosed=true;window.__hubTest.currentGoal=JSON.parse(options.body).goal;return{job:{id:'diagnosis-1',status:'running'}};}
  return{availability:{available:true},selection:{provider:'claude_cli',model:'auto'},job:window.__hubTest.diagnosed?{id:'diagnosis-1',status:'complete'}:null,result:window.__hubTest.diagnosed?{schemaVersion:3,requestId:'diagnosis-1',checkedAt:100,goal:window.__hubTest.currentGoal,overall:{progress:40,reason:'不足箇所を確認しました'},items:[{id:'fix',name:'実装の不足を修正',progress:40,reason:'実装とテストの追加が必要',weight:100,weightReason:'今回の作業'}],nextItemId:'fix',nextPrompt:'診断した不足箇所を実装し、関連テストで確認してください。'}:null};
 }
 return{available:false};
}});
window.aidiyWindow={title:async()=> 'AiDiy AIDE / Code 1',openApp:async kind=>{(window.__hubTest.opened||=[]).push(kind);return{ok:true};},childWindows:async()=>({runningApps:[]}),allDisplays:async()=>({ok:true,active:false}),onAllDisplaysChanged:fn=>{window.__hubTest.allChanged=fn;return()=>{};},projectHub:async(action,value)=>{
 if(action==='navigation'){action=value.action;value=value.value;}
 if(action==='start'){board.状態='稼働';if(!navi){board.enabled=true;board.窓.forEach(m=>m.有効=true);}else board.窓[1].有効=true;}
 if(action==='diagnosis'){window.__hubTest.target=value.target;window.__hubTest.runs++;board.依頼=[{id:'sent',元:'1',宛先:value.target,状態:'実行中',本文:'診断した不足箇所の実装',範囲:[{path:'.',mode:'write'}]}];}
 if(action==='state'&&window.__hubTest.rejectState)throw Error('通信が切れました');
 if(action==='toggle'){if(window.__hubTest.failToggle)return{ok:false,error:'連携設定に失敗しました'};board.enabled=value;if(navi)board.窓[0].有効=value;}
 return structuredClone(board);
}};createApp(navi?{render:()=>h(Navi,{ref:value=>window.__navi=value,instance:'navi-1',startedAt:1,project})}:aide?{render:()=>h(App,{config:{kind:'aide',project}})}:{render:()=>h(Code,{desktop:true,linked:true})}).mount('#app');`;
const bundle=await build({stdin:{contents:source,resolveDir:root},bundle:true,write:false,format:'iife',plugins:[{name:'vue',setup(b){b.onLoad({filter:/コード通信\.js$/},()=>({contents:`export function codeTransport(props,receive){return{draft:()=> 'APIと画面を分担して実装してください。',saveDraft(){},dispose(){},async send(){},async start(){receive({type:'state',会話ID:'fixture',作業フォルダ:{名前:'ハブ確認',パス:'C:/fixture/project'},信頼済み:true,画面接続済み:true,接続済み:true,自動接続:true,メッセージ:[],履歴:[],進捗:[]});}};}`}));b.onLoad({filter:/パネル別窓\.js$/},()=>({contents:"export function createPanelWindow(options){return {async pin(){options.changed(true);},close(){},dismiss(){options.closed();}}}"}));b.onLoad({filter:/\.vue$/},args=>{if(!['進捗表示.vue','パネル表示切替.vue','コードパネル.vue','App.vue','ハブウィンドウ.vue','Naviパネル.vue','ナビ実行ボタン.vue','エージェントハブ.vue','状態バー.vue','起動メニュー.vue'].includes(args.path.split(/[\\/]/).at(-1)))return{contents:'export default {render(){return null;}}',resolveDir:dirname(args.path)};const {descriptor}=parse(readFileSync(args.path,'utf8'));const id='data-v-hub-'+Buffer.from(args.path).toString('hex').slice(-32),compiled=compileScript(descriptor,{id,inlineTemplate:true});const styles=descriptor.styles.map(s=>compileStyle({source:s.content,filename:args.path,id,scoped:s.scoped}).code).join('\n');return{contents:compiled.content.replace('export default','const component =')+`\ncomponent.__scopeId=${JSON.stringify(id)};export default component;{const s=document.createElement('style');s.textContent=${JSON.stringify(styles)};document.head.append(s);}`,resolveDir:dirname(args.path)};});}}]});
const server=createServer((req,res)=>{if(['/development/sending.png','/development/abort.png'].includes(req.url))return res.writeHead(200,{'content-type':'image/png'}).end(readFileSync(join(root,'dist',req.url.split('/').at(-1))));if(req.url==='/style.css')return res.writeHead(200,{'content-type':'text/css'}).end(readFileSync(join(root,'src/style.css'),'utf8')+'\n'+readFileSync(join(root,'src/components/共通表示/会話表示.css'),'utf8')+'\n'+readFileSync(join(root,'src/components/共通表示/タイトルバー配色.css'),'utf8'));if(req.url==='/app.js')return res.writeHead(200,{'content-type':'application/javascript'}).end(bundle.outputFiles[0].text);res.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>body{margin:0;background:#10141c;color:white}*{box-sizing:border-box}</style><div id="app"></div><script src="/app.js"></script>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--disable-extensions','--no-first-run','--remote-debugging-port=0','--user-data-dir='+temp,'about:blank'],{windowsHide:true,stdio:'ignore'});
let chromeStopped=false;
const chromeExited=once(chrome,'exit').then(()=>{chromeStopped=true;});
let socket,send;const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){for(let i=0;i<600;i++){try{const value=await fn();if(value)return value;}catch{}await pause(50);}throw Error('UI timeout');}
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
  assert.equal(await evaluate("document.querySelector('.component-toolbar').nextElementSibling.matches('.code-project-hub') && document.querySelector('.code-project-hub').getBoundingClientRect().top >= document.querySelector('.component-toolbar').getBoundingClientRect().bottom"),true,'連携行はプロジェクト直下');
  assert.equal(await evaluate("!!document.querySelector('.panel-brand .hub-controls')"),false,'タイトルバーには連携行を残さない');
  const layout=await send('Page.captureScreenshot');writeFileSync(join(output,`code-project-hub-${width}.png`),Buffer.from(layout.result.data,'base64'));
  await evaluate("document.querySelector('.hub-controls button').click()");await until(()=>evaluate("!!document.querySelector('.hub-panel')"));
  assert.equal(await evaluate("document.querySelector('.hub-project').textContent.trim()"),'プロジェクト: ハブ確認');
  assert.equal(await evaluate("document.querySelector('.hub-project').title"),'C:/fixture/project');
  assert.equal(await evaluate("document.querySelectorAll('.hub-heading h1,.hub-eyebrow').length"),0);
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
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/?aide'});
 await until(()=>evaluate("Array.from(document.querySelectorAll('.ai-launchers button')).some(b=>b.textContent==='HUB')"));
 const order="Array.from(document.querySelectorAll('.ai-launchers button')).map(b=>b.textContent)";
 let labels=await evaluate(order);assert.equal(labels[labels.indexOf('TASK')-1],'HUB');
 assert.equal(await evaluate("document.querySelectorAll('.hub-controls').length"),0,'AIDE接続バーに旧配置の操作を残さない');
 const capture=async name=>{const r=await send('Page.captureScreenshot');writeFileSync(join(output,name+'.png'),Buffer.from(r.result.data,'base64'));};
 await capture('aide-hub-toolbar');
 const openHub="Array.from(document.querySelectorAll('.ai-launchers button')).find(b=>b.textContent==='HUB').click()";
 await evaluate(openHub);await until(()=>evaluate("window.__hubTest.opened?.includes('hub')"));
 assert.equal(await evaluate("document.querySelectorAll('.hub-panel').length"),0,'AIDE内にはモーダルを作らずnative窓の起動を依頼する');
 await capture('aide-hub-launch');
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
 await until(()=>evaluate("!!document.querySelector('.ai-launchers.compact')"));
 await evaluate("document.querySelector('.launch-plus').click()");await until(()=>evaluate("!!document.querySelector('.launch-popup')"));
 labels=await evaluate("Array.from(document.querySelectorAll('.launch-popup button')).map(b=>b.textContent)");assert.equal(labels[labels.indexOf('TASK')-1],'HUB');
 await capture('aide-hub-menu-360');await evaluate(openHub);await until(()=>evaluate("window.__hubTest.opened.length>=2"));
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:780,deviceScaleFactor:1,mobile:false});
 await evaluate("window.__hubTest.allChanged({ok:true,active:true,toolbars:[{displayId:1,left:0,top:0,width:50},{displayId:2,left:50,top:0,width:50}]})");
 await until(()=>evaluate("document.querySelectorAll('.all-launchers').length===2"));
 assert.equal(await evaluate("Array.from(document.querySelectorAll('.all-launchers')).every(n=>{const labels=Array.from(n.children).map(b=>b.textContent);return labels[labels.indexOf('TASK')-1]==='HUB';})"),true);
 await evaluate("document.querySelector('.all-restore-button').focus()");
 await until(()=>evaluate("getComputedStyle(document.querySelector('.all-launchers')).visibility==='visible'"));await capture('aide-hub-all');
 await evaluate("Array.from(document.querySelectorAll('.all-launchers button')).filter(b=>b.textContent==='HUB').forEach(b=>b.click())");
 await until(()=>evaluate("window.__hubTest.opened.length>=3"));
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/hub?aide#hub'});
 await until(()=>evaluate("!!document.querySelector('.hub-window .hub-panel')")).catch(async error=>{console.error(await evaluate("JSON.stringify({errors:window.__errors,hash:location.hash,body:document.body.innerText})"));throw error;});
 assert.equal(await evaluate("document.querySelectorAll('.hub-shade,[role=dialog]').length"),0,'独立HUBは余白長押しを妨げるモーダル属性を持たない');
 assert.equal(await evaluate("document.querySelector('.hub-project').textContent.trim()"),'プロジェクト: ハブ確認','独立HUBも起動プロジェクトを表示');
 assert.equal(await evaluate("document.querySelector('.hub-project').title"),'C:/fixture/project');
 await send('Emulation.setDeviceMetricsOverride',{width:850,height:500,deviceScaleFactor:1,mobile:false});
 await pause(350);
 assert.equal(await evaluate("document.querySelector('.hub-work').getBoundingClientRect().left>=document.querySelector('.hub-roster').getBoundingClientRect().right"),true,'HUB標準幅は左右分割');
 await evaluate("Object.assign(window.__hubTest.board.窓[0],{名称:'Navi 1',種別:'navi'});Object.assign(window.__hubTest.board.窓[1],{名称:'Code 1',番号:1});window.__hubTest.board.窓.push({id:'3',番号:2,名称:'Code 2',種別:'code',有効:true,provider:'claude_cli'});");
 await until(()=>evaluate("document.querySelectorAll('.hub-member').length===3 && document.querySelector('.hub-origin')?.textContent==='司令: Navi 1'"));
 assert.equal(await evaluate("document.querySelector('.hub-assignee').textContent"),'司令: Navi 1 → 担当: Code 1');
 assert.equal(await evaluate("document.querySelectorAll('.hub-node').length"),0,'左側の装飾番号を表示しない');
 assert.equal(await evaluate("[['.hub-role-command','rgb(124, 58, 237)'],['.hub-role-assigned','rgb(21, 128, 61)']].every(([selector,color])=>[...document.querySelectorAll(selector)].every(badge=>{const style=getComputedStyle(badge);return style.backgroundColor===color&&style.color==='rgb(255, 255, 255)';}))"),true,'司令は紫地、担当は緑地、両方白文字');
 assert.equal(await evaluate("document.querySelectorAll('.hub-commander').length"),1);
 assert.equal(await evaluate("document.querySelector('.hub-commander').closest('.hub-member').textContent.includes('Navi 1')"),true);
 assert.equal(await evaluate("document.querySelector('.hub-roster').textContent.includes('/ Code')"),false);
 await capture('hub-independent');
 await evaluate("window.__hubTest.board.依頼.push({id:'done',状態:'完了',元:'1',宛先:'3',本文:'APIの確認と結果の集約',理由:'担当の結果を受け取りました',範囲:[{path:'backend_tools/',mode:'read'}],結果:'関連する処理の確認が完了しました。'},{id:'question',状態:'返答待ち',元:'1',宛先:'2',本文:'画面の確認',理由:'確認内容への返答を待っています',範囲:[{path:'frontend_aide/',mode:'read'}],質問:'狭い画面も対象にしますか？'});");
 await until(()=>evaluate("document.querySelectorAll('.hub-task').length===3"));
 await pause(250);await capture('hub-redesign-tasks');
 await evaluate("Array.from(document.querySelectorAll('.hub-task-toolbar button')).find(b=>b.textContent==='要確認').click()");
 await until(()=>evaluate("document.querySelectorAll('.hub-task').length===1"));
 assert.equal(await evaluate("document.querySelector('.hub-task').textContent.includes('返答待ち')"),true);
 await evaluate("Array.from(document.querySelectorAll('.hub-task-toolbar button')).find(b=>b.textContent==='すべて').click()");
 await until(()=>evaluate("document.querySelectorAll('.hub-task').length===3"));
 await evaluate("document.querySelector('.hub-result').open=true");
 assert.equal(await evaluate("document.querySelector('.hub-result pre').textContent.includes('確認が完了')"),true);
 await send('Emulation.setDeviceMetricsOverride',{width:360,height:780,deviceScaleFactor:1,mobile:false});
 await pause(250);
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'狭幅のHUBを横にはみ出させない');
 assert.equal(await evaluate("document.querySelector('.hub-work').getBoundingClientRect().top>=document.querySelector('.hub-roster').getBoundingClientRect().bottom"),true,'狭幅では縦配置');
 await capture('hub-redesign-narrow');
 await evaluate("Object.assign(window.__hubTest.board.依頼.find(t=>t.id==='question'),{元:'2',宛先:'1'});");
 await until(()=>evaluate("document.querySelectorAll('.hub-commander').length===2"));
 assert.equal(await evaluate("Array.from(document.querySelectorAll('.hub-assignee')).some(n=>n.textContent==='司令: Code 1 → 担当: Navi 1')"),true,'Naviも担当、通常Codeも司令になれる');
 await send('Emulation.setDeviceMetricsOverride',{width:1000,height:780,deviceScaleFactor:1,mobile:false});await capture('hub-dynamic-commanders');
 await send('Emulation.setDeviceMetricsOverride',{width:600,height:600,deviceScaleFactor:1,mobile:false});await pause(250);
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'600px幅でも横にはみ出さない');
 assert.equal(await evaluate("document.querySelector('.hub-work').getBoundingClientRect().left>=document.querySelector('.hub-roster').getBoundingClientRect().right"),true,'600×600では左右配置を維持');
 assert.equal(await evaluate("document.querySelector('.hub-footer').getBoundingClientRect().bottom<=innerHeight"),true,'600×600でも下部操作を表示');
 await capture('hub-600-commanders');
 await evaluate("window.__hubTest.board.依頼.forEach(t=>t.状態='完了');window.__hubTest.board.窓.forEach(m=>m.実行中=false)");
 await until(()=>evaluate("document.querySelectorAll('.hub-task.tone-complete').length===3 && document.querySelectorAll('.hub-commander').length===0"));
 assert.equal(await evaluate("document.querySelectorAll('.hub-members .hub-role-assigned').length"),0,'完了後は参加者の担当バッジも外す');
 assert.equal(await evaluate("Array.from(document.querySelectorAll('.hub-origin')).some(n=>n.textContent==='司令: Code 1')"),true,'完了後も各依頼の司令元は保持する');
 await evaluate("window.__hubTest.board.窓=[];window.__hubTest.board.依頼=[];window.__hubTest.board.状態='未開始'");
 await until(()=>evaluate("!!document.querySelector('.hub-roster-empty')"));
 await send('Emulation.setDeviceMetricsOverride',{width:850,height:500,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 assert.equal(await evaluate("getComputedStyle(document.querySelector('.hub-panel')).animationName"),'none','動きを減らす設定を尊重');
 await capture('hub-redesign-empty');
 await send('Emulation.setEmulatedMedia',{features:[]});
 await send('Emulation.setDeviceMetricsOverride',{width:600,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/?navi'});
 await until(()=>evaluate("!!document.querySelector('.navigation-hub .hub-controls')"));
 assert.equal(await evaluate("document.querySelector('.navigation-code .component-toolbar').nextElementSibling.querySelector('.navigation-hub .hub-controls') !== null"),true,'Navi右側Codeの連携表示はプロジェクト直下');
 assert.equal(await evaluate("!!document.querySelector('.navigation-panel > .navigation-hub')"),false,'Navi左側の旧配置を残さない');
 await evaluate('window.__navi.restoreCode()');
 await send('Emulation.setDeviceMetricsOverride',{width:1000,height:900,deviceScaleFactor:1,mobile:false});
 await until(()=>evaluate("document.querySelector('.navigation-code').getBoundingClientRect().width>0 && document.querySelector('.navigation-code').getBoundingClientRect().height>0"));
 assert.equal(await evaluate("document.querySelector('.navigation-hub').getBoundingClientRect().top>=document.querySelector('.navigation-code .component-toolbar').getBoundingClientRect().bottom"),true,'展開後もプロジェクトの下に表示');
 await capture('navi-code-project-hub');
 assert.equal(await evaluate('window.__hubTest.runs'),0,'Navi起動だけでは実行しない');
 await evaluate("window.aidiyWindow.projectHub('start')");
 await until(()=>evaluate("document.querySelector('.navigation-hub').textContent.includes('稼働')"));
 assert.equal(await evaluate("document.querySelector('.navigation-hub .hub-controls input').checked"),false,'HUBを起動してもNaviは既定オフ');
 await evaluate("document.querySelector('.navigation-hub .hub-controls input').click()");
 await until(()=>evaluate("document.querySelector('.navigation-hub .hub-controls input').checked"));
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
 await until(()=>evaluate("document.querySelector('[aria-label=HUB実行結果] summary')?.textContent.startsWith('実行中')"));
 await evaluate("Object.assign(window.__hubTest.board.依頼[0],{状態:'完了',結果:'通常Codeで実装・確認しました。'})");
 await until(()=>evaluate("!document.querySelector('[aria-label=HUB実行結果]')"));
 assert.equal(await evaluate('window.__hubTest.runs'),1);assert.equal(await evaluate('window.__hubTest.target'),'3');assert.deepEqual(await evaluate('window.__errors'),[]);
 await evaluate("document.querySelector('.navigation-hub button[title=エージェントハブ]').click()");
 await until(()=>evaluate("document.querySelector('.hub-panel .hub-task.tone-complete .hub-result pre')?.textContent.includes('通常Codeで実装・確認しました。')"));
 await evaluate("document.querySelector('.hub-panel .hub-task.tone-complete .hub-result').open=true");await capture('navi-hub-result');
 console.log('PASS: Code/AIDE UI, TASK前のHUB、ALL独立パネル起動、Navi内蔵Code登録・HUB開始・診断後の手動Code実行・結果表示。');
}catch(error){console.error('HUB画面検証:',error);throw error;}finally{
 // Windowsでも専用Chromeの終了を待ち続けない。まずブラウザ自身へ終了を依頼する。
 if(socket?.readyState===WebSocket.OPEN)await Promise.race([send('Browser.close').catch(()=>{}),pause(3000)]);
 socket?.terminate();
 // 終了要求と同時にtaskkillせず、専用Chromeの正常終了を先に待つ。
 if(!chromeStopped)await Promise.race([chromeExited.catch(()=>{}),pause(5000)]);
 if(!chromeStopped&&process.platform==='win32')await new Promise(resolve=>{
  // 自分で起動した一時プロファイルのプロセスツリーだけを対象にする。
  execFile('taskkill.exe',['/PID',String(chrome.pid),'/T','/F'],{windowsHide:true,timeout:10000},()=>resolve());
 });
 if(!chromeStopped)chrome.kill('SIGKILL');
 await Promise.race([chromeExited.catch(()=>{}),pause(15000)]);
 server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 assert.equal(chromeStopped,true,'画面試験専用Chromeを終了できませんでした');
 rmSync(temp,{recursive:true,force:true,maxRetries:3,retryDelay:300});
}
