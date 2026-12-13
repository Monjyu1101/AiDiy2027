// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 本番desktopを読み、HUBの送信先だけ隔離HTTPへ差し替える実画面試験。
const {app,BrowserWindow}=require('electron');
const {writeFileSync,appendFileSync}=require('node:fs'),{join}=require('node:path');
const hub=require('../デスクトップ/エージェントハブ.cjs'),original=hub.createProjectHub;
const tracePath=join(process.env.AIDIY_FIXTURE_HUB_OUTPUT,process.env.AIDIY_DEVELOPMENT_KIND+'-exit-trace.jsonl');
writeFileSync(tracePath,'');
const trace=value=>appendFileSync(tracePath,JSON.stringify({at:Date.now(),...value})+'\n');
hub.createProjectHub=options=>original({...options,targetResolver:async()=>process.env.AIDIY_FIXTURE_HUB_URL,request:async(url,options)=>{
 const {operation}=JSON.parse(options.body),leaving=['参加離脱','ハブ離脱'].includes(operation);
 if(leaving){trace({event:'request',operation});await new Promise(r=>setTimeout(r,Number(process.env.AIDIY_HUB_EXIT_DELAY_MS)||0));}
 try{const response=await fetch(url,options);if(leaving)trace({event:'response',operation,status:response.status});return response;}
 catch(error){if(leaving)trace({event:'error',operation,error:error.message});throw error;}
}});
app.on('before-quit',()=>trace({event:'before-quit'}));
app.on('will-quit',()=>trace({event:'will-quit'}));
let main;
const js=code=>main.webContents.executeJavaScript(code,true);
app.on('browser-window-created',(_,win)=>{if(!main)main=win;});
process.on('message',async message=>{
 if(message?.channel!=='hub-display-test')return;
 try{
  let value;
  if(message.action==='state')value=await js("window.aidiyWindow.projectHub('state')");
  else if(message.action==='text')value=await js('document.body.innerText');
  else if(message.action==='connect')value=await js("(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='AiDiy接続利用'&&!b.disabled);if(!b)return false;b.click();return true;})()");
  else if(message.action==='ready')value=await js("!!document.querySelector('.window-all')&&[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Navi'&&!b.disabled)");
  else if(message.action==='tabs')value=await js("[...document.querySelectorAll('.hub-tabs button')].map(b=>b.textContent.trim())");
  else if(message.action==='code')value=await js("window.aidiyWindow.openApp('code')");
  else if(message.action==='hub')value=await js("window.aidiyWindow.openApp('hub')");
  else if(message.action==='save')value=await js("window.aidiyWindow.layout('save')");
  else if(message.action==='load')value=await js("window.aidiyWindow.layout('load')");
  else if(message.action==='layout')value=await js("window.aidiyWindow.layout('state')");
  else if(message.action==='navi')value=await js("[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Navi')?.click(); true");
  else if(message.action==='enable-links'){
   const input="document.querySelector('.hub-controls input[type=checkbox]')";
   value=0;
   for(const win of BrowserWindow.getAllWindows()){
    if(win.isDestroyed()||!await win.webContents.executeJavaScript(`!!${input}`))continue;
    await win.webContents.executeJavaScript(`{const input=${input};if(!input.checked)input.click();}`,true);value++;
   }
  }else if(message.action==='capture'){
   main.showInactive();
   value={title:main.getTitle(),bounds:main.getBounds(),text:await js('document.body.innerText')};
   writeFileSync(join(process.env.AIDIY_FIXTURE_HUB_OUTPUT,process.env.AIDIY_DEVELOPMENT_KIND+'.png'),(await main.webContents.capturePage()).toPNG());
  }else if(message.action==='close'){trace({event:'close-command'});app.quit();return;}
  else throw Error('不明な試験操作');
  process.send({channel:'hub-display-test',id:message.id,ok:true,value});
 }catch(error){process.send({channel:'hub-display-test',id:message.id,ok:false,error:error.message});}
});
setTimeout(()=>app.exit(1),120000).unref();
require('../desktop.cjs');
