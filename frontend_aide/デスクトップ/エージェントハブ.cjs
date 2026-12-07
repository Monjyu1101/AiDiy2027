// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {randomUUID,randomBytes}=require('node:crypto');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');

function createProjectHub({windows,trustedEvent,readState,sessionKey,request=fetch,navigationRecord=()=>null,navigationCode,shared=false,
 targetResolver=async project=>(await import(pathToFileURL(join(__dirname,'../ファイル機能/ai-search.mjs')).href)).toolsTarget(project),
 pollMs=1000,stateCacheMs=pollMs?750:0,now=()=>performance.now()}){
 const sessions=new Map(),linkPreferences=new WeakMap();let closed=false;
 const codeFor=r=>r?.hubNavigation?.code||r?.server?.hubCode||r?.hubCode;
 const codeRecords=owner=>[...windows.values()].filter(r=>(r.owner===owner||shared&&r===owner)&&(r.kind==='code'||['panel-navigation','navi'].includes(r.kind)&&r.hubNavigation?.key===(r===owner?sessions.get(owner)?.key:r.linkKey))&&!r.window.isDestroyed());
 function entry(owner,key){
  let s=sessions.get(owner);
  if(!s||s.key!==key){
   if(s)void finish(s);
   s={owner,key,id:randomUUID(),members:new Map(),outbox:[],running:new Map(),claims:new Map(),cancels:new Set(),stops:new Set(),
    snapshot:{状態:'未開始',窓:[],依頼:[],掲示:[]},tail:Promise.resolve(),lastSync:-Infinity,controlRevision:0};
   sessions.set(owner,s);
  }
  return s;
 }
 async function call(s,operation,data){
  if(shared&&!['ハブ起動','ハブ生存','ハブ離脱','参加同期','参加離脱','復旧確認','履歴'].includes(operation)){
   data={ハブID:s.snapshot.id,操作:operation,内容:data};operation='参加操作';
  }
  const response=await request(new URL('/aidiy_agents_hub_control/control',s.target),{method:'POST',
   headers:{'content-type':'application/json'},redirect:'error',
   body:JSON.stringify({project:s.project,owner:s.id,operation,data}),signal:AbortSignal.timeout(5000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.detail||'エージェントハブに接続できません。');
  return result;
 }
 function serialize(s,work){const next=s.tail.then(work);s.tail=next.catch(()=>{});return next;}
 function stopCode(s,r){
  let pending;
  try{pending=Promise.resolve(codeFor(r)?.stop());}catch(error){pending=Promise.reject(error);}
  const tracked=pending.catch(error=>{s.stopError=error.message;}).finally(()=>s.stops.delete(tracked));s.stops.add(tracked);
 }
 function localStop(s,id){
  s.stopError='';
  if(id){
   const selected=new Set([id]);
   for(let i=0;i<4;i++)for(const t of s.snapshot.依頼)if(selected.has(t.親))selected.add(t.id);
   for(const [member,t] of s.running)if(selected.has(t.id)){
    const record=[...s.members].find(([,m])=>m.id===member)?.[0];stopCode(s,record);
   }
   s.cancels.add(id);
  }else{
   s.controlRevision++;
   s.stopPending=true;
   for(const [record,m] of s.members){m.有効=false;linkPreferences.delete(record);}
   for(const r of codeRecords(s.owner))stopCode(s,r);
  }
 }
 async function controls(s){
  await Promise.all([...s.stops]);if(s.stopError)throw Error('Codeの停止を確認できません: '+s.stopError);
  if(!s.started){s.stopPending=false;s.cancels.clear();return;}
  if(s.stopPending){s.snapshot=await call(s,'全停止');s.stopPending=false;s.cancels.clear();}
  for(const id of s.cancels){s.snapshot=await call(s,'取消',{id});s.cancels.delete(id);}
 }
 async function flush(s){
  while(s.outbox.length){
   const result=s.outbox[0],task=s.snapshot.依頼.find(t=>t.id===result.id);
   // 新しい番へ古い終了報告を適用しない。応答だけが失われた終了報告は再送できる。
   if(s.snapshot.id&&(!task||task.実行ID!==result.実行ID)){s.outbox.shift();continue;}
   s.snapshot=await call(s,'終了報告',result);s.outbox.shift();
  }
 }
 async function reconcileClaims(s){
  for(const [member,claim] of s.claims){
   const enabled=[...s.members.values()].some(m=>m.id===member&&m.有効);
   if(!s.closing&&s.snapshot.状態==='稼働'&&enabled)continue;
   const t=await call(s,'取得',claim);
   if(t.id)s.outbox.push({id:t.id,実行ID:t.実行ID,成功:false,終了確認:true,開始前:true,再試行:true,結果:'割当中に連携状態が変わったため、Codeへの送信前に終了しました。'});
   s.claims.delete(member);
  }
 }
 async function sync(s){
  if(closed||s.closing)return;
  const syncRevision=s.controlRevision;
  const state=await readState(s.owner);
  if(!state.active||sessionKey(state)!==s.key){await finish(s);throw Error('AIDEの利用状態が変わりました。');}
  // 既存のエージェントハブは専用APIの応答で生存を確認する。別のpingの遅延で止めない。
  if(state.mode!=='online'||(!shared&&!s.started&&!state.connected))throw Error('Tools接続中に連携できます。');
  s.project=state.project.path;s.target=await targetResolver(s.project);
  if(shared&&s.owner.kind==='code'&&!s.owner.owner&&navigationCode)s.owner.hubCode=navigationCode('code',String(state.startedAt));
  if(s.closing||closed)return;
  const records=codeRecords(s.owner);
  const members=await Promise.all(records.map(async r=>{
   let m=s.members.get(r);if(!m){m={id:randomUUID(),有効:linkPreferences.get(r)===true};s.members.set(r,m);}
   const navi=r.hubNavigation,number=navi?Number(navi.instance.slice(5)):shared&&!r.owner?0:r.slot+1;
   return{...m,番号:number,名称:(shared&&r.owner?'AIDE / ':'')+(navi?'Navi ':'Code ')+number,種別:navi?'navi-code':'code',...(await codeFor(r)?.state()||{準備済:false,実行中:false})};
  }));
  if(s.controlRevision!==syncRevision)return;
  if(!shared&&!s.started&&members.filter(m=>m.有効).length<2){s.snapshot={状態:'未開始',窓:members,依頼:[],掲示:[]};return;}
  if(s.started&&!s.snapshot.操作不可)await controls(s);
  if(s.controlRevision!==syncRevision)return;
  if(shared){
   const panel=s.owner.kind==='hub'||[...windows.values()].some(r=>r.owner===s.owner&&r.kind==='hub'&&!r.window.isDestroyed());
   if(s.announced&&!panel){await call(s,'ハブ離脱');s.announced=false;}
   else if(s.announced)await call(s,'ハブ生存');
   const snapshot=await call(s,'参加同期',{窓:members,ハブID:s.snapshot.id});
   if(snapshot.世代変更){
    if(s.running.size||s.claims.size)throw Error('前のHUB実行の終了確認が必要です。');
    s.outbox=[];s.snapshot=snapshot;
    s.snapshot=await call(s,'参加同期',{窓:members,ハブID:snapshot.id});
   }else s.snapshot=snapshot;
  }else s.snapshot=await call(s,'同期',{窓:members});
  s.started=!!s.snapshot.id;
  if(s.snapshot.操作不可){s.stopPending=false;s.cancels.clear();return;}
  await controls(s);
  await reconcileClaims(s);
  await flush(s); // Tools再起動後も、相関した実終了の報告は確定できる。
  if(s.snapshot.状態==='復旧確認'||s.closing||closed||s.controlRevision!==syncRevision)return;
  for(const r of records){
   const m=s.members.get(r),code=codeFor(r);if(!code)continue;
   const owned=s.snapshot.依頼.filter(t=>t.宛先===m.id&&!['完了','失敗','取消'].includes(t.状態));
   await code.hold(owned.length>0||s.claims.has(m.id));
   if(owned.some(t=>t.状態==='停止中'))await code.stop();
   if(m.有効)for(const t of s.snapshot.依頼.filter(t=>!t.親&&t.元===m.id&&!t.配達済&&['完了','失敗','取消'].includes(t.状態))){
    // 起点の成功応答は同じ会話にすでに表示されている。失敗・取消だけを配達する。
    if(t.起点入力&&t.状態==='完了'||await code.deliver(t.配達ID,t.状態+'\n'+t.結果,t.元会話))s.snapshot=await call(s,'配達確認',{id:t.id});
   }
   if(s.closing||closed||s.stopPending||s.cancels.size)break;
   if(s.snapshot.状態!=='稼働'||!m.有効||shared&&!s.snapshot.窓.some(v=>v.id===m.id&&v.有効)||s.running.has(m.id)||!(await code.state()).準備済)continue;
   const pending=s.claims.get(m.id);
   if(!pending&&!s.snapshot.依頼.some(t=>['順番待ち','子待ち','再開待ち'].includes(t.状態)&&(t.宛先==='自動'||t.宛先===m.id)))continue;
   const claim=pending||{窓:m.id,要求ID:randomUUID(),札:randomBytes(32).toString('base64url')};
   s.claims.set(m.id,claim);await code.hold(true);
   // 応答喪失時も同じ取得要求と札を再送する。未確認の取得中は手動送信を保留する。
   const t=await call(s,'取得',claim);
   s.claims.delete(m.id);
   if(!t.id){await code.hold(owned.length>0);continue;}
   const {札,...visible}=t;
   s.snapshot.依頼=s.snapshot.依頼.map(item=>item.id===t.id?visible:item);
   if(t.開始不可||s.closing||closed||s.stopPending||s.cancels.size){
    s.outbox.push({id:t.id,実行ID:t.実行ID,成功:false,終了確認:true,開始前:true,結果:'開始前に停止しました。'});
    continue;
   }
   s.running.set(m.id,t);const revision=s.controlRevision;
   void Promise.resolve().then(()=>s.closing||revision!==s.controlRevision?
    {成功:false,終了確認:true,開始前:true,結果:'Codeへの送信前に停止しました。'}:code.run(t)).then(
    result=>s.outbox.push({id:t.id,実行ID:t.実行ID,...result}),
    error=>s.outbox.push({id:t.id,実行ID:t.実行ID,成功:false,終了確認:false,
     結果:'Codeの実行状態を確認できません: '+String(error?.message||error).replaceAll(t.札,'[札は非表示]').slice(0,2000)})
   ).finally(()=>{s.running.delete(m.id);s.lastSync=-Infinity;});
  }
 }
 function refresh(s){
  if(s.refresh)return s.refresh;
  if(stateCacheMs>0&&now()-s.lastSync<stateCacheMs)return Promise.resolve();
  const pending=serialize(s,async()=>{await sync(s);s.lastSync=now();});
  s.refresh=pending;
  void pending.then(()=>{if(s.refresh===pending)s.refresh=null;},()=>{if(s.refresh===pending)s.refresh=null;});
  return pending;
 }
 function finish(s){
  if(s.finishing)return s.finishing;
  s.closing=true;localStop(s);
  return s.finishing=(async()=>{
   if(s.started&&s.target){
    if(shared){
     // この接続の実行だけ停止し、他プロセスのHUB・参加者を止めない。
     await Promise.all([...s.stops]);
     s.stopPending=false;s.cancels.clear();
     try{await reconcileClaims(s);await flush(s);}catch{}
     if(s.announced)await call(s,'ハブ離脱').catch(()=>{});
     await call(s,'参加離脱',{ハブID:s.snapshot.id}).catch(()=>{});
     return;
    }
    try{await controls(s);await reconcileClaims(s);await flush(s);}catch{}
    await call(s,'閉じる').catch(()=>{});
   }
  })();
 }
 const view=(s,r)=>({ok:true,...s.snapshot,self:s.members.get(r)?.id,
  // 連携の選択はHUB稼働可否と分ける。待機中や未起動でも選択を表示する。
  linkEnabled:!!s.members.get(r)?.有効,
  enabled:shared?!!s.snapshot.窓.some(m=>m.id===s.members.get(r)?.id&&m.有効):!!s.members.get(r)?.有効});
 async function handle(event,action,value){
  let r=trustedEvent(event);const owner=r?.owner||(r?.kind==='aide'||shared&&['hub','code','navi'].includes(r?.kind)?r:null);
  try{
   if(action==='navigation'){
    const input=value;
    if(!['aide',...(shared?['navi']:[])].includes(r?.kind)||!navigationCode||!/^navi-[1-9][0-9]{0,5}$/.test(input?.instance))throw Error('Naviから利用してください。');
    const standalone=shared&&r.kind==='navi';
    r=standalone?r:navigationRecord(owner,input.name);
    const state=await readState(owner),key=sessionKey(state);
    if(!r||!standalone&&(r.owner!==owner||r.kind!=='panel-navigation'||r.linkKey!==key)||r.window.isDestroyed()||!key)throw Error('Naviの利用状態が変わりました。');
    if(r.hubNavigation&&(r.hubNavigation.instance!==input.instance||r.hubNavigation.key!==key))throw Error('Naviの参加情報が一致しません。');
    if([...windows.values()].some(other=>other!==r&&other.owner===owner&&!other.window.isDestroyed()&&other.hubNavigation?.instance===input.instance))throw Error('同じNaviのCodeは既に参加しています。');
    r.hubNavigation??={instance:input.instance,key,code:navigationCode(input.instance,String(state.startedAt))};
    action=input.action;value=input.value;
   }
   if(!owner||!['aide',...(shared?['hub','code','navi']:[])].includes(owner.kind)||!['hub','code','aide','panel-navigation',...(shared?['navi']:[])].includes(r?.kind)||r.kind==='panel-navigation'&&!r.hubNavigation)throw Error('Code・Navi・HUBの画面から利用してください。');
   if(action==='history'){
    if(r.kind!=='hub'||r.window.isDestroyed())throw Error('履歴はHUB画面から確認してください。');
    const state=await readState(owner),project=state?.project?.path;
    if(!project||r.window.isDestroyed())throw Error('HUBのプロジェクトを確認してください。');
    const target=await targetResolver(project);
    return {ok:true,...await call({project,target,id:'history'},'履歴',{offset:value?.offset??0})};
   }
   const current=sessions.get(owner),revision=current?.controlRevision;
   // 停止は同期処理より先に通常CodeとNavi内蔵Codeの双方へ送る。
   if(current&&(!r.owner||r.linkKey===current.key)){
    if(action==='stop')localStop(current);
    if(action==='cancel'&&typeof value?.id==='string')localStop(current,value.id);
   }
   let s=current;
   if(!s||action!=='state'){
    const state=await readState(owner),key=sessionKey(state);
    if(!key||(r!==owner&&r.linkKey!==key))throw Error('AIDEの利用を開始してください。');
    s=entry(owner,key);
   }
   if(r!==owner&&r.linkKey!==s.key)throw Error('AIDEの利用状態が変わりました。');
   if(action==='state'){await refresh(s);return view(s,r);}
   const commandRevision=current===s?revision:0;
   const checkControl=()=>{if(!['stop','cancel'].includes(action)&&commandRevision!==s.controlRevision)throw Error('停止操作より前の要求は取り消しました。');};
   return await serialize(s,async()=>{
    if(s.closing||closed)throw Error('エージェントハブは終了中です。');
    checkControl();
    let toggled,previousEnabled,previousMembers;
    if(action==='start'){
     if(r!==owner&&r.kind!=='hub')throw Error('HUBはAIDEから開始してください。');
     if(shared&&!['aide','hub'].includes(r.kind))throw Error('HUB画面から開始してください。');
     const records=codeRecords(owner);if(!shared&&records.length<2)throw Error('通常CodeとNavi内蔵Codeを合わせて2つ以上開いてください。');
     if(!s.started){const states=await Promise.all(records.map(record=>codeFor(record)?.state()));if(states.some(state=>state?.実行中))throw Error('実行中のCodeが終わってからHUBを開始してください。');}
     checkControl();
     if(!shared){
      previousMembers=new Map([...s.members].map(([record,m])=>[record,m.有効]));
      for(const record of records){let m=s.members.get(record);if(!m){m={id:randomUUID(),有効:false};s.members.set(record,m);}m.有効=true;}
     }
     if(shared){
      const state=await readState(owner);s.project=state.project.path;s.target=await targetResolver(s.project);
      s.snapshot=await call(s,'ハブ起動');s.started=!!s.snapshot.id;s.announced=!s.snapshot.操作不可&&s.snapshot.状態!=='復旧確認';
     }
    }
    if(action==='toggle'){
     if(!['code','panel-navigation',...(shared?['navi']:[])].includes(r.kind)||typeof value!=='boolean')throw Error('Codeの連携設定が不正です。');
     let m=s.members.get(r);if(!m){m={id:randomUUID(),有効:false};s.members.set(r,m);}
     toggled=m;previousEnabled=m.有効;m.有効=value;
    }
    try{await sync(s);}catch(error){if(commandRevision===s.controlRevision){if(toggled)toggled.有効=previousEnabled;if(previousMembers)for(const [record,m]of s.members)m.有効=previousMembers.get(record)||false;}throw error;}
    checkControl();
    if(s.closing)throw Error('AIDEの利用状態が変わりました。');
    if(s.snapshot.操作不可&&!['toggle','recover'].includes(action))throw Error('別のAIDEが所有するエージェントハブは操作できません。');
    if(toggled)linkPreferences.set(r,value);
    const self=s.members.get(r);
    if(action==='rootInput'){
     const code=codeFor(r);
     if(!self?.有効||!s.snapshot.窓.some(m=>m.id===self.id&&m.有効)||s.snapshot.状態!=='稼働'||!code)
      throw Error('HUBで依頼できる状態ではありません。参加窓を確認するか、連携をオフにしてください。');
     if(typeof value?.requestId!=='string'||!/^[-a-zA-Z0-9]{1,100}$/.test(value.requestId)||
        typeof value.text!=='string'||!value.text.trim()||value.text.length>100000||
        typeof value.conversationId!=='string'||!value.conversationId)
      throw Error('HUB依頼の入力または会話が不正です。');
     const currentCode=await code.state();
     checkControl();
     if(s.closing||r.window.isDestroyed()||currentCode?.会話ID!==value.conversationId)
      throw Error('Codeの会話が変わりました。');
     const task=await call(s,'起点依頼',{元:self.id,宛先:self.id,会話:value.conversationId,要求ID:'root-'+value.requestId,
      本文:value.text,範囲:[{path:'.',mode:'write'}]});
     if(!task.id)throw Error('HUBは依頼を受け付けませんでした。');
     await code.hold(!['完了','失敗','取消'].includes(task.状態));
     s.lastSync=-Infinity;
     // 受付応答には札が含まれない。画面へはIDと表示状態だけ返す。
     return {...view(s,r),rootTaskId:task.id,rootTaskState:task.状態};
    }else if(action==='recover'){
     await call(s,'復旧確認');s.started=false;s.snapshot={状態:'未開始',窓:[],依頼:[],掲示:[]};s.claims.clear();s.outbox=[];s.stopPending=false;s.cancels.clear();
    }else if(action==='diagnosis'){
     if(!r.hubNavigation||!self?.有効)throw Error('NaviのCodeをHUBへ参加させてください。');
     const diagnosis=await codeFor(r).diagnosis(),result=diagnosis.result;
     if(!result||result.schemaVersion!==3||result.requestId!==value?.requestId||result.checkedAt!==value.checkedAt||!result.nextPrompt?.trim()||!result.items?.some(item=>item.id===result.nextItemId&&item.progress<100)||diagnosis.job&&(diagnosis.job.status!=='complete'||diagnosis.job.id!==result.requestId))throw Error('最新のNavi診断を完了してからCode実行を押してください。');
     if(s.closing||commandRevision!==s.controlRevision||r.window.isDestroyed())throw Error('Naviの実行要求は取り消されました。');
     s.snapshot=await call(s,'依頼',{元:self.id,要求ID:'navi-'+result.requestId,宛先:value.target||'自動',本文:result.nextPrompt,範囲:[{path:'.',mode:'write'}],先行:[],CLI:[]}).then(()=>call(s,'一覧'));
    }else if(action==='request'){
     if(!self?.有効)throw Error('連携をオンにしてください。');
     s.snapshot=await call(s,'依頼',{元:self.id,会話:(await codeFor(r)?.state())?.会話ID,要求ID:value.requestId,
      宛先:value.target||'自動',本文:value.text,範囲:value.scopes,先行:[],CLI:[]}).then(()=>call(s,'一覧'));
    }else if(action==='stop'||action==='cancel'){
     if(!current)localStop(s,action==='cancel'?value.id:undefined);
     await controls(s);
    }else if(['release','answer'].includes(action)){
     s.snapshot=await call(s,action==='release'?'解放':'掲示',action==='answer'?{id:value.id,種別:'返答',本文:value.text,元:self?.id}:{id:value.id});
    }else if(!['toggle','start'].includes(action))throw Error('不明な操作です。');
    s.lastSync=-Infinity;return view(s,r);
   });
  }catch(error){return{ok:false,error:error.message};}
 }
 const timer=pollMs?setInterval(()=>{
  for(const [owner,s] of sessions){
   if(owner.window.isDestroyed()){void finish(s);sessions.delete(owner);continue;}
   void refresh(s).catch(()=>{});
  }
 },pollMs):null;timer?.unref();
 return{
  handle,
  captureLink(record){return linkPreferences.get(record)===true;},
  restoreLink(record,value,guard){
   const s=sessions.get(record.owner||record);
   const apply=()=>{
    guard();
    if(record.window.isDestroyed())throw Error('連携設定の復元先が閉じられました。');
    linkPreferences.set(record,value===true);
    const member=s?.members.get(record);if(member)member.有効=value===true;
    if(s)s.lastSync=-Infinity;
   };
   return s?serialize(s,apply):Promise.resolve().then(apply);
  },
  end(owner){
   const s=sessions.get(owner);if(!s)return Promise.resolve();
   sessions.delete(owner);s.closing=true;localStop(s);
   return serialize(s,()=>finish(s));
  },
  async close(){
   closed=true;clearInterval(timer);
   await Promise.allSettled([...sessions.values()].map(s=>{s.closing=true;localStop(s);return serialize(s,()=>finish(s));}));
   sessions.clear();
  },
 };
}
module.exports={createProjectHub};
