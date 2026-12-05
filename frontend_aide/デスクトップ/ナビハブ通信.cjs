// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {randomUUID}=require('node:crypto');
const channelName='aide-navigation-hub';
const methods=new Set(['state','hold','run','stop','deliver','diagnosis']);

// Electronと、その起動元でNavi内蔵Codeを所有するNodeとの専用IPC。HTTPやrendererへ札を公開しない。
function attachNavigationHubServer(channel,handle){
 let closed=false;
 const pending=new Set();
 const receive=message=>{
  if(closed||message?.channel!==channelName||message.reply||typeof message.id!=='string'||pending.has(message.id))return;
  const {id,instance,session,method,data}=message;
  if(!/^(?:code|navi-[1-9][0-9]{0,5})$/.test(instance)||!methods.has(method)||typeof session!=='string')return;
  pending.add(id);
  void Promise.resolve().then(()=>handle({instance,session,method,data})).then(
   value=>send({ok:true,value}),error=>send({ok:false,error:String(error?.message||error)})
  ).finally(()=>pending.delete(id));
  function send(result){if(!closed&&channel.connected!==false)try{channel.send({channel:channelName,reply:true,id,...result},()=>{});}catch{}}
 };
 const close=()=>{closed=true;channel.removeListener('message',receive);channel.removeListener('disconnect',close);};
 channel.on('message',receive);channel.once('disconnect',close);return close;
}

function createNavigationHubClient(channel=process,{timeoutMs=5000,runTimeoutMs=65*60*1000}={}){
 const pending=new Map();let closed=false;
 function settle(id,error,value){const entry=pending.get(id);if(!entry)return;pending.delete(id);clearTimeout(entry.timer);if(error)entry.reject(error);else entry.resolve(value);}
 const receive=message=>{
  if(message?.channel!==channelName||message.reply!==true)return;
  settle(message.id,message.ok?null:Error(message.error||'Navi内蔵Codeへ接続できません。'),message.value);
 };
 function close(){if(closed)return;closed=true;channel.removeListener('message',receive);channel.removeListener('disconnect',close);for(const id of pending.keys())settle(id,Error('Navi内蔵Codeとの接続が終了しました。'));}
 channel.on('message',receive);channel.once('disconnect',close);
 function call(instance,session,method,data){
  if(closed||!channel.send||channel.connected===false)return Promise.reject(Error('Navi内蔵Codeとの接続がありません。'));
  if(!methods.has(method)||pending.size>=512)return Promise.reject(Error('Navi内蔵Codeへの要求が不正、または処理中です。'));
  const id=randomUUID();
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>settle(id,Error('Navi内蔵Codeの応答を確認できません。')),method==='run'?runTimeoutMs:timeoutMs);timer.unref?.();
   pending.set(id,{resolve,reject,timer});
   try{channel.send({channel:channelName,id,instance,session,method,data},error=>{if(error)settle(id,error);});}catch(error){settle(id,error);}
  });
 }
 return {close,code:(instance,session)=>({
  state:()=>call(instance,session,'state'),hold:value=>call(instance,session,'hold',value),
  run:task=>call(instance,session,'run',task),stop:()=>call(instance,session,'stop'),
  deliver:(id,text,conversation)=>call(instance,session,'deliver',{id,text,conversation}),
  diagnosis:()=>call(instance,session,'diagnosis'),
 })};
}
module.exports={attachNavigationHubServer,createNavigationHubClient};
