// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {app,BrowserWindow,ipcMain,screen,session,dialog}=require('electron');
const {createServer}=require('node:http');const {readFileSync}=require('node:fs');const {join}=require('node:path');
const {メモ窓を作成}=require('../memo/ウィンドウ.cjs');const {checkIdle,until}=require('../../frontend_aide/checks/window-move-probe.cjs');
const profile=process.argv[2];
if(!profile)throw Error('memo-idle-desktop.mjs から起動してください。');
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.whenReady().then(async()=>{let server;try{
 const note={id:'idle.memo.json',保存先:'fixture',タイトル:'倍率表示試験',本文:'125%で触らず表示している付箋です。',色:'yellow',形式:'memo',revision:'a'.repeat(64)};
 const snapshot={保存先:[{id:'fixture',名前:'試験用',パス:'fixture'}],メモ:[note]};
 server=createServer((req,res)=>{const route=decodeURI(new URL(req.url,'http://localhost').pathname).slice(1);if(['memo.html','memo.js','memo.css'].includes(route)){res.setHeader('content-type',route.endsWith('.js')?'text/javascript':route.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(readFileSync(join(__dirname,'../static',route)));}else{res.setHeader('content-type','application/json');res.end(JSON.stringify(route==='api/メモ'?snapshot:note));}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const control=メモ窓を作成({BrowserWindow,ipcMain,dialog,screen,session:session.defaultSession,url:new URL(`http://127.0.0.1:${server.address().port}/#token=${'a'.repeat(43)}`),readSnapshot:async()=>snapshot,readSystemSnapshot:async()=>({保存先:[],メモ:[]})});
 await control.open();const win=BrowserWindow.getAllWindows()[0];win.showInactive();
 await until(()=>win.webContents.executeJavaScript("document.querySelector('.sticky-title')?.value==='倍率表示試験'&&!document.querySelector('.sticky-text')?.disabled"),'Memo実画面');
 await checkIdle(win,'Memo付箋');console.log('PASS: Memo本番画面・125%静止表示（保存先と通信はメモリ上のfixture）');win.destroy();server.close();app.exit(0);
}catch(e){console.error(e);app.exit(1);}});
setTimeout(()=>{console.error('Memo試験期限');app.exit(1);},30000).unref();
