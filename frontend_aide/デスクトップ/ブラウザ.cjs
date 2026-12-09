// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
const {createBrowserStatusView}=require('./ブラウザ状態表示.cjs');
const {randomUUID}=require('node:crypto');
const HOME='http://127.0.0.1:8090/';
const {pathToFileURL,fileURLToPath}=require('node:url');
const {relative,isAbsolute,sep,resolve,basename}=require('node:path');
const {previewFile}=require('./native-preview-actions.cjs');
const {createBrowserSizing}=require('./ブラウザ表示領域.cjs');
const {createBrowserHeader}=require('./ブラウザ全画面パネル.cjs');
const {createBrowserAnalysisWindows}=require('./ブラウザ解析窓.cjs');
const {createBrowserChildWindows}=require('./ブラウザ補助窓.cjs');
const {createBrowserElementLink}=require('./ブラウザ要素連携.cjs');
const {createBrowserContentMonitor}=require('./ブラウザ内容監視.cjs');
// Tools未接続時はGoogle AI、接続中はローカルWebを初期表示する。
const defaultBrowserURL=connected=>connected===true?'http://localhost:8090/':'https://www.google.com/ai';
async function browserStartupURL(connected=false){return defaultBrowserURL(connected);}
function browserFileURL(root,path){return pathToFileURL(previewFile(root,path).full).href;}
// 直接開くのはHTMLと音声・動画。ページ関連ソースは確認した表示URLが必要。
async function browserOpenable(path,displayUrl=''){
 if(displayUrl!==''){const {isPageSource}=await import('../viewer/表示URL.mjs');return isPageSource(path)&&!!await browserDisplayURL(displayUrl);}
 const {MEDIA_PATTERN}=await import('../viewer/media-types.mjs');
 return /\.html?$/i.test(path)||MEDIA_PATTERN.test(path);
}
// 保存された表示URLはアドレス欄の検索語・file URLとは別に厳密に検証する。
async function browserDisplayURL(value){
 const {normalizeDisplayUrls}=await import('../viewer/表示URL.mjs');
 const url=typeof value==='string'&&normalizeDisplayUrls([{url:value}])[0]?.url;
 if(!url)throw Error('表示URLには認証情報を含まない http / https のURLを指定してください。');
 return url;
}
// AiDiy 保守中の登録HTML・public の音声・動画は正式なリンク、それ以外は file:// で開く。
async function browserFileTarget(root,path,displayUrl=''){
 const fileURL=browserFileURL(root,path);
 if(displayUrl!==''){
  const {isPageSource}=await import('../viewer/表示URL.mjs');
  if(!isPageSource(path))throw Error('表示URLはページ関連ソースで利用できます。');
  return browserDisplayURL(displayUrl);
 }
 const [{registeredHTMLURL,publicMediaURL},{MEDIA_PATTERN}]=await Promise.all([import('../viewer/登録HTMLルート.mjs'),import('../viewer/media-types.mjs')]);
 if(MEDIA_PATTERN.test(path))return await publicMediaURL(root,path)||fileURL;
 return await registeredHTMLURL(root,path)||fileURL;
}
function browserURL(value){
 if(typeof value!=='string'||value.length>8192)throw Error('URLまたは検索語を入力してください。');
 const text=value.trim();if(!text)return HOME;if(text==='about:blank')return text;
 if(isAbsolute(text))return pathToFileURL(text).href;
 if(/^file:/i.test(text)){const url=new URL(text);fileURLToPath(url);return url.href;}
 if(/^[a-z][a-z\d+.-]*:/i.test(text)&&!/^https?:/i.test(text)&&! /^(localhost|[\w-]+(?:\.[\w-]+)+):\d+(?:[/?#]|$)/i.test(text))throw Error('http / https のURLを指定してください。');
 const address=/^https?:\/\//i.test(text)?text:/^(localhost(?::\d+)?|\[[\da-f:]+\]|[\w-]+(?:\.[\w-]+)+)(?::\d+)?(?:[/?#]|$)/i.test(text)&&! /\s/.test(text)?(/^(localhost|127\.)/i.test(text)?'http://':'https://')+text:'https://www.google.com/ai?q='+encodeURIComponent(text);
 const url=new URL(address);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('このURLは開けません。');return url.href;
}
function browserDraftRequest(projectRoot,url,capture,now=Date.now(),source){
 if(!source?.session||!source?.tabId)throw Error('Browserの接続先を確認できません。もう一度開いてください。');
 const age=capture?now-capture.at:Infinity;
 const image=capture&&age>=0&&age<=60000?resolve(projectRoot,capture.path):'';
 return{projectPath:projectRoot,path:url,text:`session: ${source.session}\ntab_id: ${source.tabId}\n`+url+(image?'\n画像: '+image:''),selection:false};
}
function createBrowserViews({BrowserWindow,WebContentsView,session,screen,clipboard,ClipboardItem,windowPins,isVRActive=()=>false,leaveVR,captureImage,trustedEvent,projectRoot,now=Date.now}){
 const entries=new Map(),headers=new Map(),blockedOrigins=new Set();
 const analysisWindows=createBrowserAnalysisWindows({BrowserWindow,screen,context:analysisContext});
 const draftWindows=createBrowserChildWindows({BrowserWindow,screen,title:'Code / Live の下書きへ追加',hash:'#browser-draft',maxWidth:760,maxHeight:700,context:draftRequest,onClosed:record=>{void entries.get(record)?.elementLink.stop();}});
 const localFileAllowed=url=>{try{const path=relative(projectRoot,fileURLToPath(url)).split(sep).join('/');browserFileURL(projectRoot,path);return true;}catch{return false;}};
 const isolated=session.fromPartition('aidiy-browser');
 isolated.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
 isolated.setPermissionCheckHandler(()=>false);
 isolated.webRequest.onBeforeRequest((details,callback)=>{
  let blocked=false;try{const url=new URL(details.url);blocked=blockedOrigins.has(url.origin)||(url.protocol==='file:'&&!localFileAllowed(url));}catch{}
  callback({cancel:blocked});
 });
 const allowed=url=>{if(url==='about:blank')return true;try{const parsed=new URL(url);if(parsed.protocol==='file:')return localFileAllowed(parsed);return ['http:','https:'].includes(parsed.protocol)&&!parsed.username&&!parsed.password&&!blockedOrigins.has(parsed.origin);}catch{return false;}};
 function attach(record,target,available=true,connected=available,mode='online',onTabCreated=()=>{}){
  const hostContents=record.window.webContents;
  blockedOrigins.add(new URL(record.url).origin);
  const entry={homeURL:browserURL(target??defaultBrowserURL(connected)),tabs:[],active:null,navigationRevision:0,contentRevision:0,available,connected,mode,disposed:false};entries.set(record,entry);
  for(const key of ['view','error','run','capture','elementLink'])Object.defineProperty(entry,key,{get:()=>entry.active?.[key],set:value=>{if(entry.active)entry.active[key]=value;}});
  let stateRevision=0;
  const snapshot=()=>{
   const tab=entry.active,contents=tab.view.webContents;
   return{stateRevision:++stateRevision,navigationRevision:entry.navigationRevision,homeURL:entry.homeURL,activeTabId:tab.id,zoomPercent:tab.zoomPercent,pageLoadFailed:!!tab.pageLoadFailed,tabs:entry.tabs.map(t=>({id:t.id,url:t.view.webContents.getURL()||t.target,title:t.view.webContents.getTitle(),loading:t.view.webContents.isLoading()})),url:contents.getURL()||tab.target,title:contents.getTitle(),session:record.browserSession,available:entry.available,connected:entry.connected,mode:entry.mode,elementPicking:!!entry.elementLink?.active,fullscreen:record.window.isFullScreen(),headerVisible:!!entry.headerVisible,headerPinned:!!entry.headerPinned,capturePath:entry.capture?.path||'',captureCopied:entry.capture?.copied,loading:contents.isLoading(),back:contents.navigationHistory.canGoBack(),forward:contents.navigationHistory.canGoForward(),error:entry.available?entry.error:'利用を開始してください。'};
  };
  const notify=()=>{if(!entry.disposed&&entry.active&&!record.window.isDestroyed()&&!entry.view.webContents.isDestroyed()){const value=entry.snapshot();hostContents.send('development:browser-changed',value);entry.header?.send('development:browser-changed',value);analysisWindows.notify(record,'development:browser-changed',value);}};
  entry.snapshot=()=>({...snapshot(),contentRevision:entry.contentRevision});entry.notify=notify;
  function setPageZoom(tab,percent,force=false){
   if(!tab||tab.closed||tab.contents.isDestroyed())return;
   const next=Math.max(50,Math.min(150,percent));
   if(next===tab.zoomPercent&&!force)return;
   tab.contents.setZoomFactor?.(next/100);
   tab.zoomPercent=next;notify();
  }
  entry.setPageZoom=(tab,percent)=>setPageZoom(tab,percent);
  function pageZoomWheel(_event,direction,tab=entry.active){
   if(entry.disposed||entry.panelCollapsed||!entry.available||!tab||tab!==entry.active||tab.pageLoadFailed)return;
   if(direction!=='in'&&direction!=='out')return;
   try{setPageZoom(tab,tab.zoomPercent+(direction==='in'?10:-10));}
   catch(error){entry.error=error.message;notify();}
  }
  // サイズ操作は窓ごとに一つ。タブ切替後も同じ測定値を選択中Viewへ適用する。
  const statusView=createBrowserStatusView({WebContentsView,session:isolated,window:record.window,onKey:fullscreenKey});
  const sizing=createBrowserSizing({window:record.window,view:{setBounds:bounds=>{entry.view?.setBounds(bounds);statusView.setBounds(bounds);},get webContents(){return entry.view?.webContents;}},screen,resetPageZoom:()=>setPageZoom(entry.active,100,true)});entry.sizing=sizing;
  const toggleFullscreen=()=>{if(!entry.panelCollapsed)sizing.toggleFullscreen();};
  entry.toggleFullscreen=toggleFullscreen;
  let pointerTimer;
  function pointer(){
   if(record.window.isDestroyed()||!record.window.isFullScreen())return;
   const point=screen.getCursorScreenPoint(),bounds=record.window.getContentBounds();
   const inside=point.x>=bounds.x&&point.x<bounds.x+bounds.width;
   const top=inside&&point.y>=bounds.y&&point.y<=bounds.y+4;
   if(entry.headerSuppressed&&!top&&!entry.header?.contains(point,true))entry.headerSuppressed=false;
   const visible=!draftWindows.isOpen(record)&&!record.window.isMinimized?.()&&!entry.headerSuppressed&&(!!entry.headerPinned||top||entry.header?.contains(point));
   if(visible!==!!entry.headerVisible){entry.headerVisible=visible;entry.header?.show(visible);notify();}
  }
  function fullscreenChanged(){
   clearInterval(pointerTimer);pointerTimer=undefined;entry.headerVisible=false;entry.headerSuppressed=false;entry.header?.show(false);
   // 保存したVR状態ではなく現在の両方の理由から再計算し、利用者のピン選択は保持する。
   windowPins?.setLocked(record.window,record.window.isFullScreen()||isVRActive(record));
   if(record.window.isFullScreen()){
    // F11で入り直したときは、前回移動したヘッダー位置を引き継がず上端中央へ戻す。
    entry.header?.resetPosition();
    pointerTimer=setInterval(pointer,80);pointerTimer.unref?.();
   }
   entry.layout?.();notify();
  }
  function fullscreenKey(event,key){
   entry.elementLink.key(event,key);
   // ホスト側はVR解除の購読が先。同じF11で解除済みでも、消費した入力は再処理しない。
   if(event.defaultPrevented||key.type!=='keyDown'||key.key!=='F11'||key.control||key.alt||key.shift||key.meta)return;
   // 専用ヘッダーにはAIDEのキー購読がないため、同じVR解除をmainへ委ねる。
   if(isVRActive(record)){if(leaveVR){event.preventDefault();if(!key.isAutoRepeat)leaveVR(record);}return;}
   event.preventDefault();if(!key.isAutoRepeat)toggleFullscreen();
  }
  entry.header=createBrowserHeader({BrowserWindow,screen,record,entry,notify,fullscreenKey,headers,pageZoomWheel});
  entry.pointer=pointer;
  hostContents.on('before-input-event',fullscreenKey);
  hostContents.setZoomMode?.('manual');
  hostContents.on('zoom-changed',pageZoomWheel);
  function closeHelpers(){draftWindows.close(record);analysisWindows.close(record);void entry.elementLink?.stop();}
  function selectTab(id){
   const tab=entry.tabs.find(t=>t.id===id);if(!tab)throw Error('タブが見つかりません。');
   if(tab===entry.active)return;
   closeHelpers();entry.active=tab;record.browserTabId=tab.id;entry.navigationRevision++;
   entry.layout();notify();
  }
  function disposeTab(tab){
   if(tab.closed)return;
   tab.closed=true;tab.run++;tab.contentMonitor.dispose();tab.elementLink.dispose();
   const contents=tab.contents;contents.removeListener('before-input-event',fullscreenKey);contents.removeListener('zoom-changed',tab.zoomWheel);
   // closed後は親窓とViewのnativeハンドルが既に破棄されている場合がある。
   if(!record.window.isDestroyed()){tab.view.setVisible(false);record.window.contentView.removeChildView?.(tab.view);}
   if(!contents.isDestroyed())contents.close({waitForBeforeUnload:false});
  }
  function closeTab(id){
   const index=entry.tabs.findIndex(t=>t.id===id);if(index<0)throw Error('タブが見つかりません。');
   const tab=entry.tabs[index];
   // 最後のタブを閉じても操作窓を残し、安全な空ページを一つ用意する。
   if(entry.tabs.length===1)newTab('about:blank');
   if(entry.active===tab)selectTab(entry.tabs[index+1]?.id||entry.tabs[index-1].id);
   entry.tabs.splice(entry.tabs.indexOf(tab),1);disposeTab(tab);notify();
  }
  function newTab(value=entry.homeURL){
   if(entry.disposed||record.window.isDestroyed())throw Error('Browserが終了しています。');
   if(entry.tabs.length>=32)throw Error('タブは32個まで開けます。不要なタブを閉じてください。');
   const target=browserURL(value);if(!allowed(target))throw Error('このURLはブラウザパネルでは開けません。');
   // manual は倍率の内部値だけを更新する。isolated で実際の本文をタブ単位に拡縮する。
   const view=new WebContentsView({webPreferences:{session:isolated,sandbox:true,contextIsolation:true,nodeIntegration:false,nodeIntegrationInSubFrames:false,webSecurity:true,zoomMode:'isolated'}}),contents=view.webContents;
   const tab={id:entry.tabs.length===0&&record.browserTabId?record.browserTabId:randomUUID(),view,contents,target,zoomPercent:100,error:'',run:0,navigationEpoch:0,closed:false,pendingTarget:entry.available?null:target};
   tab.zoomWheel=(event,direction)=>pageZoomWheel(event,direction,tab);
   contents.on('zoom-changed',tab.zoomWheel);
   tab.contentMonitor=createBrowserContentMonitor({contents,changed:()=>{if(!entry.disposed&&!tab.closed){entry.contentRevision++;notify();}}});
   tab.contentMonitor.setEnabled(!!entry.panelCollapsed);
   record.window.contentView.addChildView(view);view.setVisible(false);
   tab.elementLink=createBrowserElementLink({contents,record,BrowserWindow,screen,available:()=>entry.available&&entry.active===tab&&!tab.closed,onChange:notify,onSelected:()=>{if(entry.active===tab)hostContents.send('development:browser-element-selected');},onError:message=>{if(tab.error!==message){tab.error=message;notify();}}});
   tab.navigate=async value=>{
    const url=browserURL(value);if(tab.closed||!entry.available||!allowed(url))throw Error('このURLはブラウザパネルでは開けません。');
    if(entry.active===tab)closeHelpers();else void tab.elementLink.stop();
    const run=++tab.run,navigationEpoch=tab.navigationEpoch;tab.error='';const recovering=tab.pageLoadFailed;tab.pageLoadFailed=false;tab.target=url;tab.loadingURL=url;if(recovering)entry.layout();
    // 開始イベント以降の失敗はdid-fail-loadが担当。遅延rejectを再訪先へ適用しない。
    void contents.loadURL(url).catch(error=>{if(!entry.disposed&&!tab.closed&&run===tab.run&&navigationEpoch===tab.navigationEpoch&&!contents.isDestroyed()&&error.code!=='ERR_ABORTED'){failPage();}});
    notify();
   };
   function failPage(){if(entry.disposed||tab.closed||!entry.available)return;tab.pageLoadFailed=true;tab.capture=undefined;if(entry.active===tab){entry.navigationRevision++;closeHelpers();}tab.error='ページを読み込めませんでした。URLや接続を確認して再読み込みしてください。';if(entry.active===tab)entry.layout();notify();}
   contents.on('did-redirect-navigation',(_event,url,_inPlace,isMainFrame)=>{if(isMainFrame!==false)tab.loadingURL=url;});
   contents.on('did-fail-load',(_event,code,_description,url,isMainFrame)=>{if(isMainFrame!==false&&code!==-3&&(!tab.loadingURL||url===tab.loadingURL))failPage();});
   const guard=(event,url)=>{if(!entry.available||!allowed(url||event.url)){event.preventDefault();tab.error='このリンクはブラウザパネルでは開けません。';notify();}};
   contents.on('will-navigate',guard);contents.on('will-redirect',guard);contents.on('will-frame-navigate',guard);
   contents.on('will-attach-webview',event=>event.preventDefault());
   contents.setWindowOpenHandler(({url})=>{try{if(!entry.available)throw Error('利用を開始してください。');newTab(url);}catch(error){tab.error=error.message;notify();}return{action:'deny'};});
   const resetCapture=()=>{tab.capture=undefined;if(entry.active===tab){entry.navigationRevision++;draftWindows.close(record);analysisWindows.close(record);}notify();};
   for(const name of ['did-start-loading','did-stop-loading','page-title-updated'])contents.on(name,notify);
   contents.on('did-start-navigation',(_event,_url,_inPlace,isMainFrame)=>{if(isMainFrame!==false){tab.navigationEpoch++;tab.loadingURL=_url;const recovering=tab.pageLoadFailed;tab.pageLoadFailed=false;tab.error='';if(recovering&&entry.active===tab)entry.layout();resetCapture();}});
   contents.on('did-navigate',resetCapture);
   // 初回読込中など、描画フレームの準備前に操作された倍率も読み込み完了後に反映する。
   contents.on('did-finish-load',()=>setPageZoom(tab,tab.zoomPercent,true));
   contents.on('did-navigate-in-page',(_event,_url,isMainFrame)=>{if(isMainFrame!==false)resetCapture();});
   contents.on('render-process-gone',()=>{if(entry.active===tab)closeHelpers();failPage();});
   contents.on('before-input-event',fullscreenKey);
   entry.tabs.push(tab);
   onTabCreated(contents,{id:tab.id,activate:()=>selectTab(tab.id),close:()=>closeTab(tab.id)});
   if(!entry.active){entry.active=tab;record.browserTabId=tab.id;}else selectTab(tab.id);
   if(entry.available)void tab.navigate(target).catch(error=>{tab.error=error.message;notify();});
   return tab;
  }
  entry.navigate=value=>entry.active.navigate(value);
  entry.newTab=newTab;entry.selectTab=selectTab;entry.closeTab=closeTab;
  function layout(){
   sizing.layout();for(const tab of entry.tabs)tab.view.setVisible(tab===entry.active&&entry.available&&!entry.panelCollapsed&&!tab.pageLoadFailed);
   statusView.show(!!entry.active?.pageLoadFailed&&entry.available&&!entry.panelCollapsed);
  }
  entry.layout=layout;
  record.openBrowserTab=value=>({record,tabId:newTab(value).id});
  record.window.on('minimize',()=>draftWindows.close(record));
  record.window.on('enter-full-screen',fullscreenChanged);record.window.on('leave-full-screen',fullscreenChanged);
  record.window.once('closed',()=>{entry.disposed=true;statusView.dispose();sizing.dispose();clearInterval(pointerTimer);entry.header.close();hostContents.removeListener('before-input-event',fullscreenKey);hostContents.removeListener('zoom-changed',pageZoomWheel);for(const tab of entry.tabs)disposeTab(tab);entry.tabs=[];entries.delete(record);delete record.openBrowserTab;});
  return newTab(entry.homeURL).view.webContents;
 }

 async function action(event,name,value){
  const record=trustedEvent(event),entry=record?.kind==='browser'?entries.get(record):null;
  if(!entry)return{ok:false,error:'ブラウザパネルから操作してください。'};
  const tab=entry.active,contents=tab.view.webContents,revision=entry.navigationRevision;
  const current=()=>{if(entry.disposed||entry.active!==tab||entry.navigationRevision!==revision)throw Error('表示中のページや接続が変わりました。もう一度操作してください。');};
  try{
   if(entry.panelCollapsed&&name==='fullscreen')throw Error('パネルを展開してから全画面表示にしてください。');
   if(!entry.available&&!['state','bounds','size','fullscreen','element-stop','draft-window-close','analysis-window-close','analysis-window-context','header-size','header-pin-state','header-toggle-pin'].includes(name))throw Error('利用を開始してください。');
   if(name==='open-analysis'&&!entry.connected)throw Error('tools接続中のみ解析できます。');
   if(['back','forward','reload','stop','open-analysis','capture','element-stop'].includes(name)){draftWindows.close(record);await tab.elementLink.stop();current();}
   if(name==='element-toggle'){if(draftWindows.isOpen(record))throw Error('ダイアログを閉じてから要素連携を開始してください。');entry.error='';await entry.elementLink.start();}
   else if(name==='element-stop')await entry.elementLink.stop();
   else if(name==='element-draft')return{ok:true,request:elementRequest(record,value)};
   else if(name==='open-draft'){
    const element=value===true;if(draftWindows.isOpen(record)&&entry.draftElement!==element)draftWindows.close(record);
    if(!element&&!draftWindows.isOpen(record))await tab.elementLink.stop();current();entry.draftElement=element;
    await draftWindows.open(record,element);
   }
   else if(name==='draft-window-context')return{ok:true,request:draftWindowRequest(event)};
   else if(name==='draft-window-close'){if(!draftWindows.trusted(event))throw Error('連携先選択ウィンドウから操作してください。');draftWindows.close(record);return{ok:true};}
   else if(name==='zoom'||name==='zoom-set'){
    if(entry.panelCollapsed||tab.pageLoadFailed)throw Error('ページを表示してから倍率を変更してください。');
    if(name==='zoom'){
     if(value!==1&&value!==-1)throw Error('倍率の操作が不正です。');
     entry.setPageZoom(tab,tab.zoomPercent+value*10);
    }else{
     if(!Number.isInteger(value)||value<50||value>150||value%10!==0)throw Error('倍率は50〜150の10刻みで指定してください。');
     entry.setPageZoom(tab,value);
    }
   }
   else if(name==='tab-new')entry.newTab(value);
   else if(name==='tab-select')entry.selectTab(value);
   else if(name==='tab-close')entry.closeTab(value);
   else if(name==='navigate')await entry.navigate(value);
   else if(name==='home')await entry.navigate(entry.homeURL);
   else if(name==='back'){if(contents.navigationHistory.canGoBack())contents.navigationHistory.goBack();}
   else if(name==='forward'){if(contents.navigationHistory.canGoForward())contents.navigationHistory.goForward();}
   else if(name==='reload'){entry.error='';contents.reload();}
   else if(name==='stop'){
    // 手動停止後にloadURLのrejectが届いても、取消済みの読込を通信障害として表示しない。
    ++entry.run;entry.error='';contents.stop();
   }
   else if(name==='draft')return{ok:true,request:draftRequest(record)};
   else if(name==='analysis-context')return{ok:true,context:analysisContext(record)};
   else if(name==='open-analysis'){await tab.elementLink.stop(false);current();await analysisWindows.open(record);}
   else if(name==='analysis-window-context'){const context=analysisWindows.context(event);return context?{ok:true,context}:{ok:false,error:'解析ウィンドウから操作してください。'};}
   else if(name==='analysis-window-close'){if(!analysisWindows.trusted(event))throw Error('解析ウィンドウから操作してください。');analysisWindows.close(record);return{ok:true};}
   else if(name==='header-size'){
    if(headers.get(event.sender)!==record||!Number.isFinite(value)||value<1||value>1000)throw Error('パネルの高さが不正です。');
    entry.header.measure(value);
   }
   else if(name==='header-pin-state'||name==='header-toggle-pin'){
    if(name==='header-toggle-pin'){entry.headerPinned=!entry.headerPinned;entry.headerSuppressed=!entry.headerPinned;entry.pointer();entry.notify();}
    return{pinned:!!entry.headerPinned,locked:false};
   }
   else if(name==='capture'){
    if(!entry.available)throw Error('利用を開始してください。');
    if(entry.capturing)throw Error('撮影中です。しばらくお待ちください。');
    if(!captureImage)throw Error('画像の送信先が設定されていません。');
    if(tab.pageLoadFailed)throw Error('ページを読み込んでから撮影してください。');
    entry.capturing=true;
    try{
     const at=now(),url=contents.getURL(),navigation=entry.navigationRevision,image=await contents.capturePage();
     if(entry.active!==tab||contents.isDestroyed()||record.window.isDestroyed()||!entry.available||entry.navigationRevision!==navigation||contents.getURL()!==url)throw Error('表示中のページや接続が変わりました。もう一度撮影してください。');
     if(image.isEmpty())throw Error('Web画面を撮影できませんでした。');
     const png=image.toPNG();
     const result=await captureImage({record,png,size:image.getSize()});
     if(entry.active!==tab||contents.isDestroyed()||record.window.isDestroyed()||!entry.available||entry.navigationRevision!==navigation||contents.getURL()!==url)throw Error('表示中のページや接続が変わりました。もう一度撮影してください。');
     // 保存した同じ画像を、ページがまだ有効な撮影操作に限ってOSへ渡す。
     let copied;
     if(clipboard){
      try{
       await clipboard.write([new ClipboardItem({'image/png':new Blob([new Uint8Array(png)],{type:'image/png'})})]);
       copied=true;
      }catch{copied=false;}
      current();
     }
     entry.capture={path:result.path,at,copied};entry.notify();
     return{ok:true,...entry.snapshot(),...result};
    }finally{entry.capturing=false;}
   }
   else if(name==='fullscreen')entry.toggleFullscreen();
   else if(name==='size'){if(entry.panelCollapsed)throw Error('パネルを展開してから表示サイズを変更してください。');await entry.sizing.preset(value);}
   else if(name==='bounds'){
    entry.sizing.measure(value);entry.layout();
   }else if(name!=='state')throw Error('対応していない操作です。');
   return{ok:true,...entry.snapshot()};
  }catch(error){return{ok:false,error:error.message};}
 }
 function setAvailable(owner,available,connected=available,mode){
  for(const [record,entry]of entries){
   if(record!==owner&&record.owner!==owner)continue;
   const changed=entry.available!==available,connectionChanged=entry.connected!==connected||(mode!==undefined&&entry.mode!==mode);
   if(mode!==undefined)entry.mode=mode;
   entry.connected=connected;
   if(changed){
    entry.navigationRevision++;entry.available=available;
    if(!available){draftWindows.close(record);for(const tab of entry.tabs){void tab.elementLink.stop();tab.view.webContents.stop();tab.run++;}}
    else for(const tab of entry.tabs)if(tab.pendingTarget!==null){const target=tab.pendingTarget;tab.pendingTarget=null;void tab.navigate(target).catch(error=>{tab.error=error.message;entry.notify();});}
    entry.layout();
   }
   if(changed||connectionChanged)entry.notify();
  }
 }
 function trustedHeader(event){
  const record=headers.get(event.sender),frame=event.senderFrame;
  return record&&!record.window.isDestroyed()&&frame===event.sender.mainFrame&&frame?.url===record.url+'#browser-header'?record:null;
 }
 function elementRequest(record,id){
  const entry=entries.get(record);if(!entry||record.window.isDestroyed())throw Error('Browserが終了しています。');
  return entry.elementLink.request(projectRoot,{session:record.browserSession,tabId:record.browserTabId},id);
 }
 function draftRequest(record,element=false){
  const entry=entries.get(record);if(!entry?.available||record.window.isDestroyed()||entry.view.webContents.isDestroyed())throw Error('利用を開始してください。');
  if(element)return elementRequest(record);
  return browserDraftRequest(projectRoot,entry.view.webContents.getURL(),entry.capture,now(),{session:record.browserSession,tabId:record.browserTabId});
 }
 function draftWindowRequest(event){
  const record=draftWindows.trusted(event),request=draftWindows.context(event);
  if(!record||!request)throw Error('連携先選択ウィンドウから操作してください。');
  if(request.browserElementId)return elementRequest(record,request.browserElementId);
  const current=draftRequest(record);if(current.path!==request.path)throw Error('表示中のページが変わりました。連携先を選び直してください。');
  return current;
 }
 function analysisContext(record){
  const entry=entries.get(record);if(!entry||record.window.isDestroyed()||entry.view.webContents.isDestroyed())return null;
  return{session:record.browserSession,activeTabId:entry.active.id,navigationRevision:entry.navigationRevision,connected:entry.connected,available:entry.available,url:entry.view.webContents.getURL(),title:entry.view.webContents.getTitle(),baseName:basename(projectRoot),projectPath:projectRoot,canSelectSource:record.owner?.kind==='aide'&&!record.owner.window.isDestroyed()};
 }
 function navigate(record,value){
  const entry=entries.get(record);
  if(!entry||record.window.isDestroyed()||entry.view.webContents.isDestroyed())throw Error('Browserが終了しています。もう一度開いてください。');
  return entry.navigate(value);
 }
 function canCollapse(record){const entry=entries.get(record);return !!entry&&entry.sizing.isSettled();}
 function setPanelCollapsed(record,collapsed){
  const entry=entries.get(record);if(!entry)return;
  entry.panelCollapsed=collapsed;
  for(const tab of entry.tabs)tab.contentMonitor.setEnabled(collapsed);
  entry.sizing.setPanelCollapsed(collapsed);
  if(collapsed){entry.header.close();void entry.elementLink.stop();}
  if(!record.window.isDestroyed())entry.layout();
 }
 return{attach,action,navigate,setAvailable,canCollapse,setPanelCollapsed,trustedHeader,trustedAnalysis:analysisWindows.trusted,isAnalysisSender:analysisWindows.hasSender,trustedDraft:draftWindows.trusted,isDraftSender:draftWindows.hasSender,draftWindowRequest,analysisContext,analysisWindowContext:analysisWindows.context,allowedURL:allowed,maximize:record=>{const entry=entries.get(record);if(entry&&!entry.panelCollapsed)return entry.sizing.maximize();}};
}
module.exports={HOME,browserStartupURL,browserDisplayURL,browserURL,browserFileURL,browserFileTarget,browserOpenable,createBrowserViews,browserDraftRequest};
