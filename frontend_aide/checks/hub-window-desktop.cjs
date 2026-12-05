// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {app,BrowserWindow,screen}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs'),{join,basename}=require('node:path');
const {holdMove,until,sleep,checkIdle}=require('./window-move-probe.cjs');
const output=process.env.AIDIY_HUB_WINDOW_EVIDENCE;
if(!output)throw Error('check-hub-window-desktop.mjsから起動してください。');
const js=(win,source)=>win.webContents.executeJavaScript(source,true);
const hubs=()=>BrowserWindow.getAllWindows().filter(w=>!w.isDestroyed()&&w.getTitle()==='AiDiy AIDE / HUB');
const capture=async(w,name)=>fs.writeFileSync(join(output,name+'.png'),(await w.webContents.capturePage()).toPNG());
let started=false;
app.on('browser-window-created',(_,owner)=>{
 if(started)return;started=true;
 owner.webContents.once('did-finish-load',async()=>{
  try{
   await until(()=>js(owner,"!!document.querySelector('.aide-welcome button')||[...document.querySelectorAll('button')].some(b=>b.textContent==='AiDiy接続利用')"),'AIDE起動');
   await js(owner,"[...document.querySelectorAll('button')].find(b=>b.textContent==='AiDiy接続利用').click()");
   await until(()=>js(owner,"[...document.querySelectorAll('button')].some(b=>b.textContent==='HUB'&&!b.disabled)"),'接続利用');
   const open=async()=>{const result=await js(owner,"window.aidiyWindow.openApp('hub')");assert.equal(result.ok,true,result.error);await until(()=>hubs().length===1,'独立HUB');const w=hubs()[0];await until(()=>js(w,"!!document.querySelector('.hub-panel')"),'HUB本文');await sleep(300);return w;};
   let hub=await open();const initial=hub.getBounds(),area=screen.getDisplayMatching(owner.getBounds()).workArea;
   // Windowsの表示倍率による物理ピクセル↔DIPの丸めだけを許容する。
   assert.ok(Math.abs(initial.width-Math.min(600,area.width))<=1);assert.ok(Math.abs(initial.height-Math.min(600,area.height))<=1);
   assert.ok(Math.abs(initial.x-(area.x+(area.width-initial.width)/2))<=2);assert.ok(Math.abs(initial.y-(area.y+(area.height-initial.height)/2))<=2);
   assert.equal(await js(owner,"document.querySelectorAll('.hub-panel').length"),0);
   assert.equal(await js(hub,"document.querySelectorAll('[role=dialog]').length"),0);
   assert.equal(await js(hub,"document.querySelector('.hub-project').textContent.trim()"),'プロジェクト: '+basename(process.env.AIDIY_DEVELOPMENT_PROJECT));
   assert.equal(await js(hub,"document.querySelector('.hub-project').title"),process.env.AIDIY_DEVELOPMENT_PROJECT);
   assert.equal(await js(hub,"document.querySelectorAll('.hub-heading h1,.hub-eyebrow').length"),0);
   assert.equal(await open(),hub,'二度開いても同じ窓');await capture(hub,'hub-initial');
   if(process.env.AIDIY_TEST_ELECTRON_IDLE_OUTPUT)await checkIdle(hub,'HUB独立');
   const drag=await holdMove(hub,hub.webContents,'.hub-panel','HUB_native_hold');
   const moved=hub.getBounds();assert.notEqual(moved.x,initial.x);
   await js(hub,"document.querySelector('.code-panel-toggle').click()");await sleep(400);
   assert.ok(hub.getBounds().height<=Math.ceil(31*hub.webContents.getZoomFactor())+2);
   assert.equal(await js(hub,"getComputedStyle(document.querySelector('.hub-content')).display"),'none');await capture(hub,'hub-folded');
   hub.close();await until(()=>hubs().length===0,'HUB終了');
   const sizes=[];
   for(let i=0;i<3;i++){
    hub=await open();sizes.push(hub.getBounds());assert.deepEqual(hub.getBounds(),moved,'閉じて再表示しても位置・通常寸法を維持');
    if(i<2){hub.close();await until(()=>hubs().length===0,'再表示前の終了');}
   }
   await capture(hub,'hub-restored');
   const saved=JSON.parse(fs.readFileSync(join(process.env.AIDIY_DEVELOPMENT_PROJECT,'_AIDIY/aidiy_aide/hub-window.json'),'utf8'));
   assert.deepEqual(saved.bounds,moved);
   fs.writeFileSync(join(output,'result.json'),JSON.stringify({passed:true,initial,moved,drag,sizes,saved},null,2));
   console.log('PASS: HUB中央表示・独立起動・重複防止・native長押し移動・折りたたみ・3回再表示の座標と寸法保持');
   await js(owner,'window.aidiyWindow.endSession()');app.exit(0);
  }catch(error){console.error(error);fs.writeFileSync(join(output,'error.txt'),String(error.stack));app.exit(1);}
 });
});
require('../desktop.cjs');
