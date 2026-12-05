// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
'use strict';
const {メモ窓を作成}=require('../../memo/ウィンドウ.cjs');
const {app,BrowserWindow,session,ipcMain,dialog,Menu,screen,shell}=require('electron');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {programDataDirectory,preparePrivateDirectory}=require('../../../frontend_aide/host/scripts/project-storage.cjs');
const {アイコンメニューを作成}=require('./アイコンメニュー.cjs');
const {拡大表示}=require('../../../frontend_aide/host/scripts/window-opening.cjs');
const {ミニ表示を作成,ミニ高さは有効,ミニ寸法}=require('./ミニ表示.cjs');
const {マイクロ表示を作成,閉じた幅}=require('./マイクロ表示.cjs');
const {画面サイズ演出を作成}=require('./サイズ切替.cjs');
const {通常窓サイズを作成}=require('./通常窓サイズ.cjs');
const {表示切替基準を作成,初期右下位置}=require('./表示切替位置.cjs');
const {標準タイトル操作を取り付け}=require('./標準タイトル操作.cjs');
const {createPanelCollapse}=require('../../../frontend_aide/デスクトップ/パネル折り畳み.cjs');
const {createCodeDrag}=require('../../../frontend_aide/デスクトップ/code-drag.cjs');
const {checkPort}=require('./ポート接続.cjs');
const {attachNativeWindowMove}=require('../../../frontend_aide/デスクトップ/長押し窓移動.cjs');
const {createWindowPins,pinLevel}=require('../../../frontend_aide/デスクトップ/最前面ピン.cjs');
const {起動状態を読む,終了確認を作成}=require('./終了確認.cjs');
const {アプリ名,Macメニューを設定}=require('./MacOS-Menu.cjs');
if(process.platform==='darwin')app.setName(アプリ名);
// 単体ファイル起動では既定の Electron プロファイルが Avatar と重なり、
// 相互に別インスタンスと誤認する。排他ロック・キャッシュを Diag 専用にする。
const projectRoot=path.resolve(__dirname,'../../..');
const profile=programDataDirectory(projectRoot,'aidiy_diag',projectRoot,['electron']);
preparePrivateDirectory(profile);
app.setPath('userData',profile);
app.setPath('sessionData',profile);
let window, failed=false,終了確認,メモ,memoOnlyMode=false,started=false,showDiag,promoting;
const pendingIntents=[];
function stopEmptyMemo(){if(started&&memoOnlyMode&&!promoting&&!メモ?.busy&&メモ?.count===0&&window&&!window.isDestroyed()){終了確認?.許可();window.close();}}
function promoteServer(cwd){
 return new Promise(resolve=>{
  const requestId=randomUUID();let done=false;
  const finish=ok=>{if(done)return;done=true;clearTimeout(timer);process.off('message',receive);process.off('disconnect',closed);resolve(ok);};
  const receive=value=>{if(value?.type==='diag-promoted'&&value.requestId===requestId)finish(value.ok===true);};
  const closed=()=>finish(false),timer=setTimeout(closed,5000);
  process.on('message',receive);process.once('disconnect',closed);
  try{process.send({type:'diag-promote',requestId,cwd},error=>{if(error)closed();});}catch{closed();}
 });
}
function instanceIntent(intent){
 if(!started){pendingIntents.push(intent);return;}
 if(!window||window.isDestroyed())return;
 if(intent.mode==='memo'){void メモ.openSystem(intent.newMemo===true).then(stopEmptyMemo);return;}
 if(!memoOnlyMode){if(window.isMinimized())window.restore();window.show();window.focus();return;}
 if(promoting)return;
 const cwd=intent.cwd||projectRoot;
 if(typeof cwd!=='string'||cwd.length>4096||/[\x00-\x1f]/.test(cwd)||!path.isAbsolute(cwd))return;
 promoting=(async()=>{if(!await promoteServer(cwd)){try{await dialog.showMessageBox(window,{type:'error',title:'AiDiy Diag',message:'Diag画面を開けませんでした。起動フォルダを確認して再試行してください。',buttons:['閉じる']});}catch{}return;}memoOnlyMode=false;if(!await showDiag()){memoOnlyMode=true;window.hide?.();}})().catch(async()=>{memoOnlyMode=true;window?.hide?.();try{await dialog.showMessageBox({type:'error',title:'AiDiy Diag',message:'Diag画面を開けませんでした。メモは開いたままです。再試行してください。',buttons:['閉じる']});}catch{}}).finally(()=>{promoting=null;stopEmptyMemo();});
 }
const pins=createWindowPins({onChanged:(target,state)=>{
  if(!target.isDestroyed()&&!target.webContents.isDestroyed())target.webContents.send('diag:pin-state',state);
}});
function fail(code) {
  if(failed)return;failed=true;
  // 例外本文や loadURL の URL は返さず、固定の原因コードだけを IPC へ送る。
  if(process.connected && process.send){
    const fallback=setTimeout(()=>app.exit(1),250);fallback.unref?.();
    try{process.send({type:'diag-failed',code},()=>{clearTimeout(fallback);app.exit(1);});}catch{app.exit(1);}
  }else app.exit(1);
}
function validUrl(value) {
  const url=new URL(value);
  if(url.protocol!=='http:' || url.hostname!=='127.0.0.1' || !url.port || url.username || url.password || url.search || !/^#token=[A-Za-z0-9_-]{43}$/.test(url.hash)) throw new Error('invalid URL');
  return url;
}
async function start(value,{memoOnly=false,newMemo=false}={}) {
  memoOnlyMode=memoOnly===true;
  let url;try{url=validUrl(value);}catch{fail('URL');return;}
  await app.whenReady();
  const initialMini=!memoOnlyMode&&await checkPort(8095)===true;
  // 通常表示もミニと同じく、主画面の作業領域の右下角から8 DIP内側で表示を始める。
  const area=screen.getPrimaryDisplay().workArea,通常表示の余白=8;
  if(failed||!process.connected)return;
  // 非永続 session。preload は固定ウィンドウ操作だけ公開し、Node・任意IPCは公開しない。
  const isolated=session.fromPartition('aidiy-diag-'+process.pid,{cache:false});
  isolated.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  isolated.setPermissionCheckHandler(()=>false);
  isolated.webRequest.onBeforeRequest((details,callback)=>{
    try {const target=new URL(details.url);callback({cancel:target.origin!==url.origin});} catch {callback({cancel:true});}
  });
  window=new BrowserWindow({...初期右下位置(area,{width:800,height:600},通常表示の余白),title:'AiDiy Diag',icon:path.join(__dirname,memoOnlyMode?'../../static/AiDiy_memo.png':'../../static/AiDiy_diag.png'),show:false,frame:false,roundedCorners:false,transparent:true,hasShadow:false,backgroundColor:'#00000000',minWidth:420,minHeight:320,webPreferences:{session:isolated,preload:path.join(__dirname,'preload.cjs'),additionalArguments:initialMini?['--aidiy-diag-initial-mini']:[],nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  window.setMenuBarVisibility(false);
  pins.register(window);
  メモ=メモ窓を作成({BrowserWindow,ipcMain,dialog,screen,url,session:isolated,onEmpty:stopEmptyMemo,isStandalone:()=>memoOnlyMode});
  終了確認=終了確認を作成({window,終了前確認:()=>メモ.closeForParent(),状態取得:()=>起動状態を読む(url.href),確認:(parent,options)=>dialog.showMessageBox(parent,options)});
  Macメニューを設定({app,Menu,window,icon:path.join(__dirname,memoOnlyMode?'../../static/AiDiy_memo.png':'../../static/AiDiy_diag.png')});
  const sizeEffect=画面サイズ演出を作成(BrowserWindow,window,{topmostLevel:()=>micro.active&&process.platform==='win32'?'pop-up-menu':pinLevel});
  const sizingWindow=通常窓サイズを作成(sizeEffect.window||window,screen);
  const displayPosition=表示切替基準を作成(screen);
  const mini=ミニ表示を作成(sizingWindow,{screen,位置:displayPosition});
  const micro=マイクロ表示を作成(sizingWindow,{screen,位置:displayPosition,pins:{setLocked:(_target,value)=>pins.setLocked(window,value),state:()=>pins.state(window)}});
  window.once('closed',()=>sizeEffect.中止());
  let firstLoad=true,opening=false,pendingMicroHeight,displaySwitch=false,displayOrigin;
  let maximizeOperation,panelCollapsed=false,panelBusy=false,panelRevision=0;
  const panelRecord={window:sizingWindow,kind:'diag',revision:0};
  const collapsePanel=createPanelCollapse({trustedEvent:()=>panelRecord});
  const panelDrag=createCodeDrag({screen,trustedEvent:()=>null}).forRecord(panelRecord);
  function 最大化取消(){if(maximizeOperation){maximizeOperation=undefined;sizeEffect.中止();}titleControls.cancel();}
  window.once('closed',()=>最大化取消());
  const 標準操作可能=()=>!panelCollapsed&&!panelBusy&&!mini.active&&!micro.active&&!opening&&!displaySwitch&&!sizeEffect.active;
  function 最大化切替(){
    if(!標準操作可能()||window.isFullScreen?.())return false;
    titleControls.cancel();const operation={};maximizeOperation=operation;
    const maximized=sizingWindow.isMaximized(),target=maximized?sizingWindow.getNormalBounds():screen.getDisplayMatching(window.getBounds()).workArea;
    return sizeEffect.準備(target).then(async ready=>{
      if(!ready||maximizeOperation!==operation||window.isDestroyed()||window.isMinimized()||window.isFullScreen?.()||mini.active||micro.active||displaySwitch)return false;
      if(maximized)sizingWindow.unmaximize();else sizingWindow.maximize();return sizeEffect.完了();
    }).finally(()=>{if(maximizeOperation===operation){maximizeOperation=undefined;if(sizeEffect.active)sizeEffect.中止();}});
  }
  const titleControls=標準タイトル操作を取り付け(sizingWindow,screen,{enabled:標準操作可能,toggleMaximize:最大化切替});
  // 長押しも同じ疑似最大化状態を見る。標準タイトルはDOM側で対象外にする。
  attachNativeWindowMove(sizingWindow,screen,'diag');
  window.webContents.on('did-start-loading',()=>{
    最大化取消();panelCollapsed=false;panelBusy=false;panelRevision++;
    // 初回の描画前に窓の寸法を決め、再読込時は通常表示へ戻す。
    sizeEffect.中止();displaySwitch=false;displayOrigin=undefined;micro.set(false);pendingMicroHeight=undefined;mini.set(firstLoad&&initialMini,{initial:true});firstLoad=false;
  });
  const iconMenu=アイコンメニューを作成(window);
  let selectingFolder=false;
  ipcMain.handle('diag:window',(event,action,value)=>{
    if(!window || window.isDestroyed() || event.sender!==window.webContents || event.senderFrame!==window.webContents.mainFrame)return false;
    if(action==='prepareMemos')return memoOnlyMode?false:メモ.prepareRefresh();
    if(action==='refreshMemos')return memoOnlyMode||typeof value!=='boolean'?false:メモ.refresh(value);
    if(action==='openMemo')return typeof value==='boolean'?メモ.open(value):false;
    if(action==='collapsePanel'){
      if(typeof value!=='boolean'||micro.active||opening||displaySwitch||sizeEffect.active)return {ok:false};
      titleControls.cancel();const revision=++panelRevision,previous=panelCollapsed;panelCollapsed=value;panelBusy=true;
      return collapsePanel(event,value).then(result=>{if(panelRevision===revision){panelBusy=false;if(!result.ok)panelCollapsed=previous;}return result;});
    }
    if(action==='beginWindowMove')return !micro.active&&!opening&&!displaySwitch&&!sizeEffect.active?panelDrag.begin():null;
    if(action==='moveWindow')return typeof value==='string'&&panelDrag.move(value);
    if(action==='endWindowMove'){if(typeof value==='string')panelDrag.end(value);return false;}
    if((panelCollapsed||panelBusy)&&['beginDisplay','startMini','startMicro','maximize'].includes(action))return false;
    if(action==='microMenu'){
      if(!micro.active||opening||displaySwitch||!Array.isArray(value)||value.length>32||value.some(item=>!item||typeof item.key!=='string'||!/^(app|cli):[a-z_]+$/.test(item.key)||typeof item.label!=='string'||item.label.length>100||item.enabled!==undefined&&typeof item.enabled!=='boolean'||item.reason!==undefined&&(typeof item.reason!=='string'||item.reason.length>200)))return false;
      const send=action=>{if(window.isDestroyed())return;if(action==='memo'){void メモ.open(true);return;}window.webContents.send('diag:micro-menu',action);};
      iconMenu.open(value,send);return true;
    }
    if(action==='beginDisplay'){
      最大化取消();
      if(!['normal','mini','micro'].includes(value)||opening||displaySwitch||sizeEffect.active)return false;
      displayOrigin=window.getBounds();
      const base=micro.normalBounds||mini.normalBounds||window.getNormalBounds();
      const target=displayPosition.計算(displayOrigin,value==='micro'?{width:閉じた幅,height:閉じた幅}:value==='mini'?ミニ寸法:base,{画面内:value==='micro'});
      pendingMicroHeight=undefined;displaySwitch=true;
      return sizeEffect.準備(target).then(ready=>{if(!ready)displaySwitch=false;return ready;});
    }
    if(action==='finishDisplay'){
      if(pendingMicroHeight!==undefined){micro.resizeLabel(pendingMicroHeight);pendingMicroHeight=undefined;}
      return sizeEffect.完了({beforeCapture:()=>{if(pendingMicroHeight!==undefined){micro.resizeLabel(pendingMicroHeight);pendingMicroHeight=undefined;}}}).finally(()=>{
        // アイコン化専用の最前面層を演出の完了後にも適用する。
        micro.最前面維持();
        displaySwitch=false;displayOrigin=undefined;pendingMicroHeight=undefined;
      });
    }
    if(action==='selectProject'){
      if(selectingFolder)return null;selectingFolder=true;
      return dialog.showOpenDialog(window,{title:'プロジェクトフォルダを選択',properties:['openDirectory']}).then(result=>result.canceled?null:result.filePaths[0]||null).finally(()=>{selectingFolder=false;});
    }
    if(action==='startMini'){
      最大化取消();
      if(typeof value!=='boolean'||micro.active)return false;
      if(!displaySwitch&&!opening&&window.isVisible()&&value!==mini.active)return sizeEffect.準備(mini.演出範囲(value)).then(ready=>ready&&mini.set(value));
      return mini.set(value,{origin:displayOrigin});
    }
    if(action==='startMicro'){
      最大化取消();
      if(typeof value!=='boolean'||opening||sizeEffect.active&&!displaySwitch||mini.active)return false;
      return micro.set(value,{origin:displayOrigin});
    }
    // アイコンを離れる途中のwatcher/遅延収納で、撮影済みの元窓を動かさない。
    if(action==='expandMicro')return !opening&&!displaySwitch&&!sizeEffect.active&&value&&typeof value==='object'?micro.expand(value.expanded,value.count):false;
    if(action==='resizeMicroLabel'){
      if(!Number.isInteger(value)||value<18||value>4096||opening)return false;
      // 準備中は旧画面を撮影するため寸法を変えず、完成画像の前に測定値を反映する。
      if(displaySwitch){pendingMicroHeight=value;return true;}
      return !sizeEffect.active?micro.resizeLabel(value):false;
    }
    if(action==='beginMicroMove')return micro.beginMove();
    if(action==='moveMicro')return typeof value==='string'&&micro.move(value);
    if(action==='endMicroMove'){if(typeof value==='string')micro.endMove(value);return false;}
    if(action==='finishMini')return displaySwitch?true:sizeEffect.完了();
    // 旧画面の高さ通知はミニ中だけ受理し、窓の寸法は維持する。
    if(action==='resizeMini')return mini.active&&ミニ高さは有効(value);
    if(action==='isMaximized')return sizingWindow.isMaximized();
    if(action==='getPinState')return pins.state(window);
    if(action==='togglePin')return pins.toggle(window);
    if(action==='minimize'){最大化取消();window.minimize();}
    else if(action==='maximize')return 最大化切替();
    else if(action==='close'){最大化取消();window.close();}
    return false;
  });
  window.webContents.setWindowOpenHandler(({url:target}={})=>{
    const sites=require('../ui/components/導入状況/公式サイト.json');
    if(Object.values(sites).includes(target))void shell.openExternal(target).catch(()=>{});
    return {action:'deny'};
  });
  window.webContents.on('will-navigate',event=>event.preventDefault());
  window.webContents.on('will-redirect',event=>event.preventDefault());
  window.webContents.on('will-attach-webview',event=>event.preventDefault());
  let diagLoadFailed=false;
  window.webContents.once('did-fail-load',(_event,_code,_description,_url,isMainFrame)=>{if(isMainFrame!==false){if(promoting)diagLoadFailed=true;else fail('LOAD');}});
  window.webContents.once('render-process-gone',()=>{if(promoting)diagLoadFailed=true;else fail('RENDERER');});
  showDiag=async()=>{
  diagLoadFailed=false;
  try{await window.loadURL(url.href);}catch{diagLoadFailed=true;}
  if(diagLoadFailed){
   if(!promoting)fail('LOAD');else try{await dialog.showMessageBox(window,{type:'error',title:'AiDiy Diag',message:'Diag 画面を開けませんでした。メモは開いたままです。再度 Diag を起動してください。',buttons:['閉じる']});}catch{}
   return false;
  }
  if(failed || window.isDestroyed())return;
  // Code / Live / Term / AIDE と同じ共通演出。内容は拡大完了後にフェード表示する。
  await window.webContents.executeJavaScript("document.documentElement.classList.add('desktop-opening','desktop-window')");
  opening=true;
  const shown=await 拡大表示(BrowserWindow,window,{background:'#080b10'});opening=false;
  if(!shown || failed)return;
  await window.webContents.executeJavaScript("document.documentElement.classList.remove('desktop-opening')");
  if(!failed && !window.isDestroyed())void メモ.open();
  return !failed&&!window.isDestroyed();
  };
  if(memoOnlyMode){if(!await メモ.openSystem(newMemo===true)){fail('LOAD');return;}}else if(!await showDiag())return;
  started=true;for(const intent of pendingIntents.splice(0))instanceIntent(intent);
  if(!failed && !window.isDestroyed() && process.connected)process.send({type:'diag-shown'},error=>{if(error)fail('IPC');});
  stopEmptyMemo();
}
// 同じ作業環境の診断ウィンドウは1つだけ。2つ目は既存ウィンドウを前面に出し、起動元へ固定の通知だけ返して終了する。
function existing() {
  const done=()=>app.exit(0);
  if(process.connected && process.send){const fallback=setTimeout(done,250);fallback.unref?.();try{process.send({type:'diag-existing'},()=>{clearTimeout(fallback);done();});}catch{done();}}
  else done();
}
function primary() {
  // 呼出元Nodeだけが問い合わせる。現在のDiag窓がある画面を選び、パネル位置は返さない。
  process.on('message',message=>{
    if(message?.type!=='diag-launch-display'||typeof message.requestId!=='string'||!/^[a-f0-9-]{36}$/.test(message.requestId)||!process.connected)return;
    let workArea=null;
    if(window&&!window.isDestroyed())try{workArea=screen.getDisplayMatching(window.getBounds()).workArea;}catch{}
    try{process.send({type:'diag-launch-display',requestId:message.requestId,workArea},()=>{});}catch{}
  });
  app.on('second-instance',(_event,_argv,_cwd,data)=>{
    const intent=data||{mode:'diag'};
    if(!['memo','diag'].includes(intent.mode)||intent.newMemo!==undefined&&typeof intent.newMemo!=='boolean')return;
    instanceIntent(intent);
  });
  // Electron on Windows replaces stdin with an empty EOF stream. Use the inherited Node IPC channel.
  const timer=setTimeout(()=>fail('TIMEOUT'),10000);
  process.once('message',message=>{
    clearTimeout(timer);
    if(message?.type!=='diag-start' || typeof message.url!=='string' || message.url.length>4096){fail('IPC');return;}
    start(message.url,{memoOnly:message.memoOnly===true,newMemo:message.newMemo===true}).catch(()=>fail('WINDOW'));
  });
  process.once('disconnect',()=>{clearTimeout(timer);終了確認?.許可();app.quit();});
  if(process.connected && process.send){
    try{process.send({type:'diag-ready'},error=>{if(error)fail('IPC');});}catch{fail('IPC');}
  }else{clearTimeout(timer);fail('IPC');}
  app.on('window-all-closed',()=>app.quit());
}
const launchIntent=(process.argv||[]).includes('--aidiy-memo-only')?{mode:'memo',newMemo:(process.argv||[]).includes('--aidiy-memo-new')}:{mode:'diag',cwd:process.cwd?.()||projectRoot};
if(app.requestSingleInstanceLock(launchIntent))primary();else existing();
