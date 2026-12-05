<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms. -->
<script setup>
import {ref,computed,watch,nextTick,onMounted,onBeforeUnmount} from 'vue';
const props=defineProps({prompt:{type:String,default:''},overview:Boolean,panelOnly:Boolean,navigation:Object});
const emit=defineEmits(['draft','error','state']);
const board=ref({窓:[],依頼:[],状態:'未開始'}),actionError=ref(''),connectionError=ref(''),opened=ref(false),busy=ref(false);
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
 const input=event.target,requested=input.checked;
 input.checked=!!board.value.enabled;
 await act('toggle',requested);
 input.checked=!!board.value.enabled;
}
async function reply(id){if(await act('answer',{id,text:answers.value[id]}))delete answers.value[id];}
async function submit(){
 requestId??=crypto.randomUUID();
 if(await act('request',{requestId,target:target.value,text:props.prompt,scopes:[{path:scope.value,mode:mode.value}]}))requestId=undefined;
}
const number=m=>m.名称||(m.番号>0?(m.番号<=20?String.fromCodePoint(0x2460+m.番号-1):String(m.番号)):'—');
onMounted(()=>{void refresh();});onBeforeUnmount(()=>{disposed=true;clearTimeout(timer);});
</script>
<template>
 <span v-if="!panelOnly" class="hub-controls">
  <label v-if="!overview"><input type="checkbox" :checked="board.enabled" :disabled="busy" @change="toggle">連携</label>
  <button v-if="error" type="button" class="hub-error" role="alert" :title="error" @click="opened=true">連携エラー</button>
  <button type="button" title="エージェントハブ" @click="opened=true">エージェントハブ</button>
  <button v-for="m in board.窓" :key="m.id" type="button" :class="{self:m.id===board.self,off:!m.有効}" :title="`${m.provider||'未接続'} ${m.model||''}`" @click="target=m.id;opened=true">{{number(m)}}</button>
 </span>
 <Teleport to="body">
  <div v-if="opened" class="hub-shade" @click.self="opened=false">
   <section ref="panel" class="hub-panel" tabindex="-1" role="dialog" aria-modal="true" aria-label="エージェントハブ">
    <header><strong>エージェントハブ · {{board.状態}}</strong><button @click="opened=false" aria-label="閉じる">×</button></header>
    <p v-if="error" role="alert">{{error}}</p>
    <p v-if="board.操作不可">別のADEまたは前回のエージェントハブが所有しています。</p>
    <button v-if="board.状態==='復旧確認'||board.復旧可能" :disabled="busy" @click="act('recover')">前回のすべての実行終了を確認してエージェントハブを閉じる</button>
    <p v-if="board.状態==='未開始'||board.状態==='待機'">通常Code・Navi内蔵Codeの参加が2つ以上になると開始します。</p>
    <div class="hub-members"><span v-for="m in board.窓" :key="m.id">{{number(m)}} {{m.provider||'未接続'}} · {{m.有効?(m.実行中?'実行中':'待機'):'連携オフ'}}</span></div>
    <fieldset v-if="!overview"><legend>入力欄の依頼を送る</legend>
     <label>担当 <select v-model="target"><option value="自動">自動割当</option><option v-for="m in board.窓.filter(m=>m.id!==board.self&&m.有効)" :key="m.id" :value="m.id">{{number(m)}} {{m.provider}}</option></select></label>
     <label>範囲 <input v-model="scope" placeholder="frontend_ade/ または ."></label>
     <select v-model="mode" aria-label="操作範囲の権限"><option value="write">書く</option><option value="read">読む</option></select>
     <p class="hub-preview">{{prompt||'Codeの入力欄に依頼を書いてください。'}}</p>
     <button :disabled="busy||!prompt.trim()||board.状態!=='稼働'||board.操作不可||!board.enabled" @click="submit">依頼を登録</button>
    </fieldset>
    <article v-for="t in board.依頼" :key="t.id">
     <strong>{{t.状態}}</strong> <span>{{t.宛先==='自動'?'自動割当待ち':number(board.窓.find(m=>m.id===t.宛先)||{番号:0})}}</span>
     <p>{{t.本文}}</p><small>{{t.理由}} · {{t.範囲.map(s=>`${s.mode==='write'?'書':'読'} ${s.path}`).join(', ')}}</small>
     <pre v-if="t.結果">{{t.結果}}</pre>
     <button v-if="t.結果&&!overview" @click="emit('draft',t.結果);opened=false">AIへ渡す（入力欄へ）</button>
     <div v-if="t.質問"><p>質問：{{t.質問}}</p><input v-model="answers[t.id]" aria-label="質問への返答"><button :disabled="busy||!answers[t.id]?.trim()||t.状態!=='返答待ち'" @click="reply(t.id)">返答</button></div>
     <button v-if="!['完了','失敗','取消'].includes(t.状態)" :disabled="busy" @click="act('cancel',{id:t.id})">取消</button>
     <button v-if="t.状態==='不明'" :disabled="busy" @click="act('release',{id:t.id})">実行の終了を確認したので解放</button>
    </article>
    <p v-for="(post,i) in board.掲示" :key="i">{{post.本文}}</p>
    <footer><span>Task / Team・Term・手作業の変更は検出できません。</span><button :disabled="busy||board.状態==='未開始'" @click="act('stop')">全停止</button></footer>
   </section>
  </div>
 </Teleport>
</template>
<style scoped>
.hub-controls .hub-error{color:#ffaca6;white-space:nowrap}
.hub-controls{display:flex;align-items:center;gap:3px;overflow:auto;max-width:260px;font-size:11px}.hub-controls label{display:flex;align-items:center;white-space:nowrap}.hub-controls button{padding:1px 3px;white-space:nowrap;flex-shrink:0}.self{font-weight:bold;text-decoration:underline}.off{opacity:.45}.hub-shade{position:fixed;inset:0;background:#0009;z-index:10000;display:grid;place-items:center}.hub-panel{box-sizing:border-box;width:min(850px,96vw);max-height:90vh;overflow:auto;background:#171b24;color:#e5e7eb;border:1px solid #586174;border-radius:8px;padding:16px;font:13px system-ui}.hub-panel header,.hub-panel footer{display:flex;justify-content:space-between;gap:12px;align-items:center}.hub-panel button,.hub-panel input,.hub-panel select{font:inherit;background:#252c39;color:inherit;border:1px solid #687387;border-radius:4px;padding:5px;margin:3px}.hub-panel button:disabled{opacity:.45}.hub-panel fieldset,.hub-panel article{margin:12px 0;padding:12px;border:1px solid #485163;border-radius:5px}.hub-panel label{display:inline-flex;align-items:center;flex-wrap:wrap}.hub-panel p,.hub-panel pre{white-space:pre-wrap;overflow-wrap:anywhere}.hub-panel pre{max-height:220px;overflow:auto}.hub-preview{max-height:100px;overflow:auto}.hub-members{display:flex;flex-wrap:wrap;gap:10px}.hub-panel footer{font-size:11px}.hub-panel [role=alert]{color:#ffaca6}
</style>
