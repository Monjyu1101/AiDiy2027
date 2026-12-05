// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {app}=require('electron');
const {checkIdle,until,sleep,holdMove,probeBackground}=require('./window-move-probe.cjs');
const kind=process.env.AIDIY_DEVELOPMENT_KIND;let started=false;
app.on('browser-window-created',(_,win)=>{
 if(started)return;started=true;win.webContents.setBackgroundThrottling(false);
 win.webContents.once('did-finish-load',async()=>{
  try{
   const js=s=>win.webContents.executeJavaScript(s,true);
   await sleep(1200);win.showInactive();
   await until(()=>win.isVisible()&&js("document.body.innerText.trim().length>10&&!document.documentElement.classList.contains('desktop-opening')"),kind+'本番画面');
   await sleep(700);await checkIdle(win,kind+'_初期表示');
   const fold=await js("!!document.querySelector('.code-panel-toggle')");
   if(fold){await js("document.querySelector('.code-panel-toggle').click()");await sleep(600);await checkIdle(win,kind+'_折畳');await js("document.querySelector('.code-panel-toggle').click()");await sleep(600);await checkIdle(win,kind+'_展開');}
   const background=await probeBackground(win.webContents);const drag=await holdMove(win,win.webContents,background,kind+'_長押し');
   console.log(JSON.stringify({kind,passed:true,fold,drag}));app.exit(0);
  }catch(error){console.error(kind,error);try{console.error(await win.webContents.executeJavaScript("JSON.stringify({text:document.body.innerText.slice(0,300),classes:document.documentElement.className})"),win.isVisible(),win.getBounds());}catch{}app.exit(1);}
 });
});
setTimeout(()=>{console.error(kind+'表示試験期限');app.exit(1);},60000).unref();
require('../desktop.cjs');
