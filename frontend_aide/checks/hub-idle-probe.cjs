// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {app,BrowserWindow,screen}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs'),{join,basename}=require('node:path');
const {holdMove,until,sleep}=require('./window-move-probe.cjs');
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
   const samples=[];
   for(const zoom of [1,1.1,1.25,1.5]){
    hub.webContents.setZoomFactor(zoom);await sleep(1000);
    const bounds=hub.getBounds();let moves=0,resizes=0;
    const move=()=>moves++,resize=()=>resizes++;
    hub.on('move',move);hub.on('resize',resize);
    const result=await js(hub,`new Promise(resolve=>{
      const selectors=['.hub-window','.panel-brand','.hub-panel','.hub-workspace','.hub-empty','.hub-footer'];
      const values=new Map();let frames=0;const start=performance.now();
      function frame(){frames++;for(const selector of selectors){const r=document.querySelector(selector).getBoundingClientRect();const v=JSON.stringify([r.x,r.y,r.width,r.height]);if(!values.has(selector))values.set(selector,new Set());values.get(selector).add(v);}if(performance.now()-start<6500)requestAnimationFrame(frame);else resolve({frames,rectangles:Object.fromEntries([...values].map(([k,v])=>[k,[...v]])),dpr:devicePixelRatio});}requestAnimationFrame(frame);
    })`);
    hub.removeListener('move',move);hub.removeListener('resize',resize);
    samples.push({zoom,bounds,after:hub.getBounds(),moves,resizes,...result});
    await capture(hub,'idle-'+zoom);
    console.log('IDLE',JSON.stringify(samples.at(-1)));
   }
   fs.writeFileSync(join(output,'idle-result.json'),JSON.stringify(samples,null,2));
   await js(owner,'window.aidiyWindow.endSession()');app.exit(0);
  }catch(error){console.error(error);fs.writeFileSync(join(output,'error.txt'),String(error.stack));app.exit(1);}
 });
});
require('../desktop.cjs');
