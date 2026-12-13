// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {app,BrowserWindow,WebContentsView,session,ipcMain,screen}=require('electron');
const {mkdtempSync,mkdirSync,writeFileSync}=require('node:fs');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {createBrowserViews}=require('../デスクトップ/ブラウザ.cjs');
const {createWindowPins}=require('../デスクトップ/最前面ピン.cjs');
const root=resolve(__dirname,'..'),output=join(root,'temp/browser-scale-check');mkdirSync(output,{recursive:true});
const profile=process.argv[2];
if(!profile)throw Error('check-browser-scale.mjs から起動してください。');
app.setPath('userData',profile);
app.setPath('sessionData',profile);
const project=mkdtempSync(join(output,'project-'));
writeFileSync(join(project,'index.html'),'<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#102030;color:white;font:24px sans-serif;padding:30px}h1{color:cyan}</style><h1>Browser 倍率・FHD表示試験</h1><p>静止した本文です。</p>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let server;
app.whenReady().then(async()=>{
 try{
  const {startDevelopment}=await import('../server.mjs');
  const state={active:true,mode:'online',connected:true,startedAt:1,project:{path:project,name:'倍率表示試験'}};
  server=await startDevelopment(project,{kind:'browser',connection:{state:()=>state,connect:async()=>state,close(){}}});
  const win=new BrowserWindow({show:false,frame:false,roundedCorners:false,enableLargerThanScreen:true,width:1000,height:700,webPreferences:{backgroundThrottling:false,preload:join(root,'デスクトップ/preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
  const record={kind:'browser',window:win,url:server.url,browserSession:'倍率試験'};
  const windowPins=createWindowPins();windowPins.register(win);
  const control=createBrowserViews({BrowserWindow,WebContentsView,session,screen,windowPins,trustedEvent:event=>event.sender===win.webContents?record:control.trustedHeader(event),projectRoot:project});
  const page=control.attach(record,pathToFileURL(join(project,'index.html')).href,false);control.setAvailable(record,true,true,'online');page.setBackgroundThrottling(false);
  ipcMain.handle('development:browser-action',(event,name,value)=>control.action(event,name,value));
  ipcMain.handle('development:window',(_event,name)=>name==='title'?'Browser 倍率試験':name==='pin-state'?{pinned:false,ready:true}:name==='isMaximized'?win.isMaximized():false);
  await win.loadURL(server.url+'#browser');win.show();
  const js=source=>win.webContents.executeJavaScript(source,true);
  for(let i=0;i<100&&!await js("!!document.querySelector('.browser-window-sizes button')");i++)await sleep(50);
  const calls=[],nativeSet=win.setBounds.bind(win);win.setBounds=(...args)=>{calls.push({at:Date.now(),requested:args[0]});return nativeSet(...args);};
  const results=[];
  for(const zoom of [1,1.25]){
   win.webContents.setZoomFactor(zoom);await sleep(500);
   for(const preset of ['fhd','portrait','fhd']){
    await js(`document.querySelectorAll('.browser-window-sizes button')[${preset==='fhd'?0:1}].click()`);
    await sleep(1000);const count=calls.length,rects=new Map();let frames=0;
    const start=Date.now();while(Date.now()-start<4000){const b=win.getBounds();rects.set(JSON.stringify(b),b);frames++;await sleep(50);}
    const view=win.contentView.children.find(v=>v.webContents===page);
    assert.equal(view.getVisible(),true,'本文Viewを表示した状態で検証する');
    const sample={zoom,actualHostZoom:win.webContents.getZoomFactor(),preset,scale:screen.getDisplayMatching(win.getBounds()).scaleFactor,frames,idleSetBounds:calls.length-count,bounds:[...rects.values()],view:view.getBounds(),page:await page.executeJavaScript('({width:innerWidth,height:innerHeight,dpr:devicePixelRatio})'),lastCalls:calls.slice(-5)};
    results.push(sample);console.log(JSON.stringify(sample));
    writeFileSync(join(output,`browser-${zoom}-${preset}.png`),(await win.webContents.capturePage()).toPNG());
    writeFileSync(join(output,`page-${zoom}-${preset}.png`),(await page.capturePage()).toPNG());
   }
  }
  writeFileSync(join(output,'result.json'),JSON.stringify(results,null,2));
  assert.ok(results.every(r=>r.idleSetBounds===0&&r.bounds.length===1),'プリセット切替後の静止中にnative寸法補正が続いています');
  console.log('PASS: Browser 125% / FHD・縦表示・FHD復帰後の静止表示');
  win.destroy();await server.close();app.exit(0);
 }catch(error){console.error(error);app.exit(1);}
});
