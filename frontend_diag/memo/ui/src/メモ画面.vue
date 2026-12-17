<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms. -->
<script setup>
import './メモ画面.css';
import {ref,computed,onMounted,onUnmounted,nextTick,watch} from 'vue';
import {メモAPIを作成} from './表示対象.mjs';
import {自動保存を作成} from './自動保存.mjs';
import {長押し移動を作成} from './長押し移動.mjs';
import {貼付ファイル,画像読込} from './画像貼付.mjs';
import {メモ色} from './メモ編集.mjs';
import {期限入力表示,期限見出し,指定期限を変換,期限状態,新規期限初期値,期限の分} from './期限表示.mjs';
const props=defineProps({api:{type:Function,required:true},initialNew:Boolean,initialSource:String,initialId:String,initialScope:String,onSaved:Function,onNew:Function});
const native=globalThis.window?.aidiyMemo;
const state=ref({draft:{タイトル:'',本文:'',色:'yellow'},saving:false,error:'',conflict:false,dirty:false,blankNew:true});
const movingInput=ref(false);let composing=false;
const inputMove=長押し移動を作成({native,changed:value=>{movingInput.value=value;},enabled:()=>ready.value&&!closing.value&&!composing});
const imageError=ref(''),imageBusy=ref(false);
let imageFlight=null;
const adding=ref(false),addError=ref('');
const ready=ref(false),closing=ref(false),textFormat=ref(false),bootError=ref(''),source=ref(''),editor=ref(),copied=ref(false);
const content=ref(),focused=ref(document.hasFocus()),hasBelow=ref(false);
const collapsed=ref(false),collapseBusy=ref(false),collapseError=ref('');
const due=computed(()=>state.value.draft.期限);
const dueLabel=computed(()=>期限見出し(due.value));
const duePhase=ref('なし'),dueDialog=ref(),dueInput=ref();
const dueSoon=computed(()=>duePhase.value==='予告');
const overdue=computed(()=>duePhase.value==='到達');
const dueStatusText=computed(()=>overdue.value?'（期限到達）':dueSoon.value?'（期限15分以内）':'');
const dueDate=ref(''),dueHour=ref('00'),dueMinute=ref('00');
const 期限の時=Array.from({length:24},(_,hour)=>String(hour).padStart(2,'0'));
let dueTimer;
function checkDeadline(){
 clearTimeout(dueTimer);
 const phase=期限状態(due.value);
 duePhase.value=phase.状態;
 if(phase.状態==='なし')return;
 // 予告開始と期限到達の両方で再描画。時計の変更やスリープ復帰にも追従する。
 dueTimer=setTimeout(checkDeadline,Math.min(phase.次の切替??60000,60000));
}
watch(due,checkDeadline);
function openDeadline(){
 if(!ready.value||closing.value||collapsed.value||collapseBusy.value)return;
 inputMove.cancel();
 const existing=期限入力表示(due.value)||新規期限初期値();
 dueDate.value=existing.slice(0,10);
 dueHour.value=existing.slice(11,13)||'00';
 const minute=existing.slice(14,16)||'00';
 // 過去に設定した端数の分は保存済みの値のまま。変更時だけ新しい分を明示選択する。
 dueMinute.value=期限の分.includes(minute)?minute:'';
 dueInput.value.setCustomValidity('');
 dueDialog.value.showModal();
 dueInput.value.focus();
}
function closeDeadline(){if(dueDialog.value?.open)dueDialog.value.close();}
function applyDeadline(clear=false){
 if(!ready.value||closing.value)return;
 const value=clear?null:指定期限を変換(dueDate.value,dueHour.value,dueMinute.value);
 if(!clear&&!value){
  dueInput.value.setCustomValidity('実在する日付と時刻を指定してください。');
  dueInput.value.reportValidity();
  return;
 }
 closeDeadline();
 if((due.value??null)===value)return;
 model.edit({期限:value},{defer:true});
 void model.flush();
}
let overflowObserver;
function measureOverflow(){
 const el=content.value,text=editor.value;
 hasBelow.value=!!el&&(el.scrollHeight-el.clientHeight-el.scrollTop>1||!!text&&text.scrollHeight-text.clientHeight-text.scrollTop>1);
}
function focusForm(){checkDeadline();focused.value=true;void nextTick(measureOverflow);}
// 付箋の余白（本文の下・下部の行の空き・外周）を押したら、本文の末尾から入力を再開する。
// タイトル・ボタン・色・画像・のりしろ／見出しの移動・エラー表示は従来の操作を優先する。
function resumeInput(event){
 if(event.button!==0||!ready.value||closing.value||collapsed.value||collapseBusy.value||!editor.value||editor.value.disabled)return;
 if(event.target.closest?.('input,textarea,button,a,img,dialog,.sticky-header,.sticky-adhesive,.sticky-palette,.sticky-error,.sticky-move-marker'))return;
 event.preventDefault();editor.value.focus();const end=editor.value.value.length;editor.value.setSelectionRange(end,end);
 // field-sizing で本文が短い時も、見た目の本文領域の余白から長押し移動できる。
 inputMove.start(event,editor.value);
}
function blurForm(){focused.value=false;void nextTick(measureOverflow);}
watch(()=>[state.value.draft.本文,state.value.draft.画像,ready.value],()=>nextTick(measureOverflow),{flush:'post'});
const color=computed(()=>メモ色.includes(state.value.draft.色)?state.value.draft.色:'yellow');
const 色名={yellow:'黄',blue:'青',green:'緑',pink:'桃',purple:'紫','vivid-red':'原色・赤','vivid-blue':'原色・青','vivid-green':'原色・緑','vivid-orange':'原色・橙','vivid-purple':'原色・紫','vivid-cyan':'原色・シアン'};
let resolveBoot;const boot=new Promise(resolve=>{resolveBoot=resolve;});
let model,alive=true,closeBusy=false,pendingBlur=false,dragEnd=()=>{},unsubscribers=[];
function bounds(value){if(!model||!value)return;const {x,y,width,height}=value;if([x,y,width,height].every(Number.isFinite))model.edit({位置:{x,y},サイズ:{width,height}});}
function edit(patch){if(closing.value||collapsed.value||collapseBusy.value)return;model?.edit(patch,{defer:'タイトル' in patch||'本文' in patch});copied.value=false;}
async function toggleContents(){
 if(!ready.value||closing.value||collapseBusy.value||composing||imageBusy.value)return;
 collapseBusy.value=true;collapseError.value='';
 inputMove.cancel();dragEnd();
 try{
  const next=!collapsed.value;
  if(next&&!await model.flush())return;
  if(!alive||closing.value)return;
  if(native?.setCollapsed&&!await native.setCollapsed(next))throw Error();
  if(!alive)return;
  collapsed.value=next;
  await nextTick();measureOverflow();
 }catch{collapseError.value='付箋を開閉できませんでした。もう一度お試しください。';}
 finally{collapseBusy.value=false;}
}
async function flushClose(request){
 if(closeBusy)return;inputMove.cancel();closeBusy=true;closing.value=true;
 try{await boot;await imageFlight;if(!request.waitOnly&&request.bounds)bounds(request.bounds);const ok=ready.value&&!!model&&await model.flush();await native?.completeClose({requestId:request.requestId,ok,error:ok?'':state.value.error||bootError.value||'メモを読み込んでいます。'});}
 finally{closeBusy=false;closing.value=false;}
}
async function blur(event){await imageFlight;if(event?.bounds)bounds(event.bounds);if(dueDialog.value?.open)return;if(!model){pendingBlur=true;return;}if(model.snapshot().blankNew){if(native)await native.close();else window.close();return;}await model.flush();}
function beforeUnload(event){if(state.value.dirty||state.value.saving||imageBusy.value){event.preventDefault();event.returnValue='';}}
function move(event){
 if(!native||event.button!==0||event.target.closest('input,textarea,button,select,a'))return;
 event.preventDefault();inputMove.cancel();dragEnd();let token,interval,ended=false;
 const end=()=>{ended=true;clearInterval(interval);if(token)void native.endWindowMove(token);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);window.removeEventListener('blur',end);dragEnd=()=>{};};
 window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',end);dragEnd=end;
 void (async()=>{try{token=await native.beginWindowMove();if(ended){if(token)void native.endWindowMove(token);return;}if(token)interval=setInterval(()=>{void native.moveWindow(token);},16);}catch{end();}})();
}
function paste(event){const files=貼付ファイル(event.clipboardData);if(!files.length)return;event.preventDefault();void attach(files);}
function drop(event){event.preventDefault();void attach(貼付ファイル(event.dataTransfer));}
async function attach(files){
 if(!ready.value||closing.value||collapsed.value||collapseBusy.value||imageBusy.value)return;
 imageError.value='';
 if(files.length!==1){imageError.value='画像を1枚指定してください。';return;}
 imageBusy.value=true;
 imageFlight=(async()=>{
  try{
   const data=await 画像読込(files[0]);if(!alive)return;
   // Apply content before any geometry event; image-only notes must survive blur/close.
   model.edit({画像:data});
  }catch(error){imageError.value=error.message||'画像を貼り付けできませんでした。';}
  finally{imageBusy.value=false;}
 })();
 await imageFlight;imageFlight=null;
}
function removeImage(){if(imageBusy.value||closing.value)return;edit({画像:''});imageError.value='';}
async function copyText(){try{await navigator.clipboard.writeText(state.value.draft.本文);copied.value=true;}catch{editor.value?.focus();editor.value?.select();}}
async function retry(){await model?.retry();}
async function add(){
 if(adding.value||closing.value||!ready.value)return;adding.value=true;addError.value='';
 try{if(!await (native?native.newMemo():props.onNew?.()))throw Error('付箋を追加できませんでした。プロジェクト設定とポップアップ許可を確認してください。');}
 catch(error){addError.value=error.message;}
 finally{adding.value=false;}
}
async function trash(){
 if(closing.value||!ready.value||imageBusy.value)return;closing.value=true;
 try{if(await model.trash()){if(native)await native.close();else window.close();}}
 finally{closing.value=false;}
}
onMounted(async()=>{
 document.addEventListener('visibilitychange',checkDeadline);
 window.addEventListener('focus',focusForm);window.addEventListener('blur',blurForm);
 window.addEventListener('beforeunload',beforeUnload);if(!native)window.addEventListener('blur',blur);
 // close/bounds購読を初期状態取得より先に登録し、起動直後の操作を取りこぼさない。
 let initialBounds;
 if(native){
  unsubscribers=[native.onBounds?.(value=>{if(model)bounds(value);else initialBounds=value;}),native.onBlur?.(event=>{void blur(event);}),native.onCloseRequested?.(request=>{void flushClose(request);})];
 }
 try{
  let initial;
  if(native)initial=await native.getInitialState();
  else{
   const scopedApi=メモAPIを作成(props.api,props.initialScope);
   const data=await scopedApi('api/メモ');
   const target=data.保存先.find(item=>item.id===props.initialSource)||data.保存先.find(item=>item.id.startsWith('project:'))||data.保存先[0];
   let note=props.initialNew?null:data.メモ.find(item=>item.id===props.initialId&&item.保存先===props.initialSource);
   if(!props.initialNew&&!note&&props.initialSource&&props.initialId)note=await scopedApi('api/メモ/読込',{method:'POST',body:{保存先:props.initialSource,id:props.initialId}});
   if(!props.initialNew&&!note)throw Error('表示対象のメモがありません。Diagの「+メモ」から新規作成できます。');
   initial={note,sources:data.保存先,sourceId:target?.id,scope:props.initialScope};
  }
  if(!alive)return;
  const sourceId=initial.note?.保存先||initial.sourceId;
  if(!sourceId)throw Error('メモの保存先を確認できません。Diagでプロジェクトを選択してください。');
  const selected=initial.sources?.find(item=>item.id===sourceId);source.value=selected?`${selected.名前} · ${selected.パス}`:sourceId;
  textFormat.value=initial.note?.形式==='text';
  collapsed.value=initial.collapsed===true;
  // 復元時の画面内クランプは書込理由にしない。次の実操作で現在位置も保存する。
  const {x,y,width,height}=initial.bounds||{};
  const geometry=[x,y,width,height].every(Number.isFinite)?{位置:{x,y},サイズ:{width,height}}:{};
  const initialNote=initial.note?{...initial.note,...geometry}:null;
  model=自動保存を作成({api:メモAPIを作成(props.api,initial.scope),note:initialNote,sourceId,changed:value=>{state.value=value;},identity:async note=>{if(native?.updateSavedNote)await native.updateSavedNote(note);else if(native?.setNoteIdentity)await native.setNoteIdentity({id:note.id,sourceId:note.保存先});props.onSaved?.(note);}});
  if(initialBounds)bounds(initialBounds);else if(!initial.note&&initial.bounds)bounds(initial.bounds);
  ready.value=true;
  await nextTick();if(!initial.note&&!collapsed.value)editor.value?.focus();
  overflowObserver=new ResizeObserver(measureOverflow);if(content.value)overflowObserver.observe(content.value);if(editor.value)overflowObserver.observe(editor.value);measureOverflow();
 }catch(error){bootError.value=error.message||'メモを開けませんでした。';}
 finally{resolveBoot();if(pendingBlur)void blur();}
});
onUnmounted(()=>{clearTimeout(dueTimer);document.removeEventListener('visibilitychange',checkDeadline);overflowObserver?.disconnect();window.removeEventListener('focus',focusForm);window.removeEventListener('blur',blurForm);alive=false;inputMove.cancel();dragEnd();model?.dispose();for(const off of unsubscribers)off?.();window.removeEventListener('beforeunload',beforeUnload);window.removeEventListener('blur',blur);});
</script>
<template>
 <main class="sticky-note" :class="[`sticky-${color}`,{'sticky-moving':movingInput,'sticky-folded':collapsed,'sticky-vivid':color.startsWith('vivid-'),'sticky-focused':focused,'sticky-due-soon':dueSoon,'sticky-overdue':overdue}]" @pointerdown="resumeInput" @paste="paste" @dragover.prevent @drop="drop">
  <div class="sticky-adhesive" aria-hidden="true" @pointerdown="move"></div>
  <div v-if="movingInput" class="sticky-move-marker" role="status">✥ 移動中</div>
  <div v-if="bootError" class="sticky-error" role="alert">{{bootError}}</div>
  <template v-else>
   <header class="sticky-header" title="ドラッグして移動" @pointerdown="move">
    <button type="button" class="sticky-fold" :aria-expanded="!collapsed" aria-controls="sticky-note-content" :aria-label="collapsed?'付箋の内容を開く':'付箋の内容を閉じる'" :title="collapsed?'付箋の内容を開く':'付箋の内容を閉じる'" :disabled="!ready||closing||imageBusy" :aria-disabled="collapseBusy" @pointerdown.stop @click="toggleContents">{{collapsed?'▶':'▽'}}</button>
    <input class="sticky-title" @pointerdown="inputMove.start" @compositionstart="composing=true;inputMove.cancel()" @compositionend="composing=false" :value="state.draft.タイトル" :readonly="textFormat||collapsed" :disabled="!ready||closing" :tabindex="collapsed?-1:0" aria-label="付箋のタイトル" placeholder="タイトル" maxlength="200" @input="edit({タイトル:$event.target.value})">
    <button v-show="!collapsed" type="button" class="sticky-deadline" :class="{'sticky-deadline-set':due}" :aria-label="due ? `付箋の期限を変更: ${dueLabel}${dueStatusText}` : '付箋の期限を設定'" :title="due ? `${期限入力表示(due).replace('T',' ')}${dueStatusText}` : '付箋の期限を設定'" :disabled="!ready||closing" @click="openDeadline"><time v-if="due" :datetime="due">{{dueLabel}}</time><svg class="sticky-clock" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.5V8l2.4 1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <time v-if="collapsed&&due" class="sticky-folded-due" :datetime="due" :title="期限入力表示(due)+dueStatusText">{{dueLabel}}</time>
    <span v-if="collapsed&&collapseError" class="sticky-fold-error" role="alert" :title="collapseError" :aria-label="collapseError">!</span>
   </header>
   <dialog ref="dueDialog" class="sticky-deadline-dialog" aria-label="付箋の期限">
    <form @submit.prevent="applyDeadline()">
     <div class="sticky-deadline-fields" @input="dueInput.setCustomValidity('')">
      <input ref="dueInput" v-model="dueDate" type="date" aria-label="期限の日付" required min="0001-01-01" max="9999-12-31">
      <select v-model="dueHour" aria-label="期限の時" required><option v-for="hour in 期限の時" :key="hour" :value="hour">{{hour}}時</option></select>
      <select v-model="dueMinute" aria-label="期限の分" required><option value="" disabled>分</option><option v-for="minute in 期限の分" :key="minute" :value="minute">{{minute}}分</option></select>
     </div>
     <div class="sticky-deadline-actions"><button v-if="due" type="button" @click="applyDeadline(true)">解除</button><button type="button" @click="closeDeadline">取消</button><button type="submit" :disabled="closing">保存</button></div>
    </form>
   </dialog>
   <div id="sticky-note-content" v-show="!collapsed" class="sticky-viewport"><div ref="content" class="sticky-content" @scroll.capture="measureOverflow">
   <textarea ref="editor" class="sticky-text" @pointerdown="inputMove.start" @compositionstart="composing=true;inputMove.cancel()" @compositionend="composing=false" :value="state.draft.本文" :disabled="!ready||closing" aria-label="付箋の本文" placeholder="メモを書く…" spellcheck="false" @input="edit({本文:$event.target.value})"></textarea>
   <div v-if="state.draft.画像" class="sticky-image-frame"><img :src="state.draft.画像" @load="measureOverflow" alt="付箋に貼り付けた画像" draggable="false"><button class="sticky-image-remove" aria-label="画像を取り除く" title="画像を取り除く" :disabled="closing||imageBusy" @click="removeImage">×</button></div>
   </div>
   <span v-if="!focused&&hasBelow" class="sticky-overflow-hint" aria-label="下に続きがあります">…</span></div>
   <div v-if="!collapsed&&(imageError||collapseError)" class="sticky-error" role="alert">{{imageError||collapseError}}</div>
   <div v-if="imageBusy" class="sticky-save-state" role="status">画像を読み込み中…</div>
   <div v-if="state.error" class="sticky-error" role="alert"><span>{{state.error}} 入力内容は保持しています。</span><div><button type="button" @click="retry">再試行</button><button type="button" @click="copyText">{{copied?'コピー済':'本文をコピー'}}</button></div></div>
   <div v-if="!collapsed&&addError" class="sticky-error" role="alert">{{addError}}</div>
   <div v-show="!collapsed" class="sticky-bottom" :title="source" aria-label="付箋の色と操作">
    <div class="sticky-palette"><button v-for="value in メモ色" :key="value" type="button" :class="`sticky-${value}`" :aria-label="`${色名[value]}色の付箋`" :aria-pressed="color===value" :disabled="!ready||closing" @click="edit({色:value})"></button></div>
    <span class="sticky-save-state" role="status">{{state.error?'未保存':state.saving?'保存中…':state.dirty?'未保存':''}}</span><button type="button" class="sticky-trash" aria-label="付箋をゴミ箱へ移動" title="ゴミ箱へ移動" :disabled="!ready||closing" @click="trash">🗑</button>
    <button type="button" class="sticky-add" aria-label="新しい付箋を追加" title="新しい付箋を追加" :disabled="!ready||closing||adding" @pointerdown.stop @click.stop="add">＋</button>
   </div>
  </template>
 </main>
</template>
