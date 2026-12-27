"use strict";
// 署名鍵の管理とファイルの選択は機器別の送信側に任せる。
const {setTimeout:delay}=require("node:timers/promises");
const {createHash}=require("node:crypto");
const {keys,isId,validName}=require("./robo_protocol.cjs");
const states=["idle","receiving","testing","ready","updated","removed","failed","cancelled","rollback"];
const sha=s=>typeof s==="string" && /^[a-f0-9]{64}$/.test(s);
const natural=n=>Number.isSafeInteger(n) && n>=0;

function signedMessage(identity,device,info) {
  if(!validName(identity) || !validName(device) || !validName(info.format)) throw Error("署名対象が不正です。");
  return Buffer.from(["aidiy.robo.module.v1",info.format,identity,device,info.baseSha,info.version,
    info.size,info.sha,""].join("\n"),"utf8");
}

function removalMessage(identity,device,info) {
  if(!validName(identity) || !validName(device) || !validName(info.format)) throw Error("署名対象が不正です。");
  return Buffer.from(["aidiy.robo.module.remove.v1",info.format,identity,device,
    info.version,info.highestVersion,info.sha,""].join("\n"),"utf8");
}

function status(value) {
  if(!keys(value,["format","maxBytes","chunkBytes","version","sha","highestVersion","state","update","received"]) ||
     !validName(value.format) || !isId(value.maxBytes) || value.maxBytes>32768 ||
     !isId(value.chunkBytes) || value.chunkBytes>4096 || !natural(value.version) ||
     !natural(value.highestVersion) || value.version>value.highestVersion || !sha(value.sha) ||
     !states.includes(value.state) || (value.state==="removed" && (value.version!==0 || !value.highestVersion)) ||
     !natural(value.received) || value.received>value.maxBytes ||
     (["receiving","testing","ready"].includes(value.state) ? !isId(value.update) :
       value.update!==null || value.received!==0)) throw Error("モジュールの更新状態が不正です。");
  return value;
}

async function getModuleStatus(rpc,device) {
  if(!validName(device)) throw Error("機器名が不正です。");
  return status(await rpc.request("getModuleStatus",{device}));
}

async function updateModule(rpc,device,options) {
  const {prepare,check=()=>{}}=options;
  const before=await getModuleStatus(rpc,device);
  if(before.update!==null) throw Error("機器を更新中です。");
  check();
  const {source,info}=await prepare(before);
  if(!Buffer.isBuffer(source) || !keys(info,["format","baseSha","version","size","sha","signature"]) ||
      info.format!==before.format || info.baseSha!==before.sha || !isId(info.version) ||
      info.version<=before.highestVersion || info.size!==source.length || !source.length ||
      source.length>before.maxBytes || createHash("sha256").update(source).digest("hex")!==info.sha ||
      typeof info.signature!=="string" || !/^[A-Za-z0-9+/]{86}==$/.test(info.signature)) {
    throw Error("モジュールの版、形式、署名を確認してください。");
  }
  if(info.sha===before.sha) return before;
  return changeModule(rpc,device,options,before,info,source);
}

async function removeModule(rpc,device,options) {
  const {expected,prepare,check=()=>{}}=options;
  const before=await getModuleStatus(rpc,device);
  if(before.update!==null || !before.version || expected?.version!==before.version ||
     expected.sha!==before.sha || expected.highestVersion!==before.highestVersion) {
    throw Error("カタログの登録内容が変わりました。機器の版を確認してください。");
  }
  check();
  const info=await prepare(before);
  if(!keys(info,["format","version","highestVersion","sha","signature"]) || info.format!==before.format ||
     info.version!==before.version || info.highestVersion!==before.highestVersion || info.sha!==before.sha ||
     typeof info.signature!=="string" || !/^[A-Za-z0-9+/]{86}==$/.test(info.signature)) {
    throw Error("カタログ除去の対象と署名を確認してください。");
  }
  return changeModule(rpc,device,options,before,info,null);
}

async function changeModule(rpc,device,{sync,check=()=>{},pause=delay},before,info,source) {
  const remove=source===null;
  let update;
  const requireProgress=(value,received,states)=>{
    if(value.update!==update || value.received!==received || !states.includes(value.state) ||
       value.format!==before.format || value.sha!==before.sha || value.version!==before.version ||
       value.highestVersion!==before.highestVersion || value.chunkBytes!==before.chunkBytes ||
       value.maxBytes!==before.maxBytes) throw Error("モジュールの検証が完了しませんでした。");
  };
  try {
    check();
    const startSync=await sync();
    check();
    const method=remove ? "beginModuleRemoval" : "beginModuleUpdate";
    let value=status(await rpc.request(method,{device,info,sync:startSync}));
    update=value.update;
    requireProgress(value,0,remove ? ["testing","ready"] : ["receiving"]);
    while(!remove && value.received<source.length) {
      check();
      const offset=value.received, chunk=source.subarray(offset,offset+before.chunkBytes);
      value=status(await rpc.request("writeModuleChunk",{device,update,offset,data:chunk.toString("base64")}));
      const end=offset+chunk.length;
      requireProgress(value,end,end===source.length ? ["testing","ready"] : ["receiving"]);
    }
    for(let count=0; value.state==="testing"; count++) {
      if(count>=120) throw Error("モジュールの試験が時間切れです。");
      await pause(75);
      check();
      value=await getModuleStatus(rpc,device);
      requireProgress(value,remove ? 0 : source.length,["testing","ready"]);
    }
    check();
    const commitSync=await sync();
    check();
    const done=status(await rpc.request("commitModuleUpdate",{device,update,sync:commitSync}));
    update=null;
    const verified=await getModuleStatus(rpc,device);
    const confirmed=v=>remove
      ? v.state==="removed" && v.version===0 && v.highestVersion===before.highestVersion && v.sha===done.sha
      : v.state==="updated" && v.version===info.version && v.highestVersion===info.version && v.sha===info.sha;
    if(![done,verified].every(v=>v.format===info.format && confirmed(v))) {
      throw Error("確定したモジュールの版を確認できません。");
    }
    return verified;
  } finally {
    if(update) await rpc.request("cancelModuleUpdate",{device,update}).catch(()=>{});
  }
}

module.exports={getModuleStatus,updateModule,removeModule,signedMessage,removalMessage};
