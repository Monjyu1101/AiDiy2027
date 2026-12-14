<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { splitModelEffort, modelEfforts, modelWithEffort, defaultModelEffort } from '../../../../scripts/aidiy-model-effort.mjs';
import {h,ref,computed,inject,nextTick,onBeforeUnmount,watch,onMounted} from 'vue';
import CodePanel from '../コード/コードパネル.vue';
import ProjectHub from '../コード/エージェントハブ.vue';
import {runNavigationAutopilot,navigationWait} from './Navi自動運転.js';
import {DEFAULT_NAVIGATION_GOAL} from './Navi既定値.js';
import {createNavigationPopupSizer} from './Navi窓サイズ.js';
import {createNavigationMessage} from './Naviメッセージ.js';
import StatusBar from '../共通表示/状態バー.vue';
import PanelToggle from '../コード/パネル表示切替.vue';
import { createActivityFoldTone } from './Navi折畳配色.js';
import NaviView from './ナビ待機フレーム.vue';
import TerminalWelcome from '../ターミナル/開始表示.vue';
import NavigationRunButton from './ナビ実行ボタン.vue';
import NavigationSceneMenu from './ナビ画面メニュー.vue';
import {ナビ待機画面一覧} from './ナビ待機画面一覧.js';
import {NAVIGATION_SCENES, pickNavigationScene} from './ナビ風景.js';
import ModalDialog from '../../dialog/共通ダイアログ.vue';
import DraftHandoffDialog from '../../dialog/下書き連携ダイアログ.vue';
import {createPanelWindow} from '../ファイル閲覧/パネル別窓.js';
import {localDateTimeInput} from '../ファイル閲覧/ファイル日時.js';
const props=defineProps({standalone:Boolean,startedAt:Number,allDisplays:Boolean,project:Object,instance:{type:String,required:true}});
const emit=defineEmits(['closed','opened']);
const normalTitle=computed(()=>props.standalone?'AiDiy Navi':'AiDiy AIDE / Navi '+props.instance.slice(5));
const title=computed(()=>autopilot.value?normalTitle.value.replace('Navi','Navi Cruise'):normalTitle.value);
const native=!!window.aidiyWindow;
const panelCollapsed=ref(false),panelHidden=ref(false);
// Code同様、ビルド後に配布される画像を実行時URLで参照する。静的srcはViteのimport対象になる。
const sendIcon=computed(()=>new URL('sending.png',new URL('/development/AiDiy.png',location.href)).href);
const stopIcon=computed(()=>new URL('abort.png',sendIcon.value).href);
const visible=ref(false),detached=ref(false),panel=ref(),goal=ref(DEFAULT_NAVIGATION_GOAL),result=ref(null),job=ref(null),error=ref(''),submitting=ref(false),copied=ref(false),copyError=ref(''),copying=ref(false);
const evaluationBasis=ref('auto');
const openingWindow=ref(!props.standalone),待機画面非対応=ref(false),待機画面名=ref('ナビ羽衣ライディング3D');
const selection=ref({provider:'aidiy_hermes',model:'same'}),modelOpen=ref(false),chosenProvider=ref('aidiy_hermes'),chosenModel=ref('same'),savingModel=ref(false),modelChoice=ref('same');
const chosenEffort=ref('medium');
const selectedModel=computed(()=>modelChoice.value==='__custom__'?chosenModel.value:modelChoice.value);
const effortChoices=computed(()=>modelEfforts(chosenProvider.value,selectedModel.value,modelItems.value.find(item=>item.id===selectedModel.value)));
const combinedModel=computed(()=>modelWithEffort(chosenProvider.value,selectedModel.value,chosenEffort.value,modelItems.value.find(item=>item.id===selectedModel.value)));
const modelItems=ref([]),catalogBusy=ref(false),catalogNotice=ref(''),providerItems=ref([]),providerBusy=ref(false),providerNotice=ref('');let catalogVersion=0,providerVersion=0;
watch(effortChoices,choices=>{if(choices.length&&!choices.includes(chosenEffort.value))chosenEffort.value=defaultModelEffort(choices);});
const toolsState=ref({connected:false,mode:'online'});
const availability=ref({available:false,reason:'実行環境を確認しています…'});
const history=ref(false),historyItems=ref([]);
const failureDialog=ref(null),hiddenFailureId=ref(null);let notifiedFailureId=null;
const failedResponses=computed(()=>job.value?.status==='failed'&&job.value.id!==hiddenFailureId.value&&Array.isArray(job.value.failedResponses)
 ?job.value.failedResponses.slice(0,2):[]);
const scored=value=>Number.isInteger(value)&&value>=0&&value<=100;
const progressStyle=value=>scored(value)?{'--progress-width':value+'%','--progress-fill':`hsl(${value*1.2} 65% 28%)`,'--progress-accent':`hsl(${value*1.2} 65% 72%)`}: {'--progress-width':'0%','--progress-fill':'#263445','--progress-accent':'#b3c5d8'};
// APIの旧版・不正応答を数値のない成功表示へ流さない。保存済み結果を画面で補完しない。
function verifiedResult(value){
 if(value===null)return null;
 if(value?.schemaVersion!==3||!scored(value.overall?.progress)||!Array.isArray(value.items)||value.items.some(item=>!scored(item?.progress)))throw Error('Navi結果の形式または数値評価を確認できません。最新版へ更新し、「＋ 新規」からナビを再作成してください。');
 const next=value.items.find(item=>item.progress<100);
 if(value.nextItemId!==(next?.id??null)||(next?typeof value.nextPrompt!=='string'||!value.nextPrompt.trim():value.nextPrompt!==''))throw Error('おすすめプロンプトの対象が一致しません。「＋ 新規」からナビを再作成してください。');
 return value;
}
// 総合値・理由はAIの検証済み回答をそのまま表示する。旧形式を補完しない。
const overall=computed(()=>result.value?.overall);
const checkedAt=computed(()=>{const at=result.value?.checkedAt,text=localDateTimeInput(at).replace('T',' ');return text?{text,iso:new Date(at).toISOString()}:null;});
const nextItem=computed(()=>result.value?.items.find(item=>item.progress<100));
const recommendedPrompt=computed(()=>result.value&&nextItem.value?result.value.nextPrompt:'');
const hubPanel=ref(),hubState=ref({窓:[],依頼:[],状態:'未開始'}),hubSubmitting=ref(false),hubTarget=ref('自動'),hubSubmitted=ref('');
const hubContext=computed(()=>native&&(props.standalone||detached.value)&&codeBase.value?{instance:props.instance,name:panel.value?.ownerDocument.defaultView?.name}:null);
const hubPeers=computed(()=>hubState.value.窓.filter(m=>m.id!==hubState.value.self&&m.有効));
const hubTargetMissing=computed(()=>hubTarget.value!=='自動'&&!hubPeers.value.some(m=>m.id===hubTarget.value));
// 進行と結果の表示はHUBに任せ、Naviでは重複実行の判定だけに使う。
const hubPending=computed(()=>hubState.value.依頼.some(t=>t.元===hubState.value.self&&!['完了','失敗','取消'].includes(t.状態)));
const canHubExecute=computed(()=>!!hubContext.value&&hubState.value.状態==='稼働'&&!hubState.value.操作不可&&hubState.value.enabled&&hubPeers.value.length>0&&!hubTargetMissing.value&&!hubSubmitting.value&&!hubPending.value&&!busy.value&&!autopilot.value&&!history.value&&matchesResult.value&&!!recommendedPrompt.value&&hubSubmitted.value!==result.value?.requestId);
async function executeWithHub(){
 if(!canHubExecute.value)return;hubSubmitting.value=true;
 try{const current=result.value;if(await hubPanel.value?.diagnosis({requestId:current.requestId,checkedAt:current.checkedAt,target:hubTarget.value}))hubSubmitted.value=current.requestId;}
 finally{hubSubmitting.value=false;}
}
const draftActions=inject('fileDraftActions',null),draftRequest=ref(null),handoffBusy=ref(false),handoffError=ref('');
// 表示中はこのNavi専用Codeだけへ渡す。準備不足でも外部Code / Liveへ戻さない。
const embeddedDraftTarget=computed(()=>{
 if(disposed||!codeOpen.value||!visible.value||busy.value||codeOpening.value||!codeBase.value||autopilot.value||!props.project?.path||(props.startedAt&&props.startedAt!==codeSession))return null;
 const target=codePanel.value?.draftTarget?.();
 return target?.kind==='code'&&target.projectPath===props.project.path&&typeof codePanel.value?.insertDraft==='function'?target:null;
});
const canHandoff=computed(()=>!handoffBusy.value&&(codeOpen.value?!!embeddedDraftTarget.value:!!draftActions&&!!props.project?.path&&(!props.standalone||native)));
const handoffTitle=computed(()=>codeOpen.value?(canHandoff.value?'内蔵Codeの入力欄へ追加します。送信はしません。':'内蔵Codeの準備と自動航行の停止を確認してください。'):(canHandoff.value?'Code / Liveの入力欄へ追加します。送信はしません。':'デスクトップ版、またはAIDE内のNaviで利用できます。'));
async function handoff(){
 if(!canHandoff.value||!recommendedPrompt.value||draftRequest.value)return;
 handoffError.value='';
 if(!codeOpen.value){draftRequest.value={projectPath:props.project.path,path:'Navi / おすすめプロンプト(案)',text:recommendedPrompt.value};return;}
 const target=embeddedDraftTarget.value;if(!target)return;
 const code=codePanel.value,text=recommendedPrompt.value,projectPath=props.project.path,session=props.startedAt;
 handoffBusy.value=true;
 try{
  // 既存の受信APIが会話・プロジェクト・入力上限を再検証し、下書きの追記とフォーカスだけ行う。
  const response=await code.insertDraft({contextId:target.contextId,projectPath,text});
  if(!response?.ok)throw Error(response?.error||'内蔵Codeの下書きに追加できません。');
 }catch(e){if(!disposed&&codeOpen.value&&codePanel.value===code&&props.project?.path===projectPath&&props.startedAt===session&&recommendedPrompt.value===text)handoffError.value=e.message||'内蔵Codeの下書きに追加できません。';}
 finally{handoffBusy.value=false;}
}

const matchesResult=computed(()=>typeof result.value?.goal==='string'&&goal.value.trim()===result.value.goal.trim()&&evaluationBasis.value===(result.value.evaluationBasis||'auto'));
const canEvaluate=computed(()=>!busy.value&&availability.value.available&&typeof result.value?.goal==='string'&&!!result.value.goal.trim());
// 編集済みでも再評価できるが、次の操作の強調は入力と保存済み目標の一致で決める。
const nextNavigationAction=computed(()=>{
 if(busy.value||autopilot.value||history.value||!availability.value.available||!goal.value.trim())return '';
 return matchesResult.value?'evaluate':'navigate';
});
let draftInitialized=false,draftEdited=false,pendingGoal=null;
function editGoal(){draftEdited=true;stopAutopilot('目標が編集されたため停止しました。');}
// 応答を失った開始要求はGETで状態を確認するまで再送しない。
const reconciling=ref(false),stopping=ref(false),activeRun=ref(null),pendingCancel=ref(null);let runSerial=0;
const evaluating=computed(()=>(activeRun.value?.action||job.value?.action)==='evaluate');
const operationLabel=computed(()=>evaluating.value?'評価中':'調査中');
const canStop=computed(()=>!!(activeRun.value||pendingCancel.value||job.value?.status==='running'));
function beginRun(action){const run={action,clientRequestId:props.instance+'-'+Date.now()+'-'+(++runSerial)+'-'+Math.random().toString(36).slice(2)};activeRun.value=run;return run;}
const sameCancelledJob=value=>!!value&&!!pendingCancel.value&&(pendingCancel.value.clientRequestId?value.clientRequestId===pendingCancel.value.clientRequestId:value.id===pendingCancel.value.jobId);
const busy=computed(()=>savingModel.value||stopping.value||!!pendingCancel.value||submitting.value||reconciling.value||job.value?.status==='running');
const routing=computed(()=>stopping.value||!!pendingCancel.value||submitting.value||reconciling.value||job.value?.status==='running');
// 選択は今回の実行だけに適用する。通常操作・自動航行は従来どおりランダム。
const sceneAction=ref(''),sceneRequest=ref(null);let 次回待機画面名='';
watch(routing,value=>{if(value){待機画面名.value=次回待機画面名||pickNavigationScene();次回待機画面名='';待機画面非対応.value=false;}},{flush:'sync'});
// 終了通知音。種別名だけを渡し、再生はAIDEサーバー経由で backend_tools の通知音部品が行う。未起動でも画面は止めない。
// 通知音のオン・オフ（初期値オン）。この画面だけの設定で、保存はしない。
const soundOn=ref(true);
function notifySound(kind){if(!soundOn.value)return;try{void fetch('/api/navigation/sound',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind}),keepalive:true}).catch(()=>{});}catch{/* 再生できなくても操作は続ける。 */}}
// 評価の終了音は、総合評価が100%なら「完了」（ポーン1回）、100%未満なら「注意」。失敗も「注意」、利用者の中止は鳴らさない。
const evaluationSound=progress=>progress===100?'完了':'注意';
// 通常の調査・再評価は、実行中を見ていた依頼の終了だけ鳴らす。自動航行の再評価は航行側で鳴らす。
const autopilotRequests=new Set();
watch(()=>[job.value?.id,job.value?.status,job.value?.clientRequestId],([id,status,clientRequestId],previous=[])=>{
 if(!id||id!==previous[0]||previous[1]!=='running'||autopilotRequests.has(clientRequestId))return;
 if(status==='complete')notifySound(evaluationSound(result.value?.overall?.progress));else if(status==='failed')notifySound('注意');
});
function chooseScene(action,request={}){
 if(!visible.value||busy.value||autopilot.value||!availability.value.available||(action==='evaluate'&&!canEvaluate.value))return;
 sceneRequest.value=request;sceneAction.value=action;
}
function runWithScene(scene){
 const action=sceneAction.value;sceneAction.value='';
 if(!action||!NAVIGATION_SCENES.includes(scene))return;
 void navigate(action,scene);
}
let windowPanel,timer,disposed=false,version=0,request;

async function api(method='GET',body,signal){
 const response=await fetch('/api/navigation?instance='+encodeURIComponent(props.instance),{method,cache:'no-store',headers:body?{'content-type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal:AbortSignal.any([...(request?[request.signal]:[]),...(signal?[signal]:[]),AbortSignal.timeout(15000)])});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Naviを取得できません。');return data;
}
async function refresh(){
 if(stopping.value)return;
 const generation=version;
 try{if(props.standalone){try{const r=await fetch('/api/connection',{signal:AbortSignal.timeout(3000)});if(r.ok)toolsState.value=await r.json();else toolsState.value.connected=false;}catch{toolsState.value.connected=false;}}const data=await api();if(disposed||generation!==version)return;if(data.job?.status==='failed'&&data.job.id!==notifiedFailureId&&(pendingGoal?.id===data.job.id||(job.value?.id===data.job.id&&job.value.status==='running'))){notifiedFailureId=data.job.id;failureDialog.value=data.job.message||'';}job.value=data.job;if(sameCancelledJob(data.job)&&data.job.status!=='running'){pendingCancel.value=null;error.value='';if(data.job.status==='cancelled')autopilotMessage.show('処理を中止しました。');}reconciling.value=!!pendingCancel.value;if(!submitting.value&&!pendingCancel.value&&data.job?.status!=='running')activeRun.value=null;result.value=verifiedResult(data.result);availability.value=data.availability||{available:true,reason:""};selection.value=data.selection||selection.value;if(!draftInitialized){draftInitialized=true;if(!draftEdited&&data.result){goal.value=data.result.goal;evaluationBasis.value=data.result.evaluationBasis||'auto';}}if(pendingGoal&&data.job?.id===pendingGoal.id&&data.job.status!=='running'){if(data.job.status==='complete'&&goal.value===pendingGoal.text&&!draftEdited)goal.value=data.result.goal;pendingGoal=null;}}
 catch(e){if(!disposed&&generation===version&&e.name!=='AbortError')error.value=e.message;}
 finally{if(!disposed&&generation===version&&visible.value){clearTimeout(timer);timer=setTimeout(refresh,job.value?.status==='running'?2000:5000);}}
}
async function open(){
 visible.value=true;request=new AbortController();void refresh();await nextTick();
 if(!props.standalone){try{await pin();if(native&&detached.value)await ensureCode();}catch(e){error.value=e.message;}finally{openingWindow.value=false;emit('opened');}}
}
let layoutOpening;
onMounted(()=>{layoutOpening=open();});
// 配置の保存・復元。Codeは開いていたかだけを残し、会話・自動航行は復元しない。
async function restoreCode(){if(codeOpen.value||disposed||!visible.value)return;codeOpen.value=true;try{await ensureCode();}catch(e){autopilotMessage.show(e.message);}}
// 単独Naviも起動中のプロジェクトHUBを検出する。表示を開くだけでAIへは送信しない。
let hubDiscoveryTimer;
async function discoverProjectHub(){
 if(disposed||!native||!props.standalone)return;
 try{if(!codeBase.value&&!codeOpening.value){const state=await window.aidiyWindow.projectHub('state');if(!disposed&&state.ok&&state.起動中)await ensureCode();}}
 catch{/* Toolsの一時切断は次回確認。HUB参加後のエラー表示は共通部品が担当する。 */}
 finally{if(!disposed)hubDiscoveryTimer=setTimeout(discoverProjectHub,2000);}
}
onMounted(()=>{void discoverProjectHub();});
onBeforeUnmount(()=>clearTimeout(hubDiscoveryTimer));
defineExpose({layoutReady:()=>layoutOpening,restoreCode,captureLayout:()=>({name:detached.value?panel.value?.ownerDocument.defaultView?.name:'',...(codeOpen.value?{code:true}:{})})});
async function pin(){
 await nextTick();
 windowPanel??=createPanelWindow({element:()=>panel.value,title:'Navi '+props.instance.slice(5),kind:'panel-navigation',className:'navigation-window',displayTitle:()=>title.value,foldTone:naviFold,titleTools:({collapsed}={})=>h('button',{type:'button',disabled:collapsed,class:'navigation-code-toggle',role:'switch','aria-label':codeToggleLabel.value,'aria-checked':codeOpen.value,onClick:event=>{autopilotMessage.dismiss(event);toggleCode();}},codeToggleLabel.value),changed:value=>detached.value=value,closed:()=>{stopAutopilot('Naviを閉じたため停止しました。');void releaseCode();visible.value=false;clearTimeout(timer);emit('closed');},report:message=>error.value=message});
 return windowPanel.pin();
}
function close(){stopAutopilot('Naviを閉じたため停止しました。');void releaseCode();draftRequest.value=null;if(detached.value)windowPanel.dismiss();else{visible.value=false;emit('closed');}clearTimeout(timer);}
async function navigate(action='navigate',scene=''){
 if(autopilot.value)return;
 if(busy.value||!availability.value.available||(action==='evaluate'&&!canEvaluate.value))return;
 // 再評価は現在のナビを対象にする。編集中の別目標では新規作成しない。
 if(action==='evaluate')goal.value=result.value.goal;
 if(!goal.value.trim()){error.value='開発目標を入力してください。';return;}
 次回待機画面名=scene;sceneAction.value='';const run=beginRun(action);
 const submittedGoal=goal.value;draftEdited=false;submitting.value=true;error.value='';copied.value=false;const generation=++version;clearTimeout(timer);
 try{const data=await api('POST',{goal:submittedGoal,evaluationBasis:evaluationBasis.value,action,clientRequestId:run.clientRequestId});if(generation===version){job.value=data.job;pendingGoal={id:data.job.id,text:submittedGoal};}}
 catch(e){if(generation===version){error.value=e.message;reconciling.value=true;}}
 finally{if(generation===version){submitting.value=false;void refresh();}}
}
// 起動前にも分かる要求IDで中止する。通信中断だけではサーバーのAI処理は止まらない。
async function cancelNavigation(){
 if(stopping.value||!canStop.value)return;
 const target=pendingCancel.value||(activeRun.value?.clientRequestId?{clientRequestId:activeRun.value.clientRequestId}:job.value?.clientRequestId?{clientRequestId:job.value.clientRequestId}:{jobId:job.value.id});
 const generation=++version;pendingCancel.value=target;stopping.value=true;sceneAction.value='';clearTimeout(timer);
 stopAutopilot('処理の中止を要求し、自動航行をオフにしました。');
 request?.abort();request=new AbortController();submitting.value=false;reconciling.value=true;error.value='';pendingGoal=null;failureDialog.value=null;
 try{
  const data=await api('POST',{action:'cancel',...target});
  if(disposed||generation!==version)return;
  job.value=data.job;pendingCancel.value=null;activeRun.value=null;reconciling.value=false;
  autopilotMessage.show(data.job?.status==='complete'?'処理は中止前に完了しました。自動航行はオフです。':data.job?.status==='failed'?'処理は失敗して終了しています。自動航行はオフです。':'処理を中止しました。');
 }catch(e){if(!disposed&&generation===version)error.value='中止を確認できません。状態を確認中です。「！」で中止を再試行できます。 '+e.message;}
 finally{if(!disposed&&generation===version){stopping.value=false;void refresh();}}
}
async function toggleHistory(){if(busy.value||autopilot.value)return;history.value=!history.value;if(history.value)try{const r=await fetch('/api/navigation?instance='+encodeURIComponent(props.instance)+'&list=1',{cache:'no-store'});const data=await r.json();if(!r.ok)throw Error(data.error);historyItems.value=data.items;}catch(e){error.value=e.message;}}
async function selectHistory(id){if(busy.value||autopilot.value)return;submitting.value=true;try{const data=await api('POST',{action:id?'select':'new',id});result.value=verifiedResult(data.result);job.value=data.job;availability.value=data.availability||availability.value;goal.value=data.result?.goal||DEFAULT_NAVIGATION_GOAL;evaluationBasis.value=data.result?.evaluationBasis||'auto';draftInitialized=true;draftEdited=false;pendingGoal=null;selection.value=data.selection||selection.value;history.value=false;error.value='';}catch(e){error.value=e.message;}finally{submitting.value=false;}}
async function loadModels(){const version=++catalogVersion;catalogBusy.value=true;try{const r=await fetch('/api/navigation?instance='+encodeURIComponent(props.instance)+'&catalog='+encodeURIComponent(chosenProvider.value));const data=await r.json();if(!r.ok)throw Error(data.error);if(version===catalogVersion){modelItems.value=data.items;catalogNotice.value=data.notice||'';if(modelChoice.value==='__custom__'&&data.items.some(item=>item.id===chosenModel.value))modelChoice.value=chosenModel.value;}}catch(e){if(version===catalogVersion)error.value=e.message;}finally{if(version===catalogVersion)catalogBusy.value=false;}}
function changeProvider(){chosenModel.value='auto';modelChoice.value='auto';modelItems.value=[];void loadModels();}
async function chooseModel(){
 if(autopilot.value)return;
 modelOpen.value=true;providerBusy.value=true;providerNotice.value='';providerItems.value=[];modelItems.value=[];const run=++providerVersion;
 try{const r=await fetch('/api/navigation?instance='+encodeURIComponent(props.instance)+'&providers=1');const data=await r.json();if(!r.ok)throw Error(data.error);if(run!==providerVersion||!modelOpen.value)return;providerItems.value=data.providers||[];providerNotice.value=data.notice||'';const selected=providerItems.value.includes(selection.value.provider)?selection.value.provider:providerItems.value[0];if(selected){chosenProvider.value=selected;const saved=splitModelEffort(selected===selection.value.provider?selection.value.model:'auto');chosenModel.value=saved.model;chosenEffort.value=saved.effort||'medium';modelChoice.value=['same','auto'].includes(chosenModel.value)?chosenModel.value:'__custom__';void loadModels();}}
 catch(e){if(run===providerVersion)providerNotice.value=e.message;}
 finally{if(run===providerVersion)providerBusy.value=false;}
}
async function saveModel(){if(busy.value)return;savingModel.value=true;error.value='';try{const data=await api('PUT',{provider:chosenProvider.value,model:combinedModel.value});selection.value=data.selection;modelOpen.value=false;}catch(e){error.value=e.message;}finally{savingModel.value=false;}}
// 別窓でも、現在表示しているdocumentの選択・クリップボードを使う。
function legacyCopy(doc,text){
 const active=doc.activeElement,selection=doc.getSelection?.(),ranges=[];
 for(let i=0;i<(selection?.rangeCount||0);i++)ranges.push(selection.getRangeAt(i).cloneRange());
 const input=doc.createElement('textarea');input.value=text;input.readOnly=true;
 input.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
 try{doc.body.appendChild(input);input.focus({preventScroll:true});input.select();input.setSelectionRange(0,text.length);return doc.execCommand?.('copy')===true;}
 finally{input.remove();active?.focus?.({preventScroll:true});if(selection){selection.removeAllRanges();for(const range of ranges)selection.addRange(range);}}
}
async function copy(){
 if(copying.value||!recommendedPrompt.value)return;
 const text=recommendedPrompt.value,record=result.value,doc=panel.value?.ownerDocument;
 copied.value=false;copyError.value='';copying.value=true;
 try{
  let success=false;
  try{const clipboard=doc?.defaultView?.navigator?.clipboard;if(clipboard?.writeText){await clipboard.writeText(text);success=true;}}catch{/* API未提供・許可拒否時は表示先documentで従来方式を試す。 */}
  if(!success)success=!!doc&&legacyCopy(doc,text);
  if(!success)throw Error('copy failed');
  if(result.value===record&&recommendedPrompt.value===text)copied.value=true;
 }catch{if(result.value===record&&recommendedPrompt.value===text)copyError.value='コピーできませんでした。下の本文を選択し、Ctrl+C（Macは⌘C）または右クリックの「コピー」を使ってください。';}
 finally{copying.value=false;}
}
watch(recommendedPrompt,()=>{copied.value=false;copyError.value='';});

// 自動航行の許可はメモリ内だけに保持し、履歴・再表示から復元しない。
const codeOpen=ref(false),codeBase=ref(''),codePanel=ref(),codeOpening=ref(false),autopilot=ref(false),autopilotStatus=ref(''),autopilotPhase=ref('');
watch(()=>[props.project?.path,props.startedAt,recommendedPrompt.value,codeOpen.value,visible.value,detached.value],()=>{draftRequest.value=null;handoffError.value='';},{flush:'sync'});
// 配列を返す1つのゲッターは、依存が書き換わるたびに発火する。周期更新が availability へ同じ値の新オブジェクトを代入しても選択を閉じないよう、配列で渡して各値が変わったときだけ発火させる。
watch([busy,autopilot,()=>availability.value.available,visible,()=>props.project?.path,()=>props.startedAt,detached],()=>{sceneAction.value='';},{flush:'sync'});
const codeToggleLabel=computed(()=>codeOpen.value?'CODE非表示':'CODE');
const autopilotMessage=createNavigationMessage(text=>autopilotStatus.value=text);
let codeSession,codePromise,autopilotController,visibilityTimer,codeGeneration=0;
let codeQueue=Promise.resolve(),codeReleaseUncertain=false;
let codeResizeQueue=Promise.resolve();
const resizePopupCode=createNavigationPopupSizer();
function resizeCode(expanded){
 const operation=codeResizeQueue.catch(()=>{}).then(()=>performCodeResize(expanded));
 codeResizeQueue=operation;return operation;
}
async function performCodeResize(expanded){
 const owner=panel.value?.ownerDocument?.defaultView;
 if(window.aidiyWindow?.navigationCode&&(props.standalone||detached.value)){const response=await window.aidiyWindow.navigationCode(expanded,detached.value?owner?.name:undefined);if(!response?.ok)throw Error(response?.error||'Naviの幅を変更できません。');}
 else if(detached.value&&owner&&owner!==window)await resizePopupCode(owner,expanded);
}
function syncCruiseTitle(){
 const doc=panel.value?.ownerDocument||(props.standalone?window.document:null);
 if(doc&&(props.standalone||detached.value))doc.title=title.value;
 if(window.aidiyWindow?.navigationCruise&&(props.standalone||detached.value)){
  const active=autopilot.value;
  void window.aidiyWindow.navigationCruise(active,detached.value?doc?.defaultView?.name:undefined).then(response=>{if(active&&autopilot.value&&!response?.ok)stopAutopilot(response?.error||'自動航行のタイトルを更新できません。');}).catch(()=>{if(active&&autopilot.value)stopAutopilot('自動航行のタイトルを更新できません。');});
 }
}
watch(()=>[autopilot.value,detached.value],syncCruiseTitle,{immediate:true});
const codeDriving=computed(()=>autopilot.value&&overall.value?.progress<100);
// 折畳アイコンの配色。ナビ・再評価（routing）・自動航行・内蔵Codeの実行のどれかが動いていれば脈動、
// 止まったら緑。ジョブ失敗・エラー表示・自動航行のエラー終了は赤（利用者の停止操作は赤にしない）。
const naviFold=createActivityFoldTone();let autopilotFailed=false;
const naviActive=computed(()=>routing.value||autopilot.value||!!codePanel.value?.isRunning?.());
watch(naviActive,value=>naviFold.activity(value,job.value?.status==='failed'||!!error.value||autopilotFailed),{immediate:true});
watch(panelCollapsed,value=>naviFold.collapsed(value));
watch(()=>hubState.value.enabled,enabled=>{if(enabled)stopAutopilot('HUBへ参加したため自動航行を停止しました。診断後にCode実行を押してください。');});
const canAutopilot=computed(()=>!hubPending.value&&!hubState.value.enabled&&!busy.value&&!history.value&&matchesResult.value&&availability.value.available&&overall.value?.progress<100&&!!recommendedPrompt.value);
const codeEndpoint=session=>'/api/navigation/code?instance='+encodeURIComponent(props.instance)+'&session='+encodeURIComponent(session);
async function ensureCode(){
 if(codeReleaseUncertain)throw Error('Codeを閉じた結果を確認できません。Naviを開き直してください。');
 if(codeBase.value){await resizeCode(codeOpen.value);return;}
 if(codeOpening.value&&codePromise){const pending=codePromise;await resizeCode(codeOpen.value);return pending;}
 const generation=++codeGeneration;codeOpening.value=true;
 const current=()=>!disposed&&generation===codeGeneration&&visible.value;
 const operation=codeQueue.catch(()=>{}).then(async()=>{
  if(!current())return;
  if(codeReleaseUncertain)throw Error('Codeを閉じた結果を確認できません。Naviを開き直してください。');
  try{
   await resizeCode(codeOpen.value);if(!current())return;
   const response=await fetch('/api/connection',{cache:'no-store',signal:AbortSignal.timeout(10000)});
   const connection=await response.json();if(!response.ok||!connection.active||!connection.startedAt)throw Error('Codeを開く利用セッションを確認できません。');
   if(!current())return;
   codeSession=connection.startedAt;
   const opened=await fetch(codeEndpoint(codeSession),{method:'POST',signal:AbortSignal.timeout(15000)});
   const data=await opened.json();if(!opened.ok)throw Error(data.error||'Codeを開けません。');
   if(!current())return; // 後続の直列化したcloseが、この要求だけを回収する。
   if(typeof data.url!=='string'||!data.url.startsWith('/panels/code/'))throw Error('Codeの接続先を確認できません。');
   codeBase.value=data.url;await nextTick();
  }catch(e){
   const session=codeSession;codeSession=undefined;
   if(session)try{const response=await fetch(codeEndpoint(session),{method:'DELETE',keepalive:true,signal:AbortSignal.timeout(15000)});if(!response.ok)codeReleaseUncertain=true;}catch{codeReleaseUncertain=true;}
   if(current()){codeOpen.value=false;codeBase.value='';await resizeCode(false).catch(()=>{});}
   throw e;
  }
 });
 codeQueue=operation;codePromise=operation;
 try{await operation;}finally{if(generation===codeGeneration){codePromise=null;codeOpening.value=false;}}
}
async function releaseCode(){
 ++codeGeneration;codeBase.value='';codeOpening.value=false;
 const operation=codeQueue.catch(()=>{}).then(async()=>{
  const session=codeSession;codeSession=undefined;
  await resizeCode(false).catch(()=>{});
  if(session){const response=await fetch(codeEndpoint(session),{method:'DELETE',keepalive:true,signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Codeの終了を確認できません。');}
 });
 // 終了の結果不明時は次の作成を許可しない。新規openにも同じエラーを渡す。
 codeQueue=operation;try{await operation;}catch{codeReleaseUncertain=true;autopilotMessage.show('Codeを閉じた結果を確認できません。Naviを開き直してください。');}
}
function toggleCode(){
 // 表示だけを切り替える。実行・会話・下書きはNaviを閉じるまで保持する。
 codeOpen.value=!codeOpen.value;
 if(codeOpen.value)void ensureCode().catch(e=>{autopilotMessage.show(e.message);});
 else void resizeCode(false).catch(e=>{autopilotMessage.show(e.message);});
}
function stopAutopilot(reason='自動航行をオフにしました。実行中のCodeには停止を要求しました。'){
 if(!autopilot.value)return;
 autopilot.value=false;autopilotMessage.show(reason);autopilotController?.abort();
}
function shown(){
 const element=panel.value,doc=element?.ownerDocument;
 return visible.value&&!!element&&doc?.visibilityState!=='hidden'&&element.style?.visibility!=='hidden';
}
async function evaluateForAutopilot(signal){
 if(!matchesResult.value||!availability.value.available||busy.value)throw Error('現在のナビを再評価できないため停止しました。');
 const generation=++version,run=beginRun('evaluate');autopilotRequests.add(run.clientRequestId);if(autopilotRequests.size>64)autopilotRequests.delete(autopilotRequests.values().next().value);clearTimeout(timer);submitting.value=true;error.value='';
 try{
  const started=await api('POST',{goal:result.value.goal,evaluationBasis:evaluationBasis.value,action:'evaluate',clientRequestId:run.clientRequestId},signal);
  if(signal.aborted||generation!==version)throw Error('自動航行を停止しました。');
  if(!started.job?.id)throw Error('再評価の受付を確認できません。');
  job.value=started.job;
  const deadline=Date.now()+330000;
  while(true){
   await navigationWait(1500,signal);
   if(generation!==version)throw Error('対象が変わったため停止しました。');
   const data=await api('GET',undefined,signal);
   if(signal.aborted||generation!==version)throw Error('自動航行を停止しました。');
   if(data.job?.id!==started.job.id)throw Error('再評価の依頼が変わったため停止しました。');
   job.value=data.job;
   if(data.job.status==='failed')throw Error(data.job.message||'再評価に失敗しました。');
   if(data.job.status==='complete'){
    const updated=verifiedResult(data.result);
    if(updated?.requestId!==started.job.id)throw Error('今回の再評価結果を確認できません。');
    result.value=updated;return updated;
   }
   if(data.job.status!=='running'||Date.now()>deadline)throw Error('再評価の完了を確認できないため停止しました。');
  }
 }catch(e){if(generation===version)reconciling.value=true;throw e;}
 finally{if(generation===version){submitting.value=false;if(!disposed&&visible.value)void refresh();}}
}
async function toggleAutopilot(){
 if(autopilot.value){stopAutopilot();return;}
 if(!canAutopilot.value||autopilotController)return;
 const controller=new AbortController();autopilotController=controller;autopilotFailed=false;autopilot.value=true;codeOpen.value=true;
 const projectPath=props.project?.path,startedAt=props.startedAt,initial=result.value;
 const current=()=>autopilot.value&&!disposed&&shown()&&props.project?.path===projectPath&&props.startedAt===startedAt&&matchesResult.value&&result.value?.navigationId===initial.navigationId&&goal.value.trim()===initial.goal.trim();
 const doc=panel.value?.ownerDocument,owner=doc?.defaultView;
 const hidden=()=>{if(!shown())stopAutopilot('Naviが非表示になったため停止しました。再開にはオンにしてください。');};
 const leaving=()=>{stopAutopilot('Naviを離れたため停止しました。');syncCruiseTitle();if(codeSession)void fetch(codeEndpoint(codeSession),{method:'DELETE',keepalive:true}).catch(()=>{});};
 doc?.addEventListener?.('visibilitychange',hidden);owner?.addEventListener?.('pagehide',leaving);
 autopilotMessage.show('専用Codeパネルを準備しています…');autopilotPhase.value='opening';
 try{
  await ensureCode();
  const deadline=Date.now()+30000;
  while(true){
   const readiness=codePanel.value?.navigationReadiness?.(projectPath);
   if(readiness?.ready)break;
   if(!current()||controller.signal.aborted)throw Error('自動航行を停止しました。');
   if(readiness?.fatal||Date.now()>deadline)throw Error(readiness?.reason||'Codeが実行可能になりませんでした。接続・モデル・信頼状態を確認してください。');
   autopilotMessage.show(readiness?.reason||'専用Codeパネルの状態通知を待っています…');
   await navigationWait(200,controller.signal);
  }
  const message=await runNavigationAutopilot({initial,signal:controller.signal,isCurrent:current,
   runCode:(text,signal)=>codePanel.value.runNavigationPrompt({text,projectPath,signal}),evaluate:evaluateForAutopilot,
   report:({phase,text})=>{autopilotPhase.value=phase;autopilotMessage.show(text);},
   evaluated:({progress})=>notifySound(evaluationSound(progress))});
  // 自動航行の通知音: 再評価ごとに 100%=完了・100%未満=注意。100%で終わるときは、その評価の完了音で済ませて重ねない。止まったときは 注意。
  if(autopilot.value)autopilotMessage.show(message);
 }catch(e){if(!disposed)notifySound('注意');if(!controller.signal.aborted)autopilotFailed=true;if(autopilot.value)autopilotMessage.show(e.message||'自動航行を停止しました。');}
 finally{doc?.removeEventListener?.('visibilitychange',hidden);owner?.removeEventListener?.('pagehide',leaving);autopilot.value=false;autopilotController=null;autopilotPhase.value='';}
}
watch(()=>props.project?.path,()=>{hiddenFailureId.value=job.value?.id??null;failureDialog.value=null;stopAutopilot('プロジェクトが変わったため停止しました。');void releaseCode();codeOpen.value=false;});
onMounted(()=>{visibilityTimer=setInterval(()=>{if(autopilot.value&&!shown())stopAutopilot('Naviが非表示になったため停止しました。再開にはオンにしてください。');},250);});
onBeforeUnmount(()=>{stopAutopilot('Naviを閉じたため停止しました。');autopilotMessage.dispose();clearInterval(visibilityTimer);void releaseCode();});

watch(()=>props.startedAt,()=>{stopAutopilot('利用セッションが変わったため停止しました。');void releaseCode();codeOpen.value=false;version++;request?.abort();close();windowPanel?.close();windowPanel=null;draftInitialized=false;draftEdited=false;pendingGoal=null;failureDialog.value=null;notifiedFailureId=null;goal.value=DEFAULT_NAVIGATION_GOAL;result.value=null;job.value=null;error.value='';submitting.value=false;stopping.value=false;activeRun.value=null;pendingCancel.value=null;reconciling.value=false;modelOpen.value=false;selection.value={provider:'aidiy_hermes',model:'same'};});
onBeforeUnmount(()=>{void fetch('/api/navigation?instance='+encodeURIComponent(props.instance),{method:'DELETE'}).catch(()=>{});disposed=true;version++;request?.abort();clearTimeout(timer);windowPanel?.close();});

</script>
<template>
 <section ref="panel" v-show="visible" class="navigation-panel ai-component" :class="{detached,standalone,'has-code':codeOpen,'panel-collapsed':standalone&&panelHidden}" :style="{visibility:openingWindow?'hidden':undefined}" aria-label="Navi" @click.capture="autopilotMessage.dismiss" @keydown.capture="autopilotMessage.dismiss" @wheel.capture.passive="autopilotMessage.dismiss" @touchmove.capture.passive="autopilotMessage.dismiss">
  <DraftHandoffDialog v-if="draftRequest" :request="draftRequest" :load-targets="draftActions.loadTargets" :insert-draft="draftActions.insertDraft" :launch-target="standalone?undefined:draftActions.launchTarget" :empty-hint="standalone?'同じプロジェクトで aidiy_code または aidiy_live を起動してください。':undefined" @close="draftRequest=null" />
  <StatusBar :hide-connection-bar="panelHidden" v-if="standalone" :title="title" :desktop="native" :connected="toolsState.connected" :mode="toolsState.mode" clock-pulse><template #leading><PanelToggle :collapsed="panelCollapsed" :tone="naviFold.tone.value || undefined" :desktop="native" @toggle="panelCollapsed=!panelCollapsed" @hidden="panelHidden=$event" /></template><template #connection-tools><button type="button" class="navigation-code-toggle" :disabled="panelCollapsed" role="switch" :aria-label="codeToggleLabel" :aria-checked="codeOpen" @click="toggleCode">{{codeToggleLabel}}</button></template></StatusBar>
  <header class="navigation-local-header" v-else-if="!detached||!native"><span class="navigation-emblem" aria-hidden="true">◇</span><strong>{{title}}</strong><span class="navigation-header-space"></span><button type="button" class="navigation-code-toggle" role="switch" :aria-label="codeToggleLabel" :aria-checked="codeOpen" @click="toggleCode">{{codeToggleLabel}}</button><button v-if="!detached" aria-label="Naviを別窓にピン留め" title="別窓にピン留め" @click="pin">📌</button><button aria-label="Naviを閉じる" @click="close">×</button></header>
  <div class="component-toolbar navigation-project"><span :title="project?.path">プロジェクト: {{project?.name || project?.path}}</span><nav><small>評価は読取専用</small><button :disabled="busy||autopilot" @click="selectHistory()">＋ 新規</button><button :disabled="busy||autopilot" :aria-expanded="history" @click="toggleHistory">{{history?'戻る':'一覧'}}</button></nav></div>
   <form class="navigation-goal-form" @submit.prevent="navigate()">
    <label :for="instance+'-goal'">目標<small v-if="result?.inferred&&matchesResult">（AIの推測・編集できます）</small></label>
    <fieldset class="navigation-evaluation-basis" :disabled="busy||autopilot"><legend>評価基準</legend><label v-for="option in [{value:'auto',label:'自動'},{value:'source',label:'実装ソース'},{value:'documents',label:'関連文書'}]" :key="option.value"><input type="radio" :name="instance+'-evaluation-basis'" :value="option.value" v-model="evaluationBasis" @change="editGoal" />{{option.label}}</label></fieldset>
    <textarea :id="instance+'-goal'" v-model="goal" :readonly="autopilot" maxlength="4000" rows="4" @input="editGoal" placeholder="目標を入力してください"></textarea>
    <div class="navigation-form-foot"><div class="navigation-input-meta"><small class="navigation-input-hint">ナビ・再評価は読取専用です。自動航行オンではCodeがファイルを変更します。</small><p v-if="result&&!matchesResult" class="navigation-draft-note" role="status">目標または評価基準が保存済みの内容と異なります。再評価では最終実行時の目標を、選択中の評価基準で評価します。</p><div class="navigation-model-line composer-meta"><button type="button" :disabled="busy||autopilot" :aria-expanded="modelOpen" @click="chooseModel"><span class="model-caption">モデル</span> ▾</button><span class="model-label" :title="selection.provider+' / '+selection.model">{{selection.provider}} / {{modelWithEffort(selection.provider,selection.model)}}</span></div></div><div class="navigation-run-actions"><button type="button" class="navigation-sound-toggle" role="switch" :aria-checked="soundOn" :aria-label="soundOn?'通知音をオフにする':'通知音をオンにする'" :title="soundOn?'通知音: オン（クリックでオフ）':'通知音: オフ（クリックでオン）'" @click="soundOn=!soundOn"><span class="navigation-sound-label">通知音</span><span class="navigation-sound-switch"><span class="navigation-sound-track" aria-hidden="true"><span class="navigation-sound-knob"></span></span><span class="navigation-sound-state">{{soundOn?'オン':'オフ'}}</span></span></button><button v-if="routing&&canStop&&!evaluating" type="button" class="navigation-stop navigation-run" :disabled="stopping" :aria-label="operationLabel+'の処理を中止'" :title="stopping?'中止を確認しています':'クリックで処理を中止し、自動航行もオフにします'" data-aidiy-no-window-move @click="cancelNavigation"><img :src="stopIcon" alt="" /><span class="navigation-stop-label">{{stopping?'中止中':operationLabel}}</span></button><NavigationRunButton v-else class="navigation-start navigation-run" title="クリックでナビ。右クリック、またはShift+F10で待機画面を選択" :aria-expanded="sceneAction==='navigate'" @run="navigate()" @choose="chooseScene('navigate',$event)" :class="{'is-routing':routing&&!evaluating,'is-next-action':nextNavigationAction==='navigate'}" :disabled="busy||autopilot||!availability.available"><img :src="sendIcon" alt="" /><span class="navigation-button-label">{{routing&&!evaluating?'調査中…':'ナビ'}}</span></NavigationRunButton><button v-if="routing&&canStop&&evaluating" type="button" class="navigation-stop navigation-run" :disabled="stopping" :aria-label="operationLabel+'の処理を中止'" :title="stopping?'中止を確認しています':'クリックで処理を中止し、自動航行もオフにします'" data-aidiy-no-window-move @click="cancelNavigation"><img :src="stopIcon" alt="" /><span class="navigation-stop-label">{{stopping?'中止中':operationLabel}}</span></button><NavigationRunButton v-else class="navigation-evaluate navigation-run" :aria-expanded="sceneAction==='evaluate'" @choose="chooseScene('evaluate',$event)" :class="{'is-next-action':nextNavigationAction==='evaluate'}" :disabled="!canEvaluate||autopilot" title="目標を最終実行時に戻し、保存済み明細の達成率を再評価。右クリック、またはShift+F10で待機画面を選択" @run="navigate('evaluate')">再評価</NavigationRunButton></div></div>
   </form>
  <div v-if="history" class="navigation-history" role="list"><p v-if="!historyItems.length">このフォルダにナビ履歴はありません</p><button v-for="item in historyItems" :key="item.id" :disabled="busy||autopilot" @click="selectHistory(item.id)"><time>{{new Date(item.updatedAt).toLocaleString()}}</time><span>{{item.goal}}</span></button></div>
  <div v-show="!history" class="navigation-display" :class="{running:submitting||job?.status==='running'}"><div class="navigation-content">
   <p v-if="!availability.available" role="status" class="navigation-unavailable">{{availability.reason}}</p>
   <p v-if="error" role="alert" class="navigation-error">{{error}}</p>
   <p v-if="job?.status==='failed'&&!routing" role="status" aria-live="polite" class="navigation-error">{{job.message}}</p>
   <details v-if="failedResponses.length&&!routing" :key="job.id" class="navigation-failed-responses">
    <summary>失敗時の回答（{{failedResponses.length}}件）</summary>
    <section v-for="response in failedResponses" :key="response.attempt">
     <h3>{{response.attempt===1?'初回の回答':'再試行の回答'}}</h3>
     <p>{{response.reason}}</p><small v-if="response.truncated">長いため一部を省略しています。</small>
     <textarea readonly :value="response.text" rows="5" spellcheck="false" :aria-label="response.attempt===1?'初回の回答':'再試行の回答'" />
    </section>
   </details>
   <NaviView v-if="routing" class="navigation-cruise-stage" :scene="待機画面名" :status="operationLabel"
     :fallback="待機画面非対応" :can-stop="canStop" :stopping="stopping" @stop="cancelNavigation">
     <component v-if="!待機画面非対応" :is="ナビ待機画面一覧[待機画面名]" :key="待機画面名" v-bind="待機画面名==='ナビ依頼文3D'?{text:recommendedPrompt||goal}:{}" @unsupported="待機画面非対応=true" />
     <TerminalWelcome v-if="待機画面非対応" kind="navi" :routing="true" />
   </NaviView>
   <template v-else-if="result">
    <h2 class="navigation-task-heading">タスク<time v-if="checkedAt" class="navigation-checked-at" :datetime="checkedAt.iso" title="AI評価結果の確定日時（表示端末の時刻）"> ({{checkedAt.text}})</time><small v-else class="navigation-checked-at"> (確認日時不明)</small></h2>
    <p v-if="!result.items.length">対象の作業項目はありません。</p>
    <ol class="navigation-items" :key="result.navigationId||result.requestId"><li v-for="item in result.items" :key="item.id"><details class="navigation-disclosure">
     <summary>
     <span class="navigation-progress" :style="progressStyle(item.progress)" role="progressbar" :aria-label="item.name" :aria-valuenow="item.progress" :aria-valuetext="item.progress+'%（AIの推定）'" aria-valuemin="0" aria-valuemax="100"><span class="navigation-fill" aria-hidden="true"></span><span class="navigation-disclosure-arrow" aria-hidden="true"></span><span class="navigation-name">{{item.name}}</span><strong>{{item.progress}}<small>%</small></strong></span>
     </summary><div class="navigation-reasons"><p>{{item.reason}}</p><div class="navigation-effort"><strong>工数比率 {{item.weight}}%</strong><span>{{item.weightReason}}</span></div>
     </div></details></li></ol>
    <small class="navigation-estimate-note">達成度はAIの推定です。根拠と実際の状態を確認してください。</small>

   </template>
   <TerminalWelcome v-else-if="!busy" kind="navi" icon="/development/AiDiy.png" :started="draftEdited" />
  </div>
  </div>
    <section v-if="result&&!history" v-show="!routing||codeDriving" class="navigation-overall" :class="{driving:codeDriving}" aria-label="総合評価の詳細"><details :key="result.navigationId||result.requestId" class="navigation-disclosure">
     <summary>
     <span class="navigation-progress" :style="progressStyle(overall.progress)" role="progressbar" aria-label="総合評価" :aria-valuenow="overall.progress" :aria-valuetext="overall.progress+'%（AIの工数比率による加重評価）'" aria-valuemin="0" aria-valuemax="100"><span class="navigation-fill" aria-hidden="true"></span><span class="navigation-disclosure-arrow" aria-hidden="true"></span><span class="navigation-name">総合評価</span><strong>{{overall.progress}}<small>%</small></strong></span>
     </summary><div class="navigation-reasons"><small>AIが見積もった工数比率による総合評価。実測値ではありません。</small><p class="navigation-overall-reason">{{overall.reason}}</p></div></details><p v-if="codeDriving" class="navigation-overall-cruise-status" role="status">自動航行中</p>
    </section>
    <section v-if="autopilot||(result&&!history)" v-show="!routing||autopilot" class="navigation-next" aria-label="プロンプト(案)"><div class="navigation-prompt-actions"><h2>プロンプト(案)</h2><template v-if="hubContext"><select v-model="hubTarget" aria-label="HUBの実行先" :disabled="hubSubmitting||hubPending"><option value="自動">実行先：自動</option><option v-if="hubTargetMissing" :value="hubTarget" disabled>指定した実行先は参加していません</option><option v-for="m in hubPeers" :key="m.id" :value="m.id">{{m.名称}}</option></select><button :disabled="!canHubExecute" :title="hubTargetMissing?'実行先を選び直してください。':'診断結果をHUBの仲間へ渡して実行します'" @click="executeWithHub">{{hubSubmitting?'受付中…':hubSubmitted===result?.requestId?'依頼済み':'Code実行'}}</button></template><button v-if="nextItem" class="navigation-handoff" :disabled="!canHandoff" :title="handoffTitle" @click="handoff">Codeへ</button><button v-if="nextItem" :disabled="copying" @click="copy">{{copied?'コピーしました':'コピー'}}</button><button type="button" class="navigation-autopilot-toggle" role="switch" title="Navi Cruise" aria-label="自動航行（Navi Cruise）" :aria-checked="autopilot" :disabled="!autopilot&&(!canAutopilot||!!autopilotController)" @click="toggleAutopilot"><span>自動航行</span> <span class="motion-switch" aria-hidden="true"></span><span class="navigation-autopilot-state" aria-hidden="true">{{autopilot?'オン':'オフ'}}</span></button></div><p v-if="handoffError" class="navigation-copy-error" role="alert">{{handoffError}}</p><p v-if="copyError" class="navigation-copy-error" role="alert">{{copyError}}</p><p class="navigation-prompt"><span v-if="nextItem">{{recommendedPrompt}}</span><span v-else>{{result?.items.length?'全項目が100%です。おすすめの追加作業はありません。':'作業項目がないため、おすすめプロンプトはありません。'}}</span></p></section>

  <p v-if="autopilotStatus" class="navigation-autopilot-status" role="status" aria-live="polite">{{autopilotStatus}}</p>
  <aside v-show="codeOpen" class="navigation-code" :class="{driving:codeDriving}" aria-label="Navi専用Code"><p v-if="codeOpening">Codeを準備しています…</p><CodePanel v-if="codeBase" ref="codePanel" :key="codeBase" :base="codeBase" icon="/development/AiDiy.png" :hub-navigation="hubContext" embedded hide-status-bar project-notice="Navi制御下です。自動航行オンならここで実行し、完了後に再評価します。評価が3回改善しない場合は停止します。"><template v-if="hubContext" #project-hub="{ onHubState, linkLocked }"><div class="navigation-hub"><ProjectHub ref="hubPanel" :project="project" :navigation="hubContext" :link-locked="linkLocked" :prompt="recommendedPrompt" @state="hubState=$event; onHubState($event)" /><span>HUB · {{hubState.状態}}</span></div></template></CodePanel></aside>
  <NavigationSceneMenu v-if="sceneAction" :request="sceneRequest" :action="sceneAction" @select="runWithScene" @close="sceneAction=''" />
  <ModalDialog v-if="failureDialog!==null" label="ナビの実行に失敗しました" @close="failureDialog=null">
   <h3>ナビの実行に失敗しました</h3>
   <p v-if="failedResponses.length">画面の「失敗時の回答」を開くと、回答と検証理由を確認・コピーできます。</p>
   <p v-else>接続やモデルの設定を確認してください。</p>
   <p v-if="failureDialog" class="navigation-error">{{failureDialog}}</p>
   <button type="button" @click="failureDialog=null">閉じる</button>
  </ModalDialog>
  <ModalDialog v-if="modelOpen" label="モデル選択" :locked="savingModel" @close="modelOpen=false">
   <h3>コードAIとモデル</h3><p>Naviは読取専用で調査します。この窓の選択だけを保存します。</p>
   <form class="navigation-model-picker" @submit.prevent="saveModel">
    <label>コードAI<select v-model="chosenProvider" :disabled="busy||providerBusy||!providerItems.length" @change="changeProvider"><option v-for="provider in providerItems" :key="provider" :value="provider">{{provider}}</option></select></label>
    <p v-if="providerBusy">候補を読み込んでいます…</p><p v-else-if="providerNotice" role="status">{{providerNotice}}</p>
    <label>モデル<select class="navigation-model-choice" v-model="modelChoice" :disabled="busy||autopilot"><option value="same">same（前回のモデル）</option><option value="auto">auto（自動選択）</option><option v-for="item in modelItems.filter(item=>!['same','auto'].includes(item.id))" :key="item.id" :value="item.id">{{item.label}}</option><option value="__custom__">一覧にないモデル ID を入力…</option></select></label>
    <input v-if="modelChoice==='__custom__'" v-model="chosenModel" maxlength="300" autocomplete="off" spellcheck="false" aria-label="モデル名" :disabled="busy||autopilot" />
    <label class="effort-selection-row" :style="{ visibility: effortChoices.length ? undefined : 'hidden' }">エフォート<select v-model="chosenEffort" :disabled="!effortChoices.length || busy || autopilot" aria-label="エフォート"><option v-for="level in effortChoices" :key="level" :value="level">{{level}}</option></select></label>
    <p v-if="catalogBusy">読み込み中…</p><p v-if="catalogNotice" role="status">{{catalogNotice}}</p><p v-if="error" role="alert" class="error">{{error}}</p>
    <div><button type="submit" :disabled="busy||providerBusy||!providerItems.includes(chosenProvider)||(modelChoice==='__custom__'&&!chosenModel.trim())">選択する</button><button type="button" :disabled="busy||autopilot" @click="modelOpen=false">閉じる</button></div>
   </form>
  </ModalDialog>
 </section>
</template>
<style>
.navigation-panel.panel-collapsed > :not(.panel-brand){display:none!important}
.navigation-panel.panel-collapsed{min-height:0!important;grid-template-rows:31px!important}
.navigation-window-collapsed > :not(.panel-window-title),.navigation-window-collapsed .connection-bar{display:none!important}

.navigation-display{position:relative;display:flex;flex:1;min-height:0;--stream:#00ffff}.navigation-history{flex:1;overflow:auto;padding:12px}.navigation-history>button{display:flex;width:100%;gap:16px;padding:12px;text-align:left}.navigation-history time{flex:none;color:#98a6b8}.navigation-project nav{display:flex;align-items:center;gap:8px;margin-left:auto;}
.navigation-panel.standalone{position:relative;inset:auto;width:100%;height:100%;max-height:none;max-width:none;border:0;border-radius:0;}
.navigation-model-line{display:flex;align-items:center;gap:8px;font-size:11px}.navigation-model-line>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.navigation-model-picker{display:grid;gap:8px;max-height:50vh;overflow:auto}.navigation-model-picker label{display:grid;gap:4px}.navigation-model-picker select,.navigation-model-picker input{width:100%;box-sizing:border-box;font:inherit;background:#142235;color:#edf5ff;border:1px solid #47637b;padding:6px}.navigation-model-picker>div{display:flex;gap:8px}
.navigation-panel{position:fixed;left:16px;top:var(--workspace-top,78px);bottom:auto;width:min(480px,calc(100vw - 32px));height:min(900px,calc(100vh - var(--workspace-top,78px) - 16px));box-sizing:border-box;z-index:42;display:flex;flex-direction:column;background:#0b1220;color:#e5edf8;border:1px solid #395069;border-radius:10px;box-shadow:0 12px 40px #0008;overflow:hidden;font-size:13px}
.navigation-panel .navigation-local-header{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #29394f}.navigation-emblem{color:#7de2cf}.navigation-header-space{flex:1}.navigation-content{padding:14px;overflow:auto;min-height:0;flex:1}.navigation-goal-form label{display:block;font-weight:600;margin-bottom:8px}.navigation-goal-form textarea{width:100%;resize:vertical;min-height:48px;max-height:120px}.navigation-form-foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end;margin-top:3px}.navigation-input-meta{display:flex;flex-direction:column;gap:6px;min-width:0}.navigation-input-hint{display:block;margin:0;color:#afc2d8;font-size:10px;overflow-wrap:anywhere}.navigation-form-foot .navigation-model-line{min-width:0;flex-wrap:wrap}.navigation-run-actions{display:flex;gap:6px}.navigation-goal-form .navigation-run{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;width:40.6px;height:40.6px;padding:2px;border:1px solid #808080;border-radius:0;background:#808080;color:#fff;font:inherit;font-size:10px;line-height:1.25}.navigation-start{position:relative}.navigation-run img{position:absolute;inset:2px;width:35px;height:35px;object-fit:contain;filter:brightness(0) invert(1)}.navigation-button-label{position:relative;z-index:1;margin-top:14px;padding:1px 2px;font-weight:700;background:#808080;color:#fff}.navigation-goal-form .navigation-run:disabled{opacity:1;cursor:not-allowed}.navigation-content button:focus-visible,.navigation-panel .navigation-local-header button:focus-visible{outline:2px solid #8de8e0;outline-offset:2px}.navigation-content button:disabled{opacity:.55;cursor:default}.navigation-error{color:#ffb7ad}.navigation-result-heading{margin:22px 0 14px}.navigation-content h2{font-size:16px;line-height:1.5;margin:4px 0 8px}.navigation-result-heading small{color:#b3c5d8}.navigation-items{padding:0;list-style:none;margin:0}.navigation-items li{margin-bottom:4px;border:1px solid #32465d;border-radius:0;overflow:hidden}.navigation-items .navigation-progress{border-width:0 0 0 3px;border-radius:0}.navigation-items .navigation-reasons>p{padding:0 9px;font-size:12px}.navigation-progress{position:relative;isolation:isolate;display:flex;align-items:center;gap:8px;overflow:hidden;border:1px solid #32465d;border-radius:0;background:#142235;padding:6px 10px}.navigation-fill{position:absolute;z-index:-1;inset:0 auto 0 0;width:var(--progress-width);background:var(--progress-fill)}.navigation-name{flex:1;overflow-wrap:anywhere}.navigation-progress strong{white-space:nowrap;color:var(--progress-accent)}.navigation-progress{border-left:3px solid var(--progress-accent);color:#f5f7fb;line-height:1.5}.navigation-name{min-width:0}.navigation-progress strong small{font-size:10px;margin-left:2px}.navigation-items .navigation-reasons>p{color:#b8cadc;line-height:1.6;margin:4px 3px;white-space:pre-wrap;overflow-wrap:anywhere}.navigation-next{margin-top:22px;padding:14px;border:1px solid #3e6b7b;border-radius:10px;background:linear-gradient(135deg,#122d3b,#172238)}.navigation-next>.navigation-prompt-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.navigation-prompt-actions h2{margin:0}.navigation-prompt-actions button:last-child{margin-left:auto}.navigation-copy-error{color:#ffb7ad;margin:6px 0;font-size:12px}.navigation-prompt{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8;user-select:text}.navigation-empty{text-align:center;padding:26px 8px;color:#b5c6db;line-height:1.7}.navigation-empty>span{font-size:36px;color:#7de2cf}
.navigation-window{height:100vh;display:flex;flex-direction:column}.navigation-window .navigation-panel{position:relative;inset:auto;width:100%;height:100%;min-height:0;flex:1;box-sizing:border-box;border-radius:0}.navigation-window.native-panel-window .navigation-panel{height:calc(100vh - 34px)}
.navigation-failed-responses{margin:8px 0;padding:8px;border:1px solid var(--terminal-border,#36465a);min-width:0;}
.navigation-failed-responses summary{cursor:pointer;}
.navigation-failed-responses section{margin-top:8px;}
.navigation-failed-responses h3,.navigation-failed-responses p{margin:4px 0;}
.navigation-failed-responses textarea{width:100%;box-sizing:border-box;resize:vertical;user-select:text;}
</style>

<style>
.navigation-display{position:relative;display:flex;flex:1;min-height:0;--stream:#00ffff}.navigation-history{flex:1;overflow:auto;padding:12px}.navigation-history>button{display:flex;width:100%;gap:16px;padding:12px;text-align:left}.navigation-history time{flex:none;color:#98a6b8}.navigation-project nav{display:flex;align-items:center;gap:8px;margin-left:auto;}
.navigation-panel.standalone{position:relative;inset:auto;width:100%;height:100%;max-height:none;max-width:none;border:0;border-radius:0;}
.navigation-project{flex:none;justify-content:space-between}.navigation-project>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.navigation-project small{flex:none;color:#a9b8cc}.navigation-panel .model-dialog{max-width:min(440px,calc(100vw - 40px));box-sizing:border-box}.navigation-model-picker{max-height:none}.navigation-model-line .model-label{min-width:0}
</style>

<style>
.navigation-goal-form{flex:none;padding:10px 12px 3px;border-bottom:1px solid var(--aidiy-titlebar-background);background:#0b1220}.navigation-goal-form label{margin-bottom:5px}.navigation-goal-form button:disabled{opacity:.55;cursor:default}.navigation-goal-form button:focus-visible{outline:2px solid #8de8e0;outline-offset:2px}.navigation-draft-note{font-size:11px;color:#f5cf85;margin:0;overflow-wrap:anywhere}.navigation-form-foot button{flex:none}.navigation-estimate-note{display:block;margin-top:8px;color:#b3c5d8}.navigation-content{padding:10px 12px}.navigation-content .navigation-task-heading{margin:0 0 5px;font-size:inherit;font-weight:600;line-height:inherit}
.navigation-goal-form .navigation-run.is-next-action:not(:disabled),.navigation-goal-form .navigation-run.is-next-action:not(:disabled) .navigation-button-label{background:#667eea;color:#fff;border-color:#667eea}
.navigation-goal-form .navigation-run.is-next-action:not(:disabled):hover,.navigation-goal-form .navigation-run.is-next-action:not(:disabled):hover .navigation-button-label{background:#5a6fd8;border-color:#5a6fd8}
.navigation-goal-form .navigation-stop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;padding:0;background:#e04458;color:#fff;border-color:#e04458;font-family:var(--vscode-editor-font-family,Consolas,"SFMono-Regular",monospace);cursor:pointer}.navigation-stop .navigation-stop-label{font-size:7px;font-weight:bold;line-height:8px;white-space:nowrap}.navigation-stop img{position:static;inset:auto;flex:none;width:30px;height:30px;object-fit:contain;filter:brightness(0) invert(1);pointer-events:none}.navigation-goal-form .navigation-stop:hover{background:#c83246;border-color:#c83246}.navigation-goal-form .navigation-stop:disabled{opacity:.4;cursor:wait}.navigation-goal-form .navigation-stop:focus-visible{outline:2px solid var(--vscode-focusBorder,#889aff);outline-offset:2px}
.navigation-goal-form .navigation-run.is-routing{background:#667eea;color:#fff}.navigation-run.is-routing img{display:none}.navigation-run.is-routing .navigation-button-label{margin-top:0;background:#667eea;color:#fff;font-size:9px;letter-spacing:-.5px;padding:0 1px;white-space:nowrap}
</style>

<style>
.navigation-content > .terminal-welcome{box-sizing:border-box;padding:24px 0;min-height:100%}
</style>

<style>
.navigation-panel,.navigation-goal-form,.navigation-next{background:#000}
.navigation-goal-form textarea,.navigation-model-picker input,.navigation-model-picker select{background:#000}
.navigation-window{border:1px solid var(--aidiy-titlebar-background);box-sizing:border-box}
.navigation-window .navigation-panel{border:0}
/* Viewer別窓と同様、接続表示と操作列の幅を先に確保し、長いタイトルは中央で省略する。 */
/* タイトルは左右の内容幅によらず中央。狭いときだけ中央の文字を省略する。 */.navigation-panel>.panel-brand,.navigation-window .panel-window-title .panel-brand{grid-template-columns:minmax(auto,1fr) minmax(0,auto) minmax(auto,1fr)}
.navigation-panel .panel-brand strong,.navigation-window .panel-brand strong{font-size:14px;min-width:0;overflow:hidden;text-overflow:ellipsis}
</style>

<style>
.navigation-panel .model-caption{padding:0 4px;font-size:11px;font-weight:400;line-height:calc(1.65em - 2px);background:#fff;color:#000}
.navigation-panel .composer-meta button{flex:none;padding:2px 6px;border-color:var(--border,#343943);font-size:10px;line-height:1.4}
</style>

<style>
.navigation-panel>.navigation-overall{flex:none;display:flex;flex-direction:column;min-height:0;max-height:25%;box-sizing:border-box;margin:0;padding:5px 12px;border-top:1px solid var(--aidiy-titlebar-background);background:#000}.navigation-content,.navigation-overall>.navigation-disclosure{scrollbar-gutter:stable}.navigation-overall>.navigation-disclosure{min-height:0;overflow:auto}.navigation-overall .navigation-reasons>small{display:block;margin-top:4px;color:#b3c5d8;font-size:10px}
.navigation-panel>.navigation-next{flex:none;display:flex;flex-direction:column;min-height:0;max-height:30%;box-sizing:border-box;margin:0;padding:5px 12px;border:0;border-top:1px solid #3e6b7b;border-radius:0}
.navigation-panel>.navigation-next>div,.navigation-panel>.navigation-next>small{flex:none}
.navigation-panel>.navigation-next h2{font-size:13px;margin:0}
.navigation-panel .navigation-prompt-actions button{padding:2px 6px;font-size:10px;line-height:1.4}
.navigation-panel>.navigation-next .navigation-prompt{height:calc(6em + 22px);min-height:0;overflow:auto;overflow-wrap:anywhere;margin:4px 0}
.navigation-goal-form textarea,.navigation-panel>.navigation-next .navigation-prompt{box-sizing:border-box;background:#000;color:#edf5ff;border:1px solid #454545;border-radius:0;padding:10px;font:inherit;line-height:1.5}
.navigation-panel>.navigation-next>small{font-size:10px}
</style>

<style>
.navigation-fill{background:linear-gradient(to right,#606060 0%,#606060 40%,var(--progress-fill) 100%)}
.navigation-overall-reason{margin:6px 0 0;color:#c5d7e6;font-size:12px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}
.navigation-effort{display:grid;gap:3px;margin:4px 10px 6px;font-size:11px;line-height:1.5;color:#b8cadc;white-space:pre-wrap;overflow-wrap:anywhere}.navigation-effort strong{color:#d4e8f8}
</style>


<style>
.navigation-disclosure>summary{display:block;list-style:none;cursor:pointer}.navigation-disclosure>summary::-webkit-details-marker{display:none}.navigation-disclosure>summary:focus-visible{outline:2px solid #8de8e0;outline-offset:-2px}.navigation-disclosure-arrow{flex:none;width:1em;font-size:11px}.navigation-disclosure-arrow::before{content:'▶'}.navigation-disclosure[open]>summary .navigation-disclosure-arrow::before{content:'▽'}
.navigation-overall>.navigation-disclosure>summary{position:sticky;top:0;z-index:1;background:#000}
</style>

<style>
.navigation-panel.has-code{width:min(1000px,calc(100vw - 32px));display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr) auto auto auto}
.navigation-panel.has-code>*{grid-column:1;min-width:0}.has-code>.navigation-local-header,.has-code>.panel-brand{grid-column:1/-1;grid-row:1}.has-code>.connection-bar{grid-column:1/-1;grid-row:1;align-self:end}.has-code>.navigation-project{grid-row:2}.has-code>.navigation-goal-form{grid-row:3}.has-code>.navigation-display,.has-code>.navigation-history{grid-row:4}.has-code>.navigation-overall{grid-row:5;max-height:150px}.has-code>.navigation-next{grid-row:6;max-height:180px}.has-code>.navigation-autopilot-status{grid-row:7}
.navigation-panel.standalone.has-code,.navigation-window .navigation-panel.has-code{width:100%}
.navigation-code{grid-column:2!important;grid-row:2/8;width:auto;box-sizing:border-box;border-left:1px solid var(--aidiy-titlebar-background,#395069);display:flex;flex-direction:column;min-width:0;background:#000;overflow:hidden}
.navigation-code .code-project-notice{flex:none;margin:0;padding:5px 8px;line-height:1.5;color:#b3c5d8;font-size:10px}.navigation-code>.code-component{flex:1;min-height:0;min-width:0}
.navigation-autopilot-status{flex:none;margin:0;padding:6px 12px;color:#b9e8df;font-size:11px;overflow-wrap:anywhere}
.navigation-autopilot-toggle{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;border-radius:0;background:#fff;color:#000}.navigation-autopilot-toggle:not(:disabled):hover{background:#e8edf2}
.navigation-autopilot-toggle .motion-switch{flex:none;border-radius:0}.navigation-autopilot-toggle .motion-switch:after{border-radius:50%}
.navigation-autopilot-state{min-width:2em;text-align:center}
.navigation-autopilot-toggle[aria-checked="true"]{border-color:#0f766e;background:#fff;color:#000}.navigation-autopilot-toggle[aria-checked="true"]:not(:disabled):hover{background:#e8edf2}
.navigation-autopilot-toggle[aria-checked="true"] .motion-switch{border-color:#6bcbcc;background:#183638}
.navigation-autopilot-toggle[aria-checked="true"] .motion-switch:after{background:#85e9e9;transform:translateX(14px)}
.navigation-prompt-actions .navigation-autopilot-toggle{margin-left:0}.navigation-project nav{flex-wrap:wrap;justify-content:flex-end}
@media(max-width:650px){.navigation-panel.has-code{grid-template-columns:minmax(220px,1fr) minmax(240px,1fr);overflow-x:auto}}
</style>

<style>
.navigation-code-toggle,.window-actions .navigation-code-toggle{flex:none;width:auto;min-width:62px;font-size:10px;padding:2px 6px;border:1px solid #8b9baa;border-radius:0;white-space:nowrap}.connection-label .navigation-code-toggle{flex:none;width:auto;min-width:44px;margin-left:8px;font-size:10px;line-height:1.2;padding:2px 6px;border:1px solid #8b9baa;border-radius:0;white-space:nowrap}.connection-label .navigation-code-toggle[aria-checked="true"],.navigation-code-toggle[aria-checked="true"]{border-color:#7de2cf}.navigation-code-toggle:disabled{opacity:.6;cursor:not-allowed}
.navigation-sound-toggle{align-self:end;flex:none;display:flex;flex-direction:column;align-items:flex-start;gap:3px;box-sizing:border-box;width:auto;padding:0;border:0;border-radius:0;background:transparent;color:#e5edf8;font-size:10px;line-height:12px;white-space:nowrap;cursor:pointer}
.navigation-sound-label{color:#a9b8cc}
.navigation-sound-switch{display:flex;align-items:center;gap:4px;height:10px}
.navigation-sound-track{position:relative;flex:none;width:20px;height:10px;box-sizing:border-box;border:1px solid #566077;border-radius:0;background:#1b2230}
.navigation-sound-knob{position:absolute;top:1px;left:1px;width:6px;height:6px;border-radius:50%;background:#8897b1}
.navigation-sound-toggle[aria-checked="true"] .navigation-sound-track{border-color:#6bcbcc;background:#183638}
.navigation-sound-toggle[aria-checked="true"] .navigation-sound-knob{background:#85e9e9;transform:translateX(10px)}
.navigation-sound-state{min-width:20px;line-height:10px;text-align:left}
.navigation-sound-toggle[aria-checked="false"] .navigation-sound-state{color:#a9b8cc}
.navigation-sound-toggle:focus-visible{outline:1px solid #7de2cf;outline-offset:2px}
</style>

<style>
/* AIDEの自動探索と同じ光色で、長時間の自動航行は5秒でゆっくり一周する（OSの視覚効果設定にかかわらず常に動かす）。Codeと総合評価の外枠だけを描き、本文操作は覆わない。 */
.navigation-code{border:2px solid var(--aidiy-titlebar-background,#395069)}
.navigation-code.driving,.navigation-panel>.navigation-overall.driving{border-color:transparent;background:linear-gradient(#000,#000) padding-box,conic-gradient(from var(--motion-spin),#2c5a5c 0deg,#2c5a5c 200deg,#85e9e9 300deg,#e8ffff 340deg,#2c5a5c 360deg) border-box;box-shadow:0 0 10px #85e9e940;animation:motion-spin 5s linear infinite}
</style>

<style>
.navigation-panel>.navigation-overall.driving{border-width:2px;border-style:solid;border-radius:0}
.navigation-overall-cruise-status{flex:none;margin:4px 0 0;text-align:center;color:#b9eeee;font-size:11px;line-height:1.4;pointer-events:none}
.navigation-checked-at{font-size:10px;font-weight:normal;color:#b3c5d8;white-space:nowrap}
</style>

<style>
/* ナビ調査中は3D格子面の遊び場を全面に敷き、アイコンなしの案内文3段を中央へ重ねる（案内文は操作を妨げない）。 */
.navigation-content:has(>.navigation-cruise-stage){display:flex;flex-direction:column;overflow:hidden;scrollbar-gutter:auto;padding:0}
.navigation-content>.navigation-cruise-stage:not(.local):not(:fullscreen){position:relative;flex:1;min-height:0}
</style>

<style>
.navigation-evaluation-basis{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;border:0;padding:0;margin:0 0 6px;font-size:12px}.navigation-evaluation-basis legend{float:left;margin-right:12px;padding:0}.navigation-goal-form .navigation-evaluation-basis label{display:inline-flex;align-items:center;gap:4px;font-weight:normal;margin:0}.navigation-evaluation-basis input{margin:0;accent-color:#7de2cf}
</style>

<style scoped>
.navigation-hub{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
</style>
