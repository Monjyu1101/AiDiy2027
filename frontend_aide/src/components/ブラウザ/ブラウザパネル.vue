<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import RefreshButton from '../共通表示/再読込ボタン.vue';
import {ref,computed,nextTick,onMounted,onBeforeUnmount,watch} from 'vue';
import StatusBar from '../共通表示/状態バー.vue';
import PanelToggle from '../コード/パネル表示切替.vue';
import {createContentFoldTone} from '../共通表示/内容変更折畳配色.js';
import {browserContentKey} from './ブラウザ内容変更.js';
import {displayBrowserURL,browserAddressTarget} from './URL表示.js';
import {browserAnalysisPageKey,createBrowserAnalysisStatus} from './ブラウザ解析状態.js';
const props=defineProps({standalone:Boolean,headerOnly:Boolean});
const panelCollapsed=ref(false),panelHidden=ref(false);
const contentFold=createContentFoldTone();
watch(panelCollapsed,value=>contentFold.collapsed(value),{flush:'sync'});
onBeforeUnmount(contentFold.dispose);
const page=ref({url:'',title:'',loading:false,back:false,forward:false,error:'',tabs:[],activeTabId:'',zoomPercent:100}),address=ref(''),surface=ref(),chrome=ref(),chromeHeight=ref(100),error=ref(''),capturing=ref(false),captureMessage=ref(''),captureCopied=ref();
const captureLabel=computed(()=>captureCopied.value===true?'保存・コピー済み':captureCopied.value===false?'保存済み（コピー失敗）':'保存済み');
const captureTooltip=computed(()=>captureCopied.value===true?`${captureMessage.value}\n画像をクリップボードにコピーしました。Ctrl+V（Macは⌘V）で貼り付けできます。`:captureCopied.value===false?`${captureMessage.value}\nクリップボードにコピーできませんでした。保存したPNGを使用できます。`:captureMessage.value);
// 公開識別子だけを表示する。CDPの認証情報や接続URLは含めない。
const infoTabId=ref(''),tabInfoFeedback=ref('');
let keyboardInput=false,clickedInfoTabId='',copyAttempt=0;
const connectionTarget=computed(()=>{const tab=(page.value.tabs||[]).find(tab=>tab.id===infoTabId.value);return tab&&page.value.session?`aidiy_browser, session=${JSON.stringify(page.value.session)}, tab_id=${JSON.stringify(tab.id)}, title=${JSON.stringify(tab.title||'')}`:'';});
watch(connectionTarget,()=>{copyAttempt++;tabInfoFeedback.value='';},{flush:'sync'});
function closeTabInfo(){clickedInfoTabId='';infoTabId.value='';}
function setPanelHidden(hidden){panelHidden.value=hidden;if(hidden)closeTabInfo();}
function navigationKeydown(event){if(['Tab','ArrowLeft','ArrowRight','Home','End'].includes(event.key))keyboardInput=true;if(event.key==='Escape'){closeTabInfo();error.value='';}}
function showTabInfo(id){if(clickedInfoTabId!==id)clickedInfoTabId='';infoTabId.value=id;}
function tabInfoFocus(id){if(keyboardInput)showTabInfo(id);}
function navigationLeave(){if(!keyboardInput)closeTabInfo();}
function navigationBlur(event){if(!event.currentTarget.contains(event.relatedTarget))closeTabInfo();}
function selectTab(id){
 if(!page.value.available)return;
 clickedInfoTabId=id;infoTabId.value=id;
 void tabAction('tab-select',id);
}
async function copyTabInfo(event){
 const input=event.currentTarget,text=input.value,attempt=++copyAttempt;
 const current=()=>!disposed&&attempt===copyAttempt&&text===connectionTarget.value;
 if(!text||!current())return;
 // 全画面ヘッダー等で Clipboard API が使えなくても、この入力欄の選択をコピーする。
 // 別の要素へフォーカスを移すと、接続情報欄が閉じてしまう。
 input.select();
 let copied=false;
 try{
  const clipboard=input.ownerDocument.defaultView?.navigator.clipboard;
  if(clipboard?.writeText){await clipboard.writeText(text);copied=true;}
 }catch{}
 if(!current())return;
 if(!copied&&input.ownerDocument.activeElement===input){
  try{input.select();copied=input.ownerDocument.execCommand('copy');}catch{}
 }
 tabInfoFeedback.value=copied?'コピーしました':'選択してコピーしてください';
}

let stop=()=>{},stopFrame=()=>{},stopAnalysis=()=>{},stopElement=()=>{},observer,disposed=false,editing=false,frame,stateRevision=-1,analysisNavigation=0,captureNavigation=0;
let composingAddress=false;
const addressDrafts=new Map();
function rememberAddress(){if(!page.value.activeTabId)return;if(address.value!==displayBrowserURL(page.value.url))addressDrafts.set(page.value.activeTabId,address.value);else addressDrafts.delete(page.value.activeTabId);}
const headerOffset=ref(0),windowTitle=ref(''),tabList=ref(),addressInput=ref();
const headerWindowApi=props.headerOnly?{
 ...window.aidiyWindow,
 pinState:()=>window.aidiyWindow.browserAction('header-pin-state'),
 togglePin:()=>window.aidiyWindow.browserAction('header-toggle-pin'),
 onPinChanged:callback=>window.aidiyWindow.onBrowserChanged(value=>callback({pinned:!!value.headerPinned,locked:false})),
}:undefined;
const handing=ref(false),openingAnalysis=ref(false),analysisStatus=ref({status:'idle'});
const analysisMonitor=createBrowserAnalysisStatus({
 read:async(url,signal)=>{const response=await fetch('/api/browser-analysis?'+new URLSearchParams({url,status:'1'}),{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});const value=await response.json();if(!response.ok)throw Error(value.error||'解析状況を確認できません。');return value;},
 changed:value=>{if(!disposed)analysisStatus.value=value;},
});
function monitorAnalysis(){const visible=props.headerOnly?page.value.headerVisible!==false:!page.value.fullscreen;analysisMonitor.setPage(page.value.url,page.value.connected===true&&visible,JSON.stringify([page.value.session||'',page.value.activeTabId||'']));}
async function openAnalysis(){
 if(openingAnalysis.value||handing.value||!page.value.available||page.value.connected!==true)return;
 openingAnalysis.value=true;const navigation=analysisNavigation;
 try{
  const result=await window.aidiyWindow.browserAction('open-analysis');
  if(disposed||navigation!==analysisNavigation)return;if(!result?.ok)throw Error(result?.error||'解析画面を開けません。');error.value='';
 }catch(e){if(!disposed&&navigation===analysisNavigation)error.value=e.message;}finally{if(!disposed)openingAnalysis.value=false;}
}

async function handoff(element=false){
 if(handing.value||openingAnalysis.value)return;handing.value=true;const navigation=analysisNavigation;
 try{const result=await window.aidiyWindow.browserAction('open-draft',element===true);if(!disposed&&navigation===analysisNavigation){if(!result?.ok)throw Error(result?.error||'連携先を開けません。');error.value='';}}
 catch(e){if(!disposed&&navigation===analysisNavigation)error.value=e.message;}finally{if(!disposed)handing.value=false;}
}
function update(value){
 if(disposed||!value)return;
 // F11の通知より遅く届いた操作応答で、通常表示を古い全画面状態へ戻さない。
 if(Number.isFinite(value.stateRevision)){if(value.stateRevision<stateRevision)return;stateRevision=value.stateRevision;}
 const sessionChanged=value.session!==page.value.session;
 const tabChanged=value.activeTabId!==page.value.activeTabId;
 if(sessionChanged){addressDrafts.clear();editing=false;composingAddress=false;}
 else if(tabChanged&&editing)rememberAddress();
 if(Array.isArray(value.tabs)){const ids=new Set(value.tabs.map(tab=>tab.id));for(const id of addressDrafts.keys())if(!ids.has(id))addressDrafts.delete(id);}
 const clickedTabBecomesActive=tabChanged&&clickedInfoTabId===value.activeTabId&&infoTabId.value===value.activeTabId;
 if((tabChanged&&!clickedTabBecomesActive)||sessionChanged||!!value.fullscreen!==!!page.value.fullscreen||(props.headerOnly&&value.headerVisible===false))closeTabInfo();
 if(clickedTabBecomesActive)clickedInfoTabId='';
 if(infoTabId.value&&!(value.tabs||[]).some(tab=>tab.id===infoTabId.value))closeTabInfo();
 if(tabChanged){editing=false;composingAddress=false;error.value='';void nextTick(()=>{if(!disposed)tabList.value?.querySelector('[role=tab][aria-selected=true]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});});}
 if(tabChanged||browserAnalysisPageKey(value.url)!==browserAnalysisPageKey(page.value.url)||value.session!==page.value.session)analysisNavigation++;
 const showHeader=props.headerOnly&&value.headerVisible&&!page.value.headerVisible&&browserAnalysisPageKey(value.url)===browserAnalysisPageKey(page.value.url);
 // 再撮影中・失敗後に、同じ保存パスの状態通知で古い成功表示を戻さない。
 const captureChanged=value.capturePath!==page.value.capturePath;
 const pageChangedForCapture=tabChanged||value.url!==page.value.url||value.session!==page.value.session||value.navigationRevision!==page.value.navigationRevision;
 const initialPage=!page.value.url;
 if(pageChangedForCapture){if(!initialPage)captureNavigation++;captureMessage.value='';}
 if(browserContentKey(value)!==browserContentKey(page.value))contentFold.changed();
 page.value=value;if(!capturing.value&&captureChanged&&(!pageChangedForCapture||initialPage)){captureMessage.value=value.capturePath||'';captureCopied.value=value.captureCopied;}if(!editing)address.value=addressDrafts.get(value.activeTabId)??displayBrowserURL(value.url);
 monitorAnalysis();if(showHeader)void analysisMonitor.refresh();
}
async function action(name,value){
 const tab=page.value.activeTabId,session=page.value.session;
 const result=await window.aidiyWindow.browserAction(name,value).catch(e=>({ok:false,error:e.message}));
 if(disposed)return false;
 if(name==='navigate'&&result?.ok&&session===page.value.session)addressDrafts.delete(tab);
 if(!name.startsWith('tab-')&&tab!==page.value.activeTabId)return false;
 if(!result?.ok){error.value=result?.error||'ブラウザを操作できません。';return false;}
 error.value='';update(result);return true;
}
const zoomChoices=Array.from({length:11},(_,index)=>50+index*10);
async function chooseZoom(event){
 const select=event.currentTarget,chosen=select.value;
 if(!await action('zoom-set',Number(chosen))&&select.value===chosen)select.value=String(page.value.zoomPercent??100);
}
async function tabAction(name,id,focus=false){
 if(!page.value.available)return;
 const ok=await action(name,id);if(!ok||disposed)return;
 await nextTick();if(disposed)return;
 if(name==='tab-new')addressInput.value?.focus();
 else if(focus){const keyboard=keyboardInput;keyboardInput=false;tabList.value?.querySelector('[role=tab][aria-selected=true]')?.focus();keyboardInput=keyboard;}
}
function tabKeydown(event,id){
 if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
 const tabs=page.value.tabs||[],index=tabs.findIndex(tab=>tab.id===id);if(index<0)return;
 let next;
 if(event.key==='ArrowRight')next=(index+1)%tabs.length;
 else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;
 else if(event.key==='Home')next=0;
 else if(event.key==='End')next=tabs.length-1;
 else if(event.key==='Delete'){event.preventDefault();void tabAction('tab-close',id,true);return;}
 else return;
 event.preventDefault();void tabAction('tab-select',tabs[next].id,true);
}
function tabLabel(tab){return tab.title||displayBrowserURL(tab.url)||'新しいタブ';}

function focusAddress(event){editing=true;event?.target?.select();}
function blurAddress(){rememberAddress();editing=false;composingAddress=false;}
function addressKeydown(event){
 // IMEの確定Enterをフォーム送信へ流さない。変換後の次のEnterで開く。
 if(event.key==='Enter'&&(composingAddress||event.isComposing||event.keyCode===229))event.preventDefault();
}
function navigate(){if(composingAddress)return;rememberAddress();editing=false;void action('navigate',browserAddressTarget(address.value,page.value.url));}
async function capture(){
 if(disposed||capturing.value)return;capturing.value=true;captureMessage.value='';const navigation=captureNavigation;
 try{
  const result=await window.aidiyWindow.browserAction('capture');
  if(disposed||navigation!==captureNavigation)return;
  if(!result?.ok)throw Error(result?.error||'撮影できませんでした。');
  if(typeof result.path!=='string'||!result.path.trim())throw Error('撮影画像の保存を確認できませんでした。');
  captureMessage.value=result.message||result.path;captureCopied.value=result.captureCopied;error.value='';
 }catch(e){if(!disposed&&navigation===captureNavigation){captureMessage.value='';error.value=e.message;}}finally{if(!disposed)capturing.value=false;}
}
function resize(){const rect=surface.value?.getBoundingClientRect(),viewport=rect?document.documentElement.getBoundingClientRect():null;chromeHeight.value=chrome.value?.getBoundingClientRect().height||100;if(props.headerOnly)void window.aidiyWindow.browserAction('header-size',chromeHeight.value).catch(()=>{});else if(rect)void window.aidiyWindow.browserAction('bounds',{left:rect.left,top:rect.top,width:rect.width,height:rect.height,chromeHeight:chromeHeight.value,viewportWidth:viewport.width,viewportHeight:viewport.height,fullscreen:!!page.value.fullscreen,measuredAt:performance.timeOrigin+performance.now()}).catch(()=>{});}
function transition(){cancelAnimationFrame(frame);const end=performance.now()+260;function step(){resize();if(!disposed&&performance.now()<end)frame=requestAnimationFrame(step);}step();}
onMounted(()=>{
 // Codeと同じ限定IPCを使う。全画面ヘッダーもmainが解決した元Browser窓のタイトルを表示する。
 void Promise.resolve().then(()=>window.aidiyWindow?.title?.()).then(title=>{if(!disposed&&typeof title==='string'&&title.trim())windowTitle.value=title;}).catch(()=>{});
 stop=window.aidiyWindow.onBrowserChanged(update);void action('state');
 if(props.headerOnly){document.documentElement.classList.add('browser-header-document');stopFrame=window.aidiyWindow.onBrowserHeaderFrame?.(value=>{headerOffset.value=value;})||(()=>{});}
 else {stopElement=window.aidiyWindow.onBrowserElementSelected?.(()=>{void handoff(true);})||(()=>{});stopAnalysis=window.aidiyWindow.onBrowserOpenAnalysis?.(()=>{void openAnalysis();})||(()=>{});}
 observer=new ResizeObserver(resize);if(surface.value)observer.observe(surface.value);if(chrome.value)observer.observe(chrome.value);resize();
});
onBeforeUnmount(()=>{disposed=true;analysisMonitor.dispose();stop();stopFrame();stopAnalysis();stopElement();if(!props.headerOnly)void window.aidiyWindow.browserAction('element-stop').catch(()=>{});if(props.headerOnly)document.documentElement.classList.remove('browser-header-document');observer?.disconnect();cancelAnimationFrame(frame);});
</script>
<template>
 <main class="development-app browser-panel desktop-window ai-component" :class="{'browser-fullscreen':page.fullscreen,'browser-header-only':headerOnly,'panel-collapsed':!headerOnly&&panelHidden}" :style="{'--header-offset':headerOffset+'px'}" data-app="browser" @transitionrun.self="transition" @keydown.capture="navigationKeydown" @pointerdown.capture="keyboardInput=false">
  <div ref="chrome" class="browser-chrome panel-window-title" data-aidiy-window-move-handle @transitionrun="transition">
  <!-- バーはMCP制御の可否。復帰待ちは赤、明示的な孤立利用だけ黒で示す。 -->
  <StatusBar :hide-connection-bar="panelHidden" :mode="page.mode === 'offline' ? 'offline' : 'online'" :title="windowTitle||(standalone?'AiDiy Browser':'AiDiy AIDE / Browser')" :connected="page.connected===true" :status="page.connected===true?'接続済':'未接続'" desktop :clock-pulse="true" :window-api="headerWindowApi" :pin-title="headerOnly?(page.headerPinned?'ヘッダーの常時表示を解除':'ヘッダーを常時表示'):undefined">
   <template #leading><PanelToggle v-if="!headerOnly" :collapsed="panelCollapsed" :tone="contentFold.tone.value" black-expanded desktop @toggle="panelCollapsed=!panelCollapsed" @hidden="setPanelHidden" /></template>
   <template #connection-tools><span v-if="page.mode === 'offline'" class="browser-isolated-label" title="Toolsへの接続を試行しない孤立利用">スタンドアロン</span><button v-if="page.mode !== 'offline'" type="button" class="browser-analysis" :disabled="openingAnalysis||handing||capturing||!page.available||page.connected!==true" :title="analysisStatus.message||(analysisStatus.status==='waiting'?'このページをバックグラウンド解析中。クリックで進行状況を確認':analysisStatus.status==='complete'?'このページの解析結果を表示':'表示中URLに対応する関連ソースをAIで解析')" @click="openAnalysis">{{analysisStatus.status==='waiting'?'解析中…':openingAnalysis?'準備中…':analysisStatus.status==='complete'?'AI解析済':analysisStatus.status==='failed'?'AI解析 要確認':'AI解析'}}</button><span v-if="page.mode !== 'offline'" class="browser-capture-tools"><button type="button" class="browser-capture" :disabled="capturing||!page.available" title="表示中のWeb画面をtemp/inputに保存し、画像をクリップボードにコピー" aria-label="Web画面を撮影・保存して画像をクリップボードにコピー" @click="capture">{{capturing?'撮影中…':'📷'}}</button><span v-if="captureMessage&&!capturing" class="browser-capture-status" :title="captureTooltip" role="status">{{captureLabel}}</span></span><button v-if="page.mode !== 'offline'" type="button" class="browser-handoff" aria-label="Codeへ下書きを追加" :disabled="handing||capturing||!page.available" title="session・tab_id・URLと1分以内の撮影画像パスを下書きへ追加" @click="handoff">Codeへ</button><button v-if="page.mode !== 'offline'" type="button" class="browser-element-link" :aria-label="page.elementPicking?'要素連携を終了（Escでも解除）':'要素連携を開始'" :disabled="openingAnalysis||handing||capturing||!page.available" :aria-pressed="!!page.elementPicking" title="ホバーで要素のHTML/CSSを表示し、クリックでCode / Liveの下書きへ。Escで解除" @click="action('element-toggle')">{{page.elementPicking?'要素中':'要素'}}</button></template>
   <template #window-tools>
    <span class="browser-page-zoom" role="group" aria-label="ページのズーム">
     <button type="button" title="縮小（Ctrl＋ホイール下）" aria-label="縮小" :disabled="!page.available||page.pageLoadFailed||(!headerOnly&&panelCollapsed)||page.zoomPercent<=50" @click="action('zoom',-1)"><span class="browser-zoom-icon" aria-hidden="true">−</span></button>
     <select class="browser-zoom-value" aria-label="ズーム倍率" title="倍率を選択（50〜150）" :value="page.zoomPercent??100" :disabled="!page.available||page.pageLoadFailed||(!headerOnly&&panelCollapsed)" @change="chooseZoom">
      <option v-for="倍率 in zoomChoices" :key="倍率" :value="倍率">{{倍率}}</option>
     </select>
     <button type="button" title="拡大（Ctrl＋ホイール上）" aria-label="拡大" :disabled="!page.available||page.pageLoadFailed||(!headerOnly&&panelCollapsed)||page.zoomPercent>=150" @click="action('zoom',1)"><span class="browser-zoom-icon browser-zoom-plus" aria-hidden="true">+</span></button>
    </span>
    <span class="browser-window-sizes">
     <button type="button" title="Web表示領域を1920×945にしてパネルを拡大（画面外へはみ出しても縮小しません）" @click="action('size','fhd')">FHD</button>
     <button type="button" title="Web表示領域を1080×1785にしてパネルを拡大（画面外へはみ出しても縮小しません）" @click="action('size','portrait')">縦表示</button>
     <button type="button" :title="page.fullscreen?'全画面表示を終了':'現在の画面全体に表示'" :aria-pressed="!!page.fullscreen" @click="action('fullscreen')">F11</button>
    </span>
   </template>
  </StatusBar>
  <div class="browser-navigation" @mouseleave="navigationLeave" @focusout="navigationBlur">
  <div class="browser-tabs-row">
   <div ref="tabList" class="browser-tabs" role="tablist" aria-label="ブラウザのタブ">
    <div v-for="tab in page.tabs||[]" :key="tab.id" class="browser-tab" :class="{'browser-tab-active':tab.id===page.activeTabId}" role="presentation" @mouseenter="keyboardInput=false;showTabInfo(tab.id)" @focusin="tabInfoFocus(tab.id)">
     <button type="button" class="browser-tab-select" role="tab" :aria-selected="tab.id===page.activeTabId" :tabindex="tab.id===page.activeTabId?0:-1" :disabled="!page.available" :title="tabLabel(tab)+(tab.url?'\n'+displayBrowserURL(tab.url):'')" @click="selectTab(tab.id)" @keydown="tabKeydown($event,tab.id)"><span v-if="tab.loading" aria-label="読み込み中">◌ </span>{{tabLabel(tab)}}</button>
     <button type="button" class="browser-tab-close" :disabled="!page.available" :aria-label="tabLabel(tab)+' のタブを閉じる'" title="タブを閉じる" @click="tabAction('tab-close',tab.id,true)">×</button>
    </div>
   </div>
   <button type="button" class="browser-tab-new" :disabled="!page.available" aria-label="新しいタブ" title="新しいタブ" @click="tabAction('tab-new')">＋</button>
  </div>
  <form class="browser-toolbar" @submit.prevent="navigate">
   <button type="button" aria-label="戻る" title="戻る" :disabled="!page.available||!page.back" @click="action('back')">←</button>
   <button type="button" aria-label="進む" title="進む" :disabled="!page.available||!page.forward" @click="action('forward')">→</button>
   <RefreshButton :disabled="!page.available" :stop="page.loading" :aria-label="page.loading?'読み込みを停止':'再読み込み'" :title="page.loading?'読み込みを停止':'再読み込み'" @click="action(page.loading?'stop':'reload')" />
   <button type="button" :disabled="!page.available" :title="page.homeURL?'ホーム: '+displayBrowserURL(page.homeURL):'ホーム'" aria-label="ホーム" @click="action('home')">⌂</button>
   <input ref="addressInput" v-model="address" @input="rememberAddress" :disabled="!page.available" aria-label="URLまたは検索語" :placeholder="page.mode === 'offline' ? 'URLまたは検索語' : 'URLまたはGoogle AIで検索'" spellcheck="false" @focus="focusAddress" @blur="blurAddress" @compositionstart="composingAddress=true" @compositionend="composingAddress=false" @keydown="addressKeydown">
   <button type="submit" :disabled="!page.available">開く</button>
  </form>
  <div v-if="connectionTarget" class="browser-tab-info" @keydown.esc.stop="closeTabInfo">
   <input class="browser-connection-target" :value="connectionTarget" readonly aria-label="セッション・タブID・タイトル" aria-describedby="browser-tab-copy-hint" spellcheck="false" @focus="$event.target.select()" @dblclick.prevent="copyTabInfo">
   <span id="browser-tab-copy-hint" class="browser-tab-copy-hint" role="status">{{tabInfoFeedback||'ダブルクリックでコピー'}}</span>
  </div>
  <div v-if="error" class="browser-operation-error" role="alert"><span>{{error}}</span><button type="button" aria-label="操作エラーを閉じる" @click="error=''">×</button></div>
  </div>
  </div>
  <div v-if="!headerOnly" ref="surface" class="browser-surface"></div>
 </main>
</template>
<style scoped>
.browser-panel.panel-collapsed > :not(.browser-chrome),.browser-panel.panel-collapsed .browser-chrome > :not(.panel-brand){display:none!important}
.browser-panel.panel-collapsed{min-height:0!important}
.browser-panel.panel-collapsed :deep(.panel-brand){height:31px;min-height:31px;padding:0 9px;grid-template-columns:minmax(0,1fr) minmax(0,22cqi) minmax(0,1fr)}
.browser-panel.panel-collapsed :deep(.connection-label),.browser-panel.panel-collapsed :deep(.window-actions){flex-wrap:nowrap}
.browser-panel.panel-collapsed :deep(.panel-brand>.connection-label){grid-column:1;grid-row:1;white-space:nowrap;overflow-x:auto;min-width:0}
.browser-panel.panel-collapsed :deep(.panel-brand>strong){grid-column:2;grid-row:1}
.browser-panel.panel-collapsed :deep(.panel-brand>.window-actions){grid-column:3;grid-row:1;justify-self:end}


/* 左右を同じ幅にして、操作ボタンの数によらずタイトルを行の中央へ置く。 */
.browser-panel :deep(.panel-brand){height:31px;min-height:31px;box-sizing:border-box;grid-template-columns:minmax(0,1fr) minmax(0,22cqi) minmax(0,1fr)}
.browser-panel :deep(.panel-brand>strong){min-width:0;text-align:center;justify-self:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.browser-isolated-label{display:inline-block;margin-left:7px;padding:1px 5px;border:1px solid currentColor;border-radius:2px;font-size:10px;line-height:1.4;white-space:nowrap}
.browser-panel{container:browser-panel / inline-size;height:100vh;display:flex;flex-direction:column;background:#000;color:#dce6f4}
.browser-chrome{flex:none;background:#000;z-index:1}
.browser-element-link,.browser-analysis,.browser-capture,.browser-handoff{margin-left:7px;padding:0 6px;height:24px;font-size:11px;white-space:nowrap;-webkit-app-region:no-drag}
.browser-element-link[aria-pressed="true"]{color:#80eaff;border-color:#5ed9ff;background:#123f52}
.browser-capture-tools{display:inline-flex;align-items:center;flex:none;white-space:nowrap}
.browser-capture-status{margin-left:5px;white-space:nowrap;font-size:10px;color:#9edfff}
.development-app.browser-panel.browser-fullscreen{border:0;position:relative}
.browser-fullscreen:not(.browser-header-only) .browser-chrome{display:none}
.development-app.browser-header-only{--aidiy-titlebar-background:transparent;--aidiy-titlebar-foreground:#4b8eaa;--aidiy-titlebar-secondary:#4b8eaa;container:browser-header / inline-size;width:100%;max-width:none;height:auto;min-height:0;background:transparent;border:0;overflow:visible}
.browser-header-only .browser-chrome{position:relative;isolation:isolate;transform:translateY(var(--header-offset));border:1px solid rgba(35,147,179,.42);border-radius:0;overflow:hidden;background:rgba(64,210,245,.10);color:#4b8eaa;text-shadow:0 1px 2px rgba(255,255,255,.25)}
/* 4辺のガラスの縁。入力を遮らず、窓や本文の寸法も変えない。 */
.browser-header-only .browser-chrome::after{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;border:2px solid rgba(56,171,202,.38);border-top-color:rgba(255,255,255,.58);border-left-color:rgba(170,240,255,.48);box-shadow:inset 0 0 0 1px rgba(255,255,255,.24)}
.browser-header-only :deep(.connection-bar){background:rgba(132,205,214,.16);border-top-color:rgba(118,174,184,.18);animation:none}
.browser-header-only :deep(.panel-brand.desktop){-webkit-app-region:no-drag;background:transparent}
.browser-header-only :deep(.panel-brand strong),.browser-header-only :deep(.connection-label),.browser-header-only .browser-capture-status{color:#4b8eaa}
.browser-header-only :deep(button),.browser-header-only :deep(.reload-control.refresh-button[type=button]){color:#4b8eaa;background:rgba(229,252,255,.10);border-color:rgba(59,122,133,.28);border-radius:0;text-shadow:0 1px 2px rgba(255,255,255,.25)}
.browser-header-only :deep(button:hover:not(:disabled)),.browser-header-only :deep(.reload-control.refresh-button[type=button]:hover:not(:disabled)){background:rgba(195,242,246,.24);color:#377f9e}
.browser-header-only :deep(button:focus-visible),.browser-header-only .browser-toolbar input:focus-visible{outline:2px solid #087c8c;outline-offset:1px}
.browser-header-only .browser-toolbar{border-bottom-color:#3b7a8533}
.browser-header-only .browser-toolbar input{background:rgba(239,255,255,.10);color:#4b8eaa;border-color:rgba(76,137,148,.32);border-radius:0;text-shadow:0 1px 2px rgba(255,255,255,.25);color-scheme:light}
.browser-header-only .browser-toolbar input::placeholder{color:#6aa0b5}
.browser-header-only .browser-error{color:#631d28;background:#ffe9efcf;text-shadow:none}
/* ズームは隙間なしで並べ、OSの文字フォントに依存せず符号の中心を揃える。 */
.browser-window-sizes,.browser-page-zoom{display:inline-flex;align-items:center;flex:none;-webkit-app-region:no-drag}
.browser-window-sizes{gap:3px;margin-left:3px}
.browser-page-zoom{gap:0;font-size:11px}
.browser-panel .browser-window-sizes button,.browser-panel .browser-page-zoom button{display:inline-grid;place-items:center;box-sizing:border-box;border:1px solid #54718c;border-radius:5px;background:#152638;color:inherit;line-height:1;cursor:pointer}
.browser-panel .browser-page-zoom button{width:18px;min-width:18px;height:20px;padding:0}
.browser-panel .browser-window-sizes button{width:auto;min-width:34px;height:22px;padding:0 6px;font-size:11px;white-space:nowrap}
.browser-panel .browser-page-zoom button:disabled{opacity:.4;cursor:default}
.browser-panel .browser-window-sizes button:hover,.browser-panel .browser-page-zoom button:hover:not(:disabled){background:#27455d}
.browser-panel .browser-window-sizes button[aria-pressed="true"]{border-color:#6bc6e9;background:#24405a}
.browser-header-only .browser-window-sizes button,.browser-header-only .browser-page-zoom button{background:rgba(229,252,255,.14);border-color:rgba(59,122,133,.52)}
.browser-header-only .browser-window-sizes button:hover,.browser-header-only .browser-page-zoom button:hover:not(:disabled),.browser-header-only .browser-window-sizes button[aria-pressed="true"]{background:rgba(195,242,246,.30);border-color:#4b8eaa}
.browser-zoom-icon{position:relative;display:block;width:8px;height:8px;font-size:0}
.browser-zoom-icon::before,.browser-zoom-plus::after{content:"";position:absolute;inset:0;margin:auto;background:currentColor}
.browser-zoom-icon::before{width:8px;height:2px}
.browser-zoom-plus::after{width:2px;height:8px}
.browser-page-zoom .browser-zoom-value{appearance:none;box-sizing:content-box;width:3ch;height:20px;padding:0 2px;border:0;border-radius:3px;background:transparent;color:inherit;font:inherit;text-align:center;text-align-last:center;font-variant-numeric:tabular-nums;cursor:pointer;-webkit-app-region:no-drag}
.browser-page-zoom .browser-zoom-value:hover:not(:disabled){background:#27455d}
.browser-page-zoom .browser-zoom-value:focus-visible{outline:1px solid #6bc6e9;outline-offset:-1px}
.browser-page-zoom .browser-zoom-value:disabled{cursor:default}
.browser-page-zoom .browser-zoom-value option{background:#152638;color:#e2ecf8}
.browser-header-only .browser-page-zoom .browser-zoom-value:hover:not(:disabled){background:rgba(195,242,246,.30)}
/* 接続マークは共通状態バーの寸法・配色をそのまま使う。 */
.browser-tabs-row{display:flex;align-items:stretch;gap:4px;padding:4px 9px 0;border-bottom:1px solid #2c4055;-webkit-app-region:no-drag}
/* タブが少ない時は末尾の直後に＋。溢れる時はタブ列だけ縮め、＋を常に操作可能にする。 */
.browser-tabs{display:flex;flex:0 1 auto;width:max-content;min-width:0;overflow-x:auto;scrollbar-width:thin}
.browser-tab{display:flex;align-items:stretch;flex:none;width:180px;height:22px;box-sizing:border-box;max-width:240px;min-width:100px;border:1px solid #2c4055;border-bottom:0;background:#101a28}
.browser-tab-active{background:#24405a;border-color:#6bc6e9}
.browser-tab-select{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left;padding:0 8px;line-height:20px;border:0;border-radius:0;background:transparent;color:inherit;font-size:12px}
.browser-tab-close,.browser-tab-new{flex:none;min-width:26px;border:0;border-radius:0;padding:0 7px;line-height:20px;font-size:12px;background:transparent;color:inherit}
.browser-tab-new{height:22px}
.browser-tab-close:hover:not(:disabled),.browser-tab-new:hover:not(:disabled){background:#35566e}
.browser-tabs-row button:focus-visible{outline:2px solid #80eaff;outline-offset:-2px}
.browser-header-only .browser-tab{background:rgba(229,252,255,.1)}
.browser-header-only .browser-tab-active{background:rgba(195,242,246,.3);border-color:#377f9e}
.browser-toolbar{display:flex;align-items:center;gap:5px;padding:7px 9px;border-bottom:1px solid #2c4055;flex:none}
.browser-toolbar button{padding:5px 9px;flex:none}.browser-toolbar input{flex:1;min-width:60px;background:#080f1b;color:#e2ecf8;border:1px solid #375067;border-radius:3px;padding:6px 9px;font:inherit}
.browser-navigation{position:relative;-webkit-app-region:no-drag}
/* 本文はnative Viewなので、情報はURL操作列の内側だけに重ねる。高さを増やさない。 */
.browser-tab-info,.browser-operation-error{position:absolute;bottom:0;left:9px;right:9px;height:42px;box-sizing:border-box;display:flex;align-items:center;gap:6px;z-index:3;background:#101a28;color:#dce6f4;padding:4px;box-shadow:0 0 0 1px #375067}
.browser-tab-info{flex-direction:column;align-items:stretch;gap:1px;padding:3px 4px}
.browser-connection-target{display:block;flex:1;box-sizing:border-box;width:100%;min-width:0;padding:6px 4px;border:1px solid #375067;background:#080f1b;color:inherit;font:11px monospace;user-select:text;-webkit-app-region:no-drag}
.browser-tab-info .browser-connection-target{padding:1px 4px;min-height:0}
.browser-tab-copy-hint{flex:none;color:#9edfff;font-size:11px;line-height:13px}
.browser-operation-error{color:#ffd1d1;background:#431d28}.browser-operation-error span{flex:1;min-width:0;overflow:auto;max-height:100%;font-size:12px}.browser-operation-error button{flex:none}
.browser-surface{flex:1;min-height:0}
/* 通常・全画面・折畳のいずれも1行。小画面・高倍率では操作欄だけ横スクロールし、タイトルへ重ねない。 */
.browser-panel :deep(.panel-brand>.connection-label),.browser-panel :deep(.panel-brand>.window-actions){display:flex;align-items:center;min-width:0;max-width:100%;flex-wrap:nowrap;white-space:nowrap;overflow-x:auto;scrollbar-width:none}
.browser-panel :deep(.panel-brand>.connection-label){grid-column:1;grid-row:1}
.browser-panel :deep(.panel-brand>strong){grid-column:2;grid-row:1}
.browser-panel :deep(.panel-brand>.window-actions){grid-column:3;grid-row:1}
.browser-panel :deep(.connection-label>*),.browser-panel :deep(.window-actions>*){flex-shrink:0}
@container browser-panel (max-width:900px){
 .browser-element-link,.browser-analysis,.browser-capture,.browser-handoff{margin-left:3px;padding:0 3px}
 .browser-panel .browser-window-sizes button{min-width:30px;padding:0 3px}
}
@container browser-header (max-width:900px){
 .browser-element-link,.browser-analysis,.browser-capture,.browser-handoff{margin-left:3px;padding:0 3px}
 .browser-panel .browser-window-sizes button{min-width:30px;padding:0 3px}
}
</style>
<style>
html.browser-header-document,html.browser-header-document body,html.browser-header-document #app{background:transparent!important;overflow:hidden}
</style>
