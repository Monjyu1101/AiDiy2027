// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
const {app,BrowserWindow,WebContentsView,session,screen}=require('electron');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {createServer}=require('node:http');
const {setTimeout:delay}=require('node:timers/promises');
const {createBrowserViews}=require('../デスクトップ/ブラウザ.cjs');

async function checkPageScale(contents,expected){
 // getZoomFactor() だけでは manual モードで本文が描画されない回帰を検出できない。
 const read=()=>contents.executeJavaScript('window.devicePixelRatio');
 for(let n=0;n<50;n++){
  if(Math.abs(await read()-expected)<.003)return;
  await delay(50);
 }
 assert.ok(Math.abs(await read()-expected)<.003,'描画倍率が '+expected+' になりません');
}

(async()=>{
 await app.whenReady();
 const server=createServer((_req,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><body><div style="width:100px;background:cyan">Browser zoom</div>');
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 const window=new BrowserWindow({frame:false,width:800,height:600});
 await window.loadURL('data:text/html,<body>Browser controls');
 const record={window,url:'http://localhost:1',kind:'browser',browserSession:'zoom-probe'};
 const pages=[];
 const browser=createBrowserViews({BrowserWindow,WebContentsView,session,screen,projectRoot:process.cwd(),trustedEvent:()=>record});
 const action=(name,value)=>browser.action({sender:window.webContents},name,value);
 const first=browser.attach(record,origin,true,true,'online',contents=>pages.push(contents));
 const {width,height}=window.getContentBounds();
 assert.equal((await action('bounds',{left:0,top:50,width,height:height-50})).ok,true);
 await once(first,'did-finish-load');
 const {activeTabId}=await action('state');
 const scale=await first.executeJavaScript('devicePixelRatio');
 const hostScale=await window.webContents.executeJavaScript('devicePixelRatio');
 await checkPageScale(first,hostScale);
 assert.equal((await action('zoom',1)).zoomPercent,110);
 await checkPageScale(first,scale*1.1);

 assert.equal((await action('navigate',origin+'/next')).ok,true);
 await once(first,'did-finish-load');
 await checkPageScale(first,scale*1.1);
 assert.equal((await action('tab-new',origin+'/same-origin')).zoomPercent,100);
 const second=pages[1];await once(second,'did-finish-load');
 await checkPageScale(second,scale);

 await action('tab-select',activeTabId);
 // OS の入力ではなく、Electron が通知する1回分のホイール要求から検証する。
 first.emit('zoom-changed',{},'in');
 assert.equal((await action('state')).zoomPercent,120);
 await checkPageScale(first,scale*1.2);
 await checkPageScale(second,scale);
 await checkPageScale(window.webContents,hostScale);
 if(process.env.AIDIY_BROWSER_ZOOM_IMAGE){
  const {writeFileSync}=require('node:fs');
  writeFileSync(process.env.AIDIY_BROWSER_ZOOM_IMAGE,(await first.capturePage()).toPNG());
 }
 console.log('Browser zoom: actual rendering, navigation, tab independence, wheel request, and unchanged host passed.');
})().then(()=>app.exit(0),error=>{console.error(error);app.exit(1);});
setTimeout(()=>{console.error('Browser zoom probe timed out.');app.exit(2);},20000).unref();
