// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 本番desktopを読み、HUBの送信先だけ隔離HTTPへ差し替える実画面試験。
const {app,BrowserWindow}=require('electron');
const {writeFileSync}=require('node:fs'),{join}=require('node:path');
const hub=require('../デスクトップ/エージェントハブ.cjs'),original=hub.createProjectHub;
hub.createProjectHub=options=>original({...options,targetResolver:async()=>process.env.AIDIY_FIXTURE_HUB_URL,tokenReader:async()=> 'fixture-hub-token-no-user-credentials'});
let main;
const js=code=>main.webContents.executeJavaScript(code,true);
app.on('browser-window-created',(_,win)=>{if(!main)main=win;});
process.on('message',async message=>{
 if(message?.channel!=='hub-display-test')return;
 try{
  let value;
  if(message.action==='state')value=await js("window.aidiyWindow.projectHub('state')");
  else if(message.action==='text')value=await js('document.body.innerText');
  else if(message.action==='connect')value=await js("[...document.querySelectorAll('button')].find(b=>b.textContent==='AiDiy接続利用')?.click(); true");
  else if(message.action==='code')value=await js("window.aidiyWindow.openApp('code')");
  else if(message.action==='navi')value=await js("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Navi')?.click(); true");
  else if(message.action==='capture'){
   main.showInactive();
   value={title:main.getTitle(),bounds:main.getBounds(),text:await js('document.body.innerText')};
   writeFileSync(join(process.env.AIDIY_FIXTURE_HUB_OUTPUT,process.env.AIDIY_DEVELOPMENT_KIND+'.png'),(await main.webContents.capturePage()).toPNG());
  }else if(message.action==='close'){app.quit();return;}
  else throw Error('不明な試験操作');
  process.send({channel:'hub-display-test',id:message.id,ok:true,value});
 }catch(error){process.send({channel:'hub-display-test',id:message.id,ok:false,error:error.message});}
});
setTimeout(()=>app.exit(1),120000).unref();
require('../desktop.cjs');
