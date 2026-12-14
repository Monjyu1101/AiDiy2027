// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// 実Vue・入力イベントと模擬APIだけで確認。AIやユーザープロジェクトは操作しない。
import {mockOutput,mockStage,removeMockDirectory,readMockDebugPort} from '../checks/navigation-mock-support.mjs';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parse,compileScript} from '@vue/compiler-sfc';
import WebSocket from 'ws';
const root=fileURLToPath(new URL('..',import.meta.url)),temporary=mkdtempSync(join(tmpdir(),'navi-picker-'));
const output=mockOutput(join(root,'temp/navigation-scene-picker-check'));mkdirSync(output,{recursive:true});
const useDist=process.argv.includes('--dist');
const bundle=useDist?null:await build({stdin:{contents:`import {createApp,h,ref} from 'vue';import Panel from './src/components/開発スペース/Naviパネル.vue';
const project=ref({path:'/fixture',name:'fixture'});window.changeProject=()=>project.value={path:'/changed',name:'changed'};const app=createApp({render:()=>h(Panel,{standalone:true,instance:'navi-1',startedAt:1,project:project.value})});app.mount('#app');window.dispose=()=>app.unmount();`,resolveDir:root},bundle:true,write:false,format:'iife',plugins:[{name:'vue',setup(build){build.onLoad({filter:/\.vue$/},args=>{
 const {descriptor}=parse(readFileSync(args.path,'utf8'));
 const compiled=compileScript(descriptor,{id:'picker',inlineTemplate:true});
 return {contents:compiled.content+`\n{const style=document.createElement('style');style.textContent=${JSON.stringify(descriptor.styles.map(s=>s.src?readFileSync(join(dirname(args.path),s.src),'utf8'):s.content).join('\n'))};document.head.append(style);}`,resolveDir:dirname(args.path)};
});}}]});
if(process.argv.includes('--compile-only')){removeMockDirectory(temporary);console.log('PASS: Navi and context-menu Vue components compile in the isolated browser harness.');process.exit(0);}
const css=(useDist?['dist/app.css']:['src/style.css','src/components/共通表示/会話表示.css']).map(file=>readFileSync(join(root,file),'utf8')).join('\n');
const html=`<!doctype html><meta charset="utf-8"><style>${css}\nhtml,body,#app{margin:0;width:100%;height:100%;background:#000;color:#e5edf8}</style><div id="app"></div><script src="/app.js"></script>${useDist?'<script>window.dispose=()=>document.querySelector("#app").__vue_app__?.unmount()</script>':''}`;
const result={schemaVersion:3,navigationId:'fixture',requestId:'initial',goal:'保存済みの目標',checkedAt:Date.now(),items:[{id:'first',name:'作業項目',progress:20,reason:'検証用の根拠',weight:100,weightReason:'検証用'}],overall:{progress:20,reason:'検証用の根拠'},nextItemId:'first',nextPrompt:'次の作業'};
let job=null,available=true,holdCancellation=false,releaseCancellation;const requests=[],cancellations=[],codeMessages=[],codeStreams=new Set();
const codeState={type:'state',navigationRunSupported:true,メッセージ:[],履歴:[],進捗:[],信頼済み:true,自動接続:true,接続済み:true,画面接続済み:true,実行モード:'online',作業フォルダ:{パス:'/fixture',名前:'fixture'},接続プロジェクトパス:'/fixture',会話ID:'conversation',セッションID:'session',接続世代:1,実行中:false,停止中:false,provider:'fixture',model:'mock'};
const emitCode=packet=>{for(const stream of codeStreams)stream.write('data: '+JSON.stringify(packet)+'\n\n');};
const server=createServer(async(req,res)=>{
 const json=data=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(data));
 if(req.url==='/development/config')return json({kind:'navi',navigationInstance:'navi-1',project:{name:'fixture',path:'/fixture'},icon:'/development/AiDiy.png'});
 if(req.url.startsWith('/api/navigation/code'))return json({url:'/panels/code/navi-1/fixture/'});
 if(req.url==='/panels/code/navi-1/fixture/events'){res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache','connection':'keep-alive'});codeStreams.add(res);res.write('data: '+JSON.stringify(codeState)+'\n\n');req.on('close',()=>codeStreams.delete(res));return;}
 if(req.url==='/panels/code/navi-1/fixture/message'){let body='';for await(const chunk of req)body+=chunk;codeMessages.push(JSON.parse(body));return json({ok:true});}
 if(req.url.startsWith('/api/navigation')){
  if(req.method==='POST'){let body='';for await(const chunk of req)body+=chunk;const data=JSON.parse(body);if(data.action==='cancel'){cancellations.push(data);if(job&&(job.clientRequestId===data.clientRequestId||job.id===data.jobId))job={...job,status:'cancelled'};if(holdCancellation)await new Promise(resolve=>releaseCancellation=resolve);return json({job});}requests.push(data);job={id:'run-'+requests.length,action:data.action,clientRequestId:data.clientRequestId,status:'running'};return json({job});}
  if(req.method==='DELETE')return json({ok:true});
  return json({result,job,availability:{available,reason:available?'':'試験用の無効状態'},selection:{provider:'fixture',model:'mock'}});
 }
 if(req.url==='/api/connection')return json({active:true,mode:'online',startedAt:1,connected:true});
 if(['/development/sending.png','/development/abort.png'].includes(req.url))return res.writeHead(200,{'content-type':'image/png'}).end(readFileSync(join(root,'host/media',req.url.split('/').at(-1))));
 if(req.url==='/app.js')return res.writeHead(200,{'content-type':'text/javascript'}).end(useDist?readFileSync(join(root,'dist/app.js'),'utf8'):bundle.outputFiles[0].text);
 if(req.url!=='/')return res.writeHead(404).end();
 res.writeHead(200,{'content-type':'text/html'}).end(html);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium'),['--headless=new','--no-sandbox','--enable-unsafe-swiftshader','--remote-debugging-port=0','--window-size=720,800','--user-data-dir='+temporary,'about:blank'],{stdio:['ignore','ignore','pipe']});
let browserErrors='';chrome.stderr.on('data',data=>{browserErrors+=String(data);});
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));let socket,evaluate,capture;
async function until(check,label){mockStage(label);for(let n=0;n<150;n++){if(await check())return;await sleep(50);}throw Error('Timeout: '+label);}
try{
 let port;await until(()=>{port=readMockDebugPort(join(temporary,'DevToolsActivePort'));return port;},'Chromium').catch(error=>{throw Error(error.message+'\n'+browserErrors);});
 const target=(await(await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t=>t.type==='page');socket=new WebSocket(target.webSocketDebuggerUrl);await once(socket,'open');
 let id=0;const pending=new Map(),errors=[];socket.on('message',value=>{const data=JSON.parse(value);if(data.id){pending.get(data.id)?.(data);pending.delete(data.id);}if(data.method==='Runtime.exceptionThrown'){errors.push(data.params);console.log('BROWSER_EXCEPTION: '+JSON.stringify(data.params));}});
 const send=(method,params={})=>new Promise(resolve=>{pending.set(++id,resolve);socket.send(JSON.stringify({id,method,params}));});
 evaluate=async expression=>{const response=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});assert.equal(response.result?.exceptionDetails,undefined,JSON.stringify(response));return response.result.result.value;};
 const point=selector=>evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
 const mouse=async(type,selectorOrPoint)=>{const p=typeof selectorOrPoint==='string'?await point(selectorOrPoint):selectorOrPoint;await send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...p});return p;};
 const click=async selector=>{const p=await mouse('mousePressed',selector);await mouse('mouseReleased',p);};
 const menu=()=>evaluate(`!!document.querySelector('.navigation-scene-picker')`);
 const reset=async()=>{job=null;available=true;await send('Page.navigate',{url:`http://127.0.0.1:${server.address().port}`});await until(()=>evaluate(`document.querySelector('.navigation-evaluate')?.disabled===false`),'buttons');};
 capture=async name=>{writeFileSync(join(output,name+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).result.data,'base64'));};
 const rightClick=async selector=>{const p=await point(selector);for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,button:'right',clickCount:1,...p});};
 const key=async(key,code=key,extra={})=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,...extra,...(type==='keyDown'&&['Enter',' '].includes(key)?{text:key==='Enter'?'\r':' ',unmodifiedText:key==='Enter'?'\r':' '}: {})});};
 await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');
 const scenesOnly=process.argv.includes('--scenery-only');
 for(const selector of ['.navigation-start','.navigation-evaluate']){
   await reset();const before=requests.length;await rightClick(selector);await until(menu,'grouped menu');
   assert.deepEqual(await evaluate(`[...document.querySelectorAll('.navigation-scene-group')].map(g=>({label:g.getAttribute('aria-label'),count:g.querySelectorAll('[role="menuitem"]').length}))`),[{label:'2D',count:2},{label:'3D',count:8}]);
   assert.equal(await evaluate(`[...document.querySelectorAll('.navigation-scene-group')].every(g=>[...g.querySelectorAll('[role="menuitem"]')].every(b=>b.textContent===b.dataset.scene.replace(/^ナビ/,'')&&b.textContent.endsWith(g.getAttribute('aria-label'))))`),true);
   await capture(selector.endsWith('evaluate')?'reevaluate-grouped-menu':'navigate-grouped-menu');await key('Escape');assert.equal(requests.length,before);
 }
 if(!scenesOnly){
 // 単独Webでは外部連携は従来どおり無効、内蔵Code表示中だけ直接転記を利用する。
 await reset();assert.equal(await evaluate(`document.querySelector('.navigation-handoff').textContent`),'Codeへ');assert.equal(await evaluate(`document.querySelector('.navigation-handoff').disabled`),true);
 await click('.navigation-code-toggle');await until(()=>evaluate(`document.querySelector('.navigation-handoff')?.textContent==='Codeへ'&&!document.querySelector('.navigation-handoff').disabled`),'embedded draft ready');
 const input='.navigation-code textarea[aria-label="Codeへの依頼"]';
 await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(input)});el.value='既存の下書き';el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 const count=codeMessages.length;await click('.navigation-handoff');await until(()=>evaluate(`document.querySelector(${JSON.stringify(input)}).value==='既存の下書き\\n\\n次の作業'`),'draft appended');
 assert.equal(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(input)})`),true);assert.equal(await evaluate(`!!document.querySelector('.draft-target-row')`),false);assert.equal(codeMessages.length,count,'転記はCodeへ送信しない');await capture('embedded-code-prompt-draft');
 await click('.navigation-code-toggle');await until(()=>evaluate(`document.querySelector('.navigation-handoff').disabled===true`),'external draft disabled');assert.equal(await evaluate(`document.querySelector('.navigation-handoff').textContent`),'Codeへ');
 await click('.navigation-code-toggle');await until(()=>evaluate(`document.querySelector('.navigation-handoff').disabled===false`),'reshown draft ready');assert.equal(await evaluate(`document.querySelector(${JSON.stringify(input)}).value`),'既存の下書き\n\n次の作業');
 emitCode({...codeState,信頼済み:false});await until(()=>evaluate(`document.querySelector('.navigation-handoff').disabled===true`),'untrusted blocks draft');await evaluate(`document.querySelector('.navigation-handoff').click()`);assert.equal(codeMessages.length,count);
 emitCode(codeState);await until(()=>evaluate(`document.querySelector('.navigation-handoff').disabled===false`),'trusted draft restored');

 for(const selector of ['.navigation-start','.navigation-evaluate']){
  await reset();let before=requests.length;const p=await mouse('mousePressed',selector);await sleep(700);assert.equal(requests.length,before,'押下では実行しない');assert.equal(await menu(),false,'長押しでも候補を開かない');await mouse('mouseReleased',p);await until(()=>requests.length===before+1,'release');assert.equal(requests.at(-1).action,selector.endsWith('evaluate')?'evaluate':'navigate');
  await reset();before=requests.length;await rightClick(selector);await until(menu,'right click menu');assert.equal(requests.length,before);assert.deepEqual(await evaluate(`[...document.querySelectorAll('[role="menuitem"]')].map(button=>button.dataset.scene)`),['ナビ万華鏡2D','ナビ時計2D','ナビ羽衣ライディング3D','ナビ花火3D','ナビアクアリウム3D','ナビ水面波紋3D','ナビ迷路3D','ナビ依頼文3D','ナビ折り紙3D','ナビ夜間飛行3D']);assert.equal(await evaluate(`document.querySelector('[data-scene=ナビ羽衣ライディング3D]').textContent`),'羽衣ライディング3D');assert.ok(await evaluate(`(()=>{const button=document.querySelector('[data-scene=ナビ羽衣ライディング3D]');return button.scrollWidth<=button.clientWidth;})()`),'羽衣ライディングの表示名がメニュー内に収まる');assert.equal(await evaluate(`document.querySelectorAll('dialog[open]').length`),0,'非モーダルの小さなメニュー');assert.ok(await evaluate(`document.querySelector('.navigation-scene-picker').offsetWidth<=216`));await capture(selector.endsWith('evaluate')?'reevaluate-context-menu':'navigate-context-menu');await key('Escape');await until(async()=>!await menu(),'cancel');assert.equal(requests.length,before);assert.equal(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(selector)})`),true);await click(selector);await until(()=>requests.length===before+1,'normal click after cancel');
 }
 // 停止ボタンは調査/評価の区別を表示し、クリック・Enter・Spaceのいずれでも一度だけ中止する。
 // 実Codeの停止ボタンを参照し、Navi両側の通常・hover配色と白アイコンを照合する。
 await reset();await click('.navigation-code-toggle');await until(()=>evaluate(`!!document.querySelector('.navigation-code textarea')&&!document.querySelector('.navigation-handoff').disabled`),'Code reference');emitCode({...codeState,実行中:true});await until(()=>evaluate(`!!document.querySelector('.navigation-code .stop')`),'Code stop reference');
 const stopStyle=selector=>evaluate(`(()=>{const button=document.querySelector(${JSON.stringify(selector)}),style=getComputedStyle(button),icon=button.querySelector('img'),iconStyle=getComputedStyle(icon),label=button.querySelector('span'),labelStyle=getComputedStyle(label);return {background:style.backgroundColor,color:style.color,border:style.borderTopColor,filter:iconStyle.filter,iconWidth:iconStyle.width,iconHeight:iconStyle.height,fontSize:labelStyle.fontSize,fontWeight:labelStyle.fontWeight,lineHeight:labelStyle.lineHeight};})()`);
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});const codeStopStyle=await stopStyle('.navigation-code .stop');assert.equal(codeStopStyle.background,'rgb(224, 68, 88)');assert.equal(codeStopStyle.color,'rgb(255, 255, 255)');await capture('code-stop-reference');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',...await point('.navigation-code .stop')});const codeHoverStyle=await stopStyle('.navigation-code .stop');assert.equal(codeHoverStyle.background,'rgb(200, 50, 70)');emitCode(codeState);
 for(const [selector,label,activation]of [['.navigation-start','調査中','click'],['.navigation-evaluate','評価中','Enter'],['.navigation-evaluate','評価中','Space']]){
  await reset();await send('Emulation.setDeviceMetricsOverride',{width:activation==='Space'?360:480,height:700,deviceScaleFactor:1,mobile:false});mockStage('cancel '+activation);const before=cancellations.length;await click(selector);await until(()=>evaluate(`!!document.querySelector('.navigation-stop')`),'stop marker');assert.equal(await evaluate(`document.querySelector('.navigation-stop-label').textContent`),label);
  assert.ok(await evaluate(`(()=>{const row=document.querySelector('.navigation-run-actions'),buttons=[...row.children].filter(el=>el.matches('.navigation-run')),left=buttons[0],right=buttons[1],evaluating=${selector.endsWith('evaluate')};return buttons.length===2&&(evaluating?left.classList.contains('navigation-start')&&left.disabled&&right.classList.contains('navigation-stop')&&left.textContent.includes('ナビ'):left.classList.contains('navigation-stop')&&right.classList.contains('navigation-evaluate')&&right.disabled)&&left.getBoundingClientRect().right<=right.getBoundingClientRect().left;})()`),'中止は調査時ナビ側、評価時再評価側の実行元に表示');
  await until(()=>evaluate(`(()=>{const icon=document.querySelector('.navigation-stop img');return icon?.complete&&icon.naturalWidth>0;})()`),'white stop icon loaded');
  assert.ok(await evaluate(`(()=>{const button=document.querySelector('.navigation-stop'),bounds=button.getBoundingClientRect(),label=button.querySelector('span').getBoundingClientRect(),icon=button.querySelector('img').getBoundingClientRect();return icon.bottom<=label.top+1&&icon.width>0&&icon.height>0&&label.bottom<=bounds.bottom&&label.left>=bounds.left&&label.right<=bounds.right&&bounds.right<=innerWidth;})()`),'処理中名は白い！の下でボタン内に収まる');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});assert.deepEqual(await stopStyle('.navigation-stop'),codeStopStyle);await capture(activation==='click'?'research-stop-marker':activation==='Space'?'evaluation-stop-marker-small':'evaluation-stop-marker');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...await point('.navigation-stop')});assert.deepEqual(await stopStyle('.navigation-stop'),codeHoverStyle);holdCancellation=true;
  if(activation==='click')await click('.navigation-stop');else{await send('Page.bringToFront');await evaluate(`document.querySelector('.navigation-stop').focus()`);assert.equal(await evaluate(`document.activeElement===document.querySelector('.navigation-stop')&&document.hasFocus()`),true);await evaluate(`window.mockKeyEvents=[];for(const type of ['keydown','keyup','click'])document.addEventListener(type,event=>queueMicrotask(()=>mockKeyEvents.push({type,key:event.key,trusted:event.isTrusted,prevented:event.defaultPrevented,target:event.target.className})),true)`);if(activation==='Space')await key(' ','Space',{windowsVirtualKeyCode:32});else await key('Enter','Enter',{windowsVirtualKeyCode:13});}
  try{await until(()=>cancellations.length===before+1,'stop request');}catch(error){console.log(JSON.stringify({activation,keyboard:await evaluate(`window.mockKeyEvents||[]`)}));throw error;}
  assert.equal(await evaluate(`document.querySelector('.navigation-stop').disabled&&document.querySelector('.navigation-stop-label').textContent==='中止中'&&getComputedStyle(document.querySelector('.navigation-stop')).opacity==='0.4'`),true);await evaluate(`document.querySelector('.navigation-stop').click()`);assert.equal(cancellations.length,before+1,'中止中の再クリックは重複送信しない');await capture('stopping-'+activation);holdCancellation=false;releaseCancellation();
  await until(()=>evaluate(`!document.querySelector('.navigation-stop')&&document.querySelector('.navigation-evaluate').disabled===false`),'stop complete');assert.equal(cancellations.at(-1).clientRequestId,requests.at(-1).clientRequestId);assert.equal(await evaluate(`!!document.querySelector('.navigation-failure')`),false);
 }
 }
 await send('Emulation.clearDeviceMetricsOverride');
 for(const [scene,selector]of [['ナビ羽衣ライディング3D','.ナビ羽衣ライディング3D'],['ナビ花火3D','.ナビ花火3D'],['ナビアクアリウム3D','.ナビアクアリウム3D'],['ナビ万華鏡2D','.ナビ万華鏡2D'],['ナビ水面波紋3D','.ナビ水面波紋3D'],['ナビ時計2D','.ナビ時計2D'],['ナビ迷路3D','.ナビ迷路3D'],['ナビ依頼文3D','.ナビ依頼文3D'],['ナビ折り紙3D','.ナビ折り紙3D'],['ナビ夜間飛行3D','.ナビ夜間飛行3D']]){
  await reset();const before=requests.length;await rightClick('.navigation-evaluate');await until(menu,'scene menu');await click('[data-scene="'+scene+'"]');await until(()=>requests.length===before+1,'scene run');await until(()=>evaluate(`!!document.querySelector(${JSON.stringify(selector)})`),'selected '+scene);assert.equal(requests.at(-1).action,'evaluate');assert.equal(await menu(),false);assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).dataset.scene`),scene);
  assert.equal(await evaluate(`document.querySelector('.navi-view-bar [role="status"]').textContent`),'評価中');
  assert.ok(await evaluate(`document.querySelector('.navi-view-stage').clientHeight>80`),'待機画面の高さ');
  if (scene==='ナビ時計2D') {
    await click('.navi-view-size');
    await until(()=>evaluate(`!!document.querySelector('.navi-view.expanded .navi-view-stop')`),'fullscreen');
    await capture('fullscreen-clock');
    await click('.navi-view-size');
    await until(()=>evaluate(`!document.querySelector('.navi-view.expanded')`),'exit fullscreen');
    assert.equal(requests.length,before+1,'表示切替は再実行しない');
    const stopped = cancellations.length;
    await click('.navi-view-size');
    await until(()=>evaluate(`!!document.querySelector('.navi-view-stop')`),'fullscreen stop button');
    await click('.navi-view-stop');
    await until(()=>cancellations.length===stopped+1,'fullscreen cancellation');
    await until(()=>evaluate(`!document.fullscreenElement && !document.querySelector('.navi-view')`),'restore after cancellation');
  }
  if(scene==='ナビ羽衣ライディング3D'){await until(()=>evaluate(`!!document.querySelector('.ナビ羽衣ライディング3D.ready canvas')`),'羽衣ライディングのWebGL描画');assert.match(await evaluate(`document.querySelector('.ナビ羽衣ライディング3D').getAttribute('aria-label')`),/^ナビ羽衣ライディング3D。/);await sleep(1500);await capture('selected-hagoromo-riding');}if(['ナビアクアリウム3D','ナビ万華鏡2D','ナビ水面波紋3D'].includes(scene)){if(scene==='ナビ水面波紋3D')await until(()=>evaluate(`!!document.querySelector('.ナビ水面波紋3D.ready')`),'3D water ready');if(scene==='ナビアクアリウム3D')await until(()=>evaluate(`!!document.querySelector('.ナビアクアリウム3D.ready')`),'3D aquarium ready');await sleep(800);await capture('selected-'+scene);}
 }
 if(!scenesOnly){
 await reset();let before=requests.length;await rightClick('.navigation-start');await until(menu,'outside menu');await click('textarea');await until(async()=>!await menu(),'outside dismiss');assert.equal(requests.length,before);
 await rightClick('.navigation-start');await until(menu,'blur menu');await evaluate(`window.dispatchEvent(new Event('blur'))`);await until(async()=>!await menu(),'blur dismiss');assert.equal(requests.length,before);
 await rightClick('.navigation-start');await until(menu,'project menu');await evaluate('changeProject()');await until(async()=>!await menu(),'project dismiss');assert.equal(requests.length,before);
 await reset();before=requests.length;await evaluate(`document.querySelector('.navigation-evaluate').focus()`);await key('F10','F10',{modifiers:8});await until(menu,'Shift F10 menu');await key('End');assert.equal(await evaluate(`document.activeElement.dataset.scene`),'ナビ夜間飛行3D');await key('Home');assert.equal(await evaluate(`document.activeElement.dataset.scene`),'ナビ万華鏡2D');await key('ArrowDown');assert.equal(await evaluate(`document.activeElement.dataset.scene`),'ナビ時計2D');await key('Enter','Enter',{windowsVirtualKeyCode:13});await until(()=>requests.length===before+1,'keyboard selection');assert.equal(requests.at(-1).action,'evaluate');
 await reset();before=requests.length;await evaluate(`document.querySelector('.navigation-start').focus()`);await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});assert.equal(requests.length,before);await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});await until(()=>requests.length===before+1,'Space release');
 await reset();before=requests.length;await send('Emulation.setTouchEmulationEnabled',{enabled:true});let p=await point('.navigation-start');await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,radiusX:1,radiusY:1,id:1}]});await sleep(700);assert.equal(await menu(),false,'touch hold no picker');await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});assert.equal(requests.length,before);await send('Emulation.setTouchEmulationEnabled',{enabled:false});
 // Code表示・狭い横スクロール済みパネルでも、候補を表示範囲に収める。
 await reset();await send('Emulation.setDeviceMetricsOverride',{width:360,height:700,deviceScaleFactor:1,mobile:false});await click('.navigation-code-toggle');await until(()=>evaluate(`document.querySelector('.navigation-panel').classList.contains('has-code')`),'Code layout');await evaluate(`document.querySelector('.navigation-panel').scrollLeft=60`);await sleep(100);assert.ok(await evaluate(`document.querySelector('.navigation-panel').scrollLeft>0`));await rightClick('.navigation-evaluate');await until(menu,'scrolled Code menu');assert.ok(await evaluate(`(()=>{const p=document.querySelector('.navigation-panel').getBoundingClientRect(),m=document.querySelector('.navigation-scene-picker').getBoundingClientRect();return m.left>=p.left&&m.right<=p.right&&m.top>=p.top&&m.bottom<=p.bottom;})()`));await capture('scrolled-code-context-menu');await key('Escape');await send('Emulation.clearDeviceMetricsOverride');
 // DOMを別Documentへ移動し、その窓の右クリックとEscapeで開閉する。
 await reset();before=requests.length;await evaluate(`(async()=>{const frame=document.createElement('iframe');frame.style.cssText='position:fixed;inset:0;width:680px;height:700px;border:0';const loaded=new Promise(done=>frame.addEventListener('load',done,{once:true}));document.body.append(frame);await loaded;const doc=frame.contentDocument;for(const style of document.querySelectorAll('style'))doc.head.append(style.cloneNode(true));doc.body.append(document.querySelector('.navigation-panel'));window.testFrame=frame;await new Promise(done=>frame.contentWindow.requestAnimationFrame(()=>frame.contentWindow.requestAnimationFrame(done)));frame.contentWindow.focus();})()`);
 await evaluate(`(()=>{const win=testFrame.contentWindow,button=win.document.querySelector('.navigation-start'),r=button.getBoundingClientRect();button.dispatchEvent(new win.MouseEvent('contextmenu',{button:2,clientX:r.left,clientY:r.bottom,bubbles:true,cancelable:true}));})()`);await until(()=>evaluate(`!!testFrame.contentDocument.querySelector('.navigation-scene-picker')`),'detached context menu');assert.equal(requests.length,before);await evaluate(`(()=>{const win=testFrame.contentWindow;win.document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));})()`);await until(()=>evaluate(`!testFrame.contentDocument.querySelector('.navigation-scene-picker')`),'detached Escape');assert.equal(await evaluate(`testFrame.contentDocument.activeElement.classList.contains('navigation-start')`),true);await evaluate(`(()=>{const win=testFrame.contentWindow;win.document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown',{key:'ContextMenu',bubbles:true,cancelable:true}));})()`);await until(()=>evaluate(`!!testFrame.contentDocument.querySelector('.navigation-scene-picker')`),'detached reopen');await evaluate(`testFrame.contentDocument.querySelector('[data-scene="ナビ水面波紋3D"]').click()`);await until(()=>requests.length===before+1,'detached run');await evaluate(`document.querySelector('#app').append(testFrame.contentDocument.querySelector('.navigation-panel'));testFrame.remove()`);
 await reset();before=requests.length;p=await mouse('mousePressed','.navigation-start');await evaluate('dispose()');await sleep(600);await mouse('mouseReleased',p);assert.equal(requests.length,before,'unmount');assert.equal(await menu(),false);assert.deepEqual(errors,[]);
 }
 await evaluate('dispose()');assert.deepEqual(errors,[]);
 console.log((useDist?'DIST: ':'SOURCE: ')+(scenesOnly?'PASS: Navi menu selection and rendering of all 10 scenes. Screenshots: '+output:'PASS: real Vue normal/held clicks, compact right-click menus, all 10 selected scenes, outside/Escape/blur/project/unmount dismissal, keyboard, touch without hold picker, cross-document menus, embedded Code draft append without sending, persistent drafts across hide/show, research/evaluation labels and active-button click/Enter/Space cancellation. Screenshots: '+output));
}catch(error){try{console.log(JSON.stringify({failure:error.message,requests,cancellations,dom:await evaluate(`(()=>{const doc=window.testFrame?.contentDocument||document,p=doc.querySelector('.navigation-panel');return {iframe:!!window.testFrame,frameLoaded:doc.readyState,panel:!!p,buttons:[...doc.querySelectorAll('.navigation-run-actions button')].map(b=>({class:b.className,disabled:b.disabled,text:b.textContent})),menus:doc.querySelectorAll('.navigation-scene-picker').length,text:p?.textContent};})()`)}));await capture('failure');}catch(diagnostic){console.log('DIAGNOSTIC: '+diagnostic.message);}throw error;}finally{socket?.close();if(chrome.exitCode===null&&chrome.signalCode===null){const exited=once(chrome,'exit');chrome.kill();await exited;}for(const stream of codeStreams)stream.end();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await sleep(200);removeMockDirectory(temporary);}
