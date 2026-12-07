<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms. -->
<script setup>
import {ref,computed,watch,nextTick,onMounted,onBeforeUnmount} from 'vue';
const props=defineProps({prompt:{type:String,default:''},project:Object,overview:Boolean,panelOnly:Boolean,embedded:Boolean,navigation:Object,linkLocked:Boolean});
const emit=defineEmits(['draft','error','state']);
const board=ref({窓:[],依頼:[],状態:'未開始'}),actionError=ref(''),connectionError=ref(''),opened=ref(false),busy=ref(false);
const linkEnabled=computed(()=>board.value.linkEnabled??board.value.enabled??false);
const error=computed(()=>actionError.value||connectionError.value),panel=ref();
watch(error,value=>emit('error',value),{immediate:true});
const api=(action,value)=>window.aidiyWindow.projectHub(props.navigation?'navigation':action,props.navigation?{...props.navigation,action,value}:value);
watch(board,value=>emit('state',value));
async function open({start=false}={}){opened.value=true;await nextTick();panel.value?.focus();if(start&&board.value.状態!=='稼働')await act('start');}
defineExpose({open,diagnosis:value=>act('diagnosis',value)});
const target=ref('自動'),scope=ref('.'),mode=ref('write'),answers=ref({});
let timer,disposed=false,requestId;
async function refresh(){
 if(disposed)return;
 try{
  const result=await api('state');
  if(disposed)return;
  if(result.ok){board.value=result;connectionError.value='';}else connectionError.value=result.error;
 }catch(e){if(!disposed)connectionError.value=e.message;}
 finally{if(!disposed)timer=setTimeout(refresh,2000);}
}
async function act(action,value){
 if(busy.value)return;busy.value=true;
 try{const result=await api(action,value);if(!result.ok)throw Error(result.error);board.value=result;actionError.value='';connectionError.value='';return true;}
 catch(e){actionError.value=e.message;}finally{busy.value=false;}
}
async function toggle(event){
 if(props.linkLocked)return;
 const input=event.target,requested=input.checked;
 input.checked=linkEnabled.value;
 await act('toggle',requested);
 input.checked=linkEnabled.value;
}
async function reply(id){if(await act('answer',{id,text:answers.value[id]}))delete answers.value[id];}
async function submit(){
 requestId??=crypto.randomUUID();
 if(await act('request',{requestId,target:target.value,text:props.prompt,scopes:[{path:scope.value,mode:mode.value}]}))requestId=undefined;
}
const number=m=>m.名称||(m.種別==='navi-code'&&m.番号>0?'Navi '+m.番号:m.番号>0?String(m.番号):'—');
const finished=t=>['完了','失敗','取消'].includes(t.状態);
const needsAttention=t=>['返答待ち','不明','失敗'].includes(t.状態);
const filter=ref('all'),tab=ref('status');
const tabs=[{id:'status',label:'AI状況'},{id:'requests',label:'依頼'},{id:'history',label:'履歴'}];
const history=ref([]),historyOffset=ref(0),historyNext=ref(null),historyBusy=ref(false),historyError=ref('');
let historySerial=0;
const dateLabel=value=>Number.isFinite(value)?new Date(value*1000).toLocaleString('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
const brief=value=>String(value||'').trim().replace(/\s+/g,' ').slice(0,120);
async function loadHistory(offset=0){
 const serial=++historySerial;historyBusy.value=true;historyError.value='';
 try{
  const result=await api('history',{offset});
  if(disposed||serial!==historySerial)return;
  if(!result.ok||!Array.isArray(result.依頼))throw Error(result.error||'履歴を取得できません。');
  history.value=result.依頼;historyOffset.value=result.offset;historyNext.value=result.nextOffset;
 }catch(e){if(!disposed&&serial===historySerial)historyError.value=e.message;}
 finally{if(!disposed&&serial===historySerial)historyBusy.value=false;}
}
function chooseTab(id){
 if(tab.value===id)return;
 tab.value=id;
 if(id==='history')void loadHistory();
}
const activeTasks=computed(()=>board.value.依頼.filter(t=>!finished(t)));
const completedTasks=computed(()=>board.value.依頼.filter(t=>t.状態==='完了'));
const attentionTasks=computed(()=>board.value.依頼.filter(needsAttention));
const visibleTasks=computed(()=>props.overview?activeTasks.value:board.value.依頼.filter(t=>filter.value==='active'?!finished(t):filter.value==='attention'?needsAttention(t):true));
const enabledMembers=computed(()=>board.value.窓.filter(m=>m.有効));
const commanders=computed(()=>new Set(board.value.依頼.filter(t=>!finished(t)).map(t=>t.元).filter(Boolean)));
const assignees=computed(()=>new Set(board.value.依頼.filter(t=>!finished(t)).map(t=>t.宛先).filter(Boolean)));
const memberName=id=>{const member=board.value.窓.find(m=>m.id===id);return member?number(member):id?'退出済み':'不明';};
const taskTone=t=>needsAttention(t)?'attention':t.状態==='完了'?'complete':finished(t)?'muted':'active';
const memberStatus=m=>!m.有効?'連携オフ':m.実行中?'実行中':'待機';
const memberTask=m=>activeTasks.value.find(t=>t.宛先===m.id&&['返答待ち','不明','実行中','停止中'].includes(t.状態))
 ||activeTasks.value.find(t=>t.宛先===m.id);
function rosterStatus(m){
 const task=memberTask(m);
 if(!m.有効)return '連携オフ';
 if(task&&['返答待ち','不明','停止中'].includes(task.状態))return task.状態;
 return m.実行中||task?.状態==='実行中'?'実行中':m.準備済===false?'未接続':'待機';
}
const taskPosts=computed(()=>{
 const byId=new Map();
 for(const post of board.value.掲示||[])if(post.依頼ID){
  if(!byId.has(post.依頼ID))byId.set(post.依頼ID,[]);
  byId.get(post.依頼ID).push(post);
 }
 return byId;
});
const generalPosts=computed(()=>(board.value.掲示||[]).filter(p=>!props.overview||!p.依頼ID));

onMounted(async()=>{await refresh();if(props.embedded&&!disposed)await open({start:true});});onBeforeUnmount(()=>{disposed=true;clearTimeout(timer);});
</script>
<template>
 <span v-if="!panelOnly" class="hub-controls">
  <label v-if="!overview"><input type="checkbox" :checked="linkEnabled" :disabled="busy||linkLocked" @change="toggle">連携</label>
  <button v-if="error" type="button" class="hub-error" role="alert" :title="error" @click="opened=true">連携エラー</button>
  <button type="button" title="エージェントハブ" @click="opened=true">エージェントハブ</button>
  <button v-for="m in board.窓" :key="m.id" type="button" :class="{self:m.id===board.self,off:!m.有効}" :title="`${m.provider||'未接続'} ${m.model||''}`" @click="target=m.id;opened=true">{{number(m)}}</button>
 </span>
 <Teleport to="body" :disabled="embedded">
  <div v-if="opened" :class="embedded?'hub-embedded':'hub-shade'" @click.self="!embedded&&(opened=false)">
   <section ref="panel" class="hub-panel" tabindex="-1" :role="embedded?'region':'dialog'" :aria-modal="embedded?undefined:true" aria-label="エージェントハブ">
    <header class="component-toolbar hub-heading">
     <span class="hub-project" :title="project?.path">プロジェクト: {{project?.name||'未選択'}}</span>
     <span class="hub-session" :class="{'is-active':board.状態==='稼働'}"><i aria-hidden="true"></i>{{board.状態}}</span>
     <button v-if="!embedded" class="hub-close" @click="opened=false" aria-label="閉じる">×</button>
    </header>
    <nav v-if="overview" class="hub-tabs" aria-label="HUBの画面">
     <button v-for="item in tabs" :key="item.id" type="button" :aria-pressed="tab===item.id" @click="chooseTab(item.id)">{{item.label}}<small v-if="item.id==='requests'&&activeTasks.length" class="hub-tab-count">{{activeTasks.length}}</small></button>
    </nav>
    <div v-if="error||board.操作不可||board.復旧可能||board.状態==='復旧確認'" class="hub-alerts">
     <p v-if="error" role="alert">{{error}}</p>
     <p v-if="board.操作不可">別のAIDEまたは前回のエージェントハブが所有しています。</p>
     <button v-if="board.状態==='復旧確認'||board.復旧可能" :disabled="busy" @click="act('recover')">前回のすべての実行終了を確認してエージェントハブを閉じる</button>
    </div>
    <section v-if="overview&&tab==='status'" class="hub-tab-content hub-overview-status" aria-label="AI状況">
     <div class="hub-overview-count"><strong>エージェント</strong><span>{{enabledMembers.length}} / {{board.窓.length}} 連携</span></div>
     <p v-if="!board.窓.length" class="hub-hint">同じプロジェクトのCode・Naviを開くと、ここに並びます。</p>
     <div v-for="m in board.窓" :key="m.id" class="hub-agent-row" :class="{'is-working':m.有効&&m.実行中,'is-off':!m.有効}">
      <strong>{{number(m)}}</strong>
      <span class="hub-member-state"><i aria-hidden="true"></i>{{rosterStatus(m)}}</span>
      <span class="hub-agent-task" :title="memberTask(m)?.本文">{{brief(memberTask(m)?.本文)||'担当なし'}}</span>
     </div>
    </section>
    <section v-else-if="overview&&tab==='history'" class="hub-tab-content" aria-label="履歴">
     <div class="hub-history-actions">
      <strong>完了・失敗・取消</strong>
      <button type="button" :disabled="historyBusy" @click="loadHistory(historyOffset)">更新</button>
     </div>
     <p v-if="historyError" class="hub-history-error" role="alert">{{historyError}}</p>
     <p v-if="historyBusy" class="hub-hint" role="status">履歴を読み込んでいます…</p>
     <p v-else-if="!historyError&&!history.length" class="hub-hint">このプロジェクトに終了した依頼はありません。</p>
     <div class="hub-task-list">
      <details v-for="t in history" :key="t.ハブID+':'+t.id" class="hub-task hub-history-item" :class="'tone-'+taskTone(t)">
       <summary><span class="hub-task-state"><i aria-hidden="true"></i>{{t.状態}}</span><span class="hub-history-title">{{brief(t.本文)}}</span><time>{{dateLabel(t.作成)}}</time></summary>
       <p v-if="t.司令名||t.担当名" class="hub-hint">司令: {{t.司令名||'不明'}} → 担当: {{t.担当名||'不明'}}</p>
       <p class="hub-task-text">{{t.本文}}</p>
       <p v-if="t.理由" class="hub-task-reason">{{t.理由}}</p>
       <div v-if="t.結果" class="hub-result"><strong>実行結果</strong><pre>{{t.結果}}</pre></div>
      </details>
     </div>
     <div v-if="historyOffset>0||historyNext!==null" class="hub-history-actions hub-history-pagination">
      <button type="button" :disabled="historyBusy||historyOffset===0" @click="loadHistory(Math.max(0,historyOffset-30))">前へ</button>
      <span>{{historyOffset+1}}〜{{historyOffset+history.length}}件目</span>
      <button type="button" :disabled="historyBusy||historyNext===null" @click="loadHistory(historyNext)">次へ</button>
     </div>
    </section>
    <div v-else class="hub-workspace" :class="{'hub-overview-workspace':overview}">

     <aside v-if="!overview" class="hub-roster" aria-label="参加エージェント">
      <div class="hub-section-title"><h2>エージェント</h2><span>{{enabledMembers.length}} / {{board.窓.length}} 連携</span></div>
      <TransitionGroup name="hub-entry" tag="div" class="hub-members">
       <div v-for="m in board.窓" :key="m.id" class="hub-member" :class="{'is-working':m.有効&&m.実行中,'is-off':!m.有効}">
        <div class="hub-member-info"><strong>{{number(m)}}<small v-if="commanders.has(m.id)" class="hub-commander hub-role hub-role-command" title="進行中の依頼を出したエージェント">司令</small><small v-if="assignees.has(m.id)" class="hub-role hub-role-assigned" title="進行中の依頼を担当するエージェント">担当</small><small v-if="m.id===board.self">この窓</small></strong><span>{{m.provider||'未接続'}}</span><small v-if="m.model" :title="m.model">{{m.model}}</small><span class="hub-member-state"><i aria-hidden="true"></i>{{memberStatus(m)}}</span></div>
       </div>
      </TransitionGroup>
      <p v-if="!board.窓.length" class="hub-roster-empty">参加するエージェントが<br>ここに並びます。</p>
      <div class="hub-roster-note"><span class="hub-note-mark" aria-hidden="true">＋</span><p>Code・Navi内蔵Codeを<br>2つ以上開き「連携」をオンにします。</p></div>
     </aside>
     <section class="hub-work" aria-label="依頼と進捗">
      <div v-if="!overview" class="hub-progress-summary"><div><span>進行中</span><strong>{{activeTasks.length}}</strong></div><div><span>完了</span><strong>{{completedTasks.length}}</strong></div><div :class="{'has-attention':attentionTasks.length}"><span>要確認</span><strong>{{attentionTasks.length}}</strong></div></div>
      <div class="hub-task-toolbar"><h2>{{overview?'進行中の依頼':'依頼の進行'}}</h2><nav v-if="!overview" aria-label="依頼の表示"><button v-for="f in [{id:'all',label:'すべて'},{id:'active',label:'進行中'},{id:'attention',label:'要確認'}]" :key="f.id" :aria-pressed="filter===f.id" @click="filter=f.id">{{f.label}}</button></nav></div>
      <div class="hub-task-scroll">
       <details v-if="!overview" class="hub-request" :open="!board.依頼.length"><summary>入力欄の依頼を送る<span aria-hidden="true">＋</span></summary><fieldset>
        <legend class="hub-visually-hidden">依頼の登録</legend>
        <div class="hub-request-fields"><label>担当<select v-model="target"><option value="自動">自動割当</option><option v-for="m in board.窓.filter(m=>m.id!==board.self&&m.有効)" :key="m.id" :value="m.id">{{number(m)}} {{m.provider}}</option></select></label>
        <label>範囲<input v-model="scope" placeholder="frontend_aide/ または ."></label>
        <label>権限<select v-model="mode" aria-label="操作範囲の権限"><option value="write">書く</option><option value="read">読む</option></select></label></div>
        <p class="hub-preview">{{prompt||'Codeの入力欄に依頼を書いてください。'}}</p>
        <button class="hub-primary" :disabled="busy||!prompt.trim()||board.状態!=='稼働'||board.操作不可||!board.enabled" @click="submit">依頼を登録</button>
       </fieldset></details>
       <TransitionGroup name="hub-entry" tag="div" class="hub-task-list">
        <article v-for="t in visibleTasks" :key="t.id" class="hub-task" :class="'tone-'+taskTone(t)">
         <div class="hub-task-meta"><span class="hub-task-state"><i aria-hidden="true"></i>{{t.状態}}</span><span class="hub-assignee"><span class="hub-origin hub-role hub-role-command">司令: {{memberName(t.元)}}</span><span aria-hidden="true"> → </span><span class="hub-role hub-role-assigned">担当: {{t.宛先==='自動'?'自動割当待ち':memberName(t.宛先)}}</span></span></div>
         <p class="hub-task-text">{{t.本文}}</p><small class="hub-task-reason">{{t.理由}}</small>
         <div class="hub-scopes"><span v-for="(s,i) in t.範囲" :key="i">{{s.mode==='write'?'書込':'読取'}} <b>{{s.path}}</b></span></div>
         <details v-if="t.結果" class="hub-result"><summary>実行結果</summary><pre>{{t.結果}}</pre><button v-if="!overview" @click="emit('draft',t.結果);opened=false">AIへ渡す（入力欄へ）</button></details>
         <div v-if="overview&&taskPosts.get(t.id)?.length" class="hub-task-messages" aria-label="依頼のやり取り">
          <p v-for="(post,i) in taskPosts.get(t.id)" :key="i"><strong>{{post.種別}}</strong> {{post.本文}}</p>
         </div>
         <div v-if="t.質問" class="hub-question"><p v-if="!overview||!taskPosts.get(t.id)?.some(p=>p.種別==='質問'&&p.本文===t.質問)">質問：{{t.質問}}</p><div><input v-model="answers[t.id]" aria-label="質問への返答"><button :disabled="busy||!answers[t.id]?.trim()||t.状態!=='返答待ち'" @click="reply(t.id)">返答</button></div></div>
         <div v-if="!finished(t)" class="hub-task-actions"><button :disabled="busy" @click="act('cancel',{id:t.id})">取消</button><button v-if="t.状態==='不明'" :disabled="busy" @click="act('release',{id:t.id})">実行の終了を確認したので解放</button></div>
        </article>
       </TransitionGroup>
       <div v-if="!visibleTasks.length" class="hub-empty">
        <svg v-if="!board.依頼.length" class="hub-orbit" width="156" height="90" viewBox="0 0 156 90" fill="none" aria-hidden="true"><path d="M30 45H62M94 45H126M78 19V29M78 61V75"/><circle cx="78" cy="45" r="16"/><circle cx="30" cy="45" r="7"/><circle cx="126" cy="45" r="7"/><circle cx="78" cy="14" r="5"/><circle cx="78" cy="80" r="5"/><path d="m78 38 7 7-7 7-7-7Z" class="hub-orbit-check"/></svg>
        <h3>{{overview?'進行中の依頼はありません':board.依頼.length?'該当する依頼はありません':board.状態==='稼働'?'チームの準備ができました':'エージェントをつなぐ'}}</h3>
        <p>{{overview?'NaviまたはCodeからHUB連携で送信すると、ここに表示されます。':board.依頼.length?'表示を切り替えると、ほかの依頼を確認できます。':board.状態==='稼働'?'Codeから依頼を送ると、担当と進捗がここに届きます。':'Code・Navi内蔵Codeを開いて、連携を始めましょう。'}}</p>
       </div>
       <div v-if="generalPosts.length" class="hub-posts"><h3>連携のお知らせ</h3><p v-for="(post,i) in generalPosts" :key="i">{{post.本文}}</p></div>
      </div>
     </section>
    </div>
    <footer class="hub-footer"><span v-if="!overview">Task / Team・Term・手作業の変更は検出できません。</span><div><button v-if="overview && (board.状態==='未開始'||board.状態==='待機')" class="hub-primary" :disabled="busy" @click="act('start')">連携を開始</button><button class="hub-stop" :disabled="busy||board.状態==='未開始'" @click="act('stop')">全停止</button></div></footer>
   </section>
  </div>
 </Teleport>
</template>
<style scoped>
.hub-controls .hub-error{color:var(--hub-error,var(--vscode-errorForeground,#ff6666));white-space:nowrap}
.hub-controls{display:flex;align-items:center;gap:3px;overflow:auto;max-width:260px;font-size:11px}.hub-controls label{display:flex;align-items:center;white-space:nowrap}.hub-controls button{padding:1px 3px;white-space:nowrap;flex-shrink:0}.self{font-weight:bold;text-decoration:underline}.off{opacity:.45}
.hub-shade{position:fixed;inset:0;background:#000a;z-index:10000;display:grid;place-items:center;backdrop-filter:blur(5px)}
.hub-panel{--hub-line:var(--aidiy-panel-border,var(--aidiy-titlebar-background,#30343a));--hub-error:var(--vscode-errorForeground,#ff6666);--hub-muted:var(--muted);--hub-accent:var(--stream);box-sizing:border-box;width:min(960px,96vw);height:min(740px,92dvh);display:flex;flex-direction:column;overflow:hidden;container-type:inline-size;background:var(--surface);color:var(--foreground);border:1px solid var(--hub-line);border-radius:12px;font:12px/1.5 system-ui;outline:none;animation:hub-reveal .26s ease-out}
.hub-panel *{box-sizing:border-box}.hub-panel button,.hub-panel input,.hub-panel select{font:inherit;color:inherit;background:var(--input-surface);border:1px solid var(--hub-line);border-radius:5px;padding:6px 10px;min-width:0}.hub-panel button{background:transparent;cursor:pointer;transition:background .15s,border-color .15s}.hub-panel button:hover:not(:disabled){background:var(--hover-surface);border-color:var(--hub-line)}.hub-panel button:disabled{opacity:.4;cursor:default}.hub-panel :is(button,input,select,summary):focus-visible{outline:2px solid var(--focus);outline-offset:3px}.hub-panel p{margin:0;overflow-wrap:anywhere}.hub-panel h2,.hub-panel h3{margin:0}.hub-panel h2{font-size:12px;font-weight:600}.hub-panel h3{font-size:15px}.hub-heading{gap:8px;padding:4px 8px;border-bottom:1px solid var(--hub-line)}.hub-project{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hub-session{margin-left:auto;flex-shrink:0;overflow:visible;display:flex;gap:7px;align-items:center;border:1px solid var(--hub-line);border-radius:20px;padding:2px 8px;color:var(--hub-muted);white-space:nowrap}.hub-session i,.hub-member-state i,.hub-task-state i{display:inline-block;width:6px;height:6px;border-radius:50%;background:currentColor;flex:none}.hub-session.is-active{color:var(--hub-accent);border-color:var(--hub-line);background:var(--surface)}.hub-close{font-size:19px!important;padding:0 8px!important}.hub-alerts{max-height:110px;overflow:auto;flex:none;padding:10px 20px;background:var(--surface);border-bottom:1px solid var(--hub-line);color:var(--hub-error)}.hub-alerts button{margin-top:6px}.hub-alerts [role=alert]{color:var(--hub-error)}
.hub-workspace{display:grid;grid-template-columns:220px minmax(0,1fr);flex:1;min-height:0}.hub-roster{border-right:1px solid var(--hub-line);padding:18px 14px;min-width:0;overflow:auto;display:flex;flex-direction:column}.hub-section-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px 17px}.hub-section-title>span{font-size:10px;color:var(--hub-muted);white-space:nowrap}.hub-members{display:flex;flex-direction:column;gap:8px}.hub-member{display:flex;align-items:flex-start;gap:10px;padding:12px 9px;border:1px solid var(--hub-line);border-radius:8px;position:relative;transition:border-color .25s}.hub-member-info{min-width:0;display:flex;flex-direction:column;gap:3px;flex:1}.hub-member-info>strong{font-weight:600;overflow-wrap:anywhere}.hub-member-info strong small{display:inline-block;margin-left:6px;font-size:9px;color:var(--hub-muted);font-weight:400}.hub-member-info>span:not(.hub-member-state),.hub-member-info>small{font-size:10px;color:var(--hub-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hub-member-state{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:10px;margin-top:4px}.is-working{border-color:var(--hub-line)}.is-working .hub-member-state{color:var(--hub-accent)}.is-working .hub-member-state i{animation:hub-pulse 1.8s ease-in-out infinite}.is-off{opacity:.55}.hub-roster-empty{color:var(--hub-muted);line-height:1.8;padding:18px 6px}.hub-roster-note{display:flex;gap:9px;align-items:center;margin-top:auto;padding:22px 4px 0;color:var(--hub-muted);font-size:10px;line-height:1.8}.hub-note-mark{font-size:23px;font-weight:200;color:var(--muted)}
.hub-work{display:flex;flex-direction:column;min-width:0;min-height:0}.hub-progress-summary{display:flex;gap:30px;padding:16px 22px;border-bottom:1px solid var(--hub-line);flex:none}.hub-progress-summary>div{display:flex;align-items:baseline;gap:12px;color:var(--hub-muted)}.hub-progress-summary strong{font-size:25px;line-height:1.1;font-weight:500;font-variant-numeric:tabular-nums;color:var(--foreground)}.hub-progress-summary .has-attention strong{color:var(--hub-error)}.hub-task-toolbar{display:flex;align-items:center;gap:10px;padding:13px 20px;flex-wrap:wrap;flex:none}.hub-task-toolbar nav{display:flex;gap:4px;margin-left:auto}.hub-task-toolbar button{font-size:10px;padding:4px 9px;background:transparent;border-color:transparent;color:var(--hub-muted)}.hub-task-toolbar button[aria-pressed=true]{color:var(--hub-accent);background:var(--hover-surface);border-color:var(--hub-line)}.hub-task-scroll{overflow:auto;min-height:0;flex:1;padding:0 20px 20px;scrollbar-color:var(--aidiy-panel-border) var(--surface)}.hub-task-list{display:flex;flex-direction:column;gap:12px}.hub-task{--task-accent:var(--stream);border:1px solid var(--hub-line);border-left:2px solid var(--hub-line);border-radius:7px;padding:14px 16px;background:var(--surface);min-width:0}.hub-task.tone-attention{--task-accent:var(--hub-error)}.hub-task.tone-complete{--task-accent:var(--terminal)}.hub-task.tone-muted{--task-accent:var(--muted)}.hub-task-meta{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;font-size:10px}.hub-task-state{color:var(--task-accent);display:flex;align-items:center;gap:6px}.hub-assignee{color:var(--muted);text-align:right;overflow-wrap:anywhere;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:0 4px;min-width:0}.hub-role{display:inline-block;border:1px solid var(--hub-line);border-radius:4px;padding:1px 5px;font-size:10px;line-height:1.5}.hub-role.hub-role-command{color:#fff;border-color:#7c3aed;background:#7c3aed}.hub-role.hub-role-assigned{color:#fff;border-color:#15803d;background:#15803d}.hub-task-text{font-size:13px;line-height:1.8;white-space:pre-wrap;margin-bottom:8px!important}.hub-task-reason{display:block;color:var(--hub-muted);line-height:1.6;overflow-wrap:anywhere}.hub-scopes{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.hub-scopes>span{font-size:10px;color:var(--hub-muted);border:1px solid var(--hub-line);padding:2px 6px;border-radius:4px;overflow-wrap:anywhere;max-width:100%}.hub-scopes b{font-weight:400;color:var(--foreground);margin-left:5px}.hub-result{margin-top:12px;border-top:1px solid var(--hub-line);padding-top:9px}.hub-panel summary{cursor:pointer;color:var(--foreground);font-size:11px}.hub-result pre{font:11px/1.8 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;max-height:260px;overflow:auto;padding:12px;background:var(--surface);border-radius:5px}.hub-task-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.hub-task-actions button{font-size:10px;padding:3px 8px;background:transparent;color:var(--hub-muted)}.hub-question{margin-top:12px;padding:10px;border:1px solid var(--hub-line);background:var(--surface);border-radius:6px}.hub-question>div{display:flex;gap:7px;margin-top:8px}.hub-question input{flex:1;width:0}
.hub-request{border:1px solid var(--hub-line);border-radius:7px;margin-bottom:16px;background:var(--surface)}.hub-request>summary{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;color:var(--hub-accent)}.hub-request[open]>summary>span{transform:rotate(45deg)}.hub-request fieldset{border:0;padding:0 12px 12px;margin:0;min-width:0}.hub-request-fields{display:flex;flex-wrap:wrap;gap:8px}.hub-request-fields label{display:flex;flex-direction:column;gap:4px;color:var(--hub-muted);font-size:10px;flex:1;min-width:90px}.hub-request-fields label:last-child{flex:0 0 65px;min-width:0}.hub-request-fields :is(input,select){width:100%;color:var(--foreground);font-size:11px}.hub-preview{max-height:90px;overflow:auto;white-space:pre-wrap;font-size:11px;padding:10px 0;color:var(--muted)}.hub-panel .hub-primary{background:var(--accent);color:var(--aidiy-titlebar-foreground);border-color:var(--hub-line);font-weight:600}.hub-panel .hub-primary:hover:not(:disabled){background:color-mix(in srgb,var(--accent) 85%,white);color:var(--aidiy-titlebar-foreground)}.hub-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:0;padding:14px 8px;color:var(--foreground);animation:hub-reveal .3s ease-out}.hub-empty p{font-size:11px;line-height:1.6;max-width:330px;margin-top:7px;color:var(--hub-muted)}.hub-orbit{height:56px;color:var(--muted);stroke:currentColor;stroke-width:1;margin-bottom:9px}.hub-orbit-check{color:var(--stream);stroke-width:1.6}.hub-posts{margin-top:16px;padding:12px;border-top:1px solid var(--hub-line);color:var(--hub-muted)}.hub-posts h3{font-size:11px;margin-bottom:8px}.hub-posts p{font-size:11px;margin:5px 0;white-space:pre-wrap}.hub-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;border-top:1px solid var(--hub-line);flex:none}.hub-footer>span{font-size:10px;color:var(--hub-muted)}.hub-footer>div{display:flex;gap:7px;flex:none}.hub-panel .hub-stop{color:var(--aidiy-titlebar-foreground);background:#e04458;border-color:var(--hub-line)}.hub-panel .hub-stop:hover:not(:disabled){background:#c83246}.hub-visually-hidden{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%)}
.hub-embedded{display:flex;flex:1;min-height:0;overflow:hidden}.hub-embedded .hub-panel{width:100%;height:100%;border:0;border-radius:0}
.hub-entry-enter-active,.hub-entry-leave-active,.hub-entry-move{transition:opacity .2s ease,transform .2s ease}.hub-entry-enter-from,.hub-entry-leave-to{opacity:0;transform:translateY(7px)}.hub-entry-leave-active{position:absolute;pointer-events:none}@keyframes hub-reveal{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}@keyframes hub-pulse{50%{opacity:.35;box-shadow:0 0 0 4px color-mix(in srgb,var(--stream) 8%,transparent)}}
@container(min-width:521px) and (max-width:720px){.hub-workspace{grid-template-columns:170px minmax(0,1fr)}.hub-roster{padding:12px 10px}.hub-progress-summary{gap:14px;padding:12px}.hub-progress-summary>div{gap:6px}.hub-progress-summary strong{font-size:24px}.hub-task-toolbar{padding:12px}.hub-task-scroll{padding:0 12px 14px}.hub-task{padding:12px}.hub-task-meta{flex-wrap:wrap;gap:6px}.hub-assignee{margin-left:auto}.hub-footer{padding:8px 12px;gap:8px}.hub-footer>span{max-width:65%}}
@container(max-width:520px){.hub-workspace{grid-template-columns:1fr;overflow:auto;display:block}.hub-roster{border-right:0;border-bottom:1px solid var(--hub-line);padding:12px 14px;overflow:visible}.hub-section-title{margin-bottom:9px}.hub-members{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px}.hub-roster-note{display:none}.hub-roster-empty{padding:5px 0}.hub-roster-empty br{display:none}.hub-member{padding:9px 7px}.hub-work{min-height:280px}.hub-progress-summary{gap:20px;padding:13px 16px}.hub-progress-summary>div{gap:8px;font-size:10px}.hub-progress-summary strong{font-size:22px}.hub-task-toolbar{padding:12px 14px}.hub-task-scroll{overflow:visible;padding:0 14px 16px}.hub-heading{padding:4px 8px}.hub-footer{flex-wrap:wrap;padding:10px 14px}.hub-footer>div{margin-left:auto}.hub-task{padding:12px}.hub-task-toolbar nav{gap:1px}.hub-task-toolbar button{padding:4px 6px}}
@media(prefers-reduced-motion:reduce){.hub-panel,.hub-empty,.is-working .hub-member-state i{animation:none}.hub-entry-enter-active,.hub-entry-leave-active,.hub-entry-move,.hub-panel button{transition:none}}
.hub-tabs{display:flex;gap:4px;padding:4px 8px 0;border-bottom:1px solid var(--hub-line);flex:none}
.hub-tabs button{padding:6px 10px;border-bottom-left-radius:0;border-bottom-right-radius:0;border-color:transparent;color:var(--hub-muted);white-space:nowrap}
.hub-tabs button[aria-pressed=true]{color:var(--hub-accent);border-color:var(--hub-line);border-bottom-color:var(--hub-accent);background:var(--input-surface)}
.hub-tab-count{margin-left:4px;color:var(--hub-accent)}
.hub-tab-content{overflow:auto;min-height:0;flex:1;padding:12px}
.hub-overview-count,.hub-history-actions{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px}
.hub-overview-count span,.hub-hint,.hub-history-item time{color:var(--hub-muted);font-size:11px}
.hub-agent-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,2fr);gap:8px;align-items:center;padding:9px 0;border-bottom:1px solid var(--hub-line)}
.hub-agent-row strong,.hub-agent-task,.hub-history-title{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hub-agent-row .hub-member-state{margin:0;white-space:nowrap}
.hub-agent-task{color:var(--muted)}
.hub-workspace.hub-overview-workspace{display:flex;flex-direction:column;overflow:hidden}
.hub-overview-workspace .hub-work{flex:1;min-height:0}
.hub-overview-workspace .hub-task-scroll{overflow:auto}
.hub-history-item summary{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center}
.hub-history-item[open] summary{margin-bottom:8px}
.hub-history-error{color:var(--hub-error)}
.hub-history-pagination{margin-top:12px;justify-content:center}
.hub-task-messages{border-top:1px solid var(--hub-line);margin-top:10px;padding-top:6px;white-space:pre-wrap}
.hub-task-messages p{padding:3px 0}
.hub-task-messages strong{color:var(--hub-accent)}
.hub-footer>div{margin-left:auto}
@container(max-width:380px){.hub-agent-row{grid-template-columns:minmax(0,1fr) auto}.hub-agent-task{grid-column:1/-1}.hub-history-item time{grid-column:2;font-size:10px}}
</style>
